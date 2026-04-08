const Restaurant = require("../models/Restaurant");
const MenuItem = require("../models/MenuItem");
const { HttpError } = require("../utils/httpError");

const getMenuBySlugPublic = async (slugParam) => {
  const slug = String(slugParam || "").trim().toLowerCase();
  if (!slug) {
    throw new HttpError(400, {
      success: false,
      message: "Slug is required",
    });
  }

  let restaurant = await Restaurant.findOne({
    slug,
    is_active: true,
  });
  let redirected = false;

  if (!restaurant) {
    restaurant = await Restaurant.findOne({
      previous_slugs: slug,
      is_active: true,
    });
    if (restaurant) redirected = true;
  }

  if (!restaurant) {
    throw new HttpError(404, {
      success: false,
      message: "Restaurant not found",
    });
  }

  const menuItems = await MenuItem.find({
    restaurant_id: restaurant._id,
    availability: "available",
  })
    .sort({ category_name: 1, name: 1 })
    .lean();

  const menu = {};
  for (const item of menuItems) {
    if (!menu[item.category_name]) {
      menu[item.category_name] = [];
    }
    menu[item.category_name].push(item);
  }

  const response = {
    success: true,
    restaurant: {
      name: restaurant.name,
      slug: restaurant.slug,
      logo_url: restaurant.logo_url,
      banner_image: restaurant.banner_image,
      address: restaurant.address,
      contact: restaurant.contact,
    },
    menu,
  };

  if (redirected) {
    response.redirected = true;
    response.current_slug = restaurant.slug;
  }

  return response;
};

module.exports = { getMenuBySlugPublic };
