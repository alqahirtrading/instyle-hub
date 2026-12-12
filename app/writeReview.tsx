import ImagePickerComponent from "@/components/ImagePicker";
import StarRating from "@/components/StarRating";
import { ThemedView } from "@/components/ThemedView";
import BackButton from "@/components/ui/BackButton";
import { Colors } from "@/constants/Colors";
import { heightToDp, widthToDp } from "@/constants/Responsive";
import supabase from "@/constants/supabase";
import { useColorScheme } from "@/hooks/useColorScheme";
import { useUserProfile } from "@/hooks/useUserProfile";
import { Order } from "@/src/types/orders";
import { CreateReviewData } from "@/src/types/reviews";
import * as FileSystem from "expo-file-system/legacy";
import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useReviews } from "../hooks/useReviews";
import { useAppDispatch, useAppSelector } from "../src/store/hooks";
import { updateProductRatings } from "../src/slices/productsSlice";
import { invalidateCache } from "../src/slices/homepageSectionsSlice";

export default function WriteReviewScreen() {
  const { orderId, productId } = useLocalSearchParams<{
    orderId: string;
    productId: string;
  }>();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const { userProfile } = useUserProfile();
  const { createReview } = useReviews();
  const dispatch = useAppDispatch();

  // Get orders from Redux store
  const { orders } = useAppSelector((state) => state.orders);

  const [rating, setRating] = useState(5);
  const [reviewText, setReviewText] = useState("");
  const [loading, setLoading] = useState(false);
  const [order, setOrder] = useState<Order | null>(null);
  const [selectedImages, setSelectedImages] = useState<string[]>([]);

  useEffect(() => {
    if (!orderId || !productId) {
      Alert.alert("Error", "Order ID and Product ID are required");
      router.back();
      return;
    }

    // Get order from Redux store
    const foundOrder = orders.find((order) => order.id === orderId);
    if (foundOrder) {
      setOrder(foundOrder);
    } else {
      Alert.alert("Error", "Order not found");
      router.back();
    }
  }, [orderId, productId, orders]);

  const handleImagesChange = (images: string[]) => {
    setSelectedImages(images);
  };

  // --- Image upload to Supabase logic (adapted from addNewProduct.tsx) ---
  const uploadImagesToSupabase = async (
    imageUris: string[]
  ): Promise<string[]> => {
    if (!userProfile) return [];
    const uploadedUrls: string[] = [];

    for (let i = 0; i < imageUris.length; i++) {
      const uri = imageUris[i];
      try {
        // Skip if already a Supabase URL
        if (uri.startsWith("https://") && uri.includes("supabase.co")) {
          uploadedUrls.push(uri);
          continue;
        }

        // Generate unique filename - extract clean extension
        let fileExt = "jpg";
        if (uri.startsWith("file://")) {
          const pathParts = uri.split("/");
          const fileName = pathParts[pathParts.length - 1];
          const extMatch = fileName.match(/\.([^.]+)$/);
          fileExt = extMatch ? extMatch[1].toLowerCase() : "jpg";
        } else if (uri.includes(".")) {
          const uriWithoutQuery = uri.split("?")[0];
          const extMatch = uriWithoutQuery.match(/\.([^.]+)$/);
          fileExt = extMatch ? extMatch[1].toLowerCase() : "jpg";
        }

        // Normalize extension
        if (fileExt === "jpg") fileExt = "jpeg";
        if (!["jpeg", "png", "gif", "webp"].includes(fileExt)) {
          fileExt = "jpeg";
        }

        const randomString = Math.random().toString(36).substring(2, 8);
        const fileName = `${Date.now()}-${randomString}.${fileExt}`;
        const filePath = `reviews/${userProfile.id}/${fileName}`;
        const contentType = `image/${fileExt}`;

        // For React Native, convert to ArrayBuffer (recommended approach)
        let uploadData: any;

        if (uri.startsWith("file://")) {
          // Get file info to verify it exists
          const fileInfo = await FileSystem.getInfoAsync(uri);
          if (!fileInfo.exists) {
            throw new Error("File does not exist");
          }
          if (fileInfo.size === 0) {
            throw new Error("File is empty");
          }

          // Read file as base64 (reliable in React Native)
          const base64 = await FileSystem.readAsStringAsync(uri, {
            encoding: "base64" as any,
          });

          if (!base64 || base64.length === 0) {
            throw new Error("Failed to read file as base64");
          }

          // Convert base64 to ArrayBuffer (recommended for React Native with Supabase)
          const binaryString = atob(base64);
          const bytes = new Uint8Array(binaryString.length);
          for (let j = 0; j < binaryString.length; j++) {
            bytes[j] = binaryString.charCodeAt(j);
          }
          uploadData = bytes.buffer;
        } else if (uri.startsWith("data:")) {
          // For data URIs, convert to ArrayBuffer
          const response = await fetch(uri);
          if (!response.ok) {
            throw new Error(
              `Failed to fetch data URI: ${response.status} ${response.statusText}`
            );
          }

          const blob = await response.blob();
          if (blob.size === 0) {
            throw new Error("Blob is empty - no image data received");
          }

          // Read blob as base64 using FileReader approach (React Native compatible)
          const reader = new FileReader();
          const base64Promise = new Promise<string>((resolve, reject) => {
            reader.onloadend = () => {
              const result = reader.result as string;
              // Remove data URL prefix if present
              const base64 = result.includes(",")
                ? result.split(",")[1]
                : result;
              resolve(base64);
            };
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });

          const base64 = await base64Promise;
          if (!base64 || base64.length === 0) {
            throw new Error("Failed to convert blob to base64");
          }

          // Convert base64 to ArrayBuffer
          const binaryString = atob(base64);
          const bytes = new Uint8Array(binaryString.length);
          for (let j = 0; j < binaryString.length; j++) {
            bytes[j] = binaryString.charCodeAt(j);
          }
          uploadData = bytes.buffer;
        } else {
          // For remote URIs, fetch and convert to ArrayBuffer
          const response = await fetch(uri);
          if (!response.ok) {
            throw new Error(
              `Failed to fetch image: ${response.status} ${response.statusText}`
            );
          }

          const blob = await response.blob();
          if (blob.size === 0) {
            throw new Error("Blob is empty - no image data received");
          }

          // Read blob as base64 using FileReader approach (React Native compatible)
          const reader = new FileReader();
          const base64Promise = new Promise<string>((resolve, reject) => {
            reader.onloadend = () => {
              const result = reader.result as string;
              // Remove data URL prefix if present
              const base64 = result.includes(",")
                ? result.split(",")[1]
                : result;
              resolve(base64);
            };
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });

          const base64 = await base64Promise;
          if (!base64 || base64.length === 0) {
            throw new Error("Failed to convert blob to base64");
          }

          // Convert base64 to ArrayBuffer
          const binaryString = atob(base64);
          const bytes = new Uint8Array(binaryString.length);
          for (let j = 0; j < binaryString.length; j++) {
            bytes[j] = binaryString.charCodeAt(j);
          }
          uploadData = bytes.buffer;
        }

        // Upload to Supabase
        const { data, error } = await supabase.storage
          .from("product-images")
          .upload(filePath, uploadData, {
            contentType: contentType,
            cacheControl: "3600",
            upsert: false,
          });

        if (error) {
          throw new Error(`Failed to upload image: ${error.message}`);
        }

        // Get public URL
        const { data: urlData } = supabase.storage
          .from("product-images")
          .getPublicUrl(filePath);

        uploadedUrls.push(urlData.publicUrl);
      } catch (error) {
        console.error(`Error uploading review image ${i + 1}:`, error);
        throw new Error(
          `Failed to upload image ${i + 1}: ${
            error instanceof Error ? error.message : "Unknown error"
          }`
        );
      }
    }
    return uploadedUrls;
  };

  const handleSubmitReview = async () => {
    if (!order || !userProfile) {
      Alert.alert("Error", "Order or user information not available");
      return;
    }
    if (rating < 1) {
      Alert.alert("Error", "Please select a rating");
      return;
    }
    setLoading(true);
    try {
      // Upload images to Supabase and get public URLs
      const uploadedImageUrls = await uploadImagesToSupabase(selectedImages);
      const reviewData: CreateReviewData = {
        customer_id: userProfile.id,
        merchant_id: order.product_owner_id,
        product_id: productId,
        order_id: order.id,
        rating,
        review_text: reviewText.trim() || undefined,
        images: uploadedImageUrls,
      };
      const createdReview = await createReview(reviewData);
      if (createdReview) {
        // Fetch updated product ratings from database
        // The database trigger should have already updated the product's ratings
        try {
          const { data: updatedProduct, error: productError } = await supabase
            .from("products")
            .select("average_rating, review_count")
            .eq("id", productId)
            .single();

          if (!productError && updatedProduct) {
            // Update the product ratings in Redux store
            dispatch(
              updateProductRatings({
                productId,
                average_rating:
                  updatedProduct.average_rating !== null &&
                  updatedProduct.average_rating !== undefined
                    ? parseFloat(updatedProduct.average_rating.toString())
                    : undefined,
                review_count:
                  updatedProduct.review_count !== null &&
                  updatedProduct.review_count !== undefined
                    ? parseInt(updatedProduct.review_count.toString(), 10)
                    : undefined,
              })
            );
            // Invalidate homepage sections cache so they refetch with updated ratings
            dispatch(invalidateCache());
          }
        } catch (err) {
          console.error("Error fetching updated product ratings:", err);
          // Don't fail the review submission if this fails
        }

        Alert.alert("Success", "Review submitted successfully!", [
          {
            text: "OK",
            onPress: () => router.back(),
          },
        ]);
      } else {
        Alert.alert("Error", "Failed to submit review. Please try again.");
      }
    } catch (error) {
      console.error("Error submitting review:", error);
      Alert.alert("Error", "An unexpected error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleBackPress = () => {
    router.back();
  };

  if (!order) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <ThemedView style={styles.container}>
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[styles.loadingText, { color: colors.secondaryText }]}>
              Loading order details...
            </Text>
          </View>
        </ThemedView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ThemedView style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <BackButton onPress={handleBackPress} />
          <Text style={[styles.headerTitle, { color: colors.darkText }]}>
            Write a Review
          </Text>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {/* Order Info */}
          <View style={styles.orderInfo}>
            <Text style={[styles.orderInfoTitle, { color: colors.darkText }]}>
              Order #{order.order_id || order.order_number}
            </Text>
            <Text
              style={[
                styles.orderInfoSubtitle,
                { color: colors.secondaryText },
              ]}
            >
              How was your experience with this order?
            </Text>
          </View>

          {/* Rating Section */}
          <View style={styles.ratingSection}>
            <Text style={[styles.ratingTitle, { color: colors.darkText }]}>
              Rate your experience
            </Text>
            <View style={styles.starContainer}>
              <StarRating
                rating={rating}
                size={40}
                onRatingChange={setRating}
                interactive={true}
              />
            </View>
            <Text style={[styles.ratingText, { color: colors.secondaryText }]}>
              {rating === 1
                ? "Poor"
                : rating === 2
                ? "Fair"
                : rating === 3
                ? "Good"
                : rating === 4
                ? "Very Good"
                : "Excellent"}
            </Text>
          </View>

          {/* Review Text Section */}
          <View style={styles.reviewSection}>
            <Text style={[styles.reviewTitle, { color: colors.darkText }]}>
              Write your review (optional)
            </Text>
            <TextInput
              style={[
                styles.reviewInput,
                {
                  borderColor: colors.borderColor,
                  color: colors.text,
                  backgroundColor: colors.background,
                },
              ]}
              placeholder="Share your thoughts about this order..."
              placeholderTextColor={colors.placeholderText}
              value={reviewText}
              onChangeText={setReviewText}
              multiline
              numberOfLines={6}
              textAlignVertical="top"
            />
          </View>

          {/* Image Upload Section */}
          <View style={styles.imageSection}>
            <Text style={[styles.imageTitle, { color: colors.darkText }]}>
              Add photos (optional)
            </Text>
            <ImagePickerComponent
              images={selectedImages}
              onImagesChange={handleImagesChange}
              maxImages={5}
            />
          </View>

          {/* Submit Button */}
          <TouchableOpacity
            style={[
              styles.submitButton,
              {
                backgroundColor: loading ? colors.lightGray : colors.primary,
              },
            ]}
            onPress={handleSubmitReview}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator size="small" color={colors.background} />
            ) : (
              <Text
                style={[styles.submitButtonText, { color: colors.buttonText }]}
              >
                Submit Review
              </Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </ThemedView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: widthToDp(5),
    paddingVertical: heightToDp(2),
    marginTop: heightToDp(2),
  },
  headerTitle: {
    fontSize: widthToDp(6),
    fontWeight: "700",
    fontFamily: "Poppins",
  },
  headerSpacer: {
    width: widthToDp(11),
  },
  content: {
    flex: 1,
    paddingHorizontal: widthToDp(5),
  },
  orderInfo: {
    marginTop: heightToDp(3),
    marginBottom: heightToDp(4),
  },
  orderInfoTitle: {
    fontSize: widthToDp(5),
    fontWeight: "600",
    fontFamily: "SF Pro",
    marginBottom: heightToDp(1),
  },
  orderInfoSubtitle: {
    fontSize: widthToDp(4),
    fontFamily: "SF Pro",
  },
  ratingSection: {
    alignItems: "center",
    marginBottom: heightToDp(4),
  },
  ratingTitle: {
    fontSize: widthToDp(4.5),
    fontWeight: "600",
    fontFamily: "SF Pro",
    marginBottom: heightToDp(2),
  },
  starContainer: {
    marginBottom: heightToDp(1),
  },
  ratingText: {
    fontSize: widthToDp(4),
    fontFamily: "SF Pro",
    fontWeight: "500",
  },
  reviewSection: {
    marginBottom: heightToDp(4),
  },
  reviewTitle: {
    fontSize: widthToDp(4.5),
    fontWeight: "600",
    fontFamily: "SF Pro",
    marginBottom: heightToDp(2),
  },
  reviewInput: {
    borderWidth: 1,
    borderRadius: widthToDp(2),
    padding: widthToDp(4),
    fontSize: widthToDp(4),
    fontFamily: "SF Pro",
    minHeight: heightToDp(15),
  },
  submitButton: {
    paddingVertical: heightToDp(2),
    paddingHorizontal: widthToDp(4),
    borderRadius: widthToDp(2),
    alignItems: "center",
    justifyContent: "center",
    marginBottom: heightToDp(4),
  },
  submitButtonText: {
    fontSize: widthToDp(4.5),
    fontWeight: "600",
    fontFamily: "SF Pro",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: heightToDp(2),
    fontSize: widthToDp(4),
  },
  imageSection: {
    marginBottom: heightToDp(4),
  },
  imageTitle: {
    fontSize: widthToDp(4.5),
    fontWeight: "600",
    fontFamily: "SF Pro",
    marginBottom: heightToDp(2),
  },
});
