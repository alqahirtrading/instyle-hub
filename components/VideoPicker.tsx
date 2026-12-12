import * as FileSystem from "expo-file-system/legacy";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import React, { useState } from "react";
import {
  Alert,
  Dimensions,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { useColorScheme } from "../hooks/useColorScheme";

interface VideoPickerProps {
  videos: string[];
  onVideosChange: (videos: string[]) => void;
  maxVideos?: number;
  error?: string;
  disabled?: boolean;
}

const { width: screenWidth } = Dimensions.get("window");

export default function VideoPicker({
  videos,
  onVideosChange,
  maxVideos = 3,
  error,
  disabled = false,
}: VideoPickerProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const [isUploading, setIsUploading] = useState(false);

  const pickVideo = async () => {
    if (disabled) {
      return;
    }
    try {
      setIsUploading(true);

      // Request permissions
      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permission needed",
          "Please grant permission to access your media library"
        );
        return;
      }

      // Launch video picker
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Videos,
        allowsEditing: true,
        quality: 0.8,
        videoMaxDuration: 60, // 60 seconds max
      });

      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        const videoUri = asset.uri;

        // Check file size
        let fileSize: number | undefined = (asset as any).fileSize; // expo-image-picker may provide this
        if (!fileSize && videoUri.startsWith("file://")) {
          try {
            const fileInfo = await FileSystem.getInfoAsync(videoUri);
            if (fileInfo.exists && "size" in fileInfo) {
              fileSize = fileInfo.size;
            }
          } catch (error) {
            console.error("Error getting file size:", error);
          }
        }

        // Check if file size exceeds 10 MB limit
        const MAX_VIDEO_SIZE = 10 * 1024 * 1024; // 10 MB in bytes
        if (fileSize && fileSize > MAX_VIDEO_SIZE) {
          const sizeInMB = (fileSize / (1024 * 1024)).toFixed(2);
          Alert.alert(
            "File too large",
            `Video size is ${sizeInMB} MB. Maximum allowed size is 10 MB. Please choose a smaller video.`
          );
          return;
        }

        const newVideos = [...videos, videoUri];
        if (newVideos.length <= maxVideos) {
          onVideosChange(newVideos);
        } else {
          Alert.alert(
            "Limit reached",
            `You can only upload up to ${maxVideos} videos`
          );
        }
      }
    } catch (error) {
      Alert.alert("Error", "Failed to pick video");
    } finally {
      setIsUploading(false);
    }
  };

  const removeVideo = (index: number) => {
    if (disabled) {
      return;
    }
    const newVideos = videos.filter((_, i) => i !== index);
    onVideosChange(newVideos);
  };

  return (
    <View style={styles.container}>
      <Text style={[styles.label, { color: colors.darkText }]}>
        Product Videos
      </Text>
      <Text style={[styles.helperText, { color: colors.secondaryText }]}>
        Upload up to {maxVideos} videos (max 10 MB each) showcasing your product
      </Text>

      {/* Video Grid */}
      <View style={styles.videoGrid}>
        {videos.map((video, index) => (
          <View key={index} style={styles.videoContainer}>
            <View
              style={[styles.videoThumbnail, { backgroundColor: colors.gray }]}
            >
              <Image
                source={{ uri: video }}
                style={styles.videoThumbnailImage}
                contentFit="cover"
              />
              <View style={styles.playIcon}>
                <Text style={styles.playIconText}>▶</Text>
              </View>
            </View>
            <TouchableOpacity
              style={[styles.removeButton, { backgroundColor: colors.danger }]}
              onPress={() => removeVideo(index)}
              disabled={disabled}
            >
              <Text
                style={[styles.removeButtonText, { color: colors.buttonText }]}
              >
                ✕
              </Text>
            </TouchableOpacity>
          </View>
        ))}

        {/* Add Video Button */}
        {videos.length < maxVideos && !disabled && (
          <TouchableOpacity
            style={[styles.addButton, { borderColor: colors.borderColor }]}
            onPress={pickVideo}
            disabled={isUploading}
          >
            <Text style={[styles.addButtonText, { color: colors.primary }]}>
              {isUploading ? "Uploading..." : "+ Add Video"}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {error && (
        <Text style={[styles.errorText, { color: colors.danger }]}>
          {error}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: heightToDp(3),
  },
  label: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: widthToDp(1.07), // 4px
  },
  helperText: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "400",
    fontFamily: "Poppins",
    marginBottom: heightToDp(1.5), // 12px
  },
  videoGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: widthToDp(2.67), // 10px
  },
  videoContainer: {
    position: "relative",
    width: (screenWidth - widthToDp(10.67) - widthToDp(5.33)) / 2, // Account for padding and gap
  },
  videoThumbnail: {
    width: "100%",
    height: widthToDp(30), // 120px
    borderRadius: 8,
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "center",
  },
  videoThumbnailImage: {
    width: "100%",
    height: "100%",
  },
  playIcon: {
    position: "absolute",
    justifyContent: "center",
    alignItems: "center",
    width: widthToDp(8), // 32px
    height: widthToDp(8), // 32px
    borderRadius: widthToDp(4), // 16px
    backgroundColor: "rgba(0, 0, 0, 0.7)",
  },
  playIconText: {
    color: "white",
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "600",
  },
  removeButton: {
    position: "absolute",
    top: -widthToDp(1.33), // -5px
    right: -widthToDp(1.33), // -5px
    width: widthToDp(5.33), // 20px
    height: widthToDp(5.33), // 20px
    borderRadius: widthToDp(2.67), // 10px
    justifyContent: "center",
    alignItems: "center",
  },
  removeButtonText: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "600",
  },
  addButton: {
    width: (screenWidth - widthToDp(10.67) - widthToDp(5.33)) / 2,
    height: widthToDp(30), // 120px
    borderWidth: 2,
    borderStyle: "dashed",
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  addButtonText: {
    fontSize: widthToDp(3.73), // 14px
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  errorText: {
    fontSize: widthToDp(3.73), // 14px
    fontWeight: "400",
    fontFamily: "Poppins",
    marginTop: widthToDp(1.07), // 4px
  },
});
