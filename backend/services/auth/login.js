const Admin = require("../../models/Admin");
const { HttpError } = require("../../utils/httpError");
const { comparePassword } = require("../../utils/password");
const { generateToken } = require("./authToken");

const login = async (body) => {
  const { email, password } = body;

  if (!email || !password) {
    throw new HttpError(400, {
      success: false,
      message: "Please provide email and password",
    });
  }

  const admin = await Admin.findOne({ email }).select("+password");
  if (!admin || !(await comparePassword(password, admin.password))) {
    throw new HttpError(401, {
      success: false,
      message: "Invalid email or password",
    });
  }

  if (!admin.is_verified) {
    throw new HttpError(403, {
      success: false,
      message: "Please verify your email before logging in",
    });
  }

  const token = generateToken(admin);

  return {
    statusCode: 200,
    body: {
      success: true,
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

module.exports = { login };
