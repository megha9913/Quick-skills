import 'dotenv/config'
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import mongoose from 'mongoose'
import app from '../src/app.js'
import { connectDatabase, ensureCollections } from '../src/config/db.js'
import ExchangeRequest from '../src/models/ExchangeRequest.js'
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
  await ExchangeRequest.deleteMany({
    $or: [
      { senderId: { $in: createdUserIds } },
      { receiverId: { $in: createdUserIds } },
    ],
  })
  await UserSkill.deleteMany({ userId: { $in: createdUserIds } })
  await User.deleteMany({ _id: { $in: createdUserIds } })
  if (createdSkillNames.length) await Skill.deleteMany({ name: { $in: createdSkillNames } })
  await mongoose.disconnect()
})

test('private skills remain isolated across account switches', async () => {
  const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`
  const register = async (name) => {
    const result = await api('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name,
        email: `${name.toLowerCase()}-${suffix}@example.com`,
        password: 'TestPass123',
      }),
    })
    assert.equal(result.status, 201)
    createdUserIds.push(result.body.user.id)
    return result.body
  }

  const megha = await register('Megha')
  const shriraj = await register('Shriraj')

  const addSkill = async (account, name, type, forgedUserId) => {
    createdSkillNames.push(name)
    return api('/api/users/me/skills', {
      method: 'POST',
      token: account.token,
      body: JSON.stringify({
        name,
        category: 'Programming',
        type,
        proficiencyLevel: 'intermediate',
        ...(forgedUserId ? { userId: forgedUserId } : {}),
      }),
    })
  }

  const shrirajOnly = `Shriraj Only ${suffix}`
  const sharedName = `Shared Skill ${suffix}`
  assert.equal((await addSkill(shriraj, shrirajOnly, 'teach', megha.user.id)).status, 201)
  assert.equal((await addSkill(shriraj, sharedName, 'learn')).status, 201)
  assert.equal((await addSkill(megha, sharedName, 'teach')).status, 201)

  const meghaProfile = await api('/api/users/me', { token: megha.token })
  const shrirajProfile = await api('/api/users/me', { token: shriraj.token })
  assert.equal(meghaProfile.status, 200)
  assert.equal(shrirajProfile.status, 200)

  assert.ok(meghaProfile.body.profile.teachSkills.some((item) => item.name === sharedName))
  assert.ok(!meghaProfile.body.profile.learnSkills.some((item) => item.name === shrirajOnly))
  assert.ok(!meghaProfile.body.profile.teachSkills.some((item) => item.name === shrirajOnly))
  assert.ok(shrirajProfile.body.profile.learnSkills.some((item) => item.name === sharedName))
  assert.ok(shrirajProfile.body.profile.teachSkills.some((item) => item.name === shrirajOnly))
  assert.ok(!shrirajProfile.body.profile.teachSkills.some((item) => item.name === sharedName))

  const shrirajEntry = shrirajProfile.body.profile.teachSkills.find((item) => item.name === shrirajOnly)
  const unauthorizedUpdate = await api(`/api/users/me/skills/${shrirajEntry.id}`, {
    method: 'PATCH',
    token: megha.token,
    body: JSON.stringify({ proficiencyLevel: 'expert' }),
  })
  assert.equal(unauthorizedUpdate.status, 404)

  const unauthorizedDelete = await api(`/api/users/me/skills/${shrirajEntry.id}`, {
    method: 'DELETE',
    token: megha.token,
  })
  assert.equal(unauthorizedDelete.status, 404)

  const shrirajAgain = await api('/api/users/me', { token: shriraj.token })
  assert.ok(shrirajAgain.body.profile.teachSkills.some((item) => item.name === shrirajOnly))

  const publicMegha = await api(`/api/users/${megha.user.id}`)
  const publicShriraj = await api(`/api/users/${shriraj.user.id}`)
  assert.equal(publicMegha.status, 200)
  assert.equal(publicShriraj.status, 200)
  assert.ok(publicMegha.body.profile.teachSkills.some((item) => item.name === sharedName))
  assert.ok(!publicMegha.body.profile.teachSkills.some((item) => item.name === shrirajOnly))
  assert.ok(publicShriraj.body.profile.teachSkills.some((item) => item.name === shrirajOnly))
  assert.ok(!publicShriraj.body.profile.teachSkills.some((item) => item.name === sharedName))

  const skillSearch = await api(
    `/api/users?search=${encodeURIComponent(shrirajOnly)}`,
    { token: megha.token },
  )
  assert.equal(skillSearch.status, 200)
  assert.ok(
    skillSearch.body.students.some((student) => student.id === shriraj.user.id),
  )

  const nameSearch = await api(
    '/api/users?search=Shriraj',
    { token: megha.token },
  )
  assert.equal(nameSearch.status, 200)
  assert.ok(
    nameSearch.body.students.some((student) => student.id === shriraj.user.id),
  )
})
