const Admin = require("../../models/Admin");
const { HttpError } = require("../../utils/httpError");
const { hashPassword, comparePassword } = require("../../utils/password");

const assertAlphaName = (value, blankMsg, patternMsg, sameMsg, current) => {
  if (typeof value !== "string") {
    throw new HttpError(400, { success: false, message: blankMsg });
  }
  const t = value.trim();
  if (!t) {
    throw new HttpError(400, { success: false, message: blankMsg });
  }
  if (!/^[a-zA-Z]+$/.test(t)) {
    throw new HttpError(400, { success: false, message: patternMsg });
  }
  if (t === current) {
    throw new HttpError(400, { success: false, message: sameMsg });
  }
  return t;
};

const updateProfile = async (adminId, body) => {
  const admin = await Admin.findById(adminId);
  if (!admin) {
    throw new HttpError(404, {
      success: false,
      message: "Admin not found",
    });
  }

  if (body.first_name !== undefined) {
    admin.first_name = assertAlphaName(
      body.first_name,
      "First name cannot be blank",
      "First name can only contain letters",
      "New first name must be different from your current first name",
      admin.first_name
    );
  }

  if (body.last_name !== undefined) {
    admin.last_name = assertAlphaName(
      body.last_name,
      "Last name cannot be blank",
      "Last name can only contain letters",
      "New last name must be different from your current last name",
      admin.last_name
    );
  }

  if (body.email !== undefined) {
    admin.email = body.email ? String(body.email).trim() : admin.email;
  }

  try {
    const updatedAdmin = await admin.save();
    return {
      statusCode: 200,
      body: {
        success: true,
        admin: {
          id: updatedAdmin._id,
          first_name: updatedAdmin.first_name,
          last_name: updatedAdmin.last_name,
          email: updatedAdmin.email,
          role: updatedAdmin.role,
          is_verified: updatedAdmin.is_verified,
        },
      },
    };
  } catch (error) {
    if (error.code === 11000) {
      throw new HttpError(400, {
        success: false,
        message: "Email already exists",
      });
    }
    throw error;
  }
};

const updatePassword = async (adminId, body) => {
  const { currentPassword, newPassword } = body;

  if (!currentPassword || !newPassword) {
    throw new HttpError(400, {
      success: false,
      message: "Please provide current password and new password",
    });
  }

  const admin = await Admin.findById(adminId).select("+password");
  if (!admin) {
    throw new HttpError(404, {
      success: false,
      message: "Admin not found",
    });
  }

  if (!(await comparePassword(currentPassword, admin.password))) {
    throw new HttpError(401, {
      success: false,
      message: "Incorrect current password",
    });
  }

  if (currentPassword === newPassword) {
    throw new HttpError(400, {
      success: false,
      message: "New password must be different from your current password",
    });
  }

  admin.password = await hashPassword(newPassword);
  await admin.save();

  return {
    statusCode: 200,
    body: { success: true, message: "Password updated successfully" },
  };
};

module.exports = { updateProfile, updatePassword };
