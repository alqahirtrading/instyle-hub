import { Colors } from "@/constants/Colors";
import { heightToDp, widthToDp } from "@/constants/Responsive";
import { useColorScheme } from "@/hooks/useColorScheme";
import { goBackWithinApp } from "@/src/utils/goBackWithinApp";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import React, { useCallback, useLayoutEffect, useRef, useState } from "react";
import { Modal, StyleSheet, Text, TouchableOpacity, View } from "react-native";

interface UrgentAreaNoticeProps {
  visible: boolean;
}

export default function UrgentAreaNotice({ visible }: UrgentAreaNoticeProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const [leaving, setLeaving] = useState(false);
  const leaveTarget = useRef<"mall" | "location" | null>(null);
  const presented = visible && !leaving;

  useFocusEffect(
    useCallback(() => {
      leaveTarget.current = null;
      setLeaving(false);
    }, []),
  );

  const changeLocation = () => {
    leaveTarget.current = "location";
    setLeaving(true);
    router.push("/selectLocation");
  };

  const goToMall = () => {
    leaveTarget.current = "mall";
    setLeaving(true);
  };

  useLayoutEffect(() => {
    if (!leaving || leaveTarget.current !== "mall") return;
    // The dialog is already gone. Pop the urgent screen with no transition
    // instead of replacing the tab navigator, which rebuilds home.
    goBackWithinApp();
  }, [leaving]);

  return (
    <Modal
      visible={presented}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={goToMall}
    >
      <TouchableOpacity activeOpacity={1} style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={[styles.card, { backgroundColor: colors.background }]}>
            <View
              style={[styles.iconWrap, { backgroundColor: `${colors.primary}14` }]}
            >
              <Ionicons
                name="location-outline"
                size={widthToDp(7)}
                color={colors.primary}
              />
            </View>
            <Text style={[styles.title, { color: colors.darkText }]}>
              Change Location
            </Text>
            <Text style={[styles.message, { color: colors.secondaryText }]}>
              Urgent Delivery isn&apos;t available at your address. Update your
              location pin code or continue shopping from Instyle Mall.
            </Text>
            <TouchableOpacity
              activeOpacity={0.55}
              delayPressIn={0}
              onPress={changeLocation}
              style={[
                styles.actionButton,
                styles.firstButton,
                styles.outlineButton,
                { borderColor: colors.primary },
              ]}
            >
              <Text style={[styles.buttonLabel, { color: colors.primary }]}>
                Change Location
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.55}
              delayPressIn={0}
              onPress={goToMall}
              style={[styles.actionButton, { backgroundColor: colors.primary }]}
            >
              <Text style={[styles.buttonLabel, { color: colors.buttonText }]}>
                Instyle Mall
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(18, 24, 22, 0.55)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: widthToDp(8),
  },
  sheet: {
    width: "100%",
    maxWidth: 360,
  },
  card: {
    borderRadius: 24,
    paddingHorizontal: widthToDp(6),
    paddingTop: heightToDp(3),
    paddingBottom: heightToDp(2.4),
    alignItems: "stretch",
  },
  iconWrap: {
    width: widthToDp(14),
    height: widthToDp(14),
    borderRadius: widthToDp(7),
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    marginBottom: heightToDp(1.6),
  },
  title: {
    fontSize: widthToDp(4.8),
    fontWeight: "700",
    fontFamily: "Poppins",
    textAlign: "center",
    marginBottom: heightToDp(1.2),
  },
  message: {
    fontSize: widthToDp(3.5),
    lineHeight: widthToDp(5.1),
    fontFamily: "Poppins",
    textAlign: "center",
    marginBottom: heightToDp(2.4),
  },
  actionButton: {
    width: "100%",
    height: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  firstButton: {
    marginBottom: heightToDp(1.8),
  },
  outlineButton: {
    backgroundColor: "transparent",
    borderWidth: 1.5,
  },
  buttonLabel: {
    fontFamily: "Poppins",
    fontWeight: "700",
    fontSize: widthToDp(3.7),
    textAlign: "center",
  },
});
