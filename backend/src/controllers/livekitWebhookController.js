import { WebhookReceiver } from 'livekit-server-sdk'
import Call from '../models/Call.js'
import { getLiveKitConfig } from '../services/livekit.js'
import { emitCallEvent } from '../utils/callEvents.js'
import { formatCall } from './callController.js'

const callPopulation = [
  {
    path: 'callerId',
    select: 'name profileImage location college about languages availability createdAt updatedAt',
  },
  {
    path: 'receiverId',
    select: 'name profileImage location college about languages availability createdAt updatedAt',
  },
]

function setConnectedParticipants(call, identity) {
  const ids = [call.callerId.toString(), call.receiverId.toString()]
  return ids.includes(identity) ? identity : null
}

async function endLiveKitCall(call, io) {
  const endedAt = new Date()
  const durationSeconds = call.startedAt
    ? Math.max(0, Math.floor((endedAt - call.startedAt) / 1000))
    : 0
  const endedCall = await Call.findOneAndUpdate(
    { _id: call._id, status: 'accepted' },
    {
      $set: {
        status: 'ended',
        endReason: 'ended',
        endedAt,
        durationSeconds,
      },
    },
    { returnDocument: 'after' },
  ).populate(callPopulation)

  if (!endedCall) return
  const formattedCall = formatCall(endedCall)
  emitCallEvent(
    io,
    [endedCall.callerId._id, endedCall.receiverId._id],
    'call:ended',
    formattedCall,
  )
}

export async function livekitWebhook(request, response, next) {
  try {
    if (!request.rawBody) {
      response.status(400).json({
        success: false,
        message: 'LiveKit webhook body is required',
      })
      return
    }

    const { apiKey, apiSecret } = getLiveKitConfig()
    const receiver = new WebhookReceiver(apiKey, apiSecret)
    let event
    try {
      event = await receiver.receive(
        request.rawBody,
        request.get('Authorization'),
      )
    } catch {
      response.status(401).json({
        success: false,
        message: 'Invalid LiveKit webhook signature',
      })
      return
    }

    const roomName = event.room?.name
    if (!roomName) {
      response.status(200).json({ success: true })
      return
    }

    const call = await Call.findOne({ roomName, status: 'accepted' })
    if (!call) {
      response.status(200).json({ success: true })
      return
    }

    if (event.event === 'participant_joined') {
      const identity = setConnectedParticipants(
        call,
        event.participant?.identity || '',
      )
      if (identity) {
        await Call.updateOne(
          { _id: call._id, status: 'accepted' },
          { $addToSet: { connectedUserIds: identity } },
        )
        const connectedCall = await Call.findOne({
          _id: call._id,
          status: 'accepted',
        })
        if (
          connectedCall &&
          !connectedCall.startedAt &&
          connectedCall.connectedUserIds.length === 2
        ) {
          await Call.updateOne(
            {
              _id: call._id,
              status: 'accepted',
              startedAt: { $exists: false },
            },
            { $set: { startedAt: new Date() } },
          )
        }
      }
    } else if (
      event.event === 'participant_left' ||
      event.event === 'participant_connection_aborted'
    ) {
      const identity = event.participant?.identity || ''
      if (setConnectedParticipants(call, identity)) {
        await endLiveKitCall(call, request.app.get('io'))
      }
    } else if (event.event === 'room_finished') {
      await endLiveKitCall(call, request.app.get('io'))
    }

    response.status(200).json({ success: true })
  } catch (error) {
    next(error)
  }
}
