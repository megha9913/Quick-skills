import 'dotenv/config'
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import mongoose from 'mongoose'
import app from '../src/app.js'
import { connectDatabase, ensureCollections } from '../src/config/db.js'
import Exchange from '../src/models/Exchange.js'
import ExchangeRequest from '../src/models/ExchangeRequest.js'
import Message from '../src/models/Message.js'
import Notification from '../src/models/Notification.js'
import Session from '../src/models/Session.js'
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
  process.env.LIVEKIT_API_KEY = 'test-livekit-api-key'
  process.env.LIVEKIT_API_SECRET = 'test-livekit-api-secret'
  process.env.LIVEKIT_URL = 'ws://livekit.test'
  process.env.LIVEKIT_TOKEN_TTL_SECONDS = '300'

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
    const exchanges = await Exchange.find({
      participants: { $in: createdUserIds },
    }).select('_id')
    await Session.deleteMany({ exchangeId: { $in: exchanges.map((item) => item._id) } })
    await Message.deleteMany({ senderId: { $in: createdUserIds } })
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

test('session APIs support scheduling, history, updates, cancellation, and completion', async () => {
  const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`
  const studentA = await register('Phase 8 A', `phase8-a-${suffix}@example.com`)
  const studentB = await register('Phase 8 B', `phase8-b-${suffix}@example.com`)
  const unrelated = await register('Phase 8 C', `phase8-c-${suffix}@example.com`)

  const offeredSkill = await addSkill(studentA.token, 'Python', 'teach')
  const requestedSkill = await addSkill(studentA.token, 'UI/UX', 'learn')

  const createRequest = await api('/api/exchange-requests', {
    method: 'POST',
    token: studentA.token,
    body: JSON.stringify({
      receiverId: studentB.user.id,
      offeredSkills: [offeredSkill],
      requestedSkills: [requestedSkill],
      message: 'Phase 8 integration request',
    }),
  })
  assert.equal(createRequest.status, 201)

  const acceptRequest = await api(
    `/api/exchange-requests/${createRequest.body.request.id}/accept`,
    { method: 'PATCH', token: studentB.token },
  )
  assert.equal(acceptRequest.status, 200)
  const exchangeId = acceptRequest.body.exchange.id

  const message = await api(`/api/exchanges/${exchangeId}/messages`, {
    method: 'POST',
    token: studentA.token,
    body: JSON.stringify({ content: 'Phase 8 message check' }),
  })
  assert.equal(message.status, 201)

  const future = new Date(Date.now() + 24 * 60 * 60 * 1000)
  const create = await api('/api/sessions', {
    method: 'POST',
    token: studentA.token,
    body: JSON.stringify({
      exchangeId,
      title: 'Python practice',
      description: 'Practice loops and data structures',
      scheduledAt: future.toISOString(),
      duration: 45,
    }),
  })
  assert.equal(create.status, 201)
  assert.equal(create.body.session.title, 'Python practice')
  assert.equal(create.body.session.status, 'scheduled')
  assert.equal(create.body.session.participants.length, 2)
  assert.ok(!JSON.stringify(create.body).includes(studentA.user.email))
  assert.ok(!JSON.stringify(create.body).includes(studentB.user.email))
  const sessionId = create.body.session.id

  const upcoming = await api('/api/sessions?period=upcoming', {
    token: studentB.token,
  })
  assert.equal(upcoming.status, 200)
  assert.ok(upcoming.body.sessions.some((item) => item.id === sessionId))

  const details = await api(`/api/sessions/${sessionId}`, {
    token: studentA.token,
  })
  assert.equal(details.status, 200)
  assert.equal(details.body.session.id, sessionId)

  const outsideWindow = await api(`/api/sessions/${sessionId}/call/token`, {
    method: 'POST',
    token: studentA.token,
  })
  assert.equal(outsideWindow.status, 409)

  const unauthorizedCall = await api(`/api/sessions/${sessionId}/call/token`, {
    method: 'POST',
    token: unrelated.token,
  })
  assert.equal(unauthorizedCall.status, 403)

  await Session.findByIdAndUpdate(sessionId, {
    scheduledAt: new Date(Date.now() - 60 * 1000),
  })
  const sessionCallToken = await api(
    `/api/sessions/${sessionId}/call/token`,
    { method: 'POST', token: studentB.token },
  )
  assert.equal(sessionCallToken.status, 200)
  assert.equal(sessionCallToken.body.session.id, sessionId)
  assert.equal(
    sessionCallToken.body.roomName,
    `quickskill-session-${sessionId}`,
  )
  assert.equal(sessionCallToken.body.participantIdentity, studentB.user.id)
  assert.ok(sessionCallToken.body.token)
  assert.ok(sessionCallToken.body.livekitUrl)

  await Session.findByIdAndUpdate(sessionId, {
    scheduledAt: future,
  })

  const update = await api(`/api/sessions/${sessionId}`, {
    method: 'PATCH',
    token: studentB.token,
    body: JSON.stringify({
      title: 'Python and data structures',
      duration: 60,
    }),
  })
  assert.equal(update.status, 200)
  assert.equal(update.body.session.title, 'Python and data structures')
  assert.equal(update.body.session.duration, 60)

  const unauthorizedUpdate = await api(`/api/sessions/${sessionId}`, {
    method: 'PATCH',
    token: unrelated.token,
    body: JSON.stringify({ title: 'Unauthorized update' }),
  })
  assert.equal(unauthorizedUpdate.status, 403)

  const invalidDate = await api('/api/sessions', {
    method: 'POST',
    token: studentA.token,
    body: JSON.stringify({
      exchangeId,
      title: 'Invalid date',
      scheduledAt: 'not-a-date',
      duration: 30,
    }),
  })
  assert.equal(invalidDate.status, 400)

  const invalidExchangeId = await api('/api/sessions', {
    method: 'POST',
    token: studentA.token,
    body: JSON.stringify({
      exchangeId: 'not-an-object-id',
      title: 'Invalid exchange',
      scheduledAt: future.toISOString(),
      duration: 30,
    }),
  })
  assert.equal(invalidExchangeId.status, 400)

  const missingExchange = await api('/api/sessions', {
    method: 'POST',
    token: studentA.token,
    body: JSON.stringify({
      exchangeId: new mongoose.Types.ObjectId().toString(),
      title: 'Missing exchange',
      scheduledAt: future.toISOString(),
      duration: 30,
    }),
  })
  assert.equal(missingExchange.status, 404)

  const emptyUpdate = await api(`/api/sessions/${sessionId}`, {
    method: 'PATCH',
    token: studentA.token,
    body: JSON.stringify({}),
  })
  assert.equal(emptyUpdate.status, 400)

  const pastDate = await api('/api/sessions', {
    method: 'POST',
    token: studentA.token,
    body: JSON.stringify({
      exchangeId,
      title: 'Past date',
      scheduledAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
      duration: 30,
    }),
  })
  assert.equal(pastDate.status, 400)

  const invalidId = await api('/api/sessions/not-an-object-id', {
    token: studentA.token,
  })
  assert.equal(invalidId.status, 400)

  const missingSession = await api(
    `/api/sessions/${new mongoose.Types.ObjectId().toString()}`,
    { token: studentA.token },
  )
  assert.equal(missingSession.status, 404)

  const pastSession = await Session.create({
    exchangeId,
    title: 'Past session',
    scheduledAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
    duration: 30,
  })
  await pastSession.populate({
    path: 'exchangeId',
    populate: [
      { path: 'participants' },
      { path: 'requestId', select: 'status' },
    ],
  })

  const past = await api('/api/sessions?period=past', {
    token: studentA.token,
  })
  assert.equal(past.status, 200)
  assert.ok(past.body.sessions.some((item) => item.id === pastSession._id.toString()))

  const expiredCall = await api(
    `/api/sessions/${pastSession._id}/call/token`,
    { method: 'POST', token: studentA.token },
  )
  assert.equal(expiredCall.status, 409)

  const complete = await api(`/api/sessions/${pastSession._id}/complete`, {
    method: 'PATCH',
    token: studentB.token,
  })
  assert.equal(complete.status, 200)
  assert.equal(complete.body.session.status, 'completed')

  const completedCall = await api(
    `/api/sessions/${pastSession._id}/call/token`,
    { method: 'POST', token: studentA.token },
  )
  assert.equal(completedCall.status, 409)

  const cancel = await api(`/api/sessions/${sessionId}`, {
    method: 'DELETE',
    token: studentB.token,
  })
  assert.equal(cancel.status, 200)
  assert.equal(cancel.body.session.status, 'cancelled')

  const cancelledCall = await api(`/api/sessions/${sessionId}/call/token`, {
    method: 'POST',
    token: studentA.token,
  })
  assert.equal(cancelledCall.status, 409)

  const invalidTransition = await api(`/api/sessions/${sessionId}`, {
    method: 'DELETE',
    token: studentA.token,
  })
  assert.equal(invalidTransition.status, 409)
})
