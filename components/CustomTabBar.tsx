import { BottomTabBarButtonProps } from "@react-navigation/bottom-tabs";
import { PlatformPressable } from "@react-navigation/elements";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { imagePath } from "../assets/images/imagepath";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { useCart } from "../hooks/useCart";
import { useColorScheme } from "../hooks/useColorScheme";
import { useUserProfile } from "../hooks/useUserProfile";
import { CartBadge } from "./CartBadge";

export function CustomTabBar(props: BottomTabBarButtonProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const { userProfile, isGuest, user, hasRealSession } = useUserProfile();
  const { itemCount } = useCart();

  // Check if tab is selected using aria-selected property
  const isSelected = (props as any)["aria-selected"] === true;
  const isMerchant = Boolean(
    hasRealSession &&
      !isGuest &&
      user?.id &&
      user.id !== "guest" &&
      userProfile?.user_type === "merchant",
  );

  // Memoize route name extraction
  const currentRouteName = useMemo(() => {
    const routeName = (props as any)["route"]?.name;
    const ariaLabel = (props as any)["aria-label"];
    const testID = (props as any)["testID"];
    const routeKey = (props as any)["route"]?.key;
    const href = (props as any)["href"];

    if (routeName) {
      return routeName;
    }

    if (href) {
      // href can be like "/(tabs)/myMerchantOrder?initialStatus=pending"
      // Normalize: strip query/hash and optional /(tabs)/ or (tabs)/ prefix
      const cleaned = href
        .split("?")[0]
        .split("#")[0]
        .replace(/^\/?\(tabs\)\//, "")
        .replace(/^\//, "");
      return cleaned || "index";
    }

    if (ariaLabel) {
      const parts = ariaLabel.split(",");
      return parts[0].trim();
    }

    if (testID) {
      return testID;
    }

    if (routeKey) {
      const keyParts = routeKey.split("-");
      return keyParts[keyParts.length - 1];
    }

    return "index";
  }, [props]);

  // Memoize tab config
  const tabConfig = useMemo(() => {
    if (isMerchant) {
      // Merchant tab configuration
      if (currentRouteName === "dashboard") {
        return {
          icon: isSelected ? imagePath.homeIconSelected : imagePath.homeIcon,
          tintColor: isSelected ? colors.primary : colors.secondaryText,
          label: "Dashboard",
        };
      } else if (currentRouteName === "myProducts") {
        return {
          icon: isSelected ? imagePath.fashionIcon : imagePath.fashionIcon,
          tintColor: isSelected ? colors.primary : colors.secondaryText,
          label: "Products",
        };
      } else if (currentRouteName === "myMerchantOrder") {
        return {
          icon: isSelected ? imagePath.cartIcon : imagePath.cartIcon,
          tintColor: isSelected ? colors.primary : colors.secondaryText,
          label: "Orders",
        };
      } else if (currentRouteName === "notifications") {
        return {
          icon: isSelected
            ? imagePath.notificationIcon
            : imagePath.notificationIcon,
          tintColor: isSelected ? colors.primary : colors.secondaryText,
          label: "Notification",
        };
      } else if (currentRouteName === "account") {
        return {
          icon: isSelected
            ? imagePath.accountIconSelected
            : imagePath.accountIcon,
          tintColor: isSelected ? colors.primary : colors.secondaryText,
          label: "Account",
        };
      }
    } else {
      // Customer tab configuration
      if (currentRouteName === "index") {
        return {
          icon: isSelected ? imagePath.homeIconSelected : imagePath.homeIcon,
          tintColor: isSelected ? colors.primary : colors.secondaryText,
          label: "Home",
        };
      } else if (currentRouteName === "categories") {
        return {
          icon: isSelected
            ? imagePath.categoriesIconSelected
            : imagePath.categoriesIcon,
          tintColor: isSelected ? colors.primary : colors.secondaryText,
          label: "Categories",
        };
      } else if (currentRouteName === "saved") {
        return {
          icon: isSelected ? imagePath.savedIconSelected : imagePath.savedIcon,
          tintColor: isSelected ? colors.primary : colors.secondaryText,
          label: "Saved",
        };
      } else if (currentRouteName === "cart") {
        return {
          icon: isSelected ? imagePath.cartIconSelected : imagePath.cartIcon,
          tintColor: isSelected ? colors.primary : colors.secondaryText,
          label: "Cart",
          badge: itemCount,
        };
      } else if (currentRouteName === "account") {
        return {
          icon: isSelected
            ? imagePath.accountIconSelected
            : imagePath.accountIcon,
          tintColor: isSelected ? colors.primary : colors.secondaryText,
          label: "Account",
        };
      }
    }

    return null;
  }, [currentRouteName, isMerchant, isSelected, colors, itemCount]);

  if (!tabConfig) {
    return null; // Skip this tab if no config is found
  }

  return (
    <PlatformPressable
      {...props}
      onPressIn={(ev) => {
        if (process.env.EXPO_OS === "ios") {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
        props.onPressIn?.(ev);
      }}
      style={styles.tabButton}
    >
      <View style={styles.tabContent}>
        <View style={styles.iconContainer}>
          <Image
            source={tabConfig.icon}
            style={[
              styles.tabIcon,
              {
                tintColor: tabConfig.tintColor,
              },
            ]}
            contentFit="contain"
          />
          {tabConfig?.badge ? (
            <CartBadge count={Number(tabConfig?.badge)} />
          ) : (
            <></>
          )}
        </View>
        <Text
          style={[
            styles.tabLabel,
            {
              color: tabConfig.tintColor,
            },
          ]}
        >
          {tabConfig.label}
        </Text>
      </View>
    </PlatformPressable>
  );
}

const styles = StyleSheet.create({
  tabWrapper: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  tabButton: {
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: heightToDp(1),
    paddingHorizontal: widthToDp(1),
    flex: 1, // Evenly distribute space across available tabs
  },
  tabContent: {
    alignItems: "center",
    justifyContent: "center",
  },
  tabIcon: {
    width: widthToDp(6),
    height: widthToDp(6),
    marginBottom: heightToDp(0.5),
  },
  iconContainer: {
    position: "relative",
    alignItems: "center",
  },
  tabLabel: {
    fontSize: widthToDp(2.8),
    fontWeight: "500",
    fontFamily: "Poppins",
    textAlign: "center",
    width: "100%",
  },
});
