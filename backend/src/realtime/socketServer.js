import { Server } from 'socket.io'
import jwt from 'jsonwebtoken'
import User from '../models/User.js'
import Call from '../models/Call.js'
import { getJwtConfig } from '../config/auth.js'
import { formatCall } from '../controllers/callController.js'
import {
  authTokenRoom,
  hashAuthToken,
  isAuthTokenRevoked,
} from '../utils/tokenRevocation.js'

const userRoom = (userId) => `user:${userId}`

export function createSocketServer(httpServer) {
  const allowedOrigins = [
    ...new Set([
      'https://quickskills.vercel.app',
      ...(process.env.CORS_ORIGIN || '')
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ]),
  ]

  const io = new Server(httpServer, {
    cors: {
      origin: allowedOrigins.length ? allowedOrigins : false,
    },
    allowRequest: (request, callback) => {
      const origin = request.headers.origin
      const allowed = !origin || allowedOrigins.includes(origin)
      callback(allowed ? null : new Error('Origin not allowed'), allowed)
    },
  })

  io.use(async (socket, next) => {
    const token = socket.handshake.auth?.token
    if (typeof token !== 'string' || !token.trim()) {
      next(new Error('Authentication required'))
      return
    }

    try {
      const { secret } = getJwtConfig()
      const payload = jwt.verify(token, secret)
      if (!payload.sub || typeof payload.exp !== 'number') {
        next(new Error('Invalid or expired token'))
        return
      }

      const tokenHash = hashAuthToken(token)
      if (await isAuthTokenRevoked(tokenHash)) {
        next(new Error('Invalid or expired token'))
        return
      }

      const user = await User.findById(payload.sub).select('_id')
      if (!user) {
        next(new Error('Invalid or expired token'))
        return
      }

      socket.data.userId = user._id.toString()
      socket.data.tokenHash = tokenHash
      next()
    } catch (error) {
      if (
        error.name === 'JsonWebTokenError' ||
        error.name === 'TokenExpiredError' ||
        error.name === 'NotBeforeError'
      ) {
        next(new Error('Invalid or expired token'))
        return
      }

      next(error)
    }
  })

  io.on('connection', (socket) => {
    socket.join(userRoom(socket.data.userId))
    socket.join(authTokenRoom(socket.data.tokenHash))

    Call.find({
      receiverId: socket.data.userId,
      status: 'ringing',
      ringExpiresAt: { $gt: new Date() },
    })
      .populate([
        {
          path: 'callerId',
          select: 'name profileImage location college about languages availability createdAt updatedAt',
        },
        {
          path: 'receiverId',
          select: 'name profileImage location college about languages availability createdAt updatedAt',
        },
      ])
      .then((calls) => {
        for (const call of calls) {
          socket.emit('call:incoming', formatCall(call))
        }
      })
      .catch((error) => {
        console.error('Unable to restore pending incoming calls:', error)
      })
  })

  return io
}
