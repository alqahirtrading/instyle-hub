import { Image } from "expo-image";
import React from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { imagePath } from "../../assets/images/imagepath";
import { Colors } from "../../constants/Colors";
import { heightToDp, widthToDp } from "../../constants/Responsive";
import { useColorScheme } from "../../hooks/useColorScheme";
import { ThemedText } from "../ThemedText";
import BackButton from "./BackButton";

interface AccountHeaderProps {
  title: string;
  onBackPress?: () => void;
  onNotificationPress?: () => void;
  hidebackbutton?: boolean;
}

export default function AccountHeader({
  title,
  onBackPress,
  onNotificationPress,
  hidebackbutton,
}: AccountHeaderProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  return (
    <View style={styles.container}>
      <View style={styles.leftSection}>
        {!hidebackbutton && (
          <BackButton
            onPress={onBackPress}
            size="medium"
            containerStyle={styles.backButton}
          />
        )}
      </View>

      <View style={styles.centerSection}>
        <ThemedText style={[styles.title, { color: colors.darkText }]}>
          {title}
        </ThemedText>
      </View>

      <View style={styles.rightSection}>
        <TouchableOpacity
          style={styles.notificationButton}
          onPress={onNotificationPress}
          activeOpacity={0.7}
        >
          <Image
            source={imagePath.notificationIcon}
            style={styles.notificationIcon}
            contentFit="contain"
          />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: widthToDp(5),
    paddingVertical: heightToDp(1.5),
    height: heightToDp(11),
  },
  leftSection: {
    flex: 1,
    alignItems: "flex-start",
  },
  centerSection: {
    flex: 2,
    alignItems: "center",
  },
  rightSection: {
    flex: 1,
    alignItems: "flex-end",
  },
  backButton: {
    backgroundColor: "transparent",
  },
  title: {
    fontSize: widthToDp(6),
    fontWeight: "700",
    textAlign: "center",
  },
  notificationButton: {
    width: widthToDp(6),
    height: widthToDp(6),
    alignItems: "center",
    justifyContent: "center",
  },
  notificationIcon: {
    width: widthToDp(5),
    height: widthToDp(5),
  },
});
