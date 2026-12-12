import React, { useRef } from "react";
import { StyleSheet, TextInput, View, ViewStyle } from "react-native";
import { Colors } from "../../constants/Colors";
import { widthToDp } from "../../constants/Responsive";
import { useColorScheme } from "../../hooks/useColorScheme";

interface OTPInputProps {
  length?: number;
  value: string[];
  onChange: (value: string[]) => void;
  containerStyle?: ViewStyle;
  inputStyle?: any;
  autoFocus?: boolean;
}

export default function OTPInput({
  length = 5,
  value,
  onChange,
  containerStyle,
  inputStyle,
  autoFocus = true,
}: OTPInputProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  const inputRefs = useRef<TextInput[]>([]);

  const handleOtpChange = (text: string, index: number) => {
    const newOtp = [...value];
    newOtp[index] = text;
    onChange(newOtp);

    // Auto-focus next input
    if (text.length === 1 && index < length - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (e: any, index: number) => {
    // Handle backspace to go to previous input
    if (e.nativeEvent.key === "Backspace" && index > 0 && value[index] === "") {
      inputRefs.current[index - 1]?.focus();
    }
  };

  return (
    <View style={[styles.container, containerStyle]}>
      {Array.from({ length }, (_, index) => (
        <TextInput
          key={index}
          ref={(ref) => {
            if (ref) inputRefs.current[index] = ref;
          }}
          style={[
            styles.input,
            {
              borderColor: value[index] ? colors.primary : colors.borderColor,
              backgroundColor: colors.gray,
            },
            inputStyle,
          ]}
          value={value[index]}
          onChangeText={(text) => handleOtpChange(text, index)}
          onKeyPress={(e) => handleKeyPress(e, index)}
          keyboardType="numeric"
          maxLength={1}
          textAlign="center"
          autoFocus={autoFocus && index === 0}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
  },
  input: {
    width: widthToDp(14.93), // 56px
    height: widthToDp(14.93), // 56px
    borderWidth: 2,
    borderRadius: 12,
    fontSize: widthToDp(6.4), // 24px
    fontWeight: "600",
    fontFamily: "Poppins",
    textAlign: "center",
  },
});
