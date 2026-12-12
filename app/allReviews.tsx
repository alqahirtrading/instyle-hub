import { ThemedView } from "@/components/ThemedView";
import BackButton from "@/components/ui/BackButton";
import { Colors } from "@/constants/Colors";
import { heightToDp, widthToDp } from "@/constants/Responsive";
import supabase from "@/constants/supabase";
import { useColorScheme } from "@/hooks/useColorScheme";
import { Review } from "@/src/types/reviews";
import { router, useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import StarRating from "../components/StarRating";

const REVIEWS_PER_PAGE = 10;

export default function AllReviewsScreen() {
  const { productId } = useLocalSearchParams<{ productId: string }>();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  type ReviewWithUserName = Review & { customer_name?: string };
  const [reviews, setReviews] = useState<ReviewWithUserName[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { averageRating, totalRatings } = useMemo(() => {
    const count = reviews.length;
    if (count === 0) return { averageRating: 0, totalRatings: 0 };
    const sum = reviews.reduce((acc, r) => acc + (r.rating || 0), 0);
    const avg = parseFloat((sum / count).toFixed(1));
    return { averageRating: avg, totalRatings: count };
  }, [reviews]);

  const fetchReviews = useCallback(
    async (page: number, append: boolean = false) => {
      if (!productId) return;

      try {
        if (page === 1) {
          setLoading(true);
        } else {
          setLoadingMore(true);
        }
        setError(null);

        const offset = (page - 1) * REVIEWS_PER_PAGE;
        const { data, error: fetchError } = await supabase
          .from("reviews")
          .select("*")
          .eq("product_id", productId)
          .order("created_at", { ascending: false })
          .range(offset, offset + REVIEWS_PER_PAGE - 1);

        if (fetchError) {
          console.error("Error fetching reviews:", fetchError);
          setError(fetchError.message);
          return;
        }

        const baseReviews: ReviewWithUserName[] =
          (data || []) as ReviewWithUserName[];

        // Fetch customer names
        const customerIds = Array.from(
          new Set(baseReviews.map((r) => r.customer_id).filter(Boolean))
        );

        if (customerIds.length > 0) {
          try {
            const { data: usersData, error: usersError } = await supabase
              .from("users")
              .select("id, name")
              .in("id", customerIds as string[]);

            if (!usersError && usersData) {
              const idToName = new Map<string, string>();
              usersData.forEach((u: any) => {
                idToName.set(u.id, u.name);
              });
              const merged = baseReviews.map((r) => ({
                ...r,
                customer_name: idToName.get(r.customer_id) || undefined,
              }));

              if (append) {
                setReviews((prev) => [...prev, ...merged]);
              } else {
                setReviews(merged);
              }

              // Check if there are more reviews
              setHasMore(merged.length === REVIEWS_PER_PAGE);
            } else {
              if (append) {
                setReviews((prev) => [...prev, ...baseReviews]);
              } else {
                setReviews(baseReviews);
              }
              setHasMore(baseReviews.length === REVIEWS_PER_PAGE);
            }
          } catch (joinErr) {
            console.error("Unexpected error fetching user names:", joinErr);
            if (append) {
              setReviews((prev) => [...prev, ...baseReviews]);
            } else {
              setReviews(baseReviews);
            }
            setHasMore(baseReviews.length === REVIEWS_PER_PAGE);
          }
        } else {
          if (append) {
            setReviews((prev) => [...prev, ...baseReviews]);
          } else {
            setReviews(baseReviews);
          }
          setHasMore(baseReviews.length === REVIEWS_PER_PAGE);
        }
      } catch (err) {
        console.error("Unexpected error fetching reviews:", err);
        setError("Failed to load reviews");
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [productId]
  );

  useEffect(() => {
    if (productId) {
      fetchReviews(1, false);
    }
  }, [productId, fetchReviews]);

  const handleLoadMore = useCallback(() => {
    if (!loadingMore && hasMore) {
      const nextPage = currentPage + 1;
      setCurrentPage(nextPage);
      fetchReviews(nextPage, true);
    }
  }, [currentPage, hasMore, loadingMore, fetchReviews]);

  const renderReviewItem = useCallback(
    ({ item }: { item: ReviewWithUserName }) => (
      <View style={styles.reviewContainer}>
        <View style={styles.reviewHeader}>
          <View style={styles.reviewAuthor}>
            <StarRating rating={item.rating} size={16} />
            <Text style={[styles.authorName, { color: colors.secondaryText }]}>
              {item?.customer_name || "Anonymous"}
            </Text>
          </View>
        </View>

        {item.review_text ? (
          <View style={styles.reviewContent}>
            <Text style={[styles.reviewText, { color: colors.secondaryText }]}>
              {item.review_text}
            </Text>
          </View>
        ) : null}

        {/* Review Images */}
        {Array.isArray(item.images) && item.images.length > 0 ? (
          <View style={styles.reviewImages}>
            {item.images.map((imageUri, index) => (
              <Image
                key={`${item.id}-${index}`}
                source={{ uri: imageUri }}
                style={styles.reviewImage}
                resizeMode="cover"
              />
            ))}
          </View>
        ) : null}

        <Text style={[styles.reviewDate, { color: colors.secondaryText }]}>
          {new Date(item.created_at).toLocaleDateString()}
        </Text>
      </View>
    ),
    [colors]
  );

  const renderFooter = useCallback(() => {
    if (!loadingMore) return null;
    return (
      <View style={styles.footerLoader}>
        <ActivityIndicator size="small" color={colors.primary} />
        <Text
          style={[styles.loadingMoreText, { color: colors.secondaryText }]}
        >
          Loading more reviews...
        </Text>
      </View>
    );
  }, [loadingMore, colors]);

  const renderEmpty = useCallback(() => {
    if (loading) return null;
    return (
      <View style={styles.emptyContainer}>
        <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
          No reviews yet
        </Text>
      </View>
    );
  }, [loading, colors]);

  if (!productId) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <ThemedView style={styles.container}>
          <View style={styles.header}>
            <BackButton />
            <Text style={[styles.headerTitle, { color: colors.darkText }]}>
              All Reviews
            </Text>
            <View style={styles.headerSpacer} />
          </View>
          <View style={styles.errorContainer}>
            <Text style={[styles.errorText, { color: colors.danger }]}>
              Product ID is required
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
          <BackButton />
          <Text style={[styles.headerTitle, { color: colors.darkText }]}>
            All Reviews
          </Text>
          <View style={styles.headerSpacer} />
        </View>

        {/* Overall Rating Summary */}
        <View style={styles.ratingSummary}>
          <View style={styles.ratingInfo}>
            <Text style={[styles.ratingValue, { color: colors.darkText }]}>
              {averageRating}/5
            </Text>
            <View style={styles.ratingDetails}>
              <Text style={[styles.ratingLabel, { color: colors.darkText }]}>
                Overall Rating
              </Text>
              <Text style={[styles.ratingCount, { color: colors.secondaryText }]}>
                {totalRatings} {totalRatings === 1 ? "Review" : "Reviews"}
              </Text>
            </View>
          </View>
        </View>

        {/* Divider */}
        <View style={[styles.divider, { backgroundColor: colors.lightGray }]} />

        {/* Reviews List */}
        {loading && reviews.length === 0 ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[styles.loadingText, { color: colors.secondaryText }]}>
              Loading reviews...
            </Text>
          </View>
        ) : error ? (
          <View style={styles.errorContainer}>
            <Text style={[styles.errorText, { color: colors.danger }]}>
              {error}
            </Text>
          </View>
        ) : (
          <FlatList
            data={reviews}
            renderItem={renderReviewItem}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            onEndReached={handleLoadMore}
            onEndReachedThreshold={0.5}
            ListFooterComponent={renderFooter}
            ListEmptyComponent={renderEmpty}
          />
        )}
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
  ratingSummary: {
    paddingHorizontal: widthToDp(5),
    paddingVertical: heightToDp(2),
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
  divider: {
    height: 1,
    width: "100%",
  },
  listContent: {
    paddingHorizontal: widthToDp(5),
    paddingBottom: heightToDp(4),
  },
  reviewContainer: {
    paddingVertical: heightToDp(2),
    gap: heightToDp(1.5), // 12px
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0, 0, 0, 0.1)",
  },
  reviewHeader: {
    marginBottom: heightToDp(0.5),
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
  reviewText: {
    fontSize: widthToDp(3.73), // 14px
    fontWeight: "400",
    fontFamily: "Poppins",
    letterSpacing: 0.2,
  },
  reviewImages: {
    flexDirection: "row",
    gap: widthToDp(4.27), // 16px
    flexWrap: "wrap",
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
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: heightToDp(10),
  },
  loadingText: {
    marginTop: heightToDp(2),
    fontSize: widthToDp(4),
    fontFamily: "Poppins",
  },
  footerLoader: {
    paddingVertical: heightToDp(2),
    alignItems: "center",
    justifyContent: "center",
    gap: heightToDp(1),
  },
  loadingMoreText: {
    fontSize: widthToDp(3.73),
    fontFamily: "Poppins",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: heightToDp(10),
  },
  emptyText: {
    fontSize: widthToDp(4.5),
    fontFamily: "Poppins",
    textAlign: "center",
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: heightToDp(10),
  },
  errorText: {
    fontSize: widthToDp(4.5),
    fontFamily: "Poppins",
    textAlign: "center",
  },
});

