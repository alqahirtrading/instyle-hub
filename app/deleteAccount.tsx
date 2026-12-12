import CustomButton from "@/components/ui/CustomButton";
import { Colors } from "@/constants/Colors";
import { heightToDp, widthToDp } from "@/constants/Responsive";
import { useColorScheme } from "@/hooks/useColorScheme";
import { useUserProfile } from "@/hooks/useUserProfile";
import { logout, sendPhoneOTP } from "@/src/actions/authActions";
import { enterGuestMode } from "@/src/slices/authSlice";
import { useAppDispatch } from "@/src/store/hooks";
import {
  countActiveCustomerOrders,
  softDeleteCustomerAccount,
} from "@/src/utils/customerAccountDeletion";
import supabase from "@/constants/supabase";
import { router } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function DeleteAccountScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const dispatch = useAppDispatch();
  const { user, userProfile } = useUserProfile();

  const [step, setStep] = useState<"confirm" | "otp">("confirm");
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [busy, setBusy] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const inputRefs = useRef<TextInput[]>([]);

  const phone = userProfile?.phone || "";

  useEffect(() => {
    if (resendTimer <= 0) return;
    const id = setInterval(() => {
      setResendTimer((t) => (t > 0 ? t - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [resendTimer]);

  const finishLogout = useCallback(async () => {
    await dispatch(logout());
    const { persistor } = await import("@/src/store/store");
    await persistor.purge();
    dispatch(enterGuestMode());
    while (router.canGoBack()) {
      router.back();
    }
    router.replace("/(tabs)");
  }, [dispatch]);

  const handleConfirmContinue = useCallback(async () => {
    if (!user?.id || user.id === "guest") {
      Alert.alert("Error", "You must be signed in to delete your account.");
      return;
    }
    if (!phone) {
      Alert.alert(
        "Error",
        "No phone number on your profile. Contact support to delete your account.",
      );
      return;
    }

    setBusy(true);
    try {
      const active = await countActiveCustomerOrders(user.id);
      if (active > 0) {
        Alert.alert(
          "Active orders",
          "You have orders in progress. Complete or cancel them before deleting your account.",
        );
        return;
      }

      const result = await dispatch(sendPhoneOTP({ phone }));
      if (!sendPhoneOTP.fulfilled.match(result)) {
        Alert.alert(
          "Could not send OTP",
          (result as any).payload || "Please try again.",
        );
        return;
      }

      setStep("otp");
      setResendTimer(60);
      setOtp(["", "", "", "", "", ""]);
    } catch (e) {
      Alert.alert(
        "Error",
        e instanceof Error ? e.message : "Something went wrong",
      );
    } finally {
      setBusy(false);
    }
  }, [dispatch, phone, user?.id]);

  const handleOtpChange = (value: string, index: number) => {
    const digit = value.replace(/\D/g, "").slice(-1);
    const next = [...otp];
    next[index] = digit;
    setOtp(next);
    if (digit && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (key: string, index: number) => {
    if (key === "Backspace" && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleResend = useCallback(async () => {
    if (resendTimer > 0 || !phone) return;
    setBusy(true);
    try {
      const result = await dispatch(sendPhoneOTP({ phone }));
      if (sendPhoneOTP.fulfilled.match(result)) {
        setResendTimer(60);
        setOtp(["", "", "", "", "", ""]);
        Alert.alert("OTP Sent", "A new code has been sent to your phone.");
      } else {
        Alert.alert(
          "Could not send OTP",
          (result as any).payload || "Please try again.",
        );
      }
    } finally {
      setBusy(false);
    }
  }, [dispatch, phone, resendTimer]);

  const handleVerifyAndDelete = useCallback(async () => {
    const token = otp.join("");
    if (token.length !== 6) {
      Alert.alert("Error", "Please enter the complete 6-digit OTP");
      return;
    }
    if (!phone) return;

    setBusy(true);
    try {
      const { error: otpError } = await supabase.auth.verifyOtp({
        phone,
        token,
        type: "sms",
      });
      if (otpError) {
        Alert.alert("OTP Error", otpError.message);
        return;
      }

      await softDeleteCustomerAccount();
      Alert.alert(
        "Account deleted",
        "Your account is deactivated. You can restore it within 30 days by signing in again.",
        [{ text: "OK", onPress: () => finishLogout() }],
      );
    } catch (e: any) {
      if (e?.payload?.error === "active_orders" || e?.status === 409) {
        Alert.alert(
          "Active orders",
          "You have orders in progress. Complete or cancel them before deleting your account.",
        );
        return;
      }
      Alert.alert(
        "Delete failed",
        e instanceof Error ? e.message : "Could not delete account",
      );
    } finally {
      setBusy(false);
    }
  }, [finishLogout, otp, phone]);

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <TouchableOpacity onPress={() => router.back()} style={styles.back}>
            <Text style={{ color: colors.primary, fontSize: 16 }}>Back</Text>
          </TouchableOpacity>

          <Text style={[styles.title, { color: colors.darkText }]}>
            Delete Account
          </Text>

          {step === "confirm" ? (
            <>
              <Text style={[styles.body, { color: colors.secondaryText }]}>
                Your account will be deactivated. Orders, addresses, and other
                records stay on file.
              </Text>
              <Text style={[styles.body, { color: colors.secondaryText }]}>
                You can restore this account within 30 days by signing in with
                the same phone number. After 30 days, restore is no longer
                available and you will start with a fresh profile.
              </Text>
              <Text style={[styles.warning, { color: colors.error }]}>
                You cannot delete while you have active orders.
              </Text>
              <CustomButton
                title="Continue"
                onPress={handleConfirmContinue}
                loading={busy}
                disabled={busy}
              />
            </>
          ) : (
            <>
              <Text style={[styles.body, { color: colors.secondaryText }]}>
                Enter the 6-digit code sent to
              </Text>
              <Text style={[styles.phone, { color: colors.primary }]}>
                {phone}
              </Text>

              <View style={styles.otpRow}>
                {otp.map((digit, index) => (
                  <TextInput
                    key={index}
                    ref={(ref) => {
                      if (ref) inputRefs.current[index] = ref;
                    }}
                    style={[
                      styles.otpInput,
                      {
                        borderColor: colors.borderColor,
                        color: colors.darkText,
                      },
                    ]}
                    value={digit}
                    onChangeText={(v) => handleOtpChange(v, index)}
                    onKeyPress={({ nativeEvent }) =>
                      handleKeyPress(nativeEvent.key, index)
                    }
                    keyboardType="number-pad"
                    maxLength={1}
                    selectTextOnFocus
                  />
                ))}
              </View>

              <TouchableOpacity
                onPress={handleResend}
                disabled={resendTimer > 0 || busy}
                style={styles.resend}
              >
                <Text
                  style={{
                    color: resendTimer > 0 ? colors.secondaryText : colors.primary,
                  }}
                >
                  {resendTimer > 0
                    ? `Resend OTP in ${resendTimer}s`
                    : "Resend OTP"}
                </Text>
              </TouchableOpacity>

              <CustomButton
                title="Verify & Delete"
                onPress={handleVerifyAndDelete}
                loading={busy}
                disabled={busy || otp.join("").length !== 6}
              />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {
    paddingHorizontal: widthToDp(5),
    paddingBottom: heightToDp(8),
  },
  back: { marginTop: heightToDp(1), marginBottom: heightToDp(2) },
  title: {
    fontSize: 24,
    fontWeight: "700",
    marginBottom: heightToDp(2),
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    marginBottom: heightToDp(1.5),
  },
  warning: {
    fontSize: 14,
    marginBottom: heightToDp(3),
    fontWeight: "600",
  },
  phone: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: heightToDp(3),
  },
  otpRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: heightToDp(2),
  },
  otpInput: {
    width: widthToDp(12),
    height: widthToDp(12),
    borderWidth: 1,
    borderRadius: 8,
    textAlign: "center",
    fontSize: 20,
    fontWeight: "600",
  },
  resend: {
    alignItems: "center",
    marginBottom: heightToDp(3),
  },
});
