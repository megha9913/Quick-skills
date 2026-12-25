import { Router } from 'express'
import { body } from 'express-validator'
import {
  getCurrentUser,
  login,
  logout,
  register,
  changePassword,
  forgotPassword,
  resetPassword,
} from '../controllers/authController.js'
import { authenticate } from '../middleware/authenticate.js'
import { validateRequest } from '../middleware/validateRequest.js'
import { authRateLimit } from '../middleware/rateLimit.js'

const router = Router()

const registerValidation = [
  body('name')
    .exists()
    .withMessage('Name is required')
    .bail()
    .isString()
    .withMessage('Name must be a string')
    .bail()
    .trim()
    .escape()
    .isLength({ min: 2, max: 100 })
    .withMessage('Name must be between 2 and 100 characters'),
  body('email')
    .exists()
    .withMessage('Email is required')
    .bail()
    .isString()
    .withMessage('Email must be a string')
    .bail()
    .trim()
    .normalizeEmail()
    .isEmail()
    .withMessage('A valid email is required'),
  body('password')
    .exists()
    .withMessage('Password is required')
    .bail()
    .isString()
    .withMessage('Password must be a string')
    .bail()
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters')
    .matches(/[a-z]/)
    .withMessage('Password must contain a lowercase letter')
    .matches(/[A-Z]/)
    .withMessage('Password must contain an uppercase letter')
    .matches(/\d/)
    .withMessage('Password must contain a number'),
]

const loginValidation = [
  body('email')
    .exists()
    .withMessage('Email is required')
    .bail()
    .isString()
    .withMessage('Email must be a string')
    .bail()
    .trim()
    .normalizeEmail()
    .isEmail()
    .withMessage('A valid email is required'),
  body('password')
    .exists()
    .withMessage('Password is required')
    .bail()
    .isString()
    .withMessage('Password must be a string')
    .bail()
    .notEmpty()
    .withMessage('Password is required'),
]

const passwordValidation = [
  body('newPassword')
    .isString()
    .isLength({ min: 8 })
    .withMessage('New password must be at least 8 characters')
    .matches(/[a-z]/)
    .withMessage('New password must contain a lowercase letter')
    .matches(/[A-Z]/)
    .withMessage('New password must contain an uppercase letter')
    .matches(/\d/)
    .withMessage('New password must contain a number'),
  body('confirmPassword')
    .isString()
    .custom((value, { req }) => value === req.body.newPassword)
    .withMessage('New password and confirmation do not match'),
]

router.post('/register', authRateLimit({ limit: 10 }), registerValidation, validateRequest, register)
router.post('/login', authRateLimit({ limit: 20 }), loginValidation, validateRequest, login)
router.post(
  '/forgot-password',
  authRateLimit({ limit: 5 }),
  [
    body('email')
      .exists()
      .withMessage('Email is required')
      .bail()
      .isString()
      .withMessage('Email must be a string')
      .bail()
      .trim()
      .normalizeEmail()
      .isEmail()
      .withMessage('A valid email is required'),
  ],
  validateRequest,
  forgotPassword,
)
router.post(
  '/reset-password',
  authRateLimit({ limit: 10 }),
  [
    body('token').isString().notEmpty().withMessage('Reset token is required'),
    ...passwordValidation,
  ],
  validateRequest,
  resetPassword,
)
router.get('/me', authenticate, getCurrentUser)
router.post('/logout', authenticate, logout)
router.patch(
  '/password',
  authenticate,
  [
    body('currentPassword').isString().notEmpty().withMessage('Current password is required'),
    body('newPassword')
      .isString()
      .isLength({ min: 8 })
      .withMessage('New password must be at least 8 characters')
      .matches(/[a-z]/)
      .withMessage('New password must contain a lowercase letter')
      .matches(/[A-Z]/)
      .withMessage('New password must contain an uppercase letter')
      .matches(/\d/)
      .withMessage('New password must contain a number'),
    body('confirmPassword')
      .optional()
      .isString()
      .bail()
      .custom((value, { req }) => value === req.body.newPassword)
      .withMessage('New password and confirmation do not match'),
  ],
  validateRequest,
  changePassword,
)

export default router
