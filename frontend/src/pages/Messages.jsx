import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FileText, Phone, Search, Send, Video } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../useAuth'
import { useAppState } from '../useAppState'
import Avatar from '../components/Avatar'
import { getApiErrorMessage } from '../services/apiClient'
import { createCall } from '../services/callService'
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
  const messages =
    messageState.exchangeId === activeId ? messageState.messages : []
  const messagesError =
    messageErrorState.exchangeId === activeId
      ? messageErrorState.message
      : ''
  const messagesLoading =
    Boolean(activeId) &&
    messageState.exchangeId !== activeId &&
    !messagesError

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
      if (closedCallIdsRef.current.has(incoming.id)) return

      const current = currentCallRef.current
      if (current && current.id !== incoming.id) return

      currentCallRef.current = incoming
      setCurrentCall(incoming)
    }

    window.addEventListener('quickskills:call', handleCall)
    return () => window.removeEventListener('quickskills:call', handleCall)
  }, [])

  const updateCurrentCall = useCallback((call) => {
    currentCallRef.current = call
    setCurrentCall(call)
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
                messages.length === 0 && (
                  <p className="text-sm text-on-surface-variant">
                    No messages yet. Start the conversation below.
                  </p>
                )}

              {!messagesLoading &&
                !messagesError &&
                messages.map((item) => (
                  <MessageBubble
                    key={item.id}
                    message={item}
                    isCurrentUser={item.sender.id === user.id}
                  />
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
