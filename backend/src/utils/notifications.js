import Notification from '../models/Notification.js'

export async function createNotification(
  { userId, title, message, type },
  session,
) {
  const data = { userId, title, message, type }

  if (session) {
    const [notification] = await Notification.create([data], { session })
    return notification
  }

  return Notification.create(data)
}

export function emitNotification(io, notification) {
  if (!io || !notification) {
    return
  }

  io.to(`user:${notification.userId.toString()}`).emit('notification:new', {
    id: notification._id.toString(),
    title: notification.title,
    message: notification.message,
    type: notification.type,
    isRead: notification.isRead,
    createdAt: notification.createdAt,
    updatedAt: notification.updatedAt,
  })
}
