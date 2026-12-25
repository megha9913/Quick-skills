import mongoose from 'mongoose'

const reviewSchema = new mongoose.Schema(
  {
    exchangeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Exchange',
      required: true,
    },
    reviewerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    reviewedUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
      validate: Number.isInteger,
    },
    comment: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 1000,
    },
  },
  {
    timestamps: true,
    collection: 'reviews',
  },
)

reviewSchema.index(
  { exchangeId: 1, reviewerId: 1 },
  { unique: true, name: 'unique_exchange_reviewer' },
)
reviewSchema.index({ reviewedUserId: 1, createdAt: -1 })

const Review =
  mongoose.models.Review || mongoose.model('Review', reviewSchema)

export default Review
