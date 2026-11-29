# Edu AI — Android Install & Android Studio Guide

Edu AI supports **two seamless Android delivery paths** while keeping iOS Safari Web App readiness for later native iOS expansion:

---

## 1. Direct Phone Install (PWA / Chrome WebAPK) — Zero Store Review Needed

1. Open the deployed Edu AI URL (`https://myeduai.vercel.app` or your live app URL) in **Google Chrome** on Android.
2. Tap **Install App** in the top navigation bar or Sidebar, **or** tap Chrome's menu (`⋮`) → **Install app**.
3. Android installs **Edu AI** onto the home screen and app drawer with full-screen standalone display, offline textbook caching (IndexedDB + Workbox), and launcher shortcuts (**Open Library**, **Ask Sage AI**).

> **Note:** If you are viewing the app inside an embedded preview frame (`iframe`), browsers suppress the automatic install prompt—tap **Open** / copy the direct URL into Chrome on your Android phone.

---

## 2. Android Studio Native Container (`/android` via Capacitor)

A full Gradle Android Studio project lives in `/android/` with package ID `io.supabase.eduai`.

### Prerequisites on Your Workstation
- **Android Studio** (with Android SDK Platform 35, Build-Tools, and Platform-Tools / `adb`)
- **JDK 17+** (`JAVA_HOME` configured)
- **Node.js 20+**

### Open & Build in Android Studio

```bash
# 1. Build the latest web app & sync assets/plugins into /android
npm run android:sync

# 2. Open /android directly in Android Studio
npm run android:open
```

Inside **Android Studio**:
- **Run on USB / Wireless Android Phone**: Select your connected device in the toolbar and click **Run (`▶`)**.
- **Generate Shareable Debug APK**: Go to **Build → Build Bundle(s) / APK(s) → Build APK(s)** (or run `npm run android:apk`).
  - Output APK path: `android/app/build/outputs/apk/debug/app-debug.apk`
- **Generate Play Store Release Bundle (`.aab`)**: Configure `android/keystore.properties` (see `android/keystore.properties.example`) and run **Build → Generate Signed Bundle / APK** or `npm run android:aab`.

### Setting Up `ANDROID_PACKAGE_NAME`, `ANDROID_SHA256_FINGERPRINT`, and `ANDROID_APK_URL`

1. **`ANDROID_PACKAGE_NAME`**:
   - Already defaults to `io.supabase.eduai` (matching `capacitor.config.ts` and `android/app/build.gradle`).
   - Set `ANDROID_PACKAGE_NAME=io.supabase.eduai` in your Vercel / AI Studio Environment Variables.

2. **`ANDROID_SHA256_FINGERPRINT`**:
   - **If building a debug APK in Android Studio / CLI**: run `./gradlew signingReport` inside `android/` (or `keytool -list -v -keystore ~/.android/debug.keystore -alias androiddebugkey -storepass android`) and copy the `SHA256:` hex fingerprint (format: `AA:BB:CC:...`).
   - **If publishing via Google Play Console**: open **Setup → App signing → App signing key certificate** and copy the **SHA-256 certificate fingerprint**.
   - Set `ANDROID_SHA256_FINGERPRINT=<your-sha256>` in Vercel / AI Studio Environment Variables. Your app automatically serves it at `/.well-known/assetlinks.json`.

3. **`ANDROID_APK_URL`**:
   - Build your APK in Android Studio (**Build → Build APK(s)**), or trigger the **Build Android APK** workflow in GitHub Actions (`.github/workflows/android-apk.yml`).
   - Either:
     - Upload the `.apk` to GitHub Releases / Backblaze B2 (public/signed download link) / Supabase Storage and set `ANDROID_APK_URL=https://.../eduai-android.apk`, **or**
     - Copy the built APK into `public/downloads/eduai-android.apk` in your repo (which `/api/android/apk` serves automatically).

---

## 3. Flutter Native Android Setup (`/mobile`)

If you also build the Flutter companion app in `/mobile/`:

```bash
./scripts/setup-android-studio.sh --flutter
```

That initializes `/mobile/android/` (when Flutter SDK is installed) and preserves the Supabase OAuth deep-link callback `io.supabase.eduai://login-callback`.
