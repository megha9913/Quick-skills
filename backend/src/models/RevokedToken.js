import mongoose from 'mongoose'

const revokedTokenSchema = new mongoose.Schema(
  {
    tokenHash: {
      type: String,
      required: true,
      unique: true,
      select: false,
    },
    expiresAt: { type: Date, required: true },
  },
  {
    timestamps: true,
    collection: 'revoked_tokens',
  },
)

revokedTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

const RevokedToken =
  mongoose.models.RevokedToken ||
  mongoose.model('RevokedToken', revokedTokenSchema)

export default RevokedToken
