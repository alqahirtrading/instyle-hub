import { Stack } from "expo-router";

/** Home tab stack so urgent delivery keeps the bottom tabs. */
export default function HomeStack() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="urgent" options={{ animation: "none" }} />
    </Stack>
  );
}
