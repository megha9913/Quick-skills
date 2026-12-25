import mongoose from 'mongoose'
import Exchange from '../models/Exchange.js'
import ExchangeRequest from '../models/ExchangeRequest.js'
import Skill from '../models/Skill.js'
import User from '../models/User.js'
import UserSkill from '../models/UserSkill.js'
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
  const sender = request.senderId
  const receiver = request.receiverId

  return {
    id: request._id.toString(),
    senderId: sender._id.toString(),
    receiverId: receiver._id.toString(),
    sender: safeProfile(sender),
    receiver: safeProfile(receiver),
    offeredSkills: (request.offeredSkills || []).map(formatSkill),
    requestedSkills: (request.requestedSkills || []).map(formatSkill),
    message: request.message,
    status: request.status,
    createdAt: request.createdAt,
    updatedAt: request.updatedAt,
  }
}

async function populateRequest(request) {
  return request.populate([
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
    {
      path: 'offeredSkills',
      select: 'name category',
    },
    {
      path: 'requestedSkills',
      select: 'name category',
    },
  ])
}

async function findRequestById(id) {
  const request = await ExchangeRequest.findById(id)

  if (!request) {
    throw createHttpError(404, 'Exchange request not found')
  }

  return request
}

function assertParticipant(request, userId) {
  const userString = userId.toString()
  const senderString = request.senderId.toString()
  const receiverString = request.receiverId.toString()

  if (senderString !== userString && receiverString !== userString) {
    throw createHttpError(403, 'You cannot access this exchange request')
  }
}

function assertRecipient(request, userId) {
  if (request.receiverId.toString() !== userId.toString()) {
    throw createHttpError(403, 'Only the recipient can perform this action')
  }
}

function assertSender(request, userId) {
  if (request.senderId.toString() !== userId.toString()) {
    throw createHttpError(403, 'Only the sender can perform this action')
  }
}

function assertPending(request) {
  if (request.status !== 'pending') {
    throw createHttpError(409, 'Only pending requests can be updated')
  }
}

async function validateSenderSkills(userId, offeredSkills, requestedSkills) {
  const allSkillIds = [...offeredSkills, ...requestedSkills]
  const existingSkillIds = await Skill.find({
    _id: { $in: allSkillIds },
  }).distinct('_id')

  if (existingSkillIds.length !== new Set(allSkillIds).size) {
    throw createHttpError(400, 'One or more skills do not exist')
  }

  const [offeredEntries, requestedEntries] = await Promise.all([
    UserSkill.find({
      userId,
      skillId: { $in: offeredSkills },
      type: 'teach',
    }).distinct('skillId'),
    UserSkill.find({
      userId,
      skillId: { $in: requestedSkills },
      type: 'learn',
    }).distinct('skillId'),
  ])

  const offeredSet = new Set(offeredEntries.map((id) => id.toString()))
  const requestedSet = new Set(requestedEntries.map((id) => id.toString()))

  if (
    offeredSkills.some((id) => !offeredSet.has(id.toString())) ||
    requestedSkills.some((id) => !requestedSet.has(id.toString()))
  ) {
    throw createHttpError(
      400,
      'Offered skills must be teach skills and requested skills must be learn skills',
    )
  }
}

export async function createExchangeRequest(request, response, next) {
  try {
    const { receiverId, offeredSkills, requestedSkills, message } = request.body

    if (receiverId === request.userId.toString()) {
      throw createHttpError(400, 'You cannot send an exchange request to yourself')
    }

    const receiver = await User.findById(receiverId)

    if (!receiver) {
      throw createHttpError(404, 'Recipient student not found')
    }

    await validateSenderSkills(
      request.userId,
      offeredSkills,
      requestedSkills,
    )

    const duplicate = await ExchangeRequest.findOne({
      status: { $in: ['pending', 'accepted'] },
      $or: [
        { senderId: request.userId, receiverId },
        { senderId: receiverId, receiverId: request.userId },
      ],
    })

    if (duplicate) {
      throw createHttpError(
        409,
        'An active exchange request already exists between these students',
      )
    }

    const created = await ExchangeRequest.create({
      senderId: request.userId,
      receiverId,
      offeredSkills,
      requestedSkills,
      message,
    })
    await populateRequest(created)
    const notification = await createNotification({
      userId: receiverId,
      title: 'New exchange request',
      message: `${request.user.name} sent you an exchange request.`,
      type: 'exchange_request_received',
    })
    emitNotification(request.app.get('io'), notification)

    response.status(201).json({
      success: true,
      message: 'Exchange request sent',
      request: formatRequest(created),
    })
  } catch (error) {
    next(error)
  }
}

export async function getSentRequests(request, response, next) {
  try {
    const requests = await ExchangeRequest.find({ senderId: request.userId })
      .populate([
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
      ])
      .sort({ createdAt: -1 })

    response.status(200).json({
      success: true,
      requests: requests.map(formatRequest),
    })
  } catch (error) {
    next(error)
  }
}

export async function getReceivedRequests(request, response, next) {
  try {
    const requests = await ExchangeRequest.find({ receiverId: request.userId })
      .populate([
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
      ])
      .sort({ createdAt: -1 })

    response.status(200).json({
      success: true,
      requests: requests.map(formatRequest),
    })
  } catch (error) {
    next(error)
  }
}

export async function getExchangeRequest(request, response, next) {
  try {
    const exchangeRequest = await findRequestById(request.params.id)
    assertParticipant(exchangeRequest, request.userId)
    await populateRequest(exchangeRequest)

    response.status(200).json({
      success: true,
      request: formatRequest(exchangeRequest),
    })
  } catch (error) {
    next(error)
  }
}

export async function acceptExchangeRequest(request, response, next) {
  const session = await mongoose.startSession()
  let acceptedRequest
  let exchange
  let acceptedNotification

  try {
    await session.withTransaction(async () => {
      const exchangeRequest = await ExchangeRequest.findById(
        request.params.id,
      ).session(session)

      if (!exchangeRequest) {
        throw createHttpError(404, 'Exchange request not found')
      }

      assertRecipient(exchangeRequest, request.userId)
      assertPending(exchangeRequest)

      acceptedRequest = await ExchangeRequest.findOneAndUpdate(
        { _id: exchangeRequest._id, status: 'pending' },
        { $set: { status: 'accepted' } },
        { returnDocument: 'after', session },
      )

      if (!acceptedRequest) {
        throw createHttpError(409, 'Only pending requests can be updated')
      }

      exchange = await Exchange.findOneAndUpdate(
        { requestId: exchangeRequest._id },
        {
          $setOnInsert: {
            requestId: exchangeRequest._id,
            participants: [
              exchangeRequest.senderId,
              exchangeRequest.receiverId,
            ],
            status: 'active',
          },
        },
        { upsert: true, returnDocument: 'after', session },
      )

      acceptedNotification = await createNotification(
        {
          userId: exchangeRequest.senderId,
          title: 'Exchange request accepted',
          message: 'Your exchange request was accepted.',
          type: 'exchange_request_accepted',
        },
        session,
      )
    })

    emitNotification(request.app.get('io'), acceptedNotification)
    await populateRequest(acceptedRequest)

    response.status(200).json({
      success: true,
      message: 'Exchange request accepted',
      request: formatRequest(acceptedRequest),
      exchange: {
        id: exchange._id.toString(),
        requestId: exchange.requestId.toString(),
        participants: exchange.participants.map((id) => id.toString()),
        status: exchange.status,
        startedAt: exchange.startedAt,
        createdAt: exchange.createdAt,
        updatedAt: exchange.updatedAt,
      },
    })
  } catch (error) {
    next(error)
  } finally {
    await session.endSession()
  }
}

export async function rejectExchangeRequest(request, response, next) {
  try {
    const exchangeRequest = await findRequestById(request.params.id)
    assertRecipient(exchangeRequest, request.userId)
    assertPending(exchangeRequest)

    exchangeRequest.status = 'rejected'
    await exchangeRequest.save()
    await populateRequest(exchangeRequest)
    const notification = await createNotification({
      userId: exchangeRequest.senderId,
      title: 'Exchange request rejected',
      message: 'Your exchange request was rejected.',
      type: 'exchange_request_rejected',
    })
    emitNotification(request.app.get('io'), notification)

    response.status(200).json({
      success: true,
      message: 'Exchange request rejected',
      request: formatRequest(exchangeRequest),
    })
  } catch (error) {
    next(error)
  }
}

export async function cancelExchangeRequest(request, response, next) {
  try {
    const exchangeRequest = await findRequestById(request.params.id)
    assertSender(exchangeRequest, request.userId)
    assertPending(exchangeRequest)

    exchangeRequest.status = 'cancelled'
    await exchangeRequest.save()
    await populateRequest(exchangeRequest)
    const notification = await createNotification({
      userId: exchangeRequest.receiverId,
      title: 'Exchange request cancelled',
      message: 'An exchange request was cancelled.',
      type: 'exchange_request_cancelled',
    })
    emitNotification(request.app.get('io'), notification)

    response.status(200).json({
      success: true,
      message: 'Exchange request cancelled',
      request: formatRequest(exchangeRequest),
    })
  } catch (error) {
    next(error)
  }
}
