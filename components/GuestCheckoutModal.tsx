import CustomButton from "@/components/ui/CustomButton";
import { Colors } from "@/constants/Colors";
import { heightToDp, widthToDp } from "@/constants/Responsive";
import { useColorScheme } from "@/hooks/useColorScheme";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useEffect, useRef } from "react";
import {
  Animated,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

interface GuestCheckoutModalProps {
  visible: boolean;
  onClose: () => void;
}

export default function GuestCheckoutModal({
  visible,
  onClose,
}: GuestCheckoutModalProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const scale = useRef(new Animated.Value(0.92)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      scale.setValue(0.92);
      opacity.setValue(0);
      Animated.parallel([
        Animated.spring(scale, {
          toValue: 1,
          friction: 8,
          tension: 80,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 180,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible, opacity, scale]);

  const goLogin = () => {
    onClose();
    router.push("/onboarding/login");
  };

  const goSignup = () => {
    onClose();
    router.push({
      pathname: "/onboarding/login",
      params: { mode: "signup" },
    });
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={styles.sheet}
          onPress={(e) => e.stopPropagation()}
          accessible={false}
        >
        <Animated.View
          style={[
            styles.card,
            {
              backgroundColor: colors.background,
              opacity,
              transform: [{ scale }],
            },
          ]}
        >
          <View
            style={[
              styles.iconWrap,
              { backgroundColor: `${colors.primary}14` },
            ]}
          >
            <Ionicons
              name="lock-closed"
              size={widthToDp(8)}
              color={colors.primary}
            />
          </View>

          <Text style={[styles.title, { color: colors.darkText }]}>
            Log in now to continue
          </Text>
          <Text style={[styles.message, { color: colors.secondaryText }]}>
            You need an account to checkout. Log in or sign up to place your
            order — your cart will still be here when you return.
          </Text>

          <CustomButton
            title="Log in now"
            variant="primary"
            onPress={goLogin}
            containerStyle={styles.actionButton}
            textStyle={styles.actionLabel}
          />
          <CustomButton
            title="Sign up"
            variant="outline"
            onPress={goSignup}
            containerStyle={[
              styles.actionButton,
              styles.outlineButton,
              { borderColor: colors.primary, backgroundColor: colors.background },
            ]}
            textStyle={[styles.actionLabel, { color: colors.primary }]}
          />
          <Pressable onPress={onClose} hitSlop={10} style={styles.cancelWrap}>
            <Text style={[styles.cancelText, { color: colors.secondaryText }]}>
              Not now
            </Text>
          </Pressable>
        </Animated.View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(18, 24, 22, 0.55)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: widthToDp(7),
  },
  sheet: {
    width: "100%",
    maxWidth: 400,
    alignItems: "stretch",
  },
  card: {
    width: "100%",
    alignItems: "stretch",
    borderRadius: 24,
    paddingHorizontal: widthToDp(6.4),
    paddingTop: heightToDp(3.6),
    paddingBottom: heightToDp(2.4),
    shadowColor: "#115740",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 12,
    zIndex: 2,
  },
  iconWrap: {
    width: widthToDp(16),
    height: widthToDp(16),
    borderRadius: widthToDp(8),
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    marginBottom: heightToDp(2),
  },
  title: {
    fontSize: widthToDp(5.6),
    fontWeight: "700",
    textAlign: "center",
    fontFamily: "Poppins-Bold",
    marginBottom: heightToDp(1),
  },
  message: {
    fontSize: widthToDp(3.7),
    lineHeight: widthToDp(5.4),
    textAlign: "center",
    fontFamily: "Poppins-Medium",
    marginBottom: heightToDp(2.8),
  },
  actionButton: {
    alignSelf: "stretch",
    width: "100%",
    height: heightToDp(6),
    minHeight: 48,
    paddingVertical: 0,
    paddingHorizontal: widthToDp(4),
    borderRadius: 12,
    marginBottom: heightToDp(1.2),
  },
  outlineButton: {
    marginBottom: 0,
    borderWidth: 1.5,
  },
  actionLabel: {
    fontFamily: "Poppins",
    fontWeight: "700",
    fontSize: widthToDp(4),
    lineHeight: widthToDp(5.2),
    textAlign: "center",
  },
  cancelWrap: {
    alignItems: "center",
    paddingTop: heightToDp(1.6),
    paddingBottom: heightToDp(0.4),
  },
  cancelText: {
    fontSize: widthToDp(3.7),
    fontWeight: "600",
    fontFamily: "Poppins-Medium",
  },
});
