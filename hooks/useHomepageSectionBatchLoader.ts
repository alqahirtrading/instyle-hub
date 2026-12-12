import { useCallback, useEffect, useRef, useState } from "react";
import { HomepageSection } from "../src/types/homepageSections";

const BATCH_SIZE = 3;
const MAX_CONCURRENT_LOADS = 2;
const MAX_SECTION_RETRIES = 2;

type FetchSectionProducts = (sectionId: string) => void;
type IsSectionLoading = (sectionId: string) => boolean;

export function useHomepageSectionBatchLoader(
  sections: HomepageSection[],
  fetchSectionProducts: FetchSectionProducts,
  isSectionLoading: IsSectionLoading,
) {
  const loadingRef = useRef<Set<string>>(new Set());
  const sectionsRef = useRef<HomepageSection[]>([]);
  const lastSectionIdsRef = useRef<string>("");
  const currentBatchStartRef = useRef<number>(0);
  const pendingBatchRef = useRef<Set<string>>(new Set());
  const sectionLoadingTimeouts = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  );
  const sectionLoadingStartTimes = useRef<Map<string, number>>(new Map());
  const timedOutSections = useRef<Set<string>>(new Set());
  const sectionRetryCountRef = useRef<Map<string, number>>(new Map());
  const [timedOutVersion, setTimedOutVersion] = useState(0);

  useEffect(() => {
    sectionsRef.current = sections;
  }, [sections]);

  const fetchSectionProductsStable = useCallback(
    (sectionId: string) => {
      const section = sectionsRef.current.find((item) => item.id === sectionId);
      if (
        section &&
        section.section_type !== "banner" &&
        section.displayMode !== "subcategories" &&
        !section.productsLoaded &&
        !isSectionLoading(sectionId) &&
        !loadingRef.current.has(sectionId)
      ) {
        loadingRef.current.add(sectionId);
        fetchSectionProducts(sectionId);
      }
    },
    [fetchSectionProducts, isSectionLoading],
  );

  useEffect(() => {
    const allNonBannerHaveProducts =
      sections.length > 0 &&
      sections
        .filter((section) => section.section_type !== "banner")
        .every(
          (section) =>
            section.displayMode === "subcategories" ||
            section.productsLoaded ||
            (Array.isArray(section.products) && section.products.length > 0),
        );

    if (allNonBannerHaveProducts) {
      currentBatchStartRef.current = 0;
      loadingRef.current.clear();
      pendingBatchRef.current.clear();
      lastSectionIdsRef.current = sections.map((section) => section.id).join(",");
      return;
    }

    if (sections.length === 0) {
      currentBatchStartRef.current = 0;
      loadingRef.current.clear();
      pendingBatchRef.current.clear();
      lastSectionIdsRef.current = "";
      return;
    }

    const sectionIds = sections.map((section) => section.id).join(",");
    if (sectionIds !== lastSectionIdsRef.current) {
      lastSectionIdsRef.current = sectionIds;
      currentBatchStartRef.current = 0;
      loadingRef.current.clear();
      pendingBatchRef.current.clear();
    }

    const sectionsNeedingProducts = sections
      .map((section, originalIndex) => ({ section, originalIndex }))
      .filter(
        ({ section }) =>
          section.section_type !== "banner" &&
          !section.productsLoaded &&
          !loadingRef.current.has(section.id) &&
          !timedOutSections.current.has(section.id),
      );

    if (sectionsNeedingProducts.length === 0) {
      return;
    }

    const currentBatchStart = currentBatchStartRef.current;
    const currentBatchEnd = currentBatchStart + BATCH_SIZE;
    const currentBatchSections = sectionsNeedingProducts.slice(
      currentBatchStart,
      currentBatchEnd,
    );

    const currentBatchCompleted =
      currentBatchSections.length > 0 &&
      currentBatchSections.every(
        ({ section }) =>
          section.productsLoaded ||
          section.products.length > 0 ||
          timedOutSections.current.has(section.id),
      );

    let sectionsToLoad: Array<{
      section: HomepageSection;
      originalIndex: number;
    }> = [];

    if (currentBatchCompleted) {
      const nextBatchStart = currentBatchEnd;
      const nextBatchSections = sectionsNeedingProducts.slice(
        nextBatchStart,
        nextBatchStart + BATCH_SIZE,
      );

      if (nextBatchSections.length > 0) {
        currentBatchStartRef.current = nextBatchStart;
        sectionsToLoad = nextBatchSections;
      }
    } else if (currentBatchSections.length > 0) {
      const notLoading = currentBatchSections.filter(
        ({ section }) =>
          !loadingRef.current.has(section.id) &&
          !isSectionLoading(section.id) &&
          !timedOutSections.current.has(section.id),
      );
      sectionsToLoad = notLoading.slice(
        0,
        MAX_CONCURRENT_LOADS - loadingRef.current.size,
      );
    } else if (currentBatchStart === 0) {
      sectionsToLoad = sectionsNeedingProducts.slice(0, BATCH_SIZE);
      currentBatchStartRef.current = 0;
    }

    sectionsToLoad.forEach(({ section }) => {
      if (loadingRef.current.size < MAX_CONCURRENT_LOADS) {
        fetchSectionProductsStable(section.id);
      } else {
        pendingBatchRef.current.add(section.id);
      }
    });
  }, [sections, fetchSectionProductsStable, isSectionLoading]);

  useEffect(() => {
    sections.forEach((section) => {
      const isLoading = isSectionLoading(section.id);

      if (isLoading && !sectionLoadingStartTimes.current.has(section.id)) {
        sectionLoadingStartTimes.current.set(section.id, Date.now());
        const timeout = setTimeout(() => {
          timedOutSections.current.add(section.id);
          setTimedOutVersion((version) => version + 1);
        }, 8000);
        sectionLoadingTimeouts.current.set(section.id, timeout);
      } else if (
        !isLoading &&
        sectionLoadingStartTimes.current.has(section.id)
      ) {
        const timeout = sectionLoadingTimeouts.current.get(section.id);
        if (timeout) {
          clearTimeout(timeout);
          sectionLoadingTimeouts.current.delete(section.id);
        }
        sectionLoadingStartTimes.current.delete(section.id);
        timedOutSections.current.delete(section.id);
      }
    });

    return () => {
      sectionLoadingTimeouts.current.forEach((timeout) => clearTimeout(timeout));
      sectionLoadingTimeouts.current.clear();
    };
  }, [sections, isSectionLoading]);

  useEffect(() => {
    sections.forEach((section) => {
      const isLoading = isSectionLoading(section.id);
      if (loadingRef.current.has(section.id) && !isLoading) {
        loadingRef.current.delete(section.id);

        const loaded = section.productsLoaded || section.products.length > 0;
        if (loaded) {
          sectionRetryCountRef.current.delete(section.id);
          timedOutSections.current.delete(section.id);
        } else {
          const previousAttempts =
            sectionRetryCountRef.current.get(section.id) ?? 0;
          const nextAttempts = previousAttempts + 1;
          sectionRetryCountRef.current.set(section.id, nextAttempts);

          if (nextAttempts >= MAX_SECTION_RETRIES) {
            timedOutSections.current.add(section.id);
          }
        }
      }

      if (pendingBatchRef.current.has(section.id) && section.productsLoaded) {
        pendingBatchRef.current.delete(section.id);
      }
    });
  }, [sections, isSectionLoading]);

  const isSectionTimedOut = useCallback(
    (sectionId: string) => timedOutSections.current.has(sectionId),
    [timedOutVersion],
  );

  return { isSectionTimedOut };
}
