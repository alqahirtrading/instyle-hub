import React from "react";
import {
  Animated,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Colors } from "../../constants/Colors";
import { heightToDp, widthToDp } from "../../constants/Responsive";
import { useColorScheme } from "../../hooks/useColorScheme";

interface SegmentedControlProps {
  segments: string[];
  selectedIndex: number;
  onSegmentPress: (index: number) => void;
  containerStyle?: any;
}

export default function SegmentedControl({
  segments,
  selectedIndex,
  onSegmentPress,
  containerStyle,
}: SegmentedControlProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  const animatedValue = React.useRef(new Animated.Value(selectedIndex)).current;

  React.useEffect(() => {
    Animated.spring(animatedValue, {
      toValue: selectedIndex,
      useNativeDriver: false,
      tension: 100,
      friction: 8,
    }).start();
  }, [selectedIndex, animatedValue]);

  const segmentWidth = 100 / segments.length;

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.lightBackground },
        containerStyle,
      ]}
    >
      {/* Background indicator */}
      <Animated.View
        style={[
          styles.indicator,
          {
            backgroundColor: colors.primary,
            width: `${segmentWidth}%`,
            left: animatedValue.interpolate({
              inputRange: [0, segments.length - 1],
              outputRange: ["0%", `${(segments.length - 1) * segmentWidth}%`],
              extrapolate: "clamp",
            }),
          },
        ]}
      />

      {/* Segments */}
      {segments.map((segment, index) => (
        <TouchableOpacity
          key={index}
          style={styles.segment}
          onPress={() => onSegmentPress(index)}
          activeOpacity={0.7}
        >
          <Text
            style={[
              styles.segmentText,
              {
                color:
                  selectedIndex === index ? colors.buttonText : colors.darkText,
                fontWeight: selectedIndex === index ? "600" : "500",
              },
            ]}
          >
            {segment}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    borderRadius: 8,
    padding: 4,
    backgroundColor: "#F5F5F5",
    position: "relative",
    marginBottom: heightToDp(2), // 16px
  },
  indicator: {
    position: "absolute",
    top: 4,
    bottom: 4,
    borderRadius: 6,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  segment: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: heightToDp(1.25), // 10px
    paddingHorizontal: widthToDp(2.67), // 10px
    zIndex: 1,
  },
  segmentText: {
    fontSize: widthToDp(4), // 15px
    fontFamily: "Poppins",
    // lineHeight: 20,
    textAlign: "center",
  },
});
