import { imagePath } from "@/assets/images/imagepath";
import LogoutBottomSheet from "@/components/LogoutBottomSheet";
import TestNotificationButton from "@/components/TestNotificationButton";
import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import AccountHeader from "@/components/ui/AccountHeader";
import MenuItem from "@/components/ui/MenuItem";
import { Colors } from "@/constants/Colors";
import { heightToDp, widthToDp } from "@/constants/Responsive";
import { useColorScheme } from "@/hooks/useColorScheme";
import { useUserProfile } from "@/hooks/useUserProfile";
import { logout } from "@/src/actions/authActions";
import { enterGuestMode } from "@/src/slices/authSlice";
import { useAppDispatch } from "@/src/store/hooks";
import { router } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
import {
  Alert,
  ScrollView,
  Share,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function AccountScreen() {
  const colorScheme = useColorScheme();
  const { userProfile, loading, isAuthenticated, isGuest, user, hasRealSession } =
    useUserProfile();
  const colors = Colors[colorScheme ?? "light"];
  const dispatch = useAppDispatch();
  const [isLogoutBottomSheetVisible, setIsLogoutBottomSheetVisible] =
    useState(false);

  const isMerchant = useMemo(
    () =>
      Boolean(
        hasRealSession &&
          !isGuest &&
          user?.id &&
          user.id !== "guest" &&
          userProfile?.user_type === "merchant",
      ),
    [hasRealSession, isGuest, user?.id, userProfile?.user_type],
  );

  const handleBackPress = useCallback(() => {
    if (isMerchant) {
      router.replace("/(tabs)/dashboard");
    } else {
      router.replace("/(tabs)");
    }
  }, [isMerchant]);

  const handleNotificationPress = useCallback(() => {
    router.push("/NotificationScreen");
  }, []);

  const handleTestNotificationsPress = useCallback(() => {
    router.push("/TestNotifications");
  }, []);

  const handleLoginPress = useCallback(() => {
    router.push("/onboarding/login");
  }, []);

  const handleLogoutPress = useCallback(() => {
    setIsLogoutBottomSheetVisible(true);
  }, []);

  const handleCloseLogoutBottomSheet = useCallback(() => {
    setIsLogoutBottomSheetVisible(false);
  }, []);

  const handleConfirmLogout = async () => {
    try {
      await dispatch(logout());
      // Clear all persisted Redux + AsyncStorage so next login is clean
      const { persistor } = await import("@/src/store/store");
      await persistor.purge();
      dispatch(enterGuestMode());
      while (router.canGoBack()) {
        router.back();
      }
      router.replace("/(tabs)");
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const handleSettingsPress = useCallback(() => {
    router.push("/settings");
  }, []);

  const handleDeleteAccount = useCallback(() => {
    Alert.alert(
      "Delete account",
      "Your account will be deactivated for 30 days. You can restore it by signing in again during that window. Merchants will no longer see your personal details.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Continue",
          style: "destructive",
          onPress: () => router.push("/deleteAccount"),
        },
      ],
    );
  }, []);

  const menuItems = useMemo(
    () => [
      // Only show when logged in (not guest)
      ...(!isGuest
        ? [
            {
              icon: imagePath.userIcon,
              title: "Your Profile",
              onPress: () => router.push("/profileDetails"),
            },
          ]
        : [
            {
              icon: imagePath.userIcon,
              title: "Login Now",
              onPress: handleLoginPress,
            },
          ]),
      // Only show "My Order" and Refund Requests for logged-in customers
      ...(!isGuest && userProfile?.user_type === "customer"
        ? [
            {
              icon: imagePath.orderIcon,
              title: "My Order",
              onPress: () => router.push("/myOrders"),
            },
            {
              icon: imagePath.WalletIcon,
              title: "Refund Requests",
              onPress: () => router.push("/myRefunds"),
            },
          ]
        : []),
      // Show refund requests and invoices for logged-in merchants
      ...(!isGuest && userProfile?.user_type === "merchant"
        ? [
            {
              icon: imagePath.WalletIcon,
              title: "Refund Requests",
              onPress: () => router.push("/merchantRefunds"),
            },
            {
              icon: imagePath.creditCardIcon,
              title: "Invoices",
              onPress: () => router.push("/invoices"),
            },
          ]
        : []),
      // Notifications: only when logged in
      ...(!isGuest
        ? [
            {
              icon: imagePath.notificationIcon,
              title: "Notifications",
              onPress: handleNotificationPress,
            },
          ]
        : []),
      // {
      //   icon: imagePath.lockIcon,
      //   title: "Settings",
      //   onPress: handleSettingsPress,
      // },
      {
        icon: imagePath.lockIcon,
        title: "Privacy Policy",
        onPress: () => {
          if (userProfile?.user_type === "merchant") {
            router.push("/privacyPolicyMerchant");
          } else {
            router.push("/privacyPolicyCustomer");
          }
        },
      },
      // {
      //   icon: imagePath.helpIcon,
      //   title: "Help Center",
      //   onPress: () => {
      //     // router.replace("/onboarding/MerchantRegistration");
      //   },
      // },
      {
        icon: imagePath.inviteIcon,
        title: "Invite Friends",
        onPress: async () => {
          try {
            const message = `Download InStyle Hub now! 🛍️\n\nGet the best shopping experience with exclusive deals and premium products.\n\n📱 iOS: https://apps.apple.com/us/app/instyle-hub/id6753690377\n🤖 Android: https://play.google.com/store/apps/details?id=com.qahir.instylehub\n\nJoin millions of satisfied customers! ✨`;
            await Share.share({
              message,
              title: "Download InStyle Hub",
            });
          } catch (error) {
            console.error("Error sharing:", error);
          }
        },
      },
      // Only show delete account for logged-in users (not guest mode)
      ...(!isGuest
        ? [
            {
              icon: imagePath.trashIcon,
              title: "Delete Account",
              onPress: handleDeleteAccount,
              isLogout: true,
            },
            {
              icon: imagePath.logoutIcon,
              title: "Log Out",
              onPress: handleLogoutPress,
              isLogout: true,
            },
          ]
        : []),
    ],
    [
      userProfile?.user_type,
      isGuest,
      handleNotificationPress,
      handleDeleteAccount,
      handleLoginPress,
      handleLogoutPress,
    ],
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <ThemedView style={styles.container}>
        {/* Header */}
        <AccountHeader
          title="Account"
          onBackPress={handleBackPress}
          // hidebackbutton={true}
          onNotificationPress={handleNotificationPress}
        />

        {/* Menu Items */}
        <ScrollView
          style={styles.scrollView}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          contentInset={{ bottom: 100 }}
        >
          <View style={styles.menuContainer}>
            {menuItems.map((item, index) => (
              <MenuItem
                key={index}
                icon={item.icon}
                title={item.title}
                onPress={item.onPress}
                isLogout={item.isLogout}
                containerStyle={styles.menuItem}
              />
            ))}
          </View>

          {/* Development/Testing Section - Test Notification Button */}
          {/* TODO: Replace 'YOUR_ADMIN_USER_UUID_HERE' with actual admin UUID */}
          {/* This can be conditionally rendered based on __DEV__ or user role */}
          {/* eslint-disable-next-line @typescript-eslint/ban-ts-comment */}
          {/* @ts-ignore */}
          {(__DEV__ || false) && (
            <View style={styles.devSection}>
              <ThemedText
                type="subtitle"
                style={[styles.devSectionTitle, { color: colors.text }]}
              >
                Development Tools
              </ThemedText>
              <ThemedText
                style={[
                  styles.devSectionDescription,
                  { color: colors.text + "80" },
                ]}
              >
                Send a test notification to the admin panel. Replace the admin
                UUID below with your actual admin user's Supabase Auth UUID.
              </ThemedText>
              <TestNotificationButton
                adminUserId="003261bc-e75e-47b8-a043-0f5c47e9615f"
                onSuccess={(response) => {
                  console.log("Test notification sent successfully:", response);
                }}
                onError={(error) => {
                  console.error("Test notification error:", error);
                }}
              />
            </View>
          )}
          <View style={{ height: heightToDp(10) }} />
        </ScrollView>

        {/* Logout Bottom Sheet - only show for authenticated users */}
        {!isGuest && (
          <LogoutBottomSheet
            isVisible={isLogoutBottomSheetVisible}
            onClose={handleCloseLogoutBottomSheet}
            onConfirmLogout={handleConfirmLogout}
          />
        )}
      </ThemedView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  container: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {},
  menuContainer: {
    paddingHorizontal: widthToDp(5),
    // paddingTop: heightToDp(2),
  },
  menuItem: {
    marginBottom: heightToDp(2),
  },
  devSection: {
    marginTop: heightToDp(4),
    marginBottom: heightToDp(2),
    paddingHorizontal: widthToDp(5),
    paddingVertical: heightToDp(2),
    borderRadius: 8,
    backgroundColor: Colors.light.background + "80",
  },
  devSectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginBottom: heightToDp(1),
  },
  devSectionDescription: {
    fontSize: 14,
    marginBottom: heightToDp(2),
    lineHeight: 20,
  },
});
