const errorHandler = (err, req, res, next) => {
  // Controllers often call `res.status(403)` and then throw. Honour that
  // explicit status instead of collapsing every thrown error into a 500.
  const explicitStatus = res.statusCode && res.statusCode >= 400 ? res.statusCode : undefined;

  let statusCode = err.statusCode || explicitStatus || 500;
  let message = err.message || 'Internal Server Error';
  let errors = undefined;

  // Mongoose CastError (bad ObjectId)
  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${err.path}: ${err.value}`;
  }

  // Mongoose duplicate key error (code 11000)
  if (err.code === 11000) {
    statusCode = 400;
    const field = Object.keys(err.keyValue || {}).join(', ');
    message = `Duplicate value for field(s): ${field}. Please use a different value.`;
  }

  // Mongoose ValidationError
  if (err.name === 'ValidationError') {
    statusCode = 400;
    errors = Object.values(err.errors).map((e) => e.message);
    message = 'Validation failed';
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid token. Please log in again.';
  }
  if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Token has expired. Please log in again.';
  }

  // Log error in development
  if (process.env.NODE_ENV !== 'production') {
    console.error(`[ErrorHandler] ${err.stack || err}`);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(errors && { errors }),
  });
};

module.exports = errorHandler;
