import 'dotenv/config'
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import mongoose from 'mongoose'
import app from '../src/app.js'
import { connectDatabase, ensureCollections } from '../src/config/db.js'
import Exchange from '../src/models/Exchange.js'
import ExchangeRequest from '../src/models/ExchangeRequest.js'
import Notification from '../src/models/Notification.js'
import Skill from '../src/models/Skill.js'
import User from '../src/models/User.js'
import UserSkill from '../src/models/UserSkill.js'

let server
let baseUrl
let createdUserIds = []
let createdSkillNames = []

async function api(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'content-type': 'application/json' } : {}),
      ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
      ...(options.headers || {}),
    },
  })

  const body = await response.json()
  return { status: response.status, body }
}

async function register(name, email) {
  const result = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password: 'TestPass123' }),
  })
  assert.equal(result.status, 201)
  createdUserIds.push(result.body.user.id)
  return result.body
}

async function addSkill(token, name, type) {
  const suffix = `${Date.now()}-${Math.random()}`
  const skillName = `${name} ${suffix}`
  createdSkillNames.push(skillName)

  const result = await api('/api/users/me/skills', {
    method: 'POST',
    token,
    body: JSON.stringify({
      name: skillName,
      category: 'Other',
      type,
      proficiencyLevel: 'intermediate',
    }),
  })

  assert.equal(result.status, 201)
  return result.body.skill.skillId
}

before(async () => {
  await connectDatabase()
  await ensureCollections()
  server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve))
  }

  if (createdUserIds.length > 0) {
    await Notification.deleteMany({ userId: { $in: createdUserIds } })
    await Exchange.deleteMany({ participants: { $in: createdUserIds } })
    await ExchangeRequest.deleteMany({
      $or: [
        { senderId: { $in: createdUserIds } },
        { receiverId: { $in: createdUserIds } },
      ],
    })
    await UserSkill.deleteMany({ userId: { $in: createdUserIds } })
    await User.deleteMany({ _id: { $in: createdUserIds } })
  }

  if (createdSkillNames.length > 0) {
    await Skill.deleteMany({ name: { $in: createdSkillNames } })
  }

  await mongoose.disconnect()
})

test('exchange request APIs enforce lifecycle and existing APIs remain available', async () => {
  const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`
  const studentA = await register('Student A', `student-a-${suffix}@example.com`)
  const studentB = await register('Student B', `student-b-${suffix}@example.com`)
  const studentC = await register('Student C', `student-c-${suffix}@example.com`)

  const offeredSkill = await addSkill(studentA.token, 'Python', 'teach')
  const requestedSkill = await addSkill(studentA.token, 'UI/UX', 'learn')
  const cOfferedSkill = await addSkill(studentC.token, 'Spanish', 'teach')
  const cRequestedSkill = await addSkill(studentC.token, 'Data Structures', 'learn')

  const authMe = await api('/api/auth/me', { token: studentA.token })
  assert.equal(authMe.status, 200)

  const profile = await api('/api/users/me', { token: studentA.token })
  assert.equal(profile.status, 200)
  assert.equal(profile.body.profile.teachSkills.length, 1)
  assert.equal(profile.body.profile.learnSkills.length, 1)

  const discovery = await api('/api/users?search=Student', { token: studentA.token })
  assert.equal(discovery.status, 200)
  assert.ok(discovery.body.students.length >= 2)

  const matches = await api('/api/users/matches', { token: studentA.token })
  assert.equal(matches.status, 200)

  const create = await api('/api/exchange-requests', {
    method: 'POST',
    token: studentA.token,
    body: JSON.stringify({
      receiverId: studentB.user.id,
      offeredSkills: [offeredSkill],
      requestedSkills: [requestedSkill],
      message: 'Let us exchange skills.',
    }),
  })
  assert.equal(create.status, 201)
  const acceptedRequestId = create.body.request.id

  const duplicate = await api('/api/exchange-requests', {
    method: 'POST',
    token: studentA.token,
    body: JSON.stringify({
      receiverId: studentB.user.id,
      offeredSkills: [offeredSkill],
      requestedSkills: [requestedSkill],
      message: 'Duplicate request.',
    }),
  })
  assert.equal(duplicate.status, 409)

  const selfRequest = await api('/api/exchange-requests', {
    method: 'POST',
    token: studentA.token,
    body: JSON.stringify({
      receiverId: studentA.user.id,
      offeredSkills: [offeredSkill],
      requestedSkills: [requestedSkill],
      message: 'Self request.',
    }),
  })
  assert.equal(selfRequest.status, 400)

  const sent = await api('/api/exchange-requests/sent', { token: studentA.token })
  assert.equal(sent.status, 200)
  assert.ok(sent.body.requests.some((item) => item.id === acceptedRequestId))

  const received = await api('/api/exchange-requests/received', {
    token: studentB.token,
  })
  assert.equal(received.status, 200)
  assert.ok(received.body.requests.some((item) => item.id === acceptedRequestId))

  const unauthorizedRead = await api(`/api/exchange-requests/${acceptedRequestId}`, {
    token: studentC.token,
  })
  assert.equal(unauthorizedRead.status, 403)

  const accept = await api(`/api/exchange-requests/${acceptedRequestId}/accept`, {
    method: 'PATCH',
    token: studentB.token,
  })
  assert.equal(accept.status, 200)
  assert.equal(accept.body.request.status, 'accepted')
  assert.equal(accept.body.exchange.status, 'active')

  const exchange = await Exchange.findOne({ requestId: acceptedRequestId })
  assert.ok(exchange)
  assert.equal(exchange.status, 'active')
  assert.equal(exchange.participants.length, 2)

  const invalidAccept = await api(`/api/exchange-requests/${acceptedRequestId}/accept`, {
    method: 'PATCH',
    token: studentB.token,
  })
  assert.equal(invalidAccept.status, 409)

  const rejectCreate = await api('/api/exchange-requests', {
    method: 'POST',
    token: studentA.token,
    body: JSON.stringify({
      receiverId: studentC.user.id,
      offeredSkills: [offeredSkill],
      requestedSkills: [requestedSkill],
      message: 'Request to reject.',
    }),
  })
  assert.equal(rejectCreate.status, 201)
  const rejectRequestId = rejectCreate.body.request.id

  const unauthorizedReject = await api(`/api/exchange-requests/${rejectRequestId}/reject`, {
    method: 'PATCH',
    token: studentB.token,
  })
  assert.equal(unauthorizedReject.status, 403)

  const reject = await api(`/api/exchange-requests/${rejectRequestId}/reject`, {
    method: 'PATCH',
    token: studentC.token,
  })
  assert.equal(reject.status, 200)
  assert.equal(reject.body.request.status, 'rejected')

  const cancelCreate = await api('/api/exchange-requests', {
    method: 'POST',
    token: studentC.token,
    body: JSON.stringify({
      receiverId: studentA.user.id,
      offeredSkills: [cOfferedSkill],
      requestedSkills: [cRequestedSkill],
      message: 'Request to cancel.',
    }),
  })
  assert.equal(cancelCreate.status, 201)
  const cancelRequestId = cancelCreate.body.request.id

  const cancel = await api(`/api/exchange-requests/${cancelRequestId}/cancel`, {
    method: 'PATCH',
    token: studentC.token,
  })
  assert.equal(cancel.status, 200)
  assert.equal(cancel.body.request.status, 'cancelled')

  const invalidCancel = await api(`/api/exchange-requests/${acceptedRequestId}/cancel`, {
    method: 'PATCH',
    token: studentA.token,
  })
  assert.equal(invalidCancel.status, 409)
})
