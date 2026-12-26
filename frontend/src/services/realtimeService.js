import { io } from 'socket.io-client'
import { getAuthToken } from './apiClient'

export function createRealtimeConnection() {
  const token = getAuthToken()
  if (!token) return null

  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || '/api'
  const apiUrl = new URL(apiBaseUrl, window.location.origin)
  const socketPath = apiUrl.pathname.replace(/\/api\/?$/, '') || '/'

  return io(apiUrl.origin, {
    autoConnect: false,
    auth: { token },
    path: socketPath === '/'
      ? '/socket.io'
      : `${socketPath.replace(/\/$/, '')}/socket.io`,
  })
}
