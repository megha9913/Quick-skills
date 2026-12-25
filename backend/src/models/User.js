import mongoose from 'mongoose'

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: { type: String, required: true, select: false },
    passwordChangedAt: { type: Date, select: false },
    passwordResetTokenHash: { type: String, select: false },
    passwordResetExpiresAt: { type: Date, select: false },
    profileImage: { type: String, trim: true },
    location: { type: String, trim: true },
    college: { type: String, trim: true },
    about: { type: String, trim: true },
    languages: [{ type: String, trim: true }],
    availability: { type: String, trim: true },
  },
  {
    timestamps: true,
    collection: 'users',
  },
)

userSchema.index({ college: 1, location: 1 })

const User = mongoose.models.User || mongoose.model('User', userSchema)

export default User
