import mongoose from 'mongoose'

const userSkillSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    skillId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Skill',
      required: true,
    },
    type: {
      type: String,
      enum: ['teach', 'learn'],
      required: true,
    },
    proficiencyLevel: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced', 'expert'],
      required: true,
    },
  },
  {
    timestamps: true,
    collection: 'user_skills',
  },
)

userSkillSchema.index({ userId: 1, type: 1 })
userSkillSchema.index(
  { userId: 1, skillId: 1, type: 1 },
  { unique: true, name: 'unique_user_skill_type' },
)

const UserSkill =
  mongoose.models.UserSkill || mongoose.model('UserSkill', userSkillSchema)

export default UserSkill
