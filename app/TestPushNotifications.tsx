import { Ionicons } from "@expo/vector-icons";
import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Clipboard,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import * as OneSignalModule from "react-native-onesignal";
import { SafeAreaView } from "react-native-safe-area-context";
import { useSelector } from "react-redux";
import { ThemedText } from "../components/ThemedText";
import { ThemedView } from "../components/ThemedView";
import { SupabaseKey, SupabaseUrl } from "../constants/ApiUtills";
import { Colors } from "../constants/Colors";
import { useColorScheme } from "../hooks/useColorScheme";
import { OneSignalSetup } from "../src/services/oneSignalSetup";
import { RootState } from "../src/store/store";
const OS: any =
  (OneSignalModule as any)?.OneSignal ??
  (OneSignalModule as any)?.default?.OneSignal ??
  (OneSignalModule as any)?.default ??
  (OneSignalModule as any);

Notifications.setNotificationHandler({
  handleNotification: async () =>
    ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
      // For SDK 53+, include these fields to satisfy typing
      shouldShowBanner: true,
      shouldShowList: true,
    } as any),
});

export default function TestPushNotifications() {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const { user } = useSelector((state: RootState) => state.auth);

  const [targetUserId, setTargetUserId] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [optedIn, setOptedIn] = useState<boolean | null>(null);
  const [permissionStatus, setPermissionStatus] = useState<string>("unknown");
  const [notificationTitle, setNotificationTitle] = useState(
    "Test OneSignal Notification"
  );
  const [notificationBody, setNotificationBody] = useState(
    "This is a test notification via OneSignal"
  );

  useEffect(() => {
    const getPlayer = async () => {
      try {
        // Ensure initialization has run, then wait for the ID
        const status = await Notifications.getPermissionsAsync();
        setPermissionStatus(status.status);
        console.log(
          "[OneSignal] module type:",
          typeof OS,
          "keys:",
          Object.keys(OS || {})
        );
        const currentOpted = await OS?.User?.pushSubscription?.getOptedIn?.();
        setOptedIn(!!currentOpted);
        const oneSignalId = await OS?.User?.getOnesignalId?.();
        const subId = await OS?.User?.pushSubscription?.getId?.();
        const token = await OS?.User?.pushSubscription?.getToken?.();
        const id =
          oneSignalId || subId || (await OneSignalSetup.waitForPlayerId());
        console.log(
          "[OneSignal] Player ID:",
          id,
          "optedIn:",
          currentOpted,
          "perm:",
          status.status,
          "token:",
          token
        );
        setPlayerId(id ?? null);
      } catch {}
    };
    getPlayer();
  }, []);

  const copyToClipboard = (text: string) => {
    Clipboard.setString(text);
    Alert.alert("Copied!", "Text copied to clipboard");
  };

  const callEdgeFunction = useCallback(
    async (
      uId: string,
      payload: { title: string; body: string; data?: any }
    ) => {
      const url = `${SupabaseUrl}/functions/v1/notifications`;
      const apiKey = SupabaseKey as string;
      const resp = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
          apikey: apiKey,
        },
        body: JSON.stringify({ userId: uId, notification: payload }),
      });
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        throw new Error(err?.error || `HTTP ${resp.status}`);
      }
      return resp.json();
    },
    []
  );

  const sendTestNotification = async () => {
    if (!targetUserId.trim()) {
      Alert.alert("Error", "Please enter a target user ID");
      return;
    }
    setIsLoading(true);
    try {
      await callEdgeFunction(targetUserId.trim(), {
        title: notificationTitle,
        body: notificationBody,
        data: { test: true, timestamp: new Date().toISOString() },
      });
      Alert.alert("Success", "Notification sent via OneSignal (Edge Function)");
    } catch (e: any) {
      Alert.alert("Error", e?.message || "Failed to send notification");
    } finally {
      setIsLoading(false);
    }
  };

  const sendToThisDevice = async () => {
    if (!playerId) {
      Alert.alert(
        "Error",
        "No OneSignal Player ID available on this device yet"
      );
      return;
    }
    setIsLoading(true);
    try {
      const url = `${SupabaseUrl}/functions/v1/notifications`;
      const apiKey = SupabaseKey as string;
      const resp = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
          apikey: apiKey,
        },
        body: JSON.stringify({
          playerIds: [playerId],
          notification: {
            title: notificationTitle,
            body: notificationBody,
            data: { selfTest: true, timestamp: new Date().toISOString() },
          },
        }),
      });
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        throw new Error(err?.error || `HTTP ${resp.status}`);
      }
      Alert.alert("Success", "Notification sent to this device via OneSignal");
    } catch (e: any) {
      Alert.alert("Error", e?.message || "Failed to send notification");
    } finally {
      setIsLoading(false);
    }
  };

  const sendToCurrentUser = async () => {
    console.log("485ef4fd-34d4-425a-9cb0-ea748776ff40");
    if (!user?.id) {
      Alert.alert("Error", "No current user logged in");
      return;
    }
    setTargetUserId(user.id);
    await sendTestNotification();
  };

  const sendLocalNotification = async () => {
    setIsLoading(true);
    try {
      const { status } = await Notifications.requestPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permission Required",
          "Please enable notifications in your device settings"
        );
        return;
      }
      await Notifications.scheduleNotificationAsync({
        content: {
          title: "🔔 Local Notification",
          body: "This is a real local notification! It will appear in 3 seconds.",
          data: {
            type: "local",
            timestamp: new Date().toISOString(),
            test: true,
          },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: 3,
        },
      });
      Alert.alert(
        "Local Notification Scheduled",
        "A local notification will appear in 3 seconds!"
      );
    } catch (error) {
      Alert.alert("Error", "Failed to schedule local notification");
    } finally {
      setIsLoading(false);
    }
  };

  const refreshRegistration = async () => {
    setIsLoading(true);
    try {
      const perm = await Notifications.requestPermissionsAsync();
      setPermissionStatus(perm.status);
      if (!OS) {
        Alert.alert(
          "OneSignal not available",
          "The OneSignal module is not loaded in this runtime."
        );
        throw new Error("OneSignal module undefined");
      }
      await OS?.Notifications?.requestPermission?.(true);
      await OS?.User?.pushSubscription?.optIn?.();
      const currentOpted = await OS?.User?.pushSubscription?.getOptedIn?.();
      setOptedIn(!!currentOpted);
      const token = await OS?.User?.pushSubscription?.getToken?.();
      const oneSignalId = await OS?.User?.getOnesignalId?.();
      const subId = await OS?.User?.pushSubscription?.getId?.();
      const id =
        oneSignalId || subId || (await OneSignalSetup.waitForPlayerId());
      console.log(
        "[OneSignal] Refresh → id:",
        id,
        "optedIn:",
        currentOpted,
        "perm:",
        perm.status,
        "token:",
        token
      );
      setPlayerId(id ?? null);
    } catch (e) {
      console.log("[OneSignal] Refresh error:", e);
    } finally {
      setIsLoading(false);
    }
  };

  const subscribeToOneSignal = async () => {
    setIsLoading(true);
    try {
      console.log("[OneSignal] subscribe: start");
      const perm = await Notifications.requestPermissionsAsync();
      setPermissionStatus(perm.status);
      console.log(
        "[OneSignal] subscribe: Expo permission status:",
        perm.status
      );

      console.log("[OneSignal] subscribe: requesting OneSignal permission...");
      if (!OS) {
        Alert.alert(
          "OneSignal not available",
          "The OneSignal module is not loaded in this runtime."
        );
        throw new Error("OneSignal module undefined");
      }
      await OS?.Notifications?.requestPermission?.(true);

      console.log("[OneSignal] subscribe: opting in pushSubscription...");
      await OS?.User?.pushSubscription?.optIn?.();

      if (user?.id) {
        try {
          console.log("[OneSignal] subscribe: logging in user:", user.id);
          await OS?.login?.(user.id);
        } catch (loginErr: any) {
          console.log(
            "[OneSignal] subscribe: login error:",
            loginErr?.message,
            loginErr
          );
        }
      }

      const currentOpted = await OS?.User?.pushSubscription?.getOptedIn?.();
      const tokenAfter = await OS?.User?.pushSubscription?.getToken?.();
      setOptedIn(!!currentOpted);
      console.log(
        "[OneSignal] subscribe: optedIn:",
        currentOpted,
        "token:",
        tokenAfter
      );

      const oneSignalId = await OS?.User?.getOnesignalId?.();
      const subId = await OS?.User?.pushSubscription?.getId?.();
      const id =
        oneSignalId || subId || (await OneSignalSetup.waitForPlayerId());
      console.log(
        "[OneSignal] subscribe: ids → oneSignalId:",
        oneSignalId,
        "pushId:",
        subId,
        "resolved:",
        id
      );
      setPlayerId(id ?? null);

      Alert.alert("Subscribed", "Push subscription enabled for OneSignal.");
    } catch (e) {
      console.log("[OneSignal] subscribe error:", (e as any)?.message, e);
      Alert.alert(
        "Error",
        `Failed to subscribe to OneSignal${
          (e as any)?.message ? `: ${(e as any).message}` : ""
        }`
      );
    } finally {
      setIsLoading(false);
    }
  };

  const logAllIds = async () => {
    try {
      const a = await OS?.User?.getOnesignalId?.();
      const b = await OS?.User?.pushSubscription?.getId?.();
      const c = await OS?.User?.pushSubscription?.getOptedIn?.();
      console.log(
        "[OneSignal] getOnesignalId:",
        a,
        "pushSubscription.getId:",
        b,
        "optedIn:",
        c
      );
    } catch (e) {
      console.log("[OneSignal] logAllIds error:", e);
    }
  };

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <ThemedText style={[styles.headerTitle, { color: colors.text }]}>
          Test Push Notifications
        </ThemedText>
        <View style={styles.placeholder} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <ThemedView
          style={[styles.section, { backgroundColor: colors.background }]}
        >
          <ThemedText style={[styles.sectionTitle, { color: colors.text }]}>
            OneSignal Info
          </ThemedText>
          <View style={styles.tokenContainer}>
            <ThemedText style={[styles.label, { color: colors.text }]}>
              OneSignal Player ID:
            </ThemedText>
            <View
              style={[
                styles.tokenBox,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.text + "20",
                },
              ]}
            >
              <Text
                style={[styles.tokenText, { color: colors.text }]}
                numberOfLines={3}
              >
                {playerId || "Loading..."}
              </Text>
              {playerId && (
                <TouchableOpacity
                  style={[styles.copyButton, { backgroundColor: colors.tint }]}
                  onPress={() => copyToClipboard(playerId)}
                >
                  <Ionicons name="copy" size={16} color="white" />
                </TouchableOpacity>
              )}
            </View>
          </View>

          <View style={styles.userInfo}>
            <ThemedText style={[styles.label, { color: colors.text }]}>
              Current User ID:
            </ThemedText>
            <View
              style={[
                styles.tokenBox,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.text + "20",
                },
              ]}
            >
              <Text style={[styles.tokenText, { color: colors.text }]}>
                {user?.id || "Not logged in"}
              </Text>
              {user?.id && (
                <TouchableOpacity
                  style={[styles.copyButton, { backgroundColor: colors.tint }]}
                  onPress={() => copyToClipboard(user.id)}
                >
                  <Ionicons name="copy" size={16} color="white" />
                </TouchableOpacity>
              )}
            </View>
          </View>
        </ThemedView>

        <ThemedView
          style={[styles.section, { backgroundColor: colors.background }]}
        >
          <ThemedText style={[styles.sectionTitle, { color: colors.text }]}>
            Target User
          </ThemedText>
          <View style={styles.inputContainer}>
            <ThemedText style={[styles.label, { color: colors.text }]}>
              User ID to send notification to:
            </ThemedText>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.text + "20",
                  color: colors.text,
                },
              ]}
              value={targetUserId}
              onChangeText={setTargetUserId}
              placeholder="Enter user ID"
              placeholderTextColor={colors.text + "60"}
            />
          </View>

          <TouchableOpacity
            style={[styles.quickButton, { backgroundColor: colors.tint }]}
            onPress={() => sendToCurrentUser()}
            // disabled={!user?.id}
          >
            <Ionicons name="person" size={16} color="white" />
            <Text style={styles.quickButtonText}>Send to Current User</Text>
          </TouchableOpacity>
        </ThemedView>

        <ThemedView
          style={[styles.section, { backgroundColor: colors.background }]}
        >
          <ThemedText style={[styles.sectionTitle, { color: colors.text }]}>
            Diagnostics
          </ThemedText>
          <View style={styles.inputContainer}>
            <ThemedText style={[styles.label, { color: colors.text }]}>
              Opted In:
            </ThemedText>
            <Text style={[styles.tokenText, { color: colors.text }]}>
              {String(optedIn)}
            </Text>
          </View>
          <View style={styles.inputContainer}>
            <ThemedText style={[styles.label, { color: colors.text }]}>
              Permissions:
            </ThemedText>
            <Text style={[styles.tokenText, { color: colors.text }]}>
              {permissionStatus}
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.testButton, { backgroundColor: "#2563EB" }]}
            onPress={subscribeToOneSignal}
            disabled={isLoading}
          >
            <Ionicons name="checkmark-circle" size={16} color="white" />
            <Text style={styles.testButtonText}>Subscribe to Push</Text>
          </TouchableOpacity>
        </ThemedView>

        <ThemedView
          style={[styles.section, { backgroundColor: colors.background }]}
        >
          <ThemedText style={[styles.sectionTitle, { color: colors.text }]}>
            Custom Notification
          </ThemedText>
          <View style={styles.inputContainer}>
            <ThemedText style={[styles.label, { color: colors.text }]}>
              Title:
            </ThemedText>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.text + "20",
                  color: colors.text,
                },
              ]}
              value={notificationTitle}
              onChangeText={setNotificationTitle}
              placeholder="Notification title"
              placeholderTextColor={colors.text + "60"}
            />
          </View>
          <View style={styles.inputContainer}>
            <ThemedText style={[styles.label, { color: colors.text }]}>
              Body:
            </ThemedText>
            <TextInput
              style={[
                styles.input,
                styles.textArea,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.text + "20",
                  color: colors.text,
                },
              ]}
              value={notificationBody}
              onChangeText={setNotificationBody}
              placeholder="Notification body"
              placeholderTextColor={colors.text + "60"}
              multiline
              numberOfLines={3}
            />
          </View>
          <TouchableOpacity
            style={[styles.testButton, { backgroundColor: colors.tint }]}
            onPress={sendTestNotification}
            disabled={isLoading}
          >
            <Ionicons name="send" size={16} color="white" />
            <Text style={styles.testButtonText}>Send Custom Notification</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.testButton, { backgroundColor: "#16A34A" }]}
            onPress={sendToThisDevice}
            disabled={isLoading || !playerId}
          >
            <Ionicons name="notifications" size={16} color="white" />
            <Text style={styles.testButtonText}>Send to This Device</Text>
          </TouchableOpacity>
        </ThemedView>

        <ThemedView
          style={[styles.section, { backgroundColor: colors.background }]}
        >
          <ThemedText style={[styles.sectionTitle, { color: colors.text }]}>
            Local Notification
          </ThemedText>
          <ThemedText
            style={[styles.description, { color: colors.text + "80" }]}
          >
            Test a real local notification (3s).
          </ThemedText>
          <TouchableOpacity
            style={[styles.testButton, { backgroundColor: "#6B7280" }]}
            onPress={sendLocalNotification}
            disabled={isLoading}
          >
            <Ionicons name="time" size={16} color="white" />
            <Text style={styles.testButtonText}>Test Local Notification</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.testButton, { backgroundColor: "#0EA5E9" }]}
            onPress={refreshRegistration}
            disabled={isLoading}
          >
            <Ionicons name="refresh" size={16} color="white" />
            <Text style={styles.testButtonText}>
              Refresh OneSignal Registration
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.testButton, { backgroundColor: "#111827" }]}
            onPress={logAllIds}
            disabled={isLoading}
          >
            <Ionicons name="information-circle" size={16} color="white" />
            <Text style={styles.testButtonText}>Log All OneSignal IDs</Text>
          </TouchableOpacity>
        </ThemedView>

        {isLoading && (
          <View style={styles.loadingContainer}>
            <ThemedText style={[styles.loadingText, { color: colors.text }]}>
              Sending...
            </ThemedText>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0,0,0,0.1)",
  },
  backButton: { padding: 8, marginLeft: -8 },
  headerTitle: {
    fontSize: 18,
    fontWeight: "600",
    flex: 1,
    textAlign: "center",
  },
  placeholder: { width: 40 },
  content: { flex: 1, padding: 16 },
  section: {
    marginBottom: 24,
    padding: 16,
    borderRadius: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  sectionTitle: { fontSize: 18, fontWeight: "600", marginBottom: 16 },
  tokenContainer: { marginBottom: 16 },
  userInfo: { marginBottom: 8 },
  label: { fontSize: 14, fontWeight: "500", marginBottom: 8 },
  tokenBox: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  tokenText: {
    flex: 1,
    fontSize: 12,
    fontFamily: Platform.OS === "ios" ? "Courier" : "monospace",
  },
  copyButton: { padding: 8, borderRadius: 6, marginLeft: 8 },
  inputContainer: { marginBottom: 16 },
  input: { borderWidth: 1, borderRadius: 8, padding: 12, fontSize: 16 },
  textArea: { height: 80, textAlignVertical: "top" },
  quickButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 12,
    borderRadius: 8,
    marginTop: 8,
  },
  quickButtonText: {
    color: "white",
    fontSize: 14,
    fontWeight: "600",
    marginLeft: 8,
  },
  testButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
    borderRadius: 8,
    marginTop: 8,
  },
  testButtonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "600",
    marginLeft: 8,
  },
  description: { fontSize: 14, marginBottom: 16 },
  loadingContainer: { alignItems: "center", padding: 20 },
  loadingText: { fontSize: 16, fontStyle: "italic" },
});
