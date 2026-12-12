import { CameraView, useCameraPermissions } from "expo-camera";
import { router } from "expo-router";
import React, { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { useColorScheme } from "../hooks/useColorScheme";

export default function BarcodeScannerScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  const handleBarcodeScanned = ({
    type,
    data,
  }: {
    type: string;
    data: string;
  }) => {
    if (!scanned) {
      setScanned(true);
      // Navigate to SearchResults with the scanned barcode data
      router.push({
        pathname: "/SearchResults",
        params: { searchQuery: data },
      });
    }
  };

  const handleClose = () => {
    router.back();
  };

  if (!permission) {
    return (
      <SafeAreaView
        style={[styles.container, { backgroundColor: colors.background }]}
      >
        <View style={styles.permissionContainer}>
          <Text style={[styles.permissionText, { color: colors.text }]}>
            Requesting camera permission...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!permission.granted) {
    return (
      <SafeAreaView
        style={[styles.container, { backgroundColor: colors.background }]}
      >
        <View style={styles.permissionContainer}>
          <Text style={[styles.permissionText, { color: colors.text }]}>
            Camera permission is required to scan barcodes
          </Text>
          <TouchableOpacity
            style={[styles.button, { backgroundColor: colors.primary }]}
            onPress={requestPermission}
          >
            <Text style={[styles.buttonText, { color: colors.buttonText }]}>
              Grant Permission
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.button,
              { backgroundColor: colors.primary, marginTop: heightToDp(1) },
            ]}
            onPress={handleClose}
          >
            <Text style={[styles.buttonText, { color: colors.buttonText }]}>
              Close
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <CameraView
        style={StyleSheet.absoluteFillObject}
        facing="back"
        onBarcodeScanned={scanned ? undefined : handleBarcodeScanned}
        barcodeScannerSettings={{
          barcodeTypes: [
            "qr",
            "ean13",
            "ean8",
            "code128",
            "code39",
            "upc_a",
            "upc_e",
          ],
        }}
      />

      {/* Overlay with scanning area */}
      <View style={styles.overlay}>
        <View style={styles.topOverlay} />
        <View style={styles.middleRow}>
          <View style={styles.sideOverlay} />
          <View style={styles.scanArea}>
            <View style={styles.scanAreaBorder} />
          </View>
          <View style={styles.sideOverlay} />
        </View>
        <View style={styles.bottomOverlay} />
      </View>

      {/* Header with close button */}
      <View style={styles.header}>
        <TouchableOpacity
          style={[styles.closeButton, { backgroundColor: colors.primary }]}
          onPress={handleClose}
        >
          <Text style={[styles.closeButtonText, { color: colors.buttonText }]}>
            ✕
          </Text>
        </TouchableOpacity>
      </View>

      {/* Instructions */}
      <View style={styles.instructionsContainer}>
        <Text style={[styles.instructionsText, { color: colors.text }]}>
          Position the barcode within the frame to scan
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "black",
  },
  permissionContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: widthToDp(10),
  },
  permissionText: {
    fontSize: widthToDp(4),
    textAlign: "center",
    marginBottom: heightToDp(3),
  },
  button: {
    paddingHorizontal: widthToDp(8),
    paddingVertical: heightToDp(1.5),
    borderRadius: 8,
  },
  buttonText: {
    fontSize: widthToDp(3.73),
    fontWeight: "600",
  },
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  topOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
  },
  middleRow: {
    flexDirection: "row",
    height: widthToDp(60), // Square scanning area
  },
  sideOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
  },
  scanArea: {
    width: widthToDp(60),
    height: widthToDp(60),
    justifyContent: "center",
    alignItems: "center",
  },
  scanAreaBorder: {
    width: widthToDp(50),
    height: widthToDp(50),
    borderWidth: 2,
    borderColor: "#fff",
    borderRadius: 8,
  },
  bottomOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
  },
  header: {
    position: "absolute",
    top: heightToDp(4),
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "flex-end",
    paddingHorizontal: widthToDp(5),
    zIndex: 1,
  },
  closeButton: {
    width: widthToDp(12),
    height: widthToDp(12),
    borderRadius: widthToDp(6),
    justifyContent: "center",
    alignItems: "center",
  },
  closeButtonText: {
    fontSize: widthToDp(5),
    fontWeight: "600",
  },
  instructionsContainer: {
    position: "absolute",
    bottom: heightToDp(15),
    left: 0,
    right: 0,
    alignItems: "center",
  },
  instructionsText: {
    fontSize: widthToDp(3.73),
    textAlign: "center",
    paddingHorizontal: widthToDp(10),
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    paddingVertical: heightToDp(1),
    borderRadius: 8,
  },
});
