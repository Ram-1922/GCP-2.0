# GCP-2.0

A mobile-first multi-user shopping checklist, budget, and purchase-tracking application built with **Expo (React Native)**, **Expo Router**, **Express**, and **MongoDB Atlas**.

---

## Features

- **Checklists & Budgets**: Create checklists with an initial budget, choose payment mode (**Cash** or **GPay**), add additional payments mid-trip, and track purchased vs. remaining budget in real time.
- **Smart Item & "In Bill" Settlement**:
  - Categorize items (`Big Market`, `Veggies`, `Shopping`, `Maligai`), set quantities, and enter flexible weights with units (e.g., `500 g`, `2 kg`, `1 L`).
  - Log exact prices per item or mark items as **In Bill**; finishing a checklist prompts once per category that contains In-Bill items and deducts totals cleanly.
  - Filter by category or purchase status, search items, and sort (`Newest`, `Price Low → High`, `Price High → Low`, `Alphabetical`).
- **History & Calendar View**: Browse completed trips on an interactive monthly calendar, inspect full item & payment breakdowns, or review the complete purchased-items log.
- **Collaboration & Workspaces**:
  - Each user gets a unique `SK-XXXXXX` ID.
  - Send connection invites, approve/reject requests directly from the **Notifications** modal, and switch between your own workspace and connected collaborators' workspaces.
  - Granular permissions per connection (`Full Access`, `Create Checklists`, `Add/Edit Items`, `Purchase Items`, `View History`).
- **Authentication & SMTP Email OTP**:
  - Sign up with compulsory 6-digit SMTP email OTP verification.
  - Sign in with email, User ID (`SK-...`), or phone + password (with password visibility toggle and country-flag phone picker).
  - Forgot-password recovery via 6-digit SMTP email OTP.
- **UI & Theming**:
  - Light and Dark themes with high-contrast glass cards, edge-to-edge home hero banner, bottom dock navigation, startup splash animation, and custom centered icons.

---

## Tech Stack

- **Mobile / Web Client**: Expo SDK 58 (`~58.1.1`), React Native `0.88.1`, React `19.3`, Expo Router, React Native Reanimated, `expo-image`, `expo-secure-store`, `expo-image-picker`, Axios
- **Backend API (`server/`)**: Node.js (ESM), Express `4.x`, Mongoose `8.x` (MongoDB Atlas), `bcryptjs`, `jsonwebtoken`, `nodemailer`

---

## Project Structure

```text
purchase_app/
├── assets/images/          # App logo, hero/auth backgrounds, GPay mark, centered PNG icons
├── server/
│   ├── src/
│   │   ├── index.js        # Express server, security headers, NoSQL sanitizer, MongoDB Atlas retry
│   │   ├── middleware/     # HS256 JWT verification middleware
│   │   ├── models/         # Mongoose schemas (User, OtpCode, Checklist, Connection)
│   │   ├── routes/         # /api/auth, /api/checklists, /api/connections
│   │   └── utils/          # Pooled Nodemailer SMTP transporter & OTP email templates
│   └── package.json
├── src/
│   ├── app/                # Expo Router screens (_layout.tsx, index.tsx, checklist.tsx, history.tsx)
│   ├── components/         # UI components, AuthScreen, MenuDrawer, Checklist & History modals
│   ├── constants/          # Light & dark themes, typography, radii, shadows
│   ├── context/            # AuthContext, ChecklistContext, ThemeContext
│   ├── hooks/              # use-theme hook
│   ├── services/           # Axios API client with host auto-detection
│   ├── types/              # TypeScript domain models
│   └── utils/              # Secure token storage & checklist calculation helpers
├── app.json
└── package.json
```

---

## Setup & Running Locally

### 1. Install Dependencies

Root Expo app:

```bash
npm install
```

Backend API server:

```bash
cd server
npm install
```

### 2. Configure Backend Environment (`server/.env`)

Create `server/.env` (ignored by git):

```env
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-url>/sk_purchase_app?retryWrites=true&w=majority
JWT_SECRET=<your-long-random-jwt-secret>
PORT=4000

# SMTP Email OTP (Gmail App Password example)
# Leave SMTP_USER and SMTP_PASS empty to fall back to Ethereal test email previews.
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=your-sender@gmail.com
SMTP_PASS=your-16-char-app-password
SMTP_FROM="GCP-2.0" <your-sender@gmail.com>
```

> Make sure your current IP address (or `0.0.0.0/0` for development) is allowed under **MongoDB Atlas → Network Access**.

### 3. Start the Backend API Server

```bash
cd server
npm start
```

Check health status:

```bash
curl http://127.0.0.1:4000/api/health
```

### 4. Start the Expo Client

From the project root:

```bash
npx expo start
```

- **Android device over USB**: Forward Metro and API ports before opening in Expo Go:

  ```bash
  adb reverse tcp:8081 tcp:8081
  adb reverse tcp:4000 tcp:4000
  ```

- **Custom API URL (optional)**: Set `EXPO_PUBLIC_API_URL` if hosting the backend remotely. Otherwise, the client automatically tries `127.0.0.1:4000`, `localhost:4000`, your Metro LAN IP on port `4000`, and `10.0.2.2:4000` (Android emulator).

---

## Deploying Backend to Render

A `render.yaml` Blueprint is included at the repository root:

1. Push the repository to GitHub (make sure `server/.env` is **not** committed).
2. In **Render → New + → Web Service** (or **Blueprint**), connect your repo and set:
   - **Root Directory**: `server` *(critical — do not leave blank, otherwise Render runs the root Expo package and runs out of memory)*
   - **Build Command**: `npm install`
   - **Start Command**: `npm start` *(runs `node --max-old-space-size=384 src/index.js`)*
   - **Health Check Path**: `/api/health`
3. Add Environment Variables (`MONGODB_URI`, `JWT_SECRET`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `NODE_OPTIONS=--max-old-space-size=384`).
4. In MongoDB Atlas **Network Access**, allow `0.0.0.0/0` so Render servers can connect.
5. Set `EXPO_PUBLIC_API_URL=https://<your-render-service>.onrender.com` before building the APK.

---

## Security & Performance Highlights

- **Password & OTP Security**: Passwords hashed with `bcryptjs` (cost 12); OTPs stored as salted HMAC-SHA256 digests and verified with `crypto.timingSafeEqual`.
- **Token & Storage**: `HS256` JWT tokens stored on-device using `expo-secure-store` (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`).
- **API Hardening**: Sliding-window rate limiting on auth/OTP endpoints, recursive `$`-key stripping to prevent NoSQL operator injection, and HTTP security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`).
- **Query & UI Performance**: Lean MongoDB queries with compound indexes, pooled SMTP connections, batched `/api/checklists/bulk-sync`, memoized list cards, `FlatList` virtualization tuning, and debounced local caching.

---

## Verification Commands

```bash
# TypeScript check
npx tsc --noEmit

# Production Android bundle check
npx expo export --platform android

# Lint
npx expo lint
```
