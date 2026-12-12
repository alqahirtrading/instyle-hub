import { Image as ExpoImage } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import * as FileSystem from "expo-file-system/legacy";
import React, { useEffect, useState } from "react";
import {
  Alert,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { imagePath } from "../assets/images/imagepath";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { useColorScheme } from "../hooks/useColorScheme";

interface ImagePickerProps {
  images: string[];
  onImagesChange: (images: string[]) => void;
  maxImages?: number;
  error?: string;
  disabled?: boolean;
  /** Optional size/ratio check — only set for product images; leave unset for refunds/reviews. */
  expectedWidth?: number;
  expectedHeight?: number;
  expectedAspectRatio?: number;
  aspectRatioTolerance?: number;
  helperText?: string;
}

function assetMatchesDimensions(
  asset: { width?: number; height?: number },
  options: {
    expectedWidth?: number;
    expectedHeight?: number;
    expectedAspectRatio?: number;
    aspectRatioTolerance?: number;
  },
): boolean {
  const {
    expectedWidth,
    expectedHeight,
    expectedAspectRatio,
    aspectRatioTolerance = 0.05,
  } = options;

  const needsCheck =
    expectedAspectRatio != null ||
    (expectedWidth != null && expectedHeight != null);
  if (!needsCheck) return true;

  const width = asset.width ?? 0;
  const height = asset.height ?? 0;
  if (!width || !height) {
    // If the picker did not report size, do not block — avoid false rejects.
    return true;
  }

  if (
    expectedWidth != null &&
    expectedHeight != null &&
    width === expectedWidth &&
    height === expectedHeight
  ) {
    return true;
  }

  if (expectedAspectRatio != null) {
    const ratio = width / height;
    return Math.abs(ratio - expectedAspectRatio) <= aspectRatioTolerance;
  }

  return false;
}

export default function ImagePickerComponent({
  images,
  onImagesChange,
  maxImages = 5,
  error,
  disabled = false,
  expectedWidth,
  expectedHeight,
  expectedAspectRatio,
  aspectRatioTolerance = 0.05,
  helperText,
}: ImagePickerProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const [failedImages, setFailedImages] = useState<Set<string>>(new Set());

  const dimensionOptions = {
    expectedWidth,
    expectedHeight,
    expectedAspectRatio,
    aspectRatioTolerance,
  };
  const hasDimensionRules =
    expectedAspectRatio != null ||
    (expectedWidth != null && expectedHeight != null);

  // Reset failed images when images array changes
  useEffect(() => {
    setFailedImages(new Set());
  }, [images]);

  const requestPermissions = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert(
        "Permission Required",
        "Sorry, we need camera roll permissions to make this work!"
      );
      return false;
    }
    return true;
  };

  const pickImages = async () => {
    if (disabled) {
      return;
    }
    const hasPermission = await requestPermissions();
    if (!hasPermission) return;

    if (images.length >= maxImages) {
      Alert.alert(
        "Maximum Images Reached",
        `You can only upload up to ${maxImages} images.`
      );
      return;
    }

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsMultipleSelection: true,
        quality: 0.8,
        aspect: hasDimensionRules && expectedAspectRatio === 1 ? [1, 1] : [4, 3],
      });

      if (!result.canceled && result.assets) {
        const acceptedAssets = result.assets.filter((asset) =>
          assetMatchesDimensions(asset, dimensionOptions),
        );
        const rejectedCount = result.assets.length - acceptedAssets.length;

        if (rejectedCount > 0) {
          const sizeHint =
            expectedWidth != null && expectedHeight != null
              ? `${expectedWidth} × ${expectedHeight} pixels`
              : "the required ratio";
          Alert.alert(
            "Image size",
            rejectedCount === result.assets.length
              ? `Product images must be ${sizeHint} (1:1 square). None of the selected images were added.`
              : `${rejectedCount} image${rejectedCount === 1 ? "" : "s"} skipped — product images must be ${sizeHint} (1:1 square).`,
          );
        }

        if (acceptedAssets.length === 0) {
          return;
        }

        const newImages = acceptedAssets.map((asset) => asset.uri);
        const totalImages = images.length + newImages.length;

        if (totalImages > maxImages) {
          Alert.alert(
            "Too Many Images",
            `You can only upload up to ${maxImages} images. Please select fewer images.`
          );
          return;
        }

        onImagesChange([...images, ...newImages]);
      }
    } catch (error) {
      console.error("Error picking images:", error);
      Alert.alert("Error", "Failed to pick images. Please try again.");
    }
  };

  const removeImage = (index: number) => {
    if (disabled) {
      return;
    }
    const newImages = images.filter((_, i) => i !== index);
    onImagesChange(newImages);
  };

  const takePhoto = async () => {
    if (disabled) {
      return;
    }
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      Alert.alert(
        "Permission Required",
        "Sorry, we need camera permissions to make this work!"
      );
      return;
    }

    if (images.length >= maxImages) {
      Alert.alert(
        "Maximum Images Reached",
        `You can only upload up to ${maxImages} images.`
      );
      return;
    }

    try {
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.8,
        // Crop to square when product size rules are on; otherwise keep prior 4:3 hint.
        allowsEditing: hasDimensionRules,
        aspect: hasDimensionRules && expectedAspectRatio === 1 ? [1, 1] : [4, 3],
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        const asset = result.assets[0];
        if (!assetMatchesDimensions(asset, dimensionOptions)) {
          const sizeHint =
            expectedWidth != null && expectedHeight != null
              ? `${expectedWidth} × ${expectedHeight} pixels`
              : "the required ratio";
          Alert.alert(
            "Image size",
            `Product images must be ${sizeHint} (1:1 square). Please retake or crop to square.`,
          );
          return;
        }

        const cameraUri = asset.uri;
        let finalUri = cameraUri;

        // On Android, copy camera image to cache directory to ensure Glide can access it
        // Camera URIs may be in content:// format or temporary locations that aren't accessible
        if (Platform.OS === "android") {
          try {
            // Generate unique filename
            const timestamp = Date.now();
            const randomString = Math.random().toString(36).substring(2, 8);
            const fileName = `camera_${timestamp}_${randomString}.jpg`;
            const destUri = `${FileSystem.cacheDirectory}${fileName}`;

            // Copy the camera image to cache directory
            await FileSystem.copyAsync({
              from: cameraUri,
              to: destUri,
            });

            // Verify the file was copied successfully
            const fileInfo = await FileSystem.getInfoAsync(destUri);
            if (fileInfo.exists) {
              finalUri = destUri;
              console.log(
                "Camera image copied to cache:",
                destUri,
                "Original:",
                cameraUri
              );
            } else {
              console.warn(
                "Failed to verify copied file, using original URI:",
                cameraUri
              );
            }
          } catch (copyError) {
            console.error("Error copying camera image to cache:", copyError);
            // Fall back to original URI if copy fails
            console.warn("Using original camera URI:", cameraUri);
          }
        }

        onImagesChange([...images, finalUri]);
      }
    } catch (error) {
      console.error("Error taking photo:", error);
      Alert.alert("Error", "Failed to take photo. Please try again.");
    }
  };

  return (
    <View style={styles.container}>
      <Text style={[styles.label, { color: colors.darkText }]}>
        Product Images ({images.length}/{maxImages})
      </Text>
      {helperText ? (
        <Text style={[styles.helperText, { color: colors.secondaryText }]}>
          {helperText}
        </Text>
      ) : null}

      {/* Image Selection Buttons */}
      <View style={styles.buttonContainer}>
        <TouchableOpacity
          style={[
            styles.addButton,
            {
              backgroundColor: disabled
                ? colors.secondaryText
                : colors.primary,
              opacity: disabled ? 0.5 : 1,
            },
          ]}
          onPress={pickImages}
          disabled={disabled}
        >
          <ExpoImage
            source={imagePath.fashionIcon}
            style={styles.buttonIcon}
            contentFit="contain"
          />
          <Text style={[styles.buttonText, { color: colors.buttonText }]}>
            {images.length > 0 && images.length < maxImages
              ? "Add More"
              : "Choose Images"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.addButton,
            {
              backgroundColor: colors.secondaryText,
              opacity: disabled ? 0.5 : 1,
            },
          ]}
          onPress={takePhoto}
          disabled={disabled}
        >
          <ExpoImage
            source={imagePath.fashionIcon}
            style={styles.buttonIcon}
            contentFit="contain"
          />
          <Text style={[styles.buttonText, { color: colors.buttonText }]}>
            {images.length > 0 && images.length < maxImages
              ? "Add Photo"
              : "Take Photo"}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Error Message */}
      {error && (
        <Text style={[styles.errorText, { color: colors.danger }]}>
          {error}
        </Text>
      )}

      {/* Selected Images */}
      {images.length > 0 && (
        <View style={styles.imagesContainer}>
          <Text style={[styles.imagesLabel, { color: colors.secondaryText }]}>
            Selected Images:
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.imagesScroll}
          >
            {images.map((imageUri, index) => {
              if (!imageUri || imageUri.trim().length === 0) {
                return null;
              }

              // Ensure URL is properly formatted
              const imageUrl = imageUri.trim();

              const useFallback = failedImages.has(imageUrl);

              return (
                <View
                  key={`${imageUrl}-${index}`}
                  style={styles.imageContainer}
                >
                  <View style={styles.imageWrapper}>
                    {useFallback ? (
                      <Image
                        source={{ uri: imageUrl }}
                        style={styles.selectedImage}
                        resizeMode="cover"
                        onError={(error) => {
                          console.error(
                            "Fallback Image load error:",
                            error,
                            imageUrl
                          );
                        }}
                        onLoad={() => {
                          console.log(
                            "Fallback Image loaded successfully:",
                            imageUrl
                          );
                        }}
                      />
                    ) : (
                      <ExpoImage
                        source={{ uri: imageUrl }}
                        style={styles.selectedImage}
                        contentFit="cover"
                        recyclingKey={imageUrl}
                        placeholderContentFit="cover"
                        onError={(error) => {
                          console.error(
                            "ExpoImage load error:",
                            error,
                            imageUrl
                          );
                          console.error("Failed URL:", imageUrl);
                          // Mark as failed and retry with fallback
                          setFailedImages((prev) =>
                            new Set(prev).add(imageUrl)
                          );
                        }}
                        onLoad={() => {
                          console.log(
                            "ExpoImage loaded successfully:",
                            imageUrl
                          );
                        }}
                        onLoadStart={() => {
                          console.log("ExpoImage load started:", imageUrl);
                        }}
                      />
                    )}
                  </View>
                  <TouchableOpacity
                    style={[
                      styles.removeButton,
                      { backgroundColor: colors.danger },
                    ]}
                    onPress={() => removeImage(index)}
                  >
                    <Text
                      style={[
                        styles.removeButtonText,
                        { color: colors.buttonText },
                      ]}
                    >
                      ×
                    </Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </ScrollView>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: heightToDp(3), // 24px
  },
  label: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "500",
    fontFamily: "Poppins",
    // lineHeight: 24,
    marginBottom: widthToDp(1.07), // 4px
  },
  helperText: {
    fontSize: widthToDp(3.2),
    fontWeight: "400",
    fontFamily: "Poppins",
    marginBottom: heightToDp(1),
  },
  buttonContainer: {
    flexDirection: "row",
    gap: widthToDp(2), // 8px
    marginBottom: heightToDp(1), // 8px
  },
  addButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: heightToDp(1.5), // 12px
    paddingHorizontal: widthToDp(3), // 12px
    borderRadius: 8,
  },
  buttonIcon: {
    width: widthToDp(4), // 15px
    height: widthToDp(4), // 15px
    marginRight: widthToDp(1), // 4px
  },
  buttonText: {
    fontSize: widthToDp(3.47), // 13px
    fontWeight: "500",
    fontFamily: "Poppins",
    // lineHeight: 19,
  },
  errorText: {
    fontSize: widthToDp(3.73), // 14px
    fontWeight: "400",
    fontFamily: "Poppins",
    // lineHeight: 20,
    marginTop: heightToDp(0.5), // 4px
  },
  imagesContainer: {
    marginTop: heightToDp(1), // 8px
  },
  imagesLabel: {
    fontSize: widthToDp(3.73), // 14px
    fontWeight: "500",
    fontFamily: "Poppins",
    // lineHeight: 21,
    marginBottom: heightToDp(1), // 8px
  },
  imagesScroll: {
    paddingRight: widthToDp(5.33), // 20px
  },
  imageContainer: {
    position: "relative",
    marginRight: widthToDp(2), // 8px
  },
  imageWrapper: {
    width: widthToDp(20), // 75px
    height: widthToDp(20), // 75px
    borderRadius: 8,
    overflow: "hidden",
    backgroundColor: "#F5F5F5",
  },
  selectedImage: {
    width: "100%",
    height: "100%",
  },
  removeButton: {
    position: "absolute",
    top: -widthToDp(1), // -4px
    right: -widthToDp(1), // -4px
    width: widthToDp(6), // 22px
    height: widthToDp(6), // 22px
    borderRadius: widthToDp(3), // 11px
    alignItems: "center",
    justifyContent: "center",
  },
  removeButtonText: {
    fontSize: widthToDp(4), // 15px
    fontWeight: "600",
    fontFamily: "Poppins",
    // lineHeight: 22,
  },
});
