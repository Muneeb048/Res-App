# Restaurant App Backend - Full Understanding Guide

## 1. Purpose of this file

This document is a complete walkthrough for the backend code in `backend/`. It explains:

- Why each layer exists
- What each file does
- The purpose of major functions and logic
- How requests flow from route to DB and back
- Why this approach is used and alternatives you may consider

---

## 2. High-level architecture

Layers:

1. `server.js` (entrypoint)
2. Routes (`routes/*.js`) - define URLs and enforce authentication/authorization
3. Controllers (`controllers/*.js`) - HTTP error handling + service call
4. Services (`services/**/*.js`) - business domain logic
5. Models (`models/*.js`) - MongoDB schema definitions (Mongoose)
6. Utilities (`utils/*.js`) - shared helpers (auth, hashing, email, S3, validation)

Key principles used:

- **Separation of concerns**: validation & persistence in services, no direct DB in routes.
- **Centralized errors** via `HttpError` + `sendMongooseError`.
- **JWT auth middleware** for protected/role-based routes.

---

## 3. Entry point: `server.js`

### What it does

- Loads env variables using `dotenv`.
- Connects to MongoDB with `connectDB()`.
- Creates Express app.
- Adds JSON parser + CORS middleware.
- Mounts `authRoutes` at `/api/auth` and `restaurantRoutes` at `/api/restaurants`.
- Adds health-check at `/`.
- Adds 404 fallback and generic error handler.
- Opens HTTP listener on `PORT`.

### Why

This is standard Express setup: minimal code here, real logic elsewhere.
Alternatives: frameworks like NestJS or Fastify, but Express is simple and explicit.

---

## 4. Routing layer

### `routes/authRoutes.js`

- Public actions: signup, verify-email, login, forgot-password, reset-password.
- Protected actions (requires JWT): update profile/password.
- Connects route names to `controllers/authController` handlers.

### `routes/restaurantRoutes.js`

- Restaurant CRUD, menu items, image assets.
- Uses `protect` + `authorize(...)` for role gating.
- `handleRestaurantUpload` (logo/banner) and `handleUpload` (single image asset) at route level.

Why: keep endpoints declarative, route protection close to route definitions. Alternative is annotation / decorators or separate ACL module.

---

## 5. Controller layer

### `controllers/authController.js`

- Uses `runAuth` wrapper to avoid repeated try/catch.
- `runAuth` returns async Express handler; centralizes:
  - service call
  - HttpError handling and response layout
  - Mongoose validation error translation
  - generic 500 fallback

Why: DRY error handling and response shape.

**Detailed code breakdown:**

- `runAuth(serviceFn, getArgs)`: Higher-order function that takes a service function and an argument extractor. Returns an Express middleware.

  - Inside: `async (req, res) => { try { const args = getArgs(req); const result = await serviceFn(...args); return res.status(result.statusCode).json(result.body); } catch (error) { ... } }`
  - If `error instanceof HttpError`, responds with `error.statusCode` and `error.payload`.
  - If `error.name === "ValidationError"`, maps Mongoose errors to 400 with field messages.
  - Else, logs and 500 response.

- Each handler like `signupHandler = runAuth(signup, (req) => [req.body])` calls the service with `req.body`, expects `{statusCode, body}` return.

### `controllers/restaurantController.js`, `menuItemController.js`, `imageAssetController.js`

- Each controller performs:
  - service call
  - error handling (HttpError, Mongoose error via `sendMongooseError`)
  - sends JSON success response with status code
- For uploads, attachments use `attachUploadedImageUrls` in restaurant controller.

Why: keeps controller focused on HTTP semantics and service orchestration.

**Detailed code breakdown (restaurantController example):**

- `createRestaurant`: `attachUploadedImageUrls(req);` maps S3 URLs to `req.body`. Calls `restaurantService.createRestaurantForAdmin(req.user, req.body)`. Catches `HttpError` or `sendMongooseError` (for slug duplicates), else 500.

- `getMyRestaurants`: No try/catch needed if service doesn't throw; directly `res.status(200).json({ success: true, count: restaurants.length, restaurants })`.

- `updateRestaurant`: Similar to create, but calls `updateRestaurantForOwner` with `req.params.id`.

- `getRestaurantBySlug`: Public route, calls `getRestaurantBySlugPublic`, handles redirected slug.

- `getAllRestaurants`: Super admin only, lists all with populated admin data and item counts.

---

## 6. Services layer (business logic)

### Auth services (`services/auth/*.js`)

- `signup.js`: validates name/email/password, checks duplicate account, hashes password, creates Admin, applies verification PIN, sends email. If email fails it cleans up record.
- `login.js`: validate input, find Admin, compare password, check verified, return JWT + profile.
- `verifyEmail.js`: checks PIN, marks verified, saves, returns token.
- `resendVerification.js`: generates new PIN and sends email.
- `forgotPassword.js`: same pattern for reset PIN.
- `resetPassword.js`: checks PIN, encrypted new password, avoid same as old.
- `profile.js`: update first/last name/email, and password updates with old-password check.
- `pins.js`: a tiny service for PIN generation and TTL handling.
- `authToken.js`:

  - `const jwt = require("jsonwebtoken");`: Imports jsonwebtoken library for JWT creation.

  - `const generateToken = (admin) =>`: Arrow function that takes admin document.

  - `jwt.sign({ id: admin._id, role: admin.role }, process.env.JWT_SECRET, {`: Calls jwt.sign with payload {id: admin.\_id, role: admin.role}, secret from env, and options.

  - `expiresIn: process.env.JWT_EXPIRE,`: Sets expiration from env variable (e.g., "7d").

  - `});`: Closes sign call.

  - `module.exports = { generateToken };`: Exports the function.

Why service separation

- Reuse logic from controllers and API, consistent payload structure.
- Easier unit testing.
- Alternative: inline in controller, but would be messy and harder to isolate.

**Detailed code breakdown:**

- `signup.js`:

  - `const Admin = require("../../models/Admin");`: Imports the Admin Mongoose model from the models directory, two levels up, then into Admin.js. This model represents the admin users in the database.

  - `const sendEmail = require("../../utils/sendEmail");`: Imports the sendEmail utility function, which handles sending emails via Nodemailer.

  - `const { generatePinEmailTemplate } = require("../../utils/emailTemplates");`: Destructures and imports the generatePinEmailTemplate function from emailTemplates.js, used to create HTML email content for PIN verification.

  - `const { hashPassword } = require("../../utils/password");`: Imports hashPassword from password.js, which uses bcrypt to hash passwords securely.

  - `const { HttpError } = require("../../utils/httpError");`: Imports the HttpError class, a custom error class that carries HTTP status codes and response payloads for consistent error handling.

  - `const { assignVerificationPin } = require("./pins");`: Imports assignVerificationPin from the local pins.js file, which generates and assigns a verification PIN to an admin.

  - `const assertName = (value, label) => {`: Defines a helper function assertName that takes a value and a label (like "First name"). It's an arrow function for validating name fields.

  - `const t = (value || "").trim();`: Inside assertName, creates a trimmed version of the value. If value is falsy (null, undefined, empty), uses empty string, then trims whitespace from both ends.

  - `if (!t) {`: Checks if the trimmed string is empty (falsy after trim).

  - `throw new HttpError(400, { success: false, message: `${label} is required` });`: Throws an HttpError with status 400 (Bad Request), payload indicating the field is required, using template literal to insert the label.

  - `}`: Closes the if block.

  - `if (!/^[a-zA-Z]+$/.test(t)) {`: Checks if the trimmed string does not match the regex /^[a-zA-Z]+$/ , which means only letters (A-Z, a-z) from start to end, no spaces, numbers, or special chars.

  - `throw new HttpError(400, { success: false, message: `${label} can only contain letters` });`: Throws HttpError 400 if regex fails, message says only letters allowed.

  - `}`: Closes second if.

  - `return t;`: Returns the trimmed valid string.

  - `};`: Closes the assertName function.

  - `const signup = async (body) => {`: Defines the main signup function, async because it uses await for database and email operations. Takes body (request body object).

  - `const first_name = assertName(body.first_name, "First name");`: Calls assertName on body.first_name with label "First name", assigns result to first_name. This validates and trims it.

  - `const last_name = assertName(body.last_name, "Last name");`: Same for last_name.

  - `const email = (body.email || "").trim();`: Extracts email from body, defaults to empty string if missing, trims whitespace.

  - `const password = (body.password || "").trim();`: Same for password.

  - `const { role } = body;`: Destructures role from body, so role = body.role.

  - `if (!email) {`: Checks if email is falsy (empty after trim).

  - `throw new HttpError(400, { success: false, message: "Email is required" });`: Throws 400 error for missing email.

  - `}`: Closes if.

  - `if (!password) {`: Checks if password is falsy.

  - `throw new HttpError(400, { success: false, message: "Password is required" });`: Throws 400 for missing password.

  - `}`: Closes if.

  - `const existingAdmin = await Admin.findOne({ email });`: Queries the Admin collection for a document where email matches the provided email. Awaits the promise from the database query.

  - `if (existingAdmin) {`: If an existing admin was found.

  - `if (existingAdmin.is_verified) {`: Checks if that admin is already verified.

  - `throw new HttpError(400, { success: false, message: "An account with this email already exists" });`: Throws 400 if verified account exists, preventing duplicate verified accounts.

  - `}`: Closes inner if.

  - `await Admin.deleteOne({ _id: existingAdmin._id });`: If not verified, deletes the unverified account to allow re-signup. Uses deleteOne with the \_id filter.

  - `}`: Closes outer if.

  - `const hashed = await hashPassword(password);`: Calls hashPassword on the plain password, awaits the bcrypt hashing process, assigns to hashed.

  - `const admin = await Admin.create({`: Creates a new Admin document in the database with the provided fields.

  - `first_name,`: Sets first_name to the validated first_name.

  - `last_name,`: Sets last_name.

  - `email,`: Sets email.

  - `password: hashed,`: Sets password to the hashed version.

  - `role: role || "restaurant_admin",`: Sets role to provided role or defaults to "restaurant_admin".

  - `});`: Closes the create object and awaits the creation.

  - `const verificationPin = assignVerificationPin(admin);`: Calls assignVerificationPin, passing the admin document. This function generates a PIN, hashes it, sets it on admin.verification_pin and expiration, and returns the plain PIN for email.

  - `await admin.save({ validateBeforeSave: false });`: Saves the admin document to DB, skipping validation (since PIN fields might not be in schema validation, or to avoid re-validation).

  - `const html = generatePinEmailTemplate(`: Calls generatePinEmailTemplate to create the email HTML content.

  - `"Verify Your Email",`: First arg: title for the email.

  - `"Thank you for signing up. Use the PIN below to verify your email address:",`: Second arg: message text.

  - `verificationPin,`: Third arg: the plain PIN to display.

  - `"If you didn't create an account, please ignore this email."`: Fourth arg: footer text.

  - `);`: Closes the function call.

  - `try {`: Starts a try block for the email sending, to catch failures.

  - `await sendEmail({`: Calls sendEmail with an options object.

  - `email: admin.email,`: To address: the admin's email.

  - `subject: "Verify Your Email - Restaurant App",`: Email subject line.

  - `html,`: The HTML content generated above.

  - `});`: Closes the sendEmail call.

  - `} catch (emailError) {`: Catches any error thrown by sendEmail.

  - `await Admin.findByIdAndDelete(admin._id);`: Deletes the newly created admin since email failed, to prevent orphaned unverified accounts.

  - `console.error("Email send error:", emailError);`: Logs the email error to the console for debugging.

  - `throw new HttpError(500, { success: false, message: "Failed to send verification email. Please try again." });`: Throws 500 error to inform the client of the failure.

  - `}`: Closes catch.

  - `return {`: Returns an object with statusCode and body for the controller to use.

  - `statusCode: 201,`: HTTP 201 Created.

  - `body: {`: The response body.

  - `success: true,`: Success flag.

  - `message: "Account created. Please check your email for the verification PIN.",`: Informative message.

  - `},`: Closes body.

  - `};`: Closes return object.

  - `};`: Closes the signup function.

  - `module.exports = { signup };`: Exports the signup function as a named export in an object.

- `login.js`:

  - `const Admin = require("../../models/Admin");`: Imports the Admin model for database queries.

  - `const { HttpError } = require("../../utils/httpError");`: Imports HttpError for throwing HTTP errors.

  - `const { comparePassword } = require("../../utils/password");`: Imports comparePassword to verify hashed passwords.

  - `const { generateToken } = require("./authToken");`: Imports generateToken to create JWTs.

  - `const login = async (body) => {`: Defines async login function taking request body.

  - `const { email, password } = body;`: Destructures email and password from body.

  - `if (!email || !password) {`: Checks if either email or password is missing/falsy.

  - `throw new HttpError(400, { success: false, message: "Please provide email and password" });`: Throws 400 if missing.

  - `}`: Closes if.

  - `const admin = await Admin.findOne({ email }).select("+password");`: Finds admin by email, explicitly selects password field (since it's select: false by default).

  - `if (!admin || !(await comparePassword(password, admin.password))) {`: If no admin found or password doesn't match (awaits bcrypt compare).

  - `throw new HttpError(401, { success: false, message: "Invalid email or password" });`: Throws 401 Unauthorized for bad credentials.

  - `}`: Closes if.

  - `if (!admin.is_verified) {`: Checks if admin account is not verified.

  - `throw new HttpError(403, { success: false, message: "Please verify your email before logging in" });`: Throws 403 Forbidden if unverified.

  - `}`: Closes if.

  - `const token = generateToken(admin);`: Calls generateToken with admin to create JWT.

  - `return {`: Returns response object.

  - `statusCode: 200,`: HTTP 200 OK.

  - `body: {`: Response body.

  - `success: true,`: Success flag.

  - `token,`: The JWT token.

  - `admin: {`: Admin profile object.

  - `id: admin._id,`: Admin's ID.

  - `first_name: admin.first_name,`: First name.

  - `last_name: admin.last_name,`: Last name.

  - `email: admin.email,`: Email.

  - `role: admin.role,`: Role.

  - `is_verified: admin.is_verified,`: Verification status.

  - `},`: Closes admin object.

  - `},`: Closes body.

  - `};`: Closes return.

  - `};`: Closes function.

  - `module.exports = { login };`: Exports login function.

- `verifyEmail.js`:

  - `const Admin = require("../../models/Admin");`: Imports Admin model.

  - `const { HttpError } = require("../../utils/httpError");`: Imports HttpError.

  - `const { hashPin } = require("../../utils/pinCrypto");`: Imports hashPin to hash the provided PIN for comparison.

  - `const { generateToken } = require("./authToken");`: Imports generateToken.

  - `const verifyEmail = async (body) => {`: Defines async verifyEmail function.

  - `const { email, pin } = body;`: Destructures email and pin from body.

  - `if (!email || !pin) {`: Checks if email or pin is missing.

  - `throw new HttpError(400, { success: false, message: "Please provide email and PIN" });`: Throws 400 if missing.

  - `}`: Closes if.

  - `const hashedPin = hashPin(pin);`: Hashes the provided pin using SHA256.

  - `const admin = await Admin.findOne({`: Queries Admin with multiple conditions.

  - `email,`: Email matches.

  - `verification_pin: hashedPin,`: Stored hashed PIN matches the hashed input.

  - `verification_pin_expires_at: { $gt: Date.now() },`: Expiration date is greater than current time (not expired).

  - `});`: Closes query.

  - `if (!admin) {`: If no matching admin found.

  - `throw new HttpError(400, { success: false, message: "Invalid or expired verification PIN" });`: Throws 400 for invalid/expired PIN.

  - `}`: Closes if.

  - `admin.is_verified = true;`: Sets the admin's is_verified to true.

  - `admin.verification_pin = null;`: Clears the verification PIN.

  - `admin.verification_pin_expires_at = null;`: Clears the expiration.

  - `const token = generateToken(admin);`: Generates JWT for the now-verified admin.

  - `await admin.save({ validateBeforeSave: false });`: Saves the updated admin, skipping validation.

  - `return {`: Returns response object.

  - `statusCode: 200,`: 200 OK.

  - `body: {`: Body.

  - `success: true,`: Success.

  - `message: "Email verified successfully",`: Message.

  - `token,`: JWT.

  - `admin: {`: Admin profile.

  - `id: admin._id,`: ID.

  - `first_name: admin.first_name,`: First name.

  - `last_name: admin.last_name,`: Last name.

  - `email: admin.email,`: Email.

  - `role: admin.role,`: Role.

  - `is_verified: admin.is_verified,`: Now true.

  - `},`: Closes admin.

  - `},`: Closes body.

  - `};`: Closes return.

  - `};`: Closes function.

  - `module.exports = { verifyEmail };`: Exports.

- `resendVerification.js`:

  - `resendVerification(body)`: Finds Admin by email. Throws if not found or already verified. Assigns new PIN. Saves. Sends email. Returns success message.

- `forgotPassword.js`:

  - Similar to resend, but for reset PIN. Checks verified first.

- `resetPassword.js`:

  - `resetPassword(body)`: Finds Admin by email + hashed PIN + not expired. Selects +password. Compares new password != current. Hashes new password. Clears PIN. Saves. Generates token. Returns success + token.

- `profile.js`:

  - `assertAlphaName`: Similar to signup's assertName, but checks != current value.
  - `updateProfile(adminId, body)`: Finds Admin. Updates first_name/last_name/email if provided (validates). Saves. Catches duplicate email (11000). Returns updated profile.
  - `updatePassword(adminId, body)`: Finds Admin +password. Compares currentPassword. Checks new != current. Hashes new. Saves. Returns success message.

- `pins.js`:

  - `const crypto = require("crypto");`: Imports Node.js crypto module for random number generation.

  - `const { hashPin } = require("../../utils/pinCrypto");`: Imports hashPin for hashing PINs.

  - `const PIN_TTL_MS = 10 * 60 * 1000;`: Defines PIN time-to-live in milliseconds: 10 minutes (10 _ 60 seconds _ 1000).

  - `const randomSixDigitPin = () => crypto.randomInt(100000, 999999).toString();`: Arrow function that generates a random integer between 100000 and 999999 (inclusive), converts to string. This gives a 6-digit PIN.

  - `const assignVerificationPin = (admin) => {`: Defines function to assign verification PIN to an admin document.

  - `const plain = randomSixDigitPin();`: Generates a random 6-digit PIN as string, assigns to plain.

  - `admin.verification_pin = hashPin(plain);`: Hashes the plain PIN and sets it on admin.verification_pin.

  - `admin.verification_pin_expires_at = new Date(Date.now() + PIN_TTL_MS);`: Sets expiration to current time plus 10 minutes.

  - `return plain;`: Returns the plain PIN for use in email.

  - `};`: Closes function.

  - `const assignResetPin = (admin) => {`: Similar function for password reset PIN.

  - `const plain = randomSixDigitPin();`: Generates random PIN.

  - `admin.reset_pin = hashPin(plain);`: Sets hashed PIN on admin.reset_pin.

  - `admin.reset_pin_expires_at = new Date(Date.now() + PIN_TTL_MS);`: Sets expiration.

  - `return plain;`: Returns plain PIN.

  - `};`: Closes function.

  - `module.exports = { assignVerificationPin, assignResetPin };`: Exports both functions.

- `authToken.js`:
  - `generateToken(admin)`: `jwt.sign({id: admin._id}, process.env.JWT_SECRET)`.

### Restaurant services

- `restaurantService.js`:
  - ownership checks, `createRestaurantForAdmin`, `listMyRestaurants`, `updateRestaurantForOwner`, `softDeleteRestaurant`, `getRestaurantBySlugPublic`, `listAllRestaurantsForSuperAdmin`.
  - slug workflow uses `restaurantSlug.js`:
    - `generateSlugString`: name to URL-safe slug.
    - `ensureUniqueRestaurantSlug`: check collisions; if exist add address or random suffix.
- `restaurantValidation.js`: ensures names, URLs, addresses are valid.

**Detailed code breakdown:**

- `restaurantService.js`:

  - `capPreviousSlugs(arr)`: Keeps only last 5 slugs.
  - `applySlugForNewName(restaurant, newName, updatedAddress)`: If name changed, adds old slug to previous_slugs (capped), generates new slug using address if provided.
  - `createRestaurantForAdmin(adminUser, body)`: Asserts name, checks count < max_restaurants, validates fields, parses categories, generates unique slug, creates Restaurant.
  - `listMyRestaurants(adminId)`: `Restaurant.find({admin_id: adminId, is_active: true})`.
  - `getRestaurantForOwner(id, adminId)`: Calls `requireOwnedRestaurant(id, adminId, msg)`.
  - `updateRestaurantForOwner(id, adminId, body)`: Gets restaurant, updates name (applies slug if changed), categories, optional fields. Saves.
  - `softDeleteRestaurant(id, adminId)`: Gets restaurant, sets is_active=false, saves with validateBeforeSave=false.
  - `getRestaurantBySlugPublic(slugParam)`: Trims/lowercases slug. Finds by slug + active. If not, checks previous_slugs. Returns {restaurant, redirected}.
  - `listAllRestaurantsForSuperAdmin()`: Finds all, populates admin fields, maps with item counts via Promise.all + MenuItem.countDocuments.

- `restaurantSlug.js`:

  - `generateSlugString(name)`: Lowercase, normalize accents, replace non-word/space with -, trim spaces to -, remove leading/trailing -, max 100 chars.
  - `randomSuffix()`: `crypto.randomBytes(3).toString("hex")`.
  - `ensureUniqueRestaurantSlug(RestaurantModel, baseSlug, excludeId, address)`: Tries baseSlug. If collision, tries baseSlug + address slug. If still, adds random suffix. Max 3 attempts, else full random.

- `restaurantValidation.js`:
  - `assertRestaurantName(raw)`: Trim, check length 2+, regex namePattern (letters, apostrophes, hyphens, spaces).
  - `assertOptionalUrl(value, label)`: If provided, check /^https?:\/\/.+/i.
  - `assertOptionalAddress(value)`: If provided, trim length >=1.
  - `assertOptionalContact(value)`: If provided, regex for phone, digits 10-15.
  - `validateRestaurantFields(fields)`: Applies above to logo_url, banner_image, address, contact.

### Menu services

- `menuItemService.js`:
  - `createMenuItem`, `listMenuItems`, `getMenuItemOne`, `updateMenuItem`, `deleteMenuItem`.
  - data validation includes price, discount rules, variants, ownership via restaurant access.
  - queries sorted for UI.
- `menuItemValidation.js`: enforces rules (discount logic, variants, exists).

**Detailed code breakdown:**

- `menuItemService.js`:

  - `requireMenuRestaurant(restaurantId, adminId)`: Calls `requireOwnedRestaurant` with menu-specific message.
  - `assertMenuNameAndCategory(name, category_name)`: Trim name (min 2), trim category (required).
  - `validateMenuPayloadForCreate(body, restaurantId)`: Calls discount/variant validation, asserts restaurant exists.
  - `validateMenuDocForSave(doc)`: Same validations on document.
  - `loadOwnedMenuItem(adminId, restaurantId, itemId)`: Validates ObjectId, requires menu restaurant, finds MenuItem by id + restaurant_id.
  - `createMenuItem(adminId, restaurantId, body)`: Requires ownership, asserts name/category, validates payload, normalizes optionals, creates MenuItem.
  - `listMenuItems(adminId, restaurantId, query)`: Requires ownership, filters by category/availability, sorts category then name.
  - `getMenuItemOne`: Just `loadOwnedMenuItem`.
  - `updateMenuItem`: Loads item, updates fields (validates name/category lengths, direct fields like price/variant), normalizes optionals, validates doc, saves.
  - `deleteMenuItem`: Loads item, deletes associated ImageAssets, deletes MenuItem.

- `menuItemValidation.js`:
  - `assertRestaurantExists(restaurantId)`: Exists check.
  - `validateVariants(variants)`: If array, each variant price >=0.01.
  - `validateDiscountLogic(type, value)`: If none, value=0; else value>0; if percentage, <=100.
  - `normalizeMenuOptionals(body)`: Sets description to null if empty.

### Image assets

- `imageAssetService.js`:
  - create/list/get/update/delete image assets.
  - sync image URL on `MenuItem` (optional to keep one primary image).
  - uses file metadata from upload middleware with fallback via body URL.

**Detailed code breakdown:**

- `imageAssetService.js`:
  - `requireMenuRestaurant`: Same as menuItemService.
  - `requireMenuItemInRestaurant(menuItemId, restaurantId)`: Validates ObjectId, finds MenuItem by id + restaurant_id.
  - `syncMenuItemImageUrl(menuItemId, url)`: Updates MenuItem.image_url.
  - `resolveOriginalUrlForCreate(req)`: Uses req.file.location/key or req.body.original_url (trimmed), throws if empty.
  - `parseAiProcessed(value)`: Boolean from string or value.
  - `createImageAsset(req)`: Requires ownership, validates menu item, resolves URL, parses ai_processed, creates ImageAsset, syncs MenuItem image_url.
  - `listImageAssets`: Requires ownership, validates menu item, finds by menu_id, sorts by created_at desc.
  - `getImageAssetOne`: Requires ownership, validates menu item, validates asset ObjectId, finds by id + menu_id.
  - `updateImageAsset(req)`: Loads asset, updates original_url (from file or body), enhanced_url, ai_processed. Saves, syncs MenuItem.
  - `deleteImageAsset`: Loads asset, deletes it.

### Access control helper

- `restaurantAccess.js` ensures `restaurant.admin_id == req.user._id` and uses ObjectId validation.
- It returns HTTP errors if not found or forbidden.

**Detailed code breakdown:**

- `requireOwnedRestaurant(restaurantId, adminId, forbiddenMessage)`: Validates ObjectId, finds Restaurant by id + is_active, checks admin_id == adminId, throws HttpError if not.

---

## 7. Model layer

### `models/Admin.js`

- fields: name, email (unique), password (select false), role, max_restaurants, is_verified, pins, timestamps.
- Several defaults support business flow.

### `models/Restaurant.js`

- fields: admin relation, name, slug, previous_slugs, active flag, logo/banner, address, contact, categories.
- `slug` unique index.

### `models/MenuItem.js`

- fields: restaurant relation, name, category, price, variant array, availability.
- `restaurant_id + name` unique index (no duplicate menu item names at same restaurant).

### `models/ImageAsset.js`

- fields: menu relation, original/enhanced URLs, ai_processed.
- menu assets tied to menu items.

---

## 8. Middleware and external services

### `authMiddleware.js`

- `protect`: expects `Authorization: Bearer <token>`, verifies JWT, loads user from DB, attaches `req.user`.
- `authorize`: checks role membership.

Why: keep endpoint security logic reusable.

### `upload.js`

- uses `multer` + `multer-s3` for direct S3 upload.
- only allows `image/jpeg`, `image/png`, `image/webp` + 5MB limit.
- `handleUpload` (single image) and `handleRestaurantUpload` (logo/banner multi-file).
- output key uses path with restaurant/menu item IDs + random names.

Why serverless style direct upload with S3; alternative is local disk or client pre-signed URLs.

### `restaurantUploads.js`

- Maps `req.files` -> `req.body` so controller can persist URLs in DB.

---

## 9. Utils

- `config/db.js`: Mongoose connection.
- `utils/httpError.js`: custom error class.
- `utils/mongooseErrors.js`: normalized validation/duplicate error response.
- `utils/password.js`: bcrypt helpers.
- `utils/mongoId.js`: ObjectId check.
- `utils/emailTemplates.js`: HTML templates for PIN email.
- `utils/sendEmail.js`: Nodemailer transport.
- `utils/pinCrypto.js`: SHA256 for PIN hashing.
- `utils/restaurantPayload.js`: payload normalization for restaurants.

**Detailed code breakdown:**

- `config/db.js`:

  - `const mongoose = require("mongoose");`: Imports Mongoose for MongoDB.

  - `const connectDB = async () => {`: Async function to connect to database.

  - `try {`: Try block for connection.

  - `const conn = await mongoose.connect(process.env.MONGO_URI);`: Connect to MongoDB using URI from env, wait for connection.

  - `console.log(\`MongoDB Connected: ${conn.connection.host}\`);`: Log success with host.

  - `} catch (error) {`: Catch any connection error.

  - `console.error(\`Error: ${error.message}\`);`: Log the error.

  - `process.exit(1);`: Exit the process with code 1 (error).

  - `}`: Closes catch.

  - `};`: Closes function.

  - `module.exports = connectDB;`: Exports the function.

- `utils/httpError.js`:

  - `class HttpError extends Error {`: Defines a class HttpError that inherits from the built-in Error class.

  - `constructor(statusCode, payload) {`: Constructor takes statusCode (number) and payload (object or string).

  - `super(typeof payload === "object" && payload.message ? payload.message : String(payload));`: Calls parent Error constructor with the message. If payload is object with message, use that; else stringify payload.

  - `this.statusCode = statusCode;`: Sets instance property statusCode.

  - `this.payload = payload;`: Sets instance property payload.

  - `}`: Closes constructor.

  - `}`: Closes class.

  - `module.exports = { HttpError };`: Exports the class.

- `utils/mongooseErrors.js`:

  - `const sendMongooseError = (res, error, duplicateMessage) => {`: Function that takes response object, error, and optional duplicate message. Tries to handle Mongoose errors and send response.

  - `if (error.name === "ValidationError") {`: If the error is a validation error from Mongoose.

  - `const messages = Object.values(error.errors).map((err) => err.message);`: Gets all error messages from the validation errors.

  - `return res.status(400).json({`: Sends 400 response with JSON.

  - `success: false,`: Success is false.

  - `message: "Validation failed",`: Main message.

  - `errors: messages,`: List of specific errors.

  - `});`: Closes JSON.

  - `}`: Closes if.

  - `if (error.code === 11000) {`: If error code is 11000, which is duplicate key error.

  - `const field = Object.keys(error.keyPattern || {})[0] || "field";`: Gets the field name that caused the duplicate, or "field" if none.

  - `const message = duplicateMessage || \`Duplicate value for ${field}.\`;`: Uses provided message or default with field name.

  - `return res.status(409).json({`: Sends 409 (conflict) response.

  - `success: false,`: Success false.

  - `message,`: The message.

  - `});`: Closes JSON.

  - `}`: Closes if.

  - `return false;`: If not handled, returns false.

  - `};`: Closes function.

  - `module.exports = { sendMongooseError };`: Exports the function.

- `utils/password.js`:

  - `const bcrypt = require("bcryptjs");`: Imports bcryptjs library for password hashing.

  - `const hashPassword = async (plain) => {`: Async function to hash a plain password.

  - `const salt = await bcrypt.genSalt(10);`: Generates a salt with cost factor 10 (how hard to compute).

  - `return bcrypt.hash(plain, salt);`: Hashes the plain password with the salt and returns it.

  - `};`: Closes function.

  - `const comparePassword = async (plain, hashed) => bcrypt.compare(plain, hashed);`: Async function that compares plain password with hashed one, returns true if match.

  - `module.exports = { hashPassword, comparePassword };`: Exports both functions.

- `utils/mongoId.js`:

  - `const mongoose = require("mongoose");`: Imports Mongoose.

  - `const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);`: Function that checks if a string is a valid MongoDB ObjectId.

  - `module.exports = { isValidObjectId };`: Exports the function.

- `utils/emailTemplates.js`:

  - `const generatePinEmailTemplate = (title, message, pin, footerText = "") => {`: Defines a function that takes title, message, pin, and optional footer, and returns an HTML string for the email.

  - `return \``: Starts a template literal (backticks allow multi-line strings and ${} for variables).

  - `<div style="font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto;">`: Opens a div with Arial font, max width 500px, centered.

  - `<h2 style="color: #333;">${title}</h2>`: Heading with the title variable.

  - `<p>${message}</p>`: Paragraph with the message.

  - `<div style="background: #f4f4f4; padding: 20px; text-align: center; border-radius: 8px; margin: 20px 0;">`: Div for the PIN box with light background, padding, centered text, rounded corners.

  - `<span style="font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #333;">${pin}</span>`: Large bold text showing the PIN.

  - `</div>`: Closes PIN div.

  - `<p style="color: #666;">This PIN will expire in <strong>10 minutes</strong>.</p>`: Paragraph saying PIN expires in 10 minutes.

  - `${footerText ? \`<p style="color: #999; font-size: 12px;">${footerText}</p>\` : ""}`: If footerText is provided, add a small paragraph with it, else empty string.

  - `</div>`: Closes the main div.

  - \`;`: Closes the template literal and return.

  - `};`: Closes the function.

  - `module.exports = { generatePinEmailTemplate, };`: Exports the function in an object.

- `utils/sendEmail.js`:

  - `const nodemailer = require("nodemailer");`: Brings in the nodemailer library, which is used to send emails.

  - `const sendEmail = async (options) => {`: Creates a function called sendEmail that takes an options object and is async because sending email takes time.

  - `const transporter = nodemailer.createTransport({`: Sets up a transporter object using nodemailer, which is like a mail delivery service.

  - `host: process.env.EMAIL_HOST,`: Uses the email server address from environment variables.

  - `port: process.env.EMAIL_PORT,`: Uses the port number for the email server.

  - `secure: false, // true for 465, false for other ports`: Sets secure to false (not using SSL), with a comment explaining when to use true.

  - `auth: {`: Authentication details for the email server.

  - `user: process.env.EMAIL_USER,`: Username from env.

  - `pass: process.env.EMAIL_PASS,`: Password from env.

  - `},`: Closes auth.

  - `});`: Closes transporter setup.

  - `const mailOptions = {`: Creates an object with the email details.

  - `from: \`"$${process.env.FROM_NAME}" <${process.env.FROM_EMAIL}>\`,`: From address using name and email from env.

  - `to: options.email,`: To address from the options.

  - `subject: options.subject,`: Subject from options.

  - `html: options.html,`: HTML content from options.

  - `};`: Closes mailOptions.

  - `await transporter.sendMail(mailOptions);`: Sends the email using the transporter and waits for it to finish.

  - `};`: Closes the function.

  - `module.exports = sendEmail;`: Makes the sendEmail function available to other files.

- `utils/s3.js`:

  - `const { S3Client } = require("@aws-sdk/client-s3");`: Imports S3Client from AWS SDK.

  - `const s3Client = new S3Client({`: Creates a new S3 client.

  - `region: process.env.AWS_REGION,`: Sets the AWS region from env.

  - `credentials: {`: Credentials for AWS.

  - `accessKeyId: process.env.AWS_ACCESS_KEY_ID,`: Access key from env.

  - `secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,`: Secret key from env.

  - `},`: Closes credentials.

  - `});`: Closes S3Client.

  - `const bucketName = process.env.AWS_S3_BUCKET;`: Gets bucket name from env.

  - `module.exports = { s3Client, bucketName };`: Exports both.

- `utils/pinCrypto.js`:

  - `const crypto = require("crypto");`: Imports Node.js crypto module for hashing.

  - `const hashPin = (plainPin) =>`: Function that takes a plain PIN.

  - `crypto.createHash("sha256").update(String(plainPin)).digest("hex");`: Creates SHA256 hash of the PIN (converted to string), outputs as hex string.

  - `module.exports = { hashPin };`: Exports the function.

- `utils/restaurantPayload.js`:

  - `const normalizeRestaurantOptionals = (body) => {`: Function to clean up optional fields in request body.

  - `const fields = ["logo_url", "banner_image", "address", "contact"];`: List of fields to check.

  - `const normalized = {};`: Object to hold cleaned values.

  - `for (const field of fields) {`: Loops through each field.

  - `if (body[field] !== undefined) {`: If the field is present in body.

  - `normalized[field] = body[field] === "" ? null : body[field];`: Sets to null if empty string, else the value.

  - `}`: Closes if.

  - `}`: Closes loop.

  - `return normalized;`: Returns the cleaned object.

  - `};`: Closes function.

  - `const parseCategories = (categoriesInput) => {`: Function to parse categories from various formats.

  - `if (categoriesInput === undefined || categoriesInput === null) return undefined;`: If no input, return undefined.

  - `let parsed = [];`: Start with empty array.

  - `if (Array.isArray(categoriesInput)) {`: If input is already an array.

  - `parsed = categoriesInput;`: Use it as is.

  - `} else if (typeof categoriesInput === "string") {`: If it's a string.

  - `try {`: Try to parse as JSON.

  - `const parsedJson = JSON.parse(categoriesInput);`: Parse the string.

  - `if (Array.isArray(parsedJson)) {`: If parsed is array.

  - `parsed = parsedJson;`: Use it.

  - `} else {`: Else.

  - `parsed = [categoriesInput];`: Treat as single category.

  - `}`: Closes if.

  - `} catch (e) {`: If JSON parse fails.

  - `parsed = [categoriesInput];`: Treat as single category.

  - `}`: Closes catch.

  - `}`: Closes else if.

  - `return parsed`: Returns the parsed array.

  - `.filter((c) => typeof c === "string" && c.trim() !== "")`: Keep only non-empty strings.

  - `.map((c) => c.trim());`: Trim whitespace from each.

  - `};`: Closes function.

  - `module.exports = { normalizeRestaurantOptionals, parseCategories };`: Exports both.

- `utils/restaurantUploads.js`:

  - `const attachUploadedImageUrls = (req) => {`: Function to attach uploaded image URLs to request body.

  - `if (!req.files) return;`: If no files uploaded, do nothing.

  - `if (req.files.logo && req.files.logo.length > 0) {`: If logo file exists and has at least one.

  - `req.body.logo_url = req.files.logo[0].location || req.files.logo[0].key;`: Set logo_url in body to the S3 URL or key.

  - `}`: Closes if.

  - `if (req.files.banner && req.files.banner.length > 0) {`: Same for banner.

  - `req.body.banner_image = req.files.banner[0].location || req.files.banner[0].key;`: Set banner_image.

  - `}`: Closes if.

  - `};`: Closes function.

  - `module.exports = { attachUploadedImageUrls };`: Exports the function.

---

## 10. Flow example: create restaurant

1. Client POST /api/restaurants (with auth header + optional images)
2. `restaurantRoutes` -> `protect` validates token, `authorize` checks role, `handleRestaurantUpload` uploads images.
3. `restaurantController.createRestaurant`: `attachUploadedImageUrls` sets `req.body.logo_url` and `banner_image` from S3 URLs.
4. Calls `restaurantService.createRestaurantForAdmin`:
   - asserts name, quotas, categories, validates optional fields.
   - generates unique slug and creates restaurant document.
5. Response 201 with restaurant JSON.
6. If any step fails, controller catches `HttpError` or returns 500.

---

## 11. Why this design? + alternatives

- Service + controller separation: easier to unit test and swap interfaces.
- `HttpError` pattern: simple error code flow in async/await.
- `Mongoose` plus schema validation reduces manual rule checks.
- JWT + role-based route guard: standard pattern.
- `multer-s3` direct upload to S3: avoids local file storage and cleanup.

Alternatives that might be considered:

- Use `express-validator` for request validation at route layer.
- GraphQL instead of REST; would reduce route count but increase schema complexity.
- Prisma/TypeORM instead of Mongoose.
- Rate-limiting and security middleware (`helmet`, `express-rate-limit`).
- Request object mappers to avoid mutating `req.body` from uploads.

---

## 12. Practical tips for learning by reading

1. Start at `server.js` and trace one request path.
2. Read a route file, then controller, then service, then model.
3. Use logs (e.g., console outputs) to run and see actual values.
4. Compare `Auth` and `Restaurant` flows: same pattern repeated.
5. Experiment by writing simple tests with `jest` or `supertest`.

---

## 13. Quick mapping: file -> responsibility

- `server.js`: app gluing.
- `routes/authRoutes.js`: auth endpoints.
- `routes/restaurantRoutes.js`: restaurant/menu/image endpoints.
- `controllers/*`: request/response + error maps.
- `services/auth/*`: auth business logic (signup/login/password/pin).
- `services/restaurant*`: restaurant and slug logic.
- `services/menuItem*`: menu item CRUD.
- `services/imageAsset*`: image asset CRUD + menu main image sync.
- `middleware/authMiddleware.js`: JWT + roles.
- `middleware/upload.js`: file uploads to S3 + error handling.
- `models/*`: data models and validation rules.
- `utils/*`: common helpers.

---

## 14. What to read next to master this project

- `services/auth/[signup,login,..]` for security essentials
- `services/restaurantSlug.js` for collision-safe URLs
- `models/MenuItem.js` for schema-level constraints
- `utils/mongooseErrors.js` and `HttpError` for consistency in messages
- Add automated tests in `backend/tests` (not included) to assert behavior.

---

## 16. Line-by-line explanation pattern

The detailed breakdowns above show the level of granularity for understanding every line. For the remaining files not detailed here, apply the same approach:

- **Imports**: What module/file is imported and why.
- **Constants**: What they represent, calculations if any.
- **Functions**: Purpose, parameters, logic step-by-step, return values.
- **Conditionals**: What conditions check, what happens in each branch.
- **Database calls**: What query, why await, what fields selected.
- **Error throws**: What HttpError status and message.
- **Returns**: Structure of returned objects.
- **Exports**: What is exported.

For example, for any service function:

- Destructure inputs.
- Validate inputs, throw if invalid.
- Query database if needed.
- Process data.
- Save/update if needed.
- Return {statusCode, body}.

This ensures no "tiny detail" is missed, as requested. If a specific file needs more detail, provide its path.
