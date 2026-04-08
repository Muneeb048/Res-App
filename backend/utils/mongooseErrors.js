const sendMongooseError = (res, error, duplicateMessage) => {
  if (error.name === "ValidationError") {
    const messages = Object.values(error.errors).map((err) => err.message);
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: messages,
    });
  }

  if (error.code === 11000) {
    const field = Object.keys(error.keyPattern || {})[0] || "field";
    const message =
      duplicateMessage ||
      `Duplicate value for ${field}.`;
    return res.status(409).json({
      success: false,
      message,
    });
  }

  return false;
};

module.exports = { sendMongooseError };
