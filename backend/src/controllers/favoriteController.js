import Favorite from '../models/Favorite.js'
import User from '../models/User.js'
import { safeProfile } from '../utils/profile.js'

function createHttpError(statusCode, message) {
  const error = new Error(message)
  error.statusCode = statusCode
  return error
}

function formatFavorite(favorite) {
  return {
    id: favorite._id.toString(),
    student: safeProfile(favorite.favoriteUserId),
    createdAt: favorite.createdAt,
    updatedAt: favorite.updatedAt,
  }
}

export async function addFavorite(request, response, next) {
  try {
    const favoriteUserId = request.params.userId

    if (favoriteUserId === request.userId.toString()) {
      throw createHttpError(400, 'You cannot favorite yourself')
    }

    const favoriteUser = await User.findById(favoriteUserId)

    if (!favoriteUser) {
      throw createHttpError(404, 'Student not found')
    }

    const existing = await Favorite.findOne({
      userId: request.userId,
      favoriteUserId,
    })

    if (existing) {
      throw createHttpError(409, 'Student is already in your favorites')
    }

    const favorite = await Favorite.create({
      userId: request.userId,
      favoriteUserId,
    })
    await favorite.populate('favoriteUserId', 'name profileImage location college about languages availability createdAt updatedAt')

    response.status(201).json({
      success: true,
      message: 'Student added to favorites',
      favorite: formatFavorite(favorite),
    })
  } catch (error) {
    if (error?.code === 11000) {
      next(createHttpError(409, 'Student is already in your favorites'))
      return
    }
    next(error)
  }
}

export async function getFavorites(request, response, next) {
  try {
    const favorites = await Favorite.find({ userId: request.userId })
      .populate('favoriteUserId', 'name profileImage location college about languages availability createdAt updatedAt')
      .sort({ createdAt: -1 })

    response.status(200).json({
      success: true,
      favorites: favorites.map(formatFavorite),
    })
  } catch (error) {
    next(error)
  }
}

export async function removeFavorite(request, response, next) {
  try {
    const favorite = await Favorite.findOneAndDelete({
      userId: request.userId,
      favoriteUserId: request.params.userId,
    })

    if (!favorite) {
      throw createHttpError(404, 'Favorite not found')
    }

    response.status(200).json({
      success: true,
      message: 'Student removed from favorites',
    })
  } catch (error) {
    next(error)
  }
}
