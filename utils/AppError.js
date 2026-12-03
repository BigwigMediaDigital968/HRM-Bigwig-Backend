// Throw this from services to send a clean error response.
// Example: throw new AppError(404, "Employee not found")
class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

module.exports = AppError;
