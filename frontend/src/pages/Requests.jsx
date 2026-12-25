import { useEffect, useState } from 'react'
import { Inbox, MessageCircle, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../useAuth'
import { getApiErrorMessage } from '../services/apiClient'
import {
  acceptExchangeRequest,
  cancelExchangeRequest,
  completeExchange,
  getExchanges,
  getReceivedRequests,
  getSentRequests,
  rejectExchangeRequest,
} from '../services/exchangeService'

const TABS = [
  ['incoming', 'Incoming'],
  ['outgoing', 'Outgoing'],
  ['accepted', 'Accepted'],
  ['completed', 'Completed'],
  ['rejected', 'Rejected'],
]

export default function Requests({ defaultTab = 'incoming' }) {
  const { user } = useAuth()
  const [tab, setTab] = useState(defaultTab)
  const [sent, setSent] = useState([])
  const [received, setReceived] = useState([])
  const [activeExchanges, setActiveExchanges] = useState([])
  const [completedExchanges, setCompletedExchanges] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [confirm, setConfirm] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [retryKey, setRetryKey] = useState(0)

  const load = async () => {
    try {
      const [sentResult, receivedResult, activeResult, completedResult] =
        await Promise.all([
          getSentRequests(),
          getReceivedRequests(),
          getExchanges('active'),
          getExchanges('completed'),
        ])
      setSent(sentResult)
      setReceived(receivedResult)
      setActiveExchanges(activeResult)
      setCompletedExchanges(completedResult)
    } catch (requestError) {
      setError(getApiErrorMessage(requestError))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const timeout = window.setTimeout(load, 0)
    return () => window.clearTimeout(timeout)
  }, [retryKey])

  const incoming = received.filter((item) => item.status === 'pending')
  const outgoing = sent
  const rejected = [...sent, ...received].filter(
    (item) => item.status === 'rejected',
  )
  const counts = {
    incoming: incoming.length,
    outgoing: outgoing.length,
    accepted: activeExchanges.length,
    completed: completedExchanges.length,
    rejected: rejected.length,
  }

  const runAction = async () => {
    setSubmitting(true)
    setError('')
    setStatus('')

    try {
      if (confirm.type === 'accept') {
        await acceptExchangeRequest(confirm.id)
        setStatus('Exchange request accepted.')
      } else if (confirm.type === 'reject') {
        await rejectExchangeRequest(confirm.id)
        setStatus('Exchange request rejected.')
      } else if (confirm.type === 'cancel') {
        await cancelExchangeRequest(confirm.id)
        setStatus('Exchange request cancelled.')
      } else if (confirm.type === 'complete') {
        await completeExchange(confirm.id)
        setStatus('Exchange marked completed.')
      }
      setConfirm(null)
      await load()
    } catch (requestError) {
      setError(getApiErrorMessage(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  const currentItems =
    tab === 'incoming'
      ? incoming
      : tab === 'outgoing'
        ? outgoing
        : tab === 'accepted'
          ? activeExchanges
          : tab === 'completed'
            ? completedExchanges
            : rejected

  if (loading) {
    return <div className="grid min-h-[60vh] place-items-center text-sm text-on-surface-variant">Loading requests and exchanges...</div>
  }

  return (
    <div className="mx-auto max-w-5xl">
      {error && (
        <div role="alert" className="mb-5 rounded border border-error-container bg-error-container p-3 text-sm text-on-error-container">
          <p>{error}</p>
          <button onClick={() => { setLoading(true); setError(''); setRetryKey((current) => current + 1) }} className="mt-2 rounded bg-on-error-container px-3 py-1.5 text-xs font-semibold text-error-container">Retry</button>
        </div>
      )}
      {status && <p role="status" className="mb-5 rounded border border-success-container bg-success-container p-3 text-sm text-on-success-container">{status}</p>}

      <div className="mb-6 flex gap-2 overflow-x-auto pb-1">
        {TABS.map(([key, label]) => (
          <button key={key} role="tab" aria-selected={tab === key} onClick={() => setTab(key)} className={`whitespace-nowrap rounded px-4 py-2 text-sm font-semibold ${tab === key ? 'bg-primary text-white' : 'border border-outline-variant bg-surface text-on-surface-variant'}`}>{label} ({counts[key]})</button>
        ))}
      </div>

      {currentItems.length ? (
        <div className="grid gap-4">
          {currentItems.map((item) =>
            tab === 'accepted' || tab === 'completed' ? (
              <ExchangeCard key={item.id} exchange={item} userId={user.id} completed={tab === 'completed'} onComplete={() => setConfirm({ type: 'complete', id: item.id, name: otherName(item, user.id) })} />
            ) : (
              <RequestCard key={item.id} request={item} tab={tab} userId={user.id} onAccept={() => setConfirm({ type: 'accept', id: item.id, name: item.sender.name })} onReject={() => setConfirm({ type: 'reject', id: item.id, name: item.sender.name })} onCancel={() => setConfirm({ type: 'cancel', id: item.id, name: item.receiver.name })} />
            ),
          )}
        </div>
      ) : (
        <section className="flex flex-col items-center rounded-lg border border-outline-variant bg-surface p-12 text-center">
          <Inbox size={28} className="text-primary" />
          <h2 className="mt-3 font-headline text-lg font-semibold">No {tab} requests</h2>
          <p className="mt-1 text-sm text-on-surface-variant">Explore students to find your next skill partner.</p>
        </section>
      )}

      {confirm && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-on-surface/50 dark:bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-lg border border-outline-variant bg-surface p-6 shadow-xl">
            <div className="flex justify-between"><h2 className="font-headline text-lg font-bold">Confirm Action</h2><button onClick={() => setConfirm(null)} aria-label="Close"><X size={20} /></button></div>
            <p className="mt-3 text-sm text-on-surface-variant">{confirmMessage(confirm)}</p>
            <div className="mt-5 flex justify-end gap-3">
              <button onClick={() => setConfirm(null)} className="rounded border border-outline-variant px-4 py-2 text-sm">Cancel</button>
              <button onClick={runAction} disabled={submitting} className="rounded bg-error px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{submitting ? 'Working...' : 'Confirm'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function RequestCard({ request, tab, userId, onAccept, onReject, onCancel }) {
  const incoming =
    tab === 'incoming' ||
    (tab === 'rejected' && request.receiverId === userId)
  const person = incoming ? request.sender : request.receiver
  const teach = incoming ? request.requestedSkills : request.offeredSkills
  const learn = incoming ? request.offeredSkills : request.requestedSkills
  const statusLabel = request.status === 'pending' ? 'Pending Review' : request.status === 'cancelled' ? 'Cancelled' : request.status === 'rejected' ? 'Rejected' : request.status === 'accepted' ? 'Accepted' : request.status

  return (
    <article className="rounded-lg border border-outline-variant bg-surface p-6 shadow-sm">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div><h2 className="font-title font-semibold">{person.name}</h2><p className="mt-1 text-sm text-on-surface-variant">{new Date(request.createdAt).toLocaleString()}</p></div>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${request.status === 'pending' ? 'bg-warning-container text-warning' : request.status === 'rejected' || request.status === 'cancelled' ? 'bg-error-container text-on-error-container' : 'bg-success-container text-success'}`}>{statusLabel}</span>
      </div>
      <div className="mt-5 grid gap-4 rounded bg-surface-subtle p-4 sm:grid-cols-2">
        <div><span className="text-xs text-on-surface-variant">You Teach</span><strong className="mt-1 block text-sm">{teach.map((item) => item.name).join(', ')}</strong></div>
        <div><span className="text-xs text-on-surface-variant">You Learn</span><strong className="mt-1 block text-sm">{learn.map((item) => item.name).join(', ')}</strong></div>
      </div>
      {request.message && <p className="mt-4 text-sm text-on-surface-variant">{request.message}</p>}
      <footer className="mt-5 flex flex-wrap justify-end gap-3 border-t border-outline-variant pt-4">
        {incoming && request.status === 'pending' && <>
          <button onClick={onReject} className="rounded bg-error-container px-4 py-2 text-sm font-semibold text-on-error-container">Reject</button>
          <button onClick={onAccept} className="rounded bg-primary px-5 py-2 text-sm font-semibold text-white">Accept Exchange</button>
        </>}
        {tab === 'outgoing' && request.status === 'pending' && <button onClick={onCancel} className="rounded border border-outline-variant px-4 py-2 text-sm">Cancel Request</button>}
        <Link to={`/students/${person.id}`} className="rounded bg-secondary px-4 py-2 text-sm font-semibold text-on-secondary">View Profile</Link>
      </footer>
    </article>
  )
}

function ExchangeCard({ exchange, userId, completed, onComplete }) {
  const other = exchange.participants.find((item) => item.id !== userId)
  const isSender = exchange.request.sender.id === userId
  const teach = isSender ? exchange.request.offeredSkills : exchange.request.requestedSkills
  const learn = isSender ? exchange.request.requestedSkills : exchange.request.offeredSkills

  return (
    <article className="rounded-lg border border-outline-variant bg-surface p-6 shadow-sm">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div><h2 className="font-title font-semibold">{other?.name || 'Exchange partner'}</h2><p className="mt-1 text-sm text-on-surface-variant">Started {new Date(exchange.startedAt).toLocaleString()}</p></div>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${completed ? 'bg-secondary text-on-secondary' : 'bg-success-container text-success'}`}>{completed ? 'Completed' : 'Active Exchange'}</span>
      </div>
      <div className="mt-5 grid gap-4 rounded bg-surface-subtle p-4 sm:grid-cols-2">
        <div><span className="text-xs text-on-surface-variant">You Teach</span><strong className="mt-1 block text-sm">{teach.map((item) => item.name).join(', ')}</strong></div>
        <div><span className="text-xs text-on-surface-variant">You Learn</span><strong className="mt-1 block text-sm">{learn.map((item) => item.name).join(', ')}</strong></div>
      </div>
      <footer className="mt-5 flex flex-wrap justify-end gap-3 border-t border-outline-variant pt-4">
        {!completed && <button onClick={onComplete} className="rounded bg-primary px-5 py-2 text-sm font-semibold text-white">Mark Completed</button>}
        {completed && <Link to={`/reviews?exchangeId=${exchange.id}`} className="rounded bg-primary px-5 py-2 text-sm font-semibold text-white">Review exchange</Link>}
        <Link to={`/messages?exchangeId=${exchange.id}`} className="inline-flex items-center gap-2 rounded bg-secondary px-5 py-2 text-sm font-semibold text-on-secondary"><MessageCircle size={16} />Open Chat</Link>
        {other && <Link to={`/students/${other.id}`} className="rounded border border-outline-variant px-4 py-2 text-sm">View Profile</Link>}
      </footer>
    </article>
  )
}

function otherName(exchange, userId) {
  return exchange.participants.find((item) => item.id !== userId)?.name || 'exchange partner'
}

function confirmMessage(confirm) {
  if (confirm.type === 'accept') return `Accept ${confirm.name}'s exchange request?`
  if (confirm.type === 'reject') return `Decline ${confirm.name}'s exchange request?`
  if (confirm.type === 'cancel') return `Cancel your exchange request to ${confirm.name}?`
  return `Mark your exchange with ${confirm.name} completed?`
}
