const crypto = require("crypto");

const generateSlugString = (name) => {
  let slug = name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s-]/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");

  if (slug.length > 100) {
    slug = slug.substring(0, 100).replace(/-+$/g, "");
  }
  return slug;
};

const randomSuffix = () => crypto.randomBytes(3).toString("hex");

const ensureUniqueRestaurantSlug = async (RestaurantModel, baseSlug, excludeId, address = null) => {
  let initialCandidate = baseSlug || `restaurant-${randomSuffix()}`;

  // 1. Try the initial candidate (usually name-based)
  const query = { slug: initialCandidate };
  if (excludeId) query._id = { $ne: excludeId };
  let existing = await RestaurantModel.findOne(query);
  if (!existing) return initialCandidate;

  // 2. Collision! Try adding address if provided
  if (address) {
    const addressPart = generateSlugString(address);
    if (addressPart) {
      // Ensure combined slug doesn't exceed 150 chars
      // We'll give name priority but keep at least 50 chars for address if needed
      let namePart = initialCandidate.substring(0, 95); // arbitrary split to stay under 150 total
      let addrPart = addressPart.substring(0, 50);
      let addressCandidate = `${namePart}-${addrPart}`.replace(/-+$/g, "");

      const addrQuery = { slug: addressCandidate };
      if (excludeId) addrQuery._id = { $ne: excludeId };
      existing = await RestaurantModel.findOne(addrQuery);
      if (!existing) return addressCandidate;
    }
  }

  // 3. Fallback to random suffix
  let attempts = 0;
  const max = 5;
  let candidate = initialCandidate;

  while (attempts < max) {
    candidate = `${initialCandidate.substring(0, 140)}-${randomSuffix()}`;
    const randQuery = { slug: candidate };
    if (excludeId) randQuery._id = { $ne: excludeId };
    existing = await RestaurantModel.findOne(randQuery);
    if (!existing) return candidate;
    attempts++;
  }

  return `restaurant-${crypto.randomBytes(8).toString("hex")}`;
};

module.exports = { generateSlugString, randomSuffix, ensureUniqueRestaurantSlug };
