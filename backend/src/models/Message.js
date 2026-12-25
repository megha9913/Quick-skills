import mongoose from 'mongoose'

const messageSchema = new mongoose.Schema(
  {
    exchangeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Exchange',
      required: true,
    },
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
    content: { type: String, required: true, trim: true },
    attachment: {
      url: { type: String, trim: true },
      name: { type: String, trim: true },
      type: { type: String, trim: true },
    },
    readAt: { type: Date },
  },
  {
    timestamps: true,
    collection: 'messages',
  },
)

messageSchema.index({ exchangeId: 1, createdAt: 1 })
messageSchema.index({ receiverId: 1, readAt: 1 })

const Message =
  mongoose.models.Message || mongoose.model('Message', messageSchema)

export default Message
