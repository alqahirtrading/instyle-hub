module.exports = {
  expo: {
    name: "Instyle Hub",
    slug: "instyle-hub",
    // Keep in sync with iOS CFBundleShortVersionString.
    version: "1.0.36",
    extra: {
      eas: {
        projectId: "your-project-id-here",
      },
    },
    orientation: "portrait",
    icon: "./assets/images/icon.png",
    scheme: "instylehub",
    userInterfaceStyle: "light",
    newArchEnabled: false,
    ios: {
      supportsTablet: true,
      bundleIdentifier: "com.instylehub",
      infoPlist: {
        UIBackgroundModes: ["remote-notification"],
      },
    },
    android: {
      adaptiveIcon: {
        foregroundImage: "./assets/images/adaptive-icon.png",
        backgroundColor: "#115740",
      },
      edgeToEdgeEnabled: true,
      package: "com.qahir.instylehub",
      googleServicesFile: "./google-services.json",
      intentFilters: [
        {
          action: "VIEW",
          autoVerify: true,
          data: [
            {
              scheme: "instylehub",
            },
          ],
          category: ["BROWSABLE", "DEFAULT"],
        },
      ],
      config: {
        googleMaps: {
          apiKey: "AIzaSyC63tG08bXbqeWXWcMROK86zzfrxHaPc3Q",
        },
      },
    },
    web: {
      bundler: "metro",
      output: "static",
      favicon: "./assets/images/favicon.png",
    },
    plugins: [
      "expo-router",
      [
        "expo-splash-screen",
        {
          image: "./assets/images/splash-icon-expo.png",
          imageWidth: 200,
          resizeMode: "contain",
          backgroundColor: "#fff",
        },
      ],
      [
        "expo-notifications",
        {
          icon: "./assets/images/notification-icon.png",
          color: "#115740",
          defaultChannel: "default",
        },
      ],
      [
        "onesignal-expo-plugin",
        {
          mode: "development",
        },
      ],
      [
        "react-native-voicekit",
        {
          speechRecognitionPermission:
            "Allow Instyle Hub to transcribe your speech to text",
          microphonePermission: "Allow Instyle Hub to access the microphone",
        },
      ],
      "expo-apple-authentication",
      "./plugins/withIosGoogleModularHeaders.js",
    ],
    experiments: {
      typedRoutes: true,
    },
  },
};
