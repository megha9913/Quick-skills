import { Router } from 'express'
import { body, param, query } from 'express-validator'
import {
  completeExchange,
  getExchange,
  getExchanges,
} from '../controllers/exchangeController.js'
import {
  createReview,
  getExchangeReviews,
} from '../controllers/reviewController.js'
import { authenticate } from '../middleware/authenticate.js'
import {
  rejectUnknownFields,
  rejectUnknownQueryFields,
  validateRequest,
} from '../middleware/validateRequest.js'

const router = Router()

const exchangeIdValidation = [
  param('id').isMongoId().withMessage('Invalid exchange ID'),
]

const exchangeReviewIdValidation = [
  param('exchangeId').isMongoId().withMessage('Invalid exchange ID'),
]

const reviewValidation = [
  body('rating')
    .exists()
    .withMessage('Rating is required')
    .bail()
    .isInt({ min: 1, max: 5 })
    .withMessage('Rating must be an integer between 1 and 5')
    .toInt(),
  body('comment')
    .exists()
    .withMessage('Review text is required')
    .bail()
    .isString()
    .withMessage('Review text must be a string')
    .bail()
    .trim()
    .isLength({ min: 1, max: 1000 })
    .withMessage('Review text must be between 1 and 1000 characters'),
]

const statusValidation = [
  query('status')
    .optional()
    .isIn(['active', 'completed', 'cancelled'])
    .withMessage('Status must be active, completed, or cancelled'),
]

router.get(
  '/',
  authenticate,
  rejectUnknownQueryFields(['status']),
  statusValidation,
  validateRequest,
  getExchanges,
)
router.get(
  '/:id',
  authenticate,
  exchangeIdValidation,
  validateRequest,
  getExchange,
)
router.get(
  '/:exchangeId/reviews',
  authenticate,
  exchangeReviewIdValidation,
  validateRequest,
  getExchangeReviews,
)
router.post(
  '/:exchangeId/reviews',
  authenticate,
  exchangeReviewIdValidation,
  rejectUnknownFields(['rating', 'comment']),
  reviewValidation,
  validateRequest,
  createReview,
)
router.patch(
  '/:id/complete',
  authenticate,
  exchangeIdValidation,
  validateRequest,
  completeExchange,
)

export default router
