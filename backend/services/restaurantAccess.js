const Restaurant = require("../models/Restaurant");
const { isValidObjectId } = require("../utils/mongoId");
const { HttpError } = require("../utils/httpError");

const requireOwnedRestaurant = async (restaurantId, adminId, forbiddenMessage) => {
  if (!isValidObjectId(restaurantId)) {
    throw new HttpError(400, {
      success: false,
      message: "Invalid restaurant ID format",
    });
  }

  const restaurant = await Restaurant.findOne({
    _id: restaurantId,
    is_active: true,
  });

  if (!restaurant) {
    throw new HttpError(404, {
      success: false,
      message: "Restaurant not found",
    });
  }

  if (restaurant.admin_id.toString() !== adminId.toString()) {
    throw new HttpError(403, {
      success: false,
      message: forbiddenMessage,
    });
  }

  return restaurant;
};

module.exports = { requireOwnedRestaurant };
