# My GP Notes (Android)

Offline GP appointment planner. Plain HTML in `www/`, wrapped with Capacitor. Package: `uk.co.taylortailored.gpnotes`. Version 1.0.0 (versionCode 1).

All notes stay on the phone (localStorage). No network permission, no accounts, no analytics.

Native extras: `GpPrintPlugin.java` (Android print / Save as PDF) and a shim in `www/index.html` that sends "download" files through the Android share sheet.

## Build
Push to a new private GitHub repo, add the same four secrets as the main app (`TT_KEYSTORE_BASE64`, `TT_KEYSTORE_PASSWORD`, `TT_KEY_ALIAS`, `TT_KEY_PASSWORD`), run the "Android" workflow, download `my-gp-notes-play-bundle` (signed .aab) and `my-gp-notes-test-apk`.
Never commit the keystore.

Local: Node 24, `npm install`, `npx cap sync android`.
