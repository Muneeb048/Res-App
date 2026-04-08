const { HttpError } = require("../utils/httpError");
const { sendMongooseError } = require("../utils/mongooseErrors");
const imageAssetService = require("../services/imageAssetService");

const createImageAsset = async (req, res) => {
  try {
    const imageAsset = await imageAssetService.createImageAsset(req);
    return res.status(201).json({ success: true, imageAsset });
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.statusCode).json(error.payload);
    }
    if (sendMongooseError(res, error)) return;
    console.error("Create image asset error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while creating image asset",
    });
  }
};

const getImageAssets = async (req, res) => {
  try {
    const imageAssets = await imageAssetService.listImageAssets(
      req.params.restaurantId,
      req.params.menuItemId,
      req.user._id
    );
    return res.status(200).json({
      success: true,
      count: imageAssets.length,
      imageAssets,
    });
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.statusCode).json(error.payload);
    }
    console.error("Get image assets error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

const getImageAsset = async (req, res) => {
  try {
    const imageAsset = await imageAssetService.getImageAssetOne(
      req.params.restaurantId,
      req.params.menuItemId,
      req.params.imageId,
      req.user._id
    );
    return res.status(200).json({ success: true, imageAsset });
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.statusCode).json(error.payload);
    }
    console.error("Get image asset error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

const updateImageAsset = async (req, res) => {
  try {
    const imageAsset = await imageAssetService.updateImageAsset(req);
    return res.status(200).json({ success: true, imageAsset });
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.statusCode).json(error.payload);
    }
    if (sendMongooseError(res, error)) return;
    console.error("Update image asset error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while updating image asset",
    });
  }
};

const deleteImageAsset = async (req, res) => {
  try {
    await imageAssetService.deleteImageAsset(
      req.params.restaurantId,
      req.params.menuItemId,
      req.params.imageId,
      req.user._id
    );
    return res.status(200).json({
      success: true,
      message: "Image asset deleted successfully",
    });
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.statusCode).json(error.payload);
    }
    console.error("Delete image asset error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while deleting image asset",
    });
  }
};

module.exports = {
  createImageAsset,
  getImageAssets,
  getImageAsset,
  updateImageAsset,
  deleteImageAsset,
};
