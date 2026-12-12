import { Image } from "expo-image";
import { router } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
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
import { imagePath } from "../assets/images/imagepath";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import supabase from "../constants/supabase";
import { useColorScheme } from "../hooks/useColorScheme";
import { Review } from "../src/types/reviews";
import StarRating from "./StarRating";

const { width: screenWidth, height: screenHeight } = Dimensions.get("window");

interface ReviewSectionProps {
  productId: string;
}

export default function ReviewSection({ productId }: ReviewSectionProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const [isExpanded, setIsExpanded] = useState(false);
  type ReviewWithUserName = Review & { customer_name?: string };
  const [reviews, setReviews] = useState<ReviewWithUserName[]>([]);
  const [loading, setLoading] = useState(false);
  const [visibleCount] = useState(4);
  const [imageViewerVisible, setImageViewerVisible] = useState(false);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [selectedImages, setSelectedImages] = useState<string[]>([]);

  useEffect(() => {
    let isMounted = true;
    const fetchReviews = async () => {
      try {
        setLoading(true);
        const { data, error } = await supabase
          .from("reviews")
          .select("*")
          .eq("product_id", productId)
          .order("created_at", { ascending: false });
        if (!isMounted) return;
        if (error) {
          console.error("Error fetching reviews:", error);
          setReviews([]);
          return;
        }
        const baseReviews: ReviewWithUserName[] = (data ||
          []) as ReviewWithUserName[];

        const customerIds = Array.from(
          new Set(baseReviews.map((r) => r.customer_id).filter(Boolean))
        );

        if (customerIds.length > 0) {
          try {
            const { data: usersData, error: usersError } = await supabase
              .from("users")
              .select("id, name")
              .in("id", customerIds as string[]);
            if (usersError) {
              console.error("Error fetching user names:", usersError);
              setReviews(baseReviews);
            } else {
              const idToName = new Map<string, string>();
              (usersData || []).forEach((u: any) => {
                idToName.set(u.id, u.name);
              });
              const merged = baseReviews.map((r) => ({
                ...r,
                customer_name: idToName.get(r.customer_id) || undefined,
              }));
              setReviews(merged);
            }
          } catch (joinErr) {
            console.error("Unexpected error fetching user names:", joinErr);
            setReviews(baseReviews);
          }
        } else {
          setReviews(baseReviews);
        }
      } catch (err) {
        if (!isMounted) return;
        console.error("Unexpected error fetching reviews:", err);
        setReviews([]);
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    if (productId) fetchReviews();
    return () => {
      isMounted = false;
    };
  }, [productId]);

  const { averageRating, totalRatings } = useMemo(() => {
    const count = reviews.length;
    if (count === 0) return { averageRating: 0, totalRatings: 0 };
    const sum = reviews.reduce((acc, r) => acc + (r.rating || 0), 0);
    const avg = parseFloat((sum / count).toFixed(1));
    return { averageRating: avg, totalRatings: count };
  }, [reviews]);

  const sampleAvatar = imagePath.banner1; // fallback

  return (
    <View style={styles.container}>
      {/* Header */}
      <TouchableOpacity
        onPress={() => setIsExpanded(!isExpanded)}
        style={styles.header}
      >
        <Text style={[styles.headerTitle, { color: colors.darkText }]}>
          Rating & Reviews
        </Text>
        <TouchableOpacity
          style={styles.expandButton}
          onPress={() => setIsExpanded(!isExpanded)}
        >
          <Image
            source={imagePath.backButton}
            style={[
              styles.expandIcon,
              { tintColor: colors.icon },
              { transform: [{ rotate: isExpanded ? "180deg" : "0deg" }] },
            ]}
          />
        </TouchableOpacity>
      </TouchableOpacity>

      {/* Divider */}
      <View style={[styles.divider, { backgroundColor: colors.lightGray }]} />

      {/* Overall Rating - Always visible */}
      <View style={styles.overallRating}>
        <View style={styles.ratingInfo}>
          <Text style={[styles.ratingValue, { color: colors.darkText }]}>
            {averageRating}/5
          </Text>
          <View style={styles.ratingDetails}>
            <Text style={[styles.ratingLabel, { color: colors.darkText }]}>
              Overall Rating
            </Text>
            <Text style={[styles.ratingCount, { color: colors.secondaryText }]}>
              {totalRatings} Ratings
            </Text>
          </View>
        </View>
      </View>

      {/* Divider */}
      <View style={[styles.divider, { backgroundColor: colors.lightGray }]} />

      {/* Collapsible Content - Only show when expanded */}
      {isExpanded && (
        <>
          {/* Reviews List */}
          {loading ? (
            <Text style={[styles.ratingLabel, { color: colors.secondaryText }]}>
              Loading reviews...
            </Text>
          ) : totalRatings === 0 ? (
            <Text style={[styles.ratingLabel, { color: colors.secondaryText }]}>
              No reviews yet
            </Text>
          ) : (
            reviews.slice(0, visibleCount).map((review) => (
              <View key={review.id} style={styles.reviewContainer}>
                <View style={styles.reviewHeader}>
                  <View style={styles.reviewAuthor}>
                    <StarRating rating={review.rating} size={16} />
                    <Text
                      style={[
                        styles.authorName,
                        { color: colors.secondaryText },
                      ]}
                    >
                      {review?.customer_name}
                    </Text>
                  </View>
                </View>

                {review.review_text ? (
                  <View style={styles.reviewContent}>
                    <Text
                      style={[
                        styles.reviewText,
                        { color: colors.secondaryText },
                      ]}
                    >
                      {review.review_text}
                    </Text>
                  </View>
                ) : null}

                {/* Review Images */}
                {Array.isArray(review.images) && review.images.length > 0 ? (
                  <View style={styles.reviewImages}>
                    {review.images.map((imageUri, index) => (
                      <TouchableOpacity
                        key={`${review.id}-${index}`}
                        onPress={() => {
                          setSelectedImages(review.images || []);
                          setSelectedImageIndex(index);
                          setImageViewerVisible(true);
                        }}
                        activeOpacity={0.8}
                      >
                        <Image
                          source={{ uri: imageUri }}
                          style={styles.reviewImage}
                          contentFit="cover"
                          cachePolicy="memory-disk"
                        />
                      </TouchableOpacity>
                    ))}
                  </View>
                ) : null}

                <Text
                  style={[styles.reviewDate, { color: colors.secondaryText }]}
                >
                  {new Date(review.created_at).toLocaleDateString()}
                </Text>
              </View>
            ))
          )}
        </>
      )}

      {/* View All Reviews Button - Show if more than 4 reviews (visible when collapsed or expanded) */}
      {totalRatings > visibleCount && (
        <View style={styles.viewAllContainer}>
          <TouchableOpacity
            style={[
              styles.viewAllButtonContainer,
              { backgroundColor: colors.primary + "15" },
            ]}
            onPress={() => router.push(`/allReviews?productId=${productId}`)}
          >
            <Text style={[styles.viewAllButtonText, { color: colors.primary }]}>
              View All {totalRatings} Reviews
            </Text>
            <Image
              source={imagePath.backButton}
              style={[
                styles.viewAllIcon,
                { tintColor: colors.primary },
                { transform: [{ rotate: "90deg" }] },
              ]}
            />
          </TouchableOpacity>
        </View>
      )}

      {/* Divider */}
      <View style={[styles.divider, { backgroundColor: colors.lightGray }]} />

      {/* Image Viewer Modal */}
      <ImageViewerModal
        visible={imageViewerVisible}
        images={selectedImages}
        initialIndex={selectedImageIndex}
        onClose={() => setImageViewerVisible(false)}
        colors={colors}
      />
    </View>
  );
}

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
    <View style={imageViewerStyles.zoomableImageWrapper}>
      <GestureDetector gesture={composedGesture}>
        <Animated.View
          style={[imageViewerStyles.zoomableImageContainer, animatedStyle]}
        >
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

// Image Viewer Modal Component
interface ImageViewerModalProps {
  visible: boolean;
  images: string[];
  initialIndex: number;
  onClose: () => void;
  colors: any;
}

function ImageViewerModal({
  visible,
  images,
  initialIndex,
  onClose,
  colors,
}: ImageViewerModalProps) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);

  useEffect(() => {
    setCurrentIndex(initialIndex);
  }, [initialIndex, visible]);

  if (!images || images.length === 0) return null;

  const handleSwipe = (direction: "left" | "right") => {
    if (direction === "left" && currentIndex < images.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else if (direction === "right" && currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  // Swipe gesture for navigating between images
  const swipeGesture = Gesture.Pan().onEnd((event) => {
    // Only trigger swipe if horizontal movement is significant and vertical is minimal
    if (
      Math.abs(event.translationX) > 50 &&
      Math.abs(event.translationY) < 100
    ) {
      if (event.translationX > 0) {
        // Swipe right - go to previous image
        handleSwipe("right");
      } else {
        // Swipe left - go to next image
        handleSwipe("left");
      }
    }
  });

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent={true}
    >
      <GestureHandlerRootView style={imageViewerStyles.modalContainer}>
        <View
          style={[
            imageViewerStyles.modalOverlay,
            { backgroundColor: "rgba(0, 0, 0, 0.95)" },
          ]}
        >
          {/* Header with close button */}
          <View style={imageViewerStyles.header}>
            <Text
              style={[
                imageViewerStyles.headerText,
                { color: colors.background },
              ]}
            >
              {currentIndex + 1} / {images.length}
            </Text>
            <TouchableOpacity
              onPress={onClose}
              style={imageViewerStyles.closeButton}
            >
              <Text
                style={[
                  imageViewerStyles.closeButtonText,
                  { color: colors.background },
                ]}
              >
                ✕
              </Text>
            </TouchableOpacity>
          </View>

          {/* Main Image with zoom support */}
          <GestureDetector gesture={swipeGesture}>
            <View style={imageViewerStyles.imageContainer}>
              {Platform.OS === "android" ? (
                <ZoomableImage
                  imageUri={images[currentIndex]}
                  style={imageViewerStyles.fullScreenImage}
                />
              ) : (
                <ScrollView
                  style={imageViewerStyles.scrollView}
                  contentContainerStyle={imageViewerStyles.scrollContent}
                  maximumZoomScale={3}
                  minimumZoomScale={1}
                  showsHorizontalScrollIndicator={false}
                  showsVerticalScrollIndicator={false}
                  bounces={false}
                  bouncesZoom={true}
                  centerContent={true}
                >
                  <Image
                    source={{ uri: images[currentIndex] }}
                    style={imageViewerStyles.fullScreenImage}
                    contentFit="contain"
                    cachePolicy="memory-disk"
                  />
                </ScrollView>
              )}

              {/* Navigation arrows for multiple images */}
              {images.length > 1 && (
                <>
                  {currentIndex > 0 && (
                    <TouchableOpacity
                      style={[
                        imageViewerStyles.navButton,
                        imageViewerStyles.navButtonLeft,
                      ]}
                      onPress={() => handleSwipe("right")}
                    >
                      <Text
                        style={[
                          imageViewerStyles.navButtonText,
                          { color: colors.background },
                        ]}
                      >
                        ‹
                      </Text>
                    </TouchableOpacity>
                  )}
                  {currentIndex < images.length - 1 && (
                    <TouchableOpacity
                      style={[
                        imageViewerStyles.navButton,
                        imageViewerStyles.navButtonRight,
                      ]}
                      onPress={() => handleSwipe("left")}
                    >
                      <Text
                        style={[
                          imageViewerStyles.navButtonText,
                          { color: colors.background },
                        ]}
                      >
                        ›
                      </Text>
                    </TouchableOpacity>
                  )}
                </>
              )}
            </View>
          </GestureDetector>

          {/* Thumbnail strip for multiple images */}
          {images.length > 1 && (
            <View
              style={[
                imageViewerStyles.thumbnailsContainer,
                { backgroundColor: "rgba(255, 255, 255, 0.1)" },
              ]}
            >
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={imageViewerStyles.thumbnailsScroll}
              >
                {images.map((imageUri, index) => (
                  <TouchableOpacity
                    key={index}
                    style={[
                      imageViewerStyles.thumbnail,
                      currentIndex === index &&
                        imageViewerStyles.selectedThumbnail,
                    ]}
                    onPress={() => setCurrentIndex(index)}
                  >
                    <Image
                      source={{ uri: imageUri }}
                      style={imageViewerStyles.thumbnailImage}
                      contentFit="cover"
                      cachePolicy="memory-disk"
                    />
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: heightToDp(1), // 8px
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    // paddingVertical: heightToDp(1.75), // 14px
  },
  headerTitle: {
    fontSize: widthToDp(4.8), // 18px
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  expandButton: {
    width: widthToDp(6), // 24px
    height: widthToDp(6), // 24px
    alignItems: "center",
    justifyContent: "center",
  },
  expandIcon: {
    width: widthToDp(3), // 12px
    height: widthToDp(3), // 12px
  },
  divider: {
    height: 1,
    width: "100%",
  },
  overallRating: {
    paddingVertical: heightToDp(0.5), // 4px
  },
  ratingInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: widthToDp(2.13), // 8px
  },
  ratingValue: {
    fontSize: widthToDp(6.4), // 24px
    fontWeight: "700",
    fontFamily: "Poppins",
  },
  ratingDetails: {
    gap: heightToDp(0.5), // 4px
  },
  ratingLabel: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  ratingCount: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "400",
    fontFamily: "Poppins",
  },
  reviewContainer: {
    // paddingHorizontal: widthToDp(5.33), // 20px
    gap: heightToDp(1.5), // 12px
  },
  reviewHeader: {
    marginBottom: heightToDp(1), // 8px
  },
  reviewAuthor: {
    flexDirection: "row",
    alignItems: "center",
    gap: widthToDp(4.27), // 16px
  },
  authorName: {
    fontSize: widthToDp(4.8), // 18px
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  reviewContent: {
    gap: heightToDp(1), // 8px
  },
  reviewTitle: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "700",
    fontFamily: "Poppins",
  },
  reviewText: {
    fontSize: widthToDp(3.73), // 14px
    fontWeight: "400",
    fontFamily: "Poppins",
    // lineHeight: 22,
    letterSpacing: 0.2,
  },
  reviewImages: {
    flexDirection: "row",
    gap: widthToDp(4.27), // 16px
  },
  reviewImage: {
    width: widthToDp(12), // 48px
    height: widthToDp(12), // 48px
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: "#A7A5AF",
  },
  reviewDate: {
    fontSize: widthToDp(3.73), // 14px
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  viewAllContainer: {
    paddingVertical: heightToDp(1.75), // 14px
  },
  viewAllButtonContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: heightToDp(1.5), // 12px
    paddingHorizontal: widthToDp(4), // 15px
    borderRadius: widthToDp(2), // 8px
    gap: widthToDp(2), // 8px
  },
  viewAllButtonText: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  viewAllIcon: {
    width: widthToDp(3.73), // 14px
    height: widthToDp(3.73), // 14px
  },
});

// Image Viewer Styles
const imageViewerStyles = StyleSheet.create({
  modalContainer: {
    flex: 1,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: widthToDp(5),
    paddingTop: heightToDp(6),
    paddingBottom: heightToDp(2),
    zIndex: 10,
  },
  headerText: {
    fontSize: widthToDp(4.27),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  closeButton: {
    width: widthToDp(10),
    height: widthToDp(10),
    borderRadius: widthToDp(5),
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  closeButtonText: {
    fontSize: widthToDp(6),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  imageContainer: {
    flex: 1,
    width: "100%",
    justifyContent: "center",
    alignItems: "center",
  },
  scrollView: {
    flex: 1,
    width: "100%",
  },
  scrollContent: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  fullScreenImage: {
    width: screenWidth,
    height: screenHeight * 0.7,
  },
  navButton: {
    position: "absolute",
    top: "50%",
    width: widthToDp(12),
    height: widthToDp(12),
    borderRadius: widthToDp(6),
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 10,
  },
  navButtonLeft: {
    left: widthToDp(5),
  },
  navButtonRight: {
    right: widthToDp(5),
  },
  navButtonText: {
    fontSize: widthToDp(8),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  thumbnailsContainer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingVertical: heightToDp(2),
    paddingHorizontal: widthToDp(2),
  },
  thumbnailsScroll: {
    gap: widthToDp(2),
    paddingHorizontal: widthToDp(2),
  },
  thumbnail: {
    width: widthToDp(12),
    height: widthToDp(12),
    borderRadius: 8,
    borderWidth: 2,
    borderColor: "rgba(255, 255, 255, 0.3)",
    overflow: "hidden",
  },
  selectedThumbnail: {
    borderColor: "#115740",
    borderWidth: 3,
  },
  thumbnailImage: {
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
