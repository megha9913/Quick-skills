import apiClient from './apiClient'

export async function getFavorites(signal) {
  const response = await apiClient.get('/favorites', { signal })
  return response.data.favorites
}

export async function addFavorite(userId) {
  const response = await apiClient.post(`/favorites/${userId}`)
  return response.data.favorite
}

export async function removeFavorite(userId) {
  await apiClient.delete(`/favorites/${userId}`)
}
