import jwt from 'jsonwebtoken'
import User from '../models/User.js'
import { getJwtConfig } from '../config/auth.js'
import {
  hashAuthToken,
  isAuthTokenRevoked,
} from '../utils/tokenRevocation.js'

export async function optionalAuthenticate(request, response, next) {
  const authorization = request.get('authorization')

  if (!authorization) {
    next()
    return
  }

  if (!authorization.startsWith('Bearer ')) {
    response.status(401).json({
      success: false,
      message: 'Invalid authentication token',
    })
    return
  }

  const token = authorization.slice(7).trim()

  if (!token) {
    response.status(401).json({
      success: false,
      message: 'Invalid authentication token',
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

    if (await isAuthTokenRevoked(hashAuthToken(token))) {
      response.status(401).json({
        success: false,
        message: 'Invalid or expired token',
      })
      return
    }

    const user = await User.findById(payload.sub)

    if (!user) {
      response.status(401).json({
        success: false,
        message: 'Invalid or expired token',
      })
      return
    }

    request.userId = user._id
    request.user = user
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
