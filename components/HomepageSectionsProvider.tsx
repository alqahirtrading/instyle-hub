import React, {
  createContext,
  useContext,
  useMemo,
  type ReactNode,
} from "react";
import { useHomepageSections } from "../hooks/useHomepageSections";
import { useHomepageSectionBatchLoader } from "../hooks/useHomepageSectionBatchLoader";
import { HomepageSection } from "../src/types/homepageSections";
import { normalizeSectionPlacements } from "../utils/homepageSectionPlacement";

type HomepageSectionsContextValue = ReturnType<typeof useHomepageSections> & {
  normalizedSections: HomepageSection[];
  isSectionTimedOut: (sectionId: string) => boolean;
};

const HomepageSectionsContext =
  createContext<HomepageSectionsContextValue | null>(null);

export function HomepageSectionsProvider({ children }: { children: ReactNode }) {
  const homepageSections = useHomepageSections();

  // Urgent plans already appear as quick-deal badges at the top of home —
  // keep them out of the section feed (and skip loading their products here).
  const feedSections = useMemo(
    () =>
      homepageSections.sections.filter(
        (section) => section.section_type !== "urgent",
      ),
    [homepageSections.sections],
  );

  const { isSectionTimedOut } = useHomepageSectionBatchLoader(
    feedSections,
    homepageSections.fetchSectionProducts,
    homepageSections.isSectionLoading,
  );

  const normalizedSections = useMemo(
    () => normalizeSectionPlacements(feedSections),
    [feedSections],
  );

  const value = useMemo(
    () => ({
      ...homepageSections,
      normalizedSections,
      isSectionTimedOut,
    }),
    [homepageSections, normalizedSections, isSectionTimedOut],
  );

  return (
    <HomepageSectionsContext.Provider value={value}>
      {children}
    </HomepageSectionsContext.Provider>
  );
}

export function useHomepageSectionsContext() {
  const context = useContext(HomepageSectionsContext);
  if (!context) {
    throw new Error(
      "useHomepageSectionsContext must be used within HomepageSectionsProvider",
    );
  }
  return context;
}

export function useHomepageSectionsContextOptional() {
  return useContext(HomepageSectionsContext);
}
