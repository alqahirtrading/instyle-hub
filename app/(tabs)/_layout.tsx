import { Tabs } from "expo-router";
import React from "react";
import { ActivityIndicator, Platform, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CustomTabBar } from "@/components/CustomTabBar";
import TabBarBackground from "@/components/ui/TabBarBackground";
import { Colors } from "@/constants/Colors";
import { useColorScheme } from "@/hooks/useColorScheme";
import { useUserProfile } from "@/hooks/useUserProfile";
import { useAppSelector } from "@/src/store/hooks";

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const { userProfile, isAuthenticated, isGuest, user, hasRealSession } =
    useUserProfile();
  const insets = useSafeAreaInsets();

  // Get initial auth loading state (not profile loading)
  // This allows tabs to render even when profile is being refreshed
  const authLoading = useAppSelector((state) => state.auth.loading);

  // Only block on initial authentication check, not profile loading
  // This allows tabs to render and individual screens can handle their own loading states
  if (authLoading && !isAuthenticated) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: Colors[colorScheme ?? "light"].background,
        }}
      >
        <ActivityIndicator
          size="large"
          color={Colors[colorScheme ?? "light"].primary}
        />
      </View>
    );
  }

  // Guests and customers must never see merchant tabs as active routes.
  const isMerchant = Boolean(
    hasRealSession &&
      !isGuest &&
      user?.id &&
      user.id !== "guest" &&
      userProfile?.user_type === "merchant",
  );

  // Note: Routing is handled in the splash screen (app/index.tsx)
  // This layout only controls tab visibility

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: Colors[colorScheme ?? "light"].tint,
        headerShown: false,
        tabBarButton: (props) => <CustomTabBar {...props} />,
        tabBarBackground: TabBarBackground,
        tabBarStyle: Platform.select({
          ios: {
            // Use a transparent background on iOS to show the blur effect
            // position: "absolute",
            // bottom: 0,
            // left: 0,
            // right: 0,
            // height: 88 + insets.bottom, // Standard tab bar height + bottom safe area
            // paddingBottom: insets.bottom,
            justifyContent: "center", // Center the tabs
            alignItems: "center", // Center the tabs
          },
          android: {
            // On Android, ensure proper positioning and safe area handling
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            height: 60 + insets.bottom, // Standard Android tab bar height + bottom safe area
            paddingBottom: insets.bottom,
            elevation: 8,
            backgroundColor: Colors[colorScheme ?? "light"].background,
            justifyContent: "center", // Center the tabs
            alignItems: "center", // Center the tabs
          },
          default: {},
        }),
      }}
    >
      {/* Customer home first so remounts default away from merchant dashboard */}
      <Tabs.Screen
        name="index"
        options={{
          headerShown: false,
          href: isMerchant ? null : undefined, // Hide from tab bar for merchants
          title: "Home",
        }}
      />
      <Tabs.Screen
        name="categories"
        options={{
          headerShown: false,
          href: isMerchant ? null : undefined, // Hide from tab bar for merchants
          title: "Categories",
        }}
      />
      <Tabs.Screen
        name="saved"
        options={{
          headerShown: false,
          href: isMerchant ? null : undefined, // Hide from tab bar for merchants
          title: "Saved",
        }}
      />
      <Tabs.Screen
        name="cart"
        options={{
          headerShown: false,
          href: isMerchant ? null : undefined, // Hide from tab bar for merchants
          title: "Cart",
        }}
      />
      <Tabs.Screen
        name="dashboard"
        options={{
          headerShown: false,
          href: !isMerchant ? null : undefined, // Hide from tab bar for customers
          title: "Dashboard",
        }}
      />
      <Tabs.Screen
        name="myProducts"
        options={{
          headerShown: false,
          href: !isMerchant ? null : undefined, // Hide from tab bar for customers
          title: "Products",
        }}
      />
      <Tabs.Screen
        name="myMerchantOrder"
        options={{
          headerShown: false,
          href: !isMerchant ? null : undefined, // Hide from tab bar for customers
          title: "Orders",
        }}
      />
      <Tabs.Screen
        name="notifications"
        options={{
          headerShown: false,
          href: isMerchant ? undefined : null, // Hide from tab bar for customers

          title: "Notifications",
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          headerShown: false,
          title: "Account",
        }}
      />
    </Tabs>
  );
}
