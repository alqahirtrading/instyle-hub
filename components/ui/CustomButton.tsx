import React from "react";
import {
  ActivityIndicator,
  Pressable,
  PressableProps,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from "react-native";
import { Colors } from "../../constants/Colors";
import { heightToDp, widthToDp } from "../../constants/Responsive";
import { useColorScheme } from "../../hooks/useColorScheme";

interface CustomButtonProps extends PressableProps {
  title: string;
  variant?: "primary" | "secondary" | "outline" | "social" | "danger";
  size?: "small" | "medium" | "large";
  containerStyle?: ViewStyle;
  textStyle?: TextStyle;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  loading?: boolean;
}

export default function CustomButton({
  title,
  variant = "primary",
  size = "medium",
  containerStyle,
  textStyle,
  leftIcon,
  rightIcon,
  loading = false,
  style,
  ...props
}: CustomButtonProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  const getButtonStyle = (): ViewStyle => {
    const baseStyle: ViewStyle = {
      borderRadius: 8,
      alignItems: "center",
      justifyContent: "center",
      flexDirection: "row",
    };

    switch (variant) {
      case "primary":
        return {
          ...baseStyle,
          backgroundColor: colors.primary,
        };
      case "secondary":
        return {
          ...baseStyle,
          backgroundColor: colors.lightAccent,
        };
      case "outline":
        return {
          ...baseStyle,
          backgroundColor: "transparent",
          borderWidth: 1.5,
          borderColor: colors.borderColor,
        };
      case "social":
        return {
          ...baseStyle,
          backgroundColor: "transparent",
          borderWidth: 1.5,
          borderColor: colors.socialButtonBorder,
        };
      case "danger":
        return {
          ...baseStyle,
          backgroundColor: colors.danger,
        };
      default:
        return baseStyle;
    }
  };

  const getTextStyle = (): TextStyle => {
    const baseStyle: TextStyle = {
      fontWeight: "700",
      fontFamily: "Poppins",
      // lineHeight: 24,
    };

    switch (variant) {
      case "primary":
      case "secondary":
        return {
          ...baseStyle,
          color: colors.buttonText,
        };
      case "outline":
      case "social":
        return {
          ...baseStyle,
          color: colors.darkText,
        };
      case "danger":
        return {
          ...baseStyle,
          color: colors.buttonText,
        };
      default:
        return baseStyle;
    }
  };

  const getSizeStyle = (): ViewStyle => {
    switch (size) {
      case "small":
        return {
          paddingVertical: heightToDp(1.25), // 10px
          paddingHorizontal: widthToDp(3.2), // 12px
          minHeight: heightToDp(4.5), // 36px
        };
      case "large":
        return {
          paddingVertical: heightToDp(2.25), // 18px
          paddingHorizontal: widthToDp(5.33), // 20px
          minHeight: heightToDp(6.5), // 52px
        };
      default: // medium
        return {
          paddingVertical: heightToDp(1.75), // 14px
          paddingHorizontal: widthToDp(4.27), // 16px
          minHeight: heightToDp(5.5), // 44px
        };
    }
  };

  const getTextSize = (): number => {
    switch (size) {
      case "small":
        return widthToDp(3.73); // 14px
      case "large":
        return widthToDp(4.8); // 18px
      default: // medium
        return widthToDp(4.27); // 16px
    }
  };

  return (
    <Pressable
      {...props}
      style={({ pressed }) => [
        getButtonStyle(),
        getSizeStyle(),
        containerStyle,
        style as ViewStyle | undefined,
        pressed && !loading && !props.disabled ? styles.pressed : null,
      ]}
      disabled={loading || Boolean(props.disabled)}
      // Respond immediately — nested touchables / opacity delays felt like
      // needing 2+ taps across the app.
      unstable_pressDelay={0}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={
            variant === "primary" ||
            variant === "secondary" ||
            variant === "danger"
              ? colors.buttonText
              : colors.darkText
          }
        />
      ) : (
        <>
          {leftIcon ? <View style={styles.iconContainer}>{leftIcon}</View> : null}
          <Text
            style={[getTextStyle(), { fontSize: getTextSize() }, textStyle]}
          >
            {title}
          </Text>
          {rightIcon ? (
            <View style={styles.iconContainer}>{rightIcon}</View>
          ) : null}
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  iconContainer: {
    marginHorizontal: widthToDp(2.13), // 8px
  },
  pressed: {
    opacity: 0.85,
  },
});
