import apiClient from './apiClient'

export async function getConversations(signal) {
  const response = await apiClient.get('/exchanges/conversations', {
    signal,
  })
  return response.data.conversations
}

export async function getExchangeMessages(exchangeId, signal) {
  const response = await apiClient.get(
    `/exchanges/${exchangeId}/messages`,
    { signal },
  )
  return response.data.messages
}

export async function sendExchangeMessage(exchangeId, content) {
  const response = await apiClient.post(
    `/exchanges/${exchangeId}/messages`,
    { content },
  )
  return response.data.data
}
