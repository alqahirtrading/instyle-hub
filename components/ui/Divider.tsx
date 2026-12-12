import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Colors } from "../../constants/Colors";
import { heightToDp, widthToDp } from "../../constants/Responsive";
import { useColorScheme } from "../../hooks/useColorScheme";

interface DividerProps {
  text?: string;
  containerStyle?: any;
  lineStyle?: any;
  textStyle?: any;
}

export default function Divider({
  text,
  containerStyle,
  lineStyle,
  textStyle,
}: DividerProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  return (
    <View style={[styles.container, containerStyle]}>
      <View
        style={[
          styles.line,
          { backgroundColor: colors.dividerColor },
          lineStyle,
        ]}
      />
      {text && (
        <Text style={[styles.text, { color: colors.dividerText }, textStyle]}>
          {text}
        </Text>
      )}
      <View
        style={[
          styles.line,
          { backgroundColor: colors.dividerColor },
          lineStyle,
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: heightToDp(2), // 16px
  },
  line: {
    flex: 1,
    height: 1,
  },
  text: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "500",
    fontFamily: "Poppins",
    // lineHeight: 24,
    marginHorizontal: widthToDp(2.67), // 10px
  },
});
