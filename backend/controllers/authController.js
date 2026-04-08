const { HttpError } = require("../utils/httpError");
const { signup } = require("../services/auth/signup");
const { verifyEmail } = require("../services/auth/verifyEmail");
const { resendVerification } = require("../services/auth/resendVerification");
const { login } = require("../services/auth/login");
const { forgotPassword } = require("../services/auth/forgotPassword");
const { resetPassword } = require("../services/auth/resetPassword");
const { updateProfile, updatePassword } = require("../services/auth/profile");

const runAuth = (serviceFn, getArgs) => async (req, res) => {
  try {
    const args = getArgs(req);
    const result = await serviceFn(...args);
    return res.status(result.statusCode).json(result.body);
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.statusCode).json(error.payload);
    }
    if (error.name === "ValidationError") {
      const message = Object.values(error.errors)
        .map((e) => e.message)
        .join(", ");
      return res.status(400).json({ success: false, message });
    }
    console.error(error);
    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

const signupHandler = runAuth(signup, (req) => [req.body]);
const verifyEmailHandler = runAuth(verifyEmail, (req) => [req.body]);
const resendVerificationHandler = runAuth(resendVerification, (req) => [
  req.body,
]);
const loginHandler = runAuth(login, (req) => [req.body]);
const forgotPasswordHandler = runAuth(forgotPassword, (req) => [req.body]);
const resetPasswordHandler = runAuth(resetPassword, (req) => [req.body]);
const updateProfileHandler = runAuth(updateProfile, (req) => [
  req.user._id,
  req.body,
]);
const updatePasswordHandler = runAuth(updatePassword, (req) => [
  req.user._id,
  req.body,
]);

module.exports = {
  signup: signupHandler,
  verifyEmail: verifyEmailHandler,
  resendVerification: resendVerificationHandler,
  login: loginHandler,
  forgotPassword: forgotPasswordHandler,
  resetPassword: resetPasswordHandler,
  updateProfile: updateProfileHandler,
  updatePassword: updatePasswordHandler,
};
