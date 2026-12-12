import { Colors } from "@/constants/Colors";
import { heightToDp, widthToDp } from "@/constants/Responsive";
import { clearActiveLaunchAd } from "@/src/slices/launchAdSlice";
import { useAppDispatch, useAppSelector } from "@/src/store/hooks";
import { LaunchAd } from "@/src/types/launchAds";
import { Image } from "expo-image";
import { router } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const SKIP_SECONDS = 3;

function destinationForAd(ad: LaunchAd) {
  switch (ad.link_type) {
    case "product":
      if (!ad.product_id) return null;
      return {
        pathname: "/productDetail" as const,
        params: { productId: ad.product_id },
      };
    case "category":
      if (!ad.category_id) return null;
      return {
        pathname: "/subcategories" as const,
        params: {
          categoryId: ad.category_id,
          categoryName: ad.category_name || "",
        },
      };
    case "subcategory":
      if (!ad.subcategory_id) return null;
      return {
        pathname: "/SearchResults" as const,
        params: {
          subcategoryId: ad.subcategory_id,
          subcategoryName: ad.subcategory_name || "",
        },
      };
    case "homepage_section":
      if (!ad.homepage_section_id) return null;
      return {
        pathname: "/SearchResults" as const,
        params: {
          homepageSectionId: ad.homepage_section_id,
          searchQuery: ad.homepage_section_name || "",
        },
      };
    default:
      return null;
  }
}

const AdImage = React.memo(function AdImage({
  uri,
  onPress,
}: {
  uri: string;
  onPress: () => void;
}) {
  return (
    <Pressable style={styles.imagePressable} onPress={onPress}>
      <Image
        source={{ uri }}
        style={styles.image}
        contentFit="contain"
        cachePolicy="memory-disk"
        transition={0}
        recyclingKey={uri}
        pointerEvents="none"
      />
    </Pressable>
  );
});

function SkipControl({
  adId,
  top,
  right,
  onSkip,
  onCanSkipChange,
}: {
  adId: string;
  top: number;
  right: number;
  onSkip: () => void;
  onCanSkipChange: (canSkip: boolean) => void;
}) {
  const [secondsLeft, setSecondsLeft] = useState(SKIP_SECONDS);
  const canSkip = secondsLeft <= 0;

  useEffect(() => {
    setSecondsLeft(SKIP_SECONDS);
    onCanSkipChange(false);
  }, [adId, onCanSkipChange]);

  useEffect(() => {
    if (secondsLeft <= 0) {
      onCanSkipChange(true);
      return;
    }
    const timer = setTimeout(() => {
      setSecondsLeft((value) => value - 1);
    }, 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft, adId, onCanSkipChange]);

  return (
    <TouchableOpacity
      activeOpacity={0.45}
      delayPressIn={0}
      disabled={!canSkip}
      hitSlop={24}
      onPress={onSkip}
      style={[styles.skipButton, { top, right }]}
    >
      <Text style={styles.skipText}>{canSkip ? "Skip" : secondsLeft}</Text>
    </TouchableOpacity>
  );
}

export default function LaunchAdModal() {
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();
  const activeAd = useAppSelector((state) => state.launchAds.activeAd);
  const visible = Boolean(activeAd?.image);
  const imageUri = activeAd?.image ?? "";
  const canSkipRef = useRef(false);
  const onCanSkipChange = useRef((canSkip: boolean) => {
    canSkipRef.current = canSkip;
  }).current;

  const close = () => {
    dispatch(clearActiveLaunchAd());
  };

  const handleTapImage = () => {
    if (!activeAd) return;
    const destination = destinationForAd(activeAd);
    close();
    if (!destination) return;
    requestAnimationFrame(() => {
      router.push(destination);
    });
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      presentationStyle="overFullScreen"
      onRequestClose={() => {
        if (canSkipRef.current) close();
      }}
    >
      <View style={styles.backdrop}>
        <View
          pointerEvents="box-none"
          style={[
            styles.paddedFrame,
            {
              paddingTop: insets.top + heightToDp(2),
              paddingBottom: insets.bottom + heightToDp(2),
              paddingHorizontal: widthToDp(4),
            },
          ]}
        >
          {imageUri ? (
            <AdImage uri={imageUri} onPress={handleTapImage} />
          ) : null}
        </View>
        {activeAd?.id ? (
          <SkipControl
            adId={activeAd.id}
            top={insets.top + 12}
            right={widthToDp(4)}
            onSkip={close}
            onCanSkipChange={onCanSkipChange}
          />
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "transparent",
  },
  paddedFrame: {
    flex: 1,
    zIndex: 0,
  },
  imagePressable: {
    flex: 1,
  },
  image: {
    width: "100%",
    height: "100%",
  },
  skipButton: {
    position: "absolute",
    zIndex: 20,
    elevation: 20,
    minWidth: 84,
    minHeight: 40,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.82)",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 22,
  },
  skipText: {
    color: Colors.light.buttonText,
    fontSize: 16,
    fontWeight: "700",
  },
});
