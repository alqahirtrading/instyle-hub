import CustomButton from "@/components/ui/CustomButton";
import { Colors } from "@/constants/Colors";
import { heightToDp, widthToDp } from "@/constants/Responsive";
import { useColorScheme } from "@/hooks/useColorScheme";
import { BottomSheetModal, BottomSheetView } from "@gorhom/bottom-sheet";
import React, { useCallback, useMemo, useRef } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

interface VerificationModalProps {
  isVisible: boolean;
  onClose: () => void;
  // Generic content props with sensible defaults to preserve current behavior
  title?: string;
  message?: string;
  instruction?: string;
  // Primary/secondary actions (optional)
  primaryText?: string;
  onPrimary?: () => void;
  secondaryText?: string;
  onSecondary?: () => void;
}

export default function VerificationModal({
  isVisible,
  onClose,
  title = "Email Verification Required",
  message = "Please check your email for verification link",
  instruction = "Please check your email inbox and click the verification link to activate your account. You can then return to login.",
  primaryText = "Got it",
  onPrimary,
  secondaryText,
  onSecondary,
}: VerificationModalProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const bottomSheetModalRef = useRef<BottomSheetModal>(null);

  // Variables
  const snapPoints = useMemo(() => ["30%", "45%"], []);

  // Callbacks
  const handlePresentModalPress = useCallback(() => {
    bottomSheetModalRef.current?.present();
  }, []);

  const handleDismiss = useCallback(() => {
    bottomSheetModalRef.current?.dismiss();
    onClose();
  }, [onClose]);

  const handlePrimary = useCallback(() => {
    if (onPrimary) {
      onPrimary();
    } else {
      handleDismiss();
    }
  }, [onPrimary, handleDismiss]);

  const handleSecondary = useCallback(() => {
    if (onSecondary) {
      onSecondary();
    } else {
      handleDismiss();
    }
  }, [onSecondary, handleDismiss]);

  // Show modal when isVisible changes
  React.useEffect(() => {
    if (isVisible) {
      bottomSheetModalRef.current?.present();
    } else {
      bottomSheetModalRef.current?.dismiss();
    }
  }, [isVisible]);

  return (
    <>
      {/* Backdrop */}
      {isVisible && (
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={handleDismiss}
        />
      )}

      <BottomSheetModal
        ref={bottomSheetModalRef}
        index={1}
        snapPoints={snapPoints}
        onDismiss={handleDismiss}
        backgroundStyle={[
          styles.bottomSheetBackground,
          { backgroundColor: colors.background },
        ]}
        handleIndicatorStyle={[
          styles.handleIndicator,
          { backgroundColor: colors.dividerColor },
        ]}
      >
        <BottomSheetView style={styles.contentContainer}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.darkText }]}>
              {title}
            </Text>
            <Text style={[styles.subtitle, { color: colors.secondaryText }]}>
              {message}
            </Text>
            <Text style={[styles.instruction, { color: colors.secondaryText }]}>
              {instruction}
            </Text>
          </View>

          <View style={styles.buttonContainer}>
            {secondaryText ? (
              <CustomButton
                title={secondaryText}
                variant="outline"
                size="medium"
                onPress={handleSecondary}
                containerStyle={styles.confirmButton}
              />
            ) : null}
            <CustomButton
              title={primaryText}
              variant="primary"
              size="medium"
              onPress={handlePrimary}
              containerStyle={styles.confirmButton}
            />
          </View>
        </BottomSheetView>
      </BottomSheetModal>
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    zIndex: 1000,
  },
  bottomSheetBackground: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  handleIndicator: {
    width: 40,
    height: 4,
    borderRadius: 2,
  },
  contentContainer: {
    flex: 1,
    paddingHorizontal: widthToDp(5.33), // 20px
    paddingTop: heightToDp(2), // 16px
    paddingBottom: heightToDp(3), // 24px
  },
  header: {
    alignItems: "center",
    marginBottom: heightToDp(3), // 24px
  },
  title: {
    fontSize: widthToDp(5.33), // 20px
    fontWeight: "700",
    fontFamily: "Poppins",
    marginBottom: heightToDp(1), // 8px
    textAlign: "center",
  },
  subtitle: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "500",
    fontFamily: "Poppins",
    marginBottom: heightToDp(1.5), // 12px
    textAlign: "center",
    // lineHeight: 24,
  },
  instruction: {
    fontSize: widthToDp(3.73), // 14px
    fontWeight: "400",
    fontFamily: "Poppins",
    textAlign: "center",
    // lineHeight: 20,
    paddingHorizontal: widthToDp(2.67), // 10px
  },
  buttonContainer: {
    marginTop: heightToDp(2), // 16px
  },
  confirmButton: {
    marginTop: heightToDp(1), // 8px
  },
});
