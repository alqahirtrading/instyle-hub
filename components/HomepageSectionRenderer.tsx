import React, { useMemo } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Colors } from "../constants/Colors";
import { heightToDp } from "../constants/Responsive";
import { useColorScheme } from "../hooks/useColorScheme";
import { HomepageSection } from "../src/types/homepageSections";
import HomepageBannerSection from "./HomepageBannerSection";
import { useHomepageSectionsContext } from "./HomepageSectionsProvider";
import HomepageSimpleSection from "./HomepageSimpleSection";
import HomepageSpecialSection from "./HomepageSpecialSection";
import HomepageTimedSaleSection from "./HomepageTimedSaleSection";
import HomepageUrgentSection from "./HomepageUrgentSection";

type HomepageSectionRendererProps = {
  section: HomepageSection;
};

/** Renders one homepage CMS section (shared by anchors + FlatList feed rows). */
export default function HomepageSectionRenderer({
  section,
}: HomepageSectionRendererProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const { isSectionLoading, isSectionTimedOut } = useHomepageSectionsContext();

  const shouldShowLoading = useMemo(() => {
    const isLoading = isSectionLoading(section.id);
    return (
      isLoading &&
      section.section_type !== "banner" &&
      section.displayMode !== "subcategories" &&
      !section.productsLoaded &&
      (section.products?.length ?? 0) === 0 &&
      !isSectionTimedOut(section.id)
    );
  }, [isSectionLoading, isSectionTimedOut, section]);

  switch (section.section_type) {
    case "banner":
      return <HomepageBannerSection section={section} />;
    case "simple":
      return (
        <View>
          {shouldShowLoading ? (
            <View style={styles.sectionLoadingContainer}>
              <ActivityIndicator size="small" color={colors.primary} />
            </View>
          ) : (
            <HomepageSimpleSection section={section} limit={3} />
          )}
        </View>
      );
    case "special":
      return (
        <View>
          {shouldShowLoading ? (
            <View style={styles.sectionLoadingContainer}>
              <ActivityIndicator size="small" color={colors.primary} />
            </View>
          ) : (
            <HomepageSpecialSection section={section} limit={3} />
          )}
        </View>
      );
    case "timed_sale":
      return (
        <View>
          {shouldShowLoading ? (
            <View style={styles.sectionLoadingContainer}>
              <ActivityIndicator size="small" color={colors.primary} />
            </View>
          ) : (
            <HomepageTimedSaleSection section={section} limit={3} />
          )}
        </View>
      );
    case "urgent":
      return (
        <View>
          {shouldShowLoading ? (
            <View style={styles.sectionLoadingContainer}>
              <ActivityIndicator size="small" color={colors.primary} />
            </View>
          ) : (
            <HomepageUrgentSection section={section} limit={3} />
          )}
        </View>
      );
    default:
      return null;
  }
}

const styles = StyleSheet.create({
  sectionLoadingContainer: {
    paddingVertical: heightToDp(4),
    alignItems: "center",
    minHeight: heightToDp(20),
  },
});
