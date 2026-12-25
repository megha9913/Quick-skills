import apiClient from './apiClient'

export async function createExchangeRequest(payload) {
  const response = await apiClient.post('/exchange-requests', payload)
  return response.data.request
}

export async function getSentRequests() {
  const response = await apiClient.get('/exchange-requests/sent')
  return response.data.requests
}

export async function getReceivedRequests() {
  const response = await apiClient.get('/exchange-requests/received')
  return response.data.requests
}

export async function getExchangeRequest(requestId) {
  const response = await apiClient.get(`/exchange-requests/${requestId}`)
  return response.data.request
}

export async function acceptExchangeRequest(requestId) {
  const response = await apiClient.patch(
    `/exchange-requests/${requestId}/accept`,
  )
  return response.data
}

export async function rejectExchangeRequest(requestId) {
  const response = await apiClient.patch(
    `/exchange-requests/${requestId}/reject`,
  )
  return response.data.request
}

export async function cancelExchangeRequest(requestId) {
  const response = await apiClient.patch(
    `/exchange-requests/${requestId}/cancel`,
  )
  return response.data.request
}

export async function getExchanges(status) {
  const response = await apiClient.get('/exchanges', {
    params: status ? { status } : undefined,
  })
  return response.data.exchanges
}

export async function getExchange(exchangeId) {
  const response = await apiClient.get(`/exchanges/${exchangeId}`)
  return response.data.exchange
}

export async function completeExchange(exchangeId) {
  const response = await apiClient.patch(`/exchanges/${exchangeId}/complete`)
  return response.data.exchange
}
