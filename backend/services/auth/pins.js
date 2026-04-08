const crypto = require("crypto");
const { hashPin } = require("../../utils/pinCrypto");

const PIN_TTL_MS = 10 * 60 * 1000;

const randomSixDigitPin = () => crypto.randomInt(100000, 999999).toString();

const assignVerificationPin = (admin) => {
  const plain = randomSixDigitPin();
  admin.verification_pin = hashPin(plain);
  admin.verification_pin_expires_at = new Date(Date.now() + PIN_TTL_MS);
  return plain;
};

const assignResetPin = (admin) => {
  const plain = randomSixDigitPin();
  admin.reset_pin = hashPin(plain);
  admin.reset_pin_expires_at = new Date(Date.now() + PIN_TTL_MS);
  return plain;
};

module.exports = { assignVerificationPin, assignResetPin };
