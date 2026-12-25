import mongoose from 'mongoose'

const notificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    type: { type: String, required: true, trim: true },
    isRead: { type: Boolean, default: false, required: true },
  },
  {
    timestamps: true,
    collection: 'notifications',
  },
)

notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 })

const Notification =
  mongoose.models.Notification ||
  mongoose.model('Notification', notificationSchema)

export default Notification
