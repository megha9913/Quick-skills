import 'dotenv/config'
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import mongoose from 'mongoose'
import app from '../src/app.js'
import { connectDatabase, ensureCollections } from '../src/config/db.js'
import User from '../src/models/User.js'

let server
let baseUrl
const createdUserIds = []

async function api(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
      ...(options.headers || {}),
    },
  })
  return { status: response.status, body: await response.json() }
}

before(async () => {
  await connectDatabase()
  await ensureCollections()
  server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve))
  if (createdUserIds.length) await User.deleteMany({ _id: { $in: createdUserIds } })
  await mongoose.disconnect()
})

test('profile photos require authentication and accept only supported images', async () => {
  const email = `profile-photo-${Date.now()}-${Math.random().toString(16).slice(2)}@example.com`
  const registration = await api('/api/auth/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Photo Test', email, password: 'TestPass123' }),
  })
  assert.equal(registration.status, 201)
  createdUserIds.push(registration.body.user.id)

  const unauthorized = await api('/api/users/me/photo', { method: 'POST' })
  assert.equal(unauthorized.status, 401)

  const invalidForm = new FormData()
  invalidForm.append('photo', new Blob(['not an image'], { type: 'text/plain' }), 'notes.txt')
  const invalid = await fetch(`${baseUrl}/api/users/me/photo`, {
    method: 'POST',
    headers: { authorization: `Bearer ${registration.body.token}` },
    body: invalidForm,
  })
  assert.equal(invalid.status, 400)

  const pngBytes = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  ])
  const validForm = new FormData()
  validForm.append('photo', new Blob([pngBytes], { type: 'image/png' }), 'avatar.png')
  const upload = await fetch(`${baseUrl}/api/users/me/photo`, {
    method: 'POST',
    headers: { authorization: `Bearer ${registration.body.token}` },
    body: validForm,
  })
  assert.equal(upload.status, 200)
  const uploadBody = await upload.json()
  assert.ok(uploadBody.profileImage)

  const profile = await api('/api/users/me', { token: registration.body.token })
  assert.equal(profile.status, 200)
  assert.equal(profile.body.profile.profileImage, uploadBody.profileImage)

  const remove = await api('/api/users/me/photo', {
    method: 'DELETE',
    token: registration.body.token,
  })
  assert.equal(remove.status, 200)
})
