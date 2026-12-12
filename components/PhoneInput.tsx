import React, { forwardRef } from "react";
import { StyleSheet, Text, View, ViewStyle } from "react-native";
import PhoneInputBase from "react-native-phone-number-input";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { useColorScheme } from "../hooks/useColorScheme";

interface PhoneInputProps {
  label?: string;
  value?: string;
  onChangeText?: (text: string) => void;
  onChangeFormattedText?: (text: string) => void;
  error?: string;
  containerStyle?: ViewStyle;
  placeholder?: string;
  defaultCode?: string;
  disabled?: boolean;
}

const PhoneInput = forwardRef<any, PhoneInputProps>((props, ref) => {
  const {
    label,
    value = "",
    onChangeText,
    onChangeFormattedText,
    error,
    containerStyle,
    placeholder = "Enter phone number",
    defaultCode = "IN",
    disabled = false,
  } = props;

  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  return (
    <View style={[styles.container, containerStyle]}>
      {label && (
        <Text style={[styles.label, { color: colors.darkText }]}>{label}</Text>
      )}

      {/* @ts-ignore */}
      <PhoneInputBase
        ref={ref}
        defaultValue={value}
        defaultCode={defaultCode as any}
        layout="first"
        onChangeFormattedText={onChangeFormattedText}
        onChangeText={onChangeText}
        withDarkTheme={colorScheme === "dark"}
        withShadow={false}
        autoFocus={false}
        disabled={disabled}
        placeholder={placeholder}
        containerStyle={[
          styles.phoneInputContainer,
          {
            borderColor: error ? "#FF3B30" : colors.borderColor,
            borderWidth: error ? 1.5 : 1,
            backgroundColor: colors.background,
          },
        ]}
        textContainerStyle={[
          styles.phoneTextContainer,
          {
            backgroundColor: colors.background,
          },
        ]}
        textInputStyle={[
          styles.phoneTextInput,
          {
            color: colors.darkText,
          },
        ]}
        codeTextStyle={[
          styles.phoneCodeText,
          {
            color: colors.darkText,
          },
        ]}
        flagButtonStyle={styles.flagButton}
      />

      {error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
});

PhoneInput.displayName = "PhoneInput";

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
  phoneInputContainer: {
    borderWidth: 1,
    borderRadius: 8,
    width: "100%",
    // height: heightToDp(5.5), // 44px
  },
  phoneTextContainer: {
    borderRadius: 8,
    borderTopLeftRadius: 0,
    borderBottomLeftRadius: 0,
  },
  phoneTextInput: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "400",
    fontFamily: "Poppins",
    // lineHeight: 24,
  },
  phoneCodeText: {
    // fontSize: widthToDp(4.27), // 16px
    fontWeight: "400",
    fontFamily: "Poppins",
    // lineHeight: 24,
  },
  flagButton: {
    borderTopLeftRadius: 8,
    borderBottomLeftRadius: 8,
  },
  errorText: {
    fontSize: widthToDp(3.73), // 14px
    fontWeight: "400",
    fontFamily: "Poppins",
    // lineHeight: 20,
    color: "#FF3B30",
    // marginTop: widthToDp(0.53), // 2px
  },
});

export default PhoneInput;
