import mongoose from 'mongoose'

const exchangeRequestSchema = new mongoose.Schema(
  {
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    receiverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    offeredSkills: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Skill',
        required: true,
      },
    ],
    requestedSkills: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Skill',
        required: true,
      },
    ],
    message: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'rejected', 'cancelled'],
      default: 'pending',
      required: true,
    },
  },
  {
    timestamps: true,
    collection: 'exchange_requests',
  },
)

exchangeRequestSchema.index({ senderId: 1, status: 1, createdAt: -1 })
exchangeRequestSchema.index({ receiverId: 1, status: 1, createdAt: -1 })

const ExchangeRequest =
  mongoose.models.ExchangeRequest ||
  mongoose.model('ExchangeRequest', exchangeRequestSchema)

export default ExchangeRequest
