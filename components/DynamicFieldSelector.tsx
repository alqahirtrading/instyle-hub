import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { useColorScheme } from "../hooks/useColorScheme";

interface DynamicField {
  key: string;
  label: string;
  description: string;
}

interface DynamicFieldSelectorProps {
  categoryName: string;
  selectedFields: string[];
  onFieldToggle: (fieldKey: string) => void;
  error?: string;
  hasVariantsFromDB?: boolean; // New prop to check if has_variants is TRUE in database
  disabled?: boolean;
}

// All optional product attributes – shown for every category so users can select/deselect as needed
const ALL_DYNAMIC_FIELDS: DynamicField[] = [
  {
    key: "has_variants",
    label: "Size-Color Variants",
    description: "Product comes in different sizes and colors",
  },
  {
    key: "has_size_chart",
    label: "Size Chart",
    description: "Update sizing details for buyers",
  },
  {
    key: "has_videos",
    label: "Product Videos",
    description: "Upload videos showcasing the product",
  },
  {
    key: "has_dimensions",
    label: "Dimensions",
    description: "Product dimensions",
  },
  { key: "has_weight", label: "Weight", description: "Product weight" },
  {
    key: "has_material",
    label: "Material",
    description: "Specify the material used",
  },
  { key: "has_brand", label: "Brand", description: "Specify the brand name" },
  {
    key: "has_model",
    label: "Model",
    description: "Specify the model number",
  },
  {
    key: "has_warranty",
    label: "Warranty",
    description: "Product warranty information",
  },
  {
    key: "has_specifications",
    label: "Returnable / Non-Returnable",
    description: "Returnable / Non-Returnable",
  },
  {
    key: "has_care_instructions",
    label: "Care Instructions",
    description: "How to care for the product",
  },
  {
    key: "has_ingredients",
    label: "Ingredients",
    description: "List of ingredients",
  },
  {
    key: "has_expiry_date",
    label: "Expiry Date",
    description: "Product expiry date",
  },
  {
    key: "has_condition",
    label: "Condition",
    description: "New, used, or refurbished",
  },
];

export default function DynamicFieldSelector({
  categoryName,
  selectedFields,
  onFieldToggle,
  error,
  hasVariantsFromDB = false, // Default to false
  disabled = false,
}: DynamicFieldSelectorProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  // Show all variant/attribute options for every category; users select or deselect as needed
  const availableFields = ALL_DYNAMIC_FIELDS;

  // Check if variants should be automatically selected based on database value
  const shouldAutoSelectVariants =
    hasVariantsFromDB && !selectedFields.includes("has_variants");

  // Auto-select variants if it's TRUE in database but not in selectedFields
  React.useEffect(() => {
    if (shouldAutoSelectVariants) {
      onFieldToggle("has_variants");
    }
  }, [
    hasVariantsFromDB,
    selectedFields,
    shouldAutoSelectVariants,
    onFieldToggle,
  ]);

  // Debug logging to see what fields are selected
  console.log("DynamicFieldSelector - Category:", categoryName);
  console.log("DynamicFieldSelector - Selected Fields:", selectedFields);
  console.log(
    "DynamicFieldSelector - Has Variants from DB:",
    hasVariantsFromDB,
  );
  console.log(
    "DynamicFieldSelector - Available Fields:",
    availableFields.map((f) => f.key),
  );

  return (
    <View style={styles.container}>
      <Text style={[styles.label, { color: colors.darkText }]}>
        Product Attributes
      </Text>
      <Text style={[styles.description, { color: colors.secondaryText }]}>
        Select the attributes that apply to your product
      </Text>

      <View style={styles.fieldsContainer}>
        {availableFields.map((field) => {
          const isSelected = selectedFields.includes(field.key);
          return (
            <TouchableOpacity
              key={field.key}
              style={[
                styles.fieldItem,
                {
                  backgroundColor: isSelected
                    ? colors.primary + "20"
                    : colors.background,
                  borderColor: isSelected ? colors.primary : colors.borderColor,
                },
              ]}
              onPress={() => {
                if (!disabled) {
                  onFieldToggle(field.key);
                }
              }}
              activeOpacity={disabled ? 1 : 0.7}
            >
              <View style={styles.fieldHeader}>
                <View style={styles.checkboxContainer}>
                  <View
                    style={[
                      styles.checkbox,
                      {
                        backgroundColor: isSelected
                          ? colors.primary
                          : colors.background,
                        borderColor: isSelected
                          ? colors.primary
                          : colors.borderColor,
                      },
                    ]}
                  >
                    {isSelected && (
                      <Text
                        style={[styles.checkmark, { color: colors.buttonText }]}
                      >
                        ✓
                      </Text>
                    )}
                  </View>
                  <Text style={[styles.fieldLabel, { color: colors.darkText }]}>
                    {field.label}
                  </Text>
                </View>
              </View>
              <Text
                style={[
                  styles.fieldDescription,
                  { color: colors.secondaryText },
                ]}
              >
                {field.description}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {error && (
        <Text style={[styles.errorText, { color: colors.danger }]}>
          {error}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: heightToDp(2),
  },
  label: {
    fontSize: widthToDp(4),
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.5),
  },
  description: {
    fontSize: widthToDp(3.47),
    fontWeight: "400",
    fontFamily: "Poppins",
    marginBottom: heightToDp(1.5),
  },
  fieldsContainer: {
    gap: heightToDp(1),
  },
  fieldItem: {
    padding: widthToDp(3),
    borderRadius: 8,
    borderWidth: 1,
  },
  fieldHeader: {
    marginBottom: heightToDp(0.5),
  },
  checkboxContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  checkbox: {
    width: widthToDp(4.8),
    height: widthToDp(4.8),
    borderRadius: 4,
    borderWidth: 2,
    justifyContent: "center",
    alignItems: "center",
    marginRight: widthToDp(2),
  },
  checkmark: {
    fontSize: widthToDp(3.2),
    fontWeight: "bold",
  },
  fieldLabel: {
    fontSize: widthToDp(4),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  fieldDescription: {
    fontSize: widthToDp(3.47),
    fontWeight: "400",
    fontFamily: "Poppins",
    marginLeft: widthToDp(6.8), // Align with field label
  },
  errorText: {
    fontSize: widthToDp(3.47),
    fontWeight: "400",
    fontFamily: "Poppins",
    marginTop: heightToDp(0.5),
  },
});
