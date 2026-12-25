import 'dotenv/config'
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createServer } from 'node:http'
import mongoose from 'mongoose'
import { io as createSocketClient } from 'socket.io-client'
import app from '../src/app.js'
import { connectDatabase, ensureCollections } from '../src/config/db.js'
import { createSocketServer } from '../src/realtime/socketServer.js'
import Exchange from '../src/models/Exchange.js'
import ExchangeRequest from '../src/models/ExchangeRequest.js'
import Message from '../src/models/Message.js'
import Notification from '../src/models/Notification.js'
import Skill from '../src/models/Skill.js'
import User from '../src/models/User.js'
import UserSkill from '../src/models/UserSkill.js'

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

before(async () => {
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
  if (io) await new Promise((resolve) => io.close(resolve))
  else if (server) await new Promise((resolve) => server.close(resolve))

  if (createdUserIds.length > 0) {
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

test('messaging APIs enforce accepted-exchange participation and chronological history', async () => {
  const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`
  const studentA = await register('Phase 7 A', `phase7-a-${suffix}@example.com`)
  const studentB = await register('Phase 7 B', `phase7-b-${suffix}@example.com`)
  const unrelated = await register('Phase 7 C', `phase7-c-${suffix}@example.com`)

  const offeredSkill = await addSkill(studentA.token, 'Python', 'teach')
  const requestedSkill = await addSkill(studentA.token, 'UI/UX', 'learn')

  const createRequest = await api('/api/exchange-requests', {
    method: 'POST',
    token: studentA.token,
    body: JSON.stringify({
      receiverId: studentB.user.id,
      offeredSkills: [offeredSkill],
      requestedSkills: [requestedSkill],
      message: 'Phase 7 integration request',
    }),
  })
  assert.equal(createRequest.status, 201)

  const acceptRequest = await api(
    `/api/exchange-requests/${createRequest.body.request.id}/accept`,
    { method: 'PATCH', token: studentB.token },
  )
  assert.equal(acceptRequest.status, 200)
  const exchangeId = acceptRequest.body.exchange.id

  const unauthenticatedSocket = createSocketClient(baseUrl, {
    transports: ['websocket'],
    reconnection: false,
  })
  const [socketError] = await new Promise((resolve, reject) => {
    unauthenticatedSocket.once('connect_error', (...args) => resolve(args))
    unauthenticatedSocket.once('connect', () =>
      reject(new Error('Unauthenticated Socket.IO connection was accepted')),
    )
  })
  assert.match(socketError.message, /Authentication required/)
  unauthenticatedSocket.disconnect()

  const receiverSocket = createSocketClient(baseUrl, {
    auth: { token: studentB.token },
    transports: ['websocket'],
    reconnection: false,
  })
  await new Promise((resolve, reject) => {
    receiverSocket.once('connect', resolve)
    receiverSocket.once('connect_error', reject)
  })

  const authCheck = await api('/api/auth/me', { token: studentA.token })
  assert.equal(authCheck.status, 200)

  const exchangeCheck = await api(`/api/exchanges/${exchangeId}`, {
    token: studentA.token,
  })
  assert.equal(exchangeCheck.status, 200)

  const receivedMessage = new Promise((resolve) =>
    receiverSocket.once('message:new', resolve),
  )
  const receivedNotification = new Promise((resolve) =>
    receiverSocket.once('notification:new', resolve),
  )
  const firstSend = await api(`/api/exchanges/${exchangeId}/messages`, {
    method: 'POST',
    token: studentA.token,
    body: JSON.stringify({ content: 'First message' }),
  })
  assert.equal(firstSend.status, 201)
  assert.equal(firstSend.body.data.content, 'First message')
  assert.equal(firstSend.body.data.sender.id, studentA.user.id)
  assert.equal(firstSend.body.data.receiver.id, studentB.user.id)
  assert.equal((await receivedMessage).id, firstSend.body.data.id)
  const notification = await receivedNotification
  assert.equal(notification.type, 'message_received')
  assert.equal(notification.isRead, false)
  assert.ok(!JSON.stringify(firstSend.body).includes(studentA.user.email))
  assert.ok(!JSON.stringify(firstSend.body).includes(studentB.user.email))

  const secondSend = await api(`/api/exchanges/${exchangeId}/messages`, {
    method: 'POST',
    token: studentB.token,
    body: JSON.stringify({ content: 'Second message' }),
  })
  assert.equal(secondSend.status, 201)

  const history = await api(`/api/exchanges/${exchangeId}/messages`, {
    token: studentA.token,
  })
  assert.equal(history.status, 200)
  assert.equal(history.body.messages.length, 2)
  assert.equal(history.body.messages[0].content, 'First message')
  assert.equal(history.body.messages[1].content, 'Second message')
  assert.ok(
    new Date(history.body.messages[0].createdAt) <=
      new Date(history.body.messages[1].createdAt),
  )

  const conversations = await api('/api/exchanges/conversations', {
    token: studentA.token,
  })
  assert.equal(conversations.status, 200)
  assert.ok(
    conversations.body.conversations.some(
      (conversation) => conversation.exchangeId === exchangeId,
    ),
  )
  const conversation = conversations.body.conversations.find(
    (item) => item.exchangeId === exchangeId,
  )
  assert.equal(conversation.latestMessage.content, 'Second message')

  const emptyMessage = await api(`/api/exchanges/${exchangeId}/messages`, {
    method: 'POST',
    token: studentA.token,
    body: JSON.stringify({ content: '   ' }),
  })
  assert.equal(emptyMessage.status, 400)

  const invalidId = await api('/api/exchanges/not-an-object-id/messages', {
    token: studentA.token,
  })
  assert.equal(invalidId.status, 400)

  const missingExchange = await api(
    `/api/exchanges/${new mongoose.Types.ObjectId().toString()}/messages`,
    { token: studentA.token },
  )
  assert.equal(missingExchange.status, 404)

  const unauthorizedHistory = await api(
    `/api/exchanges/${exchangeId}/messages`,
    { token: unrelated.token },
  )
  assert.equal(unauthorizedHistory.status, 403)

  const unauthorizedSend = await api(`/api/exchanges/${exchangeId}/messages`, {
    method: 'POST',
    token: unrelated.token,
    body: JSON.stringify({ content: 'Unauthorized message' }),
  })
  assert.equal(unauthorizedSend.status, 403)
  receiverSocket.disconnect()
})
