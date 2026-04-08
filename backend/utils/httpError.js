class HttpError extends Error {
  constructor(statusCode, payload) {
    super(typeof payload === "object" && payload.message ? payload.message : String(payload));
    this.statusCode = statusCode;
    this.payload = payload;
  }
}

module.exports = { HttpError };
