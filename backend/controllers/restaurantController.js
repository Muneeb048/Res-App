const { HttpError } = require("../utils/httpError");
const { sendMongooseError } = require("../utils/mongooseErrors");
const { attachUploadedImageUrls } = require("../utils/restaurantUploads");
const restaurantService = require("../services/restaurantService");

const createRestaurant = async (req, res) => {
  try {
    attachUploadedImageUrls(req);
    const restaurant = await restaurantService.createRestaurantForAdmin(
      req.user,
      req.body
    );
    return res.status(201).json({ success: true, restaurant });
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.statusCode).json(error.payload);
    }
    if (
      sendMongooseError(
        res,
        error,
        "A restaurant with this slug already exists. Please try a different name."
      )
    ) {
      return;
    }
    console.error("Create restaurant error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while creating restaurant",
    });
  }
};

const getMyRestaurants = async (req, res) => {
  try {
    const restaurants = await restaurantService.listMyRestaurants(req.user._id);
    return res.status(200).json({
      success: true,
      count: restaurants.length,
      restaurants,
    });
  } catch (error) {
    console.error("Get restaurants error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

const getRestaurant = async (req, res) => {
  try {
    const restaurant = await restaurantService.getRestaurantForOwner(
      req.params.id,
      req.user._id
    );
    return res.status(200).json({ success: true, restaurant });
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.statusCode).json(error.payload);
    }
    console.error("Get restaurant error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

const updateRestaurant = async (req, res) => {
  try {
    attachUploadedImageUrls(req);
    const restaurant = await restaurantService.updateRestaurantForOwner(
      req.params.id,
      req.user._id,
      req.body
    );
    return res.status(200).json({ success: true, restaurant });
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.statusCode).json(error.payload);
    }
    if (sendMongooseError(res, error)) return;
    console.error("Update restaurant error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while updating restaurant",
    });
  }
};

const deleteRestaurant = async (req, res) => {
  try {
    await restaurantService.softDeleteRestaurant(req.params.id, req.user._id);
    return res.status(200).json({
      success: true,
      message: "Restaurant deleted successfully",
    });
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.statusCode).json(error.payload);
    }
    console.error("Delete restaurant error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while deleting restaurant",
    });
  }
};

const getRestaurantBySlug = async (req, res) => {
  try {
    const { restaurant, redirected } =
      await restaurantService.getRestaurantBySlugPublic(req.params.slug);
    if (redirected) {
      return res.status(200).json({
        success: true,
        redirected: true,
        current_slug: restaurant.slug,
        restaurant,
      });
    }
    return res.status(200).json({ success: true, restaurant });
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.statusCode).json(error.payload);
    }
    console.error("Get restaurant by slug error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

const getAllRestaurants = async (req, res) => {
  try {
    const restaurants =
      await restaurantService.listAllRestaurantsForSuperAdmin();
    return res.status(200).json({
      success: true,
      count: restaurants.length,
      restaurants,
    });
  } catch (error) {
    console.error("Get all restaurants error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

module.exports = {
  createRestaurant,
  getMyRestaurants,
  getRestaurant,
  updateRestaurant,
  deleteRestaurant,
  getRestaurantBySlug,
  getAllRestaurants,
};
