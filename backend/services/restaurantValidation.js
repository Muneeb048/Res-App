const { HttpError } = require("../utils/httpError");

const namePattern =
  /^[\p{L}]+(?:['-][\p{L}]+)*(?:\s+[\p{L}]+(?:['-][\p{L}]+)*)*$/u;

const assertRestaurantName = (raw) => {
  if (typeof raw !== "string") {
    throw new HttpError(400, {
      success: false,
      message: "Please provide a restaurant name",
    });
  }
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length < 2) {
    throw new HttpError(400, {
      success: false,
      message:
        "Please provide a restaurant name (at least 2 characters after trimming)",
    });
  }
  if (!namePattern.test(trimmed)) {
    throw new HttpError(400, {
      success: false,
      message:
        "Restaurant name can contain letters, spaces, apostrophes, and hyphens only (min 2 characters)",
    });
  }
  return trimmed;
};

const assertOptionalUrl = (value, label) => {
  if (value === null || value === undefined) return null;
  if (!/^https?:\/\/.+/i.test(String(value))) {
    throw new HttpError(400, {
      success: false,
      message: `${label} must be a valid HTTP/HTTPS URL`,
    });
  }
  return value;
};

const assertOptionalAddress = (value) => {
  if (value === null || value === undefined) return null;
  if (String(value).trim().length < 1) {
    throw new HttpError(400, {
      success: false,
      message: "Address must contain at least 1 character",
    });
  }
  return value;
};

const assertOptionalContact = (value) => {
  if (value === null || value === undefined) return null;
  const trimmed = String(value).trim();
  if (!/^[+]?[\d\s().\-]*$/.test(trimmed)) {
    throw new HttpError(400, {
      success: false,
      message:
        "Contact must be a valid phone number (10-15 digits; optional +, spaces, dashes, parentheses)",
    });
  }
  if (trimmed.includes("+") && !trimmed.startsWith("+")) {
    throw new HttpError(400, {
      success: false,
      message:
        "Contact must be a valid phone number (10-15 digits; optional +, spaces, dashes, parentheses)",
    });
  }
  const digitsOnly = trimmed.replace(/\D/g, "");
  if (digitsOnly.length < 10 || digitsOnly.length > 15) {
    throw new HttpError(400, {
      success: false,
      message:
        "Contact must be a valid phone number (10-15 digits; optional +, spaces, dashes, parentheses)",
    });
  }
  return trimmed;
};

const validateRestaurantFields = (fields) => {
  const out = { ...fields };
  if (out.logo_url !== undefined) {
    out.logo_url = assertOptionalUrl(out.logo_url, "Logo URL");
  }
  if (out.banner_image !== undefined) {
    out.banner_image = assertOptionalUrl(out.banner_image, "Banner image");
  }
  if (out.address !== undefined) {
    out.address = assertOptionalAddress(out.address);
  }
  if (out.contact !== undefined) {
    out.contact = assertOptionalContact(out.contact);
  }
  return out;
};

module.exports = {
  assertRestaurantName,
  validateRestaurantFields,
};
