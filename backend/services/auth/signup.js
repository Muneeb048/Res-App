const Admin = require("../../models/Admin");
const sendEmail = require("../../utils/sendEmail");
const { generatePinEmailTemplate } = require("../../utils/emailTemplates");
const { hashPassword } = require("../../utils/password");
const { HttpError } = require("../../utils/httpError");
const { assignVerificationPin } = require("./pins");

const assertName = (value, label) => {
  const t = (value || "").trim();
  if (!t) {
    throw new HttpError(400, {
      success: false,
      message: `${label} is required`,
    });
  }
  if (!/^[a-zA-Z]+$/.test(t)) {
    throw new HttpError(400, {
      success: false,
      message: `${label} can only contain letters`,
    });
  }
  return t;
};

const signup = async (body) => {
  const first_name = assertName(body.first_name, "First name");
  const last_name = assertName(body.last_name, "Last name");
  const email = (body.email || "").trim();
  const password = (body.password || "").trim();
  const { role } = body;

  if (!email) {
    throw new HttpError(400, {
      success: false,
      message: "Email is required",
    });
  }
  if (!password) {
    throw new HttpError(400, {
      success: false,
      message: "Password is required",
    });
  }

  const existingAdmin = await Admin.findOne({ email });
  if (existingAdmin) {
    if (existingAdmin.is_verified) {
      throw new HttpError(400, {
        success: false,
        message: "An account with this email already exists",
      });
    }
    await Admin.deleteOne({ _id: existingAdmin._id });
  }

  const hashed = await hashPassword(password);
  const admin = await Admin.create({
    first_name,
    last_name,
    email,
    password: hashed,
    role: role || "restaurant_admin",
  });

  const verificationPin = assignVerificationPin(admin);
  await admin.save({ validateBeforeSave: false });

  const html = generatePinEmailTemplate(
    "Verify Your Email",
    "Thank you for signing up. Use the PIN below to verify your email address:",
    verificationPin,
    "If you didn't create an account, please ignore this email."
  );

  try {
    await sendEmail({
      email: admin.email,
      subject: "Verify Your Email - Restaurant App",
      html,
    });
  } catch (emailError) {
    await Admin.findByIdAndDelete(admin._id);
    console.error("Email send error:", emailError);
    throw new HttpError(500, {
      success: false,
      message: "Failed to send verification email. Please try again.",
    });
  }

  return {
    statusCode: 201,
    body: {
      success: true,
      message:
        "Account created. Please check your email for the verification PIN.",
    },
  };
};

module.exports = { signup };
