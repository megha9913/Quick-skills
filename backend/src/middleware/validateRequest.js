import { validationResult } from 'express-validator'

export function rejectUnknownFields(allowedFields) {
  const allowed = new Set(allowedFields)

  return (request, response, next) => {
    const unknownFields = Object.keys(request.body || {}).filter(
      (field) => !allowed.has(field),
    )

    if (unknownFields.length > 0) {
      response.status(400).json({
        success: false,
        message: 'Unsupported fields',
        errors: unknownFields.map((field) => ({
          field,
          message: 'This field cannot be updated',
        })),
      })
      return
    }

    next()
  }
}

export function rejectUnknownQueryFields(allowedFields) {
  const allowed = new Set(allowedFields)

  return (request, response, next) => {
    const unknownFields = Object.keys(request.query || {}).filter(
      (field) => !allowed.has(field),
    )

    if (unknownFields.length > 0) {
      response.status(400).json({
        success: false,
        message: 'Unsupported query parameters',
        errors: unknownFields.map((field) => ({
          field,
          message: 'This query parameter is not supported',
        })),
      })
      return
    }

    next()
  }
}

export function validateRequest(request, response, next) {
  const errors = validationResult(request)

  if (errors.isEmpty()) {
    next()
    return
  }

  response.status(400).json({
    success: false,
    message: 'Validation failed',
    errors: errors.array().map(({ path, msg }) => ({ field: path, message: msg })),
  })
}
