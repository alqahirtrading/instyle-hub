import { Image } from "expo-image";
import { imagePath } from "@/assets/images/imagepath";
import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import AccountHeader from "@/components/ui/AccountHeader";
import { Colors } from "@/constants/Colors";
import { heightToDp, widthToDp } from "@/constants/Responsive";
import { useColorScheme } from "@/hooks/useColorScheme";
import { notificationConsentService } from "@/src/services/notificationConsentService";
import { OneSignalSetup } from "@/src/services/oneSignalSetup";
import { pushNotificationService } from "@/src/services/pushNotificationService";
import { useAppSelector } from "@/src/store/hooks";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function SettingsScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const isGuest = useAppSelector((state) => state.auth.isGuest);
  const { user } = useAppSelector((state) => state.auth);
  const [pushNotificationsEnabled, setPushNotificationsEnabled] = useState(false);
  const [isLoadingNotifications, setIsLoadingNotifications] = useState(false);

  // Check notification permission status on mount
  useEffect(() => {
    const checkNotificationStatus = async () => {
      if (!user?.id || isGuest) return;

      try {
        const hasConsented = await notificationConsentService.hasUserConsented();
        const { status } = await pushNotificationService.getPermissionsStatus();
        setPushNotificationsEnabled(hasConsented && status === "granted");
      } catch (error) {
        console.error("Error checking notification status:", error);
      }
    };

    checkNotificationStatus();
  }, [user?.id, isGuest]);

  const handleBackPress = () => {
    router.back();
  };

  const handlePushNotificationToggle = async (value: boolean) => {
    if (!user?.id || isGuest) {
      Alert.alert("Error", "Please log in to manage push notifications");
      return;
    }

    setIsLoadingNotifications(true);
    try {
      if (value) {
        // User wants to enable notifications
        await notificationConsentService.setUserConsent(true);
        
        // Request permissions
        const { status } = await pushNotificationService.requestPermissions();
        
        if (status === "granted") {
          // Permissions granted, register for notifications
          await OneSignalSetup.requestPermissionsWithConsent(user.id);
          await pushNotificationService.registerWithConsent(user.id);
          setPushNotificationsEnabled(true);
          Alert.alert("Success", "Push notifications enabled");
        } else {
          // Permissions denied
          await notificationConsentService.setUserConsent(false);
          setPushNotificationsEnabled(false);
          Alert.alert(
            "Permission Denied",
            "Push notifications require permission. Please enable them in your device settings."
          );
        }
      } else {
        // User wants to disable notifications
        await notificationConsentService.setUserConsent(false);
        await OneSignalSetup.optOut(user.id);
        setPushNotificationsEnabled(false);
        Alert.alert("Success", "Push notifications disabled");
      }
    } catch (error) {
      console.error("Error toggling push notifications:", error);
      Alert.alert("Error", "Failed to update notification settings");
    } finally {
      setIsLoadingNotifications(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ThemedView style={styles.container}>
        {/* Header */}
        <AccountHeader
          title="Settings"
          onBackPress={handleBackPress}
          onNotificationPress={() => router.push("/NotificationScreen")}
        />

        {/* Settings Content */}
        <ScrollView
          style={styles.scrollView}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          <View style={styles.settingsContainer}>
            {/* Push Notifications Section */}
            {!isGuest && user?.id && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <ThemedText style={[styles.sectionTitle, { color: colors.darkText }]}>
                    Notifications
                  </ThemedText>
                </View>
                
                <View style={styles.settingItem}>
                  <View style={styles.settingLeftContent}>
                    <Image
                      source={imagePath.notificationIcon}
                      style={styles.settingIcon}
                      contentFit="contain"
                    />
                    <View style={styles.settingTextContainer}>
                      <ThemedText style={[styles.settingTitle, { color: colors.darkText }]}>
                        Push Notifications
                      </ThemedText>
                      <ThemedText style={[styles.settingDescription, { color: colors.lightText }]}>
                        Receive notifications about orders, promotions, and updates
                      </ThemedText>
                    </View>
                  </View>
                  <Switch
                    value={pushNotificationsEnabled}
                    onValueChange={handlePushNotificationToggle}
                    disabled={isLoadingNotifications}
                    trackColor={{ false: colors.lightGray, true: colors.tint }}
                    thumbColor={pushNotificationsEnabled ? "#fff" : "#f4f3f4"}
                  />
                </View>
                <View style={[styles.divider, { backgroundColor: colors.lightGray }]} />
              </View>
            )}

            {/* Additional settings can be added here */}
          </View>
        </ScrollView>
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
  scrollContent: {
    paddingBottom: heightToDp(10),
  },
  settingsContainer: {
    paddingHorizontal: widthToDp(5),
    paddingTop: heightToDp(2),
  },
  section: {
    marginBottom: heightToDp(3),
  },
  sectionHeader: {
    marginBottom: heightToDp(2),
    paddingHorizontal: widthToDp(5),
  },
  sectionTitle: {
    fontSize: widthToDp(4.5),
    fontWeight: "600",
    letterSpacing: 0.3,
  },
  settingItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: heightToDp(2.5),
    paddingHorizontal: widthToDp(5),
    backgroundColor: Colors.light.background,
  },
  settingLeftContent: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    marginRight: widthToDp(3),
  },
  settingIcon: {
    width: widthToDp(6),
    height: widthToDp(6),
    marginRight: widthToDp(3),
  },
  settingTextContainer: {
    flex: 1,
  },
  settingTitle: {
    fontSize: widthToDp(4),
    fontWeight: "500",
    letterSpacing: 0.2,
    marginBottom: heightToDp(0.5),
  },
  settingDescription: {
    fontSize: widthToDp(3.2),
    fontWeight: "400",
    letterSpacing: 0.1,
    lineHeight: widthToDp(4.5),
  },
  divider: {
    height: 1,
    width: "100%",
    opacity: 0.2,
    marginLeft: widthToDp(14), // Align with text content
  },
});

