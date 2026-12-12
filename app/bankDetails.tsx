import BackButton from "@/components/ui/BackButton";
import { Colors } from "@/constants/Colors";
import { heightToDp, widthToDp } from "@/constants/Responsive";
import supabase from "@/constants/supabase";
import { useColorScheme } from "@/hooks/useColorScheme";
import { useUserProfile } from "@/hooks/useUserProfile";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  Alert,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { SafeAreaView } from "react-native-safe-area-context";

interface BankDetails {
  bank_account_number: string;
  bank_account_name: string;
  bank_name: string;
  bank_address: string;
  bank_ifsc_code: string;
}

export default function BankDetailsScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const { user, userProfile, isAuthenticated } = useUserProfile();

  const [bankDetails, setBankDetails] = useState<BankDetails>({
    bank_account_number: "",
    bank_account_name: "",
    bank_name: "",
    bank_address: "",
    bank_ifsc_code: "",
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Redirect if not authenticated or not a merchant
  React.useEffect(() => {
    if (!isAuthenticated) {
      router.replace("/onboarding/login");
      return;
    }
    if (userProfile && userProfile.user_type !== "merchant") {
      router.replace("/(tabs)");
      return;
    }
  }, [isAuthenticated, userProfile]);

  // Fetch bank details
  useEffect(() => {
    if (user && userProfile?.user_type === "merchant") {
      fetchBankDetails();
    }
  }, [user, userProfile]);

  const fetchBankDetails = async () => {
    if (!user) return;

    console.log("Fetching bank details for user:", user.id);
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("users")
        .select(
          `
          bank_account_number,
          bank_account_name,
          bank_name,
          bank_address,
          bank_ifsc_code
        `
        )
        .eq("id", user.id)
        .single();

      if (error) {
        console.error("Error fetching bank details:", error);
        // Don't return here, still set loading to false
      } else if (data) {
        console.log("Fetched bank details:", data);
        setBankDetails({
          bank_account_number: data.bank_account_number || "",
          bank_account_name: data.bank_account_name || "",
          bank_name: data.bank_name || "",
          bank_address: data.bank_address || "",
          bank_ifsc_code: data.bank_ifsc_code || "",
        });
      } else {
        console.log("No bank details found for user");
      }
    } catch (error) {
      console.error("Error fetching bank details:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!user) return;

    setSaving(true);
    try {
      const { error } = await supabase
        .from("users")
        .update({
          bank_account_number: bankDetails.bank_account_number,
          bank_account_name: bankDetails.bank_account_name,
          bank_name: bankDetails.bank_name,
          bank_address: bankDetails.bank_address,
          bank_ifsc_code: bankDetails.bank_ifsc_code,
        })
        .eq("id", user.id);

      if (error) {
        console.error("Error updating bank details:", error);
        Alert.alert("Error", "Failed to save bank details. Please try again.");
        return;
      }

      Alert.alert("Success", "Bank details saved successfully!");
    } catch (error) {
      console.error("Error saving bank details:", error);
      Alert.alert("Error", "Failed to save bank details. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleInputChange = (field: keyof BankDetails, value: string) => {
    setBankDetails((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const renderInputField = (
    label: string,
    field: keyof BankDetails,
    placeholder: string,
    keyboardType: "default" | "numeric" = "default",
    multiline: boolean = false
  ) => (
    <View style={styles.inputContainer}>
      <Text style={[styles.inputLabel, { color: colors.darkText }]}>
        {label}
      </Text>
      <TextInput
        editable={false}
        style={[
          styles.input,
          {
            backgroundColor: colors.background,
            borderColor: colors.borderColor,
            color: colors.darkText,
          },
          multiline && styles.multilineInput,
        ]}
        placeholder={placeholder}
        placeholderTextColor={colors.placeholderText}
        value={bankDetails[field] as string}
        onChangeText={(value) => handleInputChange(field, value)}
        keyboardType={keyboardType}
        multiline={multiline}
        numberOfLines={multiline ? 3 : 1}
      />
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView
        style={[styles.container, { backgroundColor: colors.background }]}
      >
        <StatusBar
          barStyle="dark-content"
          backgroundColor={colors.background}
        />
        <View style={styles.loadingContainer}>
          <Text style={[styles.loadingText, { color: colors.secondaryText }]}>
            Loading bank details...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />

      {/* Header */}
      <View style={styles.header}>
        <BackButton />
        <Text style={[styles.headerTitle, { color: colors.darkText }]}>
          Bank Details
        </Text>
        <View style={styles.placeholder} />
      </View>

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
        {/* Bank Information Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
            Bank Account Details
          </Text>

          {/* Show message if no data exists */}
          {!loading &&
            !bankDetails.bank_name &&
            !bankDetails.bank_account_name &&
            !bankDetails.bank_account_number &&
            !bankDetails.bank_address &&
            !bankDetails.bank_ifsc_code && (
              <View
                style={[
                  styles.emptyStateContainer,
                  {
                    backgroundColor: colors.primary + "10",
                    borderColor: colors.primary + "30",
                  },
                ]}
              >
                <Text
                  style={[
                    styles.emptyStateText,
                    { color: colors.secondaryText },
                  ]}
                >
                  No bank details found. Please fill in your banking information
                  below.
                </Text>
              </View>
            )}

          {/* Debug info - remove this in production */}

          {renderInputField("Bank Name", "bank_name", "Enter bank name")}
          {renderInputField(
            "Account Holder Name",
            "bank_account_name",
            "Enter account holder name"
          )}
          {renderInputField(
            "Account Number",
            "bank_account_number",
            "Enter account number",
            "numeric"
          )}
          {renderInputField("IFSC Code", "bank_ifsc_code", "Enter IFSC code")}
          {renderInputField(
            "Bank Address",
            "bank_address",
            "Enter bank address",
            "default",
            true
          )}
        </View>

        {/* Save Button */}
        {/* <View style={styles.saveButtonContainer}>
          <CustomButton
            title={saving ? "Saving..." : "Save Bank Details"}
            variant="primary"
            onPress={handleSave}
            disabled={saving}
            containerStyle={styles.saveButton}
          />
        </View> */}
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    fontSize: widthToDp(4),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: widthToDp(5.33), // 20px
    paddingTop: heightToDp(2), // 16px
    paddingBottom: heightToDp(1), // 8px
  },
  backButton: {
    width: widthToDp(20), // 75px
  },
  headerTitle: {
    fontSize: widthToDp(5.33), // 20px
    fontWeight: "700",
    fontFamily: "Poppins",
    // lineHeight: 30,
  },
  placeholder: {
    width: widthToDp(20), // 75px
  },
  scrollContent: {
    paddingHorizontal: widthToDp(5.33), // 20px
    paddingBottom: heightToDp(4), // 32px
  },
  section: {
    marginBottom: heightToDp(3), // 24px
  },
  sectionTitle: {
    fontSize: widthToDp(4.8), // 18px
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: heightToDp(2), // 16px
  },
  inputContainer: {
    marginBottom: heightToDp(2), // 16px
  },
  inputLabel: {
    fontSize: widthToDp(3.47), // 13px
    fontWeight: "500",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.5), // 4px
  },
  input: {
    borderWidth: 1,
    borderRadius: widthToDp(2.67), // 10px
    paddingHorizontal: widthToDp(4), // 15px
    paddingVertical: heightToDp(2), // 16px
    fontSize: widthToDp(4), // 15px
    fontFamily: "Poppins",
  },
  multilineInput: {
    height: heightToDp(8), // 64px
    textAlignVertical: "top",
  },
  saveButtonContainer: {
    marginTop: heightToDp(2), // 16px
  },
  saveButton: {
    width: "100%",
  },
  emptyStateContainer: {
    padding: widthToDp(4),
    borderRadius: widthToDp(2.67),
    marginBottom: heightToDp(2),
    borderWidth: 1,
  },
  emptyStateText: {
    fontSize: widthToDp(3.47),
    fontWeight: "400",
    fontFamily: "Poppins",
    textAlign: "center",
    // lineHeight: 20,
  },
  debugContainer: {
    backgroundColor: "#f0f0f0",
    padding: widthToDp(2),
    borderRadius: widthToDp(1),
    marginBottom: heightToDp(1),
  },
  debugText: {
    fontSize: widthToDp(2.5),
    fontFamily: "monospace",
  },
});
