const Restaurant = require("../models/Restaurant");
const { HttpError } = require("../utils/httpError");

const assertRestaurantExists = async (restaurantId) => {
  const exists = await Restaurant.exists({ _id: restaurantId });
  if (!exists) {
    throw new HttpError(400, {
      success: false,
      message: `Restaurant with ID ${restaurantId} does not exist.`,
    });
  }
};

const validateVariants = (variants) => {
  if (!variants || !Array.isArray(variants)) return;
  for (const v of variants) {
    if (v.price < 0.01) {
      throw new HttpError(400, {
        success: false,
        message: "Variant price must be at least 0.01",
      });
    }
  }
};

const validateDiscountLogic = (type, value) => {
  if (type === "none" && value > 0) {
    throw new HttpError(400, {
      success: false,
      message:
        "Contradictory state: discount_type is 'none' but discount_value is greater than 0",
    });
  }
  if (type !== "none" && value <= 0) {
    throw new HttpError(400, {
      success: false,
      message: "Discount value must be greater than 0 when a discount type is set",
    });
  }
  if (type === "percentage" && value > 100) {
    throw new HttpError(400, {
      success: false,
      message: "Percentage discount cannot exceed 100%",
    });
  }
};

const normalizeMenuOptionals = (body) => {
  const normalized = {};
  if (body.description !== undefined) {
    normalized.description = body.description === "" ? null : body.description;
  }
  return normalized;
};

module.exports = {
  assertRestaurantExists,
  validateVariants,
  validateDiscountLogic,
  normalizeMenuOptionals,
};
