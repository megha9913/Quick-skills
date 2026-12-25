import { Router } from 'express'
import { body, param } from 'express-validator'
import {
  getConversations,
  getMessages,
  sendMessage,
} from '../controllers/messageController.js'
import { authenticate } from '../middleware/authenticate.js'
import {
  rejectUnknownFields,
  validateRequest,
} from '../middleware/validateRequest.js'

const router = Router()

const exchangeIdValidation = [
  param('id').isMongoId().withMessage('Invalid exchange ID'),
]

const messageValidation = [
  body('content')
    .exists()
    .withMessage('Message content is required')
    .bail()
    .isString()
    .withMessage('Message content must be a string')
    .bail()
    .trim()
    .isLength({ min: 1, max: 2000 })
    .withMessage('Message content must be between 1 and 2000 characters'),
]

router.get('/conversations', authenticate, getConversations)
router.get(
  '/:id/messages',
  authenticate,
  exchangeIdValidation,
  validateRequest,
  getMessages,
)
router.post(
  '/:id/messages',
  authenticate,
  exchangeIdValidation,
  rejectUnknownFields(['content']),
  messageValidation,
  validateRequest,
  sendMessage,
)

export default router
