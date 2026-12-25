import 'dotenv/config'
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import mongoose from 'mongoose'
import app from '../src/app.js'
import { connectDatabase, ensureCollections } from '../src/config/db.js'
import Exchange from '../src/models/Exchange.js'
import ExchangeRequest from '../src/models/ExchangeRequest.js'
import Favorite from '../src/models/Favorite.js'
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
    await Favorite.deleteMany({
      $or: [
        { userId: { $in: createdUserIds } },
        { favoriteUserId: { $in: createdUserIds } },
      ],
    })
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

test('favorites and notifications enforce ownership and relevant event creation', async () => {
  const unauthenticatedFavorites = await api('/api/favorites')
  assert.equal(unauthenticatedFavorites.status, 401)

  const unauthenticatedNotifications = await api('/api/notifications')
  assert.equal(unauthenticatedNotifications.status, 401)

  const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`
  const studentA = await register('Phase 9 A', `phase9-a-${suffix}@example.com`)
  const studentB = await register('Phase 9 B', `phase9-b-${suffix}@example.com`)
  const unrelated = await register('Phase 9 C', `phase9-c-${suffix}@example.com`)

  const add = await api(`/api/favorites/${studentB.user.id}`, {
    method: 'POST',
    token: studentA.token,
  })

  test('users can update only their own skill proficiency', async () => {
    const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`
    const studentA = await register('Skill Owner', `skill-owner-${suffix}@example.com`)
    const studentB = await register('Other Student', `skill-other-${suffix}@example.com`)
    await addSkill(studentA.token, 'Skill Edit', 'teach')

    const skillList = await api('/api/users/me/skills', { token: studentA.token })
    const skill = skillList.body.teachSkills[0]
    assert.ok(skill?.id)

    const update = await api(`/api/users/me/skills/${skill.id}`, {
      method: 'PATCH',
      token: studentA.token,
      body: JSON.stringify({ proficiencyLevel: 'advanced' }),
    })
    assert.equal(update.status, 200)
    assert.equal(update.body.skill.proficiencyLevel, 'advanced')

    const persisted = await api('/api/users/me', { token: studentA.token })
    assert.equal(persisted.body.profile.teachSkills[0].proficiencyLevel, 'advanced')

    const unauthorized = await api(`/api/users/me/skills/${skill.id}`, {
      method: 'PATCH',
      token: studentB.token,
      body: JSON.stringify({ proficiencyLevel: 'expert' }),
    })
    assert.equal(unauthorized.status, 404)

    const invalidLevel = await api(`/api/users/me/skills/${skill.id}`, {
      method: 'PATCH',
      token: studentA.token,
      body: JSON.stringify({ proficiencyLevel: 'master' }),
    })
    assert.equal(invalidLevel.status, 400)

    const extraField = await api(`/api/users/me/skills/${skill.id}`, {
      method: 'PATCH',
      token: studentA.token,
      body: JSON.stringify({
        proficiencyLevel: 'expert',
        type: 'learn',
      }),
    })
    assert.equal(extraField.status, 400)
  })
  assert.equal(add.status, 201)
  assert.equal(add.body.favorite.student.id, studentB.user.id)
  assert.ok(!JSON.stringify(add.body).includes(studentB.user.email))

  const duplicate = await api(`/api/favorites/${studentB.user.id}`, {
    method: 'POST',
    token: studentA.token,
  })
  assert.equal(duplicate.status, 409)

  const selfFavorite = await api(`/api/favorites/${studentA.user.id}`, {
    method: 'POST',
    token: studentA.token,
  })
  assert.equal(selfFavorite.status, 400)

  const invalidFavorite = await api('/api/favorites/not-an-object-id', {
    method: 'POST',
    token: studentA.token,
  })
  assert.equal(invalidFavorite.status, 400)

  const missingFavorite = await api(
    `/api/favorites/${new mongoose.Types.ObjectId().toString()}`,
    { method: 'POST', token: studentA.token },
  )
  assert.equal(missingFavorite.status, 404)

  const listFavorites = await api('/api/favorites', { token: studentA.token })
  assert.equal(listFavorites.status, 200)
  assert.ok(
    listFavorites.body.favorites.some(
      (favorite) => favorite.student.id === studentB.user.id,
    ),
  )

  const remove = await api(`/api/favorites/${studentB.user.id}`, {
    method: 'DELETE',
    token: studentA.token,
  })
  assert.equal(remove.status, 200)

  const favoritesAfterRemove = await api('/api/favorites', {
    token: studentA.token,
  })
  assert.equal(favoritesAfterRemove.status, 200)
  assert.equal(
    favoritesAfterRemove.body.favorites.some(
      (favorite) => favorite.student.id === studentB.user.id,
    ),
    false,
  )

  const offeredSkill = await addSkill(studentA.token, 'Python', 'teach')
  const requestedSkill = await addSkill(studentA.token, 'UI/UX', 'learn')

  const createRequest = await api('/api/exchange-requests', {
    method: 'POST',
    token: studentA.token,
    body: JSON.stringify({
      receiverId: studentB.user.id,
      offeredSkills: [offeredSkill],
      requestedSkills: [requestedSkill],
      message: 'Phase 9 integration request',
    }),
  })
  assert.equal(createRequest.status, 201)

  const requestNotifications = await api('/api/notifications', {
    token: studentB.token,
  })
  assert.equal(requestNotifications.status, 200)
  assert.ok(
    requestNotifications.body.notifications.some(
      (notification) => notification.type === 'exchange_request_received',
    ),
  )

  const accept = await api(
    `/api/exchange-requests/${createRequest.body.request.id}/accept`,
    { method: 'PATCH', token: studentB.token },
  )
  assert.equal(accept.status, 200)
  const exchangeId = accept.body.exchange.id

  const message = await api(`/api/exchanges/${exchangeId}/messages`, {
    method: 'POST',
    token: studentA.token,
    body: JSON.stringify({ content: 'Phase 9 message notification' }),
  })
  assert.equal(message.status, 201)

  const future = new Date(Date.now() + 24 * 60 * 60 * 1000)
  const session = await api('/api/sessions', {
    method: 'POST',
    token: studentA.token,
    body: JSON.stringify({
      exchangeId,
      title: 'Phase 9 session',
      scheduledAt: future.toISOString(),
      duration: 45,
    }),
  })
  assert.equal(session.status, 201)

  const completeExchange = await api(`/api/exchanges/${exchangeId}/complete`, {
    method: 'PATCH',
    token: studentA.token,
  })
  assert.equal(completeExchange.status, 200)

  const studentBNotifications = await api('/api/notifications', {
    token: studentB.token,
  })
  assert.equal(studentBNotifications.status, 200)
  const studentBTypes = studentBNotifications.body.notifications.map(
    (notification) => notification.type,
  )
  assert.ok(studentBTypes.includes('exchange_request_received'))
  assert.ok(studentBTypes.includes('message_received'))
  assert.ok(studentBTypes.includes('session_scheduled'))
  assert.ok(studentBTypes.includes('exchange_completed'))

  const studentANotifications = await api('/api/notifications', {
    token: studentA.token,
  })
  assert.equal(studentANotifications.status, 200)
  assert.ok(
    studentANotifications.body.notifications.some(
      (notification) => notification.type === 'exchange_request_accepted',
    ),
  )

  const unread = await api('/api/notifications?unread=true', {
    token: studentB.token,
  })
  assert.equal(unread.status, 200)
  assert.ok(unread.body.notifications.length > 0)
  assert.ok(unread.body.notifications.every((item) => item.isRead === false))

  const notificationId = unread.body.notifications[0].id
  const markOne = await api(`/api/notifications/${notificationId}/read`, {
    method: 'PATCH',
    token: studentB.token,
  })
  assert.equal(markOne.status, 200)
  assert.equal(markOne.body.notification.isRead, true)

  const unauthorizedRead = await api(`/api/notifications/${notificationId}/read`, {
    method: 'PATCH',
    token: unrelated.token,
  })
  assert.equal(unauthorizedRead.status, 403)

  const invalidNotificationId = await api(
    '/api/notifications/not-an-object-id/read',
    { method: 'PATCH', token: studentB.token },
  )
  assert.equal(invalidNotificationId.status, 400)

  const missingNotification = await api(
    `/api/notifications/${new mongoose.Types.ObjectId().toString()}/read`,
    { method: 'PATCH', token: studentB.token },
  )
  assert.equal(missingNotification.status, 404)

  const markAll = await api('/api/notifications/read-all', {
    method: 'PATCH',
    token: studentB.token,
  })
  assert.equal(markAll.status, 200)

  const unreadAfter = await api('/api/notifications?unread=true', {
    token: studentB.token,
  })
  assert.equal(unreadAfter.status, 200)
  assert.equal(unreadAfter.body.notifications.length, 0)
})
