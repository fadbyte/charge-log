# Charge Log Mobile v1.0

Native iPhone and Android apps wrap the same Charge Log web app. Sessions still stay on the phone. Store builds come from GitHub Actions, so a Mac is not required.

| | |
| --- | --- |
| App name | Charge Log |
| App ID | `com.fadbyte.chargelog` |
| Privacy | https://fadbyte.github.io/charge-log/privacy.html |
| Support | https://fadbyte.github.io/charge-log/support.html |
| Web app | https://fadbyte.github.io/charge-log/ |

## Enrol

1. **Apple Developer** — [developer.apple.com](https://developer.apple.com/programs/) · US$99/year. Create an App ID for `com.fadbyte.chargelog`, then an App Store Connect app named Charge Log.
2. **Google Play** — [play.google.com/console](https://play.google.com/console) · US$25 one-time. New personal accounts must run a closed test with at least 12 testers for 14 days before production.

Use the Privacy and Support URLs above in both store listings.

## GitHub Secrets

Repository → Settings → Secrets and variables → Actions.

**Android** (optional; without these, CI still builds an unsigned `.aab`):

- `ANDROID_KEYSTORE_BASE64` — `base64 -w0 release.keystore`
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`

**iOS / TestFlight** (needed only to sign and upload):

- `ASC_KEY_ID` — App Store Connect API key id
- `ASC_ISSUER_ID` — issuer id
- `ASC_KEY_P8_BASE64` — `base64 -w0 AuthKey_XXXX.p8`
- `IOS_CERT_P12_BASE64` — `base64 -w0 dist.p12`
- `IOS_CERT_PASSWORD`
- `IOS_PROVISIONING_PROFILE_BASE64` — `base64 -w0 ChargeLog.mobileprovision`
- `APPLE_TEAM_ID`

On macOS use `base64 -i file` instead of `base64 -w0`.

## Store builds from GitHub Actions

1. Open **Actions**.
2. **Mobile Android** → Run workflow. Download the `.aab` artifact and upload it in Play Console.
3. **Mobile iOS** → Run workflow. Pull requests only compile. A manual run with the iOS secrets set signs an `.ipa` and uploads it to TestFlight.

The web app still deploys from `main` through the existing GitHub Pages workflow. `npm run build` is unchanged. Native packages use `npm run build:native`.
