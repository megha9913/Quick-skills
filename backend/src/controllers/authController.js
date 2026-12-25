import bcrypt from 'bcryptjs'
import { createHash, randomBytes } from 'node:crypto'
import User from '../models/User.js'
import { createAuthToken, safeUser } from '../utils/auth.js'
import { sendPasswordResetEmail } from '../utils/email.js'
import {
  authTokenRoom,
  revokeAuthToken,
} from '../utils/tokenRevocation.js'

export async function register(request, response, next) {
  try {
    const { name, email, password } = request.body
    const existingUser = await User.findOne({ email })

    if (existingUser) {
      response.status(409).json({
        success: false,
        message: 'An account with this email already exists',
      })
      return
    }

    const passwordHash = await bcrypt.hash(password, 12)
    const user = await User.create({ name, email, passwordHash })

    response.status(201).json({
      success: true,
      message: 'Registration successful',
      token: createAuthToken(user._id, user.passwordChangedAt),
      user: safeUser(user),
    })
  } catch {
    next(error)
  }
}

export async function login(request, response, next) {
  try {
    const { email, password } = request.body
    const user = await User.findOne({ email }).select(
      '+passwordHash +passwordChangedAt',
    )

    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      response.status(401).json({
        success: false,
        message: 'Invalid email or password',
      })
      return
    }

    response.status(200).json({
      success: true,
      message: 'Login successful',
      token: createAuthToken(user._id, user.passwordChangedAt),
      user: safeUser(user),
    })
  } catch (error) {
    next(error)
  }
}

export function getCurrentUser(request, response) {
  response.status(200).json({
    success: true,
    user: safeUser(request.user),
  })
}

export async function logout(request, response, next) {
  try {
    await revokeAuthToken(
      request.authTokenHash,
      request.authTokenExpiresAt,
    )

    const io = request.app.get('io')
    if (io) {
      io.in(authTokenRoom(request.authTokenHash)).disconnectSockets(true)
    }

    response.status(200).json({
      success: true,
      message: 'Logout successful',
    })
  } catch (error) {
    next(error)
  }
}

export async function changePassword(request, response, next) {
  try {
    const { currentPassword, newPassword, confirmPassword } = request.body
    if (
      confirmPassword !== undefined &&
      confirmPassword !== newPassword
    ) {
      response.status(400).json({
        success: false,
        message: 'New password and confirmation do not match',
      })
      return
    }
    const user = await User.findById(request.userId).select('+passwordHash')

    if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
      response.status(401).json({
        success: false,
        message: 'Current password is incorrect',
      })
      return
    }

    if (await bcrypt.compare(newPassword, user.passwordHash)) {
      response.status(400).json({
        success: false,
        message: 'New password must be different from the current password',
      })
      return
    }

    user.passwordHash = await bcrypt.hash(newPassword, 12)
    user.passwordChangedAt = new Date()
    await user.save()
    await revokeAuthToken(request.authTokenHash, request.authTokenExpiresAt)

    const io = request.app.get('io')
    if (io) {
      io.in(authTokenRoom(request.authTokenHash)).disconnectSockets(true)
    }

    response.status(200).json({
      success: true,
      message: 'Password changed successfully',
    })
  } catch (error) {
    next(error)
  }
}

export async function forgotPassword(request, response, next) {
  try {
    const user = await User.findOne({ email: request.body.email })
    if (user) {
      const resetToken = randomBytes(32).toString('hex')
      const resetTokenHash = createHash('sha256')
        .update(resetToken)
        .digest('hex')

      user.passwordResetTokenHash = resetTokenHash
      user.passwordResetExpiresAt = new Date(Date.now() + 20 * 60 * 1000)
      await user.save()

      try {
        await sendPasswordResetEmail({
          email: user.email,
          name: user.name,
          resetToken,
        })
      } catch (error) {
        user.passwordResetTokenHash = undefined
        user.passwordResetExpiresAt = undefined
        await user.save()
        console.error('Password reset email delivery failed')
      }
    }

    response.status(200).json({
      success: true,
      message:
        'If an account exists for that email, password reset instructions have been sent.',
    })
  } catch (error) {
    next(error)
  }
}

export async function resetPassword(request, response, next) {
  try {
    const resetTokenHash = createHash('sha256')
      .update(request.body.token)
      .digest('hex')
    const passwordHash = await bcrypt.hash(request.body.newPassword, 12)
    const passwordChangedAt = new Date()

    const user = await User.findOneAndUpdate(
      {
        passwordResetTokenHash: resetTokenHash,
        passwordResetExpiresAt: { $gt: new Date() },
      },
      {
        $set: {
          passwordHash,
          passwordChangedAt,
        },
        $unset: {
          passwordResetTokenHash: 1,
          passwordResetExpiresAt: 1,
        },
      },
      { returnDocument: 'after', runValidators: true },
    )

    if (!user) {
      response.status(400).json({
        success: false,
        message: 'Password reset link is invalid or expired',
      })
      return
    }

    response.status(200).json({
      success: true,
      message: 'Password reset successfully',
    })
  } catch (error) {
    next(error)
  }
}
