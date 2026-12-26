import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { AppStateContext } from './storeContext'
import { useAuth } from './useAuth'
import {
  addFavorite,
  getFavorites,
  removeFavorite,
} from './services/favoriteService'
import { getNotifications } from './services/notificationService'
import { getApiErrorMessage } from './services/apiClient'
import { createRealtimeConnection } from './services/realtimeService'

const CallPanel = lazy(() => import('./components/CallPanel'))

export function AppStateProvider({ children }) {
  const { isAuthenticated, isLoading, user } = useAuth()
  const [favorites, setFavorites] = useState([])
  const [favoritesLoading, setFavoritesLoading] = useState(true)
  const [favoritesError, setFavoritesError] = useState('')
  const [favoritePendingIds, setFavoritePendingIds] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [latestNotification, setLatestNotification] = useState(null)
  const [notificationsLoading, setNotificationsLoading] = useState(true)
  const [notificationsError, setNotificationsError] = useState('')
  const [realtimeError, setRealtimeError] = useState('')
  const [incomingCall, setIncomingCall] = useState(null)
  const currentUserIdRef = useRef(user?.id)

  useLayoutEffect(() => {
    currentUserIdRef.current = user?.id
  }, [user?.id])

  const syncNotificationSummary = useCallback((count, latest) => {
    setUnreadCount(count)
    if (latest !== undefined) setLatestNotification(latest)
    setNotificationsError('')
  }, [])
  const refreshNotificationSummary = useCallback(async (signal) => {
    const requestUserId = currentUserIdRef.current
    setNotificationsLoading(true)
    setNotificationsError('')

    try {
      const notifications = await getNotifications(false, signal)
      if (signal?.aborted || currentUserIdRef.current !== requestUserId) return
      setLatestNotification(notifications[0] || null)
      setUnreadCount(notifications.filter((item) => !item.isRead).length)
    } catch (error) {
      if (
        error.code !== 'ERR_CANCELED' &&
        !signal?.aborted &&
        currentUserIdRef.current === requestUserId
      ) {
        setNotificationsError(getApiErrorMessage(error))
      }
    } finally {
      if (!signal?.aborted && currentUserIdRef.current === requestUserId) {
        setNotificationsLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    if (isLoading) return

    if (!isAuthenticated) {
      // oxlint-disable-next-line react/set-state-in-effect
      setFavorites([])
      setFavoritePendingIds([])
      setFavoritesLoading(false)
      setFavoritesError('')
      setUnreadCount(0)
      setLatestNotification(null)
      setNotificationsLoading(false)
      setNotificationsError('')
      setRealtimeError('')
      return
    }

    const controller = new AbortController()
    setFavorites([])
    setFavoritePendingIds([])
    setUnreadCount(0)
    setLatestNotification(null)
    setFavoritesError('')
    setNotificationsError('')

    async function loadState() {
      setFavoritesLoading(true)
      setFavoritesError('')

      try {
        const [favoriteResult] = await Promise.allSettled([
          getFavorites(controller.signal),
          refreshNotificationSummary(controller.signal),
        ])
        if (controller.signal.aborted) return

        if (favoriteResult.status === 'fulfilled') {
          setFavorites(favoriteResult.value)
        } else if (favoriteResult.reason.code !== 'ERR_CANCELED') {
          setFavoritesError(getApiErrorMessage(favoriteResult.reason))
        }

      } finally {
        if (!controller.signal.aborted) setFavoritesLoading(false)
      }
    }

    loadState()
    return () => controller.abort()
  }, [isAuthenticated, isLoading, refreshNotificationSummary, user?.id])

  useEffect(() => {
    if (isLoading || !isAuthenticated) return

    const socketUserId = user?.id
    const socket = createRealtimeConnection()
    if (!socket) return

    const handleConnect = () => {
      if (currentUserIdRef.current !== socketUserId) return
      setRealtimeError('')
    }
    const handleConnectError = () => {
      if (currentUserIdRef.current !== socketUserId) return
      setRealtimeError(
        'Live updates are temporarily unavailable. Some information may be delayed.',
      )
    }
    const handleNotification = (notification) => {
      if (currentUserIdRef.current !== socketUserId) return
      setLatestNotification(notification)
      if (!notification.isRead) {
        setUnreadCount((current) => current + 1)
      }
      window.dispatchEvent(
        new CustomEvent('quickskills:notification', {
          detail: notification,
        }),
      )
    }
    const handleMessage = (message) => {
      if (currentUserIdRef.current !== socketUserId) return
      window.dispatchEvent(
        new CustomEvent('quickskills:message', { detail: message }),
      )
    }
    const handleCall = (call) => {
      if (currentUserIdRef.current !== socketUserId) return

      setIncomingCall((current) => {
        if (call.receiver?.id === socketUserId && call.status === 'ringing') {
          return current && current.id !== call.id ? current : call
        }
        if (current?.id !== call.id) return current
        if (call.status === 'cancelled' || call.status === 'missed') {
          return null
        }
        return call
      })

      window.dispatchEvent(
        new CustomEvent('quickskills:call', { detail: call }),
      )
    }

    socket.on('connect', handleConnect)
    socket.on('connect_error', handleConnectError)
    socket.on('notification:new', handleNotification)
    socket.on('message:new', handleMessage)
    socket.on('call:incoming', handleCall)
    socket.on('call:accepted', handleCall)
    socket.on('call:rejected', handleCall)
    socket.on('call:cancelled', handleCall)
    socket.on('call:missed', handleCall)
    socket.on('call:failed', handleCall)
    socket.on('call:ended', handleCall)
    socket.connect()

    return () => {
      socket.off('connect', handleConnect)
      socket.off('connect_error', handleConnectError)
      socket.off('notification:new', handleNotification)
      socket.off('message:new', handleMessage)
      socket.off('call:incoming', handleCall)
      socket.off('call:accepted', handleCall)
      socket.off('call:rejected', handleCall)
      socket.off('call:cancelled', handleCall)
      socket.off('call:missed', handleCall)
      socket.off('call:failed', handleCall)
      socket.off('call:ended', handleCall)
      socket.disconnect()
    }
  }, [isAuthenticated, isLoading, user?.id])

  const refreshFavorites = async () => {
    const requestUserId = currentUserIdRef.current
    setFavoritesLoading(true)
    setFavoritesError('')

    try {
      const nextFavorites = await getFavorites()
      if (currentUserIdRef.current === requestUserId) {
        setFavorites(nextFavorites)
      }
    } catch (error) {
      if (currentUserIdRef.current === requestUserId) {
        setFavoritesError(getApiErrorMessage(error))
      }
    } finally {
      if (currentUserIdRef.current === requestUserId) {
        setFavoritesLoading(false)
      }
    }
  }

  const toggleFavorite = async (userId) => {
    if (favoritePendingIds.includes(userId)) return

    const requestUserId = currentUserIdRef.current
    const existing = favorites.find(
      (favorite) => favorite.student.id === userId,
    )
    setFavoritePendingIds((current) => [...current, userId])

    try {
      if (existing) {
        await removeFavorite(userId)
        if (currentUserIdRef.current === requestUserId) {
          setFavorites((current) =>
            current.filter((favorite) => favorite.student.id !== userId),
          )
        }
      } else {
        const favorite = await addFavorite(userId)
        if (currentUserIdRef.current === requestUserId) {
          setFavorites((current) => [
            favorite,
            ...current.filter(
              (item) => item.student.id !== favorite.student.id,
            ),
          ])
        }
      }
    } finally {
      if (currentUserIdRef.current === requestUserId) {
        setFavoritePendingIds((current) =>
          current.filter((id) => id !== userId),
        )
      }
    }
  }

  const value = {
    favorites,
    favoritesLoading,
    favoritesError,
    favoritePendingIds,
    unreadCount,
    latestNotification,
    notificationsLoading,
    notificationsError,
    realtimeError,
    syncNotificationSummary,
    refreshNotificationSummary: () => refreshNotificationSummary(),
    isFavorite: (userId) =>
      favorites.some((favorite) => favorite.student.id === userId),
    refreshFavorites,
    toggleFavorite,
    decrementUnreadCount: () =>
      setUnreadCount((current) => Math.max(0, current - 1)),
    markAllReadLocally: () => setUnreadCount(0),
  }

  const closeIncomingCall = useCallback((callId) => {
    setIncomingCall((current) => current?.id === callId ? null : current)
  }, [])
  const updateIncomingCall = useCallback((call) => {
    setIncomingCall((current) => current?.id === call.id ? call : current)
  }, [])
  const activeIncomingCall =
    isAuthenticated && incomingCall?.receiver?.id === user?.id
      ? incomingCall
      : null

  return (
    <AppStateContext.Provider value={value}>
      {children}
      {activeIncomingCall && (
        <Suspense fallback={null}>
          <CallPanel
            call={activeIncomingCall}
            currentUserId={user.id}
            onClose={() => closeIncomingCall(activeIncomingCall.id)}
            onCallUpdate={updateIncomingCall}
          />
        </Suspense>
      )}
    </AppStateContext.Provider>
  )
}
