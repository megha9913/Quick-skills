import mongoose from 'mongoose'

const sessionSchema = new mongoose.Schema(
  {
    exchangeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Exchange',
      required: true,
    },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    scheduledAt: { type: Date, required: true },
    duration: {
      type: Number,
      required: true,
      min: 1,
      validate: Number.isInteger,
    },
    status: {
      type: String,
      enum: ['scheduled', 'completed', 'cancelled'],
      default: 'scheduled',
      required: true,
    },
  },
  {
    timestamps: true,
    collection: 'sessions',
  },
)

sessionSchema.index({ exchangeId: 1, scheduledAt: 1 })
sessionSchema.index({ status: 1, scheduledAt: 1 })

const Session =
  mongoose.models.Session || mongoose.model('Session', sessionSchema)

export default Session
