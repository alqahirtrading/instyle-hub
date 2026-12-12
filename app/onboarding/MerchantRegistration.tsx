import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { Platform, StatusBar, StyleSheet, Text, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { SafeAreaView } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";
import CustomButton from "../../components/ui/CustomButton";
import CustomTextInput from "../../components/ui/CustomTextInput";
import { Colors } from "../../constants/Colors";
import { heightToDp, widthToDp } from "../../constants/Responsive";
import { useColorScheme } from "../../hooks/useColorScheme";
import { useUserProfile } from "../../hooks/useUserProfile";
import { useAppSelector } from "../../src/store/hooks";

interface MerchantProfileData {
  // Basic Information
  name: string;
  phone: string;

  // Business Details
  storeName: string;
  businessType: string;
  businessAddress: string;
  businessLatitude?: number;
  businessLongitude?: number;

  // Location Details
  country: string;
  city: string;
  personalAddress: string;
  pincode: string;

  // Optional fields (for later verification)
  profilePicture?: string;
  tradeLicense?: string;
  vatNumber?: string;

  // Bank Account Details
  bankAccountNumber?: string;
  bankAccountName?: string;
  bankName?: string;
  bankAddress?: string;
  bankIFSCCode?: string;
}

const businessTypeOptions = [
  { label: "Individual", value: "individual" },
  { label: "Company", value: "company" },
];

export default function MerchantRegistrationScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const phoneInputRef = useRef<any>(null);

  // Get user type from navigation params
  const params = useLocalSearchParams();
  const userType = params.userType as string;

  // Use the new user profile hook
  const {
    user,
    userProfile,
    error,
    isAuthenticated,
    needsProfile,
    hasProfile,
    createProfile,
    checkProfile,
  } = useUserProfile();

  // Get phone number from auth state
  const { phoneNumber } = useAppSelector((state) => state.auth);

  const [formData, setFormData] = useState<MerchantProfileData>({
    name: "",
    phone: phoneNumber || "", // Pre-fill from auth state
    storeName: "",
    businessType: "individual",
    businessAddress: "",
    country: "",
    city: "",
    personalAddress: "",
    pincode: "",
    bankAccountNumber: "",
    bankAccountName: "",
    bankName: "",
    bankAddress: "",
    bankIFSCCode: "",
  });

  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [currentStep, setCurrentStep] = useState(1); // 1: Basic Info, 2: Location Details, 3: Business Details

  // Check if user already has a profile when component mounts
  useEffect(() => {
    if (!isAuthenticated || !user || user.id === "guest") {
      // User not authenticated, navigate to login
      router.replace("/onboarding/login");
      return;
    }

    // Check if user already has a profile
    if (userProfile) {
      // User already has a profile, navigate based on user type
      if (userProfile.user_type === "merchant") {
        router.replace("/(tabs)/dashboard");
      } else {
        router.replace("/(tabs)");
      }
      return;
    }

    // Check if user type is provided
    if (!userType || userType !== "merchant") {
      // No user type provided or wrong type, navigate to login instead of UserType
      // This handles cases where network failures might have caused loss of user type
      router.replace("/onboarding/login");
      return;
    }

    // Only re-check when we believe a profile already exists
    if (needsProfile === false) {
      checkProfile();
    }
  }, [
    isAuthenticated,
    user,
    userProfile,
    needsProfile,
    checkProfile,
    userType,
  ]);

  // Navigate to main app if profile is created successfully
  useEffect(() => {
    if (userProfile && !needsProfile) {
      router.replace("/(tabs)/dashboard");
    }
  }, [userProfile, needsProfile]);

  const validateBasicInfo = () => {
    if (!formData.name.trim()) {
      const message = "Full Name is required";
      setFormError(message);
      Toast.show({
        type: "error",
        text1: "Validation Error",
        text2: message,
        position: "top",
      });
      return false;
    }

    if (!formData.phone.trim()) {
      const message = "Phone Number is required";
      setFormError(message);
      Toast.show({
        type: "error",
        text1: "Validation Error",
        text2: message,
        position: "top",
      });
      return false;
    }

    return true;
  };

  const validateLocationDetails = () => {
    if (!formData.country.trim()) {
      const message = "Country is required";
      setFormError(message);
      Toast.show({
        type: "error",
        text1: "Validation Error",
        text2: message,
        position: "top",
      });
      return false;
    }

    if (!formData.city.trim()) {
      const message = "City is required";
      setFormError(message);
      Toast.show({
        type: "error",
        text1: "Validation Error",
        text2: message,
        position: "top",
      });
      return false;
    }

    // if (!formData.personalAddress.trim()) {
    //   setFormError("Address is required");
    //   return false;
    // }

    if (!formData.pincode.trim()) {
      const message = "Pincode is required";
      setFormError(message);
      Toast.show({
        type: "error",
        text1: "Validation Error",
        text2: message,
        position: "top",
      });
      return false;
    }

    return true;
  };

  const validateBusinessDetails = () => {
    if (!formData.storeName.trim()) {
      const message = "Store Name / Brand Name is required";
      setFormError(message);
      Toast.show({
        type: "error",
        text1: "Validation Error",
        text2: message,
        position: "top",
      });
      return false;
    }

    if (!formData.businessAddress.trim()) {
      const message = "Business Address is required";
      setFormError(message);
      Toast.show({
        type: "error",
        text1: "Validation Error",
        text2: message,
        position: "top",
      });
      return false;
    }

    if (!formData.tradeLicense || !formData.tradeLicense.trim()) {
      const message = "Trade License / GST Number is required";
      setFormError(message);
      Toast.show({
        type: "error",
        text1: "Validation Error",
        text2: message,
        position: "top",
      });
      return false;
    }

    return true;
  };

  const handleNextStep = () => {
    setFormError("");
    console.log("================================");
    console.log("formData", formData);
    console.log("================================");
    if (currentStep === 1) {
      if (validateBasicInfo()) {
        setCurrentStep(2);
      }
    } else if (currentStep === 2) {
      if (validateLocationDetails()) {
        setCurrentStep(3);
      }
    }
  };

  const handlePreviousStep = () => {
    if (currentStep === 3) {
      setCurrentStep(2);
    } else if (currentStep === 2) {
      setCurrentStep(1);
    }
    setFormError("");
  };

  const handleSubmit = async () => {
    // Clear previous errors
    setFormError("");

    // Validate all fields
    if (
      !validateBasicInfo() ||
      !validateLocationDetails() ||
      !validateBusinessDetails()
    ) {
      return;
    }

    setIsSubmitting(true);

    try {
      // Create user profile using the new action with merchant fields
      await createProfile({
        name: formData.name.trim(),
        phone: formData.phone.trim(),
        address: formData.businessAddress.trim(),
        is_client: false, // merchant is not a client
        user_type: "merchant",
        // Add additional merchant fields
        store_name: formData.storeName.trim(),
        business_type: formData.businessType,
        business_latitude: formData.businessLatitude,
        business_longitude: formData.businessLongitude,
        // Location details
        country: formData.country.trim(),
        city: formData.city.trim(),
        // personal_address: formData.personalAddress.trim(),
        pincode: formData.pincode.trim(),
        // Do not send email in phone-based signup
        // Optional fields
        trade_license: formData.tradeLicense?.trim() || null,
        vat_number: formData.vatNumber?.trim() || null,

        // Bank Account Details
        bank_account_number: formData.bankAccountNumber?.trim() || null,
        bank_account_name: formData.bankAccountName?.trim() || null,
        bank_name: formData.bankName?.trim() || null,
        bank_address: formData.bankAddress?.trim() || null,
        bank_ifsc_code: formData.bankIFSCCode?.trim() || null,
      });

      // Profile creation successful - navigation will be handled by useEffect
    } catch (error) {
      console.error("MerchantRegistration error:", error);
      setFormError(
        error instanceof Error
          ? error.message
          : "Failed to create merchant profile"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Show error messages
  useEffect(() => {
    if (error) {
      setFormError(error);
    }
  }, [error]);

  const renderBasicInfoStep = () => (
    <View style={styles.stepContainer}>
      <Text style={[styles.stepTitle, { color: colors.darkText }]}>
        Personal Information
      </Text>

      <CustomTextInput
        label="Full Name"
        placeholder="Enter your full name"
        value={formData.name}
        onChangeText={(text) => setFormData({ ...formData, name: text })}
        autoCapitalize="words"
        autoCorrect={false}
      />

      {/* Phone number: read-only for phone OTP, editable for Google/Apple */}
      {phoneNumber ? (
        <>
          <CustomTextInput
            label="Phone Number"
            placeholder="Enter your phone number"
            value={formData.phone}
            editable={false}
            style={{ backgroundColor: colors.background, opacity: 0.7 }}
            containerStyle={styles.phoneInputContainer}
          />
          <Text style={[styles.helperText, { color: colors.darkText }]}>
            Phone number from your login (cannot be changed)
          </Text>
        </>
      ) : (
        <>
          <CustomTextInput
            label="Phone Number"
            placeholder="Enter your phone number"
            value={formData.phone}
            onChangeText={(text) => setFormData({ ...formData, phone: text })}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="phone-pad"
            containerStyle={styles.phoneInputContainer}
          />
          <Text style={[styles.helperText, { color: colors.darkText }]}>
            Please add your phone number
          </Text>
        </>
      )}
    </View>
  );

  const renderLocationDetailsStep = () => (
    <View style={styles.stepContainer}>
      <Text style={[styles.stepTitle, { color: colors.darkText }]}>
        Business Location Details
      </Text>
      <CustomTextInput
        label="Address"
        placeholder="Enter your address"
        value={formData.businessAddress}
        onChangeText={(text) =>
          setFormData({ ...formData, businessAddress: text })
        }
        autoCapitalize="words"
        autoCorrect={false}
        multiline
        numberOfLines={2}
      />
      <CustomTextInput
        label="Country"
        placeholder="Enter your country"
        value={formData.country}
        onChangeText={(text) => setFormData({ ...formData, country: text })}
        autoCapitalize="words"
        autoCorrect={false}
      />

      <CustomTextInput
        label="City"
        placeholder="Enter your city"
        value={formData.city}
        onChangeText={(text) => setFormData({ ...formData, city: text })}
        autoCapitalize="words"
        autoCorrect={false}
      />

      <CustomTextInput
        label="Pincode"
        placeholder="Enter your pincode"
        value={formData.pincode}
        onChangeText={(text) => setFormData({ ...formData, pincode: text })}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="numeric"
      />
    </View>
  );

  const renderBusinessDetailsStep = () => (
    <View style={styles.stepContainer}>
      <Text style={[styles.stepTitle, { color: colors.darkText }]}>
        Business Details
      </Text>

      <CustomTextInput
        label="Store Name / Brand Name"
        placeholder="Enter your store or brand name"
        value={formData.storeName}
        onChangeText={(text) => setFormData({ ...formData, storeName: text })}
        autoCapitalize="words"
        autoCorrect={false}
      />

      <CustomTextInput
        label="Business Type"
        placeholder="Enter business type"
        value={formData.businessType}
        onChangeText={(text) =>
          setFormData({
            ...formData,
            businessType: text,
          })
        }
        autoCapitalize="words"
        autoCorrect={false}
      />

      {/* <LocationSearch
        onLocationSelect={(placeId, address, lat, lng) => {
          setFormData({
            ...formData,
            businessAddress: address,
            businessLatitude: lat,
            businessLongitude: lng,
          });
        }}
        placeholder="Search for your business address in UAE..."
        initialValue={formData.businessAddress}
      />

      <Text
        style={[styles.optionalSectionTitle, { color: colors.secondaryText }]}
      >
        Optional (Can be added later)
      </Text> */}

      <CustomTextInput
        label="License Number / GST Number *"
        placeholder="Enter license or VAT number"
        value={formData.tradeLicense || ""}
        onChangeText={(text) =>
          setFormData({ ...formData, tradeLicense: text })
        }
        autoCapitalize="none"
        autoCorrect={false}
      />

      <Text style={[styles.bankSectionTitle, { color: colors.darkText }]}>
        Bank Account Details (Optional)
      </Text>

      <CustomTextInput
        label="Account Number"
        placeholder="Enter account number"
        value={formData.bankAccountNumber || ""}
        onChangeText={(text) =>
          setFormData({ ...formData, bankAccountNumber: text })
        }
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="numeric"
      />

      <CustomTextInput
        label="Account Holder Name"
        placeholder="Enter account holder name"
        value={formData.bankAccountName || ""}
        onChangeText={(text) =>
          setFormData({ ...formData, bankAccountName: text })
        }
        autoCapitalize="words"
        autoCorrect={false}
      />

      <CustomTextInput
        label="Bank Name"
        placeholder="Enter bank name"
        value={formData.bankName || ""}
        onChangeText={(text) => setFormData({ ...formData, bankName: text })}
        autoCapitalize="words"
        autoCorrect={false}
      />

      <CustomTextInput
        label="Bank Address"
        placeholder="Enter bank address"
        value={formData.bankAddress || ""}
        onChangeText={(text) => setFormData({ ...formData, bankAddress: text })}
        autoCapitalize="words"
        autoCorrect={false}
        multiline
        numberOfLines={2}
      />

      <CustomTextInput
        label="IFSC Code"
        placeholder="Enter IFSC code"
        value={formData.bankIFSCCode || ""}
        onChangeText={(text) =>
          setFormData({ ...formData, bankIFSCCode: text.toUpperCase() })
        }
        autoCapitalize="characters"
        autoCorrect={false}
      />
    </View>
  );

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />

      <KeyboardAwareScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="always"
        keyboardDismissMode="none"
        enableOnAndroid={true}
        enableAutomaticScroll={true}
        extraScrollHeight={20}
        extraHeight={Platform.OS === "ios" ? 0 : 20}
        resetScrollToCoords={{ x: 0, y: 0 }}
        scrollEnabled={true}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={[styles.headerText, { color: colors.darkText }]}>
            Complete Your Merchant Profile
          </Text>
          <Text style={[styles.subtitleText, { color: colors.secondaryText }]}>
            Step {currentStep} of 3
          </Text>
        </View>

        {/* Progress Indicator */}
        <View style={styles.progressContainer}>
          <View style={styles.progressBar}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${(currentStep / 3) * 100}%`,
                  backgroundColor: colors.primary,
                },
              ]}
            />
          </View>
          <Text style={[styles.progressText, { color: colors.secondaryText }]}>
            {currentStep === 1
              ? "Basic Information"
              : currentStep === 2
              ? "Location Details"
              : "Business Details"}
          </Text>
        </View>

        {/* Form Content */}
        {currentStep === 1
          ? renderBasicInfoStep()
          : currentStep === 2
          ? renderLocationDetailsStep()
          : renderBusinessDetailsStep()}

        {/* Error Message */}
        {formError ? (
          <View style={styles.errorContainer}>
            <Text style={[styles.errorText, { color: colors.danger }]}>
              {formError}
            </Text>
          </View>
        ) : null}

        {/* Navigation Buttons */}
        <View style={styles.buttonContainer}>
          {currentStep === 1 ? (
            <>
              <CustomButton
                title="Next"
                variant="primary"
                onPress={handleNextStep}
                containerStyle={styles.nextButton}
              />
            </>
          ) : currentStep === 2 ? (
            <>
              <CustomButton
                title="Next"
                variant="primary"
                onPress={handleNextStep}
                containerStyle={styles.nextButton}
              />
              <CustomButton
                title="Previous"
                variant="secondary"
                onPress={handlePreviousStep}
                containerStyle={styles.previousButton}
              />
            </>
          ) : (
            <>
              <CustomButton
                title={isSubmitting ? "Creating Profile..." : "Create Profile"}
                variant="primary"
                onPress={handleSubmit}
                containerStyle={styles.submitButton}
                disabled={isSubmitting}
              />
              <CustomButton
                title="Previous"
                variant="secondary"
                onPress={handlePreviousStep}
                containerStyle={styles.previousButton}
              />
            </>
          )}
        </View>
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: widthToDp(5.33), // 20px
    paddingTop: heightToDp(3), // ~24px
    paddingBottom: heightToDp(4), // ~32px
  },
  header: {
    marginBottom: heightToDp(3), // ~24px
    alignItems: "center",
  },
  headerText: {
    fontSize: widthToDp(6.4), // 24px
    fontWeight: "700",
    fontFamily: "Poppins",
    // lineHeight: 36,
    textAlign: "center",
    marginBottom: heightToDp(0.5), // 4px
  },
  subtitleText: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "400",
    fontFamily: "Poppins",
    // lineHeight: 24,
    textAlign: "center",
  },
  progressContainer: {
    marginBottom: heightToDp(3), // ~24px
  },
  progressBar: {
    height: 4,
    backgroundColor: "#E5E5E5",
    borderRadius: 2,
    marginBottom: heightToDp(1), // 8px
  },
  progressFill: {
    height: "100%",
    borderRadius: 2,
  },
  progressText: {
    fontSize: widthToDp(3.73), // 14px
    fontWeight: "500",
    fontFamily: "Poppins",
    textAlign: "center",
  },
  stepContainer: {
    marginBottom: heightToDp(3), // ~24px
  },
  stepTitle: {
    fontSize: widthToDp(5.33), // 20px
    fontWeight: "600",
    fontFamily: "Poppins",
    // lineHeight: 30,
    marginBottom: heightToDp(2), // 16px
  },
  optionalSectionTitle: {
    fontSize: widthToDp(4), // 15px
    fontWeight: "500",
    fontFamily: "Poppins",
    // lineHeight: 22,
    marginTop: heightToDp(2), // 16px
    marginBottom: heightToDp(1), // 8px
  },
  bankSectionTitle: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "600",
    fontFamily: "Poppins",
    // lineHeight: 24,
    marginTop: heightToDp(2), // 16px
    marginBottom: heightToDp(1), // 8px
  },
  errorContainer: {
    marginTop: heightToDp(1), // 8px
    marginBottom: heightToDp(2), // 16px
  },
  errorText: {
    fontSize: widthToDp(3.73), // 14px
    fontWeight: "400",
    fontFamily: "Poppins",
    //  lineHeight: 20,
    textAlign: "center",
  },
  buttonContainer: {
    marginTop: heightToDp(2), // 16px
  },
  nextButton: {
    marginBottom: heightToDp(1), // 8px
  },
  previousButton: {
    marginBottom: heightToDp(1), // 8px
  },
  submitButton: {
    marginBottom: heightToDp(1), // 8px
  },
  helperText: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "400",
    fontFamily: "Poppins",
    marginTop: heightToDp(0.5), // 4px
    marginBottom: heightToDp(1), // 8px
    fontStyle: "italic",
  },
  phoneInputContainer: {
    // Override the default padding for phone input
    paddingVertical: heightToDp(0.75), // 6px instead of 14px
    minHeight: heightToDp(4), // 32px instead of default height
  },
});
