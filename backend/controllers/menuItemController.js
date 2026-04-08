const { HttpError } = require("../utils/httpError");
const { sendMongooseError } = require("../utils/mongooseErrors");
const menuItemService = require("../services/menuItemService");
const { getMenuBySlugPublic } = require("../services/menuPublicService");

const createMenuItem = async (req, res) => {
  try {
    const menuItem = await menuItemService.createMenuItem(
      req.user._id,
      req.params.restaurantId,
      req.body
    );
    return res.status(201).json({ success: true, menuItem });
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.statusCode).json(error.payload);
    }
    if (sendMongooseError(res, error)) return;
    console.error("Create menu item error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while creating menu item",
    });
  }
};

const getMenuItems = async (req, res) => {
  try {
    const menuItems = await menuItemService.listMenuItems(
      req.user._id,
      req.params.restaurantId,
      req.query
    );
    return res.status(200).json({
      success: true,
      count: menuItems.length,
      menuItems,
    });
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.statusCode).json(error.payload);
    }
    console.error("Get menu items error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

const getMenuItem = async (req, res) => {
  try {
    const menuItem = await menuItemService.getMenuItemOne(
      req.user._id,
      req.params.restaurantId,
      req.params.id
    );
    return res.status(200).json({ success: true, menuItem });
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.statusCode).json(error.payload);
    }
    console.error("Get menu item error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

const updateMenuItem = async (req, res) => {
  try {
    const menuItem = await menuItemService.updateMenuItem(
      req.user._id,
      req.params.restaurantId,
      req.params.id,
      req.body
    );
    return res.status(200).json({ success: true, menuItem });
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.statusCode).json(error.payload);
    }
    if (sendMongooseError(res, error)) return;
    console.error("Update menu item error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while updating menu item",
    });
  }
};

const deleteMenuItem = async (req, res) => {
  try {
    await menuItemService.deleteMenuItem(
      req.user._id,
      req.params.restaurantId,
      req.params.id
    );
    return res.status(200).json({
      success: true,
      message: "Menu item deleted successfully",
    });
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.statusCode).json(error.payload);
    }
    console.error("Delete menu item error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while deleting menu item",
    });
  }
};

const getMenuBySlug = async (req, res) => {
  try {
    const payload = await getMenuBySlugPublic(req.params.slug);
    return res.status(200).json(payload);
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.statusCode).json(error.payload);
    }
    console.error("Get menu by slug error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

module.exports = {
  createMenuItem,
  getMenuItems,
  getMenuItem,
  updateMenuItem,
  deleteMenuItem,
  getMenuBySlug,
};
