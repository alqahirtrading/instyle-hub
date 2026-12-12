import { ResizeMode, Video } from "expo-av";
import React, { useEffect, useState } from "react";
import {
  Alert,
  Image,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { WebView } from "react-native-webview";
import { imagePath } from "../assets/images/imagepath";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { useColorScheme } from "../hooks/useColorScheme";

interface VideoPlayerProps {
  videoUrl: string;
  title?: string;
  showControls?: boolean;
  autoPlay?: boolean;
  loop?: boolean;
  style?: any;
}

const VideoPlayer: React.FC<VideoPlayerProps> = ({
  videoUrl,
  title = "Product Video",
  showControls = true,
  autoPlay = false,
  loop = false,
  style,
}) => {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [videoRef, setVideoRef] = useState<Video | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [currentVideoUrl, setCurrentVideoUrl] = useState(videoUrl);
  const [isAndroidDecoderIssue, setIsAndroidDecoderIssue] = useState(false);
  const [useWebViewFallback, setUseWebViewFallback] = useState(false);

  // Reset video URL when prop changes
  useEffect(() => {
    setCurrentVideoUrl(videoUrl);
    setRetryCount(0);
    setHasError(false);
    setIsAndroidDecoderIssue(false);
    setErrorMessage("");
    setUseWebViewFallback(false);
    setIsLoading(true);
    
    // Verify video URL is accessible (optional check)
    if (videoUrl && (videoUrl.startsWith("http://") || videoUrl.startsWith("https://"))) {
      fetch(videoUrl, { method: "HEAD" })
        .then((response) => {
          if (!response.ok) {
            console.warn("[VideoPlayer] Video URL returned non-OK status:", response.status);
          } else {
            console.log("[VideoPlayer] Video URL is accessible:", response.status);
          }
        })
        .catch((error) => {
          console.warn("[VideoPlayer] Could not verify video URL accessibility:", error);
        });
    }
  }, [videoUrl]);

  // Timeout for loading state - if video doesn't load within 30 seconds, show error
  useEffect(() => {
    if (!isLoading || hasError) return;

    const loadingTimeout = setTimeout(() => {
      console.warn("Video loading timeout after 30 seconds");
      setIsLoading(false);
      setHasError(true);
      setErrorMessage("Video took too long to load. Please check your connection.");
    }, 30000); // 30 seconds timeout

    return () => clearTimeout(loadingTimeout);
  }, [isLoading, hasError]);

  // Alternative video URLs that work better on Android
  const getAlternativeVideoUrl = (originalUrl: string) => {
    console.log("Getting alternative URL for:", originalUrl);

    // Try different video sources that are known to work on Android
    const alternatives = [
      "https://sample-videos.com/zip/10/mp4/SampleVideo_1280x720_1mb.mp4",
      "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4",
      "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
      "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4",
      "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4",
      "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4",
    ];

    // Find the next alternative that's different from current URL
    const currentIndex = alternatives.findIndex((url) =>
      originalUrl.includes(url.split("/").pop() || "")
    );
    const nextIndex = (currentIndex + 1) % alternatives.length;

    const selectedUrl = alternatives[nextIndex];
    console.log("Selected alternative URL:", selectedUrl);
    return selectedUrl;
  };

  const handlePlayPause = async () => {
    if (!videoRef) return;

    try {
      if (isPlaying) {
        await videoRef.pauseAsync();
        setIsPlaying(false);
      } else {
        await videoRef.playAsync();
        setIsPlaying(true);
      }
    } catch (error) {
      console.error("Error toggling video playback:", error);
      Alert.alert("Error", "Failed to play video");
    }
  };

  const handleVideoLoad = () => {
    setIsLoading(false);
    setHasError(false);
  };

  const handleLoadStart = () => {
    console.log("[VideoPlayer] Load started for:", currentVideoUrl);
    setIsLoading(true);
    setHasError(false);
    setIsAndroidDecoderIssue(false);
    setErrorMessage("");
  };

  const handleReadyForDisplay = (event: any) => {
    console.log("[VideoPlayer] Ready for display:", currentVideoUrl);
    console.log("[VideoPlayer] Ready event:", event);
    setIsLoading(false);
    setHasError(false);
  };

  const handleVideoError = (error: any) => {
    console.error("Video error:", error);
    console.log("Error details:", JSON.stringify(error, null, 2));
    console.log("Current retry count:", retryCount);
    console.log("Current video URL:", currentVideoUrl);

    setIsLoading(false);
    setHasError(true);

    // Check if it's an Android decoder issue - be more aggressive in detection
    const errorString = JSON.stringify(error).toLowerCase();
    const isDecoderError =
      errorString.includes("decoder") ||
      errorString.includes("c2.android.avc") ||
      errorString.includes("avc.decoder") ||
      error?.error?.includes?.("decoder") ||
      error?.error?.includes?.("c2.android.avc.decoder");

    console.log("Is decoder error:", isDecoderError);
    console.log("Platform:", Platform.OS);

    if (isDecoderError && Platform.OS === "android") {
      setIsAndroidDecoderIssue(true);
      setErrorMessage("Video format not supported on this Android device");

      // DISABLED: Automatic fallback for testing real video URLs
      // Uncomment the code below if you want to re-enable automatic fallback
      /*
      // Try alternative video URL immediately
      if (retryCount < 3) {
        const alternativeUrl = getAlternativeVideoUrl(currentVideoUrl);
        console.log("Trying alternative URL:", alternativeUrl);
        setCurrentVideoUrl(alternativeUrl);
        setRetryCount((prev) => prev + 1);
        setHasError(false);
        setIsLoading(true);
        return;
      } else if (retryCount < 4) {
        // Try WebView fallback as last resort
        console.log("All video formats failed, trying WebView fallback");
        setUseWebViewFallback(true);
        setHasError(false);
        setIsLoading(false);
        return;
      } else {
        setErrorMessage("Video format not supported on this Android device");
      }
      */
    } else if (error?.error?.includes?.("network")) {
      setErrorMessage("Network error loading video");
    } else {
      setErrorMessage("Failed to load video");
    }
  };

  const handleRetry = () => {
    // DISABLED: Automatic fallback for testing real video URLs
    // Uncomment the code below if you want to re-enable manual fallback options
    /*
    if (retryCount < 3) {
      setRetryCount((prev) => prev + 1);
      setHasError(false);
      setErrorMessage("");
      setIsLoading(true);
      setUseWebViewFallback(false);

      // Try alternative video URL
      const alternativeUrl = getAlternativeVideoUrl(currentVideoUrl);
      setCurrentVideoUrl(alternativeUrl);
    } else if (retryCount < 4) {
      // Try WebView fallback
      setUseWebViewFallback(true);
      setHasError(false);
      setIsLoading(false);
    }
    */

    // Simple retry with same URL
    setRetryCount((prev) => prev + 1);
    setHasError(false);
    setErrorMessage("");
    setIsLoading(true);
    setUseWebViewFallback(false);
  };

  const handleVideoEnd = () => {
    setIsPlaying(false);
  };

  // WebView fallback for problematic videos
  if (useWebViewFallback) {
    console.log("[VideoPlayer] Using WebView fallback for:", currentVideoUrl);
    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <style>
            body { margin: 0; padding: 0; background: #000; display: flex; justify-content: center; align-items: center; height: 100vh; }
            video { width: 100%; height: 100%; object-fit: contain; }
            .error { color: white; text-align: center; padding: 20px; }
          </style>
        </head>
        <body>
          <video controls autoplay playsinline webkit-playsinline>
            <source src="${currentVideoUrl}" type="video/mp4">
            <source src="${currentVideoUrl}" type="video/webm">
            <div class="error">Your browser does not support the video tag or the video format.</div>
          </video>
          <script>
            const video = document.querySelector('video');
            video.addEventListener('error', function(e) {
              console.error('Video error:', video.error);
              if (video.error) {
                const errorDiv = document.querySelector('.error');
                if (errorDiv) {
                  errorDiv.textContent = 'Error loading video: ' + video.error.message;
                  errorDiv.style.display = 'block';
                }
              }
            });
            video.addEventListener('loadeddata', function() {
              console.log('Video loaded in WebView');
            });
          </script>
        </body>
      </html>
    `;

    return (
      <View style={[styles.container, style]}>
        <Text style={[styles.title, { color: colors.darkText }]}>{title}</Text>
        <View
          style={[styles.videoContainer, { backgroundColor: colors.lightGray }]}
        >
          <WebView
            source={{ html: htmlContent }}
            style={styles.video}
            allowsInlineMediaPlayback={true}
            mediaPlaybackRequiresUserAction={false}
            javaScriptEnabled={true}
            domStorageEnabled={true}
            startInLoadingState={true}
            onError={(error) => {
              console.error("WebView error:", error);
              setUseWebViewFallback(false);
              setHasError(true);
              setErrorMessage("Video cannot be played on this device");
            }}
          />
        </View>
      </View>
    );
  }

  if (hasError) {
    return (
      <View style={[styles.errorContainer, style]}>
        <Text style={[styles.title, { color: colors.darkText }]}>{title}</Text>
        <View
          style={[styles.errorContent, { backgroundColor: colors.lightGray }]}
        >
          <Image
            source={imagePath.notificationIcon}
            style={[styles.errorIcon, { tintColor: colors.lightGray }]}
          />
          <Text style={[styles.errorText, { color: colors.secondaryText }]}>
            {errorMessage || "Video unavailable"}
          </Text>
          <Text style={[styles.errorSubtext, { color: colors.lightGray }]}>
            {retryCount < 3
              ? "Tap to retry with same URL"
              : "Video cannot be played"}
          </Text>
          {retryCount < 3 && (
            <TouchableOpacity
              style={[styles.retryButton, { backgroundColor: colors.primary }]}
              onPress={handleRetry}
              activeOpacity={0.8}
            >
              <Text
                style={[styles.retryButtonText, { color: colors.buttonText }]}
              >
                Retry
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, style]}>
      <Text style={[styles.title, { color: colors.darkText }]}>{title}</Text>

      <View
        style={[styles.videoContainer, { backgroundColor: colors.lightGray }]}
      >
        <Video
          ref={setVideoRef}
          source={{ uri: currentVideoUrl }}
          style={styles.video}
          resizeMode={ResizeMode.CONTAIN}
          shouldPlay={autoPlay}
          isLooping={loop}
          useNativeControls={showControls}
          onLoadStart={handleLoadStart}
          onReadyForDisplay={handleReadyForDisplay}
          onError={handleVideoError}
          onPlaybackStatusUpdate={(status) => {
            if (status.isLoaded) {
              // Video is loaded and ready
              if (isLoading) {
                console.log("[VideoPlayer] Video loaded via status update:", currentVideoUrl);
                setIsLoading(false);
              }
              setIsPlaying(status.isPlaying);
              if (status.didJustFinish) {
                handleVideoEnd();
              }
            }
            if (!status.isLoaded && "error" in status) {
              console.error("[VideoPlayer] Video playback error from status:", status.error);
              console.error("[VideoPlayer] Error details:", JSON.stringify(status.error, null, 2));
              setIsLoading(false);
              
              // Handle decoder errors from playback status as well
              const errorString = JSON.stringify(status.error).toLowerCase();
              const errorMessage = 
                (typeof status.error === 'object' && status.error !== null && 'message' in status.error)
                  ? (status.error as any).message
                  : typeof status.error === 'string'
                  ? status.error
                  : JSON.stringify(status.error);
              
              const isDecoderError =
                errorString.includes("decoder") ||
                errorString.includes("c2.android.avc") ||
                errorString.includes("avc.decoder") ||
                errorString.includes("codec") ||
                errorString.includes("format not supported");

              console.log("[VideoPlayer] Is decoder error:", isDecoderError);
              console.log("[VideoPlayer] Platform:", Platform.OS);

              if (isDecoderError && Platform.OS === "android") {
                setIsAndroidDecoderIssue(true);
                setErrorMessage("Video format not supported on this Android device");
                setHasError(true);
                
                // Try WebView fallback automatically for decoder errors
                if (retryCount === 0) {
                  console.log("[VideoPlayer] Trying WebView fallback for decoder error");
                  setUseWebViewFallback(true);
                  setHasError(false);
                  setIsLoading(false);
                  return;
                }
              } else if (errorString.includes("network") || errorString.includes("connection")) {
                setErrorMessage("Network error loading video. Please check your connection.");
                setHasError(true);
              } else {
                setErrorMessage(`Failed to load video: ${errorMessage}`);
                setHasError(true);
              }
            }
          }}
          // Additional props for better Android compatibility
          progressUpdateIntervalMillis={1000}
          positionMillis={0}
          // Android-specific optimizations
          {...(Platform.OS === "android" && {
            // Try to force software decoding on Android
            allowsExternalPlayback: false,
            // Disable hardware acceleration for problematic videos
            useTextureView: false,
          })}
        />

        {isLoading && (
          <View style={styles.loadingOverlay}>
            <Image
              source={imagePath.refreshIcon}
              style={[styles.loadingIcon, { tintColor: colors.primary }]}
            />
            <Text style={[styles.loadingText, { color: colors.primary }]}>
              Loading video...
            </Text>
          </View>
        )}

        {!showControls && !isLoading && (
          <TouchableOpacity
            style={styles.playButton}
            onPress={handlePlayPause}
            activeOpacity={0.8}
          >
            <View
              style={[
                styles.playButtonContainer,
                { backgroundColor: colors.primary + "80" },
              ]}
            >
              <Text style={[styles.playIconText, { color: colors.buttonText }]}>
                {isPlaying ? "⏸" : "▶"}
              </Text>
            </View>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: heightToDp(2), // 16px
  },
  title: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "700",
    fontFamily: "Poppins",
    marginBottom: heightToDp(1), // 8px
  },
  videoContainer: {
    width: "100%",
    height: widthToDp(60), // 225px
    borderRadius: 12,
    overflow: "hidden",
    position: "relative",
  },
  video: {
    width: "100%",
    height: "100%",
  },
  loadingOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.1)",
  },
  loadingIcon: {
    width: widthToDp(8), // 30px
    height: widthToDp(8), // 30px
    marginBottom: heightToDp(1), // 8px
  },
  loadingText: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  playButton: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "center",
    alignItems: "center",
  },
  playButtonContainer: {
    width: widthToDp(12), // 45px
    height: widthToDp(12), // 45px
    borderRadius: widthToDp(6), // 22.5px
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  playIcon: {
    width: widthToDp(4), // 15px
    height: widthToDp(4), // 15px
    marginLeft: widthToDp(0.5), // 2px (slight offset for play icon)
  },
  playIconText: {
    fontSize: widthToDp(4), // 15px
    fontWeight: "bold",
  },
  errorContainer: {
    marginBottom: heightToDp(2), // 16px
  },
  errorContent: {
    width: "100%",
    height: widthToDp(60), // 225px
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    padding: widthToDp(4), // 15px
  },
  errorIcon: {
    width: widthToDp(8), // 30px
    height: widthToDp(8), // 30px
    marginBottom: heightToDp(1), // 8px
  },
  errorText: {
    fontSize: widthToDp(3.73), // 14px
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.5), // 4px
  },
  errorSubtext: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "400",
    fontFamily: "Poppins",
    marginBottom: heightToDp(1), // 8px
  },
  retryButton: {
    paddingHorizontal: widthToDp(4), // 15px
    paddingVertical: heightToDp(0.75), // 6px
    borderRadius: 8,
    marginTop: heightToDp(0.5), // 4px
  },
  retryButtonText: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "600",
    fontFamily: "Poppins",
  },
});

export default VideoPlayer;
