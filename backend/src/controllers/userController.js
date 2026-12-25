import Skill from '../models/Skill.js'
import User from '../models/User.js'
import UserSkill from '../models/UserSkill.js'
import { formatSkillEntry, safeProfile } from '../utils/profile.js'
import fs from 'node:fs/promises'
import path from 'node:path'

function uploadDirectory() {
  return path.resolve(process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads'))
}

function uploadedProfileImageUrl(request, filename) {
  const configuredBase = (process.env.UPLOAD_PUBLIC_URL || '').trim().replace(/\/$/, '')
  const publicBase = configuredBase
    ? configuredBase.replace(/\/uploads$/, '')
    : ''
  if (publicBase) {
    return `${publicBase}/uploads/profile-photos/${filename}`
  }
  return `${request.protocol}://${request.get('host')}/uploads/profile-photos/${filename}`
}

async function removePreviousUpload(profileImage) {
  if (!profileImage) return
  let pathname = profileImage
  try {
    if (/^https?:\/\//i.test(profileImage)) pathname = new URL(profileImage).pathname
  } catch {
    return
  }
  if (!pathname.startsWith('/uploads/')) return
  const filename = path.basename(pathname)
  if (!filename) return
  const directory = pathname.includes('/uploads/profile-photos/')
    ? path.join(uploadDirectory(), 'profile-photos')
    : uploadDirectory()
  await fs.unlink(path.join(directory, filename)).catch((error) => {
    if (error.code !== 'ENOENT') throw error
  })
}

export async function uploadProfilePhoto(request, response, next) {
  try {
    if (!request.file) {
      response.status(400).json({ success: false, message: 'An image file is required' })
      return
    }
    const bytes = await fs.readFile(request.file.path)
    const validPng =
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes.subarray(1, 4).toString('ascii') === 'PNG' &&
      bytes.subarray(4, 8).equals(Buffer.from([0x0d, 0x0a, 0x1a, 0x0a]))
    const validJpeg = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
    const validWebp =
      bytes.length >= 12 &&
      bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
      bytes.subarray(8, 12).toString('ascii') === 'WEBP'
    if (!validPng && !validJpeg && !validWebp) {
      await fs.unlink(request.file.path).catch(() => {})
      response.status(400).json({ success: false, message: 'Invalid image file format' })
      return
    }
    const user = await User.findById(request.userId)
    if (!user) {
      response.status(404).json({ success: false, message: 'User not found' })
      return
    }
    await removePreviousUpload(user.profileImage)
    user.profileImage = uploadedProfileImageUrl(request, request.file.filename)
    await user.save()
    response.status(200).json({
      success: true,
      message: 'Profile photo updated',
      profileImage: user.profileImage,
    })
  } catch (error) {
    next(error)
  }
}

export async function removeProfilePhoto(request, response, next) {
  try {
    const user = await User.findById(request.userId)
    if (!user) {
      response.status(404).json({ success: false, message: 'User not found' })
      return
    }
    await removePreviousUpload(user.profileImage)
    user.profileImage = ''
    await user.save()
    response.status(200).json({ success: true, message: 'Profile photo removed', profileImage: '' })
  } catch (error) {
    next(error)
  }
}

async function getSkillEntries(userId) {
  const entries = await UserSkill.find({ userId })
    .populate('skillId', 'name category')
    .sort({ createdAt: 1 })

  return entries
    .filter((entry) => entry.skillId)
    .map((entry) => formatSkillEntry(entry))
}

function splitSkills(entries) {
  return {
    teachSkills: entries.filter((entry) => entry.type === 'teach'),
    learnSkills: entries.filter((entry) => entry.type === 'learn'),
  }
}

export async function getMyProfile(request, response, next) {
  try {
    const entries = await getSkillEntries(request.userId)
    const profile = safeProfile(request.user, true)

    response.status(200).json({
      success: true,
      profile: {
        ...profile,
        ...splitSkills(entries),
      },
    })
  } catch (error) {
    next(error)
  }
}

export async function updateMyProfile(request, response, next) {
  try {
    const allowedFields = [
      'name',
      'location',
      'college',
      'about',
      'languages',
      'availability',
      'profileImage',
    ]
    const updates = Object.fromEntries(
      allowedFields
        .filter((field) => Object.hasOwn(request.body, field))
        .map((field) => [field, request.body[field]]),
    )

    const user = await User.findByIdAndUpdate(
      request.userId,
      { $set: updates },
      { returnDocument: 'after', runValidators: true },
    )

    if (!user) {
      response.status(404).json({
        success: false,
        message: 'User not found',
      })
      return
    }

    const entries = await getSkillEntries(user._id)

    response.status(200).json({
      success: true,
      message: 'Profile updated',
      profile: {
        ...safeProfile(user, true),
        ...splitSkills(entries),
      },
    })
  } catch (error) {
    next(error)
  }
}

export async function getPublicProfile(request, response, next) {
  try {
    const user = await User.findById(request.params.id)

    if (!user) {
      response.status(404).json({
        success: false,
        message: 'Student not found',
      })
      return
    }

    const entries = await getSkillEntries(user._id)

    response.status(200).json({
      success: true,
      profile: {
        ...safeProfile(user),
        ...splitSkills(entries),
      },
    })
  } catch (error) {
    next(error)
  }
}

export async function getMySkills(request, response, next) {
  try {
    const entries = await getSkillEntries(request.userId)

    response.status(200).json({
      success: true,
      ...splitSkills(entries),
    })
  } catch (error) {
    next(error)
  }
}

export async function addMySkill(request, response, next) {
  try {
    const { skillId, name, category, type, proficiencyLevel } = request.body
    let skill

    if (skillId) {
      skill = await Skill.findById(skillId)
    } else {
      skill = await Skill.findOne({ name }).collation({
        locale: 'en',
        strength: 2,
      })

      if (!skill) {
        skill = await Skill.create({ name, category })
      }
    }

    if (!skill) {
      response.status(404).json({
        success: false,
        message: 'Skill not found',
      })
      return
    }

    const existingEntry = await UserSkill.findOne({
      userId: request.userId,
      skillId: skill._id,
      type,
    })

    if (existingEntry) {
      response.status(409).json({
        success: false,
        message: 'This skill is already added for the selected type',
      })
      return
    }

    const entry = await UserSkill.create({
      userId: request.userId,
      skillId: skill._id,
      type,
      proficiencyLevel,
    })
    await entry.populate('skillId', 'name category')

    response.status(201).json({
      success: true,
      message: 'Skill added',
      skill: formatSkillEntry(entry),
    })
  } catch (error) {
    if (error?.code === 11000) {
      response.status(409).json({
        success: false,
        message: 'This skill is already added for the selected type',
      })
      return
    }

    next(error)
  }
}

export async function removeMySkill(request, response, next) {
  try {
    const entry = await UserSkill.findOneAndDelete({
      _id: request.params.id,
      userId: request.userId,
    })

    if (!entry) {
      response.status(404).json({
        success: false,
        message: 'User skill not found',
      })
      return
    }

    response.status(200).json({
      success: true,
      message: 'Skill removed',
    })
  } catch (error) {
    next(error)
  }
}

export async function updateMySkill(request, response, next) {
  try {
    const entry = await UserSkill.findOneAndUpdate(
      {
        _id: request.params.id,
        userId: request.userId,
      },
      {
        $set: { proficiencyLevel: request.body.proficiencyLevel },
      },
      { returnDocument: 'after', runValidators: true },
    ).populate('skillId', 'name category')

    if (!entry) {
      response.status(404).json({
        success: false,
        message: 'User skill not found',
      })
      return
    }

    response.status(200).json({
      success: true,
      message: 'Skill updated',
      skill: formatSkillEntry(entry),
    })
  } catch (error) {
    next(error)
  }
}
