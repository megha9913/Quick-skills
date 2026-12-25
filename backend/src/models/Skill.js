import mongoose from 'mongoose'
import { SKILL_CATEGORIES } from '../constants/skillCategories.js'

const skillSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    category: {
      type: String,
      required: true,
      enum: SKILL_CATEGORIES,
      trim: true,
    },
  },
  {
    timestamps: true,
    collection: 'skills',
  },
)

skillSchema.index({ category: 1, name: 1 })

const Skill = mongoose.models.Skill || mongoose.model('Skill', skillSchema)

export default Skill
