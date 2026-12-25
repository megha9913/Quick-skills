import mongoose from 'mongoose'
import Review from '../models/Review.js'
import Skill from '../models/Skill.js'
import User from '../models/User.js'
import UserSkill from '../models/UserSkill.js'
import { formatSkillEntry, safeProfile } from '../utils/profile.js'

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function createPagination(page, pageSize, total) {
  return {
    page,
    pageSize,
    total,
    totalPages: Math.ceil(total / pageSize),
  }
}

async function findSkillIds(value) {
  if (!value) {
    return null
  }

  const query = mongoose.isValidObjectId(value)
    ? { _id: value }
    : { name: { $regex: `^${escapeRegex(value)}$`, $options: 'i' } }

  const skills = await Skill.find(query).select('_id')
  return skills.map((skill) => skill._id)
}

async function getUserSkillEntries(userIds) {
  const entries = await UserSkill.find({ userId: { $in: userIds } })
    .populate('skillId', 'name category')
    .sort({ createdAt: 1 })

  const entriesByUser = new Map()

  for (const entry of entries) {
    if (!entry.skillId) {
      continue
    }

    const userId = entry.userId.toString()
    const current = entriesByUser.get(userId) || []
    current.push(formatSkillEntry(entry))
    entriesByUser.set(userId, current)
  }

  return entriesByUser
}

async function getUserRatingSummaries(userIds) {
  const summaries = await Review.aggregate([
    { $match: { reviewedUserId: { $in: userIds } } },
    {
      $group: {
        _id: '$reviewedUserId',
        averageRating: { $avg: '$rating' },
        totalReviews: { $sum: 1 },
      },
    },
  ])

  return new Map(
    summaries.map((summary) => [
      summary._id.toString(),
      {
        averageRating: Number(summary.averageRating.toFixed(2)),
        totalReviews: summary.totalReviews,
      },
    ]),
  )
}

function splitSkills(entries) {
  return {
    teachSkills: entries.filter((entry) => entry.type === 'teach'),
    learnSkills: entries.filter((entry) => entry.type === 'learn'),
  }
}

export async function browseUsers(request, response, next) {
  try {
    const {
      search,
      location,
      college,
      availability,
      teachSkill,
      learnSkill,
      category,
    } = request.query
    const page = Number(request.query.page) || 1
    const pageSize = Number(request.query.pageSize) || 20
    const sortBy = request.query.sortBy || 'name'
    const sortOrder = request.query.sortOrder || 'asc'
    const filters = {}

    if (request.userId) {
      filters._id = { $ne: request.userId }
    }

    if (location) {
      filters.location = { $regex: escapeRegex(location), $options: 'i' }
    }

    if (college) {
      filters.college = { $regex: escapeRegex(college), $options: 'i' }
    }

    if (availability) {
      filters.availability = {
        $regex: escapeRegex(availability),
        $options: 'i',
      }
    }

    const [teachSkillIds, learnSkillIds] = await Promise.all([
      findSkillIds(teachSkill),
      findSkillIds(learnSkill),
    ])

    if (
      (teachSkill && teachSkillIds.length === 0) ||
      (learnSkill && learnSkillIds.length === 0)
    ) {
      response.status(200).json({
        success: true,
        pagination: createPagination(page, pageSize, 0),
        students: [],
      })
      return
    }

    let skillFilteredUserIds = null

    if (search) {
      const searchRegex = escapeRegex(search)
      const [nameMatches, matchingSkills] = await Promise.all([
        User.find({ name: { $regex: searchRegex, $options: 'i' } }).select('_id'),
        Skill.find({ name: { $regex: searchRegex, $options: 'i' } }).select('_id'),
      ])
      const searchUserIds = new Set(nameMatches.map((user) => user._id.toString()))

      if (matchingSkills.length > 0) {
        const skillUserIds = await UserSkill.find({
          skillId: { $in: matchingSkills.map((skill) => skill._id) },
        }).distinct('userId')
        skillUserIds.forEach((userId) => searchUserIds.add(userId.toString()))
      }

      skillFilteredUserIds = searchUserIds
    }

    if (teachSkillIds) {
      const userIds = await UserSkill.find({
        skillId: { $in: teachSkillIds },
        type: 'teach',
      }).distinct('userId')
      const teachUserIds = new Set(userIds.map((id) => id.toString()))
      skillFilteredUserIds = skillFilteredUserIds
        ? new Set([...skillFilteredUserIds].filter((id) => teachUserIds.has(id)))
        : teachUserIds
    }

    if (learnSkillIds) {
      const userIds = await UserSkill.find({
        skillId: { $in: learnSkillIds },
        type: 'learn',
      }).distinct('userId')
      const learnUserIds = new Set(userIds.map((id) => id.toString()))

      skillFilteredUserIds = skillFilteredUserIds
        ? new Set([...skillFilteredUserIds].filter((id) => learnUserIds.has(id)))
        : learnUserIds
    }

    if (category) {
      const categorySkillIds = await Skill.find({ category }).select('_id')
      const categoryIds = categorySkillIds.map((skill) => skill._id)
      if (categoryIds.length === 0) {
        response.status(200).json({
          success: true,
          pagination: createPagination(page, pageSize, 0),
          students: [],
        })
        return
      }

      const userIds = await UserSkill.find({
        skillId: { $in: categoryIds },
      }).distinct('userId')
      const categoryUserIds = new Set(userIds.map((id) => id.toString()))

      skillFilteredUserIds = skillFilteredUserIds
        ? new Set([...skillFilteredUserIds].filter((id) => categoryUserIds.has(id)))
        : categoryUserIds
    }

    if (skillFilteredUserIds) {
      filters._id = {
        ...(filters._id || {}),
        $in: [...skillFilteredUserIds],
      }
    }

    const sortDirection = sortOrder === 'asc' ? 1 : -1
    const sort = { [sortBy]: sortDirection }
    const total = await User.countDocuments(filters)
    const users = await User.find(filters)
      .select(
        'name profileImage location college about languages availability createdAt updatedAt',
      )
      .sort(sort)
      .skip((page - 1) * pageSize)
      .limit(pageSize)

    const userIds = users.map((user) => user._id)
    const [entriesByUser, ratingSummaries] = await Promise.all([
      getUserSkillEntries(userIds),
      getUserRatingSummaries(userIds),
    ])
    const students = users.map((user) => ({
      ...safeProfile(user),
      ...splitSkills(entriesByUser.get(user._id.toString()) || []),
      ratingSummary: ratingSummaries.get(user._id.toString()) || {
        averageRating: 0,
        totalReviews: 0,
      },
    }))

    response.status(200).json({
      success: true,
      pagination: createPagination(page, pageSize, total),
      students,
    })
  } catch (error) {
    next(error)
  }
}

function buildMatchDetails(currentEntries, candidateEntries) {
  const currentTeach = new Map(
    currentEntries
      .filter((entry) => entry.type === 'teach')
      .map((entry) => [entry.skillId, entry]),
  )
  const currentLearn = new Map(
    currentEntries
      .filter((entry) => entry.type === 'learn')
      .map((entry) => [entry.skillId, entry]),
  )
  const candidateTeach = new Map(
    candidateEntries
      .filter((entry) => entry.type === 'teach')
      .map((entry) => [entry.skillId, entry]),
  )
  const candidateLearn = new Map(
    candidateEntries
      .filter((entry) => entry.type === 'learn')
      .map((entry) => [entry.skillId, entry]),
  )

  const youTeachTheyWant = [...currentTeach.entries()]
    .filter(([skillId]) => candidateLearn.has(skillId))
    .map(([skillId, currentEntry]) => {
      const candidateEntry = candidateLearn.get(skillId)
      return {
        skillId,
        name: currentEntry.name,
        category: currentEntry.category,
        yourProficiencyLevel: currentEntry.proficiencyLevel,
        theirProficiencyLevel: candidateEntry.proficiencyLevel,
      }
    })

  const theyTeachYouWant = [...candidateTeach.entries()]
    .filter(([skillId]) => currentLearn.has(skillId))
    .map(([skillId, candidateEntry]) => {
      const currentEntry = currentLearn.get(skillId)
      return {
        skillId,
        name: candidateEntry.name,
        category: candidateEntry.category,
        theirProficiencyLevel: candidateEntry.proficiencyLevel,
        yourProficiencyLevel: currentEntry.proficiencyLevel,
      }
    })

  return { youTeachTheyWant, theyTeachYouWant }
}

export async function getMatches(request, response, next) {
  try {
    const page = Number(request.query.page) || 1
    const pageSize = Number(request.query.pageSize) || 20
    const currentEntries = await UserSkill.find({
      userId: request.userId,
    }).populate('skillId', 'name category')

    const currentFormatted = currentEntries
      .filter((entry) => entry.skillId)
      .map((entry) => formatSkillEntry(entry))

    const relevantSkillIds = [
      ...new Set(currentFormatted.map((entry) => entry.skillId)),
    ]

    if (relevantSkillIds.length === 0) {
      response.status(200).json({
        success: true,
        pagination: createPagination(page, pageSize, 0),
        matches: [],
      })
      return
    }

    const candidateEntries = await UserSkill.find({
      userId: { $ne: request.userId },
      skillId: { $in: relevantSkillIds },
    })
      .populate('userId', 'name profileImage location college about languages availability createdAt updatedAt')
      .populate('skillId', 'name category')

    const candidateMap = new Map()

    for (const entry of candidateEntries) {
      if (!entry.userId || !entry.skillId) {
        continue
      }

      const userId = entry.userId._id.toString()
      const candidate = candidateMap.get(userId) || {
        user: entry.userId,
        entries: [],
      }
      candidate.entries.push(formatSkillEntry(entry))
      candidateMap.set(userId, candidate)
    }

    const matches = []

    for (const candidate of candidateMap.values()) {
      const matchDetails = buildMatchDetails(
        currentFormatted,
        candidate.entries,
      )

      if (
        matchDetails.youTeachTheyWant.length === 0 ||
        matchDetails.theyTeachYouWant.length === 0
      ) {
        continue
      }

      matches.push({
        student: safeProfile(candidate.user),
        matchedSkills: matchDetails,
      })
    }

    matches.sort((left, right) =>
      left.student.name.localeCompare(right.student.name),
    )

    const total = matches.length
    const paginatedMatches = matches.slice(
      (page - 1) * pageSize,
      page * pageSize,
    )

    response.status(200).json({
      success: true,
      pagination: createPagination(page, pageSize, total),
      matches: paginatedMatches,
    })
  } catch (error) {
    next(error)
  }
}
