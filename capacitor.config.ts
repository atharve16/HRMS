/// <reference types="@capacitor/app" />
/// <reference types="@capacitor/status-bar" />

import type { CapacitorConfig } from "@capacitor/cli";

// Temporary Vercel Preview Deployment for testing the feature branch.
// Switch back to the production URL after the preview changes are merged into main.
const appUrl = "https://hrms-mm6neko6p-atharve-agrawals-projects.vercel.app";
const appHostname = "hrms-mm6neko6p-atharve-agrawals-projects.vercel.app";

const config: CapacitorConfig = {
  appId: "com.peopleflow.hrms",
  appName: "HRMS",
  webDir: "www",
  server: {
    // Load the feature-branch Preview Deployment while validating the Android app.
    url: appUrl,
    hostname: appHostname,
    androidScheme: "https",
    cleartext: false,
    // Vercel may redirect protected preview deployments through its auth domains.
    // Keep those redirects inside the WebView instead of launching Chrome.
    allowNavigation: [appHostname, "*.vercel.app", "vercel.com", "*.vercel.com"],
  },
  plugins: {
    App: {
      // Stage 1 owns back navigation in CapacitorRuntime so the history/root
      // behavior is consistent instead of competing with the default handler.
      disableBackButtonHandler: true,
    },
    StatusBar: {
      // Android 15/16 enforce edge-to-edge and ignore these two legacy layout
      // options. They remain useful for Android 14 and older devices; CSS
      // safe-area insets handle the enforced edge-to-edge path.
      overlaysWebView: false,
      style: "DEFAULT",
      backgroundColor: "#f7f8fa",
    },
    SplashScreen: {
      launchAutoHide: true,
      launchShowDuration: 500,
      backgroundColor: "#f7f8fa",
      showSpinner: false,
    },
  },
};

export default config;
