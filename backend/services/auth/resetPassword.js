const Admin = require("../../models/Admin");
const { HttpError } = require("../../utils/httpError");
const { hashPin } = require("../../utils/pinCrypto");
const { hashPassword, comparePassword } = require("../../utils/password");
const { generateToken } = require("./authToken");

const resetPassword = async (body) => {
  const { email, pin, password } = body;

  if (!email || !pin || !password) {
    throw new HttpError(400, {
      success: false,
      message: "Please provide email, PIN, and new password",
    });
  }

  const hashedPin = hashPin(pin);

  const admin = await Admin.findOne({
    email,
    reset_pin: hashedPin,
    reset_pin_expires_at: { $gt: Date.now() },
  }).select("+password");

  if (!admin) {
    throw new HttpError(400, {
      success: false,
      message: "Invalid or expired PIN",
    });
  }

  if (await comparePassword(password, admin.password)) {
    throw new HttpError(400, {
      success: false,
      message: "New password must be different from your current password",
    });
  }

  admin.password = await hashPassword(password);
  admin.reset_pin = null;
  admin.reset_pin_expires_at = null;
  await admin.save();

  const token = generateToken(admin);

  return {
    statusCode: 200,
    body: { success: true, message: "Password reset successful", token },
  };
};

module.exports = { resetPassword };
