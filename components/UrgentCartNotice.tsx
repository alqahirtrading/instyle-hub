import CustomButton from "@/components/ui/CustomButton";
import { Colors } from "@/constants/Colors";
import { heightToDp, widthToDp } from "@/constants/Responsive";
import { useColorScheme } from "@/hooks/useColorScheme";
import {
  clearCart,
  hideUrgentLockNotice,
  selectUrgentLockNotice,
} from "@/src/slices/cartSlice";
import { useAppDispatch, useAppSelector } from "@/src/store/hooks";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";

export default function UrgentCartNotice() {
  const dispatch = useAppDispatch();
  const visible = useAppSelector(selectUrgentLockNotice);
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  const close = () => {
    dispatch(hideUrgentLockNotice());
  };

  const handleClearCart = () => {
    dispatch(clearCart());
    close();
  };

  const handleCheckout = () => {
    close();
    router.push("/checkout");
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={close}
    >
      <Pressable style={styles.backdrop} onPress={close}>
        <Pressable style={styles.sheet} onPress={(event) => event.stopPropagation()}>
          <View style={[styles.card, { backgroundColor: colors.background }]}>
            <View
              style={[styles.iconWrap, { backgroundColor: `${colors.primary}14` }]}
            >
              <Ionicons
                name="bag-handle-outline"
                size={widthToDp(7)}
                color={colors.primary}
              />
            </View>
            <Text style={[styles.title, { color: colors.darkText }]}>
              Start a new order?
            </Text>
            <Text style={[styles.message, { color: colors.secondaryText }]}>
              Items from different delivery categories must be ordered
              separately. Check out or clear your cart to continue.
            </Text>
            <View style={styles.actions}>
              <CustomButton
                title="Clear Cart"
                variant="outline"
                onPress={handleClearCart}
                containerStyle={[
                  styles.actionButton,
                  styles.clearButton,
                  { borderColor: colors.primary },
                ]}
                textStyle={[styles.buttonLabel, { color: colors.primary }]}
              />
              <CustomButton
                title="Check Out"
                variant="primary"
                onPress={handleCheckout}
                containerStyle={styles.actionButton}
                textStyle={styles.buttonLabel}
              />
            </View>
          </View>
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
    paddingBottom: heightToDp(2.2),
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
  actions: {
    alignItems: "stretch",
  },
  actionButton: {
    width: "100%",
    height: 48,
    borderRadius: 12,
    paddingVertical: 0,
    paddingHorizontal: widthToDp(2),
  },
  clearButton: {
    marginBottom: heightToDp(1.8),
  },
  buttonLabel: {
    fontFamily: "Poppins",
    fontWeight: "700",
    fontSize: widthToDp(3.5),
  },
});
