#!/bin/bash

# Script to run the app on multiple Android emulators
# Usage: ./scripts/run-multiple-emulators.sh

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Project directory
PROJECT_DIR="/Users/rayanabid/Documents/MDP/instyle-hub"
APK_PATH="$PROJECT_DIR/android/app/build/outputs/apk/debug/app-debug.apk"

# Available emulators
EMULATORS=(
    "Pixel_5_API_30"
    "Medium_Phone_API_33"
    "Medium_Phone_API_34_android_14"
    "Pixel_4_API_29_Google_play_"
    "Pixel_7_Pro_API_29_large"
    "Small_Phone_API_29"
)

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Function to check if APK exists
check_apk() {
    if [ ! -f "$APK_PATH" ]; then
        print_error "APK not found at $APK_PATH"
        print_status "Building APK first..."
        cd "$PROJECT_DIR"
        ./gradlew assembleDebug -PtargetArchitectures=arm64-v8a
        if [ ! -f "$APK_PATH" ]; then
            print_error "Failed to build APK"
            exit 1
        fi
        print_success "APK built successfully"
    else
        print_success "APK found at $APK_PATH"
    fi
}

# Function to start emulator
start_emulator() {
    local emulator_name=$1
    print_status "Starting emulator: $emulator_name"
    
    # Start emulator in background
    $ANDROID_HOME/emulator/emulator -avd "$emulator_name" -no-snapshot-load -read-only &
    local emulator_pid=$!
    
    # Wait for emulator to boot
    print_status "Waiting for emulator to boot..."
    $ANDROID_HOME/platform-tools/adb wait-for-device
    
    # Wait a bit more for full boot
    sleep 10
    
    print_success "Emulator $emulator_name is ready"
    return $emulator_pid
}

# Function to install APK on emulator
install_apk() {
    local emulator_name=$1
    print_status "Installing APK on $emulator_name..."
    
    if $ANDROID_HOME/platform-tools/adb install -r "$APK_PATH"; then
        print_success "APK installed on $emulator_name"
    else
        print_error "Failed to install APK on $emulator_name"
        return 1
    fi
}

# Function to launch app
launch_app() {
    local emulator_name=$1
    print_status "Launching app on $emulator_name..."
    
    if $ANDROID_HOME/platform-tools/adb shell am start -n com.instylehub/.MainActivity; then
        print_success "App launched on $emulator_name"
    else
        print_warning "Failed to launch app on $emulator_name (might already be running)"
    fi
}

# Function to run on single emulator
run_on_emulator() {
    local emulator_name=$1
    print_status "Setting up $emulator_name..."
    
    # Start emulator
    start_emulator "$emulator_name"
    
    # Install APK
    install_apk "$emulator_name"
    
    # Launch app
    launch_app "$emulator_name"
    
    print_success "Setup complete for $emulator_name"
}

# Function to run on multiple emulators
run_multiple_emulators() {
    local selected_emulators=("$@")
    
    print_status "Starting ${#selected_emulators[@]} emulators..."
    
    # Start all emulators in parallel
    local pids=()
    for emulator in "${selected_emulators[@]}"; do
        run_on_emulator "$emulator" &
        pids+=($!)
    done
    
    # Wait for all processes to complete
    for pid in "${pids[@]}"; do
        wait $pid
    done
    
    print_success "All emulators are running with the app installed!"
}

# Function to show available emulators
show_emulators() {
    print_status "Available emulators:"
    for i in "${!EMULATORS[@]}"; do
        echo "  $((i+1)). ${EMULATORS[$i]}"
    done
}

# Function to select emulators
select_emulators() {
    show_emulators
    echo
    read -p "Enter emulator numbers (comma-separated, e.g., 1,2,3) or 'all' for all emulators: " selection
    
    if [ "$selection" = "all" ]; then
        echo "${EMULATORS[@]}"
    else
        local selected=()
        IFS=',' read -ra numbers <<< "$selection"
        for num in "${numbers[@]}"; do
            if [[ "$num" =~ ^[0-9]+$ ]] && [ "$num" -ge 1 ] && [ "$num" -le "${#EMULATORS[@]}" ]; then
                selected+=("${EMULATORS[$((num-1))]}")
            else
                print_error "Invalid selection: $num"
                exit 1
            fi
        done
        echo "${selected[@]}"
    fi
}

# Main function
main() {
    print_status "InStyle Hub - Multi-Emulator Setup"
    echo "========================================"
    
    # Check if Android SDK is available
    if [ -z "$ANDROID_HOME" ]; then
        print_error "ANDROID_HOME is not set. Please set it in your shell profile."
        exit 1
    fi
    
    # Check APK
    check_apk
    
    # Select emulators
    local selected_emulators=($(select_emulators))
    
    if [ ${#selected_emulators[@]} -eq 0 ]; then
        print_error "No emulators selected"
        exit 1
    fi
    
    print_status "Selected emulators: ${selected_emulators[*]}"
    
    # Run on selected emulators
    run_multiple_emulators "${selected_emulators[@]}"
    
    print_success "Multi-emulator setup complete!"
    print_status "You can now test your app on multiple devices simultaneously."
    print_status "To stop emulators, use: adb emu kill"
}

# Run main function
main "$@"