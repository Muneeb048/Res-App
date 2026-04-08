const Admin = require("../../models/Admin");
const { HttpError } = require("../../utils/httpError");
const { hashPin } = require("../../utils/pinCrypto");
const { generateToken } = require("./authToken");

const verifyEmail = async (body) => {
  const { email, pin } = body;

  if (!email || !pin) {
    throw new HttpError(400, {
      success: false,
      message: "Please provide email and PIN",
    });
  }

  const hashedPin = hashPin(pin);

  const admin = await Admin.findOne({
    email,
    verification_pin: hashedPin,
    verification_pin_expires_at: { $gt: Date.now() },
  });

  if (!admin) {
    throw new HttpError(400, {
      success: false,
      message: "Invalid or expired verification PIN",
    });
  }

  admin.is_verified = true;
  admin.verification_pin = null;
  admin.verification_pin_expires_at = null;

  const token = generateToken(admin);
  await admin.save({ validateBeforeSave: false });

  return {
    statusCode: 200,
    body: {
      success: true,
      message: "Email verified successfully",
      token,
      admin: {
        id: admin._id,
        first_name: admin.first_name,
        last_name: admin.last_name,
        email: admin.email,
        role: admin.role,
        is_verified: admin.is_verified,
      },
    },
  };
};

module.exports = { verifyEmail };
