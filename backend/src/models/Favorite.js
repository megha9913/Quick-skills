import mongoose from 'mongoose'

const favoriteSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    favoriteUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
    collection: 'favorites',
  },
)

favoriteSchema.index(
  { userId: 1, favoriteUserId: 1 },
  { unique: true, name: 'unique_favorite' },
)

const Favorite =
  mongoose.models.Favorite || mongoose.model('Favorite', favoriteSchema)

export default Favorite
