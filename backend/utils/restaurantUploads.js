const attachUploadedImageUrls = (req) => {
  if (!req.files) return;
  if (req.files.logo && req.files.logo.length > 0) {
    req.body.logo_url = req.files.logo[0].location || req.files.logo[0].key;
  }
  if (req.files.banner && req.files.banner.length > 0) {
    req.body.banner_image = req.files.banner[0].location || req.files.banner[0].key;
  }
};

module.exports = { attachUploadedImageUrls };
