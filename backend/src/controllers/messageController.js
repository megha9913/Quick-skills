import Exchange from '../models/Exchange.js'
import Message from '../models/Message.js'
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

function formatMessage(message) {
  return {
    id: message._id.toString(),
    exchangeId: message.exchangeId.toString(),
    sender: safeProfile(message.senderId),
    receiver: safeProfile(message.receiverId),
    content: message.content,
    attachment: message.attachment,
    readAt: message.readAt,
    createdAt: message.createdAt,
    updatedAt: message.updatedAt,
  }
}

function messagePopulation() {
  return [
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
  ]
}

async function findAuthorizedExchange(exchangeId, userId) {
  const exchange = await Exchange.findById(exchangeId)
    .populate('participants', 'name profileImage location college about languages availability createdAt updatedAt')
    .populate({
      path: 'requestId',
      select: 'status',
    })

  if (!exchange) {
    throw createHttpError(404, 'Exchange not found')
  }

  const isParticipant = exchange.participants.some(
    (participant) => participant._id.toString() === userId.toString(),
  )

  if (!isParticipant) {
    throw createHttpError(403, 'You cannot access this exchange conversation')
  }

  if (!exchange.requestId || exchange.requestId.status !== 'accepted') {
    throw createHttpError(409, 'Conversation requires an accepted exchange request')
  }

  if (exchange.status === 'cancelled') {
    throw createHttpError(409, 'Cancelled exchanges do not have an active conversation')
  }

  return exchange
}

function getReceiverId(exchange, senderId) {
  const senderString = senderId.toString()
  const receiver = exchange.participants.find(
    (participant) => participant._id.toString() !== senderString,
  )

  if (!receiver) {
    throw createHttpError(409, 'Exchange does not have a valid receiver')
  }

  return receiver._id
}

export async function getConversations(request, response, next) {
  try {
    const exchanges = await Exchange.find({
      participants: request.userId,
      status: { $in: ['active', 'completed'] },
    })
      .populate('participants', 'name profileImage location college about languages availability createdAt updatedAt')
      .populate({
        path: 'requestId',
        select: 'status senderId receiverId offeredSkills requestedSkills message createdAt updatedAt',
        populate: [
          { path: 'offeredSkills', select: 'name category' },
          { path: 'requestedSkills', select: 'name category' },
        ],
      })
      .sort({ updatedAt: -1 })

    const eligible = exchanges.filter(
      (exchange) => exchange.requestId?.status === 'accepted',
    )
    const exchangeIds = eligible.map((exchange) => exchange._id)
    const latestMessages = await Message.find({ exchangeId: { $in: exchangeIds } })
      .populate(messagePopulation())
      .sort({ createdAt: -1 })

    const latestByExchange = new Map()
    for (const message of latestMessages) {
      const exchangeId = message.exchangeId.toString()
      if (!latestByExchange.has(exchangeId)) {
        latestByExchange.set(exchangeId, message)
      }
    }

    const conversations = eligible.map((exchange) => {
      const latest = latestByExchange.get(exchange._id.toString())
      return {
        exchangeId: exchange._id.toString(),
        status: exchange.status,
        participants: exchange.participants.map(safeProfile),
        request: {
          id: exchange.requestId._id.toString(),
          status: exchange.requestId.status,
          offeredSkills: (exchange.requestId.offeredSkills || []).map((skill) => ({
            id: skill._id.toString(),
            name: skill.name,
            category: skill.category,
          })),
          requestedSkills: (exchange.requestId.requestedSkills || []).map((skill) => ({
            id: skill._id.toString(),
            name: skill.name,
            category: skill.category,
          })),
          message: exchange.requestId.message,
          createdAt: exchange.requestId.createdAt,
          updatedAt: exchange.requestId.updatedAt,
        },
        latestMessage: latest ? formatMessage(latest) : null,
      }
    })

    response.status(200).json({
      success: true,
      conversations,
    })
  } catch (error) {
    next(error)
  }
}

export async function getMessages(request, response, next) {
  try {
    await findAuthorizedExchange(request.params.id, request.userId)

    const messages = await Message.find({ exchangeId: request.params.id })
      .populate(messagePopulation())
      .sort({ createdAt: 1, _id: 1 })

    response.status(200).json({
      success: true,
      messages: messages.map(formatMessage),
    })
  } catch (error) {
    next(error)
  }
}

export async function sendMessage(request, response, next) {
  try {
    const exchange = await findAuthorizedExchange(
      request.params.id,
      request.userId,
    )
    const receiverId = getReceiverId(exchange, request.userId)

    const message = await Message.create({
      exchangeId: exchange._id,
      senderId: request.userId,
      receiverId,
      content: request.body.content,
    })
    await message.populate(messagePopulation())
    const notification = await createNotification({
      userId: receiverId,
      title: 'New message',
      message: 'You received a new message in an exchange.',
      type: 'message_received',
    })
    const formattedMessage = formatMessage(message)
    const io = request.app.get('io')
    emitNotification(io, notification)
    io
      ?.to([`user:${request.userId}`, `user:${receiverId}`])
      .emit('message:new', formattedMessage)

    response.status(201).json({
      success: true,
      message: 'Message sent',
      data: formattedMessage,
    })
  } catch (error) {
    next(error)
  }
}
