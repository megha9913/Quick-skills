import { Router } from 'express'
import { param } from 'express-validator'
import {
  addFavorite,
  getFavorites,
  removeFavorite,
} from '../controllers/favoriteController.js'
import { authenticate } from '../middleware/authenticate.js'
import { validateRequest } from '../middleware/validateRequest.js'

const router = Router()

const userIdValidation = [
  param('userId').isMongoId().withMessage('Invalid student ID'),
]

router.get('/', authenticate, getFavorites)
router.post(
  '/:userId',
  authenticate,
  userIdValidation,
  validateRequest,
  addFavorite,
)
router.delete(
  '/:userId',
  authenticate,
  userIdValidation,
  validateRequest,
  removeFavorite,
)

export default router
