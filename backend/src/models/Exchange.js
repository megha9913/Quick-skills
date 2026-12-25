import mongoose from 'mongoose'

const exchangeSchema = new mongoose.Schema(
  {
    requestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ExchangeRequest',
      required: true,
      unique: true,
    },
    participants: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
      },
    ],
    status: {
      type: String,
      enum: ['active', 'completed', 'cancelled'],
      default: 'active',
      required: true,
    },
    startedAt: { type: Date, required: true, default: Date.now },
    completedAt: { type: Date },
  },
  {
    timestamps: true,
    collection: 'exchanges',
  },
)

exchangeSchema.path('participants').validate(
  (participants) => participants.length === 2,
  'An exchange must have exactly two participants',
)
exchangeSchema.index({ participants: 1, status: 1 })

const Exchange =
  mongoose.models.Exchange || mongoose.model('Exchange', exchangeSchema)

export default Exchange
