import Exchange from '../models/Exchange.js'
import {
  createNotification,
  emitNotification,
} from '../utils/notifications.js'
import { safeProfile } from '../utils/profile.js'

function createHttpError(statusCode, message) {
  const error = new Error(message)
  error.statusCode = statusCode
  return error
}

function formatSkill(skill) {
  return {
    id: skill._id.toString(),
    name: skill.name,
    category: skill.category,
  }
}

function formatRequest(request) {
  return {
    id: request._id.toString(),
    sender: safeProfile(request.senderId),
    receiver: safeProfile(request.receiverId),
    offeredSkills: (request.offeredSkills || []).map(formatSkill),
    requestedSkills: (request.requestedSkills || []).map(formatSkill),
    message: request.message,
    status: request.status,
    createdAt: request.createdAt,
    updatedAt: request.updatedAt,
  }
}

function formatExchange(exchange) {
  return {
    id: exchange._id.toString(),
    requestId: exchange.requestId._id.toString(),
    status: exchange.status,
    startedAt: exchange.startedAt,
    completedAt: exchange.completedAt,
    createdAt: exchange.createdAt,
    updatedAt: exchange.updatedAt,
    participants: exchange.participants.map(safeProfile),
    request: formatRequest(exchange.requestId),
  }
}

function exchangePopulation() {
  return [
    {
      path: 'participants',
      select:
        'name profileImage location college about languages availability createdAt updatedAt',
    },
    {
      path: 'requestId',
      populate: [
        {
          path: 'senderId',
          select:
            'name profileImage location college about languages availability createdAt updatedAt',
        },
        {
          path: 'receiverId',
          select:
            'name profileImage location college about languages availability createdAt updatedAt',
        },
        { path: 'offeredSkills', select: 'name category' },
        { path: 'requestedSkills', select: 'name category' },
      ],
    },
  ]
}

async function findExchangeById(id) {
  const exchange = await Exchange.findById(id).populate(exchangePopulation())

  if (!exchange) {
    throw createHttpError(404, 'Exchange not found')
  }

  return exchange
}

function assertParticipant(exchange, userId) {
  const userString = userId.toString()
  const isParticipant = exchange.participants.some(
    (participant) => participant._id.toString() === userString,
  )

  if (!isParticipant) {
    throw createHttpError(403, 'You cannot access this exchange')
  }
}

function assertAcceptedRequest(exchange) {
  if (!exchange.requestId || exchange.requestId.status !== 'accepted') {
    throw createHttpError(409, 'Exchange must originate from an accepted request')
  }
}

function assertActive(exchange) {
  if (exchange.status !== 'active') {
    throw createHttpError(409, 'Only active exchanges can be completed')
  }
}

export async function getExchanges(request, response, next) {
  try {
    const filters = { participants: request.userId }

    if (request.query.status) {
      filters.status = request.query.status
    }

    const exchanges = await Exchange.find(filters)
      .populate(exchangePopulation())
      .sort({ startedAt: -1, createdAt: -1 })

    for (const exchange of exchanges) {
      assertAcceptedRequest(exchange)
    }

    response.status(200).json({
      success: true,
      exchanges: exchanges.map(formatExchange),
    })
  } catch (error) {
    next(error)
  }
}

export async function getExchange(request, response, next) {
  try {
    const exchange = await findExchangeById(request.params.id)
    assertParticipant(exchange, request.userId)
    assertAcceptedRequest(exchange)

    response.status(200).json({
      success: true,
      exchange: formatExchange(exchange),
    })
  } catch (error) {
    next(error)
  }
}

export async function completeExchange(request, response, next) {
  try {
    const exchange = await findExchangeById(request.params.id)
    assertParticipant(exchange, request.userId)
    assertAcceptedRequest(exchange)
    assertActive(exchange)

    const completed = await Exchange.findOneAndUpdate(
      {
        _id: exchange._id,
        status: 'active',
        participants: request.userId,
      },
      {
        $set: {
          status: 'completed',
          completedAt: new Date(),
        },
      },
      { returnDocument: 'after' },
    ).populate(exchangePopulation())

    if (!completed) {
      throw createHttpError(409, 'Only active exchanges can be completed')
    }

    const otherParticipant = completed.participants.find(
      (participant) => participant._id.toString() !== request.userId.toString(),
    )

    const notification = await createNotification({
      userId: otherParticipant._id,
      title: 'Exchange completed',
      message: 'Your exchange partner marked the exchange as completed.',
      type: 'exchange_completed',
    })
    emitNotification(request.app.get('io'), notification)

    response.status(200).json({
      success: true,
      message: 'Exchange completed',
      exchange: formatExchange(completed),
    })
  } catch (error) {
    next(error)
  }
}
