import apiClient from './apiClient'

export async function getExchangeReviews(exchangeId, signal) {
  const response = await apiClient.get(
    `/exchanges/${exchangeId}/reviews`,
    { signal },
  )
  return response.data
}

export async function submitExchangeReview(exchangeId, payload) {
  const response = await apiClient.post(
    `/exchanges/${exchangeId}/reviews`,
    payload,
  )
  return response.data
}

export async function getStudentReviews(userId, signal) {
  const response = await apiClient.get(`/users/${userId}/reviews`, {
    signal,
  })
  return response.data
}
