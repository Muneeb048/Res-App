const mongoose = require("mongoose");

const adminSchema = new mongoose.Schema(
  {
    first_name: {
      type: String,
      required: [true, "First name is required"],
      trim: true,
    },
    last_name: {
      type: String,
      required: [true, "Last name is required"],
      trim: true,
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: [8, "Password must be at least 8 characters"],
      select: false,
    },
    role: {
      type: String,
      enum: ["super_admin", "restaurant_admin"],
      default: "restaurant_admin",
    },
    max_restaurants: {
      type: Number,
      default: 10,
      min: 1,
    },
    is_verified: {
      type: Boolean,
      default: false,
    },
    verification_pin: {
      type: String,
      default: null,
    },
    verification_pin_expires_at: {
      type: Date,
      default: null,
    },
    is_suspended: {
      type: Boolean,
      default: false,
    },
    reset_pin: {
      type: String,
      default: null,
    },
    reset_pin_expires_at: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: {
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  }
);

module.exports = mongoose.model("Admin", adminSchema);
