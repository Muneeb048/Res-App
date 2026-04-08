const normalizeRestaurantOptionals = (body) => {
  const fields = ["logo_url", "banner_image", "address", "contact"];
  const normalized = {};
  for (const field of fields) {
    if (body[field] !== undefined) {
      normalized[field] = body[field] === "" ? null : body[field];
    }
  }
  return normalized;
};

const parseCategories = (categoriesInput) => {
  if (categoriesInput === undefined || categoriesInput === null) return undefined;

  let parsed = [];
  if (Array.isArray(categoriesInput)) {
    parsed = categoriesInput;
  } else if (typeof categoriesInput === "string") {
    try {
      const parsedJson = JSON.parse(categoriesInput);
      if (Array.isArray(parsedJson)) {
        parsed = parsedJson;
      } else {
        parsed = [categoriesInput];
      }
    } catch (e) {
      parsed = [categoriesInput];
    }
  }

  return parsed
    .filter((c) => typeof c === "string" && c.trim() !== "")
    .map((c) => c.trim());
};

module.exports = { normalizeRestaurantOptionals, parseCategories };
