const ImageAsset = require("../models/ImageAsset");
const MenuItem = require("../models/MenuItem");
const { HttpError } = require("../utils/httpError");
const { isValidObjectId } = require("../utils/mongoId");
const { requireOwnedRestaurant } = require("./restaurantAccess");

const requireMenuRestaurant = (restaurantId, adminId) =>
  requireOwnedRestaurant(
    restaurantId,
    adminId,
    "Not authorized to manage this restaurant's image assets"
  );

const requireMenuItemInRestaurant = async (menuItemId, restaurantId) => {
  if (!isValidObjectId(menuItemId)) {
    throw new HttpError(400, {
      success: false,
      message: "Invalid menu item ID format",
    });
  }

  const menuItem = await MenuItem.findOne({
    _id: menuItemId,
    restaurant_id: restaurantId,
  });

  if (!menuItem) {
    throw new HttpError(404, {
      success: false,
      message: "Menu item not found in this restaurant",
    });
  }

  return menuItem;
};

const syncMenuItemImageUrl = (menuItemId, url) =>
  MenuItem.findByIdAndUpdate(menuItemId, { image_url: url });

const resolveOriginalUrlForCreate = (req) => {
  const uploadedUrl = req.file?.location || req.file?.key;
  const fromBody = req.body.original_url;
  const finalOriginal =
    uploadedUrl ||
    (fromBody !== undefined && fromBody !== null ? String(fromBody).trim() : null);

  if (!finalOriginal || !String(finalOriginal).trim()) {
    throw new HttpError(400, {
      success: false,
      message: "Please provide an image file or a URL",
    });
  }

  return String(finalOriginal).trim();
};

const parseAiProcessed = (value) =>
  value === true || value === "true" ? true : false;

const createImageAsset = async (req) => {
  const { restaurantId, menuItemId } = req.params;
  await requireMenuRestaurant(restaurantId, req.user._id);
  await requireMenuItemInRestaurant(menuItemId, restaurantId);

  const finalOriginalUrl = resolveOriginalUrlForCreate(req);
  const parsedAi = parseAiProcessed(req.body.ai_processed);

  const imageAsset = await ImageAsset.create({
    menu_id: menuItemId,
    original_url: finalOriginalUrl,
    enhanced_url: req.body.enhanced_url || null,
    ai_processed: parsedAi,
  });

  await syncMenuItemImageUrl(menuItemId, finalOriginalUrl);
  return imageAsset;
};

const listImageAssets = async (restaurantId, menuItemId, adminId) => {
  await requireMenuRestaurant(restaurantId, adminId);
  await requireMenuItemInRestaurant(menuItemId, restaurantId);
  return ImageAsset.find({ menu_id: menuItemId }).sort({ created_at: -1 });
};

const getImageAssetOne = async (
  restaurantId,
  menuItemId,
  imageId,
  adminId
) => {
  await requireMenuRestaurant(restaurantId, adminId);
  await requireMenuItemInRestaurant(menuItemId, restaurantId);

  if (!isValidObjectId(imageId)) {
    throw new HttpError(400, {
      success: false,
      message: "Invalid image asset ID format",
    });
  }

  const imageAsset = await ImageAsset.findOne({
    _id: imageId,
    menu_id: menuItemId,
  });

  if (!imageAsset) {
    throw new HttpError(404, {
      success: false,
      message: "Image asset not found",
    });
  }

  return imageAsset;
};

const parseAiProcessedOptional = (body) => {
  if (body.ai_processed === true || body.ai_processed === "true") return true;
  if (body.ai_processed === false || body.ai_processed === "false") return false;
  return undefined;
};

const updateImageAsset = async (req) => {
  const { restaurantId, menuItemId, imageId } = req.params;
  await requireMenuRestaurant(restaurantId, req.user._id);
  await requireMenuItemInRestaurant(menuItemId, restaurantId);

  if (!isValidObjectId(imageId)) {
    throw new HttpError(400, {
      success: false,
      message: "Invalid image asset ID format",
    });
  }

  const imageAsset = await ImageAsset.findOne({
    _id: imageId,
    menu_id: menuItemId,
  });

  if (!imageAsset) {
    throw new HttpError(404, {
      success: false,
      message: "Image asset not found",
    });
  }

  const parsedAi = parseAiProcessedOptional(req.body);

  if (req.file?.location || req.file?.key) {
    imageAsset.original_url = req.file.location || req.file.key;
  } else if (req.body.original_url !== undefined) {
    const trimmedUrl = String(req.body.original_url).trim();
    if (!trimmedUrl) {
      throw new HttpError(400, {
        success: false,
        message: "Original image URL cannot be empty",
      });
    }
    imageAsset.original_url = trimmedUrl;
  }

  if (req.body.enhanced_url !== undefined) {
    imageAsset.enhanced_url =
      req.body.enhanced_url === "" ? null : req.body.enhanced_url;
  }

  if (parsedAi !== undefined) {
    imageAsset.ai_processed = parsedAi;
  }

  await imageAsset.save();
  await syncMenuItemImageUrl(menuItemId, imageAsset.original_url);
  return imageAsset;
};

const deleteImageAsset = async (
  restaurantId,
  menuItemId,
  imageId,
  adminId
) => {
  await requireMenuRestaurant(restaurantId, adminId);
  await requireMenuItemInRestaurant(menuItemId, restaurantId);

  if (!isValidObjectId(imageId)) {
    throw new HttpError(400, {
      success: false,
      message: "Invalid image asset ID format",
    });
  }

  const imageAsset = await ImageAsset.findOne({
    _id: imageId,
    menu_id: menuItemId,
  });

  if (!imageAsset) {
    throw new HttpError(404, {
      success: false,
      message: "Image asset not found",
    });
  }

  await imageAsset.deleteOne();
};

module.exports = {
  createImageAsset,
  listImageAssets,
  getImageAssetOne,
  updateImageAsset,
  deleteImageAsset,
};
