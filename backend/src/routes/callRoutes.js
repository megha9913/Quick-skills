import { Router } from 'express'
import { body, param } from 'express-validator'
import {
  acceptCall,
  createCall,
  createCallToken,
  endCall,
  failCall,
  getCallHistory,
  missCall,
  rejectCall,
} from '../controllers/callController.js'
import { authenticate } from '../middleware/authenticate.js'
import { livekitWebhook } from '../controllers/livekitWebhookController.js'
import {
  rejectUnknownFields,
  validateRequest,
} from '../middleware/validateRequest.js'

const router = Router()

router.post('/livekit-webhook', livekitWebhook)

const callIdValidation = [
  param('id').isMongoId().withMessage('Invalid call ID'),
]
const exchangeIdValidation = [
  param('exchangeId').isMongoId().withMessage('Invalid exchange ID'),
]

const createValidation = [
  body('exchangeId')
    .exists()
    .withMessage('Exchange ID is required')
    .bail()
    .isMongoId()
    .withMessage('Invalid exchange ID'),
  body('type')
    .exists()
    .withMessage('Call type is required')
    .bail()
    .isIn(['voice', 'video'])
    .withMessage('Call type must be voice or video'),
]

router.post(
  '/',
  authenticate,
  rejectUnknownFields(['exchangeId', 'type']),
  createValidation,
  validateRequest,
  createCall,
)
router.get(
  '/exchange/:exchangeId',
  authenticate,
  exchangeIdValidation,
  validateRequest,
  getCallHistory,
)
router.post(
  '/:id/accept',
  authenticate,
  callIdValidation,
  validateRequest,
  acceptCall,
)
router.post(
  '/:id/reject',
  authenticate,
  callIdValidation,
  validateRequest,
  rejectCall,
)
router.post(
  '/:id/end',
  authenticate,
  callIdValidation,
  validateRequest,
  endCall,
)
router.post(
  '/:id/missed',
  authenticate,
  callIdValidation,
  validateRequest,
  missCall,
)
router.post(
  '/:id/fail',
  authenticate,
  callIdValidation,
  validateRequest,
  failCall,
)
router.post(
  '/:id/token',
  authenticate,
  callIdValidation,
  validateRequest,
  createCallToken,
)

export default router
