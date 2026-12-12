import { Image } from "expo-image";
import React, { useEffect, useState } from "react";
import {
  Dimensions,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from "react-native-gesture-handler";
import Animated, {
  clamp,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { useColorScheme } from "../hooks/useColorScheme";
import VideoPlayer from "./VideoPlayer";

interface MediaItem {
  type: "image" | "video";
  url: string;
}

interface ProductImageGalleryProps {
  images: any[];
  videos?: string[];
}

const { width: screenWidth, height: screenHeight } = Dimensions.get("window");

// Zoomable Image Component for Android support
function ZoomableImage({ imageUri, style }: { imageUri: string; style: any }) {
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const savedTranslateX = useSharedValue(0);
  const savedTranslateY = useSharedValue(0);

  // Reset zoom and position when image changes
  useEffect(() => {
    scale.value = withSpring(1);
    translateX.value = withSpring(0);
    translateY.value = withSpring(0);
    savedScale.value = 1;
    savedTranslateX.value = 0;
    savedTranslateY.value = 0;
  }, [imageUri]);

  // Pinch gesture for zooming
  const pinchGesture = Gesture.Pinch()
    .onUpdate((event) => {
      scale.value = clamp(savedScale.value * event.scale, 1, 3);
    })
    .onEnd(() => {
      savedScale.value = scale.value;
      // Reset to 1 if scaled below minimum
      if (scale.value < 1.1) {
        scale.value = withSpring(1);
        translateX.value = withSpring(0);
        translateY.value = withSpring(0);
        savedScale.value = 1;
        savedTranslateX.value = 0;
        savedTranslateY.value = 0;
      }
    });

  // Pan gesture for moving when zoomed
  const panGesture = Gesture.Pan()
    .onStart(() => {
      // Only enable pan if zoomed
      if (scale.value <= 1) {
        return;
      }
    })
    .onUpdate((event) => {
      // Only allow panning when zoomed in
      if (scale.value > 1) {
        translateX.value = savedTranslateX.value + event.translationX;
        translateY.value = savedTranslateY.value + event.translationY;
      }
    })
    .onEnd(() => {
      savedTranslateX.value = translateX.value;
      savedTranslateY.value = translateY.value;
    })
    .minPointers(1)
    .maxPointers(1);

  // Double tap gesture for quick zoom
  const doubleTapGesture = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(() => {
      if (scale.value > 1.1) {
        // Reset zoom
        scale.value = withSpring(1);
        translateX.value = withSpring(0);
        translateY.value = withSpring(0);
        savedScale.value = 1;
        savedTranslateX.value = 0;
        savedTranslateY.value = 0;
      } else {
        // Zoom in
        scale.value = withSpring(2);
        savedScale.value = 2;
      }
    });

  // Combine gestures - pinch and pan work simultaneously, double tap can interrupt
  const pinchAndPan = Gesture.Simultaneous(pinchGesture, panGesture);
  const composedGesture = Gesture.Race(doubleTapGesture, pinchAndPan);

  const animatedStyle = useAnimatedStyle(() => {
    return {
      transform: [
        { translateX: translateX.value },
        { translateY: translateY.value },
        { scale: scale.value },
      ],
    };
  });

  return (
    <View style={styles.zoomableImageWrapper}>
      <GestureDetector gesture={composedGesture}>
        <Animated.View style={[styles.zoomableImageContainer, animatedStyle]}>
          <Image
            source={{ uri: imageUri }}
            style={style}
            contentFit="contain"
            cachePolicy="memory-disk"
          />
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

export default function ProductImageGallery({
  images = [],
  videos = [],
}: ProductImageGalleryProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const [selectedMediaIndex, setSelectedMediaIndex] = useState(0);
  const [isMediaViewerVisible, setIsMediaViewerVisible] = useState(false);

  // Ensure images and videos are arrays
  const safeImages = Array.isArray(images) ? images : [];
  const safeVideos = Array.isArray(videos) ? videos : [];

  // Combine images and videos into a single media array
  const mediaItems: MediaItem[] = [
    ...safeImages.map((url) => ({ type: "image" as const, url })),
    ...safeVideos.map((url) => ({ type: "video" as const, url })),
  ];

  // Debug logging
  console.log("ProductImageGallery Debug:", {
    originalImages: images,
    originalVideos: videos,
    safeImages: safeImages,
    safeVideos: safeVideos,
    mediaItems: mediaItems,
    selectedMediaIndex: selectedMediaIndex,
    currentMedia: mediaItems[selectedMediaIndex],
  });

  const handleMediaPress = (index: number) => {
    setSelectedMediaIndex(index);
  };

  const handleMainMediaPress = () => {
    setIsMediaViewerVisible(true);
  };

  const handleCloseMediaViewer = () => {
    setIsMediaViewerVisible(false);
  };

  const handleMediaViewerPress = (index: number) => {
    setSelectedMediaIndex(index);
  };

  // Get thumbnail image for video (use first available image or placeholder)
  const getVideoThumbnail = (videoUrl: string) => {
    // Try to use the first image as thumbnail
    if (safeImages.length > 0) {
      return safeImages[0];
    }
    // If no images, return null to show placeholder
    return null;
  };

  const [failedImageUrls, setFailedImageUrls] = useState<Set<string>>(
    () => new Set()
  );
  const markImageFailed = (url: string) => {
    setFailedImageUrls((prev) => new Set(prev).add(url));
  };

  // Early return if no media items
  if (mediaItems.length === 0) {
    return (
      <View style={styles.container}>
        <View style={styles.mainImageContainer}>
          <Text style={[styles.noMediaText, { color: colors.secondaryText }]}>
            No images or videos available
          </Text>
        </View>
      </View>
    );
  }

  const currentMedia = mediaItems[selectedMediaIndex];
  const isVideo = currentMedia?.type === "video";
  const videoThumbnail = isVideo ? getVideoThumbnail(currentMedia.url) : null;
  const mainImageFailed =
    !isVideo &&
    currentMedia?.url &&
    failedImageUrls.has(currentMedia.url);
  const PLACEHOLDER_IMAGE = "https://via.placeholder.com/400?text=Image+unavailable";

  return (
    <View style={styles.container}>
      {/* Main Media (Image or Video) */}
      <TouchableOpacity
        style={styles.mainImageContainer}
        onPress={handleMainMediaPress}
        activeOpacity={0.9}
      >
        {isVideo ? (
          <View style={styles.videoThumbnailContainer}>
            {videoThumbnail ? (
              <Image
                source={{ uri: videoThumbnail }}
                style={styles.mainImage}
                contentFit="contain"
                cachePolicy="memory-disk"
                onError={(error) => {
                  console.error("Video thumbnail load error:", error);
                }}
              />
            ) : (
              <View style={[styles.mainImage, styles.videoPlaceholder]} />
            )}
            <View style={styles.mainPlayIconOverlay}>
              <View style={styles.mainPlayIconContainer}>
                <Text style={styles.mainPlayIcon}>▶</Text>
              </View>
            </View>
          </View>
        ) : (
          <Image
            source={{
              uri: mainImageFailed ? PLACEHOLDER_IMAGE : currentMedia?.url,
            }}
            style={styles.mainImage}
            contentFit="contain"
            cachePolicy="memory-disk"
            recyclingKey={mainImageFailed ? "placeholder" : currentMedia?.url}
            onError={() => {
              if (currentMedia?.url) markImageFailed(currentMedia.url);
            }}
          />
        )}
      </TouchableOpacity>

      {/* Thumbnail Gallery */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.thumbnailContainer}
        style={styles.thumbnailScroll}
      >
        {mediaItems.map((media, index) => (
          <TouchableOpacity
            key={index}
            style={[
              styles.thumbnail,
              selectedMediaIndex === index && styles.selectedThumbnail,
            ]}
            onPress={() => handleMediaPress(index)}
          >
            {media.type === "video" ? (
              <View style={styles.videoThumbnail}>
                <Image
                  source={{ uri: media.url }}
                  style={styles.thumbnailImage}
                  contentFit="contain"
                  cachePolicy="memory-disk"
                  recyclingKey={media.url}
                />
                <View style={styles.playIconOverlay}>
                  <Text style={styles.playIcon}>▶</Text>
                </View>
              </View>
            ) : (
              <Image
                source={{ uri: media.url }}
                style={styles.thumbnailImage}
                contentFit="contain"
                cachePolicy="memory-disk"
                recyclingKey={media.url}
              />
            )}
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Full Screen Media Viewer Modal */}
      <Modal
        visible={isMediaViewerVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={handleCloseMediaViewer}
      >
        <GestureHandlerRootView style={{ flex: 1 }}>
          <View style={styles.imageViewerContainer}>
            {/* Backdrop - Tap to close */}
            <TouchableOpacity
              style={styles.backdrop}
              activeOpacity={1}
              onPress={handleCloseMediaViewer}
            />

            {/* Header - Always on top */}
            <View
              style={[
                styles.imageViewerHeader,
                { backgroundColor: colors.background + "90" },
              ]}
              pointerEvents="box-none"
            >
              <TouchableOpacity
                style={styles.closeButton}
                onPress={handleCloseMediaViewer}
                hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
                activeOpacity={0.7}
              >
                <Text
                  style={[styles.closeButtonText, { color: colors.darkText }]}
                >
                  ✕
                </Text>
              </TouchableOpacity>
              <Text style={[styles.imageCounter, { color: colors.darkText }]}>
                {selectedMediaIndex + 1} / {mediaItems.length}
              </Text>
              <View style={styles.placeholder} />
            </View>

            {/* Main Media with zoom/pan support */}
            <View style={styles.imageViewerContentWrapper}>
              {mediaItems[selectedMediaIndex]?.type === "video" ? (
                <View style={styles.imageViewerScroll}>
                  <VideoPlayer
                    videoUrl={mediaItems[selectedMediaIndex].url}
                    title=""
                    showControls={true}
                    autoPlay={true}
                    loop={false}
                    style={styles.imageViewerVideo}
                  />
                </View>
              ) : Platform.OS === "android" ? (
                <ZoomableImage
                  imageUri={mediaItems[selectedMediaIndex]?.url}
                  style={styles.imageViewerImage}
                />
              ) : (
                <ScrollView
                  style={styles.imageViewerScroll}
                  contentContainerStyle={styles.imageViewerContent}
                  maximumZoomScale={3}
                  minimumZoomScale={1}
                  showsHorizontalScrollIndicator={false}
                  showsVerticalScrollIndicator={false}
                  bounces={false}
                  bouncesZoom={true}
                  centerContent={true}
                >
                  <Image
                    source={{ uri: mediaItems[selectedMediaIndex]?.url }}
                    style={styles.imageViewerImage}
                    contentFit="contain"
                    cachePolicy="memory-disk"
                  />
                </ScrollView>
              )}
            </View>

            {/* Thumbnail Strip */}
            <View
              style={[
                styles.imageViewerThumbnails,
                { backgroundColor: colors.background + "90" },
              ]}
            >
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.imageViewerThumbnailContainer}
              >
                {mediaItems.map((media, index) => (
                  <TouchableOpacity
                    key={index}
                    style={[
                      styles.imageViewerThumbnail,
                      selectedMediaIndex === index &&
                        styles.imageViewerSelectedThumbnail,
                    ]}
                    onPress={() => handleMediaViewerPress(index)}
                  >
                    {media.type === "video" ? (
                      <View style={styles.videoThumbnail}>
                        <Image
                          source={{ uri: media.url }}
                          style={styles.imageViewerThumbnailImage}
                          resizeMode="cover"
                        />
                        <View style={styles.playIconOverlay}>
                          <Text style={styles.playIcon}>▶</Text>
                        </View>
                      </View>
                    ) : (
                      <Image
                        source={{ uri: media.url }}
                        style={styles.imageViewerThumbnailImage}
                        resizeMode="cover"
                      />
                    )}
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </View>
        </GestureHandlerRootView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: heightToDp(2), // 16px
  },
  mainImageContainer: {
    width: screenWidth,
    height: heightToDp(32.5), // 260px
    backgroundColor: "#EEEEF1",
    marginBottom: heightToDp(2), // 16px
  },
  mainImage: {
    width: "100%",
    height: "100%",
  },
  videoThumbnailContainer: {
    width: "100%",
    height: "100%",
    position: "relative",
  },
  videoPlaceholder: {
    backgroundColor: "#EEEEF1",
  },
  mainPlayIconOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.2)",
  },
  mainPlayIconContainer: {
    width: widthToDp(16), // 60px
    height: widthToDp(16), // 60px
    borderRadius: widthToDp(8), // 30px
    backgroundColor: "rgba(255, 255, 255, 0.9)",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  mainPlayIcon: {
    color: "#115740",
    fontSize: widthToDp(6), // 24px
    fontWeight: "bold",
    marginLeft: widthToDp(0.5), // 2px offset for play icon
  },
  noMediaText: {
    fontSize: widthToDp(4), // 16px
    fontWeight: "500",
    textAlign: "center",
    justifyContent: "center",
    alignItems: "center",
    flex: 1,
  },
  thumbnailScroll: {
    paddingHorizontal: widthToDp(5.33), // 20px
  },
  thumbnailContainer: {
    gap: widthToDp(4.27), // 16px
  },
  thumbnail: {
    width: widthToDp(12), // 48px
    height: widthToDp(12), // 48px
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: "#A7A5AF",
    overflow: "hidden",
  },
  selectedThumbnail: {
    borderColor: "#115740",
    borderWidth: 2,
  },
  thumbnailImage: {
    width: "100%",
    height: "100%",
  },
  videoThumbnail: {
    position: "relative",
    width: "100%",
    height: "100%",
  },
  playIconOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.3)",
  },
  playIcon: {
    color: "white",
    fontSize: widthToDp(3), // 12px
    fontWeight: "bold",
  },
  // Image Viewer Styles
  imageViewerContainer: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.9)",
    position: "relative",
  },
  backdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "transparent",
  },
  imageViewerContentWrapper: {
    flex: 1,
    zIndex: 1,
    paddingTop: heightToDp(8), // Add padding to account for header
  },
  imageViewerHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: widthToDp(5.33), // 20px
    paddingVertical: heightToDp(2), // 16px
    paddingTop: heightToDp(4), // 32px (account for status bar)
    zIndex: 1000,
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    width: "100%",
  },
  closeButton: {
    width: widthToDp(10), // 40px - larger for easier tapping
    height: widthToDp(10), // 40px
    borderRadius: widthToDp(5), // 20px
    backgroundColor: "white",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 1001,
    elevation: 10, // For Android
  },
  closeButtonText: {
    fontSize: widthToDp(4.8), // 18px
    fontWeight: "600",
  },
  imageCounter: {
    fontSize: widthToDp(4), // 16px
    fontWeight: "500",
  },
  placeholder: {
    width: widthToDp(8), // 32px
  },
  imageViewerScroll: {
    flex: 1,
  },
  imageViewerContent: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  imageViewerImage: {
    width: screenWidth,
    height: heightToDp(60), // 480px
  },
  imageViewerVideo: {
    width: screenWidth,
    height: heightToDp(60), // 480px
  },
  imageViewerThumbnails: {
    paddingVertical: heightToDp(1.5), // 12px
    paddingHorizontal: widthToDp(2.67), // 10px
  },
  imageViewerThumbnailContainer: {
    gap: widthToDp(2.67), // 10px
    paddingHorizontal: widthToDp(2.67), // 10px
  },
  imageViewerThumbnail: {
    width: widthToDp(12), // 48px
    height: widthToDp(12), // 48px
    borderRadius: 8,
    borderWidth: 2,
    borderColor: "rgba(255, 255, 255, 0.3)",
    overflow: "hidden",
  },
  imageViewerSelectedThumbnail: {
    borderColor: "#115740",
    borderWidth: 3,
  },
  imageViewerThumbnailImage: {
    width: "100%",
    height: "100%",
  },
  zoomableImageWrapper: {
    flex: 1,
    width: "100%",
    height: "100%",
  },
  zoomableImageContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    width: "100%",
    height: "100%",
  },
});
