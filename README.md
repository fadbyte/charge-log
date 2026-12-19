# Charge Log

A small installable app for logging what EV charging costs. It runs in the browser, with no account and no server. Sessions stay on the phone.

The public site is [https://fadbyte.github.io/charge-log/](https://fadbyte.github.io/charge-log/). Pushes to `main` publish it with GitHub Pages.

Add a charge from a receipt photo or by hand. Home shows this month, a spend chart, and recent sessions. Insights appear once there is enough to say something useful.

```sh
npm install
npm test
npm run dev
npm run build
npm run preview
```

The iPhone and Android apps are a Capacitor wrapper around this same project. See [MOBILE_RELEASE.md](MOBILE_RELEASE.md). Privacy and support pages live at [privacy.html](https://fadbyte.github.io/charge-log/privacy.html) and [support.html](https://fadbyte.github.io/charge-log/support.html).
