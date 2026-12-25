import apiClient from './apiClient'

export async function getNotifications(unread = false, signal) {
  const response = await apiClient.get('/notifications', {
    params: unread ? { unread: true } : undefined,
    signal,
  })
  return response.data.notifications
}

export async function markNotificationRead(notificationId) {
  const response = await apiClient.patch(
    `/notifications/${notificationId}/read`,
  )
  return response.data.notification
}

export async function markAllNotificationsRead() {
  const response = await apiClient.patch('/notifications/read-all')
  return response.data.updatedCount
}
