import cors from 'cors'
import express from 'express'
import mongoose from 'mongoose'
import path from 'node:path'
import authRoutes from './routes/authRoutes.js'
import discoveryRoutes from './routes/discoveryRoutes.js'
import exchangeRequestRoutes from './routes/exchangeRequestRoutes.js'
import exchangeRoutes from './routes/exchangeRoutes.js'
import favoriteRoutes from './routes/favoriteRoutes.js'
import messageRoutes from './routes/messageRoutes.js'
import notificationRoutes from './routes/notificationRoutes.js'
import sessionRoutes from './routes/sessionRoutes.js'
import userRoutes from './routes/userRoutes.js'
import callRoutes from './routes/callRoutes.js'
import { errorHandler } from './middleware/errorHandler.js'

const app = express()

app.disable('x-powered-by')
app.use((request, response, next) => {
  response.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(self), microphone=(), geolocation=()',
  })
  if (process.env.NODE_ENV === 'production') {
    response.set('Strict-Transport-Security', 'max-age=31536000')
  }
  next()
})

const configuredOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)
const productionOrigins = ['https://quickskills.vercel.app']
const developmentOrigins =
  process.env.NODE_ENV === 'production'
    ? []
    : ['http://127.0.0.1:5173', 'http://localhost:5173']
const allowedOrigins = [
  ...new Set([
    ...configuredOrigins,
    ...productionOrigins,
    ...developmentOrigins,
  ]),
]

app.use(
  cors({
    origin:
      allowedOrigins.length === 0
        ? false
        : (origin, callback) => {
            if (!origin || allowedOrigins.includes(origin)) {
              callback(null, true)
              return
            }

            const error = new Error('Origin not allowed by CORS')
            error.statusCode = 403
            callback(error)
          },
  }),
)
app.use(
  express.json({
    verify: (request, _response, buffer) => {
      request.rawBody = buffer.toString()
    },
  }),
)
const uploadDirectory = path.resolve(
  process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads'),
)
app.use('/uploads', express.static(uploadDirectory))

app.get('/health', (_request, response) => {
  const databaseConnected = mongoose.connection.readyState === 1

  response.status(databaseConnected ? 200 : 503).json({
    status: databaseConnected ? 'ok' : 'unavailable',
    database: {
      name: mongoose.connection.name || null,
      connected: databaseConnected,
    },
  })
})

app.use('/api/auth', authRoutes)
app.use('/auth', authRoutes)
app.use('/api/users', discoveryRoutes)
app.use('/api/users', userRoutes)
app.use('/api/exchanges', messageRoutes)
app.use('/api/exchange-requests', exchangeRequestRoutes)
app.use('/api/exchanges', exchangeRoutes)
app.use('/api/sessions', sessionRoutes)
app.use('/api/favorites', favoriteRoutes)
app.use('/api/notifications', notificationRoutes)
app.use('/api/calls', callRoutes)

app.use((_request, response) => {
  response.status(404).json({
    success: false,
    message: 'Route not found',
  })
})

app.use(errorHandler)

export default app
