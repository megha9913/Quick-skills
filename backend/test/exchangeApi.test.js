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
const createdUserIds = []
const createdSkillNames = []

async function api(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'content-type': 'application/json' } : {}),
      ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
      ...(options.headers || {}),
    },
  })

  return { status: response.status, body: await response.json() }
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

async function addSkill(token, label, type) {
  const name = `${label} ${Date.now()}-${Math.random().toString(16).slice(2)}`
  createdSkillNames.push(name)
  const result = await api('/api/users/me/skills', {
    method: 'POST',
    token,
    body: JSON.stringify({
      name,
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

test('active exchange APIs support authenticated listing, details, and completion', async () => {
  const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`
  const studentA = await register('Phase 6 A', `phase6-a-${suffix}@example.com`)
  const studentB = await register('Phase 6 B', `phase6-b-${suffix}@example.com`)
  const unrelated = await register('Phase 6 C', `phase6-c-${suffix}@example.com`)

  const offeredSkill = await addSkill(studentA.token, 'Python', 'teach')
  const requestedSkill = await addSkill(studentA.token, 'UI/UX', 'learn')

  const createRequest = await api('/api/exchange-requests', {
    method: 'POST',
    token: studentA.token,
    body: JSON.stringify({
      receiverId: studentB.user.id,
      offeredSkills: [offeredSkill],
      requestedSkills: [requestedSkill],
      message: 'Phase 6 integration request',
    }),
  })
  assert.equal(createRequest.status, 201)
  const requestId = createRequest.body.request.id

  const acceptRequest = await api(`/api/exchange-requests/${requestId}/accept`, {
    method: 'PATCH',
    token: studentB.token,
  })
  assert.equal(acceptRequest.status, 200)
  assert.equal(acceptRequest.body.request.status, 'accepted')
  assert.equal(acceptRequest.body.exchange.status, 'active')
  const exchangeId = acceptRequest.body.exchange.id

  const activeList = await api('/api/exchanges?status=active', {
    token: studentA.token,
  })
  assert.equal(activeList.status, 200)
  assert.ok(activeList.body.exchanges.some((item) => item.id === exchangeId))

  const completedListBefore = await api('/api/exchanges?status=completed', {
    token: studentA.token,
  })
  assert.equal(completedListBefore.status, 200)
  assert.ok(!completedListBefore.body.exchanges.some((item) => item.id === exchangeId))

  const details = await api(`/api/exchanges/${exchangeId}`, {
    token: studentB.token,
  })
  assert.equal(details.status, 200)
  assert.equal(details.body.exchange.status, 'active')
  assert.equal(details.body.exchange.participants.length, 2)
  assert.equal(details.body.exchange.request.status, 'accepted')
  assert.ok(!JSON.stringify(details.body).includes(studentA.user.email))
  assert.ok(!JSON.stringify(details.body).includes(studentB.user.email))

  const unrelatedDetails = await api(`/api/exchanges/${exchangeId}`, {
    token: unrelated.token,
  })
  assert.equal(unrelatedDetails.status, 403)

  const unauthorizedComplete = await api(`/api/exchanges/${exchangeId}/complete`, {
    method: 'PATCH',
    token: unrelated.token,
  })
  assert.equal(unauthorizedComplete.status, 403)

  const complete = await api(`/api/exchanges/${exchangeId}/complete`, {
    method: 'PATCH',
    token: studentA.token,
  })
  assert.equal(complete.status, 200)
  assert.equal(complete.body.exchange.status, 'completed')
  assert.ok(complete.body.exchange.completedAt)

  const completedListAfter = await api('/api/exchanges?status=completed', {
    token: studentB.token,
  })
  assert.equal(completedListAfter.status, 200)
  assert.ok(completedListAfter.body.exchanges.some((item) => item.id === exchangeId))

  const invalidTransition = await api(`/api/exchanges/${exchangeId}/complete`, {
    method: 'PATCH',
    token: studentB.token,
  })
  assert.equal(invalidTransition.status, 409)

  const invalidId = await api('/api/exchanges/not-an-object-id', {
    token: studentA.token,
  })
  assert.equal(invalidId.status, 400)

  const missingExchange = await api(
    `/api/exchanges/${new mongoose.Types.ObjectId().toString()}`,
    { token: studentA.token },
  )
  assert.equal(missingExchange.status, 404)
})
