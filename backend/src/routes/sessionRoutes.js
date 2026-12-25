import { Router } from 'express'
import { body, param, query } from 'express-validator'
import {
  cancelSession,
  completeSession,
  createSessionCallToken,
  createSession,
  getSession,
  getSessions,
  updateSession,
} from '../controllers/sessionController.js'
import { authenticate } from '../middleware/authenticate.js'
import {
  rejectUnknownFields,
  rejectUnknownQueryFields,
  validateRequest,
} from '../middleware/validateRequest.js'

const router = Router()

const sessionIdValidation = [
  param('id').isMongoId().withMessage('Invalid session ID'),
]

const periodValidation = [
  query('period')
    .optional()
    .isIn(['upcoming', 'past'])
    .withMessage('Period must be upcoming or past'),
]

const createValidation = [
  body('exchangeId')
    .exists()
    .withMessage('Exchange ID is required')
    .bail()
    .isMongoId()
    .withMessage('Invalid exchange ID'),
  body('title')
    .exists()
    .withMessage('Title is required')
    .bail()
    .isString()
    .withMessage('Title must be a string')
    .bail()
    .trim()
    .isLength({ min: 1, max: 150 })
    .withMessage('Title must be between 1 and 150 characters'),
  body('description')
    .optional()
    .isString()
    .withMessage('Description must be a string')
    .bail()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Description must be at most 1000 characters'),
  body('scheduledAt')
    .exists()
    .withMessage('Scheduled date and time is required')
    .bail()
    .isISO8601()
    .withMessage('Scheduled date and time must be a valid ISO 8601 date'),
  body('duration')
    .exists()
    .withMessage('Duration is required')
    .bail()
    .isInt({ min: 1, max: 480 })
    .withMessage('Duration must be an integer between 1 and 480 minutes')
    .toInt(),
]

const updateValidation = [
  body().custom((value) => {
    if (!value || Object.keys(value).length === 0) {
      throw new Error('At least one session field is required')
    }
    return true
  }),
  body('title')
    .optional()
    .isString()
    .withMessage('Title must be a string')
    .bail()
    .trim()
    .isLength({ min: 1, max: 150 })
    .withMessage('Title must be between 1 and 150 characters'),
  body('description')
    .optional()
    .isString()
    .withMessage('Description must be a string')
    .bail()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Description must be at most 1000 characters'),
  body('scheduledAt')
    .optional()
    .isISO8601()
    .withMessage('Scheduled date and time must be a valid ISO 8601 date'),
  body('duration')
    .optional()
    .isInt({ min: 1, max: 480 })
    .withMessage('Duration must be an integer between 1 and 480 minutes')
    .toInt(),
]

router.post(
  '/',
  authenticate,
  rejectUnknownFields([
    'exchangeId',
    'title',
    'description',
    'scheduledAt',
    'duration',
  ]),
  createValidation,
  validateRequest,
  createSession,
)
router.get(
  '/',
  authenticate,
  rejectUnknownQueryFields(['period']),
  periodValidation,
  validateRequest,
  getSessions,
)
router.get(
  '/:id',
  authenticate,
  sessionIdValidation,
  validateRequest,
  getSession,
)
router.patch(
  '/:id',
  authenticate,
  sessionIdValidation,
  rejectUnknownFields(['title', 'description', 'scheduledAt', 'duration']),
  updateValidation,
  validateRequest,
  updateSession,
)
router.delete(
  '/:id',
  authenticate,
  sessionIdValidation,
  validateRequest,
  cancelSession,
)
router.patch(
  '/:id/complete',
  authenticate,
  sessionIdValidation,
  validateRequest,
  completeSession,
)
router.post(
  '/:id/call/token',
  authenticate,
  sessionIdValidation,
  validateRequest,
  createSessionCallToken,
)

export default router
