/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://reactnativeunistyles.vercel.app), etc.
 */

const tintColorLight = "#0a7ea4";
const tintColorDark = "#fff";

export const Colors = {
  light: {
    primary: "#115740",
    primaryLight: "#1157403B",
    text: "#11181C",
    background: "#fff",
    tint: tintColorLight,
    icon: "#687076",
    tabIconDefault: "#687076",
    tabIconSelected: tintColorLight,
    // Additional colors from Figma design
    secondaryText: "#68656E",
    darkText: "#323135",
    buttonText: "#FBFBFC",
    accent: "#E4AC24",
    gray: "#EBEBEB",
    darkGray: "#263238",
    lightGray: "#DBDBDB",
    veryLightGray: "#C7C7C7",
    mediumGray: "#455A64",
    lightAccent: "#F7A9A0",
    darkAccent: "#37474F",
    backButton: "#ECECEC",
    // Login screen specific colors
    placeholderText: "#A7A5AF",
    borderColor: "#A7A5AF",
    socialButtonBorder: "#DAE2FF",
    dividerColor: "#CECDD4",
    danger: "#DE1135",
    dividerText: "#938F9C",
    // Password strength validation colors
    success: "#4CAF50",
    warning: "#FF9800",
    error: "#F44336",
  },
  dark: {
    primary: "#115740",
    primaryLight: "#1157403B",
    text: "#ECEDEE",
    background: "#151718",
    tint: tintColorDark,
    icon: "#9BA1A6",
    tabIconDefault: "#9BA1A6",
    tabIconSelected: tintColorDark,
    backButton: "#ECECEC",

    // Additional colors from Figma design
    secondaryText: "#68656E",
    darkText: "#323135",
    buttonText: "#FBFBFC",
    accent: "#E4AC24",
    gray: "#EBEBEB",
    darkGray: "#263238",
    lightGray: "#DBDBDB",
    veryLightGray: "#C7C7C7",
    mediumGray: "#455A64",
    lightAccent: "#F7A9A0",
    darkAccent: "#37474F",
    // Login screen specific colors
    placeholderText: "#A7A5AF",
    borderColor: "#A7A5AF",
    socialButtonBorder: "#DAE2FF",
    dividerColor: "#CECDD4",
    dividerText: "#938F9C",
    danger: "#DE1135",
    // Password strength validation colors
    success: "#4CAF50",
    warning: "#FF9800",
    error: "#F44336",
  },
};
