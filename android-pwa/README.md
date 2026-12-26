# EasyPOS Android download

The APK opens https://www.easy-pos-system.com/app in Android System WebView. Only the EasyPOS HTTPS origin receives the main-frame print and export bridge. External links open separately. On upgrade from the Chrome launcher, sign in again. Keep Android System WebView updated for printing and file exports. Sales require internet access.

## Release

Use JDK 17, Gradle 8.14.3, Node.js and Android SDK 36 with build tools 36.0.0. Set ANDROID_HOME and optionally set GRADLE to the Gradle executable.

Keep easypos.p12 (alias easypos) and store.pass in ~/.easypos-android or EASYPOS_SIGNING_DIR outside the repository. Back up both securely. Updates must use the same signing key and package.

1. Increase versionCode and versionName in build.gradle for a new APK.
2. Run ./android-pwa/release.sh from the website root. It checks the signature and website association before copying the APK to public/downloads.
3. Update the version and filename in app/download/page.tsx and next.config.ts.
4. Verify the public download matches the signed APK. Test installation over the previous release and check that launch opens the shop or login screen.

## Bluetooth thermal printing

Pair a Classic SPP ESC/POS printer in Android Settings. In EasyPOS, open Printer and use Bluetooth setup to grant Nearby Devices access, choose a paired device and enable EasyPOS Bluetooth in Android Printing. Setup is also available from the print service settings. Choose the same paper size in both the web receipt and the Android print dialog. The 58 and 80 mm profiles use 384 and 576 printable dots. Compatibility mode sends smaller raster stripes at a slower pace.

The print service receives system PDF jobs and serializes them. It does not accept print bytes from deep links. Only connection establishment retries automatically. Check the paper before manually retrying a failed job.

Run Gradle testDebugUnitTest and lintRelease before signing. On hardware check both widths, Myanmar text, long receipts, disabled Bluetooth, cancellation and reconnection. Update the APK link in app/download/page.tsx for each new version.
