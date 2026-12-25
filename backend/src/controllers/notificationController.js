import Notification from '../models/Notification.js'

function createHttpError(statusCode, message) {
  const error = new Error(message)
  error.statusCode = statusCode
  return error
}

function formatNotification(notification) {
  return {
    id: notification._id.toString(),
    title: notification.title,
    message: notification.message,
    type: notification.type,
    isRead: notification.isRead,
    createdAt: notification.createdAt,
    updatedAt: notification.updatedAt,
  }
}

export async function getNotifications(request, response, next) {
  try {
    const filters = { userId: request.userId }

    if (request.query.unread === 'true') {
      filters.isRead = false
    }

    const notifications = await Notification.find(filters).sort({
      createdAt: -1,
    })

    response.status(200).json({
      success: true,
      notifications: notifications.map(formatNotification),
    })
  } catch (error) {
    next(error)
  }
}

export async function markNotificationRead(request, response, next) {
  try {
    const notification = await Notification.findById(request.params.id)

    if (!notification) {
      throw createHttpError(404, 'Notification not found')
    }

    if (notification.userId.toString() !== request.userId.toString()) {
      throw createHttpError(403, 'You cannot access this notification')
    }

    notification.isRead = true
    await notification.save()

    response.status(200).json({
      success: true,
      message: 'Notification marked as read',
      notification: formatNotification(notification),
    })
  } catch (error) {
    next(error)
  }
}

export async function markAllNotificationsRead(request, response, next) {
  try {
    const result = await Notification.updateMany(
      { userId: request.userId, isRead: false },
      { $set: { isRead: true } },
    )

    response.status(200).json({
      success: true,
      message: 'All notifications marked as read',
      updatedCount: result.modifiedCount,
    })
  } catch (error) {
    next(error)
  }
}
