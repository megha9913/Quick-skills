import Call from '../models/Call.js'
import {
  createNotification,
  emitNotification,
} from '../utils/notifications.js'
import { emitCallEvent } from '../utils/callEvents.js'
import { formatCall } from '../controllers/callController.js'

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

export async function expireRingingCalls(io, now = new Date()) {
  const expired = await Call.find({
    status: 'ringing',
    ringExpiresAt: { $lte: now },
  }).select('_id')

  for (const candidate of expired) {
    const call = await Call.findOneAndUpdate(
      {
        _id: candidate._id,
        status: 'ringing',
        ringExpiresAt: { $lte: now },
      },
      {
        $set: {
          status: 'missed',
          endReason: 'missed',
          endedAt: now,
          durationSeconds: 0,
        },
      },
      { returnDocument: 'after' },
    ).populate(callPopulation)

    if (!call) continue

    const formattedCall = formatCall(call)
    const notification = await createNotification({
      userId: call.receiverId._id,
      title: `Missed ${call.type} call`,
      message: `You missed a ${call.type} call from ${call.callerId.name}.`,
      type: 'call_missed',
    })
    emitNotification(io, notification)
    emitCallEvent(
      io,
      [call.callerId._id, call.receiverId._id],
      'call:missed',
      formattedCall,
    )
  }
}
