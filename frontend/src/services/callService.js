import apiClient from './apiClient'

export async function createCall(exchangeId, type) {
  const response = await apiClient.post('/calls', { exchangeId, type })
  return response.data.call
}

export async function acceptCall(callId) {
  const response = await apiClient.post(`/calls/${callId}/accept`)
  return response.data.call
}

export async function rejectCall(callId) {
  const response = await apiClient.post(`/calls/${callId}/reject`)
  return response.data.call
}

export async function endCall(callId) {
  const response = await apiClient.post(`/calls/${callId}/end`)
  return response.data.call
}

export async function markCallMissed(callId) {
  const response = await apiClient.post(`/calls/${callId}/missed`)
  return response.data.call
}

export async function markCallFailed(callId) {
  const response = await apiClient.post(`/calls/${callId}/fail`)
  return response.data.call
}

export async function createCallToken(callId) {
  const response = await apiClient.post(`/calls/${callId}/token`)
  return {
    token: response.data.token,
    livekitUrl: response.data.livekitUrl,
  }
}

export async function getCallHistory(exchangeId, signal) {
  const response = await apiClient.get(`/calls/exchange/${exchangeId}`, {
    signal,
  })
  return response.data.calls
}
