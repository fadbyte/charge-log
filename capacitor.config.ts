import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.fadbyte.chargelog",
  appName: "Charge Log",
  webDir: "dist-native",
  backgroundColor: "#FFFFFF",
  ios: {
    contentInset: "never",
    preferredContentMode: "mobile",
    backgroundColor: "#FFFFFF",
  },
  android: {
    backgroundColor: "#FFFFFF",
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      launchShowDuration: 400,
      backgroundColor: "#FFFFFF",
      showSpinner: false,
    },
    StatusBar: {
      overlaysWebView: true,
      style: "LIGHT",
      backgroundColor: "#FFFFFF",
    },
  },
};

export default config;
