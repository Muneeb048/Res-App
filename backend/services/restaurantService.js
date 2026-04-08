const Restaurant = require("../models/Restaurant");
const MenuItem = require("../models/MenuItem");
const { HttpError } = require("../utils/httpError");
const {
  normalizeRestaurantOptionals,
  parseCategories,
} = require("../utils/restaurantPayload");
const {
  assertRestaurantName,
  validateRestaurantFields,
} = require("./restaurantValidation");
const {
  generateSlugString,
  randomSuffix,
  ensureUniqueRestaurantSlug,
} = require("./restaurantSlug");
const { requireOwnedRestaurant } = require("./restaurantAccess");

const capPreviousSlugs = (arr) => (arr.length > 5 ? arr.slice(-5) : arr);

const applySlugForNewName = async (restaurant, newName, updatedAddress = null) => {
  const oldSlug = restaurant.slug;
  if (oldSlug && !restaurant.previous_slugs.includes(oldSlug)) {
    restaurant.previous_slugs.push(oldSlug);
    restaurant.previous_slugs = capPreviousSlugs(restaurant.previous_slugs);
  }

  let base = generateSlugString(newName);
  if (!base) base = `restaurant-${randomSuffix()}`;
  
  // Use the new address if provided, otherwise the existing restaurant address
  const addressToUse = updatedAddress !== null ? updatedAddress : restaurant.address;
  
  restaurant.slug = await ensureUniqueRestaurantSlug(Restaurant, base, restaurant._id, addressToUse);
};

const createRestaurantForAdmin = async (adminUser, body) => {
  const trimmedName = assertRestaurantName(body.name);

  const currentCount = await Restaurant.countDocuments({
    admin_id: adminUser._id,
    is_active: true,
  });

  if (currentCount >= adminUser.max_restaurants) {
    throw new HttpError(403, {
      success: false,
      message: `You have reached your restaurant limit (${adminUser.max_restaurants}). Please contact support to increase your limit.`,
    });
  }

  const optionalFields = validateRestaurantFields(
    normalizeRestaurantOptionals(body)
  );
  const parsedCategories = parseCategories(body.categories);

  let base = generateSlugString(trimmedName);
  if (!base) base = `restaurant-${randomSuffix()}`;
  const slug = await ensureUniqueRestaurantSlug(Restaurant, base, null, body.address);

  const restaurant = await Restaurant.create({
    admin_id: adminUser._id,
    name: trimmedName,
    slug,
    categories: parsedCategories !== undefined ? parsedCategories : [],
    ...optionalFields,
  });

  return restaurant;
};

const listMyRestaurants = (adminId) =>
  Restaurant.find({ admin_id: adminId, is_active: true });

const getRestaurantForOwner = (id, adminId) =>
  requireOwnedRestaurant(
    id,
    adminId,
    "Not authorized to access this restaurant"
  );

const updateRestaurantForOwner = async (id, adminId, body) => {
  const restaurant = await getRestaurantForOwner(id, adminId);

  if (body.name !== undefined) {
    const trimmedName = assertRestaurantName(body.name);
    if (trimmedName !== restaurant.name) {
      restaurant.name = trimmedName;
      await applySlugForNewName(restaurant, trimmedName, body.address);
    }
  }

  if (body.categories !== undefined) {
    restaurant.categories = parseCategories(body.categories) || [];
  }

  const optionalFields = validateRestaurantFields(
    normalizeRestaurantOptionals(body)
  );
  for (const [key, value] of Object.entries(optionalFields)) {
    restaurant[key] = value;
  }

  await restaurant.save();
  return restaurant;
};

const softDeleteRestaurant = async (id, adminId) => {
  const restaurant = await getRestaurantForOwner(id, adminId);
  restaurant.is_active = false;
  await restaurant.save({ validateBeforeSave: false });
};

const getRestaurantBySlugPublic = async (slugParam) => {
  const slug = String(slugParam || "").trim().toLowerCase();
  if (!slug) {
    throw new HttpError(400, {
      success: false,
      message: "Slug is required",
    });
  }

  let restaurant = await Restaurant.findOne({ slug, is_active: true });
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

  return { restaurant, redirected };
};

const listAllRestaurantsForSuperAdmin = async () => {
  const restaurants = await Restaurant.find({})
    .populate(
      "admin_id",
      "first_name last_name email role is_suspended"
    )
    .sort("-created_at");

  const withCounts = await Promise.all(
    restaurants.map(async (r) => {
      const itemCount = await MenuItem.countDocuments({ restaurant_id: r._id });
      return { ...r.toObject(), items: itemCount };
    })
  );

  return withCounts;
};

module.exports = {
  createRestaurantForAdmin,
  listMyRestaurants,
  getRestaurantForOwner,
  updateRestaurantForOwner,
  softDeleteRestaurant,
  getRestaurantBySlugPublic,
  listAllRestaurantsForSuperAdmin,
};
