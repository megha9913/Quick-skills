import { Router } from 'express'
import { body, param } from 'express-validator'
import multer from 'multer'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { SKILL_CATEGORIES } from '../constants/skillCategories.js'
import {
  addMySkill,
  getMyProfile,
  getMySkills,
  getPublicProfile,
  removeMySkill,
  updateMySkill,
  updateMyProfile,
  uploadProfilePhoto,
  removeProfilePhoto,
} from '../controllers/userController.js'
import { getUserReviews } from '../controllers/reviewController.js'
import { authenticate } from '../middleware/authenticate.js'
import {
  rejectUnknownFields,
  validateRequest,
} from '../middleware/validateRequest.js'

const router = Router()

const uploadDirectory = path.resolve(
  process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads'),
)
const profilePhotoDirectory = path.join(uploadDirectory, 'profile-photos')
fs.mkdirSync(profilePhotoDirectory, { recursive: true })

const photoUpload = multer({
  storage: multer.diskStorage({
    destination: profilePhotoDirectory,
    filename: (_request, file, callback) => {
      const extensions = {
        'image/jpeg': '.jpg',
        'image/png': '.png',
        'image/webp': '.webp',
      }
      callback(null, `${crypto.randomUUID()}${extensions[file.mimetype] || ''}`)
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_request, file, callback) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp']
    callback(allowed.includes(file.mimetype) ? null : new Error('Only JPG, PNG, and WebP images are allowed'), allowed.includes(file.mimetype))
  },
})

const profileValidation = [
  body().custom((value) => {
    if (!value || Object.keys(value).length === 0) {
      throw new Error('At least one profile field is required')
    }
    return true
  }),
  body('name')
    .optional()
    .isString()
    .withMessage('Name must be a string')
    .bail()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Name must be between 2 and 100 characters'),
  body('location')
    .optional()
    .isString()
    .withMessage('Location must be a string')
    .bail()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Location must be at most 100 characters'),
  body('college')
    .optional()
    .isString()
    .withMessage('College must be a string')
    .bail()
    .trim()
    .isLength({ max: 100 })
    .withMessage('College must be at most 100 characters'),
  body('about')
    .optional()
    .isString()
    .withMessage('About must be a string')
    .bail()
    .trim()
    .isLength({ max: 2000 })
    .withMessage('About must be at most 2000 characters'),
  body('languages')
    .optional()
    .isArray({ min: 0, max: 20 })
    .withMessage('Languages must be an array of at most 20 items'),
  body('languages.*')
    .optional()
    .isString()
    .withMessage('Each language must be a string')
    .bail()
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('Each language must be between 1 and 50 characters'),
  body('availability')
    .optional()
    .isString()
    .withMessage('Availability must be a string')
    .bail()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Availability must be at most 100 characters'),
  body('profileImage')
    .optional({ values: 'falsy' })
    .isURL({ protocols: ['http', 'https'], require_protocol: true })
    .withMessage('Profile image must be a valid HTTP or HTTPS URL'),
]

const skillValidation = [
  body('skillId').optional().isMongoId().withMessage('Invalid skill ID'),
  body('name')
    .optional()
    .isString()
    .withMessage('Skill name must be a string')
    .bail()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Skill name must be between 2 and 100 characters'),
  body('category')
    .optional()
    .isString()
    .withMessage('Category must be a string')
    .bail()
    .trim()
    .isIn(SKILL_CATEGORIES)
    .withMessage('Invalid skill category'),
  body('type')
    .exists()
    .withMessage('Skill type is required')
    .bail()
    .isIn(['teach', 'learn'])
    .withMessage('Skill type must be teach or learn'),
  body('proficiencyLevel')
    .exists()
    .withMessage('Proficiency level is required')
    .bail()
    .isIn(['beginner', 'intermediate', 'advanced', 'expert'])
    .withMessage('Invalid proficiency level'),
  body().custom((value) => {
    if (value.skillId && value.name) {
      throw new Error('Provide either skillId or name, not both')
    }

    if (!value.skillId && !value.name) {
      throw new Error('skillId or name is required')
    }

    if (value.name && !value.category) {
      throw new Error(
        'Category is required when creating a skill',
      )
    }

    return true
  }),
]

const skillUpdateValidation = [
  body('proficiencyLevel')
    .exists()
    .withMessage('Proficiency level is required')
    .bail()
    .isIn(['beginner', 'intermediate', 'advanced', 'expert'])
    .withMessage('Invalid proficiency level'),
]

router.get('/me', authenticate, getMyProfile)
router.patch(
  '/me',
  authenticate,
  rejectUnknownFields([
    'name',
    'location',
    'college',
    'about',
    'languages',
    'availability',
    'profileImage',
  ]),
  profileValidation,
  validateRequest,
  updateMyProfile,
)
router.get('/me/skills', authenticate, getMySkills)
router.post(
  '/me/photo',
  authenticate,
  photoUpload.single('photo'),
  uploadProfilePhoto,
)
router.delete('/me/photo', authenticate, removeProfilePhoto)
router.post(
  '/me/skills',
  authenticate,
  rejectUnknownFields([
    'skillId',
    'name',
    'category',
    'type',
    'proficiencyLevel',
    'userId',
  ]),
  skillValidation,
  validateRequest,
  addMySkill,
)
router.patch(
  '/me/skills/:id',
  authenticate,
  param('id').isMongoId().withMessage('Invalid user skill ID'),
  rejectUnknownFields(['proficiencyLevel']),
  skillUpdateValidation,
  validateRequest,
  updateMySkill,
)
router.delete(
  '/me/skills/:id',
  authenticate,
  param('id').isMongoId().withMessage('Invalid user skill ID'),
  validateRequest,
  removeMySkill,
)
router.get(
  '/:id',
  param('id').isMongoId().withMessage('Invalid student ID'),
  validateRequest,
  getPublicProfile,
)
router.get(
  '/:userId/reviews',
  param('userId').isMongoId().withMessage('Invalid student ID'),
  validateRequest,
  getUserReviews,
)

export default router
