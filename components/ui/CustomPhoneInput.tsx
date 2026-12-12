import PhoneInput from "@linhnguyen96114/react-native-phone-input";
import React, { useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Colors } from "../../constants/Colors";
import { heightToDp, widthToDp } from "../../constants/Responsive";
import { useColorScheme } from "../../hooks/useColorScheme";

interface CustomPhoneInputProps {
  label?: string;
  value?: string;
  onChangeText?: (text: string) => void;
  onChangePhoneNumber?: (phoneNumber: string) => void;
  error?: string;
  containerStyle?: any;
  placeholder?: string;
}

export default function CustomPhoneInput({
  label,
  value,
  onChangeText,
  onChangePhoneNumber,
  error,
  containerStyle,
  placeholder = "Enter phone number",
}: CustomPhoneInputProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const phoneInputRef = useRef<any>(null);
  const [phoneNumber, setPhoneNumber] = useState(value || "");

  const handlePhoneChange = (text: string) => {
    setPhoneNumber(text);
    onChangeText?.(text);
  };

  const handleFormattedTextChange = (formattedText: string) => {
    // This gives us the full phone number with country code (e.g., "+971501234567")
    onChangePhoneNumber?.(formattedText);
  };

  const handleCountryChange = (country: any) => {
    // Handle country change if needed
    console.log("Country changed to:", country);
  };

  return (
    <View style={[styles.container, containerStyle]}>
      {label && (
        <Text style={[styles.label, { color: colors.darkText }]}>{label}</Text>
      )}
      <View
        style={[
          styles.outerContainer,
          {
            borderColor: error ? colors.error : colors.borderColor,
            borderWidth: error ? 1.5 : 1,
            backgroundColor: colors.background,
          },
        ]}
      >
        <PhoneInput
          ref={phoneInputRef}
          value={phoneNumber}
          onChangeText={handlePhoneChange}
          onChangeFormattedText={handleFormattedTextChange}
          onChangeCountry={handleCountryChange}
          defaultCode="IN"
          placeholder={placeholder}
          textInputProps={{
            keyboardType: "phone-pad",
            autoCorrect: false,
            autoCapitalize: "none",
            placeholderTextColor: colors.placeholderText,
          }}
          containerStyle={styles.phoneInputContainer}
          textContainerStyle={styles.textContainer}
          textInputStyle={[styles.phoneText, { color: colors.darkText }]}
          codeTextStyle={[styles.codeText, { color: colors.darkText }]}
          showCountryCode={true}
          disableArrowIcon={false}
        />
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
  outerContainer: {
    borderRadius: 8,
    minHeight: heightToDp(5.5), // 44px
    paddingHorizontal: widthToDp(4.27), // 16px
    paddingVertical: heightToDp(1.75), // 14px
  },
  phoneInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "transparent",
    borderWidth: 0,
    padding: 0,
    margin: 0,
    minHeight: 44,
  },
  textContainer: {
    flex: 1,
    marginLeft: widthToDp(2.67), // 10px
  },
  phoneText: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "400",
    fontFamily: "Poppins",
    // lineHeight: 24,
    padding: 0,
    margin: 0,
  },
  flagButton: {
    marginRight: widthToDp(2.67), // 10px
    backgroundColor: "transparent",
  },
  countryPickerButton: {
    paddingHorizontal: widthToDp(2.67), // 10px
    paddingVertical: heightToDp(1.33), // 8px
    borderRadius: 6,
  },
  codeText: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "400",
    fontFamily: "Poppins",
    // lineHeight: 24,
    marginRight: widthToDp(2.67), // 10px
  },
  errorText: {
    fontSize: widthToDp(3.73), // 14px
    fontWeight: "400",
    fontFamily: "Poppins",
    color: "#FF3B30",
    marginTop: widthToDp(0.53), // 2px
  },
});
