import { Router } from 'express'
import { body, param } from 'express-validator'
import {
  acceptExchangeRequest,
  cancelExchangeRequest,
  createExchangeRequest,
  getExchangeRequest,
  getReceivedRequests,
  getSentRequests,
  rejectExchangeRequest,
} from '../controllers/exchangeRequestController.js'
import { authenticate } from '../middleware/authenticate.js'
import {
  rejectUnknownFields,
  validateRequest,
} from '../middleware/validateRequest.js'

const router = Router()

const requestIdValidation = [
  param('id').isMongoId().withMessage('Invalid exchange request ID'),
]

const createValidation = [
  body('receiverId')
    .exists()
    .withMessage('Receiver ID is required')
    .bail()
    .isMongoId()
    .withMessage('Invalid receiver ID'),
  body('offeredSkills')
    .exists()
    .withMessage('Offered skills are required')
    .bail()
    .isArray({ min: 1, max: 20 })
    .withMessage('Offered skills must contain between 1 and 20 skill IDs'),
  body('offeredSkills.*')
    .isMongoId()
    .withMessage('Each offered skill must have a valid skill ID'),
  body('offeredSkills').custom((skills) => {
    if (new Set(skills).size !== skills.length) {
      throw new Error('Offered skills cannot contain duplicates')
    }
    return true
  }),
  body('requestedSkills')
    .exists()
    .withMessage('Requested skills are required')
    .bail()
    .isArray({ min: 1, max: 20 })
    .withMessage('Requested skills must contain between 1 and 20 skill IDs'),
  body('requestedSkills.*')
    .isMongoId()
    .withMessage('Each requested skill must have a valid skill ID'),
  body('requestedSkills').custom((skills) => {
    if (new Set(skills).size !== skills.length) {
      throw new Error('Requested skills cannot contain duplicates')
    }
    return true
  }),
  body('message')
    .exists()
    .withMessage('Message is required')
    .bail()
    .isString()
    .withMessage('Message must be a string')
    .bail()
    .trim()
    .isLength({ min: 1, max: 1000 })
    .withMessage('Message must be between 1 and 1000 characters'),
]

router.post(
  '/',
  authenticate,
  rejectUnknownFields([
    'receiverId',
    'offeredSkills',
    'requestedSkills',
    'message',
  ]),
  createValidation,
  validateRequest,
  createExchangeRequest,
)
router.get('/sent', authenticate, getSentRequests)
router.get('/received', authenticate, getReceivedRequests)
router.get('/:id', authenticate, requestIdValidation, validateRequest, getExchangeRequest)
router.patch(
  '/:id/accept',
  authenticate,
  requestIdValidation,
  validateRequest,
  acceptExchangeRequest,
)
router.patch(
  '/:id/reject',
  authenticate,
  requestIdValidation,
  validateRequest,
  rejectExchangeRequest,
)
router.patch(
  '/:id/cancel',
  authenticate,
  requestIdValidation,
  validateRequest,
  cancelExchangeRequest,
)

export default router
