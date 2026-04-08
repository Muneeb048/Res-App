const jwt = require("jsonwebtoken");

const generateToken = (admin) =>
  jwt.sign({ id: admin._id, role: admin.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE,
  });

module.exports = { generateToken };
