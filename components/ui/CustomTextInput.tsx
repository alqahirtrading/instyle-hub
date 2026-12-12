import React, { useState } from "react";
import {
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
} from "react-native";
import { Colors } from "../../constants/Colors";
import { heightToDp, widthToDp } from "../../constants/Responsive";
import { useColorScheme } from "../../hooks/useColorScheme";

interface CustomTextInputProps extends TextInputProps {
  label?: string;
  error?: string;
  containerStyle?: any;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  disable?: boolean;
  showPasswordToggle?: boolean;
}

// Simple Eye Icon Component
const EyeIcon = ({
  visible,
  onPress,
  color,
}: {
  visible: boolean;
  onPress: () => void;
  color: string;
}) => (
  <TouchableOpacity onPress={onPress} style={styles.eyeIconContainer}>
    <View style={[styles.eyeIcon, { borderColor: color }]}>
      <View style={[styles.eyeBall, { backgroundColor: color }]} />
      {!visible && (
        <View style={[styles.eyeSlash, { backgroundColor: color }]} />
      )}
    </View>
  </TouchableOpacity>
);

export default function CustomTextInput({
  label,
  error,
  containerStyle,
  leftIcon,
  rightIcon,
  style,
  disable,
  showPasswordToggle = false,
  secureTextEntry,
  ...props
}: CustomTextInputProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const [showPassword, setShowPassword] = useState(false);

  const handleTogglePassword = () => {
    setShowPassword(!showPassword);
  };

  // Determine if this should show password toggle
  const shouldShowPasswordToggle = showPasswordToggle && secureTextEntry;
  const finalSecureTextEntry = shouldShowPasswordToggle
    ? !showPassword
    : secureTextEntry;

  return (
    <View style={[styles.container, containerStyle]}>
      {label && (
        <Text style={[styles.label, { color: colors.darkText }]}>{label}</Text>
      )}
      <View
        style={[
          styles.textInputContainer,
          {
            borderColor: error ? "#FF3B30" : colors.borderColor,
            borderWidth: error ? 1.5 : 1,
          },
        ]}
      >
        {leftIcon && <View style={styles.leftIconContainer}>{leftIcon}</View>}
        <TextInput
          style={[
            styles.textInput,
            { color: colors.darkText },
            leftIcon ? styles.textInputWithLeftIcon : null,
            rightIcon || shouldShowPasswordToggle
              ? styles.textInputWithRightIcon
              : null,
            style,
          ]}
          placeholderTextColor={colors.placeholderText}
          secureTextEntry={finalSecureTextEntry}
          {...props}
          editable={props.editable ?? !disable}
        />
        {shouldShowPasswordToggle && (
          <EyeIcon
            visible={showPassword}
            onPress={handleTogglePassword}
            color={colors.icon}
          />
        )}
        {rightIcon && !shouldShowPasswordToggle && (
          <View style={styles.rightIconContainer}>{rightIcon}</View>
        )}
      </View>
      {error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: heightToDp(3), // 24px
  },
  label: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "500",
    fontFamily: "Poppins",
    // lineHeight: 24,
    marginBottom: widthToDp(1.07), // 4px
  },
  textInputContainer: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: widthToDp(4.27), // 16px
    paddingVertical: heightToDp(1.75), // 14px
    // minHeight: heightToDp(5.5), // 44px
    flexDirection: "row",
    alignItems: "center",
  },
  leftIconContainer: {
    marginRight: widthToDp(2.13), // 8px
  },
  rightIconContainer: {
    marginLeft: widthToDp(2.13), // 8px
  },
  textInputWithLeftIcon: {
    flex: 1,
  },
  textInputWithRightIcon: {
    flex: 1,
  },
  textInput: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "400",
    fontFamily: "Poppins",
    // lineHeight: 24,
    padding: 0,
    width: "80%",
  },
  errorText: {
    fontSize: widthToDp(3.73), // 14px
    fontWeight: "400",
    fontFamily: "Poppins",
    // lineHeight: 20,
    color: "#FF3B30",
    marginTop: widthToDp(0.53), // 2px
  },
  eyeIconContainer: {
    padding: widthToDp(1.07), // 4px
  },
  eyeIcon: {
    width: widthToDp(5.33), // 20px
    height: widthToDp(4), // 15px
    borderWidth: 2,
    borderRadius: widthToDp(2), // 7.5px
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  eyeBall: {
    width: widthToDp(1.6), // 6px
    height: widthToDp(1.6), // 6px
    borderRadius: widthToDp(0.8), // 3px
  },
  eyeSlash: {
    position: "absolute",
    width: widthToDp(6.4), // 24px
    height: 2,
    transform: [{ rotate: "45deg" }],
  },
});
