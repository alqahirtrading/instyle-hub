import CustomButton from "@/components/ui/CustomButton";
import { Colors } from "@/constants/Colors";
import { heightToDp, widthToDp } from "@/constants/Responsive";
import { useColorScheme } from "@/hooks/useColorScheme";
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetView,
} from "@gorhom/bottom-sheet";
import React, { useCallback, useMemo, useRef } from "react";
import { StyleSheet, Text, View } from "react-native";

interface LogoutBottomSheetProps {
  isVisible: boolean;
  onClose: () => void;
  onConfirmLogout: () => void;
}

export default function LogoutBottomSheet({
  isVisible,
  onClose,
  onConfirmLogout,
}: LogoutBottomSheetProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const bottomSheetModalRef = useRef<BottomSheetModal>(null);
  const snapPoints = useMemo(() => ["25%", "40%"], []);

  const handlePresentModalPress = useCallback(() => {
    bottomSheetModalRef.current?.present();
  }, []);

  const handleDismiss = useCallback(() => {
    bottomSheetModalRef.current?.dismiss();
    onClose();
  }, [onClose]);

  const handleConfirmLogout = useCallback(() => {
    onConfirmLogout();
    handleDismiss();
  }, [onConfirmLogout, handleDismiss]);

  React.useEffect(() => {
    if (isVisible) {
      handlePresentModalPress();
    } else {
      bottomSheetModalRef.current?.dismiss();
    }
  }, [isVisible, handlePresentModalPress]);

  const renderBackdrop = useCallback(
    (props: React.ComponentProps<typeof BottomSheetBackdrop>) => (
      <BottomSheetBackdrop
        {...props}
        disappearsOnIndex={-1}
        appearsOnIndex={0}
        opacity={0.5}
        pressBehavior="close"
      />
    ),
    [],
  );

  return (
    <BottomSheetModal
      ref={bottomSheetModalRef}
      index={1}
      snapPoints={snapPoints}
      onDismiss={onClose}
      enablePanDownToClose
      backdropComponent={renderBackdrop}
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
          <Text style={[styles.title, { color: colors.darkText }]}>Logout</Text>
          <Text style={[styles.subtitle, { color: colors.secondaryText }]}>
            Are you sure you want to logout from your account?
          </Text>
        </View>

        <View style={styles.buttonContainer}>
          <CustomButton
            title="Cancel"
            variant="outline"
            size="medium"
            onPress={handleDismiss}
            containerStyle={styles.cancelButton}
          />
          <CustomButton
            title="Logout"
            variant="primary"
            size="medium"
            onPress={handleConfirmLogout}
            containerStyle={styles.logoutButton}
          />
        </View>
      </BottomSheetView>
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  bottomSheetBackground: {
    borderTopLeftRadius: widthToDp(4),
    borderTopRightRadius: widthToDp(4),
  },
  handleIndicator: {
    width: widthToDp(10),
    height: heightToDp(0.5),
    borderRadius: widthToDp(0.5),
  },
  contentContainer: {
    flex: 1,
    paddingHorizontal: widthToDp(5),
    paddingVertical: heightToDp(5),
    paddingBottom: heightToDp(8),
  },
  header: {
    alignItems: "center",
    marginBottom: heightToDp(4),
  },
  title: {
    fontSize: widthToDp(5.5),
    fontWeight: "700",
    fontFamily: "Poppins",
    marginBottom: heightToDp(1),
    textAlign: "center",
  },
  subtitle: {
    fontSize: widthToDp(4),
    fontWeight: "400",
    fontFamily: "Poppins",
    textAlign: "center",
  },
  buttonContainer: {
    flexDirection: "row",
    gap: widthToDp(3),
  },
  cancelButton: {
    flex: 1,
  },
  logoutButton: {
    flex: 1,
  },
});
