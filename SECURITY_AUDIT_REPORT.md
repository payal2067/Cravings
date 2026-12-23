# Security Audit Report — Cravings (MERN Stack)

**Audit Date:** 2026-12-22  
**Scope:** `C:\Users\payal\Cravings` (`CLIENT/` React + Vite frontend, `SERVER/` Node.js + Express 5 + MongoDB/Mongoose backend, git tracking/history metadata, `npm audit`)  
**Assessment Verdict:** **NOT production-ready yet.** Multiple **Critical** and **High** severity vulnerabilities remain in authentication, authorization, public data exposure, file uploads, git-history secrets, and dependencies.

> **Disclosure Policy:** No actual secret values, tokens, passwords, or exploit payloads are included in this report.

---

## Executive Summary

| Severity | Count (Code/Config + History) | `SERVER` `npm audit` | `CLIENT` `npm audit` |
|---|---:|---:|---:|
| **Critical** | 4 | 3 | 2 |
| **High** | 9 | 4 | 9 |
| **Medium** | 8 | 4 | 6 |
| **Low** | 4 | 0 | 0 |
| **Total** | **25** | **11** | **17** |

### Top Priority Fixes (P0 — Fix Before Any Public Deployment)
1. **CRIT-01:** Restrict `userType` on public `/auth/register` (currently allows creating `admin` accounts).
2. **CRIT-02:** Fix cross-account IDOR in `EditUserProfile` (lookup uses `req.body.email` instead of `req.user._id`).
3. **CRIT-03:** Project public fields only and filter `status: "active"` on `/public/restaurants` and `/public/restaurant-detail/:restaurantId` (currently leaks banking, PAN, GST, FSSAI, email, phone, and inactive/blocked restaurants).
4. **CRIT-04:** Rotate exposed Cloudinary credentials in dashboard and purge `SERVER/.env` from git history.
5. **DEP Upgrades:** Upgrade `mongoose`/`mongodb`/`proxy-addr` (Server) and `vite`/`axios`/`react-router` (Client) via reviewed `npm audit` updates.

---

## 1. OWASP Top 10 (2021) Mapping

| OWASP Category | Status | Key Findings |
|---|---|---|
| **A01: Broken Access Control** | **Fail (Critical)** | CRIT-01, CRIT-02, CRIT-03, HIGH-05, HIGH-06, HIGH-07 |
| **A02: Cryptographic Failures** | **Fail (Critical)** | CRIT-04, HIGH-02 (`Math.random` OTP), MED-06 (`NODE_ENV` unset) |
| **A03: Injection** | **Fail (High)** | HIGH-04 (stored `javascript:` URL XSS), DEP `mongoose` `sanitizeFilter` |
| **A04: Insecure Design** | **Fail (High)** | HIGH-03 (no per-OTP lockout), HIGH-06/07 (missing order state machine) |
| **A05: Security Misconfiguration** | **Partial (Medium)** | MED-06, MED-07 (frontend CSP/headers), LOW-02 (`8.8.8.8` DNS) |
| **A06: Vulnerable & Outdated Components** | **Fail (Critical)** | 11 Server CVEs (3 Critical), 17 Client CVEs (2 Critical) |
| **A07: Identification & Auth Failures** | **Fail (High)** | HIGH-02, HIGH-03, HIGH-08 (password policy & `kitkat` cookie reuse), MED-03 |
| **A08: Software & Data Integrity Failures** | **Partial (Medium)** | HIGH-01 (unrestricted uploads), MED-08 (missing `razorpayPaymentId` unique index) |
| **A09: Security Logging & Monitoring Failures** | **Fail (Medium)** | LOW-01 (logs `currentUser` incl. password hash, `req.body`, SMTP responses) |
| **A10: Server-Side Request Forgery (SSRF)** | **Low Risk** | Outbound requests go to hardcoded Razorpay/Cloudinary/Gmail hosts; Cloudinary data-URI input should still be MIME-restricted (HIGH-01) |

---

## 2. Verified Controls Already In Place

The following protections were directly verified in the codebase (do not confuse with a clean bill of health — Critical/High findings below still apply):

- `SERVER/index.js`: `app.disable("x-powered-by")`, `helmet` with API CSP (`default-src 'none'; frame-ancestors 'none'`) & `crossOriginResourcePolicy: "cross-origin"`, `express.json({ limit: "1mb" })`, `express.urlencoded({ extended: true, limit: "1mb" })`, `GET /health` endpoint, JSON `404` catch-all, production `500` message redaction, startup `JWT_SECRET` check.
- `SERVER/src/middlewares/security.middleware.js`: Express 5-safe `sanitizeMongoKeys` middleware, comma-separated `CLIENT_URL` CORS allowlist (with `403` rejection for unlisted origins), `apiLimiter` (500/15m), `authLimiter` (20/15m), `otpLimiter` (10/15m).
- `SERVER/src/middlewares/auth.middleware.js`: `jwt.verify()` errors return `401 Session Expired` (fixed from `500`), role-scoped `createRoleAuthProtect` checks `verifiedUser.userType === expectedRole`.
- `SERVER/src/utils/auth.service.js`: Role-isolated `httpOnly`, `sameSite: "lax"`, `secure: process.env.NODE_ENV === "production"` cookies (`Oreo_customer`, `Oreo_restaurant`, `Oreo_rider`, `Oreo_admin`).
- `SERVER/src/config/razorpay.config.js`: Constant-time HMAC-SHA256 verification (`crypto.timingSafeEqual`) + server-side price recalculation from DB menu + server-side payment status/amount/order check.
- `SERVER/src/models/user.model.js` & `order.model.js`: `toJSON`/`toObject` transforms strip `password` and `paymentDetails.razorpaySignature`.
- `SERVER/src/controller/auth.controller.js`: `bcrypt` password and OTP hashing (`saltRounds = 10`).
- `CLIENT/src/`: 0 matches for `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `document.write`, `eval(`, `new Function`, or hardcoded secrets; only `import.meta.env.VITE_API_BASE_URL` used; `CLIENT/dist` contains 0 secret values (only UI label text mentioning the variable name `RAZORPAY_KEY_SECRET` at `Cart.jsx:657`).
- Git hygiene: `SERVER/.env` is not tracked in HEAD (`0` tracked `.env` files), `SERVER/.gitignore` and `CLIENT/.gitignore` ignore `.env` and `.env.*` while preserving `!.env.example`, and `SERVER/node_modules/` is staged for untracking (`0` tracked in index). `JWT_SECRET` was rotated to a 64-hex-character (256-bit) random secret locally.

---

## 3. Detailed Findings & Remediations

### Critical Severity

#### CRIT-01 — Privilege Escalation on Public Registration
- **Category:** Authentication & Authorization / OWASP A01
- **Location:** `SERVER/src/controller/auth.controller.js:15, 44`
- **Vulnerability:** `RegisterUser` accepts `userType` directly from `req.body` and persists it with no allowlist restriction.
- **Impact:** Any unauthenticated user can register an account with `"userType": "admin"` and gain full administrative control over users, restaurants, orders, and contact messages.
- **Secure Fix:** Restrict public self-registration strictly to non-privileged roles (ideally `["customer", "restaurant", "rider"]`, or require approval for `restaurant`/`rider`). Never allow `"admin"` via `/auth/register`; keep admin provisioning seed-only or admin-authenticated.
```js
const SELF_REGISTER_ROLES = new Set(["customer", "restaurant", "rider"]);
const requestedRole = String(userType || "").trim().toLowerCase();
if (!SELF_REGISTER_ROLES.has(requestedRole)) {
  const error = new Error("Invalid account type for public registration");
  error.statusCode = 403;
  return next(error);
}
// Use userType: requestedRole in User.create(...)
```

#### CRIT-02 — Cross-Account IDOR in `EditUserProfile`
- **Category:** Authentication & Authorization / OWASP A01
- **Location:** `SERVER/src/controller/common.controller.js:7, 19-49`
- **Vulnerability:** `EditUserProfile` ignores `req.user._id` and fetches the target account via `User.findOne({ email: req.body.email })`.
- **Impact:** Any authenticated user (e.g., a customer) can overwrite another user's (including an admin's) `fullName`, `phone`, and profile picture, and destroy the victim's Cloudinary photo.
- **Secure Fix:** Always update `req.user` directly (never look up by caller-supplied email). Also fix the `publicId`/`publicID` field mismatch noted in `MED-05`.
```js
const existingUser = await User.findById(req.user._id);
if (!existingUser) {
  const error = new Error("User not found");
  error.statusCode = 404;
  return next(error);
}
// Reject or ignore req.body.email
```

#### CRIT-03 — Unauthenticated Over-Exposure of Restaurant Sensitive Data
- **Category:** API Endpoint Security / OWASP A01
- **Location:** `SERVER/src/controller/public.controller.js:33-52`; schema: `SERVER/src/models/restaurant.model.js:27-47`
- **Vulnerability:** `GetAllRestaurants` calls `Restaurant.find()` and `GetRestaurantDetails` calls `.populate({ path: "restaurantId" })` with **no field projection** and **no `status: "active"` filter**.
- **Impact:** Anonymous callers receive every restaurant's `documents` (`legalName`, `companyType`, `gstCertificate`, `fssaiCertificate`, `panCard`), `financialDetails` (`bankName`, `accountNumber`, `ifscCode`), `contactDetails`, and inactive/blocked restaurants.
- **Secure Fix:** Define an explicit public field allowlist projection and filter out non-active restaurants (verify existing restaurants are set to `active` or confirm expected visibility before filtering if testing with inactive seed data).
```js
const PUBLIC_RESTAURANT_FIELDS =
  "restaurantName description address city state pinCode country geoLocation servingHours isOpen averageRating cuisineTypes restaurantImage coverImage restaurantType socialMediaLinks status";

export const GetAllRestaurants = async (req, res, next) => {
  try {
    const restaurants = await Restaurant.find({ status: "active" })
      .select(PUBLIC_RESTAURANT_FIELDS)
      .lean();
    res.status(200).json({ data: restaurants });
  } catch (error) {
    next(error);
  }
};
```
Apply the same `select: PUBLIC_RESTAURANT_FIELDS` inside `.populate(...)` in `GetRestaurantDetails` and verify `restaurantDetails.restaurantId?.status === "active"`.

#### CRIT-04 — Live Secrets Exposed in Git History
- **Category:** Environment Variables & Exposed Secrets / OWASP A02
- **Location:** Git commits `7907d2b`, `4750a94`, `7708e88` (remote: `https://github.com/payal2067/Cravings.git`)
- **Vulnerability:** Live `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` values in `SERVER/.env` **still match** commits `4750a94` and `7708e88`. (`SERVER/.env` was deleted in commit `0a6d0bc`, which does not erase it from history. `JWT_SECRET` was already rotated locally to a 64-hex random string, though the old value remains in history.) `MONGO_DB_URI` differs from `7708e88`, so verify that the Atlas DB password itself was changed.
- **Impact:** Anyone who can view the repository history can read the Cloudinary API credentials and upload, delete, or overwrite hosted media and abuse quota.
- **Secure Fix:**
  1. Regenerate Cloudinary API Key/Secret in Cloudinary Dashboard → Settings → Security and update `SERVER/.env`.
  2. Confirm MongoDB Atlas user password does not match any earlier commit; reset if unsure.
  3. Commit/stash local work, install `git-filter-repo`, purge `SERVER/.env` from all commits, and force-push (if shared/public). Also commit the already-staged untracking of `SERVER/node_modules/`.

---

### High Severity

#### HIGH-01 — Unrestricted File Uploads (`multer` & Cloudinary)
- **Category:** File Upload Security / OWASP A04, A08
- **Location:** `SERVER/src/router/common.route.js:9`, `SERVER/src/router/restaurant.route.js:27`, `SERVER/src/router/rider.route.js:19`, `SERVER/src/utils/image.service.js:5-19, 51-67`
- **Vulnerability:** All three `multer()` instances use default `memoryStorage()` with **no `fileSize` limit**, **no `files` limit**, and **no `fileFilter` MIME/type validation**. Raw client `image.mimetype` is interpolated directly into a `data:` URI sent to Cloudinary.
- **Impact:** Attackers can trigger RAM exhaustion / server crash (DoS) with oversized uploads or upload non-image/SVG files.
- **Secure Fix:** Centralize a hardened upload middleware and enforce `limits` + `fileFilter` + Cloudinary `allowed_formats` (and validate file magic bytes using `file-type` for defense in depth).
```js
// SERVER/src/middlewares/upload.middleware.js
import multer from "multer";

const ALLOWED_IMAGE_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
    files: 8,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_IMAGE_MIME.has(file.mimetype)) {
      const err = new Error("Only JPEG, PNG, and WebP images are allowed");
      err.statusCode = 400;
      return cb(err);
    }
    cb(null, true);
  },
});
```
Also pass `allowed_formats: ["jpg", "jpeg", "png", "webp"]` and `resource_type: "image"` to `cloudinary.uploader.upload(...)`.

#### HIGH-02 — Weak Non-Cryptographic OTP Generation (With Bias)
- **Category:** Authentication & Cryptography / OWASP A02, A07
- **Location:** `SERVER/src/controller/auth.controller.js:151-153`
- **Vulnerability:** OTP uses `Math.random()` plus `(Math.floor(...) + 100000).toString().slice(0, 6)` — `Math.random()` is not a CSPRNG, and adding `100000` then slicing 6 chars introduces distribution bias (e.g., `1000000+100000` truncates to `"110000"`).
- **Impact:** Weakens predictability resistance of password-reset OTPs.
- **Secure Fix:** Use `crypto.randomInt`.
```js
import crypto from "node:crypto";
const newOTP = String(crypto.randomInt(100000, 1000000));
```

#### HIGH-03 — No Per-OTP Failed Attempt Lockout
- **Category:** Rate Limiting & Brute-Force Protection / OWASP A07
- **Location:** `SERVER/src/models/otp.model.js:3-25`, `SERVER/src/controller/auth.controller.js:176-213`
- **Vulnerability:** Rate limiting (`otpLimiter`) is IP-based only. The `OTP` document does not track failed verification attempts.
- **Impact:** An attacker rotating IPs can try unlimited guesses against an active 6-digit OTP within its 5-minute TTL.
- **Secure Fix:** Add `attempts: { type: Number, default: 0 }` to `otpSchema`. Increment atomically on failed `bcrypt.compare` and delete the OTP after `5` failed attempts.

#### HIGH-04 — Stored XSS via Unvalidated `socialMediaLinks` URLs
- **Category:** XSS / OWASP A03
- **Location:** `SERVER/src/controller/restaurant.controller.js:804-832`, `CLIENT/src/components/publicRestaurantDetails/RestaurantSocialLinks.jsx:16`
- **Vulnerability:** Backend stores arbitrary `socialMediaLinks` URLs without scheme validation, and frontend renders `<a href={link.url} target="_blank" rel="noopener noreferrer">`.
- **Impact:** A malicious or compromised restaurant account can store a `javascript:` URL; clicking it executes arbitrary JavaScript in victims' browsers within the Cravings origin.
- **Secure Fix:** Validate URLs on **both** backend and frontend to permit only `https://` and `http://`.
```js
const isSafeHttpUrl = (raw) => {
  try {
    const parsed = new URL(String(raw));
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
};
```
Filter/reject invalid links in `RestaurantUpdateSocialMediaLinks` and render `href={isSafeHttpUrl(link.url) ? link.url : "#"}` in `RestaurantSocialLinks.jsx`.

#### HIGH-05 — Unverified, Inactive, Blocked, or Offline Riders Can View & Accept Deliveries
- **Category:** Authorization / OWASP A01
- **Location:** `SERVER/src/controller/rider.controller.js:368-449`
- **Vulnerability:** `RiderGetOrders` (`scope=available`) and `RiderAcceptOrder` do not check `riderDoc.status === "active"` or `riderDoc.isAvailable === true`.
- **Impact:** Any newly registered (unverified), `inactive`, `blocked`, or offline rider can read customer names, phones, emails, and delivery addresses of open orders and hijack deliveries.
- **Secure Fix:** Require `riderDoc.status === "active"` before returning available orders (and check `riderDoc.status === "active" && riderDoc.isAvailable` in `RiderAcceptOrder`). Also remove customer `email` from rider populate projections if not operationally needed.

#### HIGH-06 — Missing Order State-Machine Enforcement
- **Category:** Business Logic & Authorization / OWASP A01, A04
- **Location:** `SERVER/src/controller/restaurant.controller.js:1080-1120`, `SERVER/src/controller/rider.controller.js:456-539`
- **Vulnerability:** Neither controller validates legal forward state transitions (except `pickedUp` requiring `ready` + assigned rider).
- **Impact:** Terminal orders (`delivered`, `cancelled`, `rejected`, `undeliverable`) can be reverted or overwritten by restaurants/riders.
- **Secure Fix:** Define explicit transition maps:
```js
const RESTAURANT_TRANSITIONS = {
  pending: ["accepted", "rejected"],
  accepted: ["preparing", "rejected"],
  preparing: ["ready"],
  ready: ["pickedUp"],
};
const RIDER_TRANSITIONS = {
  ready: ["pickedUp"],
  pickedUp: ["onTheWay", "outForDelivery", "undeliverable"],
  onTheWay: ["outForDelivery", "delivered", "undeliverable"],
  outForDelivery: ["delivered", "undeliverable"],
};
```
Reject transitions not present in the map with `400`.

#### HIGH-07 — Orders Allowed on Inactive/Blocked/Closed Restaurants & Payment Ownership Check
- **Category:** API & Business Logic Security / OWASP A01, A04
- **Location:** `SERVER/src/controller/customer.controller.js:343-348, 563-570`
- **Vulnerability:**
  - `prepareVerifiedOrderPayload` does not verify `restaurant.status === "active"` or `restaurant.isOpen === true`.
  - `CustomerVerifyRazorpayPayment` returns `existingOrder` for a matching `razorpay_payment_id` without checking `existingOrder.customerId.equals(customerDoc._id)`.
- **Impact:** Customers can place orders against blocked/closed restaurants; duplicate payment verification skips caller ownership confirmation.
- **Secure Fix:** Reject orders where `restaurant.status !== "active" || !restaurant.isOpen` (`400`), and verify `existingOrder.customerId` matches the authenticated customer (`403` otherwise).

#### HIGH-08 — Missing Password Policy, Unchecked `newPassword`, & Unrevoked `kitkat` Reset Cookie
- **Category:** Password Validation & Session Management / OWASP A07
- **Location:** `SERVER/src/controller/auth.controller.js:38, 233-247`, `SERVER/src/controller/common.controller.js:65-97`
- **Vulnerability:**
  - No minimum length / complexity validation in `RegisterUser`, `ResetPassword`, or `UpdateUserPassword`.
  - `ResetPassword` does not verify `!newPassword` before calling `bcrypt.hash(newPassword, 10)`.
  - `ResetPassword` never clears the `kitkat` OTP cookie (`res.clearCookie("kitkat", AUTH_COOKIE_OPTIONS)`), leaving it reusable for up to 10 minutes.
  - Password reset/change does not revoke previously issued JWT sessions (no `tokenVersion` claim).
- **Impact:** Weak passwords accepted; reset token cookie remains replayable; stolen session JWTs stay valid for up to 24 hours after password reset.
- **Secure Fix:** Validate passwords (minimum 8 chars, max 72 bytes for `bcrypt`, mixed character requirement), clear `kitkat` cookie after reset, and add `tokenVersion: { type: Number, default: 0 }` on `User` checked inside `verifyTokenAndLoadUser` and incremented on reset/change/logout-all.

#### HIGH-09 — `OpenRestaurant` Truthiness Bug & Broken `next()` Error Calls
- **Category:** Input Validation & Error Handling / OWASP A04, A05
- **Location:** `SERVER/src/controller/restaurant.controller.js:240-265, 297, 417`
- **Vulnerability:** `OpenRestaurant` assigns string `req.params.openStatus` directly to `existingRestaurant.isOpen` (no `"true"`/`"false"` check; message uses truthiness of string `"false"` which evaluates `true`). Catch blocks at lines `264`, `297`, and `417` call `next()` with **no `error` argument**.
- **Impact:** Malformed boolean state and silently swallowed errors returning `404 Route not found` instead of handled errors.
- **Secure Fix:** Mirror `RiderUpdateAvailability` (`if (rawStatus !== "true" && rawStatus !== "false") return 400`) and change all `next()` calls in catch blocks to `next(error)`.

---

### Medium Severity

#### MED-01 — State-Changing `GET /auth/logout` & Lack of Explicit CSRF Tokens
- **Category:** CSRF / OWASP A01
- **Location:** `SERVER/src/router/auth.route.js:18`, `SERVER/src/utils/auth.service.js:10-15`
- **Vulnerability:** Logout is exposed as `GET`, and cookie-authenticated mutation routes rely solely on `SameSite=Lax` + CORS origin checks without CSRF tokens.
- **Impact:** Third-party sites can trigger forced logout via `<img>` tags (logout CSRF). `SameSite=Lax` blocks most cross-site POST/PUT/PATCH/DELETE CSRF in modern browsers, but defense in depth is recommended for cookie-based auth.
- **Secure Fix:** Change logout to `POST /auth/logout` (update `Navbar.jsx`), keep `SameSite=Lax` (or `Strict` if compatible), and verify `Origin`/`Referer` or adopt a double-submit CSRF token on mutation endpoints.

#### MED-02 — Account Enumeration in Login & OTP Endpoints
- **Category:** Authentication / OWASP A07
- **Location:** `SERVER/src/controller/auth.controller.js:68-79, 144-149`
- **Vulnerability:** `LoginUser` returns `404 Email not Registered` vs `401 Incorrect Password`. `SendOtp` returns `404 Email not registered` vs `200 OTP sent`.
- **Impact:** Enables attackers to enumerate registered user email addresses.
- **Secure Fix:** Return generic `401 Invalid email or password` on login and generic `200 If this email is registered, an OTP has been sent` on `/auth/send-otp`.

#### MED-03 — Missing Mass-Assignment & Field Validation in Menu & Contact Endpoints
- **Category:** Input Validation / OWASP A03, A04
- **Location:** `SERVER/src/controller/restaurant.controller.js:301-418, 495-530`, `SERVER/src/controller/public.controller.js:5-28`
- **Vulnerability:**
  - `RestaurantAddMenuItem` accepts arbitrary `isDeleted`, unvalidated `price` (could be negative or `NaN`), and unvalidated `foodType`/`status`.
  - `ContactUsForm` has no field length caps, email/phone format checks, or dedicated rate limit.
  - `RestaurantUpdateInfo`, `RiderUpdateDocuments`, `CustomerAddAddress`, `AdminAddAddress` lack schema-based validation (`joi` / `zod` / `express-validator`) and max-length caps.
- **Impact:** Negative menu prices could distort order bills (`billDetails.totalAmount` / Razorpay amount calculation), and unbounded `contact-us` submissions can bloat MongoDB storage.
- **Secure Fix:** Validate `price` is a finite number `> 0`, force `isDeleted: false` on creation, validate enums server-side, apply `joi`/`zod` validation schemas to all mutating routes, and add a strict rate limiter (e.g. `5/15min`) on `POST /public/contact-us`.

#### MED-04 — Missing Database Indexes & `select: false` on Sensitive Schema Fields
- **Category:** MongoDB Security / OWASP A02, A04
- **Location:** `SERVER/src/models/user.model.js:24-27`, `SERVER/src/models/order.model.js:121-125`, `SERVER/src/models/restaurant.model.js:4-9`, `SERVER/src/models/rider.model.js:4-9`
- **Vulnerability:**
  - `User.password` and `Order.paymentDetails.razorpaySignature` lack `select: false` (currently protected by `toJSON`/`toObject` transforms only — raw `.lean()` queries or console logs can still include them).
  - `Order.paymentDetails.razorpayPaymentId` lacks a `unique: true, sparse: true` index (concurrent verification race condition).
  - Missing indexes on frequent lookup fields (`Order.customerId`, `Order.restaurantId`, `Order.riderId`, `Restaurant.managerId`, `Rider.riderId`, `Restaurant.status`).
- **Impact:** Potential duplicate order records during concurrent Razorpay callbacks, accidental exposure on `.lean()` queries, and degraded query performance under DoS load.
- **Secure Fix:** Add `select: false` on `password` and `razorpaySignature` (explicitly `.select("+password")` in login/password-change queries), add `unique: true, sparse: true` on `paymentDetails.razorpayPaymentId`, and add `.index()` declarations on foreign keys and `status`.

#### MED-05 — Schema Field Mismatch (`photo.publicID` vs `photo.publicId`)
- **Category:** Data Integrity & Upload Cleanup / OWASP A08
- **Location:** `SERVER/src/models/user.model.js:33` vs `SERVER/src/controller/common.controller.js:27, 44`
- **Vulnerability:** Mongoose schema defines `photo.publicID` (capital `ID`), while controller reads/writes `photo.publicId` (lowercase `d`). Strict mode drops `publicId` on save.
- **Impact:** Replaced profile photos become orphaned in Cloudinary and cannot be cleaned up.
- **Secure Fix:** Standardize on `publicId` in `user.model.js` (matching `restaurant.model.js`, `rider.model.js`, `menu.model.js`).

#### MED-06 — Production Environment Variables Not Set (`NODE_ENV`, `CLIENT_URL`)
- **Category:** Security Headers, Cookies, CORS / OWASP A05
- **Location:** `SERVER/.env` (metadata checked only; values not printed), `SERVER/src/utils/auth.service.js:12`, `SERVER/index.js:48, 108`
- **Vulnerability:** `NODE_ENV` and `CLIENT_URL` are not defined in local `SERVER/.env`. Fine for local HTTP dev, but catastrophic if deployed unchanged: cookies omit `Secure`, `morgan` logs verbosely, and `500` errors return raw messages.
- **Secure Fix:** Ensure production deployment environment explicitly sets `NODE_ENV=production`, `CLIENT_URL=https://<your-frontend-domain>`, and HTTPS termination at the reverse proxy/platform (plus `app.set("trust proxy", 1)` once behind a trusted proxy **after** upgrading `proxy-addr`).

#### MED-07 — Missing HTTP Security Headers on Frontend Hosting
- **Category:** HTTP Security Headers / OWASP A05
- **Location:** `CLIENT/index.html`, static deployment config (no `vercel.json` / `netlify.toml` / Nginx config exists yet)
- **Vulnerability:** `helmet` protects backend API responses only; the Vite static frontend has no configured `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options`, `X-Frame-Options`, or `Referrer-Policy`.
- **Impact:** Increases exposure to clickjacking, MIME sniffing, and injected scripts if any XSS occurs.
- **Secure Fix:** Add hosting response headers (example for Vercel/Netlify) allowing required Razorpay Checkout and Cloudinary origins in CSP (`script-src 'self' https://checkout.razorpay.com`, `frame-src https://api.razorpay.com https://checkout.razorpay.com`, `img-src 'self' data: https://res.cloudinary.com https://placehold.co`).

#### MED-08 — Missing `ObjectId.isValid` Checks & In-Memory Rate Limiter Store
- **Category:** API Hardening & Rate Limiting / OWASP A04, A05
- **Location:** `SERVER/src/controller/public.controller.js:44`, `SERVER/src/controller/admin.controller.js:165, 201`, `SERVER/src/controller/customer.controller.js:162, 198`, `SERVER/src/middlewares/security.middleware.js:47-74`
- **Vulnerability:** Several `:restaurantId` / `:addressId` params are passed to Mongoose without `mongoose.Types.ObjectId.isValid(...)` (triggers `CastError` 500 instead of 400). Rate limiters use default in-memory store (resets on restart and doesn't coordinate across horizontal instances).
- **Secure Fix:** Guard all ObjectId params with `ObjectId.isValid(...)` and use a Redis store (`rate-limit-redis`) when scaling to multiple backend instances.

---

### Low Severity

#### LOW-01 — Sensitive / Verbose Debug Logging
- **Location:** `SERVER/src/controller/restaurant.controller.js:73`, `SERVER/src/controller/common.controller.js:10-11, 41`, `SERVER/src/config/email.config.js:33, 36`, `SERVER/src/utils/image.service.js:56`
- **Issue:** Logs full `currentUser` object (including `password` hash!), full `req.body`, uploaded file metadata/data URI prefixes, and full nodemailer response/error objects to stdout.
- **Fix:** Remove raw object logging and adopt structured logging (`pino`/`winston`) with redaction.

#### LOW-02 — Artificial 3-Second Delay in Password Change & Hardcoded DNS
- **Location:** `SERVER/src/controller/common.controller.js:99`, `SERVER/src/config/dbConnection.config.js:6`, `SERVER/index.js:6`
- **Issue:** `UpdateUserPassword` waits 3s via `setTimeout` holding the connection open. `dbConnection.config.js` hardcodes `dns.setServers(["8.8.8.8", "8.8.4.4"])`, overriding host DNS globally.
- **Fix:** Remove the artificial `setTimeout`; gate custom DNS fallback behind an env flag (e.g. `USE_PUBLIC_DNS=true`) for production compatibility.

#### LOW-03 — Legacy `req.cookies.Oreo` Fallback & Unencoded Avatar Initial
- **Location:** `SERVER/src/middlewares/auth.middleware.js:46-54, 98`, `SERVER/src/controller/auth.controller.js:31`
- **Issue:** Legacy shared `Oreo` cookie fallback can mask role mismatches during migration; `photoURL` interpolates `fullName.charAt(0)` without `encodeURIComponent`.
- **Fix:** Remove legacy `Oreo` fallback once all users re-authenticate; wrap initial with `encodeURIComponent(...)`.

#### LOW-04 — Unused Disk Read in `email.service.js` & Missing Frontend Security Config
- **Location:** `SERVER/src/utils/email.service.js:10-16`
- **Issue:** Synchronously reads `../../../CLIENT/src/assets/images/circleLogo.png` into an unused base64 variable at startup, coupling backend deployment to the `CLIENT` directory (fails if `SERVER` is deployed standalone via Docker).
- **Fix:** Delete the unused `logoPath`/`logoBase64`/`logoDataUrl` lines.

---

## 4. `npm audit` Package Vulnerabilities (Live Run: 2026-12-22)

### `SERVER/` — 11 Vulnerabilities (3 Critical, 4 High, 4 Moderate)

| Severity | Package | Direct? | Summary | Fix Available |
|---|---|---|---|---|
| **Critical** | `mongodb` | No | SRV validation redirect; timeout can expose other users' DB replies | `true` (`npm audit fix`) |
| **Critical** | `mongoose` | Yes | Connection-level & `countDocuments` `sanitizeFilter` not applied | `true` (`npm audit fix`) |
| **Critical** | `proxy-addr` | No | IP spoofing via IPv4-mapped IPv6 trust subnet | `true` (`npm audit fix`) |
| **High** | `body-parser` | No | DoS via trailing bytes after compressed body | `true` |
| **High** | `brace-expansion` | No | DoS via exponential/unbounded expansion & recursion | `true` |
| **High** | `multer` | Yes | DoS via crafted multipart field names & FD leak on aborted uploads | `true` |
| **High** | `nodemailer` | Yes | `resolveContent()` file/URL bypass; IDN domain bypass; SMTP DoS | `true` |
| **Moderate** | `morgan` | Yes | Log forging/injection via unescaped Unicode/quotes | `true` |
| **Moderate** | `qs` | No | Array-limit bypass & `isBuffer` DoS | `true` |
| **Moderate** | `minimatch` | No | DoS via globparts amplification | Major via `nodemon@3.1.11` |
| **Moderate** | `nodemon` | Yes | Transitive via `minimatch` (dev-only) | `nodemon@3.1.11` (semVerMajor) |

### `CLIENT/` — 17 Vulnerabilities (2 Critical, 9 High, 6 Moderate)

| Severity | Package | Direct? | Summary | Fix Available |
|---|---|---|---|---|
| **Critical** | `vite` | Yes | Network-exposed dev server RCE (`GHSA-p4f5-76q4-ffq7`) + `launch-editor` Windows escaping issues | `true` |
| **Critical** | `cross-spawn` | No | Command/argument injection on Windows batch files | `true` |
| **High** | `axios` | Yes | Prototype pollution gadgets, ReDoS, HTTP/2 adapter bypass | `true` |
| **High** | `react-router` | No | Open redirect backslash bypass; `RSCErrorHandler` XSS | `true` |
| **High** | `follow-redirects` | No | Cross-origin credential header stripping bypass | `true` |
| **High** | `postcss` | No | Source map path traversal | `true` |
| **High** | `browserslist` | No | Unbounded memory DoS / prototype write | `true` |
| **High** | `brace-expansion` | No | DoS via expansion/recursion | `true` |
| **High** | `nanoid` | No | Infinite loop DoS on invalid size | `true` |
| **High** | `source-map-js` | No | Event-loop DoS | `true` |
| **High** | `zod` | No | Memory exhaustion on oversized collections | `true` |
| **Moderate** | `react-router-dom` | Yes | Transitive via `react-router` | `true` |
| **Moderate** | `eslint` | Yes | Transitive via `minimatch` (dev-only) | `true` |
| **Moderate** | `@eslint/config-array` | No | Transitive via `minimatch` (dev-only) | `true` |
| **Moderate** | `minimatch` | No | DoS via globparts amplification | `true` |
| **Moderate** | `baseline-browser-mapping` | No | DoS on invalid input | `true` |
| **Moderate** | `semver` | No | ReDoS in range parsing | `true` |

**Recommended Safe Upgrade Flow:**
```bash
# Test non-breaking upgrades first, then re-run lint + test + build!
cd C:\Users\payal\Cravings\SERVER
npm audit fix
npm run lint && npm test

cd C:\Users\payal\Cravings\CLIENT
npm audit fix
npm run lint && npm test && npm run build
```
*(Do not run `npm audit fix --force` blindly — review breaking changes before upgrading `nodemon`.)*

---

## 5. Prioritized Remediation Roadmap

1. **Immediate (P0):** Fix `CRIT-01` (register role restriction), `CRIT-02` (`EditUserProfile` IDOR), `CRIT-03` (public restaurant projection + `status: "active"`), and `CRIT-04` (rotate Cloudinary creds, verify MongoDB password, purge git history).
2. **Short-Term (P1):** Fix `HIGH-01` through `HIGH-09` (hardened `multer` upload middleware, `crypto.randomInt` OTP + attempt lockout, safe URL validation on social links, rider status gate, order state machines, active/open restaurant check, password policy + `kitkat` cookie clear + `tokenVersion`, `OpenRestaurant` boolean fix + `next(error)`). Run non-breaking `npm audit fix` on `SERVER` and `CLIENT`.
3. **Pre-Production (P2):** Fix `MED-01` through `MED-08` (`POST /auth/logout` + CSRF defense, generic auth errors, schema validation with `zod`/`joi`, DB indexes + `select: false` + unique `razorpayPaymentId`, `publicID` typo, `NODE_ENV`/`CLIENT_URL`, frontend CSP/security headers config, `ObjectId.isValid` guards).
4. **Hardening (P3):** Fix `LOW-01` through `LOW-04` (structured redacted logging, remove 3s delay & unused disk read, remove legacy `Oreo` fallback, gate DNS override).
