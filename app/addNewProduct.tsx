import * as FileSystem from "expo-file-system/legacy";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";
import { imagePath } from "../assets/images/imagepath";
import CustomDropdown from "../components/CustomDropdown";
import DynamicFieldSelector from "../components/DynamicFieldSelector";
import DynamicFields from "../components/DynamicFields";
import ImagePickerComponent from "../components/ImagePicker";
import MultiSelectDropdown from "../components/MultiSelectDropdown";
import CustomButton from "../components/ui/CustomButton";
import CustomTextInput from "../components/ui/CustomTextInput";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import supabase from "../constants/supabase";
import { useColorScheme } from "../hooks/useColorScheme";
import { useUserProfile } from "../hooks/useUserProfile";

/**
 * Compress an image for upload to reduce size and avoid failures.
 * Uses expo-image-manipulator, but falls back safely if unavailable.
 */
async function compressImageForUpload(uri: string): Promise<string> {
  try {
    // Manipulator works best with local files. If we get a remote URL, keep it as-is.
    if (!uri.startsWith("file://") && !uri.startsWith("content://")) {
      return uri;
    }

    // Dynamic import so the app doesn't crash at startup if the native module
    // isn't present in the current runtime (e.g., outdated Expo Go / dev client).
    const ImageManipulator = await import("expo-image-manipulator");

    // Resize long-edge down to ~1600px and compress as JPEG.
    // This greatly improves iOS load times and reduces bandwidth.
    const result = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: 1600 } }],
      {
        compress: 0.75,
        format: ImageManipulator.SaveFormat.JPEG,
      },
    );

    return result?.uri || uri;
  } catch {
    // Safe fallback: never crash the product flow if compression fails.
    return uri;
  }
}

/**
 * Build a detailed error message for alerts (Supabase code/details/hint + message).
 */
function getDetailedErrorMessage(error: unknown): string {
  if (error == null) return "An unknown error occurred.";
  const err = error as Record<string, unknown>;
  const message = typeof err?.message === "string" ? err.message : String(error);
  const parts = [message];
  if (typeof err?.code === "string" && err.code) {
    parts.push(`Code: ${err.code}`);
  }
  if (typeof err?.details === "string" && err.details) {
    parts.push(`Details: ${err.details}`);
  }
  if (typeof err?.hint === "string" && err.hint) {
    parts.push(`Hint: ${err.hint}`);
  }
  return parts.join("\n");
}

/** Generates a unique storage filename: YYYYMMDD-HHmmss + 12-char random + index + ext (RN-safe, no crypto) */
function getUniqueStorageFileName(fileExt: string, index: number): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const h = String(now.getHours()).padStart(2, "0");
  const min = String(now.getMinutes()).padStart(2, "0");
  const s = String(now.getSeconds()).padStart(2, "0");
  const dateTime = `${y}${m}${d}-${h}${min}${s}`;
  const randomPart = Math.random().toString(36).substring(2, 14);
  return `${dateTime}-${randomPart}-${index}.${fileExt}`;
}

interface Category {
  id: string;
  name: string;
}

interface Subcategory {
  id: string;
  name: string;
  category_id: string;
}

interface ProductFormData {
  name: string;
  description: string;
  image_urls: string[];
  price: string;
  quantity: string;
  category_id: string;
  subcategory_ids: string[];
  sku?: string; // Auto-generated, read-only

  // Dynamic fields
  has_variants?: boolean;
  variants?: Array<{
    id: string;
    size: string | null;
    color: string | null;
    quantity: number;
  }>;
  has_size_chart?: boolean;
  size_chart_image?: string; // Kept for backward compatibility
  size_chart_data?: {
    columns: string[];
    rows: Array<Record<string, string>>;
  };
  has_videos?: boolean;
  video_urls?: string[];

  has_dimensions?: boolean;
  dimensions?: {
    length?: string;
    width?: string;
    height?: string;
    unit?: string;
  };

  has_weight?: boolean;
  weight?: number | string;
  weight_unit?: string;

  has_material?: boolean;
  material?: string;

  has_brand?: boolean;
  brand?: string;

  has_model?: boolean;
  model?: string;

  has_warranty?: boolean;
  warranty_period?: number;
  warranty_description?: string;

  has_specifications?: boolean;
  specifications?: {
    text?: string;
  };

  has_care_instructions?: boolean;
  care_instructions?: string;

  has_ingredients?: boolean;
  ingredients?: string;

  has_expiry_date?: boolean;
  expiry_date?: string;

  has_condition?: boolean;
  condition?: string;
  status?: string;
}

interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  quantity: number;
  status: string;
  image_urls: string[];
  category_id: string;
  category_name: string;
  sku?: string;
  subcategory_ids?: string[];

  // Dynamic fields
  has_variants?: boolean;
  variants?: Array<{
    id: string;
    size: string | null;
    color: string | null;
    quantity: number;
  }>;
  has_size_chart?: boolean;
  size_chart_image?: string; // Kept for backward compatibility
  size_chart_data?: {
    columns: string[];
    rows: Array<Record<string, string>>;
  };
  has_videos?: boolean;
  video_urls?: string[];

  // Legacy fields for backward compatibility
  has_sizes?: boolean;
  sizes?: any[];
  has_colors?: boolean;
  colors?: any[];

  has_dimensions?: boolean;
  dimensions?: {
    length?: string;
    width?: string;
    height?: string;
    unit?: string;
  };

  has_weight?: boolean;
  weight?: number | string;
  weight_unit?: string;

  has_material?: boolean;
  material?: string;

  has_brand?: boolean;
  brand?: string;

  has_model?: boolean;
  model?: string;

  has_warranty?: boolean;
  warranty_period?: number;
  warranty_description?: string;

  has_specifications?: boolean;
  specifications?: {
    text?: string;
  };

  has_care_instructions?: boolean;
  care_instructions?: string;

  has_ingredients?: boolean;
  ingredients?: string;

  has_expiry_date?: boolean;
  expiry_date?: string;

  has_condition?: boolean;
  condition?: string;
}

export default function AddNewProductScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const params = useLocalSearchParams();

  // Use the user profile hook to get user data
  const { user, userProfile, isAuthenticated } = useUserProfile();

  const [categories, setCategories] = useState<Category[]>([]);
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);
  const [loading, setLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [productId, setProductId] = useState<string | null>(null);
  const [selectedDynamicFields, setSelectedDynamicFields] = useState<string[]>(
    [],
  );
  const [formData, setFormData] = useState<ProductFormData>({
    name: "",
    description: "",
    image_urls: [],
    price: "",
    quantity: "",
    category_id: "",
    subcategory_ids: [],
  });
  const [errors, setErrors] = useState<
    Partial<
      Omit<ProductFormData, "image_urls" | "subcategory_ids"> & {
        image_urls?: string;
        subcategory_ids?: string;
      }
    >
  >({});

  const isMerchantEditMode =
    isEditing && userProfile?.user_type === "merchant";

  // Check if we're editing a product
  useEffect(() => {
    if (params.product) {
      try {
        const productData = JSON.parse(params.product as string) as Product;
        console.log("Editing product data:", productData);
        setIsEditing(true);
        setProductId(productData.id);

        // Prefill form with existing product data
        const formDataToSet = {
          name: productData.name,
          description: productData.description,
          image_urls: productData.image_urls || [],
          price: productData.price.toString(),
          quantity: productData.quantity.toString(),
          category_id: productData.category_id,
          subcategory_ids: productData.subcategory_ids || [],
          status: productData.status || "active",

          // Dynamic fields
          has_variants:
            productData.has_variants ||
            productData.has_sizes ||
            productData.has_colors,
          has_size_chart: productData.has_size_chart,
          size_chart_image: productData.size_chart_image,
          size_chart_data: productData.size_chart_data,
          has_videos: productData.has_videos,
          video_urls: productData.video_urls,
          variants: (() => {
            // If product has new variants structure, use it
            if (
              Array.isArray(productData.variants) &&
              productData.variants.length > 0
            ) {
              return productData.variants.map(
                (variant: any, index: number) => ({
                  id: variant.id || `variant-${index}`,
                  size: variant.size || null,
                  color: variant.color || null,
                  quantity: variant.quantity || 0,
                }),
              );
            }

            // Convert legacy sizes and colors to variants
            const legacyVariants: any[] = [];

            // Handle legacy sizes
            if (
              Array.isArray(productData.sizes) &&
              productData.sizes.length > 0
            ) {
              productData.sizes.forEach((size: any, index: number) => {
                const sizeName =
                  typeof size === "string" ? size : size.name || size.size;
                const sizeQuantity =
                  typeof size === "string" ? 0 : size.quantity || 0;

                legacyVariants.push({
                  id: `legacy-size-${index}`,
                  size: sizeName,
                  color: null,
                  quantity: sizeQuantity,
                });
              });
            }

            // Handle legacy colors
            if (
              Array.isArray(productData.colors) &&
              productData.colors.length > 0
            ) {
              productData.colors.forEach((color: any, index: number) => {
                const colorName =
                  typeof color === "string" ? color : color.name || color.color;
                const colorQuantity =
                  typeof color === "string" ? 0 : color.quantity || 0;

                legacyVariants.push({
                  id: `legacy-color-${index}`,
                  size: null,
                  color: colorName,
                  quantity: colorQuantity,
                });
              });
            }

            return legacyVariants;
          })(),

          has_dimensions: productData.has_dimensions,
          dimensions: productData.dimensions,

          has_weight: productData.has_weight,
          weight: productData.weight,
          weight_unit: productData.weight_unit,

          has_material: productData.has_material,
          material: productData.material,

          has_brand: productData.has_brand,
          brand: productData.brand,

          has_model: productData.has_model,
          model: productData.model,

          has_warranty: productData.has_warranty,
          warranty_period: productData.warranty_period,
          warranty_description: productData.warranty_description,

          has_specifications: productData.has_specifications,
          specifications: productData.specifications,

          has_care_instructions: productData.has_care_instructions,
          care_instructions: productData.care_instructions,

          has_ingredients: productData.has_ingredients,
          ingredients: productData.ingredients,

          has_expiry_date: productData.has_expiry_date,
          expiry_date: productData.expiry_date,

          has_condition: productData.has_condition,
          condition: productData.condition,
        };

        console.log("Setting form data:", formDataToSet);
        setFormData(formDataToSet);

        // Set selected dynamic fields based on what the product has
        const selectedFields: string[] = [];

        // Check for variants (new structure) or legacy sizes/colors
        if (
          productData.has_variants ||
          productData.has_sizes ||
          productData.has_colors
        ) {
          selectedFields.push("has_variants");
        }
        if (productData.has_size_chart) selectedFields.push("has_size_chart");
        if (productData.has_videos) selectedFields.push("has_videos");
        if (productData.has_dimensions) selectedFields.push("has_dimensions");
        if (productData.has_weight) selectedFields.push("has_weight");
        if (productData.has_material) selectedFields.push("has_material");
        if (productData.has_brand) selectedFields.push("has_brand");
        if (productData.has_model) selectedFields.push("has_model");
        if (productData.has_warranty) selectedFields.push("has_warranty");
        if (productData.has_specifications)
          selectedFields.push("has_specifications");
        if (productData.has_care_instructions)
          selectedFields.push("has_care_instructions");
        if (productData.has_ingredients) selectedFields.push("has_ingredients");
        if (productData.has_expiry_date) selectedFields.push("has_expiry_date");
        if (productData.has_condition) selectedFields.push("has_condition");

        console.log("Setting selected dynamic fields:", selectedFields);
        setSelectedDynamicFields(selectedFields);

        // Fetch subcategories for the selected category if editing
        if (productData.category_id) {
          fetchSubcategories(productData.category_id);
        }
      } catch (error) {
        console.error("Error parsing product data:", error);
      }
    }
  }, [params.product]);

  // Note: Storage bucket check removed - uploads are working correctly
  // The bucket exists and is accessible as confirmed by successful uploads

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!isAuthenticated) {
      router.replace("/onboarding/login");
    }
  }, [isAuthenticated]);

  // Redirect if not a merchant
  useEffect(() => {
    if (userProfile && userProfile.user_type !== "merchant") {
      router.replace("/(tabs)");
    }
  }, [userProfile]);

  // Fetch categories on component mount
  useEffect(() => {
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    try {
      const { data, error } = await supabase
        .from("categories")
        .select("id, name")
        .neq("status", "deleted")
        .order("name");

      if (error) {
        console.error("Error fetching categories:", error);
        Alert.alert("Error loading categories", getDetailedErrorMessage(error));
        return;
      }

      setCategories(data || []);
    } catch (error) {
      console.error("Error fetching categories:", error);
      Alert.alert("Error loading categories", getDetailedErrorMessage(error));
    } finally {
      setPageLoading(false);
    }
  };

  const fetchSubcategories = async (categoryId: string) => {
    try {
      const { data, error } = await supabase
        .from("subcategories")
        .select("id, name, category_id")
        .eq("category_id", categoryId)
        .neq("status", "deleted")
        .order("name");

      if (error) {
        console.error("Error fetching subcategories:", error);
        Alert.alert("Error loading subcategories", getDetailedErrorMessage(error));
        return;
      }

      setSubcategories(data || []);
    } catch (error) {
      console.error("Error fetching subcategories:", error);
      Alert.alert("Error loading subcategories", getDetailedErrorMessage(error));
    }
  };

  const handleCategoryChange = (value: string | null) => {
    if (isMerchantEditMode) {
      return;
    }
    const categoryId = value || "";
    setFormData((prev) => ({
      ...prev,
      category_id: categoryId,
      subcategory_ids: [], // Clear selected subcategories when category changes
    }));
    setSubcategories([]); // Clear subcategories when category changes
    if (categoryId) {
      fetchSubcategories(categoryId);
    }
  };

  const handleSubcategoryChange = (values: string[]) => {
    if (isMerchantEditMode) {
      return;
    }
    setFormData((prev) => ({ ...prev, subcategory_ids: values }));
    // Clear error when subcategories are selected
    if (errors.subcategory_ids) {
      setErrors((prev) => ({ ...prev, subcategory_ids: "" }));
    }
  };

  const getCategoryName = (): string => {
    const category = categories.find((cat) => cat.id === formData.category_id);
    return category?.name || "";
  };

  const handleDynamicFieldToggle = (fieldKey: string) => {
    if (isMerchantEditMode) {
      return;
    }
    setSelectedDynamicFields((prev) => {
      if (prev.includes(fieldKey)) {
        // Remove field and clear its data
        const newFormData = { ...formData };
        delete (newFormData as any)[fieldKey];

        // Special handling for variants - clear variants array when removing
        if (fieldKey === "has_variants") {
          newFormData.variants = [];
        }

        setFormData(newFormData);
        return prev.filter((field) => field !== fieldKey);
      } else {
        // Add field and set default values
        const newFormData = { ...formData };
        (newFormData as any)[fieldKey] = true;

        // Special handling for variants - initialize empty variants array
        if (fieldKey === "has_variants") {
          newFormData.variants = [];
        }

        setFormData(newFormData);
        return [...prev, fieldKey];
      }
    });
  };

  const handleDynamicFieldChange = (field: string, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    // Clear error when user starts typing
    if ((errors as any)[field]) {
      setErrors((prev) => ({ ...prev, [field]: "" }));
    }
  };

  type FormErrors = Partial<
    Omit<ProductFormData, "image_urls" | "subcategory_ids"> & {
      image_urls?: string;
      subcategory_ids?: string;
    }
  >;

  const validateForm = (): { valid: boolean; errors: FormErrors } => {
    const newErrors: FormErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = "Product name is required";
    }

    if (!formData.description.trim()) {
      newErrors.description = "Product description is required";
    }

    if (formData.image_urls.length === 0) {
      newErrors.image_urls = "At least one product image is required";
    }

    if (!formData.price.trim()) {
      newErrors.price = "Product price is required";
    } else {
      const price = parseFloat(formData.price);
      if (isNaN(price) || price < 0) {
        newErrors.price = "Please enter a valid price";
      }
    }

    // Calculate total quantity from variants if they exist
    let totalQuantity = 0;
    if (
      formData.has_variants &&
      formData.variants &&
      formData.variants.length > 0
    ) {
      totalQuantity = formData.variants.reduce(
        (sum, variant) => sum + (variant.quantity || 0),
        0,
      );
    } else {
      // Use the manual quantity field if no variants
      if (!formData.quantity.trim()) {
        newErrors.quantity = "Product quantity is required";
      } else {
        const quantity = parseInt(formData.quantity);
        if (isNaN(quantity) || quantity < 0) {
          newErrors.quantity = "Please enter a valid quantity";
        }
        totalQuantity = quantity;
      }
    }

    // Validate that total quantity is greater than 0
    if (totalQuantity <= 0) {
      if (formData.has_variants) {
        (newErrors as any).variants =
          "At least one variant with quantity is required";
      }
    }

    if (!formData.category_id) {
      newErrors.category_id = "Please select a category";
    }

    // Validate subcategory - make it mandatory
    if (!formData.subcategory_ids || formData.subcategory_ids.length === 0) {
      (newErrors as any).subcategory_ids =
        "Please select at least one subcategory";
    }

    setErrors(newErrors);
    const valid = Object.keys(newErrors).length === 0;
    return { valid, errors: newErrors };
  };

  const handleInputChange = (field: keyof ProductFormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: "" }));
    }
  };

  const handleImagesChange = (images: string[]) => {
    if (isMerchantEditMode) {
      return;
    }
    setFormData((prev) => ({ ...prev, image_urls: images }));
    // Clear error when images are selected
    if (errors.image_urls) {
      setErrors((prev) => ({ ...prev, image_urls: "" }));
    }
  };

  const uploadImagesToSupabase = async (
    imageUris: string[],
  ): Promise<string[]> => {
    const uploadedUrls: string[] = [];

    // Use current session so storage path matches auth.uid() in RLS (avoids "new row violates row-level security policy")
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();
    if (sessionError || !session?.user?.id) {
      throw new Error(
        "Session expired or not signed in. Please sign in again to upload images.",
      );
    }
    const uploadUserId = session.user.id;

    console.log("Starting image upload process...");
    console.log("Number of images to upload:", imageUris.length);

    for (let i = 0; i < imageUris.length; i++) {
      const uri = imageUris[i];
      console.log(`Processing image ${i + 1}/${imageUris.length}:`, uri);

      try {
        // Skip if it's already a Supabase URL (when editing)
        if (uri.startsWith("https://") && uri.includes("supabase.co")) {
          console.log("Skipping already uploaded image:", uri);
          uploadedUrls.push(uri);
          continue;
        }

        // Compress image to reduce size and avoid upload failures
        const uriToUse = await compressImageForUpload(uri);
        // After compression we always get JPEG
        const fileExt = "jpeg";
        const fileName = getUniqueStorageFileName(fileExt, i);
        const filePath = `products/${uploadUserId}/${fileName}`;
        const contentType = "image/jpeg";

        let uploadData: any;

        if (uriToUse.startsWith("file://")) {
          // Get file info to verify it exists
          const fileInfo = await FileSystem.getInfoAsync(uriToUse);
          if (!fileInfo.exists) {
            throw new Error("File does not exist");
          }
          if (fileInfo.size === 0) {
            throw new Error("File is empty");
          }

          console.log(
            "Reading file as base64:",
            filePath,
            "size:",
            fileInfo.size,
            "bytes",
          );

          // Read file as base64 (reliable in React Native)
          const base64 = await FileSystem.readAsStringAsync(uriToUse, {
            encoding: "base64" as any,
          });

          if (!base64 || base64.length === 0) {
            throw new Error("Failed to read file as base64");
          }

          // Convert base64 to ArrayBuffer (recommended for React Native with Supabase)
          // Supabase storage accepts ArrayBuffer directly in React Native
          const binaryString = atob(base64);
          const bytes = new Uint8Array(binaryString.length);
          for (let i = 0; i < binaryString.length; i++) {
            bytes[i] = binaryString.charCodeAt(i);
          }
          const arrayBuffer = bytes.buffer;

          console.log(
            "ArrayBuffer created from base64:",
            filePath,
            "size:",
            arrayBuffer.byteLength,
            "bytes",
          );

          uploadData = arrayBuffer;
        } else if (uriToUse.startsWith("data:")) {
          // For data URIs, convert to ArrayBuffer
          console.log("Processing data URI...");
          const response = await fetch(uriToUse);
          if (!response.ok) {
            throw new Error(
              `Failed to fetch data URI: ${response.status} ${response.statusText}`,
            );
          }

          // Convert response to base64 first, then to ArrayBuffer (React Native compatible)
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
          for (let i = 0; i < binaryString.length; i++) {
            bytes[i] = binaryString.charCodeAt(i);
          }
          const arrayBuffer = bytes.buffer;

          uploadData = arrayBuffer;
          console.log(
            "Uploading ArrayBuffer from data URI:",
            filePath,
            "size:",
            arrayBuffer.byteLength,
            "bytes",
          );
        } else {
          // For remote URIs, fetch and convert to ArrayBuffer (more reliable in React Native)
          console.log("Processing remote URI...");
          const response = await fetch(uriToUse);
          if (!response.ok) {
            throw new Error(
              `Failed to fetch image: ${response.status} ${response.statusText}`,
            );
          }

          // Convert response to base64 first, then to ArrayBuffer (React Native compatible)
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
          for (let i = 0; i < binaryString.length; i++) {
            bytes[i] = binaryString.charCodeAt(i);
          }
          const arrayBuffer = bytes.buffer;

          uploadData = arrayBuffer;
          console.log(
            "Uploading ArrayBuffer from remote URI:",
            filePath,
            "size:",
            arrayBuffer.byteLength,
            "bytes",
          );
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
          console.error("Error uploading image:", error);
          throw new Error(`Image upload failed: ${getDetailedErrorMessage(error)}`);
        }

        console.log("Image uploaded successfully:", data);

        // Get public URL
        const { data: urlData } = supabase.storage
          .from("product-images")
          .getPublicUrl(filePath);

        console.log("Generated public URL:", urlData.publicUrl);
        uploadedUrls.push(urlData.publicUrl);
        console.log(`Successfully processed image ${i + 1}`);
      } catch (error) {
        console.error(`Error processing image ${i + 1}:`, error);
        throw new Error(
          `Image ${i + 1} upload failed: ${getDetailedErrorMessage(error)}`,
        );
      }
    }

    console.log("All images processed successfully");
    console.log("Final uploaded URLs:", uploadedUrls);
    return uploadedUrls;
  };

  const uploadVideosToSupabase = async (
    videoUris: string[],
  ): Promise<string[]> => {
    const uploadedUrls: string[] = [];

    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();
    if (sessionError || !session?.user?.id) {
      throw new Error(
        "Session expired or not signed in. Please sign in again to upload videos.",
      );
    }
    const uploadUserId = session.user.id;

    console.log("Starting video upload process...");
    console.log("Number of videos to upload:", videoUris.length);

    for (let i = 0; i < videoUris.length; i++) {
      const uri = videoUris[i];
      console.log(`Processing video ${i + 1}/${videoUris.length}:`, uri);

      try {
        // Skip if it's already a Supabase URL (when editing)
        if (uri.startsWith("https://") && uri.includes("supabase.co")) {
          console.log("Skipping already uploaded video:", uri);
          uploadedUrls.push(uri);
          continue;
        }

        // Generate unique filename
        let fileExt = "mp4";
        if (uri.startsWith("file://")) {
          const pathParts = uri.split("/");
          const fileName = pathParts[pathParts.length - 1];
          const extMatch = fileName.match(/\.([^.]+)$/);
          fileExt = extMatch ? extMatch[1].toLowerCase() : "mp4";
        } else if (uri.includes(".")) {
          const uriWithoutQuery = uri.split("?")[0];
          const extMatch = uriWithoutQuery.match(/\.([^.]+)$/);
          fileExt = extMatch ? extMatch[1].toLowerCase() : "mp4";
        }

        // Normalize extension
        if (!["mp4", "mov", "avi", "mkv", "webm"].includes(fileExt)) {
          fileExt = "mp4";
        }

        const fileName = getUniqueStorageFileName(fileExt, i);
        let filePath = `products/${uploadUserId}/videos/${fileName}`;

        const contentType = `video/${fileExt}`;

        // For React Native, use file object directly for file:// URIs
        // For other URIs, convert to blob first
        let uploadData: any;

        if (uri.startsWith("file://")) {
          // Get file info to verify it exists
          const fileInfo = await FileSystem.getInfoAsync(uri);
          if (!fileInfo.exists) {
            throw new Error("Video file does not exist");
          }
          if (fileInfo.size === 0) {
            throw new Error("Video file is empty");
          }

          // Check file size limit (10 MB)
          const MAX_VIDEO_SIZE = 10 * 1024 * 1024; // 10 MB in bytes
          if (fileInfo.size > MAX_VIDEO_SIZE) {
            const sizeInMB = (fileInfo.size / (1024 * 1024)).toFixed(2);
            throw new Error(
              `Video file is too large (${sizeInMB} MB). Maximum allowed size is 10 MB.`,
            );
          }

          console.log(
            "Reading video file as base64:",
            filePath,
            "size:",
            fileInfo.size,
            "bytes",
          );

          // Read file as base64 (reliable in React Native)
          const base64 = await FileSystem.readAsStringAsync(uri, {
            encoding: "base64" as any,
          });

          if (!base64 || base64.length === 0) {
            throw new Error("Failed to read video file as base64");
          }

          // Convert base64 to ArrayBuffer (recommended for React Native with Supabase)
          const binaryString = atob(base64);
          const bytes = new Uint8Array(binaryString.length);
          for (let i = 0; i < binaryString.length; i++) {
            bytes[i] = binaryString.charCodeAt(i);
          }
          const arrayBuffer = bytes.buffer;

          console.log(
            "ArrayBuffer created from base64:",
            filePath,
            "size:",
            arrayBuffer.byteLength,
            "bytes",
          );

          uploadData = arrayBuffer;
        } else if (uri.startsWith("data:")) {
          // For data URIs, convert to blob
          console.log("Processing data URI...");
          const response = await fetch(uri);
          const blob = await response.blob();
          if (blob.size === 0) {
            throw new Error("Video blob is empty - no video data received");
          }

          // Check file size limit (10 MB)
          const MAX_VIDEO_SIZE = 10 * 1024 * 1024; // 10 MB in bytes
          if (blob.size > MAX_VIDEO_SIZE) {
            const sizeInMB = (blob.size / (1024 * 1024)).toFixed(2);
            throw new Error(
              `Video file is too large (${sizeInMB} MB). Maximum allowed size is 10 MB.`,
            );
          }

          uploadData = blob;
          console.log(
            "Uploading blob from data URI:",
            filePath,
            "size:",
            blob.size,
            "bytes",
          );
        } else {
          // For remote URIs, fetch and convert to blob
          console.log("Processing remote URI...");
          const response = await fetch(uri);
          if (!response.ok) {
            throw new Error(
              `Failed to fetch video: ${response.status} ${response.statusText}`,
            );
          }
          const blob = await response.blob();
          if (blob.size === 0) {
            throw new Error("Video blob is empty - no video data received");
          }

          // Check file size limit (10 MB)
          const MAX_VIDEO_SIZE = 10 * 1024 * 1024; // 10 MB in bytes
          if (blob.size > MAX_VIDEO_SIZE) {
            const sizeInMB = (blob.size / (1024 * 1024)).toFixed(2);
            throw new Error(
              `Video file is too large (${sizeInMB} MB). Maximum allowed size is 10 MB.`,
            );
          }

          uploadData = blob;
          console.log(
            "Uploading blob from remote URI:",
            filePath,
            "size:",
            blob.size,
            "bytes",
          );
        }

        // Try uploading to product-videos bucket first
        let { data, error } = await supabase.storage
          .from("product-videos")
          .upload(filePath, uploadData, {
            contentType: contentType,
            cacheControl: "3600",
            upsert: false,
          });

        // If video bucket doesn't exist, try using the images bucket as fallback
        if (
          error &&
          error.message.includes("bucket") &&
          error.message.includes("not found")
        ) {
          console.log(
            "Video bucket not found, trying images bucket as fallback...",
          );
          const fallbackPath = `products/${uploadUserId}/${fileName}`;
          const fallbackResult = await supabase.storage
            .from("product-images")
            .upload(fallbackPath, uploadData, {
              contentType: contentType,
              cacheControl: "3600",
              upsert: false,
            });

          if (fallbackResult.error) {
            console.error(
              "Error uploading video to fallback bucket:",
              fallbackResult.error,
            );
            throw new Error(
              `Video upload failed: ${getDetailedErrorMessage(fallbackResult.error)}`,
            );
          }

          data = fallbackResult.data;
          error = null;
          filePath = fallbackPath; // Update filePath for URL generation
        } else if (error) {
          console.error("Error uploading video:", error);
          throw new Error(`Video upload failed: ${getDetailedErrorMessage(error)}`);
        }

        console.log("Video uploaded successfully:", data);

        // Get public URL
        const bucketName = filePath.includes("/videos/")
          ? "product-videos"
          : "product-images";
        const { data: urlData } = supabase.storage
          .from(bucketName)
          .getPublicUrl(filePath);

        console.log("Generated public URL:", urlData.publicUrl);
        uploadedUrls.push(urlData.publicUrl);
        console.log(`Successfully processed video ${i + 1}`);
      } catch (error) {
        console.error(`Error processing video ${i + 1}:`, error);
        throw new Error(
          `Video ${i + 1} upload failed: ${getDetailedErrorMessage(error)}`,
        );
      }
    }

    console.log("All videos processed successfully");
    console.log("Final uploaded URLs:", uploadedUrls);
    return uploadedUrls;
  };

  const deleteOldImages = async (
    oldImageUrls: string[],
    newImageUrls: string[],
  ) => {
    // Find images that were removed
    const removedImages = oldImageUrls.filter(
      (url) => !newImageUrls.includes(url),
    );

    for (const imageUrl of removedImages) {
      try {
        // Only delete from product-images bucket, products folder, for this user
        if (
          !imageUrl.includes("product-images") ||
          !imageUrl.includes("/products/") ||
          !user?.id
        ) {
          continue;
        }
        // Extract filename and strip query string / fragment so path resolves correctly
        const lastSegment = imageUrl.split("/").pop() ?? "";
        const fileName = lastSegment.split("?")[0].split("#")[0];
        const filePath = `products/${user.id}/${fileName}`;

        // Delete from Supabase storage
        const { error } = await supabase.storage
          .from("product-images")
          .remove([filePath]);

        if (error) {
          console.error("Error deleting old image:", error);
        }
      } catch (error) {
        console.error("Error processing image deletion:", error);
      }
    }
  };

  const handleSubmit = async () => {
    const { valid, errors: validationErrors } = validateForm();
    if (!valid) {
      const message = Object.values(validationErrors)
        .filter(Boolean)
        .join("\n• ");
      Toast.show({
        type: "error",
        text1: "Validation Error",
        text2: message ? `• ${message}` : "Please fill all required fields",
        position: "top",
        visibilityTime: 4000,
      });
      return;
    }

    if (!user) {
      Alert.alert("Error", "User not authenticated");
      return;
    }

    setLoading(true);

    try {
      // Separate new images from already uploaded images
      const existingImageUrls = formData.image_urls.filter(
        (uri) => uri.startsWith("https://") && uri.includes("supabase.co"),
      );
      const newImageUris = formData.image_urls.filter(
        (uri) => !(uri.startsWith("https://") && uri.includes("supabase.co")),
      );

      console.log(
        "Existing images (skipping upload):",
        existingImageUrls.length,
      );
      console.log("New images to upload:", newImageUris.length);

      // Only upload new images
      let uploadedImageUrls: string[] = [];
      if (newImageUris.length > 0) {
        uploadedImageUrls = await uploadImagesToSupabase(newImageUris);
      }

      // Combine existing and newly uploaded images
      const allImageUrls = [...existingImageUrls, ...uploadedImageUrls];

      // Size chart data is saved directly (no image upload needed)

      // Upload videos if they exist
      let videoUrls = formData.video_urls || [];
      if (
        formData.has_videos &&
        formData.video_urls &&
        formData.video_urls.length > 0
      ) {
        try {
          const uploadedVideoUrls = await uploadVideosToSupabase(
            formData.video_urls,
          );
          videoUrls = uploadedVideoUrls;
        } catch (error) {
          console.error("Error uploading videos:", error);
          // Continue without videos if upload fails
          videoUrls = [];
        }
      }

      // Calculate total quantity
      let totalQuantity = 0;
      if (
        formData.has_variants &&
        formData.variants &&
        formData.variants.length > 0
      ) {
        totalQuantity = formData.variants.reduce(
          (sum, variant) => sum + (variant.quantity || 0),
          0,
        );
      } else {
        totalQuantity = parseInt(formData.quantity) || 0;
      }

      const productDataCommon = {
        category_id: formData.category_id,
        name: formData.name.trim(),
        description: formData.description.trim(),
        image_urls: allImageUrls,
        price: parseFloat(formData.price),
        quantity: totalQuantity,
        subcategory_ids: formData.subcategory_ids,

        // Dynamic fields - ensure all boolean fields are explicitly set
        has_variants: Boolean(formData.has_variants),
        variants: formData.variants || [],
        has_size_chart: Boolean(formData.has_size_chart),
        size_chart_image: formData.size_chart_image || null, // Keep for backward compatibility
        size_chart_data: formData.size_chart_data || null,
        has_videos: Boolean(formData.has_videos),
        video_urls: videoUrls,

        has_dimensions: Boolean(formData.has_dimensions),
        dimensions: formData.dimensions || {},

        has_weight: Boolean(formData.has_weight),
        weight: formData.weight,
        weight_unit: formData.weight_unit,

        has_material: Boolean(formData.has_material),
        material: formData.material,

        has_brand: Boolean(formData.has_brand),
        brand: formData.brand,

        has_model: Boolean(formData.has_model),
        model: formData.model,

        has_warranty: Boolean(formData.has_warranty),
        warranty_period: formData.warranty_period,
        warranty_description: formData.warranty_description,

        has_specifications: Boolean(formData.has_specifications),
        specifications: formData.specifications || {},

        has_care_instructions: Boolean(formData.has_care_instructions),
        care_instructions: formData.care_instructions,

        has_ingredients: Boolean(formData.has_ingredients),
        ingredients: formData.ingredients,

        has_expiry_date: Boolean(formData.has_expiry_date),
        expiry_date: formData.expiry_date,

        has_condition: Boolean(formData.has_condition),
        condition: formData.condition,
      };

      let result;

      if (isEditing && productId) {
        // Get the original product to compare images
        const { data: originalProduct } = await supabase
          .from("products")
          .select("image_urls, size_chart_image")
          .eq("id", productId)
          .eq("user_id", user.id)
          .single();

        // Update existing product
        const productData = {
          ...productDataCommon,
          status: formData.status || "active",
        };

        const { data, error } = await supabase
          .from("products")
          .update(productData)
          .eq("id", productId)
          .eq("user_id", user.id) // Ensure user owns the product
          .select()
          .single();

        if (error) {
          console.error("Error updating product:", error);
          Alert.alert("Failed to update product", getDetailedErrorMessage(error));
          return;
        }

        // Delete from storage only images that are no longer in the final list (allImageUrls = existing + new)
        if (originalProduct?.image_urls) {
          await deleteOldImages(originalProduct.image_urls, allImageUrls);
        }

        // Delete old size chart image if it was removed or changed (backward compatibility)
        if (
          originalProduct?.size_chart_image &&
          originalProduct.size_chart_image !== formData.size_chart_image &&
          originalProduct.size_chart_image.startsWith("https://") &&
          originalProduct.size_chart_image.includes("supabase.co")
        ) {
          try {
            const lastSegment =
              originalProduct.size_chart_image.split("/").pop() ?? "";
            const fileName = lastSegment.split("?")[0].split("#")[0];
            const filePath = `products/${user?.id}/${fileName}`;

            const { error: deleteError } = await supabase.storage
              .from("product-images")
              .remove([filePath]);

            if (deleteError) {
              console.error(
                "Error deleting old size chart image:",
                deleteError,
              );
            }
          } catch (error) {
            console.error("Error processing size chart image deletion:", error);
          }
        }

        result = data;

        // Update form data with SKU if it exists
        if (data?.sku) {
          setFormData((prev) => ({ ...prev, sku: data.sku }));
        }
      } else {
        // Create new product
        const productData = {
          ...productDataCommon,
          status: "waiting_for_admin_approval",
        };

        const { data, error } = await supabase
          .from("products")
          .insert({
            user_id: user.id,
            ...productData,
          })
          .select()
          .single();

        if (error) {
          console.error("Error creating product:", error);
          Alert.alert("Failed to create product", getDetailedErrorMessage(error));
          return;
        }

        result = data;

        // Update form data with SKU if it was generated
        if (data?.sku) {
          setFormData((prev) => ({ ...prev, sku: data.sku }));
        }
      }

      Alert.alert(
        "Success",
        isEditing
          ? "Product updated successfully!"
          : "Product created successfully!",
        [
          {
            text: "OK",
            onPress: () => router.replace("/(tabs)/myProducts"),
          },
        ],
      );
    } catch (error) {
      console.error("Error saving product:", error);
      Alert.alert(
        isEditing ? "Failed to update product" : "Failed to create product",
        getDetailedErrorMessage(error),
      );
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    router.back();
  };

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />

      {pageLoading ? (
        <View
          style={[
            styles.loadingContainer,
            { backgroundColor: colors.background },
          ]}
        >
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.darkText }]}>
            Loading...
          </Text>
        </View>
      ) : (
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.keyboardAvoidingView}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Header */}
            <View style={styles.header}>
              <TouchableOpacity onPress={handleBack} style={styles.backButton}>
                <Image
                  source={imagePath.backBtn}
                  style={styles.backIcon}
                  contentFit="contain"
                />
              </TouchableOpacity>
              <Text style={[styles.headerTitle, { color: colors.darkText }]}>
                {isEditing ? "Edit Product" : "Add New Product"}
              </Text>
              <View style={styles.placeholder} />
            </View>

            {/* Form Fields */}
            <View style={styles.formContainer}>
              {/* Product Name */}
              <CustomTextInput
                label="Product Name"
                placeholder="Enter product name"
                value={formData.name}
                onChangeText={(value) => handleInputChange("name", value)}
                error={errors.name}
                disable={isMerchantEditMode}
              />

              {/* Product Description */}
              <CustomTextInput
                label="Description"
                placeholder="Enter product description"
                value={formData.description}
                onChangeText={(value) =>
                  handleInputChange("description", value)
                }
                multiline
                numberOfLines={3}
                error={errors.description}
                disable={isMerchantEditMode}
              />

              {/* Product Images — square 1:1 to match product cards */}
              <ImagePickerComponent
                images={formData.image_urls}
                onImagesChange={handleImagesChange}
                maxImages={5}
                error={errors.image_urls}
                disabled={isMerchantEditMode && isEditing}
                expectedWidth={1200}
                expectedHeight={1200}
                expectedAspectRatio={1}
                helperText="Recommended size: 1200 × 1200 pixels (1:1 square). Other sizes may crop on product cards."
              />

              {/* Category Dropdown */}
              <CustomDropdown
                label="Category"
                placeholder="Select a category"
                value={formData.category_id}
                items={categories.map((cat) => ({
                  label: cat.name,
                  value: cat.id,
                }))}
                onValueChange={handleCategoryChange}
                error={errors.category_id}
                disabled={isMerchantEditMode && isEditing}
              />

              {/* Subcategory Dropdown */}
              <MultiSelectDropdown
                label="Subcategories *"
                placeholder="Select subcategories (required)"
                selectedValues={formData.subcategory_ids}
                options={subcategories.map((subcat) => ({
                  id: subcat.id,
                  label: subcat.name,
                  value: subcat.id,
                }))}
                onSelectionChange={handleSubcategoryChange}
                error={errors.subcategory_ids}
                disabled={isMerchantEditMode && isEditing}
              />

              {/* Status (Edit mode only) */}
              {isEditing && (
                <>
                  <CustomDropdown
                    label="Status"
                    placeholder="Select status"
                    value={formData.status || "active"}
                    items={[
                      { label: "Active", value: "active" },
                      { label: "Inactive", value: "inactive" },
                    ]}
                    onValueChange={(value) =>
                      setFormData((prev) => ({
                        ...prev,
                        status: value || "active",
                      }))
                    }
                    disabled={formData.status === "disabled_by_admin"}
                    helperText={
                      formData.status === "disabled_by_admin"
                        ? "This product was disabled by an admin and cannot be changed."
                        : undefined
                    }
                  />
                </>
              )}

              {/* Dynamic Field Selector */}
              {formData.category_id && (
                <DynamicFieldSelector
                  categoryName={getCategoryName()}
                  selectedFields={selectedDynamicFields}
                  onFieldToggle={handleDynamicFieldToggle}
                  hasVariantsFromDB={formData.has_variants || false}
                  disabled={isMerchantEditMode && isEditing}
                />
              )}

              {/* Dynamic Fields */}
              <DynamicFields
                selectedFields={selectedDynamicFields}
                formData={formData}
                onFormDataChange={handleDynamicFieldChange}
                errors={errors}
                allowQuantityOnlyEdit={isMerchantEditMode && isEditing}
              />

              {/* Price */}
              <CustomTextInput
                label="Price (INR)"
                placeholder="Enter product price"
                value={formData.price}
                onChangeText={(value) => handleInputChange("price", value)}
                keyboardType="numeric"
                error={errors.price}
                disable={isEditing}
              />
              {isEditing && (
                <Text
                  style={[
                    {
                      fontSize: widthToDp(3),
                      color: colors.secondaryText,
                      marginTop: heightToDp(-2.5),
                      marginBottom: heightToDp(2),
                      fontFamily: "Poppins",
                    },
                  ]}
                >
                  Price cannot be modified by merchants
                </Text>
              )}

              {/* Quantity - Only show if no variants are selected */}
              {!formData.has_variants && (
                <CustomTextInput
                  label="Quantity"
                  placeholder="Enter available quantity"
                  value={formData.quantity}
                  onChangeText={(value) => handleInputChange("quantity", value)}
                  keyboardType="numeric"
                  error={errors.quantity}
                />
              )}

              {/* SKU - Display only (auto-generated) */}
              {formData.sku && (
                <View>
                  <CustomTextInput
                    label="SKU"
                    placeholder="Auto-generated SKU"
                    value={formData.sku}
                    editable={false}
                  />
                  <Text
                    style={[
                      {
                        fontSize: widthToDp(3),
                        color: colors.secondaryText,
                        marginTop: heightToDp(0.5),
                        fontFamily: "Poppins",
                      },
                    ]}
                  >
                    SKU is automatically generated and cannot be edited
                  </Text>
                </View>
              )}
            </View>

            {/* Submit Button */}
            <CustomButton
              title={
                loading
                  ? isEditing
                    ? "Updating Product..."
                    : "Creating Product..."
                  : isEditing
                    ? "Update Product"
                    : "Create Product"
              }
              variant="primary"
              onPress={handleSubmit}
              containerStyle={styles.submitButton}
              disabled={loading}
            />
            <View style={{ marginTop: 40 }} />
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: widthToDp(5.33), // 20px
    paddingTop: heightToDp(2), // ~16px
    paddingBottom: heightToDp(4), // ~32px
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: heightToDp(3), // ~24px
  },
  backButton: {
    width: widthToDp(10.67), // 40px
    height: widthToDp(10.67), // 40px
    justifyContent: "center",
    alignItems: "center",
  },
  backIcon: {
    width: widthToDp(6.4), // 24px
    height: widthToDp(6.4), // 24px
  },
  headerTitle: {
    fontSize: widthToDp(5.33), // 20px
    fontWeight: "700",
    fontFamily: "Poppins",
    // lineHeight: 30,
  },
  placeholder: {
    width: widthToDp(10.67), // 40px
  },
  formContainer: {
    marginBottom: heightToDp(3), // ~24px
  },
  submitButton: {
    marginTop: heightToDp(2), // 16px
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: heightToDp(2), // 16px
    fontSize: widthToDp(4), // 16px
    fontWeight: "600",
    fontFamily: "Poppins",
  },
});
