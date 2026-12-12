#!/bin/bash

# Quick script to run on 2 emulators
# Usage: ./scripts/run-two-emulators.sh

set -e

PROJECT_DIR="/Users/rayanabid/Documents/MDP/instyle-hub"
APK_PATH="$PROJECT_DIR/android/app/build/outputs/apk/debug/app-debug.apk"

echo "🚀 Starting 2 emulators with InStyle Hub app..."

# Check if APK exists
if [ ! -f "$APK_PATH" ]; then
    echo "❌ APK not found. Building first..."
    cd "$PROJECT_DIR"
    ./gradlew assembleDebug -PtargetArchitectures=arm64-v8a
fi

# Start first emulator (Pixel 5)
echo "📱 Starting Pixel 5 emulator..."
$ANDROID_HOME/emulator/emulator -avd Pixel_5_API_30 -no-snapshot-load -read-only &
EMULATOR1_PID=$!

# Start second emulator (Medium Phone)
echo "📱 Starting Medium Phone emulator..."
$ANDROID_HOME/emulator/emulator -avd Medium_Phone_API_33 -no-snapshot-load -read-only &
EMULATOR2_PID=$!

# Wait for emulators to boot
echo "⏳ Waiting for emulators to boot..."
sleep 30

# Install APK on both emulators
echo "📦 Installing APK on both emulators..."

# Install on first emulator
$ANDROID_HOME/platform-tools/adb -s emulator-5554 install -r "$APK_PATH" &
INSTALL1_PID=$!

# Install on second emulator  
$ANDROID_HOME/platform-tools/adb -s emulator-5556 install -r "$APK_PATH" &
INSTALL2_PID=$!

# Wait for installations
wait $INSTALL1_PID
wait $INSTALL2_PID

echo "✅ APK installed on both emulators"

# Launch app on both emulators
echo "🎯 Launching app on both emulators..."

$ANDROID_HOME/platform-tools/adb -s emulator-5554 shell am start -n com.instylehub/.MainActivity &
$ANDROID_HOME/platform-tools/adb -s emulator-5556 shell am start -n com.instylehub/.MainActivity &

echo "🎉 Setup complete! You now have the app running on 2 emulators:"
echo "   - Pixel 5 (emulator-5554)"
echo "   - Medium Phone (emulator-5556)"
echo ""
echo "To stop emulators: adb emu kill"
echo "To test push notifications, use the TestNotifications screen in the app"
