export function errorHandler(error, _request, response, _next) {
  if (error?.name === 'MulterError') {
    response.status(400).json({
      success: false,
      message:
        error.code === 'LIMIT_FILE_SIZE'
          ? 'Profile photo must be 5 MB or smaller'
          : error.message,
    })
    return
  }
  if (error?.message === 'Only JPG, PNG, and WebP images are allowed') {
    response.status(400).json({ success: false, message: error.message })
    return
  }
  if (error?.code === 11000) {
    response.status(409).json({
      success: false,
      message: 'An account with this email already exists',
    })
    return
  }

  if (
    error?.name === 'ValidationError' ||
    error?.name === 'CastError'
  ) {
    response.status(400).json({
      success: false,
      message: 'Invalid request data',
    })
    return
  }

  console.error(error.message)
  response.status(error.statusCode || 500).json({
    success: false,
    message: error.statusCode ? error.message : 'Internal server error',
  })
}
