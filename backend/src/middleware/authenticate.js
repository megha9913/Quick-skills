import jwt from 'jsonwebtoken'
import User from '../models/User.js'
import { getJwtConfig } from '../config/auth.js'
import {
  hashAuthToken,
  isAuthTokenRevoked,
} from '../utils/tokenRevocation.js'

export async function authenticate(request, response, next) {
  const authorization = request.get('authorization')

  if (!authorization || !authorization.startsWith('Bearer ')) {
    response.status(401).json({
      success: false,
      message: 'Authentication required',
    })
    return
  }

  const token = authorization.slice(7).trim()

  if (!token) {
    response.status(401).json({
      success: false,
      message: 'Authentication required',
    })
    return
  }

  try {
    const { secret } = getJwtConfig()
    const payload = jwt.verify(token, secret)

    if (!payload.sub || typeof payload.exp !== 'number') {
      response.status(401).json({
        success: false,
        message: 'Invalid or expired token',
      })
      return
    }

    const tokenHash = hashAuthToken(token)
    if (await isAuthTokenRevoked(tokenHash)) {
      response.status(401).json({
        success: false,
        message: 'Invalid or expired token',
      })
      return
    }

    const user = await User.findById(payload.sub).select('+passwordChangedAt')

    if (!user) {
      response.status(401).json({
        success: false,
        message: 'Invalid or expired token',
      })
      return
    }

    const passwordChangedAt = user.passwordChangedAt?.getTime()
    if (
      passwordChangedAt &&
      payload.passwordChangedAt !== passwordChangedAt
    ) {
      response.status(401).json({
        success: false,
        message: 'Invalid or expired token',
      })
      return
    }

    request.userId = user._id
    request.user = user
    request.authTokenHash = tokenHash
    request.authTokenExpiresAt = new Date(payload.exp * 1000)
    next()
  } catch (error) {
    if (
      error.name === 'JsonWebTokenError' ||
      error.name === 'TokenExpiredError' ||
      error.name === 'NotBeforeError'
    ) {
      response.status(401).json({
        success: false,
        message: 'Invalid or expired token',
      })
      return
    }

    next(error)
  }
}
