import axios from 'axios'

export const AUTH_TOKEN_KEY = 'quickskills_token'

export function getAuthToken() {
  return sessionStorage.getItem(AUTH_TOKEN_KEY)
}

export function setAuthToken(token) {
  sessionStorage.setItem(AUTH_TOKEN_KEY, token)
}

export function clearAuthToken() {
  sessionStorage.removeItem(AUTH_TOKEN_KEY)
}

export function clearQuickSkillUserData() {
  clearAuthToken()
  for (let index = sessionStorage.length - 1; index >= 0; index -= 1) {
    const key = sessionStorage.key(index)
    if (key && (
      key === AUTH_TOKEN_KEY ||
      key.startsWith('quickskills') ||
      key.includes('quickskill') ||
      key.toLowerCase().includes('skill')
    )) {
      sessionStorage.removeItem(key)
    }
  }
}

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  headers: {
    'Content-Type': 'application/json',
  },
})

apiClient.interceptors.request.use((config) => {
  const token = getAuthToken()

  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  } else if (config.headers?.Authorization) {
    delete config.headers.Authorization
  }

  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || ''
    const credentialOperation =
      url.includes('/auth/login') ||
      url.includes('/auth/register') ||
      url.includes('/auth/password')
    if (error.response?.status === 401 && !credentialOperation) {
      const requestAuth = error.config?.headers?.Authorization
      const currentToken = getAuthToken()
      const isCurrentSession =
        !requestAuth || (currentToken && requestAuth === `Bearer ${currentToken}`)

      if (isCurrentSession) {
        clearQuickSkillUserData()
        window.dispatchEvent(new Event('quickskills:unauthorized'))
      }
    }

    return Promise.reject(error)
  },
)

export function getApiErrorMessage(error) {
  const data = error.response?.data

  if (data?.errors?.length) {
    return data.errors.map((item) => item.message).join(' ')
  }

  if (data?.message) {
    return data.message
  }

  if (error.request) {
    return 'Unable to reach the server. Check your connection and try again.'
  }

  return error.message || 'Something went wrong. Please try again.'
}

export default apiClient
