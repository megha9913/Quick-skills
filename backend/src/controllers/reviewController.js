import Exchange from '../models/Exchange.js'
import Review from '../models/Review.js'
import User from '../models/User.js'
import { safeProfile } from '../utils/profile.js'

function createHttpError(statusCode, message) {
  const error = new Error(message)
  error.statusCode = statusCode
  return error
}

function formatReview(review) {
  return {
    id: review._id.toString(),
    exchangeId: review.exchangeId.toString(),
    reviewer: safeProfile(review.reviewerId),
    reviewedUser: safeProfile(review.reviewedUserId),
    rating: review.rating,
    comment: review.comment,
    createdAt: review.createdAt,
    updatedAt: review.updatedAt,
  }
}

function formatSummary(reviews) {
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
  let ratingTotal = 0

  for (const review of reviews) {
    distribution[review.rating] += 1
    ratingTotal += review.rating
  }

  return {
    averageRating:
      reviews.length === 0
        ? 0
        : Number((ratingTotal / reviews.length).toFixed(2)),
    totalReviews: reviews.length,
    distribution,
  }
}

async function findExchange(exchangeId) {
  const exchange = await Exchange.findById(exchangeId).select(
    'participants status',
  )

  if (!exchange) {
    throw createHttpError(404, 'Exchange not found')
  }

  return exchange
}

function assertParticipant(exchange, userId) {
  const isParticipant = exchange.participants.some(
    (participantId) => participantId.toString() === userId.toString(),
  )

  if (!isParticipant) {
    throw createHttpError(403, 'You cannot access this exchange')
  }
}

function assertCompleted(exchange) {
  if (exchange.status !== 'completed') {
    throw createHttpError(
      409,
      'Reviews can only be submitted for completed exchanges',
    )
  }
}

async function findExchangeReviews(filters) {
  return Review.find(filters)
    .populate([
      {
        path: 'reviewerId',
        select:
          'name profileImage location college about languages availability createdAt updatedAt',
      },
      {
        path: 'reviewedUserId',
        select:
          'name profileImage location college about languages availability createdAt updatedAt',
      },
    ])
    .sort({ createdAt: -1 })
}

export async function createReview(request, response, next) {
  try {
    const exchange = await findExchange(request.params.exchangeId)
    assertParticipant(exchange, request.userId)
    assertCompleted(exchange)

    const reviewedUserId = exchange.participants.find(
      (participantId) => participantId.toString() !== request.userId.toString(),
    )

    if (!reviewedUserId) {
      throw createHttpError(400, 'You cannot review yourself')
    }

    const review = await Review.create({
      exchangeId: exchange._id,
      reviewerId: request.userId,
      reviewedUserId,
      rating: request.body.rating,
      comment: request.body.comment,
    })
    await review.populate([
      {
        path: 'reviewerId',
        select:
          'name profileImage location college about languages availability createdAt updatedAt',
      },
      {
        path: 'reviewedUserId',
        select:
          'name profileImage location college about languages availability createdAt updatedAt',
      },
    ])

    response.status(201).json({
      success: true,
      message: 'Review submitted',
      review: formatReview(review),
    })
  } catch (error) {
    if (error?.code === 11000) {
      next(createHttpError(409, 'A review has already been submitted'))
      return
    }
    next(error)
  }
}

export async function getExchangeReviews(request, response, next) {
  try {
    const exchange = await findExchange(request.params.exchangeId)
    assertParticipant(exchange, request.userId)

    const reviews = await findExchangeReviews({ exchangeId: exchange._id })

    response.status(200).json({
      success: true,
      reviews: reviews.map(formatReview),
      summary: formatSummary(reviews),
    })
  } catch (error) {
    next(error)
  }
}

export async function getUserReviews(request, response, next) {
  try {
    const user = await User.findById(request.params.userId).select('_id')

    if (!user) {
      throw createHttpError(404, 'Student not found')
    }

    const reviews = await findExchangeReviews({ reviewedUserId: user._id })

    response.status(200).json({
      success: true,
      reviews: reviews.map(formatReview),
      summary: formatSummary(reviews),
    })
  } catch (error) {
    next(error)
  }
}
