import mongoose from 'mongoose'
import Call from '../models/Call.js'
import Exchange from '../models/Exchange.js'
import {
  createNotification,
  emitNotification,
} from '../utils/notifications.js'
import { safeProfile } from '../utils/profile.js'
import { emitCallEvent } from '../utils/callEvents.js'
import { createLiveKitRoomToken } from '../services/livekit.js'

function createHttpError(statusCode, message) {
  const error = new Error(message)
  error.statusCode = statusCode
  return error
}

function callPopulation() {
  return [
    {
      path: 'callerId',
      select:
        'name profileImage location college about languages availability createdAt updatedAt',
    },
    {
      path: 'receiverId',
      select:
        'name profileImage location college about languages availability createdAt updatedAt',
    },
  ]
}

function formatCall(call) {
  return {
    id: call._id.toString(),
    exchangeId: call.exchangeId.toString(),
    caller: safeProfile(call.callerId),
    receiver: safeProfile(call.receiverId),
    type: call.type,
    roomName: call.roomName,
    status: call.status,
    ringExpiresAt: call.ringExpiresAt,
    acceptedAt: call.acceptedAt,
    endedAt: call.endedAt,
    endReason: call.endReason,
    createdAt: call.createdAt,
    updatedAt: call.updatedAt,
  }
}

async function findAuthorizedExchange(exchangeId, userId) {
  const exchange = await Exchange.findById(exchangeId)
    .populate(
      'participants',
      'name profileImage location college about languages availability createdAt updatedAt',
    )
    .populate({ path: 'requestId', select: 'status' })

  if (!exchange) {
    throw createHttpError(404, 'Exchange not found')
  }

  const isParticipant = exchange.participants.some(
    (participant) => participant._id.toString() === userId.toString(),
  )
  if (!isParticipant) {
    throw createHttpError(403, 'You cannot call in this exchange')
  }

  if (!exchange.requestId || exchange.requestId.status !== 'accepted') {
    throw createHttpError(409, 'Calling requires an accepted exchange request')
  }

  if (exchange.status === 'cancelled') {
    throw createHttpError(409, 'Cancelled exchanges cannot have calls')
  }

  return exchange
}

async function findAuthorizedCall(callId, userId) {
  const call = await Call.findById(callId).populate(callPopulation())
  if (!call) {
    throw createHttpError(404, 'Call not found')
  }

  const participantIds = [call.callerId._id, call.receiverId._id].map(
    (id) => id.toString(),
  )
  if (!participantIds.includes(userId.toString())) {
    throw createHttpError(403, 'You cannot access this call')
  }

  const exchange = await findAuthorizedExchange(call.exchangeId, userId)
  const exchangeParticipantIds = exchange.participants.map((participant) =>
    participant._id.toString(),
  )
  if (
    !participantIds.every((id) => exchangeParticipantIds.includes(id))
  ) {
    throw createHttpError(409, 'Call participants do not belong to the exchange')
  }

  return call
}

function assertStatus(call, expectedStatuses) {
  if (!expectedStatuses.includes(call.status)) {
    throw createHttpError(
      409,
      `Call cannot be changed from ${call.status}`,
    )
  }
}

function assertReceiver(call, userId) {
  if (call.receiverId._id.toString() !== userId.toString()) {
    throw createHttpError(403, 'Only the receiving user can perform this action')
  }
}

function assertCaller(call, userId) {
  if (call.callerId._id.toString() !== userId.toString()) {
    throw createHttpError(403, 'Only the calling user can perform this action')
  }
}

function getRingTimeoutSeconds() {
  const rawValue = process.env.CALL_RING_TIMEOUT_SECONDS
  if (rawValue === undefined || rawValue.trim() === '') {
    return 30
  }

  const value = Number(rawValue)
  if (!Number.isInteger(value) || value <= 0) {
    throw createHttpError(503, 'CALL_RING_TIMEOUT_SECONDS must be a positive integer')
  }

  return value
}

function saveAndFormat(call) {
  return call
    .save()
    .then(() => call.populate(callPopulation()))
    .then(() => formatCall(call))
}

export async function createCall(request, response, next) {
  try {
    const exchange = await findAuthorizedExchange(
      request.body.exchangeId,
      request.userId,
    )
    const receiver = exchange.participants.find(
      (participant) =>
        participant._id.toString() !== request.userId.toString(),
    )
    if (!receiver) {
      throw createHttpError(409, 'Exchange does not have a valid receiver')
    }

    const existingCall = await Call.findOne({
      exchangeId: exchange._id,
      status: { $in: ['ringing', 'accepted'] },
    })
    if (existingCall) {
      throw createHttpError(409, 'An active call already exists for this exchange')
    }

    const callId = new mongoose.Types.ObjectId()
    const call = await Call.create({
      _id: callId,
      exchangeId: exchange._id,
      callerId: request.userId,
      receiverId: receiver._id,
      type: request.body.type,
      roomName: `quickskill-call-${callId.toString()}`,
      status: 'ringing',
      ringExpiresAt: new Date(
        Date.now() + getRingTimeoutSeconds() * 1000,
      ),
    })
    await call.populate(callPopulation())
    const formattedCall = formatCall(call)

    emitCallEvent(
      request.app.get('io'),
      receiver._id,
      'call:incoming',
      formattedCall,
    )

    response.status(201).json({
      success: true,
      message: 'Call started',
      call: formattedCall,
    })
  } catch (error) {
    if (error?.code === 11000) {
      next(createHttpError(409, 'An active call already exists for this exchange'))
      return
    }
    next(error)
  }
}

export async function acceptCall(request, response, next) {
  try {
    const call = await findAuthorizedCall(request.params.id, request.userId)
    assertReceiver(call, request.userId)
    assertStatus(call, ['ringing'])

    if (call.ringExpiresAt <= new Date()) {
      call.status = 'missed'
      call.endedAt = new Date()
      call.endReason = 'missed'
      const formattedCall = await saveAndFormat(call)
      emitCallEvent(
        request.app.get('io'),
        [call.callerId._id, call.receiverId._id],
        'call:missed',
        formattedCall,
      )
      throw createHttpError(409, 'Call has expired')
    }

    call.status = 'accepted'
    call.acceptedAt = new Date()
    const formattedCall = await saveAndFormat(call)

    emitCallEvent(
      request.app.get('io'),
      call.callerId._id,
      'call:accepted',
      formattedCall,
    )

    response.status(200).json({
      success: true,
      message: 'Call accepted',
      call: formattedCall,
    })
  } catch (error) {
    next(error)
  }
}

export async function rejectCall(request, response, next) {
  try {
    const call = await findAuthorizedCall(request.params.id, request.userId)
    assertReceiver(call, request.userId)
    assertStatus(call, ['ringing'])

    call.status = 'rejected'
    call.endedAt = new Date()
    call.endReason = 'rejected'
    const formattedCall = await saveAndFormat(call)

    emitCallEvent(
      request.app.get('io'),
      call.callerId._id,
      'call:rejected',
      formattedCall,
    )

    response.status(200).json({
      success: true,
      message: 'Call rejected',
      call: formattedCall,
    })
  } catch (error) {
    next(error)
  }
}

export async function endCall(request, response, next) {
  try {
    const call = await findAuthorizedCall(request.params.id, request.userId)
    assertStatus(call, ['ringing', 'accepted'])

    const isCaller = call.callerId._id.toString() === request.userId.toString()
    const previousStatus = call.status
    call.status = 'ended'
    call.endedAt = new Date()
    call.endReason =
      previousStatus === 'ringing' && isCaller ? 'cancelled' : 'ended'
    const formattedCall = await saveAndFormat(call)

    emitCallEvent(
      request.app.get('io'),
      [call.callerId._id, call.receiverId._id],
      'call:ended',
      formattedCall,
    )

    response.status(200).json({
      success: true,
      message: 'Call ended',
      call: formattedCall,
    })
  } catch (error) {
    next(error)
  }
}

export async function missCall(request, response, next) {
  try {
    const call = await findAuthorizedCall(request.params.id, request.userId)
    assertCaller(call, request.userId)
    assertStatus(call, ['ringing'])

    if (call.ringExpiresAt > new Date()) {
      throw createHttpError(409, 'Call is still ringing')
    }

    call.status = 'missed'
    call.endedAt = new Date()
    call.endReason = 'missed'
    const formattedCall = await saveAndFormat(call)
    const notification = await createNotification({
      userId: call.receiverId._id,
      title: `Missed ${call.type} call`,
      message: `You missed a ${call.type} call from ${call.callerId.name}.`,
      type: 'call_missed',
    })
    emitNotification(request.app.get('io'), notification)
    emitCallEvent(
      request.app.get('io'),
      [call.callerId._id, call.receiverId._id],
      'call:missed',
      formattedCall,
    )

    response.status(200).json({
      success: true,
      message: 'Call marked missed',
      call: formattedCall,
    })
  } catch (error) {
    next(error)
  }
}

export async function failCall(request, response, next) {
  try {
    const call = await findAuthorizedCall(request.params.id, request.userId)
    assertStatus(call, ['ringing', 'accepted'])

    call.status = 'failed'
    call.endedAt = new Date()
    call.endReason = 'failed'
    const formattedCall = await saveAndFormat(call)

    emitCallEvent(
      request.app.get('io'),
      [call.callerId._id, call.receiverId._id],
      'call:failed',
      formattedCall,
    )

    response.status(200).json({
      success: true,
      message: 'Call marked failed',
      call: formattedCall,
    })
  } catch (error) {
    next(error)
  }
}

export async function createCallToken(request, response, next) {
  try {
    const call = await findAuthorizedCall(request.params.id, request.userId)
    assertStatus(call, ['accepted'])

    const result = await createLiveKitRoomToken({
      roomName: call.roomName,
      identity: request.userId.toString(),
    })

    response.status(200).json({
      success: true,
      message: 'Call access token created',
      call: {
        id: call._id.toString(),
        type: call.type,
        status: call.status,
      },
      ...result,
    })
  } catch (error) {
    next(error)
  }
}
