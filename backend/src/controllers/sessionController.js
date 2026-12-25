import Exchange from '../models/Exchange.js'
import Session from '../models/Session.js'
import {
  createNotification,
  emitNotification,
} from '../utils/notifications.js'
import { safeProfile } from '../utils/profile.js'
import { createLiveKitRoomToken } from '../services/livekit.js'

function createHttpError(statusCode, message) {
  const error = new Error(message)
  error.statusCode = statusCode
  return error
}

function sessionPopulation() {
  return {
    path: 'exchangeId',
    populate: [
      {
        path: 'participants',
        select:
          'name profileImage location college about languages availability createdAt updatedAt',
      },
      {
        path: 'requestId',
        select: 'status',
      },
    ],
  }
}

function formatSession(session) {
  const exchange = session.exchangeId

  return {
    id: session._id.toString(),
    exchangeId: exchange._id.toString(),
    exchangeStatus: exchange.status,
    participants: exchange.participants.map(safeProfile),
    title: session.title,
    description: session.description,
    scheduledAt: session.scheduledAt,
    duration: session.duration,
    status: session.status,
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
  }
}

async function findAuthorizedExchange(exchangeId, userId) {
  const exchange = await Exchange.findById(exchangeId)
    .populate('participants', 'name profileImage location college about languages availability createdAt updatedAt')
    .populate({ path: 'requestId', select: 'status' })

  if (!exchange) {
    throw createHttpError(404, 'Exchange not found')
  }

  const isParticipant = exchange.participants.some(
    (participant) => participant._id.toString() === userId.toString(),
  )

  if (!isParticipant) {
    throw createHttpError(403, 'You cannot access this exchange')
  }

  if (!exchange.requestId || exchange.requestId.status !== 'accepted') {
    throw createHttpError(409, 'Session requires an accepted exchange request')
  }

  if (exchange.status === 'cancelled') {
    throw createHttpError(409, 'Cancelled exchanges cannot have sessions')
  }

  return exchange
}

async function findAuthorizedSession(sessionId, userId) {
  const session = await Session.findById(sessionId).populate(sessionPopulation())

  if (!session) {
    throw createHttpError(404, 'Session not found')
  }

  const exchange = session.exchangeId
  const isParticipant = exchange.participants.some(
    (participant) => participant._id.toString() === userId.toString(),
  )

  if (!isParticipant) {
    throw createHttpError(403, 'You cannot access this session')
  }

  if (!exchange.requestId || exchange.requestId.status !== 'accepted') {
    throw createHttpError(409, 'Session requires an accepted exchange request')
  }

  if (exchange.status === 'cancelled') {
    throw createHttpError(409, 'Cancelled exchanges cannot have sessions')
  }

  return session
}

function getOtherParticipantId(exchange, userId) {
  const other = exchange.participants.find(
    (participant) => participant._id.toString() !== userId.toString(),
  )

  if (!other) {
    throw createHttpError(409, 'Exchange does not have a valid participant')
  }

  return other._id
}

function assertScheduled(session) {
  if (session.status !== 'scheduled') {
    throw createHttpError(409, 'Only scheduled sessions can be updated')
  }
}

function assertActiveExchange(session) {
  if (session.exchangeId.status !== 'active') {
    throw createHttpError(409, 'Sessions can only be changed on an active exchange')
  }
}

function assertPastSchedule(session) {
  if (session.scheduledAt > new Date()) {
    throw createHttpError(409, 'Only past sessions can be completed')
  }
}

function assertFutureSchedule(scheduledAt) {
  if (scheduledAt <= new Date()) {
    throw createHttpError(400, 'Session must be scheduled in the future')
  }
}

function assertCallableSession(session) {
  if (session.status !== 'scheduled') {
    throw createHttpError(409, 'Only scheduled sessions can be called')
  }

  const now = Date.now()
  const sessionStart = session.scheduledAt.getTime()
  const joinStartsAt = sessionStart - 10 * 60 * 1000
  const joinEndsAt = sessionStart + session.duration * 60 * 1000

  if (now < joinStartsAt || now > joinEndsAt) {
    throw createHttpError(
      409,
      'The session call is only available from 10 minutes before the scheduled start until the session ends',
    )
  }
}

export async function createSession(request, response, next) {
  try {
    const exchange = await findAuthorizedExchange(
      request.body.exchangeId,
      request.userId,
    )

    if (exchange.status !== 'active') {
      throw createHttpError(409, 'Sessions can only be created for active exchanges')
    }

    const scheduledAt = new Date(request.body.scheduledAt)
    assertFutureSchedule(scheduledAt)

    const session = await Session.create({
      exchangeId: exchange._id,
      title: request.body.title,
      description: request.body.description,
      scheduledAt,
      duration: request.body.duration,
    })
    await session.populate(sessionPopulation())
    const notification = await createNotification({
      userId: getOtherParticipantId(exchange, request.userId),
      title: 'Learning session scheduled',
      message: `${session.title} was scheduled.`,
      type: 'session_scheduled',
    })
    emitNotification(request.app.get('io'), notification)

    response.status(201).json({
      success: true,
      message: 'Session scheduled',
      session: formatSession(session),
    })
  } catch (error) {
    next(error)
  }
}

export async function getSessions(request, response, next) {
  try {
    const exchanges = await Exchange.find({
      participants: request.userId,
      status: { $in: ['active', 'completed'] },
    }).populate({ path: 'requestId', select: 'status' })

    const eligibleExchangeIds = exchanges
      .filter(
        (exchange) => exchange.requestId?.status === 'accepted',
      )
      .map((exchange) => exchange._id)

    const filters = { exchangeId: { $in: eligibleExchangeIds } }
    const now = new Date()

    if (request.query.period === 'upcoming') {
      filters.status = 'scheduled'
      filters.scheduledAt = { $gte: now }
    } else if (request.query.period === 'past') {
      filters.scheduledAt = { $lt: now }
    }

    const sessions = await Session.find(filters)
      .populate(sessionPopulation())
      .sort({ scheduledAt: request.query.period === 'past' ? -1 : 1 })

    response.status(200).json({
      success: true,
      sessions: sessions.map(formatSession),
    })
  } catch (error) {
    next(error)
  }
}

export async function getSession(request, response, next) {
  try {
    const session = await findAuthorizedSession(
      request.params.id,
      request.userId,
    )

    response.status(200).json({
      success: true,
      session: formatSession(session),
    })
  } catch (error) {
    next(error)
  }
}

export async function createSessionCallToken(request, response, next) {
  try {
    const session = await findAuthorizedSession(
      request.params.id,
      request.userId,
    )
    assertActiveExchange(session)
    assertCallableSession(session)

    const result = await createLiveKitRoomToken({
      roomName: `quickskill-session-${session._id.toString()}`,
      identity: request.userId.toString(),
    })

    response.status(200).json({
      success: true,
      message: 'Session call access token created',
      session: {
        id: session._id.toString(),
        exchangeId: session.exchangeId._id.toString(),
        status: session.status,
      },
      ...result,
    })
  } catch (error) {
    next(error)
  }
}

export async function updateSession(request, response, next) {
  try {
    const session = await findAuthorizedSession(
      request.params.id,
      request.userId,
    )
    assertScheduled(session)
    assertActiveExchange(session)

    if (request.body.scheduledAt) {
      const scheduledAt = new Date(request.body.scheduledAt)
      assertFutureSchedule(scheduledAt)
      session.scheduledAt = scheduledAt
    }

    if (request.body.title !== undefined) {
      session.title = request.body.title
    }

    if (request.body.description !== undefined) {
      session.description = request.body.description
    }

    if (request.body.duration !== undefined) {
      session.duration = request.body.duration
    }

    await session.save()
    await session.populate(sessionPopulation())
    const notification = await createNotification({
      userId: getOtherParticipantId(session.exchangeId, request.userId),
      title: 'Learning session updated',
      message: `${session.title} was updated.`,
      type: 'session_updated',
    })
    emitNotification(request.app.get('io'), notification)

    response.status(200).json({
      success: true,
      message: 'Session updated',
      session: formatSession(session),
    })
  } catch (error) {
    next(error)
  }
}

export async function cancelSession(request, response, next) {
  try {
    const session = await findAuthorizedSession(
      request.params.id,
      request.userId,
    )
    assertScheduled(session)
    assertActiveExchange(session)

    if (session.scheduledAt <= new Date()) {
      throw createHttpError(409, 'Past sessions cannot be cancelled')
    }

    session.status = 'cancelled'
    await session.save()
    await session.populate(sessionPopulation())
    const notification = await createNotification({
      userId: getOtherParticipantId(session.exchangeId, request.userId),
      title: 'Learning session cancelled',
      message: `${session.title} was cancelled.`,
      type: 'session_cancelled',
    })
    emitNotification(request.app.get('io'), notification)

    response.status(200).json({
      success: true,
      message: 'Session cancelled',
      session: formatSession(session),
    })
  } catch (error) {
    next(error)
  }
}

export async function completeSession(request, response, next) {
  try {
    const session = await findAuthorizedSession(
      request.params.id,
      request.userId,
    )
    assertScheduled(session)
    assertActiveExchange(session)
    assertPastSchedule(session)

    session.status = 'completed'
    await session.save()
    await session.populate(sessionPopulation())
    const notification = await createNotification({
      userId: getOtherParticipantId(session.exchangeId, request.userId),
      title: 'Learning session completed',
      message: `${session.title} was completed.`,
      type: 'session_completed',
    })
    emitNotification(request.app.get('io'), notification)

    response.status(200).json({
      success: true,
      message: 'Session completed',
      session: formatSession(session),
    })
  } catch (error) {
    next(error)
  }
}
