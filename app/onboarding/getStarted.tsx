import { Colors } from "@/constants/Colors";
import { heightToDp, widthToDp } from "@/constants/Responsive";
import { enterGuestMode } from "@/src/slices/authSlice";
import { useAppDispatch, useAppSelector } from "@/src/store/hooks";
import { markWelcomeSeen } from "@/src/utils/welcomeStorage";
import { Image } from "expo-image";
import { router } from "expo-router";
import React, { useCallback, useRef, useState } from "react";
import {
  Dimensions,
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewToken,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

const unsplash = (id: string) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1200&q=80`;

type WelcomeSlide = {
  key: string;
  imageUri: string;
  title: string;
  subtitle: string;
};

const SLIDES: WelcomeSlide[] = [
  {
    key: "welcome",
    imageUri: unsplash("photo-1483985988355-763728e1935b"),
    title: "Welcome to\nInStyle Hub",
    subtitle:
      "Your one-stop destination for fashion, beauty, and everyday essentials.",
  },
  {
    key: "delivery",
    imageUri: unsplash("photo-1526367790999-0150786686a2"),
    title: "Delivery that\nfits your day",
    subtitle:
      "Shop with same-day, 60-minute, and urgent delivery options — available where we serve.",
  },
  {
    key: "shop",
    imageUri: unsplash("photo-1472851294608-062f824d29cc"),
    title: "Browse freely,\ncheckout easily",
    subtitle:
      "Explore deals and add to cart as a guest. Login or sign up only when you are ready to checkout.",
  },
];

export default function GetStartedScreen() {
  const dispatch = useAppDispatch();
  const { isGuest, user, userProfile } = useAppSelector((state) => state.auth);
  const listRef = useRef<FlatList<WelcomeSlide>>(null);
  const [index, setIndex] = useState(0);
  const isLast = index === SLIDES.length - 1;

  const finishWelcome = useCallback(async () => {
    await markWelcomeSeen();
    const isRealUser = Boolean(user?.id && user.id !== "guest" && !isGuest);
    if (!isRealUser) {
      dispatch(enterGuestMode());
    }
    if (isRealUser && userProfile?.user_type === "merchant") {
      router.replace("/(tabs)/dashboard");
      return;
    }
    router.replace("/(tabs)");
  }, [dispatch, isGuest, user?.id, userProfile?.user_type]);

  const goNext = useCallback(() => {
    if (isLast) {
      void finishWelcome();
      return;
    }
    const next = index + 1;
    listRef.current?.scrollToIndex({ index: next, animated: true });
    setIndex(next);
  }, [finishWelcome, index, isLast]);

  const onMomentumScrollEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const nextIndex = Math.round(
        event.nativeEvent.contentOffset.x / SCREEN_WIDTH,
      );
      setIndex(Math.min(Math.max(nextIndex, 0), SLIDES.length - 1));
    },
    [],
  );

  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: ViewToken[] }) => {
      const first = viewableItems[0];
      if (typeof first?.index === "number") {
        setIndex(first.index);
      }
    },
  ).current;

  const viewabilityConfig = useRef({
    viewAreaCoveragePercentThreshold: 60,
  }).current;

  const renderSlide = useCallback(
    ({ item }: { item: WelcomeSlide }) => (
      <View style={styles.slide}>
        <View style={styles.illustrationContainer}>
          <Image
            source={{ uri: item.imageUri }}
            style={styles.illustration}
            contentFit="cover"
            transition={200}
          />
        </View>
        <View style={styles.textContainer}>
          <Text style={styles.title}>{item.title}</Text>
          <Text style={styles.subtitle}>{item.subtitle}</Text>
        </View>
      </View>
    ),
    [],
  );

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <StatusBar
        barStyle="dark-content"
        backgroundColor={Colors.light.background}
      />

      <View style={styles.topBar}>
        <View style={styles.dots}>
          {SLIDES.map((slide, i) => (
            <View
              key={slide.key}
              style={[styles.dot, i === index && styles.dotActive]}
            />
          ))}
        </View>
        {!isLast ? (
          <TouchableOpacity onPress={() => void finishWelcome()} hitSlop={12}>
            <Text style={styles.skipText}>Skip</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.skipPlaceholder} />
        )}
      </View>

      <FlatList
        ref={listRef}
        data={SLIDES}
        keyExtractor={(item) => item.key}
        renderItem={renderSlide}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        bounces={false}
        onMomentumScrollEnd={onMomentumScrollEnd}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
        getItemLayout={(_, i) => ({
          length: SCREEN_WIDTH,
          offset: SCREEN_WIDTH * i,
          index: i,
        })}
      />

      <View style={styles.buttonContainer}>
        <TouchableOpacity
          style={styles.button}
          onPress={goNext}
          activeOpacity={0.8}
        >
          <Text style={styles.buttonText}>
            {isLast ? "Start shopping" : "Next"}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: widthToDp(6),
    paddingTop: heightToDp(1),
    minHeight: heightToDp(5),
  },
  dots: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.light.lightGray,
  },
  dotActive: {
    width: 22,
    backgroundColor: Colors.light.primary,
  },
  skipText: {
    fontSize: widthToDp(4),
    fontWeight: "600",
    color: Colors.light.primary,
    fontFamily: "Poppins-Medium",
  },
  skipPlaceholder: {
    width: widthToDp(12),
  },
  slide: {
    width: SCREEN_WIDTH,
    flex: 1,
    paddingHorizontal: widthToDp(6.93),
    justifyContent: "space-between",
  },
  illustrationContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: heightToDp(1),
  },
  illustration: {
    width: widthToDp(86),
    height: heightToDp(40),
    borderRadius: widthToDp(4),
    backgroundColor: Colors.light.lightGray,
  },
  textContainer: {
    alignItems: "center",
    paddingBottom: heightToDp(2),
  },
  title: {
    fontSize: widthToDp(8),
    fontWeight: "700",
    color: Colors.light.darkText,
    textAlign: "center",
    marginBottom: heightToDp(1.8),
    fontFamily: "Poppins-Bold",
  },
  subtitle: {
    fontSize: widthToDp(4.2),
    fontWeight: "500",
    color: Colors.light.secondaryText,
    textAlign: "center",
    maxWidth: widthToDp(86),
    lineHeight: widthToDp(6.2),
    fontFamily: "Poppins-Medium",
  },
  buttonContainer: {
    paddingHorizontal: widthToDp(6.93),
    paddingBottom: heightToDp(2),
    paddingTop: heightToDp(1),
  },
  button: {
    backgroundColor: Colors.light.primary,
    borderRadius: 8,
    paddingVertical: heightToDp(1.72),
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
  },
  buttonText: {
    fontSize: widthToDp(4.27),
    fontWeight: "700",
    color: Colors.light.buttonText,
    letterSpacing: 0.2,
    fontFamily: "Poppins-Bold",
  },
});
