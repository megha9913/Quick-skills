import 'dotenv/config'
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import mongoose from 'mongoose'
import app from '../src/app.js'
import { connectDatabase, ensureCollections } from '../src/config/db.js'
import Exchange from '../src/models/Exchange.js'
import ExchangeRequest from '../src/models/ExchangeRequest.js'
import Review from '../src/models/Review.js'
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
    await Review.deleteMany({
      $or: [
        { reviewerId: { $in: createdUserIds } },
        { reviewedUserId: { $in: createdUserIds } },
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

test('review APIs enforce completed-exchange participation and calculate ratings', async () => {
  const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`
  const studentA = await register('Phase 10 A', `phase10-a-${suffix}@example.com`)
  const studentB = await register('Phase 10 B', `phase10-b-${suffix}@example.com`)
  const unrelated = await register(
    'Phase 10 C',
    `phase10-c-${suffix}@example.com`,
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
      message: 'Phase 10 integration request',
    }),
  })
  assert.equal(createRequest.status, 201)

  const acceptRequest = await api(
    `/api/exchange-requests/${createRequest.body.request.id}/accept`,
    { method: 'PATCH', token: studentB.token },
  )
  assert.equal(acceptRequest.status, 200)
  const exchangeId = acceptRequest.body.exchange.id

  const activeReview = await api(`/api/exchanges/${exchangeId}/reviews`, {
    method: 'POST',
    token: studentA.token,
    body: JSON.stringify({ rating: 5, comment: 'Great exchange' }),
  })
  assert.equal(activeReview.status, 409)

  const unrelatedReview = await api(`/api/exchanges/${exchangeId}/reviews`, {
    method: 'POST',
    token: unrelated.token,
    body: JSON.stringify({ rating: 5, comment: 'Not my exchange' }),
  })
  assert.equal(unrelatedReview.status, 403)

  const unauthenticatedReview = await api(
    `/api/exchanges/${exchangeId}/reviews`,
    {
      method: 'POST',
      body: JSON.stringify({ rating: 5, comment: 'No authentication' }),
    },
  )
  assert.equal(unauthenticatedReview.status, 401)

  const complete = await api(`/api/exchanges/${exchangeId}/complete`, {
    method: 'PATCH',
    token: studentA.token,
  })
  assert.equal(complete.status, 200)

  const invalidRating = await api(`/api/exchanges/${exchangeId}/reviews`, {
    method: 'POST',
    token: studentA.token,
    body: JSON.stringify({ rating: 6, comment: 'Too high' }),
  })
  assert.equal(invalidRating.status, 400)

  const invalidComment = await api(`/api/exchanges/${exchangeId}/reviews`, {
    method: 'POST',
    token: studentA.token,
    body: JSON.stringify({ rating: 5, comment: '   ' }),
  })
  assert.equal(invalidComment.status, 400)

  const reviewA = await api(`/api/exchanges/${exchangeId}/reviews`, {
    method: 'POST',
    token: studentA.token,
    body: JSON.stringify({ rating: 4, comment: 'Helpful and reliable' }),
  })
  assert.equal(reviewA.status, 201)
  assert.equal(reviewA.body.review.reviewer.id, studentA.user.id)
  assert.equal(reviewA.body.review.reviewedUser.id, studentB.user.id)
  assert.ok(!JSON.stringify(reviewA.body).includes(studentA.user.email))
  assert.ok(!JSON.stringify(reviewA.body).includes(studentB.user.email))

  const duplicate = await api(`/api/exchanges/${exchangeId}/reviews`, {
    method: 'POST',
    token: studentA.token,
    body: JSON.stringify({ rating: 5, comment: 'Duplicate review' }),
  })
  assert.equal(duplicate.status, 409)

  const reviewB = await api(`/api/exchanges/${exchangeId}/reviews`, {
    method: 'POST',
    token: studentB.token,
    body: JSON.stringify({ rating: 5, comment: 'Excellent partner' }),
  })
  assert.equal(reviewB.status, 201)

  const exchangeReviews = await api(`/api/exchanges/${exchangeId}/reviews`, {
    token: studentA.token,
  })
  assert.equal(exchangeReviews.status, 200)
  assert.equal(exchangeReviews.body.reviews.length, 2)
  assert.equal(exchangeReviews.body.summary.averageRating, 4.5)
  assert.equal(exchangeReviews.body.summary.totalReviews, 2)
  assert.equal(exchangeReviews.body.summary.distribution[4], 1)
  assert.equal(exchangeReviews.body.summary.distribution[5], 1)

  const unrelatedList = await api(`/api/exchanges/${exchangeId}/reviews`, {
    token: unrelated.token,
  })
  assert.equal(unrelatedList.status, 403)

  const userReviews = await api(`/api/users/${studentB.user.id}/reviews`)
  assert.equal(userReviews.status, 200)
  assert.equal(userReviews.body.summary.averageRating, 4)
  assert.equal(userReviews.body.summary.totalReviews, 1)
  assert.equal(userReviews.body.summary.distribution[4], 1)
  assert.ok(!JSON.stringify(userReviews.body).includes(studentA.user.email))
  assert.ok(!JSON.stringify(userReviews.body).includes(studentB.user.email))

  const invalidExchange = await api('/api/exchanges/not-an-object-id/reviews', {
    token: studentA.token,
  })
  assert.equal(invalidExchange.status, 400)

  const missingExchange = await api(
    `/api/exchanges/${new mongoose.Types.ObjectId().toString()}/reviews`,
    { token: studentA.token },
  )
  assert.equal(missingExchange.status, 404)

  const invalidUser = await api('/api/users/not-an-object-id/reviews')
  assert.equal(invalidUser.status, 400)

  const missingUser = await api(
    `/api/users/${new mongoose.Types.ObjectId().toString()}/reviews`,
  )
  assert.equal(missingUser.status, 404)
})
