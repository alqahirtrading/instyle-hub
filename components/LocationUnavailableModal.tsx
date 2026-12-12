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

interface LocationUnavailableModalProps {
  visible: boolean;
  onClose: () => void;
  onGoBack?: () => void;
  title?: string;
  message?: string;
  goBackText?: string;
  continueText?: string;
}

export default function LocationUnavailableModal({
  visible,
  onClose,
  onGoBack,
  title = "Service not available here",
  message = "You are not in a location where you can avail this service.",
  goBackText = "Go back",
  continueText = "Continue shopping",
}: LocationUnavailableModalProps) {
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

  const handleGoBack = () => {
    onClose();
    if (onGoBack) {
      onGoBack();
    } else {
      router.back();
    }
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
        <Pressable onPress={(e) => e.stopPropagation()} accessible={false}>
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
              name="location-outline"
              size={widthToDp(8)}
              color={colors.primary}
            />
          </View>

          <Text style={[styles.title, { color: colors.darkText }]}>
            {title}
          </Text>
          <Text style={[styles.message, { color: colors.secondaryText }]}>
            {message}
          </Text>

          <CustomButton
            title={goBackText}
            variant="primary"
            size="small"
            onPress={handleGoBack}
            containerStyle={styles.primaryButton}
          />
          <CustomButton
            title={continueText}
            variant="outline"
            size="small"
            onPress={onClose}
            containerStyle={{
              ...styles.secondaryButton,
              borderColor: colors.primary,
            }}
            textStyle={{ color: colors.primary }}
          />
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
  card: {
    width: "100%",
    maxWidth: 400,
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
  primaryButton: {
    width: "100%",
    minHeight: heightToDp(5),
    paddingVertical: heightToDp(1.1),
    marginBottom: heightToDp(1),
  },
  secondaryButton: {
    width: "100%",
    minHeight: heightToDp(5),
    paddingVertical: heightToDp(1.1),
    borderWidth: 1.5,
  },
});
