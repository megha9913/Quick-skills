import 'dotenv/config'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { after, before, test } from 'node:test'
import { createServer } from 'node:http'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import { io as createSocketClient } from 'socket.io-client'
import { TokenVerifier } from 'livekit-server-sdk'
import app from '../src/app.js'
import { connectDatabase, ensureCollections } from '../src/config/db.js'
import { createSocketServer } from '../src/realtime/socketServer.js'
import Call from '../src/models/Call.js'
import Exchange from '../src/models/Exchange.js'
import ExchangeRequest from '../src/models/ExchangeRequest.js'
import Notification from '../src/models/Notification.js'
import Skill from '../src/models/Skill.js'
import User from '../src/models/User.js'
import UserSkill from '../src/models/UserSkill.js'
import { expireRingingCalls } from '../src/services/callLifecycle.js'

let server
let io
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

async function connectSocket(token, onSocket) {
  const socket = createSocketClient(baseUrl, {
    auth: { token },
    transports: ['websocket'],
    reconnection: false,
  })
  onSocket?.(socket)
  await new Promise((resolve, reject) => {
    socket.once('connect', resolve)
    socket.once('connect_error', reject)
  })
  return socket
}

async function sendLiveKitWebhook(event, signatureSecret = 'test-livekit-api-secret') {
  const rawBody = JSON.stringify(event)
  const signature = jwt.sign(
    {
      sha256: createHash('sha256').update(rawBody).digest('base64'),
    },
    signatureSecret,
    { issuer: 'test-livekit-api-key', expiresIn: 300 },
  )
  return api('/api/calls/livekit-webhook', {
    method: 'POST',
    body: rawBody,
    headers: { authorization: signature },
  })
}

before(async () => {
  process.env.LIVEKIT_API_KEY = 'test-livekit-api-key'
  process.env.LIVEKIT_API_SECRET = 'test-livekit-api-secret'
  process.env.LIVEKIT_URL = 'wss://livekit.test'
  process.env.LIVEKIT_TOKEN_TTL_SECONDS = '300'
  process.env.CALL_RING_TIMEOUT_SECONDS = '30'

  await connectDatabase()
  await ensureCollections()
  server = createServer(app)
  io = createSocketServer(server)
  app.set('io', io)
  server.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  if (io) {
    await new Promise((resolve) => io.close(resolve))
  } else if (server) {
    await new Promise((resolve) => server.close(resolve))
  }

  if (createdUserIds.length > 0) {
    const exchanges = await Exchange.find({
      participants: { $in: createdUserIds },
    }).select('_id')
    await Call.deleteMany({
      exchangeId: { $in: exchanges.map((item) => item._id) },
    })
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

test('call APIs enforce exchange authorization, transitions, events, and tokens', async () => {
  const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`
  const studentA = await register('Call A', `call-a-${suffix}@example.com`)
  const studentB = await register('Call B', `call-b-${suffix}@example.com`)
  const unrelated = await register(
    'Call C',
    `call-c-${suffix}@example.com`,
  )

  const offeredSkill = await addSkill(studentA.token, 'Voice', 'teach')
  const requestedSkill = await addSkill(studentA.token, 'Video', 'learn')
  const createRequest = await api('/api/exchange-requests', {
    method: 'POST',
    token: studentA.token,
    body: JSON.stringify({
      receiverId: studentB.user.id,
      offeredSkills: [offeredSkill],
      requestedSkills: [requestedSkill],
      message: 'Call integration request',
    }),
  })
  assert.equal(createRequest.status, 201)

  const acceptRequest = await api(
    `/api/exchange-requests/${createRequest.body.request.id}/accept`,
    { method: 'PATCH', token: studentB.token },
  )
  assert.equal(acceptRequest.status, 200)
  const exchangeId = acceptRequest.body.exchange.id

  const callerSocket = await connectSocket(studentA.token)
  let receiverSocket = await connectSocket(studentB.token)
  const unrelatedSocket = await connectSocket(unrelated.token)
  let unrelatedIncomingCall = null
  unrelatedSocket.on('call:incoming', (call) => {
    unrelatedIncomingCall = call
  })

  const unauthenticated = await api('/api/calls', {
    method: 'POST',
    body: JSON.stringify({ exchangeId, type: 'voice' }),
  })
  assert.equal(unauthenticated.status, 401)

  const invalidType = await api('/api/calls', {
    method: 'POST',
    token: studentA.token,
    body: JSON.stringify({ exchangeId, type: 'screen' }),
  })
  assert.equal(invalidType.status, 400)

  const unauthorizedCall = await api('/api/calls', {
    method: 'POST',
    token: unrelated.token,
    body: JSON.stringify({ exchangeId, type: 'voice' }),
  })
  assert.equal(unauthorizedCall.status, 403)

  const incoming = new Promise((resolve) =>
    receiverSocket.once('call:incoming', resolve),
  )
  const concurrentCalls = await Promise.all([
    api('/api/calls', {
      method: 'POST',
      token: studentA.token,
      body: JSON.stringify({ exchangeId, type: 'voice' }),
    }),
    api('/api/calls', {
      method: 'POST',
      token: studentA.token,
      body: JSON.stringify({ exchangeId, type: 'video' }),
    }),
  ])
  const firstCall = concurrentCalls.find((result) => result.status === 201)
  assert.ok(firstCall)
  assert.equal(
    concurrentCalls.filter((result) => result.status === 409).length,
    1,
  )
  assert.equal(firstCall.status, 201)
  assert.equal(firstCall.body.call.status, 'ringing')
  assert.equal(firstCall.body.call.caller.id, studentA.user.id)
  assert.equal(firstCall.body.call.receiver.id, studentB.user.id)
  assert.match(firstCall.body.call.roomName, /^quickskill-call-/)
  assert.equal((await incoming).id, firstCall.body.call.id)
  await new Promise((resolve) => setTimeout(resolve, 50))
  assert.equal(unrelatedIncomingCall, null)

  const duplicateCall = await api('/api/calls', {
    method: 'POST',
    token: studentA.token,
    body: JSON.stringify({ exchangeId, type: 'video' }),
  })
  assert.equal(duplicateCall.status, 409)

  const callerAccept = await api(
    `/api/calls/${firstCall.body.call.id}/accept`,
    { method: 'POST', token: studentA.token },
  )
  assert.equal(callerAccept.status, 403)

  const unrelatedAccept = await api(
    `/api/calls/${firstCall.body.call.id}/accept`,
    { method: 'POST', token: unrelated.token },
  )
  assert.equal(unrelatedAccept.status, 403)

  const ringingToken = await api(
    `/api/calls/${firstCall.body.call.id}/token`,
    { method: 'POST', token: studentA.token },
  )
  assert.equal(ringingToken.status, 409)

  const accepted = new Promise((resolve) =>
    callerSocket.once('call:accepted', resolve),
  )
  const acceptCall = await api(`/api/calls/${firstCall.body.call.id}/accept`, {
    method: 'POST',
    token: studentB.token,
  })
  assert.equal(acceptCall.status, 200)
  assert.equal(acceptCall.body.call.status, 'accepted')
  assert.equal((await accepted).id, firstCall.body.call.id)
  assert.ok(acceptCall.body.call.answeredAt)

  const authorizedHistory = await api(
    `/api/calls/exchange/${exchangeId}`,
    { token: studentB.token },
  )
  assert.equal(authorizedHistory.status, 200)
  assert.equal(authorizedHistory.body.calls.length, 1)
  assert.equal(
    authorizedHistory.body.calls[0].conversationId,
    exchangeId,
  )
  assert.equal(authorizedHistory.body.calls[0].status, 'accepted')

  const unauthorizedHistory = await api(
    `/api/calls/exchange/${exchangeId}`,
    { token: unrelated.token },
  )
  assert.equal(unauthorizedHistory.status, 403)

  const callerToken = await api(
    `/api/calls/${firstCall.body.call.id}/token`,
    { method: 'POST', token: studentA.token },
  )
  assert.equal(callerToken.status, 200)
  assert.equal(callerToken.body.livekitUrl, 'wss://livekit.test')
  assert.equal(callerToken.body.participantIdentity, studentA.user.id)
  const callerClaims = await new TokenVerifier(
    'test-livekit-api-key',
    'test-livekit-api-secret',
  ).verify(callerToken.body.token)
  assert.equal(callerClaims.sub, studentA.user.id)
  assert.equal(callerClaims.video.room, firstCall.body.call.roomName)
  assert.equal(callerClaims.video.roomJoin, true)
  assert.equal(callerClaims.exp - callerClaims.nbf, 300)

  const receiverToken = await api(
    `/api/calls/${firstCall.body.call.id}/token`,
    { method: 'POST', token: studentB.token },
  )
  assert.equal(receiverToken.status, 200)
  assert.equal(receiverToken.body.participantIdentity, studentB.user.id)
  const receiverClaims = await new TokenVerifier(
    'test-livekit-api-key',
    'test-livekit-api-secret',
  ).verify(receiverToken.body.token)
  assert.equal(receiverClaims.sub, studentB.user.id)
  assert.equal(receiverClaims.video.room, firstCall.body.call.roomName)
  assert.notEqual(receiverClaims.sub, callerClaims.sub)

  await Call.updateOne(
    { _id: firstCall.body.call.id },
    {
      $set: {
        startedAt: new Date(Date.now() - 5200),
        connectedUserIds: [studentA.user.id, studentB.user.id],
      },
    },
  )

  const unauthorizedToken = await api(
    `/api/calls/${firstCall.body.call.id}/token`,
    { method: 'POST', token: unrelated.token },
  )
  assert.equal(unauthorizedToken.status, 403)

  const callerEnded = new Promise((resolve) =>
    callerSocket.once('call:ended', resolve),
  )
  const receiverEnded = new Promise((resolve) =>
    receiverSocket.once('call:ended', resolve),
  )
  const endFirstCall = await api(`/api/calls/${firstCall.body.call.id}/end`, {
    method: 'POST',
    token: studentA.token,
  })
  assert.equal(endFirstCall.status, 200)
  assert.equal(endFirstCall.body.call.status, 'ended')
  assert.equal(endFirstCall.body.call.endReason, 'ended')
  assert.ok(endFirstCall.body.call.durationSeconds >= 5)
  assert.equal((await callerEnded).status, 'ended')
  assert.equal((await receiverEnded).status, 'ended')

  const rejectedIncoming = new Promise((resolve) =>
    receiverSocket.once('call:incoming', resolve),
  )
  const rejectedCall = await api('/api/calls', {
    method: 'POST',
    token: studentA.token,
    body: JSON.stringify({ exchangeId, type: 'video' }),
  })
  assert.equal(rejectedCall.status, 201)
  assert.equal((await rejectedIncoming).id, rejectedCall.body.call.id)

  const rejected = new Promise((resolve) =>
    callerSocket.once('call:rejected', resolve),
  )
  const rejectResult = await api(
    `/api/calls/${rejectedCall.body.call.id}/reject`,
    { method: 'POST', token: studentB.token },
  )
  assert.equal(rejectResult.status, 200)
  assert.equal(rejectResult.body.call.status, 'rejected')
  assert.equal((await rejected).endReason, 'rejected')

  receiverSocket.disconnect()
  const cancelledCall = await api('/api/calls', {
    method: 'POST',
    token: studentA.token,
    body: JSON.stringify({ exchangeId, type: 'voice' }),
  })
  assert.equal(cancelledCall.status, 201)

  let restoredIncoming
  receiverSocket = await connectSocket(studentB.token, (socket) => {
    restoredIncoming = new Promise((resolve) =>
      socket.once('call:incoming', resolve),
    )
  })
  assert.equal((await restoredIncoming).id, cancelledCall.body.call.id)

  const cancelledEvent = new Promise((resolve) =>
    receiverSocket.once('call:cancelled', resolve),
  )
  const cancelResult = await api(
    `/api/calls/${cancelledCall.body.call.id}/end`,
    { method: 'POST', token: studentA.token },
  )
  assert.equal(cancelResult.status, 200)
  assert.equal(cancelResult.body.call.status, 'cancelled')
  assert.equal((await cancelledEvent).endReason, 'cancelled')

  const missedIncoming = new Promise((resolve) =>
    receiverSocket.once('call:incoming', resolve),
  )
  const missedCall = await api('/api/calls', {
    method: 'POST',
    token: studentA.token,
    body: JSON.stringify({ exchangeId, type: 'voice' }),
  })
  assert.equal(missedCall.status, 201)
  assert.equal((await missedIncoming).id, missedCall.body.call.id)
  await Call.updateOne(
    { _id: missedCall.body.call.id },
    { $set: { ringExpiresAt: new Date(Date.now() - 1000) } },
  )

  const missedEvent = new Promise((resolve) =>
    receiverSocket.once('call:missed', resolve),
  )
  const missedNotification = new Promise((resolve) =>
    receiverSocket.once('notification:new', resolve),
  )
  const missResult = await api(
    `/api/calls/${missedCall.body.call.id}/missed`,
    { method: 'POST', token: studentA.token },
  )
  assert.equal(missResult.status, 200)
  assert.equal(missResult.body.call.status, 'missed')
  assert.equal((await missedEvent).endReason, 'missed')
  assert.equal((await missedNotification).type, 'call_missed')

  const offlineMissedCall = await api('/api/calls', {
    method: 'POST',
    token: studentA.token,
    body: JSON.stringify({ exchangeId, type: 'video' }),
  })
  assert.equal(offlineMissedCall.status, 201)
  await Call.updateOne(
    { _id: offlineMissedCall.body.call.id },
    { $set: { ringExpiresAt: new Date(Date.now() - 1000) } },
  )
  await expireRingingCalls(io)
  const offlineHistory = await api(
    `/api/calls/exchange/${exchangeId}`,
    { token: studentB.token },
  )
  const offlineHistoryCall = offlineHistory.body.calls.find(
    (item) => item.id === offlineMissedCall.body.call.id,
  )
  assert.equal(offlineHistoryCall.status, 'missed')
  assert.ok(offlineHistoryCall.endedAt)
  const missedNotificationCount = await Notification.countDocuments({
    userId: studentB.user.id,
    type: 'call_missed',
  })
  await expireRingingCalls(io)
  assert.equal(
    await Notification.countDocuments({
      userId: studentB.user.id,
      type: 'call_missed',
    }),
    missedNotificationCount,
  )

  const failedIncoming = new Promise((resolve) =>
    receiverSocket.once('call:incoming', resolve),
  )
  const failedCall = await api('/api/calls', {
    method: 'POST',
    token: studentA.token,
    body: JSON.stringify({ exchangeId, type: 'video' }),
  })
  assert.equal(failedCall.status, 201)
  assert.equal((await failedIncoming).id, failedCall.body.call.id)

  const failedAccepted = new Promise((resolve) =>
    callerSocket.once('call:accepted', resolve),
  )
  const acceptFailedCall = await api(
    `/api/calls/${failedCall.body.call.id}/accept`,
    { method: 'POST', token: studentB.token },
  )
  assert.equal(acceptFailedCall.status, 200)
  assert.equal((await failedAccepted).status, 'accepted')

  const failedEvent = new Promise((resolve) =>
    receiverSocket.once('call:failed', resolve),
  )
  const failResult = await api(`/api/calls/${failedCall.body.call.id}/fail`, {
    method: 'POST',
    token: studentA.token,
  })
  assert.equal(failResult.status, 200)
  assert.equal(failResult.body.call.status, 'failed')
  assert.equal((await failedEvent).endReason, 'failed')

  const webhookCall = await api('/api/calls', {
    method: 'POST',
    token: studentA.token,
    body: JSON.stringify({ exchangeId, type: 'video' }),
  })
  assert.equal(webhookCall.status, 201)
  const webhookCallId = webhookCall.body.call.id
  const webhookAccept = await api(`/api/calls/${webhookCallId}/accept`, {
    method: 'POST',
    token: studentB.token,
  })
  assert.equal(webhookAccept.status, 200)

  const invalidSignature = await sendLiveKitWebhook(
    {
      event: 'participant_joined',
      room: { name: webhookCall.body.call.roomName },
      participant: { identity: studentA.user.id },
    },
    'incorrect-webhook-secret',
  )
  assert.equal(invalidSignature.status, 401)

  for (const identity of [studentA.user.id, studentB.user.id]) {
    const joined = await sendLiveKitWebhook({
      event: 'participant_joined',
      room: { name: webhookCall.body.call.roomName },
      participant: { identity },
    })
    assert.equal(joined.status, 200)
  }
  let connectedCall = await Call.findById(webhookCallId)
  assert.ok(connectedCall.startedAt)
  assert.equal(connectedCall.connectedUserIds.length, 2)
  await new Promise((resolve) => setTimeout(resolve, 1100))

  const left = await sendLiveKitWebhook({
    event: 'participant_left',
    room: { name: webhookCall.body.call.roomName },
    participant: { identity: studentB.user.id },
  })
  assert.equal(left.status, 200)
  connectedCall = await Call.findById(webhookCallId)
  assert.equal(connectedCall.status, 'ended')
  assert.ok(connectedCall.durationSeconds >= 1)

  const invalidCallId = await api('/api/calls/not-an-object-id/accept', {
    method: 'POST',
    token: studentB.token,
  })
  assert.equal(invalidCallId.status, 400)

  callerSocket.disconnect()
  receiverSocket.disconnect()
  unrelatedSocket.disconnect()
})
