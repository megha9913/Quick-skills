import apiClient from './apiClient'

export async function getMyProfile() {
  const response = await apiClient.get('/users/me')
  return response.data.profile
}

export async function updateMyProfile(updates) {
  const response = await apiClient.patch('/users/me', updates)
  return response.data.profile
}

export async function getPublicProfile(userId) {
  const response = await apiClient.get(`/users/${userId}`)
  return response.data.profile
}

export async function getMySkills() {
  const response = await apiClient.get('/users/me/skills')
  return {
    teachSkills: response.data.teachSkills,
    learnSkills: response.data.learnSkills,
  }
}

export async function addMySkill(skill) {
  const response = await apiClient.post('/users/me/skills', skill)
  return response.data.skill
}

export async function updateMySkill(userSkillId, updates) {
  const response = await apiClient.patch(
    `/users/me/skills/${userSkillId}`,
    updates,
  )
  return response.data.skill
}

export async function removeMySkill(userSkillId) {
  await apiClient.delete(`/users/me/skills/${userSkillId}`)
}

export async function uploadMyProfilePhoto(file) {
  const formData = new FormData()
  formData.append('photo', file)
  const response = await apiClient.post('/users/me/photo', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return response.data.profileImage
}

export async function removeMyProfilePhoto() {
  const response = await apiClient.delete('/users/me/photo')
  return response.data.profileImage
}

export async function getStudents(params, signal) {
  const response = await apiClient.get('/users', { params, signal })
  return {
    students: response.data.students,
    pagination: response.data.pagination,
  }
}

export async function getStudentMatches(params, signal) {
  const response = await apiClient.get('/users/matches', {
    params,
    signal,
  })
  return {
    matches: response.data.matches,
    pagination: response.data.pagination,
  }
}
