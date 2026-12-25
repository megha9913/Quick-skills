import { useEffect, useState } from 'react'
import {
  CalendarDays,
  CalendarPlus,
  MessageCircle,
  Phone,
  Video,
  X,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../useAuth'
import Avatar from '../components/Avatar'
import { getApiErrorMessage } from '../services/apiClient'
import CallPanel from '../components/CallPanel'
import { getExchanges } from '../services/exchangeService'
import {
  cancelSession,
  completeSession,
  createSession,
  getSession,
  getSessions,
  updateSession,
} from '../services/sessionService'

export default function Sessions() {
  const { user } = useAuth()
  const [tab, setTab] = useState('upcoming')
  const [upcoming, setUpcoming] = useState([])
  const [past, setPast] = useState([])
  const [upcomingLoading, setUpcomingLoading] = useState(true)
  const [pastLoading, setPastLoading] = useState(true)
  const [upcomingError, setUpcomingError] = useState('')
  const [pastError, setPastError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [scheduleOpen, setScheduleOpen] = useState(false)
  const [activeExchanges, setActiveExchanges] = useState([])
  const [exchangesLoading, setExchangesLoading] = useState(false)
  const [exchangesError, setExchangesError] = useState('')
  const [detailsSession, setDetailsSession] = useState(null)
  const [detailsLoading, setDetailsLoading] = useState(false)
  const [detailsError, setDetailsError] = useState('')
  const [editSession, setEditSession] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formError, setFormError] = useState('')
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')
  const [sessionCall, setSessionCall] = useState(null)

  useEffect(() => {
    const controller = new AbortController()

    async function loadLists() {
      try {
        const [upcomingData, pastData] = await Promise.all([
          getSessions('upcoming', controller.signal),
          getSessions('past', controller.signal),
        ])
        if (!controller.signal.aborted) {
          setUpcoming(upcomingData)
          setPast(pastData)
        }
      } catch (error) {
        if (error.code !== 'ERR_CANCELED') {
          const message = getApiErrorMessage(error)
          setUpcomingError(message)
          setPastError(message)
        }
      } finally {
        if (!controller.signal.aborted) {
          setUpcomingLoading(false)
          setPastLoading(false)
        }
      }
    }

    loadLists()
    return () => controller.abort()
  }, [reloadKey])

  async function refreshLists() {
    setUpcomingLoading(true)
    setPastLoading(true)
    setUpcomingError('')
    setPastError('')
    setReloadKey((current) => current + 1)
  }

  async function openSchedule() {
    setScheduleOpen(true)
    setFormError('')
    setExchangesLoading(true)
    setExchangesError('')

    try {
      const exchanges = await getExchanges('active')
      setActiveExchanges(exchanges)
    } catch (error) {
      setExchangesError(getApiErrorMessage(error))
    } finally {
      setExchangesLoading(false)
    }
  }

  async function schedule(event) {
    event.preventDefault()
    if (isSubmitting) return

    const form = new FormData(event.currentTarget)
    const exchangeId = form.get('exchangeId')
    const title = form.get('title')?.trim()
    const description = form.get('description')?.trim()
    const date = form.get('date')
    const time = form.get('time')
    const duration = Number(form.get('duration'))

    if (!exchangeId || !title || !date || !time || !duration) {
      setFormError('Complete all required session fields.')
      return
    }

    const scheduledAt = new Date(`${date}T${time}`)
    if (Number.isNaN(scheduledAt.getTime())) {
      setFormError('Enter a valid session date and time.')
      return
    }

    setIsSubmitting(true)
    setFormError('')

    try {
      await createSession({
        exchangeId,
        title,
        description,
        scheduledAt: scheduledAt.toISOString(),
        duration,
      })
      setScheduleOpen(false)
      setNotice('Session scheduled.')
      await refreshLists()
    } catch (error) {
      setFormError(getApiErrorMessage(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  async function openDetails(sessionId) {
    setDetailsLoading(true)
    setDetailsError('')
    setDetailsSession(null)

    try {
      setDetailsSession(await getSession(sessionId))
    } catch (error) {
      setDetailsError(getApiErrorMessage(error))
    } finally {
      setDetailsLoading(false)
    }
  }

  async function openEdit(sessionId) {
    setFormError('')
    setDetailsSession(null)
    setDetailsLoading(true)

    try {
      setEditSession(await getSession(sessionId))
    } catch (error) {
      setActionError(getApiErrorMessage(error))
    } finally {
      setDetailsLoading(false)
    }
  }

  async function edit(event) {
    event.preventDefault()
    if (isSubmitting || !editSession) return

    const form = new FormData(event.currentTarget)
    const title = form.get('title')?.trim()
    const description = form.get('description')?.trim()
    const date = form.get('date')
    const time = form.get('time')
    const duration = Number(form.get('duration'))

    if (!title || !date || !time || !duration) {
      setFormError('Complete all required session fields.')
      return
    }

    const scheduledAt = new Date(`${date}T${time}`)
    if (Number.isNaN(scheduledAt.getTime())) {
      setFormError('Enter a valid session date and time.')
      return
    }

    setIsSubmitting(true)
    setFormError('')

    try {
      await updateSession(editSession.id, {
        title,
        description,
        scheduledAt: scheduledAt.toISOString(),
        duration,
      })
      setEditSession(null)
      setNotice('Session updated.')
      await refreshLists()
    } catch (error) {
      setFormError(getApiErrorMessage(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  async function cancel(sessionId) {
    if (!window.confirm('Cancel this scheduled session?')) return

    setActionError('')
    setIsSubmitting(true)

    try {
      await cancelSession(sessionId)
      setNotice('Session cancelled.')
      await refreshLists()
    } catch (error) {
      setActionError(getApiErrorMessage(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  async function complete(sessionId) {
    setActionError('')
    setIsSubmitting(true)

    try {
      await completeSession(sessionId)
      setNotice('Session completed.')
      await refreshLists()
    } catch (error) {
      setActionError(getApiErrorMessage(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  function startSessionCall(session, type) {
    const other = session.participants.find(
      (participant) => participant.id !== user.id,
    )
    if (!other) return

    setSessionCall({
      session,
      call: {
        id: session.id,
        type,
        status: 'accepted',
        caller: {
          id: user.id,
          name: user.name,
        },
        receiver: other,
      },
    })
  }

  const active = tab === 'upcoming'

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      {notice && (
        <p
          role="status"
          className="rounded border border-success/30 bg-success-container px-4 py-3 text-sm text-success"
        >
          {notice}
        </p>
      )}
      {actionError && (
        <p role="alert" className="rounded bg-error-container px-4 py-3 text-sm text-on-error-container">
          {actionError}
        </p>
      )}

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div role="tablist" className="flex gap-2">
          <button
            role="tab"
            aria-selected={active}
            onClick={() => setTab('upcoming')}
            className={`rounded px-4 py-2 text-sm font-semibold ${active ? 'bg-primary text-white' : 'border border-outline-variant bg-surface text-on-surface-variant'}`}
          >
            Upcoming ({upcoming.length})
          </button>
          <button
            role="tab"
            aria-selected={!active}
            onClick={() => setTab('previous')}
            className={`rounded px-4 py-2 text-sm font-semibold ${!active ? 'bg-primary text-white' : 'border border-outline-variant bg-surface text-on-surface-variant'}`}
          >
            Previous ({past.length})
          </button>
        </div>
        <button
          onClick={openSchedule}
          className="inline-flex items-center gap-2 rounded bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover"
        >
          <CalendarPlus size={17} />
          Schedule Session
        </button>
      </div>

      {active ? (
        <SessionList
          sessions={upcoming}
          loading={upcomingLoading}
          error={upcomingError}
          emptyMessage="No upcoming sessions."
          userId={user.id}
          isSubmitting={isSubmitting}
          onRetry={refreshLists}
          onDetails={openDetails}
          onEdit={openEdit}
          onCancel={cancel}
          onComplete={complete}
        />
      ) : (
        <SessionList
          sessions={past}
          loading={pastLoading}
          error={pastError}
          emptyMessage="No previous sessions."
          userId={user.id}
          isSubmitting={isSubmitting}
          onRetry={refreshLists}
          onDetails={openDetails}
          onEdit={openEdit}
          onCancel={cancel}
          onComplete={complete}
        />
      )}

      {scheduleOpen && (
        <ScheduleDialog
          exchanges={activeExchanges}
          loading={exchangesLoading}
          error={exchangesError}
          formError={formError}
          isSubmitting={isSubmitting}
          userId={user.id}
          onClose={() => setScheduleOpen(false)}
          onRetry={openSchedule}
          onSubmit={schedule}
        />
      )}

      {editSession && (
        <EditDialog
          session={editSession}
          formError={formError}
          isSubmitting={isSubmitting}
          onClose={() => setEditSession(null)}
          onSubmit={edit}
        />
      )}

      {(detailsLoading || detailsSession || detailsError) && (
        <DetailsDialog
          session={detailsSession}
          loading={detailsLoading}
          error={detailsError}
          currentUserId={user.id}
          onStartCall={startSessionCall}
          onClose={() => {
            setDetailsSession(null)
            setDetailsError('')
          }}
        />
      )}
      {sessionCall && (
        <CallPanel
          call={sessionCall.call}
          currentUserId={user.id}
          mode="session"
          session={sessionCall.session}
          onClose={() => setSessionCall(null)}
        />
      )}
    </div>
  )
}

function SessionList({
  sessions,
  loading,
  error,
  emptyMessage,
  userId,
  isSubmitting,
  onRetry,
  onDetails,
  onEdit,
  onCancel,
  onComplete,
}) {
  if (loading) {
    return <p className="text-sm text-on-surface-variant">Loading sessions...</p>
  }

  if (error) {
    return (
      <div className="rounded border border-error/30 bg-error-container p-4 text-sm text-on-error-container">
        <p>{error}</p>
        <button type="button" onClick={onRetry} className="mt-2 font-semibold">
          Retry
        </button>
      </div>
    )
  }

  if (sessions.length === 0) {
    return (
      <p className="rounded border border-outline-variant bg-surface p-6 text-sm text-on-surface-variant">
        {emptyMessage}
      </p>
    )
  }

  return (
    <section className="flex flex-col gap-4">
      {sessions.map((session) => {
        const other = session.participants.find(
          (participant) => participant.id !== userId,
        )
        const canChange =
          session.status === 'scheduled' &&
          session.exchangeStatus === 'active'
        const canComplete =
          canChange && new Date(session.scheduledAt) <= new Date()

        return (
          <article
            key={session.id}
            className="flex flex-col justify-between gap-5 rounded-lg border border-outline-variant bg-surface p-6 shadow-sm md:flex-row md:items-center"
          >
            <div className="flex items-start gap-4">
              <ProfileImage participant={other} />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-title font-semibold">{session.title}</h2>
                  <StatusBadge status={session.status} />
                </div>
                <p className="mt-1 text-sm text-on-surface-variant">
                  With {other?.name || 'Exchange partner'}
                  {other?.college ? ` (${other.college})` : ''}
                </p>
                {session.description && (
                  <p className="mt-2 text-sm text-on-surface-variant">
                    {session.description}
                  </p>
                )}
                <p className="mt-2 flex items-center gap-1.5 font-mono text-xs text-on-surface-variant">
                  <CalendarDays size={14} className="text-primary" />
                  {formatSessionDate(session.scheduledAt)} · {session.duration} min
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onDetails(session.id)}
                className="rounded border border-outline-variant px-4 py-2 text-sm"
              >
                Details
              </button>
              {canChange && new Date(session.scheduledAt) > new Date() && (
                <>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => onEdit(session.id)}
                    className="rounded bg-secondary px-4 py-2 text-sm font-semibold text-on-secondary disabled:opacity-60"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => onCancel(session.id)}
                    className="rounded border border-error px-4 py-2 text-sm text-error disabled:opacity-60"
                  >
                    Cancel
                  </button>
                </>
              )}
              {canComplete && (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => onComplete(session.id)}
                  className="rounded bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                >
                  Mark Completed
                </button>
              )}
              <Link
                to={`/messages?exchangeId=${session.exchangeId}`}
                className="rounded bg-secondary px-4 py-2 text-sm font-semibold text-on-secondary"
              >
                <MessageCircle size={17} className="mr-2 inline" />
                Message
              </Link>
            </div>
          </article>
        )
      })}
    </section>
  )
}

function ScheduleDialog({
  exchanges,
  loading,
  error,
  formError,
  isSubmitting,
  userId,
  onClose,
  onRetry,
  onSubmit,
}) {
  const defaultDateTime = getDefaultDateTime()

  return (
    <Dialog title="Schedule Learning Session" onClose={onClose}>
      {loading && <p className="text-sm text-on-surface-variant">Loading exchanges...</p>}
      {!loading && error && (
        <div role="alert" className="text-sm text-error">
          <p>{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-2 font-semibold"
          >
            Retry
          </button>
        </div>
      )}
      {!loading && !error && exchanges.length === 0 && (
        <p className="text-sm text-on-surface-variant">
          No active exchanges are available for scheduling.
        </p>
      )}
      {!loading && !error && exchanges.length > 0 && (
        <form onSubmit={onSubmit} className="mt-5 flex flex-col gap-4">
          <label className="flex flex-col gap-1.5 text-sm">
            Exchange Partner
            <select name="exchangeId" required className="rounded border border-outline-variant px-3.5 py-2.5">
              {exchanges.map((exchange) => {
                const other = exchange.participants.find(
                  (participant) => participant.id !== userId,
                )
                return (
                  <option key={exchange.id} value={exchange.id}>
                    {other?.name || 'Exchange partner'}
                  </option>
                )
              })}
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-sm">
            Session Topic
            <input name="title" required maxLength={150} className="rounded border border-outline-variant px-3.5 py-2" />
          </label>
          <label className="flex flex-col gap-1.5 text-sm">
            Description
            <textarea name="description" maxLength={1000} rows={3} className="rounded border border-outline-variant px-3.5 py-2" />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-sm">
              Date
              <input name="date" type="date" required defaultValue={defaultDateTime.date} className="rounded border border-outline-variant px-3 py-2" />
            </label>
            <label className="flex flex-col gap-1.5 text-sm">
              Time
              <input name="time" type="time" required defaultValue={defaultDateTime.time} className="rounded border border-outline-variant px-3 py-2" />
            </label>
          </div>
          <label className="flex flex-col gap-1.5 text-sm">
            Duration (minutes)
            <input name="duration" type="number" required min={1} max={480} defaultValue={45} className="rounded border border-outline-variant px-3 py-2" />
          </label>
          {formError && <p role="alert" className="text-sm text-error">{formError}</p>}
          <div className="flex justify-end gap-3">
            <button type="button" onClick={onClose} className="rounded border border-outline-variant px-4 py-2 text-sm">Cancel</button>
            <button type="submit" disabled={isSubmitting} className="rounded bg-primary px-5 py-2 text-sm font-semibold text-white disabled:opacity-60">
              {isSubmitting ? 'Scheduling...' : 'Confirm Time'}
            </button>
          </div>
        </form>
      )}
    </Dialog>
  )
}

function EditDialog({ session, formError, isSubmitting, onClose, onSubmit }) {
  const dateTime = toDateTimeInputs(session.scheduledAt)

  return (
    <Dialog title="Edit Learning Session" onClose={onClose}>
      <form onSubmit={onSubmit} className="mt-5 flex flex-col gap-4">
        <label className="flex flex-col gap-1.5 text-sm">
          Session Topic
          <input name="title" required maxLength={150} defaultValue={session.title} className="rounded border border-outline-variant px-3.5 py-2" />
        </label>
        <label className="flex flex-col gap-1.5 text-sm">
          Description
          <textarea name="description" maxLength={1000} rows={3} defaultValue={session.description || ''} className="rounded border border-outline-variant px-3.5 py-2" />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-sm">
            Date
            <input name="date" type="date" required defaultValue={dateTime.date} className="rounded border border-outline-variant px-3 py-2" />
          </label>
          <label className="flex flex-col gap-1.5 text-sm">
            Time
            <input name="time" type="time" required defaultValue={dateTime.time} className="rounded border border-outline-variant px-3 py-2" />
          </label>
        </div>
        <label className="flex flex-col gap-1.5 text-sm">
          Duration (minutes)
          <input name="duration" type="number" required min={1} max={480} defaultValue={session.duration} className="rounded border border-outline-variant px-3 py-2" />
        </label>
        {formError && <p role="alert" className="text-sm text-error">{formError}</p>}
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className="rounded border border-outline-variant px-4 py-2 text-sm">Cancel</button>
          <button type="submit" disabled={isSubmitting} className="rounded bg-primary px-5 py-2 text-sm font-semibold text-white disabled:opacity-60">
            {isSubmitting ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}

function DetailsDialog({
  session,
  loading,
  error,
  currentUserId,
  onStartCall,
  onClose,
}) {
  const canJoin = session && canJoinSession(session)
  const other = session?.participants.find(
    (participant) => participant.id !== currentUserId,
  )

  return (
    <Dialog title="Session Details" onClose={onClose}>
      {loading && <p className="text-sm text-on-surface-variant">Loading details...</p>}
      {error && <p role="alert" className="text-sm text-error">{error}</p>}
      {session && (
        <div className="mt-5 flex flex-col gap-3 text-sm">
          <p><strong>Topic:</strong> {session.title}</p>
          {session.description && <p><strong>Description:</strong> {session.description}</p>}
          <p><strong>Date:</strong> {formatSessionDate(session.scheduledAt)}</p>
          <p><strong>Duration:</strong> {session.duration} minutes</p>
          <p><strong>Status:</strong> {session.status}</p>
          <p><strong>Exchange:</strong> {session.exchangeStatus}</p>
          <p><strong>Participants:</strong> {session.participants.map((participant) => participant.name).join(', ')}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onStartCall(session, 'voice')}
              disabled={!canJoin}
              className="inline-flex items-center gap-2 rounded bg-primary px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Phone size={16} />
              Voice Call
            </button>
            <button
              type="button"
              onClick={() => onStartCall(session, 'video')}
              disabled={!canJoin}
              className="inline-flex items-center gap-2 rounded bg-primary px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Video size={16} />
              Video Call
            </button>
          </div>
          {!canJoin && (
            <p className="text-xs text-on-surface-variant">
              Calls are available from 10 minutes before the scheduled start until the session ends.
            </p>
          )}
          {canJoin && (
            <p className="text-xs text-on-surface-variant">
              Join the same call with {other?.name || 'your exchange partner'}.
            </p>
          )}
        </div>
      )}
    </Dialog>
  )
}

function canJoinSession(session) {
  if (
    session.status !== 'scheduled' ||
    session.exchangeStatus !== 'active'
  ) {
    return false
  }

  const now = Date.now()
  const start = new Date(session.scheduledAt).getTime()
  const joinStartsAt = start - 10 * 60 * 1000
  const joinEndsAt = start + session.duration * 60 * 1000
  return now >= joinStartsAt && now <= joinEndsAt
}

function Dialog({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-on-surface/50 dark:bg-black/60 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-md rounded-lg border border-outline-variant bg-surface p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-lg font-bold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

function ProfileImage({ participant }) {
  return (
    <Avatar
      name={participant?.name}
      profileImage={participant?.profileImage}
      className="h-12 w-12 text-sm"
    />
  )
}

function StatusBadge({ status }) {
  const styles = {
    scheduled: 'bg-secondary text-on-secondary',
    completed: 'bg-success-container text-success',
    cancelled: 'bg-error-container text-on-error-container',
  }

  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${styles[status] || 'bg-surface-container text-on-surface-variant'}`}>
      {status}
    </span>
  )
}

function formatSessionDate(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Invalid date'
  return date.toLocaleString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function getDefaultDateTime() {
  const date = new Date(Date.now() + 24 * 60 * 60 * 1000)
  return toDateTimeInputs(date)
}

function toDateTimeInputs(value) {
  const date = new Date(value)
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60 * 1000)
  const [datePart, timePart] = local.toISOString().split('T')
  return {
    date: datePart,
    time: timePart.slice(0, 5),
  }
}
