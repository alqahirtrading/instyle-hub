import { formatCurrency } from "@/constants/functions";
import React, { useEffect, useState } from "react";
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import supabase from "../constants/supabase";
import { useCategories } from "../hooks/useCategories";
import { useColorScheme } from "../hooks/useColorScheme";
import { useFilterOptions } from "../hooks/useFilterOptions";
import { useProducts } from "../hooks/useProducts";
import { Subcategory } from "../src/types/categories";
import RangeSlider from "./RangeSlider";
import SingleSlider from "./SingleSlider";

const PRICE_SLIDER_MAX = 1000;
type DropdownKey = "category" | "subcategory" | "brand";

interface FilterBottomSheetProps {
  visible: boolean;
  onClose: () => void;
  onApply: (filters: AppliedFilterState) => void;
  onReset: () => void;
  searchQuery?: string;
  availableCategoryIds?: string[];
}

interface FilterState {
  categoryIds: string[];
  subcategoryIds: string[];
  priceRange: [number, number];
  colors: string[];
  sizes: string[];
  brands: string[];
  conditions: string[];
  inStock: boolean;
  minRating: number;
}

type AppliedFilterState = Omit<FilterState, "priceRange"> & {
  priceRange?: [number, number];
  searchQuery?: string;
};

export default function FilterBottomSheet({
  visible,
  onClose,
  onApply,
  onReset,
  searchQuery,
  availableCategoryIds,
}: FilterBottomSheetProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const { categories } = useCategories();
  const { activeFilters } = useProducts({ autoFetch: false });
  const { filterOptions } = useFilterOptions();
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);
  const [openDropdown, setOpenDropdown] = useState<DropdownKey | null>(null);

  const [filters, setFilters] = useState<FilterState>({
    categoryIds: [],
    subcategoryIds: [],
    priceRange: [0, PRICE_SLIDER_MAX],
    colors: [],
    sizes: [],
    brands: [],
    conditions: [],
    inStock: false,
    minRating: 0,
  });

  const defaultFilters: FilterState = {
    categoryIds: [],
    subcategoryIds: [],
    priceRange: [0, PRICE_SLIDER_MAX],
    colors: [],
    sizes: [],
    brands: [],
    conditions: [],
    inStock: false,
    minRating: 0,
  };

  // Restore filters from Redux store when component becomes visible
  useEffect(() => {
    if (visible && activeFilters) {
      console.log("🔄 Restoring filters from Redux store:", activeFilters);
      setFilters({
        categoryIds: activeFilters.categoryIds || [],
        subcategoryIds: activeFilters.subcategoryIds || [],
        priceRange: activeFilters.priceRange || [0, PRICE_SLIDER_MAX],
        colors: activeFilters.colors || [],
        sizes: activeFilters.sizes || [],
        brands: activeFilters.brands || [],
        conditions: activeFilters.conditions || [],
        inStock: activeFilters.inStock || false,
        minRating: activeFilters.minRating || 0,
      });
      return;
    }

    // If there are no active redux filters, always reset local bottom-sheet state.
    if (visible && !activeFilters) {
      setFilters(defaultFilters);
    }
  }, [visible, activeFilters]);

  // Use dynamic filter options from database
  const colorOptions = filterOptions.colors;
  const sizeOptions = filterOptions.sizes;
  const brandOptions = filterOptions.brands;
  const conditionOptions = filterOptions.conditions;
  const selectedCategoryId = filters.categoryIds[0] || "";
  const selectedSubcategoryId = filters.subcategoryIds[0] || "";
  const selectedBrand = filters.brands[0] || "";
  const hasPriceFilter =
    filters.priceRange[0] > 0 || filters.priceRange[1] < PRICE_SLIDER_MAX;
  const priceRangeLabel = `${formatCurrency(filters.priceRange[0])} - ${
    filters.priceRange[1] >= PRICE_SLIDER_MAX
      ? "No limit"
      : formatCurrency(filters.priceRange[1])
  }`;

  const displayedCategories =
    availableCategoryIds && availableCategoryIds.length > 0
      ? categories.filter((category) => availableCategoryIds.includes(category.id))
      : categories;

  useEffect(() => {
    let cancelled = false;

    const fetchSubcategories = async () => {
      if (!selectedCategoryId) {
        setSubcategories((current) => (current.length === 0 ? current : []));
        return;
      }

      const { data, error } = await supabase
        .from("subcategories")
        .select("id, name, category_id")
        .eq("category_id", selectedCategoryId)
        .neq("status", "deleted")
        .order("name");

      if (cancelled) return;

      if (error) {
        console.error("Error fetching filter subcategories:", error);
        setSubcategories([]);
        return;
      }

      setSubcategories(data || []);
    };

    fetchSubcategories();

    return () => {
      cancelled = true;
    };
  }, [selectedCategoryId]);

  const handleCategoryChange = (categoryId: string | null) => {
    setOpenDropdown(null);
    setFilters((prev) => ({
      ...prev,
      categoryIds: categoryId ? [categoryId] : [],
      subcategoryIds: [],
    }));
  };

  const handleColorToggle = (color: string) => {
    setFilters((prev) => ({
      ...prev,
      colors: prev.colors.includes(color)
        ? prev.colors.filter((c) => c !== color)
        : [...prev.colors, color],
    }));
  };

  const handleSizeToggle = (size: string) => {
    setFilters((prev) => ({
      ...prev,
      sizes: prev.sizes.includes(size)
        ? prev.sizes.filter((s) => s !== size)
        : [...prev.sizes, size],
    }));
  };

  const handleSubcategoryChange = (subcategoryId: string | null) => {
    setOpenDropdown(null);
    setFilters((prev) => ({
      ...prev,
      subcategoryIds: subcategoryId ? [subcategoryId] : [],
    }));
  };

  const handleBrandChange = (brand: string | null) => {
    setOpenDropdown(null);
    setFilters((prev) => ({
      ...prev,
      brands: brand ? [brand] : [],
    }));
  };

  const handleConditionToggle = (condition: string) => {
    setFilters((prev) => ({
      ...prev,
      conditions: prev.conditions.includes(condition)
        ? prev.conditions.filter((c) => c !== condition)
        : [...prev.conditions, condition],
    }));
  };

  const handleApply = () => {
    setOpenDropdown(null);
    const { priceRange, ...filtersWithoutPriceRange } = filters;
    const filtersToApply: AppliedFilterState = {
      ...filtersWithoutPriceRange,
      ...(hasPriceFilter ? { priceRange } : {}),
      searchQuery: searchQuery || undefined,
    };
    console.log("🎯 ===== FILTER BOTTOM SHEET APPLY =====");
    console.log("🎯 Applying filters:", filtersToApply);
    console.log("🎯 Search query:", searchQuery);
    console.log("🎯 Current filters state:", filters);
    console.log("🎯 Filter options available:", {
      brands: brandOptions.length,
      conditions: conditionOptions.length,
      colors: colorOptions.length,
      sizes: sizeOptions.length,
    });
    console.log("🎯 ===== FILTER BOTTOM SHEET APPLY END =====");
    onApply(filtersToApply);
  };

  const handleReset = () => {
    console.log("🔄 Resetting filters to defaults");
    setOpenDropdown(null);
    setFilters(defaultFilters);
    onReset();
  };

  const renderInlineDropdown = ({
    dropdownKey,
    label,
    placeholder,
    value,
    items,
    onValueChange,
    disabled = false,
  }: {
    dropdownKey: DropdownKey;
    label: string;
    placeholder: string;
    value: string;
    items: Array<{ label: string; value: string }>;
    onValueChange: (value: string | null) => void;
    disabled?: boolean;
  }) => {
    const isOpen = openDropdown === dropdownKey;
    const selectedItem = items.find((item) => item.value === value);

    return (
      <View style={styles.dropdownContainer}>
        <Text style={[styles.dropdownLabel, { color: colors.darkText }]}>
          {label}
        </Text>
        <TouchableOpacity
          style={[
            styles.dropdownButton,
            {
              backgroundColor: colors.background,
              borderColor: colors.borderColor,
              opacity: disabled ? 0.6 : 1,
            },
          ]}
          onPress={() =>
            !disabled &&
            setOpenDropdown((current) =>
              current === dropdownKey ? null : dropdownKey,
            )
          }
          activeOpacity={0.7}
          disabled={disabled}
        >
          <Text
            style={[
              styles.dropdownText,
              { color: selectedItem ? colors.darkText : colors.secondaryText },
            ]}
            numberOfLines={1}
          >
            {selectedItem?.label || placeholder}
          </Text>
          <Text style={[styles.dropdownArrow, { color: colors.secondaryText }]}>
            {isOpen ? "▲" : "▼"}
          </Text>
        </TouchableOpacity>

        {isOpen && (
          <View
            style={[
              styles.dropdownMenu,
              {
                backgroundColor: colors.background,
                borderColor: colors.borderColor,
              },
            ]}
          >
            <ScrollView
              nestedScrollEnabled
              style={styles.dropdownMenuScroll}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator
            >
              {!!value && (
                <TouchableOpacity
                  style={styles.dropdownOption}
                  onPress={() => onValueChange(null)}
                >
                  <Text
                    style={[styles.dropdownClearText, { color: colors.danger }]}
                  >
                    Clear
                  </Text>
                </TouchableOpacity>
              )}
              {items.map((item) => {
                const isSelected = item.value === value;
                return (
                  <TouchableOpacity
                    key={item.value}
                    style={[
                      styles.dropdownOption,
                      isSelected && { backgroundColor: colors.primary },
                    ]}
                    onPress={() => onValueChange(item.value)}
                  >
                    <Text
                      style={[
                        styles.dropdownOptionText,
                        {
                          color: isSelected ? colors.buttonText : colors.darkText,
                        },
                      ]}
                    >
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}
      </View>
    );
  };

  const getColorStyle = (color: string) => {
    const colorMap: { [key: string]: string } = {
      Black: "#000000",
      White: "#FFFFFF",
      Red: "#FF0000",
      Blue: "#0000FF",
      Green: "#008000",
      Yellow: "#FFFF00",
      Purple: "#800080",
      Pink: "#FFC0CB",
      Orange: "#FFA500",
      Brown: "#A52A2A",
      Gray: "#808080",
      Beige: "#F5F5DC",
      Gold: "#FFD700",
      Silver: "#C0C0C0",
      Navy: "#000080",
      Teal: "#008080",
    };
    return { backgroundColor: colorMap[color] || "#000000" };
  };

  const getActiveFiltersCount = () => {
    let count = 0;
    if (filters.categoryIds.length > 0) count++;
    if (filters.subcategoryIds.length > 0) count++;
    if (filters.colors.length > 0) count++;
    if (filters.sizes.length > 0) count++;
    if (filters.brands.length > 0) count++;
    if (filters.conditions.length > 0) count++;
    if (filters.inStock) count++;
    if (filters.minRating > 0) count++;
    if (hasPriceFilter) count++;
    return count;
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={onClose}
        />
        <View style={styles.bottomSheet}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={[styles.headerTitle, { color: colors.darkText }]}>
              Filter{" "}
              {getActiveFiltersCount() > 0 && `(${getActiveFiltersCount()})`}
            </Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Text style={[styles.closeText, { color: colors.secondaryText }]}>
                ✕
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.content}
            showsVerticalScrollIndicator={false}
          >
            {renderInlineDropdown({
              dropdownKey: "category",
              label: "Category",
              placeholder: "Select a category",
              value: selectedCategoryId,
              items: displayedCategories.map((category) => ({
                label: category.name,
                value: category.id,
              })),
              onValueChange: handleCategoryChange,
            })}

            {renderInlineDropdown({
              dropdownKey: "subcategory",
              label: "Subcategory",
              placeholder: selectedCategoryId
                ? "Select a subcategory"
                : "Select a category first",
              value: selectedSubcategoryId,
              items: subcategories.map((subcategory) => ({
                label: subcategory.name,
                value: subcategory.id,
              })),
              onValueChange: handleSubcategoryChange,
              disabled: !selectedCategoryId || subcategories.length === 0,
            })}

            {/* Price Range Section */}
            <View style={styles.section}>
              <View style={styles.priceHeader}>
                <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
                  Price Range
                </Text>
                <Text style={[styles.priceRange, { color: colors.darkText }]}>
                  {priceRangeLabel}
                </Text>
              </View>
              <RangeSlider
                min={0}
                max={PRICE_SLIDER_MAX}
                step={10}
                lowValue={filters.priceRange[0]}
                highValue={filters.priceRange[1]}
                onValueChange={(low: number, high: number) => {
                  console.log("🎯 Price range changed:", low, high);
                  setFilters((prev) => ({ ...prev, priceRange: [low, high] }));
                }}
                width={widthToDp(80)}
                trackColor="#E5E5E5"
                selectedTrackColor="#FF9800"
                thumbColor="#FF9800"
                showLabels={false}
              />
            </View>

            {/* Color Section */}
            {colorOptions.length > 0 && (
              <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
                  Colors
                </Text>
                <View style={styles.colorContainer}>
                  {colorOptions.map((color) => (
                    <TouchableOpacity
                      key={color}
                      style={[
                        styles.colorSwatch,
                        getColorStyle(color),
                        filters.colors.includes(color) && styles.selectedColor,
                      ]}
                      onPress={() => handleColorToggle(color)}
                    />
                  ))}
                </View>
              </View>
            )}

            {/* Size Section */}
            {sizeOptions.length > 0 && (
              <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
                  Sizes
                </Text>
                <View style={styles.sizeContainer}>
                  {sizeOptions.map((size) => (
                    <TouchableOpacity
                      key={size}
                      style={[
                        styles.sizeButton,
                        filters.sizes.includes(size) && styles.selectedSize,
                      ]}
                      onPress={() => handleSizeToggle(size)}
                    >
                      <Text
                        style={[
                          styles.sizeText,
                          { color: colors.darkText },
                          filters.sizes.includes(size) &&
                            styles.selectedSizeText,
                        ]}
                      >
                        {size}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            {brandOptions.length > 0 && (
              renderInlineDropdown({
                dropdownKey: "brand",
                label: "Brand",
                placeholder: "Select a brand",
                value: selectedBrand,
                items: brandOptions.map((brand) => ({
                  label: brand,
                  value: brand,
                })),
                onValueChange: handleBrandChange,
              })
            )}

            {/* Condition Section */}
            {conditionOptions.length > 0 && (
              <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
                  Condition
                </Text>
                <View style={styles.conditionContainer}>
                  {conditionOptions.map((condition) => (
                    <TouchableOpacity
                      key={condition}
                      style={[
                        styles.conditionButton,
                        filters.conditions.includes(condition) &&
                          styles.selectedCondition,
                      ]}
                      onPress={() => handleConditionToggle(condition)}
                    >
                      <Text
                        style={[
                          styles.conditionText,
                          { color: colors.darkText },
                          filters.conditions.includes(condition) &&
                            styles.selectedConditionText,
                        ]}
                      >
                        {condition}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            {/* In Stock Toggle */}
            <View style={styles.section}>
              <TouchableOpacity
                style={[
                  styles.toggleButton,
                  filters.inStock && styles.selectedToggle,
                ]}
                onPress={() =>
                  setFilters((prev) => ({ ...prev, inStock: !prev.inStock }))
                }
              >
                <Text
                  style={[
                    styles.toggleText,
                    { color: colors.darkText },
                    filters.inStock && styles.selectedToggleText,
                  ]}
                >
                  In Stock Only
                </Text>
              </TouchableOpacity>
            </View>

            {/* Rating Filter */}
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
                Minimum Rating: {filters.minRating}+
              </Text>
              <SingleSlider
                min={0}
                max={5}
                value={filters.minRating}
                onValueChange={(value: number) =>
                  setFilters((prev) => ({ ...prev, minRating: value }))
                }
                label=""
                width={widthToDp(80)}
                trackColor="#E5E5E5"
                selectedTrackColor="#FF9800"
                thumbColor="#FF9800"
              />
            </View>
          </ScrollView>

          {/* Footer Buttons */}
          <View style={styles.footer}>
            <TouchableOpacity style={styles.resetButton} onPress={handleReset}>
              <Text
                style={[styles.resetButtonText, { color: colors.darkText }]}
              >
                Reset
              </Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.applyButton} onPress={handleApply}>
              <Text
                style={[styles.applyButtonText, { color: colors.buttonText }]}
              >
                Apply Filters
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
  },
  backdrop: {
    flex: 1,
  },
  bottomSheet: {
    backgroundColor: "white",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: "80%",
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
  },
  header: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: heightToDp(2),
    borderBottomWidth: 1,
    borderBottomColor: "#E5E5E5",
    position: "relative",
  },
  headerTitle: {
    fontSize: widthToDp(5.33),
    fontWeight: "700",
    fontFamily: "Poppins",
  },
  closeButton: {
    position: "absolute",
    right: widthToDp(5.33),
    padding: widthToDp(2),
  },
  closeText: {
    fontSize: widthToDp(5.33),
    fontWeight: "600",
  },
  content: {
    paddingHorizontal: widthToDp(5.33),
    paddingTop: heightToDp(2),
  },
  section: {
    marginBottom: heightToDp(3),
  },
  sectionTitle: {
    fontSize: widthToDp(4.27),
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: heightToDp(1.5),
  },
  dropdownContainer: {
    marginBottom: heightToDp(3),
  },
  dropdownLabel: {
    fontSize: widthToDp(4.27),
    fontWeight: "500",
    fontFamily: "Poppins",
    marginBottom: widthToDp(1.07),
  },
  dropdownButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: widthToDp(4.27),
    paddingVertical: heightToDp(1.75),
    borderWidth: 1,
    borderRadius: 8,
    minHeight: heightToDp(5.5),
  },
  dropdownText: {
    flex: 1,
    fontSize: widthToDp(4),
    fontFamily: "Poppins",
  },
  dropdownArrow: {
    fontSize: widthToDp(3.2),
    marginLeft: widthToDp(2.67),
  },
  dropdownMenu: {
    borderWidth: 1,
    borderTopWidth: 0,
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
    overflow: "hidden",
  },
  dropdownMenuScroll: {
    maxHeight: heightToDp(40),
  },
  dropdownOption: {
    paddingHorizontal: widthToDp(4.27),
    paddingVertical: heightToDp(1.5),
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0, 0, 0, 0.05)",
  },
  dropdownOptionText: {
    fontSize: widthToDp(3.73),
    fontFamily: "Poppins",
    fontWeight: "500",
  },
  dropdownClearText: {
    fontSize: widthToDp(3.73),
    fontFamily: "Poppins",
    fontWeight: "600",
  },
  categoryContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: widthToDp(2.67),
  },
  categoryButton: {
    paddingHorizontal: widthToDp(4),
    paddingVertical: heightToDp(1),
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E5E5E5",
    backgroundColor: "white",
  },
  selectedCategory: {
    backgroundColor: "#E8F5E8",
    borderColor: "#4CAF50",
    borderWidth: 2,
  },
  categoryText: {
    fontSize: widthToDp(3.73),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  selectedCategoryText: {
    color: "#4CAF50",
  },
  priceHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: heightToDp(1),
  },
  priceRange: {
    fontSize: widthToDp(3.73),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  colorContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: widthToDp(3),
  },
  colorSwatch: {
    width: widthToDp(8),
    height: widthToDp(8),
    borderRadius: widthToDp(4),
    borderWidth: 2,
    borderColor: "transparent",
  },
  selectedColor: {
    borderColor: "#FF9800",
  },
  sizeContainer: {
    flexDirection: "row",
    gap: widthToDp(2.67),
  },
  sizeButton: {
    paddingHorizontal: widthToDp(4),
    paddingVertical: heightToDp(1),
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E5E5E5",
    backgroundColor: "white",
  },
  selectedSize: {
    backgroundColor: "#E8F5E8",
    borderColor: "#4CAF50",
  },
  sizeText: {
    fontSize: widthToDp(3.73),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  selectedSizeText: {
    color: "#4CAF50",
  },
  brandContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: widthToDp(2.67),
  },
  brandButton: {
    paddingHorizontal: widthToDp(4),
    paddingVertical: heightToDp(1),
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E5E5E5",
    backgroundColor: "white",
  },
  selectedBrand: {
    backgroundColor: "#E8F5E8",
    borderColor: "#4CAF50",
  },
  brandText: {
    fontSize: widthToDp(3.73),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  selectedBrandText: {
    color: "#4CAF50",
  },
  materialContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: widthToDp(2.67),
  },
  materialButton: {
    paddingHorizontal: widthToDp(4),
    paddingVertical: heightToDp(1),
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E5E5E5",
    backgroundColor: "white",
  },
  selectedMaterial: {
    backgroundColor: "#E8F5E8",
    borderColor: "#4CAF50",
  },
  materialText: {
    fontSize: widthToDp(3.73),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  selectedMaterialText: {
    color: "#4CAF50",
  },
  conditionContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: widthToDp(2.67),
  },
  conditionButton: {
    paddingHorizontal: widthToDp(4),
    paddingVertical: heightToDp(1),
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E5E5E5",
    backgroundColor: "white",
  },
  selectedCondition: {
    backgroundColor: "#E8F5E8",
    borderColor: "#4CAF50",
  },
  conditionText: {
    fontSize: widthToDp(3.73),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  selectedConditionText: {
    color: "#4CAF50",
  },
  toggleButton: {
    paddingHorizontal: widthToDp(4),
    paddingVertical: heightToDp(1),
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E5E5E5",
    backgroundColor: "white",
    alignItems: "center",
  },
  selectedToggle: {
    backgroundColor: "#E8F5E8",
    borderColor: "#4CAF50",
  },
  toggleText: {
    fontSize: widthToDp(3.73),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  selectedToggleText: {
    color: "#4CAF50",
  },
  footer: {
    flexDirection: "row",
    paddingHorizontal: widthToDp(5.33),
    paddingVertical: heightToDp(2),
    gap: widthToDp(2.67),
    borderTopWidth: 1,
    borderTopColor: "#E5E5E5",
  },
  resetButton: {
    flex: 1,
    paddingVertical: heightToDp(2),
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E5E5E5",
    backgroundColor: "white",
    alignItems: "center",
  },
  resetButtonText: {
    fontSize: widthToDp(4),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  applyButton: {
    flex: 1,
    paddingVertical: heightToDp(2),
    borderRadius: 8,
    backgroundColor: "#4CAF50",
    alignItems: "center",
  },
  applyButtonText: {
    fontSize: widthToDp(4),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  noteText: {
    fontSize: widthToDp(3.73),
    fontWeight: "500",
    fontFamily: "Poppins",
    marginBottom: heightToDp(1),
  },
});
