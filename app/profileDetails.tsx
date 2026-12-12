import DateTimePicker from "@react-native-community/datetimepicker";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
// Note: removed expo-file-system and base64-arraybuffer - using fetch/blob instead
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { imagePath } from "../assets/images/imagepath";
import CustomDropdown from "../components/CustomDropdown";
import LocationSearch from "../components/LocationSearch";
import { ThemedText } from "../components/ThemedText";
import CustomButton from "../components/ui/CustomButton";
import CustomTextInput from "../components/ui/CustomTextInput";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import supabase from "../constants/supabase";
import { useColorScheme } from "../hooks/useColorScheme";
import { useUserProfile } from "../hooks/useUserProfile";
import { useAppDispatch } from "../src/store/hooks";

export default function ProfileDetails() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const { userProfile, updateProfile } = useUserProfile();
  const dispatch = useAppDispatch();

  // Profile image state
  const [profileImage, setProfileImage] = useState<string | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);

  // Save loading state
  const [isSaving, setIsSaving] = useState(false);

  // Track original email and phone to determine if fields should be editable
  const [originalEmail, setOriginalEmail] = useState<string>("");
  const [originalPhone, setOriginalPhone] = useState<string>("");

  // Track if bank account details exist to disable editing
  const [hasBankAccountDetails, setHasBankAccountDetails] =
    useState<boolean>(false);

  // Form data based on user type
  const [formData, setFormData] = useState({
    // Basic fields for all users
    fullName: "",
    email: "",
    phoneNumber: "",
    address: "",
    city: "",
    country: "",

    // Customer-specific fields
    date_of_birth: "",
    gender: "",

    // Merchant-specific fields
    storeName: "",
    businessType: "",
    tradeLicense: "",
    vatNumber: "",

    // Bank Account Details
    bankAccountNumber: "",
    bankAccountName: "",
    bankName: "",
    bankAddress: "",
    bankIFSCCode: "",
    business_latitude: null as number | null,
    business_longitude: null as number | null,
  });

  const [errors, setErrors] = useState<{
    fullName?: string;
    email?: string;
    phoneNumber?: string;
    address?: string;
    city?: string;
    country?: string;
    date_of_birth?: string;
    gender?: string;
    storeName?: string;
    businessType?: string;
  }>({});

  // Check if user is a merchant
  const isMerchant = userProfile?.user_type === "merchant";

  // Date picker state
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date(2001, 6, 31)); // July 31, 2001

  // Dropdown state
  const [genderValue, setGenderValue] = useState("male");
  const [genderItems] = useState([
    { label: "Male", value: "male" },
    { label: "Female", value: "female" },
    { label: "Other", value: "other" },
  ]);

  // Load user data when component mounts
  useEffect(() => {
    if (userProfile) {
      const email = userProfile.email || "";
      const phone = userProfile.phone || "";
      setOriginalEmail(email);
      setOriginalPhone(phone);

      // Check if bank account details exist (if any field has a value)
      const hasBankDetails = !!(
        userProfile.bank_account_number ||
        userProfile.bank_account_name ||
        userProfile.bank_name ||
        userProfile.bank_address ||
        userProfile.bank_ifsc_code
      );
      setHasBankAccountDetails(hasBankDetails);

      // Convert date from YYYY-MM-DD to DD/MM/YYYY format
      let formattedDateOfBirth = "";
      let dateForPicker = new Date(2001, 6, 31); // Default date

      console.log("userProfile.date_of_birth:", userProfile?.date_of_birth);

      if (
        userProfile?.date_of_birth &&
        userProfile.date_of_birth.trim() !== ""
      ) {
        try {
          const dateStr = userProfile.date_of_birth.trim();
          console.log("Parsing date_of_birth:", dateStr);

          // Try to parse as Date object first (handles ISO strings like "2024-01-15T00:00:00.000Z")
          const dateObj = new Date(dateStr);

          // Check if date is valid
          if (!isNaN(dateObj.getTime())) {
            // Extract year, month, day from the date object
            const year = dateObj.getFullYear();
            const month = String(dateObj.getMonth() + 1).padStart(2, "0");
            const day = String(dateObj.getDate()).padStart(2, "0");
            formattedDateOfBirth = `${day}/${month}/${year}`;
            dateForPicker = dateObj;
            console.log("Formatted date:", formattedDateOfBirth);
          } else {
            // Fallback: Check if date is in YYYY-MM-DD format (without time)
            const dateMatch = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
            if (dateMatch) {
              const [, year, month, day] = dateMatch;
              formattedDateOfBirth = `${day}/${month}/${year}`;
              dateForPicker = new Date(
                parseInt(year),
                parseInt(month) - 1,
                parseInt(day),
              );
            } else {
              // If already in DD/MM/YYYY format, use as is
              const ddmmyyyyMatch = dateStr.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
              if (ddmmyyyyMatch) {
                formattedDateOfBirth = dateStr;
                const [, day, month, year] = ddmmyyyyMatch;
                dateForPicker = new Date(
                  parseInt(year),
                  parseInt(month) - 1,
                  parseInt(day),
                );
              } else {
                console.warn("Unknown date format:", dateStr);
              }
            }
          }
        } catch (error) {
          console.error(
            "Error parsing date_of_birth:",
            error,
            userProfile.date_of_birth,
          );
        }
      }

      // Set selectedDate for date picker
      setSelectedDate(dateForPicker);

      // Set gender value (convert label to value)
      let genderVal = "male"; // default
      if (userProfile?.gender) {
        const genderLower = userProfile.gender.toLowerCase();
        if (
          genderLower === "male" ||
          genderLower === "female" ||
          genderLower === "other"
        ) {
          genderVal = genderLower;
        } else {
          // Try to find matching value from items
          const matchingItem = genderItems.find(
            (item) => item.label.toLowerCase() === genderLower,
          );
          if (matchingItem) {
            genderVal = matchingItem.value;
          }
        }
      }
      setGenderValue(genderVal);

      console.log("Setting formData with date_of_birth:", formattedDateOfBirth);

      setFormData({
        fullName: userProfile.name || "",
        email: email,
        phoneNumber: userProfile.phone || "",
        address: userProfile.address || "",

        city: userProfile.city || "",
        country: userProfile.country || "",
        date_of_birth: formattedDateOfBirth,
        gender: userProfile?.gender || "",
        storeName: userProfile.store_name || "",
        businessType: userProfile.business_type || "",
        tradeLicense: userProfile.trade_license || "",
        vatNumber: userProfile.vat_number || "",

        // Bank Account Details
        bankAccountNumber: userProfile.bank_account_number || "",
        bankAccountName: userProfile.bank_account_name || "",
        bankName: userProfile.bank_name || "",
        bankAddress: userProfile.bank_address || "",
        bankIFSCCode: userProfile.bank_ifsc_code || "",
        business_latitude: userProfile.business_latitude || null,
        business_longitude: userProfile.business_longitude || null,
      });

      // Load existing profile image
      if (userProfile.profile_image) {
        setProfileImage(userProfile.profile_image);
      }
    }
  }, [userProfile]);

  // Profile image picker
  const uploadImageToStorage = async (uri: string): Promise<string | null> => {
    try {
      if (!userProfile?.id) {
        throw new Error("User not authenticated");
      }

      // Get file extension
      const ext = uri.split(".").pop()?.toLowerCase() || "jpg";
      const contentType = ext === "png" ? "image/png" : "image/jpeg";
      const fileName = `${userProfile.id}/avatar.${ext}`;

      // Fetch the image as blob
      const response = await fetch(uri);
      const blob = await response.blob();

      // Convert blob to ArrayBuffer
      const arrayBuffer = await new Response(blob).arrayBuffer();

      // Upload to Supabase storage
      const { data, error } = await supabase.storage
        .from("product-images")
        .upload(fileName, arrayBuffer, {
          contentType,
          upsert: true,
        });

      if (error) {
        console.error("Upload error:", error);
        throw error;
      }

      // Get public URL
      const {
        data: { publicUrl },
      } = supabase.storage.from("product-images").getPublicUrl(fileName);

      return publicUrl;
    } catch (error) {
      console.error("Failed to upload image:", error);
      return null;
    }
  };

  const pickImage = async () => {
    try {
      setIsUploadingImage(true);

      // Request permissions
      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permission needed",
          "Please grant permission to access your photo library",
        );
        return;
      }

      // Launch image picker
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        const localUri = result.assets[0].uri;
        setProfileImage(localUri);

        // Upload image to storage
        const uploadedUrl = await uploadImageToStorage(localUri);
        if (uploadedUrl) {
          setProfileImage(uploadedUrl);
        } else {
          Alert.alert(
            "Warning",
            "Image selected but upload failed. Please try saving again.",
          );
        }
      }
    } catch (error) {
      Alert.alert("Error", "Failed to pick image");
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    // Clear error when user starts typing
    if (errors[field as keyof typeof errors]) {
      setErrors((prev) => ({ ...prev, [field]: "" }));
    }
  };

  const handleDateChange = (event: any, date?: Date) => {
    // Close picker on Android
    if (Platform.OS === "android") {
      setShowDatePicker(false);
    }

    // Handle the date selection
    if (event.type === "dismissed") {
      setShowDatePicker(false);
      return;
    }

    if (date) {
      setSelectedDate(date);
      // Format as DD/MM/YYYY without relying on locale (toLocaleDateString can vary)
      const day = String(date.getDate()).padStart(2, "0");
      const month = String(date.getMonth() + 1).padStart(2, "0");
      const year = date.getFullYear();
      const formattedDate = `${day}/${month}/${year}`;
      setFormData((prev) => ({ ...prev, date_of_birth: formattedDate }));
      setErrors((prev) => ({ ...prev, date_of_birth: "" }));
    }
  };

  const showDatePickerModal = () => {
    setShowDatePicker(true);
  };

  const handleGenderChange = (value: string | null) => {
    if (value) {
      setGenderValue(value);
      const selectedGender =
        genderItems.find((item) => item.value === value)?.label || "";
      setFormData((prev) => ({ ...prev, gender: selectedGender }));
      setErrors((prev) => ({ ...prev, gender: "" }));
    }
  };

  const handleLocationSelect = (
    placeId: string,
    address: string,
    lat: number,
    lng: number,
    pincode?: string,
  ) => {
    console.log("lat", lat);
    console.log("lng", lng);
    console.log("address", address);
    console.log("placeId", placeId);
    setFormData((prev) => ({
      ...prev,
      address: address,
      business_latitude: isMerchant ? lat : null,
      business_longitude: isMerchant ? lng : null,
    }));
    // Clear address error when location is selected
    if (errors.address) {
      setErrors((prev) => ({ ...prev, address: "" }));
    }
  };

  const handleSave = async () => {
    // Validate form data
    const newErrors: any = {};

    if (!formData.fullName.trim()) {
      newErrors.fullName = "Full name is required";
    }

    // Email validation - only validate if email was originally empty (user is adding email)
    if (!originalEmail || originalEmail.trim() === "") {
      if (!formData.email || !formData.email.trim()) {
        newErrors.email = "Email is required";
      } else {
        // Basic email format validation
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(formData.email.trim())) {
          newErrors.email = "Please enter a valid email address";
        } else {
          // Check if email already exists in database (belongs to another user)
          try {
            const { data: emailCheck, error: emailCheckError } = await supabase
              .from("users")
              .select("id, email")
              .eq("email", formData.email.trim())
              .maybeSingle();

            if (emailCheckError && emailCheckError.code !== "PGRST116") {
              console.error("Error checking email:", emailCheckError);
              newErrors.email = "Failed to verify email. Please try again.";
            } else if (emailCheck && emailCheck.id !== userProfile?.id) {
              // Email exists and belongs to a different user
              newErrors.email =
                "This email is already registered. Please use a different email address.";
            }
          } catch (error) {
            console.error("Error checking email existence:", error);
            newErrors.email = "Failed to verify email. Please try again.";
          }
        }
      }
    }

    // Phone validation - only validate if phone was originally empty (user is adding phone)
    if (!originalPhone || originalPhone.trim() === "") {
      if (!formData.phoneNumber || !formData.phoneNumber.trim()) {
        newErrors.phoneNumber = "Phone number is required";
      }
    }

    // Merchant-specific validation
    if (isMerchant) {
      if (!formData.address.trim()) {
        newErrors.address = "Address is required";
      }
      if (!formData.storeName.trim()) {
        newErrors.storeName = "Store name is required";
      }
      if (!formData.businessType.trim()) {
        newErrors.businessType = "Business type is required";
      }
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors((prev) => ({ ...prev, ...newErrors }));
      return;
    }

    setIsSaving(true);
    try {
      // Prepare update data
      const updateData: any = {
        name: formData.fullName.trim(),
      };

      // Add phone only if it was originally empty and user has entered one
      if (!originalPhone || originalPhone.trim() === "") {
        if (formData.phoneNumber && formData.phoneNumber.trim() !== "") {
          updateData.phone = formData.phoneNumber.trim();
        }
      }

      // Add profile image if it's a valid URL (not a local file URI)
      if (profileImage && profileImage.startsWith("http")) {
        updateData.profile_image = profileImage;
      }

      // Add address only for merchants or if it exists for customers
      if (isMerchant) {
        updateData.address = formData.address.trim();
      } else if (formData.address && formData.address.trim()) {
        // For customers, only add address if it's not empty
        updateData.address = formData.address.trim();
      }

      // Add email if it was originally empty and user has entered one
      if (!originalEmail || originalEmail.trim() === "") {
        if (formData.email && formData.email.trim() !== "") {
          updateData.email = formData.email.trim();
        }
      }

      // Add customer-specific fields
      if (!isMerchant) {
        // Convert DD/MM/YYYY to YYYY-MM-DD for database (avoid timezone shift by not using Date/toISOString)
        if (formData.date_of_birth && formData.date_of_birth.trim()) {
          const parts = formData.date_of_birth.trim().split("/");
          if (parts.length === 3) {
            const [day, month, year] = parts;
            const y = parseInt(year, 10);
            const m = parseInt(month, 10);
            const d = parseInt(day, 10);
            if (!isNaN(y) && !isNaN(m) && !isNaN(d)) {
              updateData.date_of_birth = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
            }
          }
        }
        if (formData.gender) {
          updateData.gender = formData.gender;
        }
      }

      // Add merchant-specific fields
      if (isMerchant) {
        updateData.store_name = formData.storeName.trim();
        updateData.business_type = formData.businessType;
        updateData.trade_license = formData.tradeLicense.trim() || null;
        updateData.vat_number = formData.vatNumber.trim() || null;

        // Bank Account Details - only update if they don't already exist
        if (!hasBankAccountDetails) {
          updateData.bank_account_number =
            formData.bankAccountNumber.trim() || null;
          updateData.bank_account_name =
            formData.bankAccountName.trim() || null;
          updateData.bank_name = formData.bankName.trim() || null;
          updateData.bank_address = formData.bankAddress.trim() || null;
          updateData.bank_ifsc_code = formData.bankIFSCCode.trim() || null;
        }
        // Add business coordinates for merchants
        updateData.business_latitude = formData.business_latitude;
        updateData.business_longitude = formData.business_longitude;
      }

      // Update profile
      console.log("Final update data:", updateData);
      await updateProfile(updateData);
      router.replace("/(tabs)/account");
      Alert.alert("Success", "Profile updated successfully!");
    } catch (error) {
      Alert.alert("Error", "Failed to update profile");
    } finally {
      setIsSaving(false);
    }
  };

  const handleBack = () => {
    router.back();
  };

  const handleNotificationPress = () => {
    router.push("/notifications");
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack} style={styles.backButton}>
          <Image
            source={imagePath.backBtn}
            style={styles.backIcon}
            contentFit="contain"
          />
        </TouchableOpacity>

        <ThemedText style={styles.headerTitle}>My Profile</ThemedText>

        <TouchableOpacity
          style={styles.notificationButton}
          onPress={handleNotificationPress}
        >
          <Image
            source={imagePath.notificationIcon}
            style={styles.notificationIcon}
            contentFit="contain"
          />
        </TouchableOpacity>
      </View>

      {/* Profile Image Section */}
      <View style={styles.profileImageSection}>
        <TouchableOpacity
          onPress={pickImage}
          style={styles.profileImageContainer}
        >
          {profileImage ? (
            <Image
              source={{ uri: profileImage }}
              style={styles.profileImage}
              contentFit="cover"
            />
          ) : (
            <View
              style={[
                styles.profileImagePlaceholder,
                { backgroundColor: colors.gray },
              ]}
            >
              <Image
                source={imagePath.UserIcon}
                style={styles.profileImageIcon}
                contentFit="contain"
              />
            </View>
          )}
          <View
            style={[
              styles.editIconContainer,
              { backgroundColor: colors.primary },
            ]}
          >
            <ThemedText
              style={[styles.editIconText, { color: colors.buttonText }]}
            >
              ✏️
            </ThemedText>
          </View>
        </TouchableOpacity>
        {isUploadingImage && (
          <ThemedText
            style={[styles.uploadingText, { color: colors.secondaryText }]}
          >
            Uploading...
          </ThemedText>
        )}
      </View>

      {/* Form */}
      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.formContainer}>
          {/* Basic Information Section */}
          <ThemedText style={[styles.sectionTitle, { color: colors.darkText }]}>
            Basic Information
          </ThemedText>

          <CustomTextInput
            label="Full Name"
            value={formData.fullName}
            onChangeText={(text) => handleInputChange("fullName", text)}
            placeholder="Enter your full name"
            error={errors.fullName}
          />

          <CustomTextInput
            label="Email Address"
            value={formData.email}
            onChangeText={(text) => handleInputChange("email", text)}
            placeholder="Enter your email"
            keyboardType="email-address"
            autoCapitalize="none"
            disable={!!(originalEmail && originalEmail.trim() !== "")}
            error={errors.email}
          />

          <CustomTextInput
            label="Phone Number"
            value={formData.phoneNumber}
            onChangeText={(text) => handleInputChange("phoneNumber", text)}
            placeholder="Enter phone number"
            keyboardType="phone-pad"
            error={errors.phoneNumber}
            disable={!!(originalPhone && originalPhone.trim() !== "")}
          />
          {isMerchant && (
            <>
              <View style={styles.fieldContainer}>
                <ThemedText
                  style={[styles.fieldLabel, { color: colors.darkText }]}
                >
                  Address
                </ThemedText>
                <LocationSearch
                  onLocationSelect={handleLocationSelect}
                  placeholder="Search for your address"
                  initialValue={formData.address}
                />
                {isMerchant && (
                  <ThemedText
                    style={[styles.helperText, { color: colors.secondaryText }]}
                  >
                    Business coordinates will be automatically stored for
                    location-based features
                  </ThemedText>
                )}
              </View>
              {errors.address && (
                <ThemedText
                  style={[styles.errorText, { color: colors.danger }]}
                >
                  {errors.address}
                </ThemedText>
              )}
            </>
          )}

          {/* <CustomTextInput
            label="City"
            value={formData.city}
            onChangeText={(text) => handleInputChange("city", text)}
            placeholder="Enter your city"
            error={errors.city}
          />

          <CustomTextInput
            label="Country"
            value={formData.country}
            onChangeText={(text) => handleInputChange("country", text)}
            placeholder="Enter your country"
            error={errors.country}
          /> */}

          {/* Customer-specific fields */}
          {!isMerchant && (
            <>
              <TouchableOpacity
                onPress={showDatePickerModal}
                style={styles.dateFieldContainer}
              >
                <View style={styles.dateFieldLabel}>
                  <ThemedText style={styles.dateFieldLabelText}>
                    Date of Birth
                  </ThemedText>
                </View>
                <View
                  style={[
                    styles.dateFieldInput,
                    {
                      borderColor: colors.borderColor,
                    },
                  ]}
                >
                  <ThemedText
                    style={[
                      styles.dateFieldText,
                      {
                        color: formData.date_of_birth
                          ? colors.darkText
                          : colors.placeholderText,
                      },
                    ]}
                  >
                    {formData.date_of_birth || "DD/MM/YYYY"}
                  </ThemedText>

                  <Image
                    source={imagePath.CalendarIcon}
                    style={styles.fieldIcon}
                    contentFit="contain"
                  />
                </View>
              </TouchableOpacity>

              <CustomDropdown
                label="Gender"
                value={genderValue}
                items={genderItems}
                onValueChange={handleGenderChange}
                placeholder="Select gender"
              />
            </>
          )}

          {/* Merchant-specific fields */}
          {isMerchant && (
            <>
              <ThemedText
                style={[styles.sectionTitle, { color: colors.darkText }]}
              >
                Business Information
              </ThemedText>

              <CustomTextInput
                label="Store Name"
                value={formData.storeName}
                onChangeText={(text) => handleInputChange("storeName", text)}
                placeholder="Enter your store name"
                error={errors.storeName}
              />

              <CustomTextInput
                label="Business Type"
                value={formData.businessType}
                onChangeText={(text) => handleInputChange("businessType", text)}
                placeholder="Enter business type"
                autoCapitalize="words"
                autoCorrect={false}
                error={errors.businessType}
              />

              <CustomTextInput
                label="License Number"
                value={formData.tradeLicense}
                onChangeText={(text) => handleInputChange("tradeLicense", text)}
                placeholder="Enter license number (optional)"
              />

              <CustomTextInput
                label="GST Number"
                value={formData.vatNumber}
                onChangeText={(text) => handleInputChange("vatNumber", text)}
                placeholder="Enter VAT number (optional)"
              />

              <ThemedText
                style={[styles.sectionTitle, { color: colors.darkText }]}
              >
                Bank Account Details
              </ThemedText>

              <CustomTextInput
                label="Account Number"
                value={formData.bankAccountNumber}
                onChangeText={(text) =>
                  handleInputChange("bankAccountNumber", text)
                }
                placeholder="Enter account number"
                keyboardType="numeric"
                disable={hasBankAccountDetails}
              />

              <CustomTextInput
                label="Account Holder Name"
                value={formData.bankAccountName}
                onChangeText={(text) =>
                  handleInputChange("bankAccountName", text)
                }
                placeholder="Enter account holder name"
                autoCapitalize="words"
                disable={hasBankAccountDetails}
              />

              <CustomTextInput
                label="Bank Name"
                value={formData.bankName}
                onChangeText={(text) => handleInputChange("bankName", text)}
                placeholder="Enter bank name"
                autoCapitalize="words"
                disable={hasBankAccountDetails}
              />

              <CustomTextInput
                label="Bank Address"
                value={formData.bankAddress}
                onChangeText={(text) => handleInputChange("bankAddress", text)}
                placeholder="Enter bank address"
                autoCapitalize="words"
                multiline
                numberOfLines={2}
                disable={hasBankAccountDetails}
              />

              <CustomTextInput
                label="IFSC Code"
                value={formData.bankIFSCCode}
                onChangeText={(text) =>
                  handleInputChange("bankIFSCCode", text.toUpperCase())
                }
                placeholder="Enter IFSC code"
                autoCapitalize="characters"
                disable={hasBankAccountDetails}
              />
            </>
          )}
        </View>
      </ScrollView>

      {/* Date Picker Modal */}
      {showDatePicker && (
        <>
          {Platform.OS === "ios" && (
            <View style={styles.datePickerOverlay}>
              <View
                style={[
                  styles.datePickerContainer,
                  { backgroundColor: colors.background },
                ]}
              >
                <View style={styles.datePickerHeader}>
                  <TouchableOpacity onPress={() => setShowDatePicker(false)}>
                    <ThemedText
                      style={[
                        styles.datePickerButton,
                        { color: colors.primary },
                      ]}
                    >
                      Cancel
                    </ThemedText>
                  </TouchableOpacity>
                  <ThemedText
                    style={[styles.datePickerTitle, { color: colors.darkText }]}
                  >
                    Select Date
                  </ThemedText>
                  <TouchableOpacity onPress={() => setShowDatePicker(false)}>
                    <ThemedText
                      style={[
                        styles.datePickerButton,
                        { color: colors.primary },
                      ]}
                    >
                      Done
                    </ThemedText>
                  </TouchableOpacity>
                </View>
                <DateTimePicker
                  value={selectedDate}
                  mode="date"
                  display="spinner"
                  onChange={handleDateChange}
                  maximumDate={new Date()}
                  minimumDate={new Date(1900, 0, 1)}
                />
              </View>
            </View>
          )}
          {Platform.OS === "android" && (
            <DateTimePicker
              value={selectedDate}
              mode="date"
              display="default"
              onChange={handleDateChange}
              maximumDate={new Date()}
              minimumDate={new Date(1900, 0, 1)}
            />
          )}
        </>
      )}

      {/* Save Button */}
      <View
        style={[
          styles.buttonContainer,
          {
            zIndex: showDatePicker ? -1 : 1,
          },
        ]}
      >
        <CustomButton
          title="Save"
          variant="primary"
          size="large"
          onPress={handleSave}
          containerStyle={styles.saveButton}
          loading={isSaving}
          disabled={isSaving}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: widthToDp(5),
    paddingVertical: heightToDp(2),
    marginTop: heightToDp(4),
  },
  backButton: {
    width: widthToDp(11),
    height: widthToDp(11),
    justifyContent: "center",
    alignItems: "center",
  },
  backIcon: {
    width: widthToDp(6),
    height: widthToDp(6),
  },
  headerTitle: {
    fontSize: widthToDp(6),
    fontWeight: "700",
    fontFamily: "Poppins",
  },
  notificationButton: {
    width: widthToDp(6),
    height: widthToDp(6),
    justifyContent: "center",
    alignItems: "center",
  },
  notificationIcon: {
    width: widthToDp(5),
    height: widthToDp(5),
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: heightToDp(10),
  },
  formContainer: {
    paddingHorizontal: widthToDp(5),
    paddingTop: heightToDp(3),
  },
  fieldIcon: {
    width: widthToDp(6),
    height: widthToDp(6),
  },
  phoneContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: widthToDp(1.5),
  },
  flagIcon: {
    width: widthToDp(6.75),
    height: widthToDp(6.75),
  },
  chevronIcon: {
    width: widthToDp(3.5),
    height: widthToDp(3.5),
  },
  buttonContainer: {
    paddingHorizontal: widthToDp(5),
    paddingBottom: heightToDp(8),
    zIndex: -1,
  },
  saveButton: {
    width: "100%",
  },
  // Date Picker Modal Styles
  datePickerOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  datePickerContainer: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: heightToDp(4),
  },
  datePickerHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: widthToDp(5),
    paddingVertical: heightToDp(2),
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  datePickerButton: {
    fontSize: widthToDp(4.27),
    fontWeight: "600",
    color: "#115740",
  },
  datePickerTitle: {
    fontSize: widthToDp(4.8),
    fontWeight: "700",
    fontFamily: "Poppins",
    color: "#323135",
  },
  // Date Field Styles
  dateFieldContainer: {
    marginBottom: heightToDp(3),
  },
  dateFieldLabel: {
    marginBottom: widthToDp(1.07),
  },
  dateFieldLabelText: {
    fontSize: widthToDp(4.27),
    fontWeight: "500",
    fontFamily: "Poppins",
    // lineHeight: 24,
  },
  dateFieldInput: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: widthToDp(4.27),
    paddingVertical: heightToDp(1.75),
    minHeight: heightToDp(5.5),
  },
  dateFieldText: {
    fontSize: widthToDp(4.27),
    fontWeight: "400",
    fontFamily: "Poppins",
    // lineHeight: 24,
    flex: 1,
  },
  dateFieldError: {
    fontSize: widthToDp(3.73),
    fontWeight: "400",
    fontFamily: "Poppins",
    // lineHeight: 20,
    color: "#FF3B30",
    marginTop: widthToDp(0.53),
  },
  // Profile Image Styles
  profileImageSection: {
    alignItems: "center",
    paddingVertical: heightToDp(2),
  },
  profileImageContainer: {
    position: "relative",
    marginBottom: heightToDp(1),
  },
  profileImage: {
    width: widthToDp(25),
    height: widthToDp(25),
    borderRadius: widthToDp(12.5),
  },
  profileImagePlaceholder: {
    width: widthToDp(25),
    height: widthToDp(25),
    borderRadius: widthToDp(12.5),
    justifyContent: "center",
    alignItems: "center",
  },
  profileImageIcon: {
    width: widthToDp(12),
    height: widthToDp(12),
    opacity: 0.5,
  },
  editIconContainer: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: widthToDp(8),
    height: widthToDp(8),
    borderRadius: widthToDp(4),
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },
  editIconText: {
    fontSize: widthToDp(4),
    fontWeight: "600",
  },
  uploadingText: {
    fontSize: widthToDp(3.73),
    fontWeight: "500",
    fontFamily: "Poppins",
    marginTop: heightToDp(0.5),
  },
  sectionTitle: {
    fontSize: widthToDp(5.33),
    fontWeight: "600",
    fontFamily: "Poppins",
    // lineHeight: 30,
    marginBottom: heightToDp(2),
    marginTop: heightToDp(3),
  },
  errorText: {
    fontSize: widthToDp(3.73),
    fontWeight: "400",
    fontFamily: "Poppins",
    // lineHeight: 20,
    color: "#FF3B30",
    marginTop: widthToDp(0.53),
    marginBottom: heightToDp(1),
  },
  fieldContainer: {
    marginBottom: heightToDp(3),
  },
  fieldLabel: {
    fontSize: widthToDp(4.27),
    fontWeight: "500",
    fontFamily: "Poppins",
    // lineHeight: 24,
    marginBottom: widthToDp(1.07),
  },
  helperText: {
    fontSize: widthToDp(3.2),
    fontWeight: "400",
    fontFamily: "Poppins",
    //  lineHeight: 18,
    marginTop: widthToDp(0.5),
    fontStyle: "italic",
  },
});
