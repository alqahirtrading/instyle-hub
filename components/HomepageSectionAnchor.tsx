import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { buildSectionTreeNodes } from "../utils/homepageSectionPlacement";
import HomepageSectionRenderer from "./HomepageSectionRenderer";
import { useHomepageSectionsContext } from "./HomepageSectionsProvider";

type HomepageSectionAnchorProps = {
  anchor: string;
};

export default function HomepageSectionAnchor({
  anchor,
}: HomepageSectionAnchorProps) {
  const { normalizedSections } = useHomepageSectionsContext();

  const sectionsAtAnchor = useMemo(
    () => buildSectionTreeNodes(normalizedSections, anchor),
    [normalizedSections, anchor],
  );

  if (sectionsAtAnchor.length === 0) {
    return null;
  }

  return (
    <View style={styles.container}>
      {sectionsAtAnchor.map((section) => (
        <HomepageSectionRenderer key={section.id} section={section} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
  },
});
