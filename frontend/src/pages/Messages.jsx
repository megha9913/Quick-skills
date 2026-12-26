import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  FileText,
  Phone,
  PhoneIncoming,
  PhoneMissed,
  PhoneOutgoing,
  Search,
  Send,
  Video,
} from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../useAuth'
import { useAppState } from '../useAppState'
import Avatar from '../components/Avatar'
import { getApiErrorMessage } from '../services/apiClient'
import { createCall, getCallHistory } from '../services/callService'
import {
  getConversations,
  getExchangeMessages,
  sendExchangeMessage,
} from '../services/messageService'
import CallPanel from '../components/CallPanel'

export default function Messages() {
  const { user } = useAuth()
  const { realtimeError } = useAppState()
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedExchangeId = searchParams.get('exchangeId')
  const [conversations, setConversations] = useState([])
  const [selectedExchangeId, setSelectedExchangeId] =
    useState(requestedExchangeId)
  const [messageState, setMessageState] = useState({
    exchangeId: null,
    messages: [],
  })
  const [messageErrorState, setMessageErrorState] = useState({
    exchangeId: null,
    message: '',
  })
  const [callState, setCallState] = useState({
    exchangeId: null,
    calls: [],
  })
  const [callHistoryErrorState, setCallHistoryErrorState] = useState({
    exchangeId: null,
    message: '',
  })
  const [search, setSearch] = useState('')
  const [draft, setDraft] = useState('')
  const [conversationsLoading, setConversationsLoading] = useState(true)
  const [isSending, setIsSending] = useState(false)
  const [conversationReloadKey, setConversationReloadKey] = useState(0)
  const [messageReloadKey, setMessageReloadKey] = useState(0)
  const [conversationsError, setConversationsError] = useState('')
  const [sendError, setSendError] = useState('')
  const [callError, setCallError] = useState('')
  const [currentCall, setCurrentCall] = useState(null)
  const currentCallRef = useRef(null)
  const closedCallIdsRef = useRef(new Set())

  const requestedIsValid = conversations.some(
    (conversation) => conversation.exchangeId === requestedExchangeId,
  )
  const selectedIsValid = conversations.some(
    (conversation) => conversation.exchangeId === selectedExchangeId,
  )
  const activeId = requestedIsValid
    ? requestedExchangeId
    : selectedIsValid
      ? selectedExchangeId
      : conversations[0]?.exchangeId || null
  const activeIdRef = useRef(activeId)
  const messages = useMemo(
    () =>
      messageState.exchangeId === activeId ? messageState.messages : [],
    [activeId, messageState],
  )
  const messagesError =
    messageErrorState.exchangeId === activeId
      ? messageErrorState.message
      : ''
  const messagesLoading =
    Boolean(activeId) &&
    messageState.exchangeId !== activeId &&
    !messagesError
  const calls = useMemo(
    () => (callState.exchangeId === activeId ? callState.calls : []),
    [activeId, callState],
  )
  const callHistoryError =
    callHistoryErrorState.exchangeId === activeId
      ? callHistoryErrorState.message
      : ''

  useEffect(() => {
    activeIdRef.current = activeId
  }, [activeId])

  useEffect(() => {
    const handleMessage = (event) => {
      const incoming = event.detail
      setConversations((current) => {
        const existing = current.find(
          (conversation) => conversation.exchangeId === incoming.exchangeId,
        )
        if (!existing) return current
        return [
          { ...existing, latestMessage: incoming },
          ...current.filter(
            (conversation) => conversation.exchangeId !== incoming.exchangeId,
          ),
        ]
      })

      if (activeIdRef.current !== incoming.exchangeId) return
      setMessageState((current) => {
        const currentMessages =
          current.exchangeId === incoming.exchangeId ? current.messages : []
        if (currentMessages.some((message) => message.id === incoming.id)) {
          return current
        }
        return {
          exchangeId: incoming.exchangeId,
          messages: [...currentMessages, incoming],
        }
      })
    }

    window.addEventListener('quickskills:message', handleMessage)
    return () => window.removeEventListener('quickskills:message', handleMessage)
  }, [])

  useEffect(() => {
    const handleCall = (event) => {
      const incoming = event.detail
      const exchangeId = incoming.conversationId || incoming.exchangeId
      if (activeIdRef.current === exchangeId) {
        setCallState((current) => ({
          exchangeId,
          calls: upsertCall(
            current.exchangeId === exchangeId ? current.calls : [],
            incoming,
          ),
        }))
      }

      if (closedCallIdsRef.current.has(incoming.id)) return

      const current = currentCallRef.current
      if (incoming.caller?.id !== user.id && current?.id !== incoming.id) {
        return
      }
      if (current && current.id !== incoming.id) return

      currentCallRef.current = incoming
      setCurrentCall(incoming)
    }

    window.addEventListener('quickskills:call', handleCall)
    return () => window.removeEventListener('quickskills:call', handleCall)
  }, [user.id])

  const updateCurrentCall = useCallback((call) => {
    currentCallRef.current = call
    setCurrentCall(call)
    const exchangeId = call.conversationId || call.exchangeId
    if (activeIdRef.current === exchangeId) {
      setCallState((current) => ({
        exchangeId,
        calls: upsertCall(
          current.exchangeId === exchangeId ? current.calls : [],
          call,
        ),
      }))
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()

    async function loadConversations() {
      try {
        const data = await getConversations(controller.signal)
        setConversations(data)
      } catch (error) {
        if (error.code !== 'ERR_CANCELED') {
          setConversationsError(getApiErrorMessage(error))
        }
      } finally {
        if (!controller.signal.aborted) setConversationsLoading(false)
      }
    }

    loadConversations()
    return () => controller.abort()
  }, [conversationReloadKey])

  useEffect(() => {
    if (!activeId) {
      return
    }

    const controller = new AbortController()

    async function loadMessages() {
      try {
        const data = await getExchangeMessages(activeId, controller.signal)
        if (!controller.signal.aborted && activeIdRef.current === activeId) {
          setMessageState({ exchangeId: activeId, messages: data })
        }
      } catch (error) {
        if (
          error.code !== 'ERR_CANCELED' &&
          activeIdRef.current === activeId
        ) {
          setMessageErrorState({
            exchangeId: activeId,
            message: getApiErrorMessage(error),
          })
        }
      }
    }

    loadMessages()
    return () => controller.abort()
  }, [activeId, messageReloadKey])

  useEffect(() => {
    if (!activeId) return undefined

    const controller = new AbortController()

    async function loadCallHistory() {
      try {
        const data = await getCallHistory(activeId, controller.signal)
        if (!controller.signal.aborted && activeIdRef.current === activeId) {
          setCallState((current) => {
            const latestById = new Map(
              current.exchangeId === activeId
                ? current.calls.map((call) => [call.id, call])
                : [],
            )
            for (const call of data) {
              const latest = latestById.get(call.id)
              if (
                !latest ||
                new Date(call.updatedAt) >= new Date(latest.updatedAt)
              ) {
                latestById.set(call.id, call)
              }
            }
            return {
              exchangeId: activeId,
              calls: [...latestById.values()].sort(compareTimelineItems),
            }
          })
        }
      } catch (error) {
        if (
          error.code !== 'ERR_CANCELED' &&
          !controller.signal.aborted &&
          activeIdRef.current === activeId
        ) {
          setCallHistoryErrorState({
            exchangeId: activeId,
            message: getApiErrorMessage(error),
          })
        }
      }
    }

    loadCallHistory()
    return () => controller.abort()
  }, [activeId])

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return conversations.filter((conversation) => {
      const other = getOtherParticipant(conversation, user.id)
      const preview = conversation.latestMessage?.content || ''
      return `${other?.name || ''} ${preview}`.toLowerCase().includes(query)
    })
  }, [conversations, search, user.id])

  const active = conversations.find(
    (conversation) => conversation.exchangeId === activeId,
  )
  const other = active ? getOtherParticipant(active, user.id) : null
  const timeline = useMemo(
    () =>
      [
        ...messages.map((message) => ({ ...message, itemType: 'message' })),
        ...calls.map((call) => ({ ...call, itemType: 'call' })),
      ].sort(compareTimelineItems),
    [calls, messages],
  )

  const selectConversation = (exchangeId) => {
    setSelectedExchangeId(exchangeId)
    setMessageErrorState({ exchangeId: null, message: '' })
    setSendError('')
    setDraft('')
    setSearchParams({ exchangeId }, { replace: true })
  }

  const send = async (event) => {
    event.preventDefault()
    const content = draft.trim()

    if (!activeId || !content || isSending) return

    setIsSending(true)
    setSendError('')

    try {
      const sentMessage = await sendExchangeMessage(activeId, content)

      if (activeIdRef.current === activeId) {
        setMessageState((current) => {
          const currentMessages =
            current.exchangeId === activeId ? current.messages : []
          if (currentMessages.some((message) => message.id === sentMessage.id)) {
            return current
          }

          return {
            exchangeId: activeId,
            messages: [...currentMessages, sentMessage],
          }
        })
      }

      setConversations((current) => {
        const updated = current.find(
          (conversation) => conversation.exchangeId === activeId,
        )
        if (!updated) return current

        const nextConversation = {
          ...updated,
          latestMessage: sentMessage,
        }
        return [
          nextConversation,
          ...current.filter(
            (conversation) => conversation.exchangeId !== activeId,
          ),
        ]
      })
      setDraft('')
    } catch (error) {
      setSendError(getApiErrorMessage(error))
    } finally {
      setIsSending(false)
    }
  }

  const startCall = async (type) => {
    if (!activeId || currentCall) return

    setCallError('')
    try {
      const call = await createCall(activeId, type)
      updateCurrentCall(call)
    } catch (error) {
      setCallError(getApiErrorMessage(error))
    }
  }

  const closeCall = () => {
    const callId = currentCallRef.current?.id
    if (callId) closedCallIdsRef.current.add(callId)
    currentCallRef.current = null
    setCurrentCall(null)
  }

  return (
    <section className="mx-auto grid min-h-[620px] max-w-7xl overflow-hidden rounded-lg border border-outline-variant bg-surface shadow-sm lg:grid-cols-[320px_1fr]">
      {realtimeError && (
        <p role="status" className="col-span-full border-b border-outline-variant bg-surface-subtle px-4 py-2 text-sm text-on-surface-variant">
          {realtimeError}
        </p>
      )}
      <aside className="border-b border-outline-variant lg:border-b-0 lg:border-r">
        <div className="border-b border-outline-variant p-4">
          <label className="relative block">
            <Search
              size={16}
              className="absolute left-3 top-3 text-on-surface-variant"
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search messages..."
              className="h-10 w-full rounded border border-outline-variant bg-surface-subtle pl-9 pr-3 text-sm"
            />
          </label>
        </div>

        {conversationsLoading && (
          <p className="p-4 text-sm text-on-surface-variant">
            Loading conversations...
          </p>
        )}

        {!conversationsLoading && conversationsError && (
          <div className="p-4 text-sm text-error">
            <p>{conversationsError}</p>
            <button
              type="button"
              onClick={() => {
                setConversationsLoading(true)
                setConversationsError('')
                setConversationReloadKey((current) => current + 1)
              }}
              className="mt-2 font-semibold"
            >
              Retry
            </button>
          </div>
        )}

        {!conversationsLoading &&
          !conversationsError &&
          filtered.length === 0 && (
            <p className="p-4 text-sm text-on-surface-variant">
              {conversations.length
                ? 'No conversations match your search.'
                : 'No conversations yet. Accept an exchange request to start chatting.'}
            </p>
          )}

        {!conversationsLoading &&
          !conversationsError &&
          filtered.map((conversation) => {
            const participant = getOtherParticipant(conversation, user.id)
            return (
              <button
                key={conversation.exchangeId}
                onClick={() => selectConversation(conversation.exchangeId)}
                disabled={isSending}
                className={`flex w-full items-start gap-3 p-4 text-left ${
                  activeId === conversation.exchangeId
                    ? 'bg-primary-container/60'
                    : 'hover:bg-surface-subtle'
                }`}
              >
                <ProfileImage participant={participant} />
                <span className="min-w-0 flex-1">
                  <strong className="block text-sm">
                    {participant?.name || 'Exchange partner'}
                  </strong>
                  <span className="block truncate text-xs text-on-surface-variant">
                    {conversation.latestMessage?.content ||
                      'No messages yet'}
                  </span>
                </span>
                <span className="text-xs text-on-surface-variant">
                  {formatConversationTime(
                    conversation.latestMessage?.createdAt,
                  )}
                </span>
              </button>
            )
          })}
      </aside>

      <div className="flex min-h-[520px] flex-col">
        {!active ? (
          <div className="grid flex-1 place-items-center p-6 text-center">
            <div>
              <h2 className="font-title text-lg font-semibold">
                Select a conversation
              </h2>
              <p className="mt-2 text-sm text-on-surface-variant">
                Choose an exchange partner to view your message history.
              </p>
            </div>
          </div>
        ) : (
          <>
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant p-4">
              <div>
                <h2 className="font-title font-semibold">
                  {other?.name || 'Exchange partner'}
                </h2>
                <p className="text-xs text-on-surface-variant">
                  {other?.college || 'Exchanging skills'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => startCall('voice')}
                  disabled={Boolean(currentCall)}
                  aria-label={`Start voice call with ${other?.name || 'exchange partner'}`}
                  className="inline-flex items-center gap-2 rounded bg-primary px-3 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Phone size={16} />
                  Voice
                </button>
                <button
                  type="button"
                  onClick={() => startCall('video')}
                  disabled={Boolean(currentCall)}
                  aria-label={`Start video call with ${other?.name || 'exchange partner'}`}
                  className="inline-flex items-center gap-2 rounded bg-primary px-3 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Video size={16} />
                  Video
                </button>
                <Link
                  to="/sessions"
                  className="inline-flex items-center gap-2 rounded bg-secondary px-3 py-2 text-xs font-semibold text-on-secondary"
                >
                  <Video size={16} />
                  Schedule Session
                </Link>
              </div>
            </header>

            {callError && (
              <p role="alert" className="border-b border-error/20 bg-error-container px-4 py-2 text-sm text-on-error-container">
                {callError}
              </p>
            )}

            <div className="flex-1 space-y-4 overflow-y-auto bg-surface-subtle p-6">
              {callHistoryError && (
                <p role="alert" className="text-sm text-error">
                  Call history could not be loaded: {callHistoryError}
                </p>
              )}
              {messagesLoading && (
                <p className="text-sm text-on-surface-variant">
                  Loading messages...
                </p>
              )}

              {!messagesLoading && messagesError && (
                <div className="text-sm text-error">
                  <p>{messagesError}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setMessageErrorState({
                        exchangeId: null,
                        message: '',
                      })
                      setMessageReloadKey((current) => current + 1)
                    }}
                    className="mt-2 font-semibold"
                  >
                    Retry
                  </button>
                </div>
              )}

              {!messagesLoading &&
                !messagesError &&
                timeline.length === 0 && (
                  <p className="text-sm text-on-surface-variant">
                    No messages yet. Start the conversation below.
                  </p>
                )}

              {!messagesLoading &&
                !messagesError &&
                timeline.map((item) => (
                  item.itemType === 'call' ? (
                    <CallHistoryEntry
                      key={`call-${item.id}`}
                      call={item}
                      currentUserId={user.id}
                    />
                  ) : (
                    <MessageBubble
                      key={`message-${item.id}`}
                      message={item}
                      isCurrentUser={item.sender.id === user.id}
                    />
                  )
                ))}
            </div>

            <form
              onSubmit={send}
              className="border-t border-outline-variant p-4"
            >
              {sendError && (
                <p className="mb-2 text-sm text-error">{sendError}</p>
              )}
              <div className="flex items-center gap-3">
                <input
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder={`Write a message to ${other?.name || 'your exchange partner'}...`}
                  disabled={isSending || messagesLoading || Boolean(messagesError)}
                  maxLength={2000}
                  className="h-10 min-w-0 flex-1 rounded border border-outline-variant px-4 text-sm disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={
                    isSending ||
                    messagesLoading ||
                    Boolean(messagesError) ||
                    !draft.trim()
                  }
                  className="inline-flex h-10 items-center gap-2 rounded bg-primary px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Send size={16} />
                  {isSending ? 'Sending...' : 'Send'}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
      {currentCall && (
        <CallPanel
          call={currentCall}
          currentUserId={user.id}
          onClose={closeCall}
          onCallUpdate={updateCurrentCall}
        />
      )}
    </section>
  )
}

function getOtherParticipant(conversation, userId) {
  return conversation.participants.find(
    (participant) => participant.id !== userId,
  )
}

function ProfileImage({ participant }) {
  return (
    <Avatar
      name={participant?.name}
      profileImage={participant?.profileImage}
      className="h-10 w-10 text-sm"
    />
  )
}

function MessageBubble({ message, isCurrentUser }) {
  return (
    <div className={`flex ${isCurrentUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[75%] rounded-lg px-4 py-3 ${
          isCurrentUser
            ? 'bg-primary text-white'
            : 'border border-outline-variant bg-surface'
        }`}
      >
        {message.attachment?.url ? (
          <div className="flex items-center gap-3">
            <FileText size={22} />
            <a
              href={message.attachment.url}
              target="_blank"
              rel="noreferrer"
              className="text-sm underline"
            >
              {message.attachment.name || 'Attachment'}
            </a>
          </div>
        ) : (
          <p className="text-sm">{message.content}</p>
        )}
        <span className="mt-1 block text-right text-[10px] opacity-70">
          {formatMessageTime(message.createdAt)}
        </span>
      </div>
    </div>
  )
}

function CallHistoryEntry({ call, currentUserId }) {
  const outgoing = call.caller.id === currentUserId
  const video = call.type === 'video'
  const directionIcon = outgoing
    ? <PhoneOutgoing size={16} />
    : <PhoneIncoming size={16} />
  let label = `${video ? 'Video' : 'Audio'} call`
  let missed = false

  if (call.status === 'missed') {
    label = `Missed ${video ? 'video' : 'audio'} call`
    missed = true
  } else if (call.status === 'rejected') {
    label += ' · Declined'
  } else if (call.status === 'cancelled') {
    label += ' · Cancelled'
  } else if (call.status === 'ended' && call.startedAt) {
    label += ` · ${formatCallDuration(call.durationSeconds)}`
  } else if (call.status === 'ringing') {
    label = `${outgoing ? 'Outgoing' : 'Incoming'} ${video ? 'video' : 'audio'} call · Ringing`
  } else if (call.status === 'accepted') {
    label += ' · Connecting'
  } else if (call.status === 'failed') {
    label += ' · Failed'
  } else if (call.status === 'ended') {
    label += ' · Ended'
  }

  const Icon = missed ? PhoneMissed : video ? Video : null

  return (
    <div className={`flex ${outgoing ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`flex max-w-[75%] items-center gap-3 rounded-lg border px-4 py-3 ${
          missed
            ? 'border-error/30 bg-error-container text-on-error-container'
            : 'border-outline-variant bg-surface text-on-surface'
        }`}
      >
        <span
          aria-hidden="true"
          className={missed ? 'text-error' : 'text-primary'}
        >
          {Icon ? <Icon size={20} /> : directionIcon}
        </span>
        <span>
          <span className="block text-sm font-medium">{label}</span>
          <span className="mt-1 block text-[10px] opacity-70">
            {formatMessageTime(call.createdAt)}
          </span>
        </span>
      </div>
    </div>
  )
}

function upsertCall(calls, call) {
  return [
    ...calls.filter((item) => item.id !== call.id),
    call,
  ].sort(compareTimelineItems)
}

function compareTimelineItems(left, right) {
  return (
    new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime() ||
    left.id.localeCompare(right.id)
  )
}

function formatCallDuration(value) {
  const totalSeconds = Math.max(0, Math.floor(Number(value) || 0))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  const twoDigits = (part) => part.toString().padStart(2, '0')
  return hours
    ? `${twoDigits(hours)}:${twoDigits(minutes)}:${twoDigits(seconds)}`
    : `${twoDigits(minutes)}:${twoDigits(seconds)}`
}

function formatMessageTime(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  })
}

function formatConversationTime(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''

  const now = new Date()
  if (date.toDateString() === now.toDateString()) {
    return formatMessageTime(value)
  }

  return date.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
  })
}
