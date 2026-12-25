import 'dotenv/config'
import { afterAll, beforeAll, beforeEach, describe, expect, test } from '@jest/globals'
import mongoose from 'mongoose'
import request from 'supertest'
import app from '../src/app.js'
import { connectDatabase, ensureCollections } from '../src/config/db.js'
import ExchangeRequest from '../src/models/ExchangeRequest.js'
import RevokedToken from '../src/models/RevokedToken.js'
import Skill from '../src/models/Skill.js'
import User from '../src/models/User.js'
import UserSkill from '../src/models/UserSkill.js'

const createdUserIds = []
const createdSkillNames = []
let runSuffix
let userA
let userB

async function registerUser(label) {
  const response = await request(app).post('/api/auth/register').send({
    name: `Isolation ${label} ${runSuffix}`,
    email: `isolation-${label.toLowerCase()}-${runSuffix}@example.com`,
    password: 'TestPass123',
  })
  expect(response.status).toBe(201)
  createdUserIds.push(response.body.user.id)
  return response.body
}

async function addSkill(account, name, type, overrides = {}) {
  createdSkillNames.push(name)
  return request(app)
    .post('/api/users/me/skills')
    .set('Authorization', `Bearer ${account.token}`)
    .send({
      name,
      category: 'Programming',
      type,
      proficiencyLevel: 'beginner',
      ...overrides,
    })
}

async function getMySkills(account) {
  const response = await request(app)
    .get('/api/users/me/skills')
    .set('Authorization', `Bearer ${account.token}`)
  expect(response.status).toBe(200)
  return response.body
}

function allSkills(skillsBody) {
  return [...skillsBody.teachSkills, ...skillsBody.learnSkills]
}

beforeAll(async () => {
  await connectDatabase()
  await ensureCollections()
  runSuffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`
  userA = await registerUser('A')
  userB = await registerUser('B')
})

beforeEach(async () => {
  await UserSkill.deleteMany({ userId: { $in: createdUserIds } })
})

afterAll(async () => {
  await ExchangeRequest.deleteMany({
    $or: [
      { senderId: { $in: createdUserIds } },
      { receiverId: { $in: createdUserIds } },
    ],
  })
  await UserSkill.deleteMany({ userId: { $in: createdUserIds } })
  await User.deleteMany({ _id: { $in: createdUserIds } })
  if (createdSkillNames.length) {
    await Skill.deleteMany({ name: { $in: createdSkillNames } })
  }
  await RevokedToken.deleteMany({ expiresAt: { $gt: new Date() } }).catch(() => {})
  await mongoose.disconnect()
})

describe('skill ownership isolation', () => {
  test('Python can be shared across users and independently across teach/learn sections', async () => {
    const pythonName = `Python ${runSuffix}`

    const aTeach = await addSkill(userA, pythonName, 'teach')
    expect(aTeach.status).toBe(201)

    const bLearn = await addSkill(userB, pythonName, 'learn', {
      category: 'Other',
    })
    expect(bLearn.status).toBe(201)

    const aDuplicate = await addSkill(userA, pythonName, 'teach')
    expect(aDuplicate.status).toBe(409)

    const aLearn = await addSkill(userA, pythonName, 'learn')
    expect(aLearn.status).toBe(201)

    const aSkills = await getMySkills(userA)
    const bSkills = await getMySkills(userB)

    expect(aSkills.teachSkills.map((skill) => skill.name)).toContain(pythonName)
    expect(aSkills.learnSkills.map((skill) => skill.name)).toContain(pythonName)
    expect(bSkills.teachSkills.map((skill) => skill.name)).not.toContain(pythonName)
    expect(bSkills.learnSkills.map((skill) => skill.name)).toContain(pythonName)
  })

  test('1. A adds 3 skills and B adds 2, each user sees only their own', async () => {
    const aNames = [`A1 Skill 1 ${runSuffix}`, `A1 Skill 2 ${runSuffix}`, `A1 Skill 3 ${runSuffix}`]
    const bNames = [`B1 Skill 1 ${runSuffix}`, `B1 Skill 2 ${runSuffix}`]

    expect((await addSkill(userA, aNames[0], 'teach')).status).toBe(201)
    expect((await addSkill(userA, aNames[1], 'teach')).status).toBe(201)
    expect((await addSkill(userA, aNames[2], 'learn')).status).toBe(201)

    expect((await addSkill(userB, bNames[0], 'teach')).status).toBe(201)
    expect((await addSkill(userB, bNames[1], 'learn')).status).toBe(201)

    const aSkills = await getMySkills(userA)
    const bSkills = await getMySkills(userB)

    expect(allSkills(aSkills).map((s) => s.name).sort()).toEqual(aNames.sort())
    expect(allSkills(bSkills).map((s) => s.name).sort()).toEqual(bNames.sort())
    expect(aSkills.teachSkills).toHaveLength(2)
    expect(aSkills.learnSkills).toHaveLength(1)
    expect(bSkills.teachSkills).toHaveLength(1)
    expect(bSkills.learnSkills).toHaveLength(1)
  })

  test('2. B editing a skill does not change A skills (including shared skill names)', async () => {
    const sharedName = `Shared Edit ${runSuffix}`

    const aCreated = await addSkill(userA, sharedName, 'teach', {
      proficiencyLevel: 'intermediate',
    })
    const bCreated = await addSkill(userB, sharedName, 'teach', {
      proficiencyLevel: 'beginner',
    })
    expect(aCreated.status).toBe(201)
    expect(bCreated.status).toBe(201)
    expect(aCreated.body.skill).not.toHaveProperty('description')
    expect(bCreated.body.skill).not.toHaveProperty('description')

    const bUpdate = await request(app)
      .patch(`/api/users/me/skills/${bCreated.body.skill.id}`)
      .set('Authorization', `Bearer ${userB.token}`)
      .send({ proficiencyLevel: 'expert' })
    expect(bUpdate.status).toBe(200)
    expect(bUpdate.body.skill.proficiencyLevel).toBe('expert')

    const aAfter = await getMySkills(userA)
    const bAfter = await getMySkills(userB)
    expect(aAfter.teachSkills[0].proficiencyLevel).toBe('intermediate')
    expect(bAfter.teachSkills[0].proficiencyLevel).toBe('expert')
    expect(aAfter.teachSkills[0]).not.toHaveProperty('description')
    expect(bAfter.teachSkills[0]).not.toHaveProperty('description')
  })

  test('3. A deleting a skill does not change B skills (including shared skill names)', async () => {
    const sharedName = `Shared Delete ${runSuffix}`

    const aCreated = await addSkill(userA, sharedName, 'teach')
    const bCreated = await addSkill(userB, sharedName, 'teach')
    expect(aCreated.status).toBe(201)
    expect(bCreated.status).toBe(201)

    const aDelete = await request(app)
      .delete(`/api/users/me/skills/${aCreated.body.skill.id}`)
      .set('Authorization', `Bearer ${userA.token}`)
    expect(aDelete.status).toBe(200)

    const aAfter = await getMySkills(userA)
    const bAfter = await getMySkills(userB)
    expect(allSkills(aAfter)).toHaveLength(0)
    expect(allSkills(bAfter).map((s) => s.name)).toEqual([sharedName])
  })

  test('4. B attempting to edit or delete A skill by ID is rejected and A data is unchanged', async () => {
    const aSkillName = `Protected A ${runSuffix}`

    const aCreated = await addSkill(userA, aSkillName, 'teach', {
      proficiencyLevel: 'advanced',
    })
    expect(aCreated.status).toBe(201)
    const aEntryId = aCreated.body.skill.id

    const forbiddenUpdate = await request(app)
      .patch(`/api/users/me/skills/${aEntryId}`)
      .set('Authorization', `Bearer ${userB.token}`)
      .send({ proficiencyLevel: 'beginner' })
    expect([403, 404]).toContain(forbiddenUpdate.status)

    const forbiddenDelete = await request(app)
      .delete(`/api/users/me/skills/${aEntryId}`)
      .set('Authorization', `Bearer ${userB.token}`)
    expect([403, 404]).toContain(forbiddenDelete.status)

    const aAfter = await getMySkills(userA)
    expect(aAfter.teachSkills).toHaveLength(1)
    expect(aAfter.teachSkills[0].id).toBe(aEntryId)
    expect(aAfter.teachSkills[0].proficiencyLevel).toBe('advanced')
  })

  test('5. userId sent in request body is ignored and owner comes from JWT', async () => {
    const skillName = `Forged Owner ${runSuffix}`

    const createRes = await addSkill(userA, skillName, 'teach', {
      userId: userB.user.id,
    })
    expect(createRes.status).toBe(201)

    const aSkills = await getMySkills(userA)
    const bSkills = await getMySkills(userB)
    expect(allSkills(aSkills).map((s) => s.name)).toEqual([skillName])
    expect(allSkills(bSkills)).toHaveLength(0)

    const saved = await UserSkill.findById(createRes.body.skill.id).lean()
    expect(saved.userId.toString()).toBe(userA.user.id)
  })

  test('6. public discovery returns public skills only and does not add them to anyone profile', async () => {
    const aOnly = `Public Discovery A ${runSuffix}`

    expect((await addSkill(userA, aOnly, 'teach')).status).toBe(201)

    const discoveryRes = await request(app)
      .get('/api/users')
      .query({ search: `Isolation A ${runSuffix}` })
      .set('Authorization', `Bearer ${userB.token}`)
    expect(discoveryRes.status).toBe(200)
    expect(discoveryRes.body.students).toHaveLength(1)

    const discoveredA = discoveryRes.body.students[0]
    expect(discoveredA.id).toBe(userA.user.id)
    expect(discoveredA.email).toBeUndefined()
    expect(discoveredA.passwordHash).toBeUndefined()
    expect(discoveredA.teachSkills.map((s) => s.name)).toEqual([aOnly])

    const bSkills = await getMySkills(userB)
    expect(allSkills(bSkills)).toHaveLength(0)
  })
})
