import { Router } from 'express'
import { query } from 'express-validator'
import { SKILL_CATEGORIES } from '../constants/skillCategories.js'
import { browseUsers, getMatches } from '../controllers/discoveryController.js'
import { authenticate } from '../middleware/authenticate.js'
import { optionalAuthenticate } from '../middleware/optionalAuthenticate.js'
import {
  rejectUnknownQueryFields,
  validateRequest,
} from '../middleware/validateRequest.js'

const router = Router()

const paginationValidation = [
  query('page')
    .default(1)
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer')
    .bail()
    .toInt(),
  query('pageSize')
    .default(20)
    .isInt({ min: 1, max: 50 })
    .withMessage('Page size must be between 1 and 50')
    .bail()
    .toInt(),
]

const browseValidation = [
  query('search')
    .optional()
    .isString()
    .withMessage('Search must be a string')
    .bail()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Search must be between 1 and 100 characters'),
  query('location')
    .optional()
    .isString()
    .withMessage('Location must be a string')
    .bail()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Location must be between 1 and 100 characters'),
  query('college')
    .optional()
    .isString()
    .withMessage('College must be a string')
    .bail()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('College must be between 1 and 100 characters'),
  query('availability')
    .optional()
    .isString()
    .withMessage('Availability must be a string')
    .bail()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Availability must be between 1 and 100 characters'),
  query('teachSkill')
    .optional()
    .isString()
    .withMessage('Teach skill must be a string')
    .bail()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Teach skill must be between 1 and 100 characters'),
  query('learnSkill')
    .optional()
    .isString()
    .withMessage('Learn skill must be a string')
    .bail()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Learn skill must be between 1 and 100 characters'),
  query('category')
    .optional()
    .isIn(SKILL_CATEGORIES)
    .withMessage('Invalid skill category'),
  query('sortBy')
    .default('name')
    .isIn(['name', 'createdAt'])
    .withMessage('Sort by must be name or createdAt'),
  query('sortOrder')
    .default('asc')
    .isIn(['asc', 'desc'])
    .withMessage('Sort order must be asc or desc'),
]

router.get(
  '/',
  rejectUnknownQueryFields([
    'page',
    'pageSize',
    'sortBy',
    'sortOrder',
    'search',
    'location',
    'college',
    'availability',
    'teachSkill',
    'learnSkill',
    'category',
  ]),
  paginationValidation,
  browseValidation,
  validateRequest,
  optionalAuthenticate,
  browseUsers,
)

router.get(
  '/matches',
  authenticate,
  rejectUnknownQueryFields(['page', 'pageSize']),
  paginationValidation,
  validateRequest,
  getMatches,
)

export default router
