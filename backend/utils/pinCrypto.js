const crypto = require("crypto");

const hashPin = (plainPin) =>
  crypto.createHash("sha256").update(String(plainPin)).digest("hex");

module.exports = { hashPin };
