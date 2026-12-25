import { Router } from 'express'
import { param, query } from 'express-validator'
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../controllers/notificationController.js'
import { authenticate } from '../middleware/authenticate.js'
import {
  rejectUnknownQueryFields,
  validateRequest,
} from '../middleware/validateRequest.js'

const router = Router()

const notificationIdValidation = [
  param('id').isMongoId().withMessage('Invalid notification ID'),
]

const unreadValidation = [
  query('unread')
    .optional()
    .isIn(['true', 'false'])
    .withMessage('Unread must be true or false'),
]

router.get(
  '/',
  authenticate,
  rejectUnknownQueryFields(['unread']),
  unreadValidation,
  validateRequest,
  getNotifications,
)
router.patch('/read-all', authenticate, markAllNotificationsRead)
router.patch(
  '/:id/read',
  authenticate,
  notificationIdValidation,
  validateRequest,
  markNotificationRead,
)

export default router
