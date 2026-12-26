import mongoose from 'mongoose'

const callSchema = new mongoose.Schema(
  {
    exchangeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Exchange',
      required: true,
    },
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Exchange',
    },
    callerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    receiverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    type: {
      type: String,
      enum: ['voice', 'video'],
      required: true,
    },
    roomName: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    status: {
      type: String,
      enum: [
        'ringing',
        'accepted',
        'rejected',
        'cancelled',
        'ended',
        'missed',
        'failed',
      ],
      default: 'ringing',
      required: true,
    },
    ringExpiresAt: { type: Date, required: true },
    acceptedAt: { type: Date },
    answeredAt: { type: Date },
    connectedUserIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    startedAt: { type: Date },
    endedAt: { type: Date },
    durationSeconds: { type: Number, min: 0, default: 0 },
    endReason: {
      type: String,
      enum: ['cancelled', 'rejected', 'missed', 'failed', 'ended'],
    },
  },
  {
    timestamps: true,
    collection: 'calls',
  },
)

callSchema.index(
  { exchangeId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ['ringing', 'accepted'] } },
  },
)
callSchema.index({ callerId: 1, status: 1, createdAt: -1 })
callSchema.index({ receiverId: 1, status: 1, createdAt: -1 })

const Call = mongoose.models.Call || mongoose.model('Call', callSchema)

export default Call
