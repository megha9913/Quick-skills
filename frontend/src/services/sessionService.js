import apiClient from './apiClient'

export async function getSessions(period, signal) {
  const response = await apiClient.get('/sessions', {
    params: { period },
    signal,
  })
  return response.data.sessions
}

export async function getSession(sessionId) {
  const response = await apiClient.get(`/sessions/${sessionId}`)
  return response.data.session
}

export async function createSession(payload) {
  const response = await apiClient.post('/sessions', payload)
  return response.data.session
}

export async function updateSession(sessionId, payload) {
  const response = await apiClient.patch(`/sessions/${sessionId}`, payload)
  return response.data.session
}

export async function cancelSession(sessionId) {
  const response = await apiClient.delete(`/sessions/${sessionId}`)
  return response.data.session
}

export async function completeSession(sessionId) {
  const response = await apiClient.patch(`/sessions/${sessionId}/complete`)
  return response.data.session
}

export async function createSessionCallToken(sessionId) {
  const response = await apiClient.post(`/sessions/${sessionId}/call/token`)
  return {
    token: response.data.token,
    livekitUrl: response.data.livekitUrl,
  }
}
