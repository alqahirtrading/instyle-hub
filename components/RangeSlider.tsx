import React, { useCallback, useEffect, useState } from "react";
import {
  Dimensions,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { useColorScheme } from "../hooks/useColorScheme";

interface RangeSliderProps {
  min: number;
  max: number;
  step?: number;
  lowValue: number;
  highValue: number;
  onValueChange: (low: number, high: number) => void;
  width?: number;
  height?: number;
  trackColor?: string;
  selectedTrackColor?: string;
  thumbColor?: string;
  thumbSize?: number;
  showLabels?: boolean;
  labelStyle?: any;
  disabled?: boolean;
}

const { width: screenWidth } = Dimensions.get("window");

export default function RangeSlider({
  min,
  max,
  step = 1,
  lowValue,
  highValue,
  onValueChange,
  width = screenWidth - widthToDp(10.67),
  height = 4,
  trackColor = "#E5E5E5",
  selectedTrackColor = "#FF9800",
  thumbColor = "#FF9800",
  thumbSize = 20,
  showLabels = true,
  labelStyle,
  disabled = false,
}: RangeSliderProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  // Local state to manage slider values
  const [localLowValue, setLocalLowValue] = useState(lowValue);
  const [localHighValue, setLocalHighValue] = useState(highValue);
  const [activeSlider, setActiveSlider] = useState<"low" | "high">("low");

  // Update local state when props change
  useEffect(() => {
    setLocalLowValue(lowValue);
    setLocalHighValue(highValue);
  }, [lowValue, highValue]);

  const formatValue = (value: number) => {
    return value.toFixed(0);
  };

  // Handle track press to set values
  const handleTrackPress = useCallback(
    (event: any) => {
      if (disabled) return;

      const touchX = event.nativeEvent.locationX;
      const containerWidth = width;
      const percentage = touchX / containerWidth;
      const newValue = min + percentage * (max - min);
      const steppedValue = Math.round(newValue / step) * step;
      const clampedValue = Math.max(min, Math.min(steppedValue, max));

      if (activeSlider === "low") {
        const newLowValue = Math.min(clampedValue, localHighValue - step);
        setLocalLowValue(newLowValue);
        onValueChange(newLowValue, localHighValue);
      } else {
        const newHighValue = Math.max(clampedValue, localLowValue + step);
        setLocalHighValue(newHighValue);
        onValueChange(localLowValue, newHighValue);
      }
    },
    [
      disabled,
      width,
      min,
      max,
      step,
      activeSlider,
      localLowValue,
      localHighValue,
      onValueChange,
    ]
  );

  // Calculate positions for visual indicators
  const lowPosition = ((localLowValue - min) / (max - min)) * 100;
  const highPosition = ((localHighValue - min) / (max - min)) * 100;
  const selectedWidth = highPosition - lowPosition;

  return (
    <View style={[styles.container, { width }]}>
      {showLabels && (
        <View style={styles.labelsContainer}>
          <Text style={[styles.label, labelStyle, { color: colors.darkText }]}>
            {formatValue(localLowValue)}
          </Text>
          <Text style={[styles.label, labelStyle, { color: colors.darkText }]}>
            {formatValue(localHighValue)}
          </Text>
        </View>
      )}

      <View style={[styles.trackContainer, { height }]}>
        {/* Background track */}
        <View
          style={[
            styles.backgroundTrack,
            { backgroundColor: trackColor, height },
          ]}
        />

        {/* Selected range track */}
        <View
          style={[
            styles.selectedTrack,
            {
              backgroundColor: selectedTrackColor,
              height,
              left: `${lowPosition}%`,
              width: `${selectedWidth}%`,
            },
          ]}
        />

        {/* Low value thumb */}
        <TouchableOpacity
          style={[
            styles.thumb,
            {
              backgroundColor: activeSlider === "low" ? thumbColor : "#999",
              width: thumbSize,
              height: thumbSize,
              left: `${lowPosition}%`,
              marginLeft: -thumbSize / 2,
            },
          ]}
          onPress={() => setActiveSlider("low")}
          activeOpacity={0.8}
        />

        {/* High value thumb */}
        <TouchableOpacity
          style={[
            styles.thumb,
            {
              backgroundColor: activeSlider === "high" ? thumbColor : "#999",
              width: thumbSize,
              height: thumbSize,
              left: `${highPosition}%`,
              marginLeft: -thumbSize / 2,
            },
          ]}
          onPress={() => setActiveSlider("high")}
          activeOpacity={0.8}
        />

        {/* Clickable track */}
        <TouchableOpacity
          style={styles.clickableTrack}
          onPress={handleTrackPress}
          activeOpacity={1}
        />
      </View>

      {/* Instructions */}
      <Text style={[styles.instruction, { color: colors.secondaryText }]}>
        Tap {activeSlider === "low" ? "left" : "right"} thumb, then tap track to
        set value
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
  },
  labelsContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
    marginBottom: heightToDp(1),
  },
  label: {
    fontSize: widthToDp(3.73),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  trackContainer: {
    position: "relative",
    width: "100%",
    justifyContent: "center",
  },
  backgroundTrack: {
    position: "absolute",
    width: "100%",
    borderRadius: 2,
    zIndex: 0,
  },
  selectedTrack: {
    position: "absolute",
    borderRadius: 2,
    zIndex: 0,
  },
  thumb: {
    position: "absolute",
    borderRadius: 10,
    zIndex: 2,
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  clickableTrack: {
    position: "absolute",
    width: "100%",
    height: 40,
    zIndex: 1,
  },
  instruction: {
    fontSize: widthToDp(3.2),
    marginTop: heightToDp(1),
    textAlign: "center",
    fontFamily: "Poppins",
  },
});
