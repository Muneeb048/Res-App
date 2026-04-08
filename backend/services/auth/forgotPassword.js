const Admin = require("../../models/Admin");
const sendEmail = require("../../utils/sendEmail");
const { generatePinEmailTemplate } = require("../../utils/emailTemplates");
const { HttpError } = require("../../utils/httpError");
const { assignResetPin } = require("./pins");

const forgotPassword = async (body) => {
  const { email } = body;

  if (!email) {
    throw new HttpError(400, {
      success: false,
      message: "Please provide an email",
    });
  }

  const admin = await Admin.findOne({ email });
  if (!admin) {
    throw new HttpError(404, {
      success: false,
      message: "No account found with this email",
    });
  }

  if (!admin.is_verified) {
    throw new HttpError(403, {
      success: false,
      message: "Please verify your email first",
    });
  }

  const resetPin = assignResetPin(admin);
  await admin.save({ validateBeforeSave: false });

  const html = generatePinEmailTemplate(
    "Password Reset",
    "Use the following PIN to reset your password:",
    resetPin,
    "If you didn't request this, please ignore this email."
  );

  try {
    await sendEmail({
      email: admin.email,
      subject: "Password Reset PIN - Restaurant App",
      html,
    });
  } catch (emailError) {
    admin.reset_pin = null;
    admin.reset_pin_expires_at = null;
    await admin.save({ validateBeforeSave: false });

    console.error("Email send error:", emailError);
    throw new HttpError(500, {
      success: false,
      message: "Email could not be sent",
    });
  }

  return {
    statusCode: 200,
    body: { success: true, message: "Reset PIN sent to your email" },
  };
};

module.exports = { forgotPassword };
