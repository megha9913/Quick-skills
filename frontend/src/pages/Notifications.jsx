import { useEffect, useState } from 'react'
import {
  Award,
  CalendarDays,
  CheckCircle2,
  Inbox,
  MessageCircle,
} from 'lucide-react'
import { getApiErrorMessage } from '../services/apiClient'
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notificationService'
import { useAppState } from '../useAppState'

export default function Notifications() {
  const {
    unreadCount,
    decrementUnreadCount,
    markAllReadLocally,
    syncNotificationSummary,
    realtimeError,
  } = useAppState()
  const [filter, setFilter] = useState('All')
  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [pendingIds, setPendingIds] = useState([])
  const [markingAll, setMarkingAll] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const handleNotification = (event) => {
      const notification = event.detail
      if (filter === 'Unread' && notification.isRead) return
      setNotifications((current) => [
        notification,
        ...current.filter((item) => item.id !== notification.id),
      ])
    }

    window.addEventListener('quickskills:notification', handleNotification)
    return () =>
      window.removeEventListener(
        'quickskills:notification',
        handleNotification,
      )
  }, [filter])

  useEffect(() => {
    const controller = new AbortController()

    async function loadNotifications() {
      setLoading(true)
      setError('')

      try {
        const loadedNotifications = await getNotifications(
          filter === 'Unread',
          controller.signal,
        )
        if (controller.signal.aborted) return

        setNotifications(loadedNotifications)
        syncNotificationSummary(
          filter === 'Unread'
            ? loadedNotifications.length
            : loadedNotifications.filter((item) => !item.isRead).length,
          filter === 'All' ? loadedNotifications[0] || null : undefined,
        )
      } catch (requestError) {
        if (requestError.code !== 'ERR_CANCELED') {
          setError(getApiErrorMessage(requestError))
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    loadNotifications()
    return () => controller.abort()
  }, [filter, reloadKey, syncNotificationSummary])

  const markOne = async (notification) => {
    if (notification.isRead || pendingIds.includes(notification.id)) return

    setPendingIds((current) => [...current, notification.id])
    setError('')

    try {
      const updated = await markNotificationRead(notification.id)
      setNotifications((current) =>
        filter === 'Unread'
          ? current.filter((item) => item.id !== notification.id)
          : current.map((item) =>
              item.id === notification.id ? updated : item,
            ),
      )
      decrementUnreadCount()
    } catch (requestError) {
      setError(getApiErrorMessage(requestError))
    } finally {
      setPendingIds((current) =>
        current.filter((id) => id !== notification.id),
      )
    }
  }

  const markAll = async () => {
    if (markingAll) return

    setMarkingAll(true)
    setError('')

    try {
      await markAllNotificationsRead()
      setNotifications((current) =>
        filter === 'Unread'
          ? []
          : current.map((item) => ({ ...item, isRead: true })),
      )
      markAllReadLocally()
    } catch (requestError) {
      setError(getApiErrorMessage(requestError))
    } finally {
      setMarkingAll(false)
    }
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex gap-2">
          {['All', 'Unread'].map((item) => (
            <button
              key={item}
              onClick={() => setFilter(item)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${filter === item ? 'bg-primary text-white' : 'border border-outline-variant bg-surface text-on-surface-variant'}`}
            >
              {item}
            </button>
          ))}
        </div>
        <button
          onClick={markAll}
          disabled={markingAll || unreadCount === 0}
          className="text-sm font-semibold text-primary hover:underline disabled:opacity-50"
        >
          {markingAll ? 'Marking...' : 'Mark all as read'}
        </button>
      </div>

      <p className="text-sm text-on-surface-variant">
        {unreadCount} unread notification{unreadCount === 1 ? '' : 's'}
      </p>

      {error && (
        <div role="alert" className="rounded border border-error/30 bg-error-container p-4 text-sm text-on-error-container">
          <p>{error}</p>
          <button type="button" onClick={() => setReloadKey((current) => current + 1)} className="mt-2 font-semibold">
            Retry
          </button>
        </div>
      )}
      {realtimeError && (
        <p role="status" className="text-sm text-on-surface-variant">
          {realtimeError}
        </p>
      )}

      {loading ? (
        <p className="rounded border border-outline-variant bg-surface p-6 text-sm text-on-surface-variant">
          Loading notifications...
        </p>
      ) : notifications.length === 0 ? (
        <p className="rounded border border-outline-variant bg-surface p-6 text-sm text-on-surface-variant">
          {filter === 'Unread' ? 'No unread notifications.' : 'No notifications yet.'}
        </p>
      ) : (
        <section className="divide-y divide-outline-variant rounded-lg border border-outline-variant bg-surface shadow-sm">
          {notifications.map((notification) => {
            const Icon = getNotificationIcon(notification.type)
            return (
              <article
                key={notification.id}
                onClick={() => markOne(notification)}
                className={`flex cursor-pointer items-start justify-between gap-4 p-5 ${notification.isRead ? '' : 'bg-primary-container/40'}`}
              >
                <div className="flex items-start gap-3.5">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-secondary text-on-secondary">
                    <Icon size={19} />
                  </span>
                  <div>
                    <h2 className="text-sm font-semibold">{notification.title}</h2>
                    <p className="mt-1 text-sm text-on-surface-variant">
                      {notification.message}
                    </p>
                    <span className="mt-1 inline-block font-mono text-xs text-on-surface-variant">
                      {formatTime(notification.createdAt)}
                    </span>
                    <span className="ml-2 text-xs text-on-surface-variant">
                      {formatNotificationType(notification.type)}
                    </span>
                  </div>
                </div>
                {!notification.isRead && (
                  <span
                    aria-label="Unread"
                    className="mt-2 h-2.5 w-2.5 rounded-full bg-primary"
                  />
                )}
              </article>
            )
          })}
        </section>
      )}
    </div>
  )
}

function getNotificationIcon(type) {
  if (type.includes('message')) return MessageCircle
  if (type.includes('session')) return CalendarDays
  if (type.includes('exchange_request')) return Inbox
  if (type.includes('exchange')) return CheckCircle2
  if (type.includes('review')) return Award
  return Inbox
}

function formatNotificationType(type) {
  return type
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

function formatTime(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}
