import supabase from "@/constants/supabase";
import { CreateReviewData, Review } from "@/src/types/reviews";
import { useState } from "react";
import { useUserProfile } from "./useUserProfile";

export const useReviews = () => {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { userProfile } = useUserProfile();

  // Check if a review exists for a specific order
  const checkReviewExists = async (orderId: string): Promise<boolean> => {
    if (!userProfile?.id) return false;

    try {
      const { data, error } = await supabase
        .from("reviews")
        .select("id")
        .eq("order_id", orderId)
        .eq("customer_id", userProfile.id)
        .single();

      if (error && error.code !== "PGRST116") {
        // PGRST116 is "no rows returned"
        console.error("Error checking review:", error);
        return false;
      }

      return !!data;
    } catch (err) {
      console.error("Error checking review:", err);
      return false;
    }
  };

  // Get review for a specific order
  const getReviewByOrderId = async (
    orderId: string
  ): Promise<Review | null> => {
    if (!userProfile?.id) return null;

    try {
      const { data, error } = await supabase
        .from("reviews")
        .select("*")
        .eq("order_id", orderId)
        .eq("customer_id", userProfile.id)
        .single();

      if (error) {
        console.error("Error fetching review:", error);
        return null;
      }

      return data;
    } catch (err) {
      console.error("Error fetching review:", err);
      return null;
    }
  };

  // Create a new review
  const createReview = async (
    reviewData: CreateReviewData
  ): Promise<Review | null> => {
    if (!userProfile?.id) return null;

    try {
      setLoading(true);
      setError(null);

      const { data, error } = await supabase
        .from("reviews")
        .insert([reviewData])
        .select()
        .single();

      if (error) {
        console.error("Error creating review:", error);
        setError(error.message);
        return null;
      }

      // Add the new review to the local state
      setReviews((prev) => [...prev, data]);
      return data;
    } catch (err) {
      console.error("Error creating review:", err);
      setError("Failed to create review");
      return null;
    } finally {
      setLoading(false);
    }
  };

  // Update an existing review
  const updateReview = async (
    reviewId: string,
    updateData: Partial<Review>
  ): Promise<Review | null> => {
    if (!userProfile?.id) return null;

    try {
      setLoading(true);
      setError(null);

      const { data, error } = await supabase
        .from("reviews")
        .update(updateData)
        .eq("id", reviewId)
        .eq("customer_id", userProfile.id)
        .select()
        .single();

      if (error) {
        console.error("Error updating review:", error);
        setError(error.message);
        return null;
      }

      // Update the review in local state
      setReviews((prev) =>
        prev.map((review) => (review.id === reviewId ? data : review))
      );
      return data;
    } catch (err) {
      console.error("Error updating review:", err);
      setError("Failed to update review");
      return null;
    } finally {
      setLoading(false);
    }
  };

  // Delete a review
  const deleteReview = async (reviewId: string): Promise<boolean> => {
    if (!userProfile?.id) return false;

    try {
      setLoading(true);
      setError(null);

      const { error } = await supabase
        .from("reviews")
        .delete()
        .eq("id", reviewId)
        .eq("customer_id", userProfile.id);

      if (error) {
        console.error("Error deleting review:", error);
        setError(error.message);
        return false;
      }

      // Remove the review from local state
      setReviews((prev) => prev.filter((review) => review.id !== reviewId));
      return true;
    } catch (err) {
      console.error("Error deleting review:", err);
      return false;
    } finally {
      setLoading(false);
    }
  };

  return {
    reviews,
    loading,
    error,
    checkReviewExists,
    getReviewByOrderId,
    createReview,
    updateReview,
    deleteReview,
  };
};
