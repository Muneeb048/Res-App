const mongoose = require("mongoose");

const restaurantSchema = new mongoose.Schema(
  {
    admin_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin",
      required: [true, "Admin ID is required"],
    },
    name: {
      type: String,
      required: [true, "Please provide a restaurant name"],
      trim: true,
      minlength: [2, "Restaurant name must be at least 2 characters"],
      maxlength: [100, "Restaurant name cannot exceed 100 characters"],
    },
    slug: {
      type: String,
      unique: true,
      lowercase: true,
      maxlength: [150, "Slug cannot exceed 150 characters"],
    },
    previous_slugs: {
      type: [String],
      default: [],
    },
    is_active: {
      type: Boolean,
      default: true,
    },
    logo_url: {
      type: String,
      default: null,
      set: (v) => (v === "" ? null : v),
    },
    banner_image: {
      type: String,
      default: null,
      set: (v) => (v === "" ? null : v),
    },
    address: {
      type: String,
      default: null,
      maxlength: [500, "Address cannot exceed 500 characters"],
      set: (v) => (v === "" ? null : v),
    },
    contact: {
      type: String,
      default: null,
      set: (v) => (v === "" ? null : v),
    },
    categories: [
      {
        type: String,
        trim: true,
        maxlength: 100,
      },
    ],
  },
  {
    timestamps: {
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  }
);

module.exports = mongoose.model("Restaurant", restaurantSchema);
