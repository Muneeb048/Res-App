const mongoose = require("mongoose");

const variantSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Variant name is required"],
      trim: true,
      maxlength: [100, "Variant name cannot exceed 100 characters"],
    },
    price: {
      type: Number,
      required: [true, "Variant price is required"],
      min: [0, "Variant price cannot be negative"],
    },
  },
  { _id: false }
);

const menuItemSchema = new mongoose.Schema(
  {
    restaurant_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Restaurant",
      required: [true, "Restaurant ID is required"],
    },
    name: {
      type: String,
      required: [true, "Please provide a menu item name"],
      trim: true,
      minlength: [2, "Menu item name must be at least 2 characters"],
      maxlength: [100, "Menu item name cannot exceed 100 characters"],
    },
    description: {
      type: String,
      default: null,
      maxlength: [1000, "Description cannot exceed 1000 characters"],
      set: (v) => (v === "" ? null : v),
    },
    image_url: {
      type: String,
      default: null,
    },
    discount_type: {
      type: String,
      enum: {
        values: ["none", "percentage", "fixed"],
        message: "Discount type must be 'none', 'percentage', or 'fixed'",
      },
      default: "none",
    },
    category_name: {
      type: String,
      required: [true, "Please provide a category name"],
      trim: true,
      maxlength: [100, "Category name cannot exceed 100 characters"],
    },
    discount_value: {
      type: Number,
      default: 0,
      min: [0, "Discount value cannot be negative"],
    },
    price: {
      type: Number,
      required: [true, "Please provide a price"],
      min: [0, "Price cannot be negative"],
    },
    variant: {
      type: [variantSchema],
      default: [],
    },
    availability: {
      type: String,
      enum: {
        values: ["available", "unavailable"],
        message: "Availability must be 'available' or 'unavailable'",
      },
      default: "available",
    },
  },
  {
    timestamps: {
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  }
);

menuItemSchema.index({ restaurant_id: 1, category_name: 1 });
menuItemSchema.index({ restaurant_id: 1, name: 1 }, { unique: true });

module.exports = mongoose.model("MenuItem", menuItemSchema);
