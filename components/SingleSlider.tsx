import Slider from "@react-native-community/slider";
import React from "react";
import { Dimensions, StyleSheet, Text, View } from "react-native";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { useColorScheme } from "../hooks/useColorScheme";

interface SingleSliderProps {
  min: number;
  max: number;
  step?: number;
  value: number;
  onValueChange: (value: number) => void;
  width?: number;
  height?: number;
  trackColor?: string;
  selectedTrackColor?: string;
  thumbColor?: string;
  thumbSize?: number;
  showLabel?: boolean;
  label?: string;
  labelStyle?: any;
  disabled?: boolean;
}

const { width: screenWidth } = Dimensions.get("window");

export default function SingleSlider({
  min,
  max,
  step = 1,
  value,
  onValueChange,
  width = screenWidth - widthToDp(10.67), // 40px padding
  height = 4,
  trackColor = "#E5E5E5",
  selectedTrackColor = "#FF9800",
  thumbColor = "#FF9800",
  thumbSize = 12,
  showLabel = true,
  label,
  labelStyle,
  disabled = false,
}: SingleSliderProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  const formatValue = (value: number) => {
    return value.toFixed(0);
  };

  return (
    <View style={[styles.container, { width }]}>
      {showLabel && (
        <Text style={[styles.label, labelStyle, { color: colors.darkText }]}>
          {label || formatValue(value)}
        </Text>
      )}

      <View style={[styles.trackContainer, { height }]}>
        <Slider
          style={styles.slider}
          minimumValue={min}
          maximumValue={max}
          step={step}
          value={value}
          onValueChange={onValueChange}
          minimumTrackTintColor={selectedTrackColor}
          maximumTrackTintColor={trackColor}
          thumbTintColor={thumbColor}
          disabled={disabled}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
  },
  label: {
    fontSize: widthToDp(3.73),
    fontWeight: "500",
    fontFamily: "Poppins",
    marginBottom: heightToDp(1),
  },
  trackContainer: {
    position: "relative",
    width: "100%",
    justifyContent: "center",
  },
  slider: {
    width: "100%",
    height: 40,
  },
});
