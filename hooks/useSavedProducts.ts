import { useEffect, useRef } from "react";
import {
  fetchSavedProducts,
  saveProduct,
  unsaveProduct,
} from "../src/actions/authActions";
import { useAppDispatch, useAppSelector } from "../src/store/hooks";

export const useSavedProducts = () => {
  const dispatch = useAppDispatch();
  const {
    savedProductIds,
    savedProductsLoading,
    savedProductsError,
    isAuthenticated,
  } = useAppSelector((state) => state.auth);

  const hasInitialized = useRef(false);

  // Fetch saved products only once when user is authenticated
  useEffect(() => {
    if (isAuthenticated && !hasInitialized.current) {
      hasInitialized.current = true;
      dispatch(fetchSavedProducts());
    }
  }, [isAuthenticated]);

  const handleSaveProduct = async (productId: string) => {
    if (!isAuthenticated) {
      return { success: false, error: "Please login to save products" };
    }

    try {
      await dispatch(saveProduct({ productId })).unwrap();
      return { success: true };
    } catch (error) {
      return { success: false, error: error as string };
    }
  };

  const handleUnsaveProduct = async (productId: string) => {
    if (!isAuthenticated) {
      return { success: false, error: "Please login to manage saved products" };
    }

    try {
      await dispatch(unsaveProduct({ productId })).unwrap();
      return { success: true };
    } catch (error) {
      return { success: false, error: error as string };
    }
  };

  const toggleSaveProduct = async (productId: string) => {
    const isSaved = savedProductIds.includes(productId);

    if (isSaved) {
      return await handleUnsaveProduct(productId);
    } else {
      return await handleSaveProduct(productId);
    }
  };

  const isProductSaved = (productId: string) => {
   // Initialize with empty array if undefined
   const productIds = savedProductIds || [];
   return productIds.includes(productId);
  };

  return {
    savedProductIds,
    savedProductsLoading,
    savedProductsError,
    isAuthenticated,
    handleSaveProduct,
    handleUnsaveProduct,
    toggleSaveProduct,
    isProductSaved,
    refreshSavedProducts: () => dispatch(fetchSavedProducts()),
  };
};
