const MenuItem = require("../models/MenuItem");
const ImageAsset = require("../models/ImageAsset");
const Restaurant = require("../models/Restaurant");
const { HttpError } = require("../utils/httpError");
const { isValidObjectId } = require("../utils/mongoId");
const { requireOwnedRestaurant } = require("./restaurantAccess");
const {
  assertRestaurantExists,
  validateVariants,
  validateDiscountLogic,
  normalizeMenuOptionals,
} = require("./menuItemValidation");

const requireMenuRestaurant = (restaurantId, adminId) =>
  requireOwnedRestaurant(
    restaurantId,
    adminId,
    "Not authorized to manage this restaurant's menu"
  );

const assertMenuNameAndCategory = (name, category_name) => {
  if (typeof name !== "string") {
    throw new HttpError(400, {
      success: false,
      message: "Please provide a menu item name",
    });
  }
  const trimmedName = name.trim();
  if (!trimmedName || trimmedName.length < 2) {
    throw new HttpError(400, {
      success: false,
      message:
        "Please provide a menu item name (at least 2 characters after trimming)",
    });
  }
  if (typeof category_name !== "string") {
    throw new HttpError(400, {
      success: false,
      message: "Please provide a category name",
    });
  }
  const trimmedCategory = category_name.trim();
  if (!trimmedCategory) {
    throw new HttpError(400, {
      success: false,
      message: "Please provide a category name",
    });
  }
  return { trimmedName, trimmedCategory };
};

const validateMenuPayloadForCreate = async (body, restaurantId) => {
  const discount_type = body.discount_type || "none";
  const discount_value =
    body.discount_value !== undefined ? body.discount_value : 0;
  validateDiscountLogic(discount_type, Number(discount_value));
  validateVariants(body.variant || []);
  await assertRestaurantExists(restaurantId);
};

const validateMenuDocForSave = (doc) => {
  validateDiscountLogic(doc.discount_type, Number(doc.discount_value));
  validateVariants(doc.variant);
};

const loadOwnedMenuItem = async (adminId, restaurantId, itemId) => {
  await requireMenuRestaurant(restaurantId, adminId);
  if (!isValidObjectId(itemId)) {
    throw new HttpError(400, {
      success: false,
      message: "Invalid menu item ID format",
    });
  }
  const menuItem = await MenuItem.findOne({
    _id: itemId,
    restaurant_id: restaurantId,
  });
  if (!menuItem) {
    throw new HttpError(404, {
      success: false,
      message: "Menu item not found",
    });
  }
  return menuItem;
};

const createMenuItem = async (adminId, restaurantId, body) => {
  await requireMenuRestaurant(restaurantId, adminId);
  const { trimmedName, trimmedCategory } = assertMenuNameAndCategory(
    body.name,
    body.category_name
  );
  await validateMenuPayloadForCreate(body, restaurantId);
  const optional = normalizeMenuOptionals(body);

  const menuItem = await MenuItem.create({
    restaurant_id: restaurantId,
    name: trimmedName,
    category_name: trimmedCategory,
    discount_type: body.discount_type || "none",
    discount_value: body.discount_value ?? 0,
    price: body.price,
    variant: body.variant || [],
    availability: body.availability || "available",
    image_url: body.image_url || null,
    ...optional,
  });

  return menuItem;
};

const listMenuItems = async (adminId, restaurantId, query) => {
  await requireMenuRestaurant(restaurantId, adminId);
  const filter = { restaurant_id: restaurantId };
  if (query.category) filter.category_name = query.category;
  if (query.availability) filter.availability = query.availability;
  return MenuItem.find(filter).sort({ category_name: 1, name: 1 });
};

const getMenuItemOne = (adminId, restaurantId, itemId) =>
  loadOwnedMenuItem(adminId, restaurantId, itemId);

const updateMenuItem = async (adminId, restaurantId, itemId, body) => {
  const menuItem = await loadOwnedMenuItem(adminId, restaurantId, itemId);

  if (body.name !== undefined) {
    if (typeof body.name !== "string") {
      throw new HttpError(400, {
        success: false,
        message: "Menu item name must be a string",
      });
    }
    const trimmed = body.name.trim();
    if (!trimmed || trimmed.length < 2) {
      throw new HttpError(400, {
        success: false,
        message: "Menu item name must be at least 2 characters after trimming",
      });
    }
    menuItem.name = trimmed;
  }

  if (body.category_name !== undefined) {
    if (typeof body.category_name !== "string") {
      throw new HttpError(400, {
        success: false,
        message: "Category name must be a string",
      });
    }
    const trimmed = body.category_name.trim();
    if (!trimmed) {
      throw new HttpError(400, {
        success: false,
        message: "Category name cannot be empty",
      });
    }
    menuItem.category_name = trimmed;
  }

  const directFields = [
    "discount_type",
    "discount_value",
    "price",
    "variant",
    "availability",
    "image_url",
  ];
  for (const field of directFields) {
    if (body[field] !== undefined) {
      menuItem[field] = body[field];
    }
  }

  const optional = normalizeMenuOptionals(body);
  for (const [key, value] of Object.entries(optional)) {
    menuItem[key] = value;
  }

  validateMenuDocForSave(menuItem);
  if (menuItem.isModified("restaurant_id")) {
    await assertRestaurantExists(menuItem.restaurant_id);
  }

  await menuItem.save();
  return menuItem;
};

const deleteMenuItem = async (adminId, restaurantId, itemId) => {
  const menuItem = await loadOwnedMenuItem(adminId, restaurantId, itemId);
  await ImageAsset.deleteMany({ menu_id: menuItem._id });
  await menuItem.deleteOne();
};

module.exports = {
  createMenuItem,
  listMenuItems,
  getMenuItemOne,
  updateMenuItem,
  deleteMenuItem,
};
