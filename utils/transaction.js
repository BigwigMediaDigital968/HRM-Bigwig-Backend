const mongoose = require("mongoose");

// Run fn(session) in a MongoDB transaction (Atlas supports this).
// Retries automatically on transient write conflicts.
module.exports = async (fn) => {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
};
