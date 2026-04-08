const express = require("express");
const router = express.Router();
const { protect, authorize } = require("../middleware/authMiddleware");
const { handleRestaurantUpload, handleUpload } = require("../middleware/upload");
const {
  createRestaurant,
  getMyRestaurants,
  getRestaurant,
  updateRestaurant,
  deleteRestaurant,
  getRestaurantBySlug,
  getAllRestaurants,
} = require("../controllers/restaurantController");
const {
  createMenuItem,
  getMenuItems,
  getMenuItem,
  updateMenuItem,
  deleteMenuItem,
} = require("../controllers/menuItemController");
const {
  createImageAsset,
  getImageAssets,
  getImageAsset,
  updateImageAsset,
  deleteImageAsset,
} = require("../controllers/imageAssetController");

// ─── Restaurant Routes ──────────────────────────────────────────────

// Public route (must be before /:id to avoid conflict)
router.get("/slug/:slug", getRestaurantBySlug);

// Protected routes — only restaurant_admin and super_admin roles
router.post("/", protect, authorize("restaurant_admin", "super_admin"), handleRestaurantUpload, createRestaurant);
router.get("/", protect, authorize("restaurant_admin", "super_admin"), getMyRestaurants);
router.get("/all", protect, authorize("super_admin"), getAllRestaurants);
router.get("/:id", protect, authorize("restaurant_admin", "super_admin"), getRestaurant);
router.put("/:id", protect, authorize("restaurant_admin", "super_admin"), handleRestaurantUpload, updateRestaurant);
router.delete("/:id", protect, authorize("restaurant_admin", "super_admin"), deleteRestaurant);

// ─── Menu Item Routes ───────────────────────────────────────────────

router.post("/:restaurantId/menu-items", protect, authorize("restaurant_admin", "super_admin"), createMenuItem);
router.get("/:restaurantId/menu-items", protect, authorize("restaurant_admin", "super_admin"), getMenuItems);
router.get("/:restaurantId/menu-items/:id", protect, authorize("restaurant_admin", "super_admin"), getMenuItem);
router.put("/:restaurantId/menu-items/:id", protect, authorize("restaurant_admin", "super_admin"), updateMenuItem);
router.delete("/:restaurantId/menu-items/:id", protect, authorize("restaurant_admin", "super_admin"), deleteMenuItem);

// ─── Image Asset Routes ─────────────────────────────────────────────

router.post("/:restaurantId/menu-items/:menuItemId/image-assets", protect, authorize("restaurant_admin", "super_admin"), handleUpload, createImageAsset);
router.get("/:restaurantId/menu-items/:menuItemId/image-assets", protect, authorize("restaurant_admin", "super_admin"), getImageAssets);
router.get("/:restaurantId/menu-items/:menuItemId/image-assets/:imageId", protect, authorize("restaurant_admin", "super_admin"), getImageAsset);
router.put("/:restaurantId/menu-items/:menuItemId/image-assets/:imageId", protect, authorize("restaurant_admin", "super_admin"), handleUpload, updateImageAsset);
router.delete("/:restaurantId/menu-items/:menuItemId/image-assets/:imageId", protect, authorize("restaurant_admin", "super_admin"), deleteImageAsset);

module.exports = router;
