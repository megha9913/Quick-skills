import apiClient, { setAuthToken } from './apiClient'

export async function registerAccount({ name, email, password }) {
  const response = await apiClient.post('/auth/register', {
    name,
    email,
    password,
  })

  setAuthToken(response.data.token)
  return response.data.user
}

export async function loginAccount({ email, password }) {
  const response = await apiClient.post('/auth/login', {
    email,
    password,
  })

  setAuthToken(response.data.token)
  return response.data.user
}

export async function getCurrentAccount() {
  const response = await apiClient.get('/auth/me')
  return response.data.user
}

export async function logoutAccount() {
  await apiClient.post('/auth/logout')
}

export async function changeAccountPassword({ currentPassword, newPassword, confirmPassword }) {
  const response = await apiClient.patch('/auth/password', {
    currentPassword,
    newPassword,
    confirmPassword,
  })
  return response.data
}

export async function requestPasswordReset(email) {
  const response = await apiClient.post('/auth/forgot-password', { email })
  return response.data
}

export async function resetAccountPassword({ token, newPassword, confirmPassword }) {
  const response = await apiClient.post('/auth/reset-password', {
    token,
    newPassword,
    confirmPassword,
  })
  return response.data
}
