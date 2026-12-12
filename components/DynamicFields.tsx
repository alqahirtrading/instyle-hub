import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { useColorScheme } from "../hooks/useColorScheme";
import CustomDropdown from "./CustomDropdown";
import SizeChartTable from "./SizeChartTable";
import VariantManager from "./VariantManager";
import VideoPicker from "./VideoPicker";
import CustomTextInput from "./ui/CustomTextInput";

interface DynamicFieldsProps {
  selectedFields: string[];
  formData: any;
  onFormDataChange: (field: string, value: any) => void;
  errors: any;
  allowQuantityOnlyEdit?: boolean;
}

// Predefined options for various fields
const weightUnitOptions = [
  { label: "Grams (g)", value: "g" },
  { label: "Kilograms (kg)", value: "kg" },
  { label: "Pounds (lb)", value: "lb" },
  { label: "Ounces (oz)", value: "oz" },
  { label: "Milligrams (mg)", value: "mg" },
  // { label: "450-550g", value: "450-550g" },
  // { label: "900-1100g", value: "900-1100g" },
  // { label: "1400-1600g", value: "1400-1600g" },
  // { label: "1900-2100g", value: "1900-2100g" },
  // { label: "2400-2600g", value: "2400-2600g" },
  { label: "Milliliters (ml)", value: "ml" },
  { label: "Liters (l)", value: "l" },
  { label: "Pieces", value: "pieces" },
  { label: "Dozen", value: "dozen" },
  { label: "Pack of 5", value: "pack of 5" },
  { label: "Pack of 10", value: "pack of 10" },
];

const conditionOptions = [
  { label: "New", value: "new" },
  { label: "Used", value: "used" },
  { label: "Refurbished", value: "refurbished" },
];

export default function DynamicFields({
  selectedFields,
  formData,
  onFormDataChange,
  errors,
  allowQuantityOnlyEdit = false,
}: DynamicFieldsProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  if (selectedFields.length === 0) {
    return null;
  }

  const renderVariantsField = () => (
    <View style={styles.fieldSection}>
      <VariantManager
        variants={formData.variants || []}
        onVariantsChange={(variants) => onFormDataChange("variants", variants)}
        error={errors.variants}
        quantityOnlyMode={allowQuantityOnlyEdit}
      />
      <View style={styles.sizeChartSection}>
        <SizeChartTable
          data={formData.size_chart_data}
          onChange={(data) => onFormDataChange("size_chart_data", data)}
          error={errors.size_chart_data}
        />
      </View>
    </View>
  );

  const renderDimensionsField = () => (
    <View style={styles.fieldSection}>
      <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
        Dimensions
      </Text>
      <View style={styles.dimensionsContainer}>
        <CustomTextInput
          label="Length"
          placeholder="Enter length"
          value={formData.dimensions?.length || ""}
          onChangeText={(value) =>
            onFormDataChange("dimensions", {
              ...formData.dimensions,
              length: value,
            })
          }
          keyboardType="numeric"
          containerStyle={styles.dimensionInput}
          disable={allowQuantityOnlyEdit}
        />
        <CustomTextInput
          label="Width"
          placeholder="Enter width"
          value={formData.dimensions?.width || ""}
          onChangeText={(value) =>
            onFormDataChange("dimensions", {
              ...formData.dimensions,
              width: value,
            })
          }
          keyboardType="numeric"
          containerStyle={styles.dimensionInput}
          disable={allowQuantityOnlyEdit}
        />
        <CustomTextInput
          label="Height"
          placeholder="Enter height"
          value={formData.dimensions?.height || ""}
          onChangeText={(value) =>
            onFormDataChange("dimensions", {
              ...formData.dimensions,
              height: value,
            })
          }
          keyboardType="numeric"
          containerStyle={styles.dimensionInput}
          disable={allowQuantityOnlyEdit}
        />
      </View>
      <CustomDropdown
        label="Unit"
        placeholder="Select unit"
        value={formData.dimensions?.unit || "cm"}
        items={[
          { label: "Centimeters (cm)", value: "cm" },
          { label: "Inches (in)", value: "in" },
          { label: "Meters (m)", value: "m" },
          { label: "Feet (ft)", value: "ft" },
        ]}
        onValueChange={(value) =>
          onFormDataChange("dimensions", {
            ...formData.dimensions,
            unit: value,
          })
        }
        disabled={allowQuantityOnlyEdit}
      />
    </View>
  );

  const renderWeightField = () => (
    <View style={styles.fieldSection}>
      <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
        Weight
      </Text>
      <View style={styles.weightContainer}>
        <CustomTextInput
          label="Weight"
          placeholder="e.g. 100 or 100 - 150"
          value={formData.weight?.toString() || ""}
          onChangeText={(value) => onFormDataChange("weight", value)}
          keyboardType="default"
          containerStyle={styles.weightInput}
          disable={allowQuantityOnlyEdit}
        />
        <CustomDropdown
          label="Unit"
          placeholder="Select unit"
          value={formData.weight_unit || "g"}
          items={weightUnitOptions}
          onValueChange={(value) => onFormDataChange("weight_unit", value)}
          containerStyle={styles.weightUnitInput}
          disabled={allowQuantityOnlyEdit}
        />
      </View>
    </View>
  );

  const renderMaterialField = () => (
    <View style={styles.fieldSection}>
      <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
        Material
      </Text>
      <CustomTextInput
        label="Material"
        placeholder="Enter material (e.g., Cotton, Plastic, Metal)"
        value={formData.material || ""}
        onChangeText={(value) => onFormDataChange("material", value)}
        error={errors.material}
        disable={allowQuantityOnlyEdit}
      />
    </View>
  );

  const renderBrandField = () => (
    <View style={styles.fieldSection}>
      <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
        Brand
      </Text>
      <CustomTextInput
        label="Brand"
        placeholder="Enter brand name"
        value={formData.brand || ""}
        onChangeText={(value) => onFormDataChange("brand", value)}
        error={errors.brand}
        disable={allowQuantityOnlyEdit}
      />
    </View>
  );

  const renderModelField = () => (
    <View style={styles.fieldSection}>
      <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
        Model
      </Text>
      <CustomTextInput
        label="Model"
        placeholder="Enter model number/name"
        value={formData.model || ""}
        onChangeText={(value) => onFormDataChange("model", value)}
        error={errors.model}
        disable={allowQuantityOnlyEdit}
      />
    </View>
  );

  const renderWarrantyField = () => (
    <View style={styles.fieldSection}>
      <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
        Warranty
      </Text>
      <CustomTextInput
        label="Warranty Period (months)"
        placeholder="Enter warranty period in months"
        value={formData.warranty_period?.toString() || ""}
        onChangeText={(value) => {
          if (value === "") {
            onFormDataChange("warranty_period", "");
            return;
          }
          const numeric = parseInt(value);
          onFormDataChange("warranty_period", isNaN(numeric) ? "" : numeric);
        }}
        keyboardType="numeric"
        error={errors.warranty_period}
        disable={allowQuantityOnlyEdit}
      />
      <CustomTextInput
        label="Warranty Description"
        placeholder="Enter warranty details"
        value={formData.warranty_description || ""}
        onChangeText={(value) =>
          onFormDataChange("warranty_description", value)
        }
        multiline
        numberOfLines={3}
        error={errors.warranty_description}
        disable={allowQuantityOnlyEdit}
      />
    </View>
  );

  const renderSpecificationsField = () => (
    <View style={styles.fieldSection}>
      <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
        Returnable / Non-Returnable
      </Text>
      <CustomTextInput
        label="Returnable / Non-Returnable"
        placeholder="Enter returnable / non-returnable"
        value={formData.specifications?.text || ""}
        onChangeText={(value) =>
          onFormDataChange("specifications", {
            ...formData.specifications,
            text: value,
          })
        }
        multiline
        numberOfLines={4}
        error={errors.specifications}
        disable={allowQuantityOnlyEdit}
      />
    </View>
  );

  const renderCareInstructionsField = () => (
    <View style={styles.fieldSection}>
      <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
        Care Instructions
      </Text>
      <CustomTextInput
        label="Care Instructions"
        placeholder="Enter care instructions"
        value={formData.care_instructions || ""}
        onChangeText={(value) => onFormDataChange("care_instructions", value)}
        multiline
        numberOfLines={4}
        error={errors.care_instructions}
        disable={allowQuantityOnlyEdit}
      />
    </View>
  );

  const renderIngredientsField = () => (
    <View style={styles.fieldSection}>
      <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
        Ingredients
      </Text>
      <CustomTextInput
        label="Ingredients"
        placeholder="Enter ingredients list"
        value={formData.ingredients || ""}
        onChangeText={(value) => onFormDataChange("ingredients", value)}
        multiline
        numberOfLines={4}
        error={errors.ingredients}
        disable={allowQuantityOnlyEdit}
      />
    </View>
  );

  const renderExpiryDateField = () => (
    <View style={styles.fieldSection}>
      <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
        Expiry Date
      </Text>
      <CustomTextInput
        label="Expiry Date"
        placeholder="YYYY-MM-DD"
        value={formData.expiry_date || ""}
        onChangeText={(value) => onFormDataChange("expiry_date", value)}
        error={errors.expiry_date}
        disable={allowQuantityOnlyEdit}
      />
    </View>
  );

  const renderConditionField = () => (
    <View style={styles.fieldSection}>
      <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
        Condition
      </Text>
      <CustomDropdown
        label="Product Condition"
        placeholder="Select condition"
        value={formData.condition || ""}
        items={conditionOptions}
        onValueChange={(value) => onFormDataChange("condition", value)}
        error={errors.condition}
        disabled={allowQuantityOnlyEdit}
      />
    </View>
  );

  const renderSizeChartField = () => (
    <View style={styles.fieldSection}>
      <SizeChartTable
        data={formData.size_chart_data}
        onChange={(data) => onFormDataChange("size_chart_data", data)}
        error={errors.size_chart_data}
        disabled={allowQuantityOnlyEdit}
      />
    </View>
  );

  const renderVideosField = () => (
    <View style={styles.fieldSection}>
      <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
        Product Videos
      </Text>
      <VideoPicker
        videos={formData.video_urls || []}
        onVideosChange={(videos) => onFormDataChange("video_urls", videos)}
        maxVideos={3}
        error={errors.video_urls}
        disabled={allowQuantityOnlyEdit}
      />
    </View>
  );

  const renderField = (fieldKey: string) => {
    switch (fieldKey) {
      case "has_variants":
        return renderVariantsField();
      case "has_dimensions":
        return renderDimensionsField();
      case "has_weight":
        return renderWeightField();
      case "has_material":
        return renderMaterialField();
      case "has_brand":
        return renderBrandField();
      case "has_model":
        return renderModelField();
      case "has_warranty":
        return renderWarrantyField();
      case "has_specifications":
        return renderSpecificationsField();
      case "has_care_instructions":
        return renderCareInstructionsField();
      case "has_ingredients":
        return renderIngredientsField();
      case "has_expiry_date":
        return renderExpiryDateField();
      case "has_condition":
        return renderConditionField();
      case "has_size_chart":
        return renderSizeChartField();
      case "has_videos":
        return renderVideosField();
      default:
        return null;
    }
  };

  return (
    <View style={styles.container}>
      <Text style={[styles.mainTitle, { color: colors.darkText }]}>
        Product Details
      </Text>
      {selectedFields.map((fieldKey) => renderField(fieldKey))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: heightToDp(2),
  },
  mainTitle: {
    fontSize: widthToDp(5.33),
    fontWeight: "700",
    fontFamily: "Poppins",
    marginBottom: heightToDp(2),
  },
  fieldSection: {
    marginBottom: heightToDp(2),
  },
  sectionTitle: {
    fontSize: widthToDp(4.8),
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: heightToDp(1),
  },
  dimensionsContainer: {
    flexDirection: "row",
    gap: widthToDp(2),
    marginBottom: heightToDp(1),
  },
  dimensionInput: {
    flex: 1,
  },
  weightContainer: {
    flexDirection: "row",
    gap: widthToDp(2),
  },
  weightInput: {
    flex: 2,
  },
  weightUnitInput: {
    flex: 1,
  },
  sizeChartSection: {
    marginTop: heightToDp(1),
  },
});
