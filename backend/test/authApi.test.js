import 'dotenv/config'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { after, before, test } from 'node:test'
import { createServer } from 'node:http'
import mongoose from 'mongoose'
import { io as createSocketClient } from 'socket.io-client'
import app from '../src/app.js'
import { connectDatabase, ensureCollections } from '../src/config/db.js'
import RevokedToken from '../src/models/RevokedToken.js'
import User from '../src/models/User.js'
import { hashAuthToken } from '../src/utils/tokenRevocation.js'
import { createSocketServer } from '../src/realtime/socketServer.js'

let server
let io
let baseUrl
const createdUserIds = []
const createdTokenHashes = []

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

  if (createdTokenHashes.length > 0) {
    await RevokedToken.deleteMany({
      tokenHash: { $in: createdTokenHashes },
    })
  }
  if (createdUserIds.length > 0) {
    await User.deleteMany({ _id: { $in: createdUserIds } })
  }

  app.set('io', null)
  await mongoose.disconnect()
})

test('logout revokes only its token for REST and Socket.IO', async () => {
  const email = `auth-revocation-${Date.now()}-${Math.random()
    .toString(16)
    .slice(2)}@example.com`
  const password = 'TestPass123'
  const registration = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name: 'Auth Revocation Test', email, password }),
  })
  assert.equal(registration.status, 201)
  createdUserIds.push(registration.body.user.id)

  const token = registration.body.token
  const tokenHash = hashAuthToken(token)
  createdTokenHashes.push(tokenHash)
  assert.equal((await api('/api/auth/me', { token })).status, 200)

  const activeSocket = createSocketClient(baseUrl, {
    auth: { token },
    transports: ['websocket'],
    reconnection: false,
  })
  await new Promise((resolve, reject) => {
    activeSocket.once('connect', resolve)
    activeSocket.once('connect_error', reject)
  })
  const disconnected = new Promise((resolve, reject) => {
    const timeout = setTimeout(
      () => reject(new Error('Socket was not disconnected')),
      5000,
    )
    activeSocket.once('disconnect', () => {
      clearTimeout(timeout)
      resolve()
    })
  })

  const logout = await api('/api/auth/logout', { method: 'POST', token })
  assert.equal(logout.status, 200)
  assert.equal(logout.body.success, true)
  await disconnected
  activeSocket.disconnect()

  assert.ok(await RevokedToken.exists({ tokenHash }))
  assert.equal((await api('/api/auth/me', { token })).status, 401)
  assert.equal((await api('/api/users?search=Auth', { token })).status, 401)

  const rejectedSocket = createSocketClient(baseUrl, {
    auth: { token },
    transports: ['websocket'],
    reconnection: false,
  })
  const socketError = await new Promise((resolve, reject) => {
    rejectedSocket.once('connect_error', resolve)
    rejectedSocket.once('connect', () =>
      reject(new Error('A revoked Socket.IO token was accepted')),
    )
  })
  assert.match(socketError.message, /Invalid or expired token/)
  rejectedSocket.disconnect()

  const login = await api('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
  assert.equal(login.status, 200)
  assert.notEqual(login.body.token, token)
  assert.equal((await api('/api/auth/me', { token: login.body.token })).status, 200)
  assert.ok(!JSON.stringify(login.body).includes('passwordHash'))
})

test('password change verifies the current password and revokes the current token', async () => {
  const email = `password-change-${Date.now()}-${Math.random().toString(16).slice(2)}@example.com`
  const oldPassword = 'TestPass123'
  const newPassword = 'NewPass456'
  const registration = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name: 'Password Change Test', email, password: oldPassword }),
  })
  assert.equal(registration.status, 201)
  createdUserIds.push(registration.body.user.id)

  const token = registration.body.token
  const wrongCurrent = await api('/api/auth/password', {
    method: 'PATCH',
    token,
    body: JSON.stringify({ currentPassword: 'WrongPass123', newPassword }),
  })
  assert.equal(wrongCurrent.status, 401)

  const otherUser = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Other Password Test',
      email: `password-other-${Date.now()}-${Math.random().toString(16).slice(2)}@example.com`,
      password: 'OtherPass123',
    }),
  })
  assert.equal(otherUser.status, 201)
  createdUserIds.push(otherUser.body.user.id)

  const cannotChangeOtherPassword = await api('/api/auth/password', {
    method: 'PATCH',
    token,
    body: JSON.stringify({
      currentPassword: 'OtherPass123',
      newPassword,
    }),
  })
  assert.equal(cannotChangeOtherPassword.status, 401)

  const samePassword = await api('/api/auth/password', {
    method: 'PATCH',
    token,
    body: JSON.stringify({ currentPassword: oldPassword, newPassword: oldPassword }),
  })
  assert.equal(samePassword.status, 400)

  const mismatchedConfirmation = await api('/api/auth/password', {
    method: 'PATCH',
    token,
    body: JSON.stringify({
      currentPassword: oldPassword,
      newPassword,
      confirmPassword: 'DifferentPass456',
    }),
  })
  assert.equal(mismatchedConfirmation.status, 400)

  const changed = await api('/api/auth/password', {
    method: 'PATCH',
    token,
    body: JSON.stringify({
      currentPassword: oldPassword,
      newPassword,
      confirmPassword: newPassword,
    }),
  })
  assert.equal(changed.status, 200)
  createdTokenHashes.push(hashAuthToken(token))

  const oldLogin = await api('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password: oldPassword }),
  })
  assert.equal(oldLogin.status, 401)

  const newLogin = await api('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password: newPassword }),
  })
  assert.equal(newLogin.status, 200)
})

test('password reset updates only the matching account and rejects reused or invalid tokens', async () => {
  const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`
  const email = `password-reset-${suffix}@example.com`
  const oldPassword = 'OldPass123'
  const newPassword = 'ResetPass456'
  const registration = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Password Reset Test',
      email,
      password: oldPassword,
    }),
  })
  assert.equal(registration.status, 201)
  createdUserIds.push(registration.body.user.id)

  const otherUser = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Password Reset Other',
      email: `password-reset-other-${suffix}@example.com`,
      password: 'OtherPass123',
    }),
  })
  assert.equal(otherUser.status, 201)
  createdUserIds.push(otherUser.body.user.id)

  const unknownForgot = await api('/api/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({
      email: `unknown-${suffix}@example.com`,
    }),
  })
  assert.equal(unknownForgot.status, 200)
  assert.equal(unknownForgot.body.success, true)

  const registeredForgot = await api('/api/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  })
  assert.equal(registeredForgot.status, 200)
  assert.equal(registeredForgot.body.message, unknownForgot.body.message)

  const userWithoutReset = await User.findById(registration.body.user.id).select(
    '+passwordResetTokenHash +passwordResetExpiresAt',
  )
  assert.equal(userWithoutReset.passwordResetTokenHash, undefined)
  assert.equal(userWithoutReset.passwordResetExpiresAt, undefined)

  const resetToken = `reset-token-${suffix}`
  const resetTokenHash = createHash('sha256')
    .update(resetToken)
    .digest('hex')
  const user = await User.findById(registration.body.user.id)
  user.passwordResetTokenHash = resetTokenHash
  user.passwordResetExpiresAt = new Date(Date.now() + 20 * 60 * 1000)
  await user.save()

  const storedUser = await User.findById(registration.body.user.id).select(
    '+passwordResetTokenHash +passwordResetExpiresAt',
  )
  assert.equal(storedUser.passwordResetTokenHash, resetTokenHash)
  assert.notEqual(storedUser.passwordResetTokenHash, resetToken)

  const invalidReset = await api('/api/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({
      token: `invalid-${suffix}`,
      newPassword,
      confirmPassword: newPassword,
    }),
  })
  assert.equal(invalidReset.status, 400)

  const reset = await api('/api/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({
      token: resetToken,
      newPassword,
      confirmPassword: newPassword,
    }),
  })
  assert.equal(reset.status, 200)

  const reusedReset = await api('/api/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({
      token: resetToken,
      newPassword: 'ReusedPass789',
      confirmPassword: 'ReusedPass789',
    }),
  })
  assert.equal(reusedReset.status, 400)

  assert.equal(
    (await api('/api/auth/me', { token: registration.body.token })).status,
    401,
  )
  assert.equal(
    (
      await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password: oldPassword }),
      })
    ).status,
    401,
  )
  assert.equal(
    (
      await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password: newPassword }),
      })
    ).status,
    200,
  )
  assert.equal(
    (
      await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: otherUser.body.user.email,
          password: 'OtherPass123',
        }),
      })
    ).status,
    200,
  )

  const expiredToken = `expired-${suffix}`
  const expiredUser = await User.findById(registration.body.user.id)
  expiredUser.passwordResetTokenHash = createHash('sha256')
    .update(expiredToken)
    .digest('hex')
  expiredUser.passwordResetExpiresAt = new Date(Date.now() - 1000)
  await expiredUser.save()

  const expiredReset = await api('/api/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({
      token: expiredToken,
      newPassword: 'ExpiredPass789',
      confirmPassword: 'ExpiredPass789',
    }),
  })
  assert.equal(expiredReset.status, 400)
})
