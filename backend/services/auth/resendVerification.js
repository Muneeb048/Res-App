const Admin = require("../../models/Admin");
const sendEmail = require("../../utils/sendEmail");
const { generatePinEmailTemplate } = require("../../utils/emailTemplates");
const { HttpError } = require("../../utils/httpError");
const { assignVerificationPin } = require("./pins");

const resendVerification = async (body) => {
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

  if (admin.is_verified) {
    throw new HttpError(400, {
      success: false,
      message: "This account is already verified",
    });
  }

  const verificationPin = assignVerificationPin(admin);
  await admin.save({ validateBeforeSave: false });

  const html = generatePinEmailTemplate(
    "Verify Your Email",
    "Here is your new verification PIN:",
    verificationPin
  );

  try {
    await sendEmail({
      email: admin.email,
      subject: "Email Verification PIN - Restaurant App",
      html,
    });
  } catch (emailError) {
    console.error("Email send error:", emailError);
    throw new HttpError(500, {
      success: false,
      message: "Failed to send email",
    });
  }

  return {
    statusCode: 200,
    body: {
      success: true,
      message: "Verification PIN resent to your email",
    },
  };
};

module.exports = { resendVerification };
