import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Mic,
  MicOff,
  PhoneOff,
  Video,
  VideoOff,
  X,
} from 'lucide-react'
import {
  Room,
  RoomEvent,
  Track,
} from 'livekit-client'
import {
  acceptCall,
  createCallToken,
  endCall,
  markCallFailed,
  markCallMissed,
  rejectCall,
} from '../services/callService'
import { createSessionCallToken } from '../services/sessionService'
import { getApiErrorMessage } from '../services/apiClient'

const FINAL_CALL_STATES = new Set(['rejected', 'missed', 'failed', 'ended'])
const MAX_CONNECTION_ATTEMPTS = 3
const RETRY_DELAY_MS = 1500

export default function CallPanel({
  call,
  currentUserId,
  onClose,
  onCallUpdate,
  mode = 'direct',
  session,
}) {
  const roomRef = useRef(null)
  const ringTimerRef = useRef(null)
  const retryTimerRef = useRef(null)
  const connectionInProgressRef = useRef(false)
  const connectToRoomRef = useRef(null)
  const isSessionCall = mode === 'session'
  const [callStatus, setCallStatus] = useState(
    isSessionCall ? 'connecting' : call.status,
  )
  const [error, setError] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  const [isMicEnabled, setIsMicEnabled] = useState(true)
  const [isCameraEnabled, setIsCameraEnabled] = useState(call.type === 'video')
  const [mediaBusy, setMediaBusy] = useState(false)
  const [tracks, setTracks] = useState([])
  const [remoteJoined, setRemoteJoined] = useState(false)
  const isCaller = call.caller.id === currentUserId
  const partner = isCaller ? call.receiver : call.caller

  const refreshTracks = useCallback(() => {
    const room = roomRef.current
    if (!room) return

    const participants = [room.localParticipant, ...room.remoteParticipants.values()]
    const nextTracks = participants.flatMap((participant) =>
      participant.getTrackPublications()
        .map((publication) => publication.track)
        .filter(Boolean),
    )
    setTracks(nextTracks)
  }, [])

  const cleanupRoom = useCallback(async (targetRoom = roomRef.current) => {
    window.clearTimeout(retryTimerRef.current)
    if (!targetRoom) return
    if (roomRef.current === targetRoom) {
      roomRef.current = null
    }

    targetRoom.removeAllListeners()
    try {
      await targetRoom.disconnect()
    } finally {
      setTracks([])
      setRemoteJoined(false)
    }
  }, [])

  const connectToRoom = useCallback(async (
    callId,
    attempt = 0,
    isReconnect = false,
  ) => {
    if (connectionInProgressRef.current) return

    connectionInProgressRef.current = true
    setCallStatus(isReconnect ? 'reconnecting' : 'connecting')
    setError('')
    let room

    try {
      if (roomRef.current) {
        await cleanupRoom(roomRef.current)
      }
      const credentials = isSessionCall
        ? await createSessionCallToken(callId)
        : await createCallToken(callId)
      const { token, livekitUrl } = credentials
      room = new Room({
        adaptiveStream: true,
        dynacast: true,
      })
      roomRef.current = room

      const handleTracksChanged = () => {
        refreshTracks()
        setRemoteJoined(room.remoteParticipants.size > 0)
      }
      const handleParticipantDisconnected = () => {
        setTracks((current) =>
          current.filter((track) => track.participant?.isLocal),
        )
        setRemoteJoined(false)
      }
      room.on(RoomEvent.TrackSubscribed, handleTracksChanged)
      room.on(RoomEvent.TrackUnsubscribed, handleTracksChanged)
      room.on(RoomEvent.LocalTrackPublished, handleTracksChanged)
      room.on(RoomEvent.LocalTrackUnpublished, handleTracksChanged)
      room.on(RoomEvent.ParticipantConnected, handleTracksChanged)
      room.on(
        RoomEvent.ParticipantDisconnected,
        handleParticipantDisconnected,
      )
      room.on(RoomEvent.Reconnecting, () => {
        setCallStatus('reconnecting')
      })
      room.on(RoomEvent.Reconnected, () => {
        setCallStatus('connected')
        setRemoteJoined(room.remoteParticipants.size > 0)
        refreshTracks()
      })
      room.on(RoomEvent.Disconnected, () => {
        if (roomRef.current !== room) return
        roomRef.current = null
        setTracks([])
        setRemoteJoined(false)
        connectionInProgressRef.current = false
        setCallStatus('reconnecting')
        connectToRoomRef.current?.(callId, 0, true)
      })

      await room.connect(livekitUrl, token)
      connectionInProgressRef.current = false
      setRemoteJoined(room.remoteParticipants.size > 0)
      await room.localParticipant.setMicrophoneEnabled(true)
      if (call.type === 'video') {
        await room.localParticipant.setCameraEnabled(true)
      }
      setCallStatus('connected')
      refreshTracks()
    } catch (connectionError) {
      connectionInProgressRef.current = false
      const wasSuperseded = Boolean(room) && roomRef.current !== room
      await cleanupRoom(room)
      if (wasSuperseded) return

      if (
        attempt + 1 < MAX_CONNECTION_ATTEMPTS &&
        !isPermissionError(connectionError)
      ) {
        setCallStatus('reconnecting')
        retryTimerRef.current = window.setTimeout(
          () => connectToRoomRef.current?.(callId, attempt + 1, true),
          RETRY_DELAY_MS * (attempt + 1),
        )
        return
      }

      setCallStatus('failed')
      setError(getPermissionError(connectionError))
      if (!isSessionCall) {
        try {
          await markCallFailed(callId)
        } catch {
          // The call state is already shown locally if the failure API is unavailable.
        }
      }
    }
  }, [call.type, cleanupRoom, isSessionCall, refreshTracks])

  useEffect(() => {
    connectToRoomRef.current = connectToRoom
  }, [connectToRoom])

  useEffect(() => {
    if (!isSessionCall || !session?.id) return undefined

    const timeout = window.setTimeout(() => {
      connectToRoom(session.id)
    }, 0)

    return () => window.clearTimeout(timeout)
  }, [connectToRoom, isSessionCall, session?.id])

  useEffect(() => {
    if (isSessionCall || call.status !== 'ringing') return

    const expiresAt = new Date(call.ringExpiresAt).getTime()
    const remaining = Math.max(0, expiresAt - Date.now())
    ringTimerRef.current = window.setTimeout(async () => {
      if (!isCaller) return
      try {
        const missedCall = await markCallMissed(call.id)
        setCallStatus(missedCall.status)
        onCallUpdate(missedCall)
      } catch {
        setCallStatus('missed')
      }
    }, remaining)

    return () => window.clearTimeout(ringTimerRef.current)
  }, [
    call.id,
    call.ringExpiresAt,
    call.status,
    isCaller,
    isSessionCall,
    onCallUpdate,
  ])

  useEffect(() => {
    if (isSessionCall) return undefined

    const handleCallEvent = (event) => {
      const updatedCall = event.detail
      if (updatedCall.id !== call.id) return

      setCallStatus(updatedCall.status)
      onCallUpdate(updatedCall)

      if (updatedCall.status === 'accepted') {
        connectToRoom(updatedCall.id)
      }
      if (FINAL_CALL_STATES.has(updatedCall.status)) {
        cleanupRoom()
      }
    }

    window.addEventListener('quickskills:call', handleCallEvent)
    return () => window.removeEventListener('quickskills:call', handleCallEvent)
  }, [
    call.id,
    isCaller,
    isSessionCall,
    onCallUpdate,
    connectToRoom,
    cleanupRoom,
  ])

  useEffect(() => () => {
    window.clearTimeout(ringTimerRef.current)
    cleanupRoom()
  }, [cleanupRoom])

  const accept = async () => {
    setIsBusy(true)
    setError('')
    try {
      const acceptedCall = await acceptCall(call.id)
      setCallStatus(acceptedCall.status)
      onCallUpdate(acceptedCall)
      await connectToRoom(acceptedCall.id)
    } catch (acceptError) {
      setError(getApiErrorMessage(acceptError))
      setCallStatus('failed')
    } finally {
      setIsBusy(false)
    }
  }

  const reject = async () => {
    setIsBusy(true)
    try {
      const rejectedCall = await rejectCall(call.id)
      setCallStatus(rejectedCall.status)
      onCallUpdate(rejectedCall)
    } catch (rejectError) {
      setError(getApiErrorMessage(rejectError))
    } finally {
      setIsBusy(false)
    }
  }

  const finish = async () => {
    setIsBusy(true)
    try {
      if (isSessionCall) {
        await cleanupRoom()
        setCallStatus('ended')
      } else {
        await endCall(call.id)
      }
    } catch (endError) {
      setError(getApiErrorMessage(endError))
    } finally {
      if (!isSessionCall) await cleanupRoom()
      setIsBusy(false)
      setCallStatus('ended')
    }
  }

  const toggleMic = async () => {
    const room = roomRef.current
    if (!room || mediaBusy) return
    setMediaBusy(true)
    try {
      const enabled = !isMicEnabled
      await room.localParticipant.setMicrophoneEnabled(enabled)
      setIsMicEnabled(enabled)
    } catch (micError) {
      setError(getPermissionError(micError))
    } finally {
      setMediaBusy(false)
    }
  }

  const toggleCamera = async () => {
    const room = roomRef.current
    if (!room || call.type !== 'video' || mediaBusy) return
    setMediaBusy(true)
    try {
      const enabled = !isCameraEnabled
      await room.localParticipant.setCameraEnabled(enabled)
      setIsCameraEnabled(enabled)
      refreshTracks()
    } catch (cameraError) {
      setError(getPermissionError(cameraError))
    } finally {
      setMediaBusy(false)
    }
  }

  const localVideo = useMemo(
    () => tracks.find((track) => track.kind === Track.Kind.Video && track.participant?.isLocal),
    [tracks],
  )
  const remoteVideo = useMemo(
    () => tracks.find((track) => track.kind === Track.Kind.Video && !track.participant?.isLocal),
    [tracks],
  )
  const remoteAudio = useMemo(
    () => tracks.find((track) => track.kind === Track.Kind.Audio && !track.participant?.isLocal),
    [tracks],
  )
  const isFinal = FINAL_CALL_STATES.has(callStatus)

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/75 p-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-label={`${call.type} call with ${partner?.name || 'exchange partner'}`}
        className="w-full max-w-3xl overflow-hidden rounded-xl bg-slate-950 text-white shadow-2xl"
      >
        <header className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-violet-300">
              {call.type} call
            </p>
            <h2 className="mt-1 text-lg font-semibold">{partner?.name || 'Exchange partner'}</h2>
          </div>
          <button
            type="button"
            onClick={isFinal ? onClose : finish}
            disabled={isBusy}
            aria-label={isFinal ? 'Close call' : 'End call'}
            className="rounded-full p-2 text-white/70 hover:bg-white/10 hover:text-white"
          >
            {isFinal ? <X size={20} /> : <PhoneOff size={20} />}
          </button>
        </header>

        <div className="relative min-h-[320px] bg-gradient-to-br from-violet-950 to-slate-950">
          {callStatus === 'connected' && call.type === 'video' && remoteVideo ? (
            <MediaTrack track={remoteVideo} className="h-full w-full object-cover" />
          ) : (
            <div className="grid min-h-[320px] place-items-center p-8 text-center">
              <div>
                <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-violet-600 text-2xl font-bold">
                  {getInitials(partner?.name)}
                </div>
                <p className="mt-4 text-lg font-semibold">{getCallStatusLabel(callStatus)}</p>
                <p className="mt-2 text-sm text-white/60">
                  {getCallStatusDescription(
                    callStatus,
                    isCaller,
                    isSessionCall,
                    remoteJoined,
                  )}
                </p>
              </div>
            </div>
          )}

          {callStatus === 'reconnecting' && (
            <div className="absolute left-4 top-4 rounded-full bg-warning-container px-3 py-1 text-xs font-semibold text-warning">
              Reconnecting...
            </div>
          )}
          {callStatus === 'connected' && (
            <div className="absolute left-4 top-4 rounded-full bg-black/60 px-3 py-1 text-xs font-semibold text-white">
              {isSessionCall
                ? remoteJoined
                  ? 'Participant joined'
                  : 'Waiting for participant'
                : 'Connected'}
            </div>
          )}

          {callStatus === 'connected' && call.type === 'video' && localVideo && (
            <div className="absolute bottom-4 right-4 h-36 w-56 overflow-hidden rounded-lg border border-white/20 bg-slate-900">
              <MediaTrack track={localVideo} className="h-full w-full object-cover" />
            </div>
          )}
          {callStatus === 'connected' && remoteAudio && (
            <MediaTrack track={remoteAudio} />
          )}
        </div>

        {error && (
          <p role="alert" className="border-t border-white/10 px-5 py-3 text-sm text-red-300">
            {error}
          </p>
        )}

        <footer className="flex flex-wrap items-center justify-center gap-3 px-5 py-4">
          {callStatus === 'ringing' && !isCaller ? (
            <>
              <button
                type="button"
                onClick={reject}
                disabled={isBusy}
                className="rounded-full bg-red-600 px-5 py-3 text-sm font-semibold text-white disabled:opacity-60"
              >
                Reject
              </button>
              <button
                type="button"
                onClick={accept}
                disabled={isBusy}
                className="rounded-full bg-emerald-500 px-5 py-3 text-sm font-semibold text-white disabled:opacity-60"
              >
                Accept
              </button>
            </>
          ) : callStatus === 'connected' ? (
            <>
              <ControlButton
                active={isMicEnabled}
                label={isMicEnabled ? 'Mute microphone' : 'Unmute microphone'}
                onClick={toggleMic}
                disabled={mediaBusy}
                icon={isMicEnabled ? <Mic size={20} /> : <MicOff size={20} />}
              />
              {call.type === 'video' && (
                <ControlButton
                  active={isCameraEnabled}
                  label={isCameraEnabled ? 'Turn camera off' : 'Turn camera on'}
                  onClick={toggleCamera}
                  disabled={mediaBusy}
                  icon={isCameraEnabled ? <Video size={20} /> : <VideoOff size={20} />}
                />
              )}
              <button
                type="button"
                onClick={finish}
                disabled={isBusy}
                className="inline-flex items-center gap-2 rounded-full bg-red-600 px-5 py-3 text-sm font-semibold text-white disabled:opacity-60"
              >
                <PhoneOff size={20} />
                End call
              </button>
            </>
          ) : !isFinal ? (
            <button
              type="button"
              onClick={finish}
              disabled={isBusy}
              className="inline-flex items-center gap-2 rounded-full bg-red-600 px-5 py-3 text-sm font-semibold text-white disabled:opacity-60"
            >
              <PhoneOff size={20} />
              Cancel call
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="rounded-full bg-violet-600 px-5 py-3 text-sm font-semibold text-white"
            >
              Close
            </button>
          )}
        </footer>
      </section>
    </div>
  )
}

function MediaTrack({ track, className = '' }) {
  const elementRef = useRef(null)

  useEffect(() => {
    const element = elementRef.current
    if (!element) return
    track.attach(element)
    return () => track.detach(element)
  }, [track])

  return track.kind === Track.Kind.Video ? (
    <video ref={elementRef} autoPlay playsInline muted={track.participant?.isLocal} className={className} />
  ) : (
    <audio ref={elementRef} autoPlay className={className} />
  )
}

function ControlButton({ active, label, onClick, icon, disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`grid h-12 w-12 place-items-center rounded-full ${
        active ? 'bg-white/15 text-white' : 'bg-white text-slate-950'
      } disabled:cursor-not-allowed disabled:opacity-60`}
    >
      {icon}
    </button>
  )
}

function getInitials(name) {
  return (name || 'Q')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

function getCallStatusLabel(status) {
  return {
    ringing: 'Ringing...',
    connecting: 'Connecting...',
    reconnecting: 'Reconnecting...',
    connected: 'Connected',
    rejected: 'Call rejected',
    missed: 'Call missed',
    failed: 'Call failed',
    ended: 'Call ended',
  }[status] || 'Call'
}

function getCallStatusDescription(
  status,
  isCaller,
  isSessionCall,
  remoteJoined,
) {
  if (status === 'ringing') {
    return isCaller ? 'Waiting for your exchange partner to answer.' : 'Your exchange partner is calling.'
  }
  if (status === 'connecting') return 'Preparing your camera and microphone...'
  if (status === 'reconnecting') {
    return 'Connection interrupted. Trying to reconnect...'
  }
  if (status === 'connected' && isSessionCall) {
    return remoteJoined
      ? 'Your exchange partner has joined.'
      : 'Waiting for your exchange partner to join.'
  }
  if (status === 'rejected') return 'Your exchange partner declined the call.'
  if (status === 'missed') return 'The call was not answered.'
  if (status === 'failed') return 'The call could not be connected.'
  if (status === 'ended') return 'The call has ended.'
  return ''
}

function getPermissionError(error) {
  const name = error?.name
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Camera or microphone permission was denied. Allow access in your browser settings and try again.'
  }

  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'No camera or microphone was found. Check your device settings.'
  }
  return getApiErrorMessage(error)
}

function isPermissionError(error) {
  return [
    'NotAllowedError',
    'PermissionDeniedError',
    'NotFoundError',
    'DevicesNotFoundError',
  ].includes(error?.name)
}
