import React, { useEffect, useState } from "react";
import { Alert, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { useColorScheme } from "../hooks/useColorScheme";
import CustomButton from "./ui/CustomButton";
import CustomTextInput from "./ui/CustomTextInput";

interface Variant {
  id: string;
  size: string | null;
  color: string | null;
  quantity: number;
}

interface VariantManagerProps {
  variants: Variant[];
  onVariantsChange: (variants: Variant[]) => void;
  error?: string;
  quantityOnlyMode?: boolean;
}

// Predefined options
const sizeOptions = [
  "XS",
  "S",
  "M",
  "L",
  "XL",
  "XXL",
  "3XL",
  "4XL",
  "New Born",
  "0-3 Months",
  "3-6 Months",
  "6-9 Months",
  "9-12 Months",
  "12-18 Months",
  "18-24 Months",
  "2 - 3 Yrs",
  "3 - 4 Yrs",
  "4 - 5 Yrs",
  "5 - 6 Yrs",
  "6 - 7 Yrs",
  "7 - 8 Yrs",

  "2",
  "3",
  "4",
  "5",
  "5.5",
  "6",
  "6.5",
  "7",
  "7.5",
  "8",
  "8.5",
  "9",
  "9.5",
  "10",
  "11",

  "12",
  "13",
  "14",
  "15",
  "16",
  "17",
  "18",
  "19",
  "20",
  "21",
  "22",
  "23",
  "24",
  "25",
  "26",
  "27",
  "28",
  "29",
  "30",
  "31",
  "32",
  "33",
  "34",
  "35",
  "36",
  "37",
  "38",
  "39",
  "40",
  "41",
  "42",
  "43",
  "44",
  "45",
  "46",
  "47",
  "48",
  "49",
  "50",
];

const colorOptions = [
  "Black",
  "White",
  "Red",
  "Blue",
  "Green",
  "Yellow",
  "Purple",
  "Pink",
  "Orange",
  "Brown",
  "Gray",
  "Silver",
  "Gold",
  "Navy",
  "Maroon",
  "Teal",
  "Cyan",
  "Magenta",
  "Lime",
  "Olive",
  "Indigo",
  "Violet",
  "Coral",
  "Salmon",
  "Turquoise",
  "Lavender",
  "Beige",
  "Cream",
  "Ivory",
  "Charcoal",
  "Burgundy",
  "Emerald",
  "Sapphire",
  "Ruby",
  "Amber",
  "Bronze",
  "Copper",
  "Platinum",
];

export default function VariantManager({
  variants,
  onVariantsChange,
  error,
  quantityOnlyMode = false,
}: VariantManagerProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const [showAddForm, setShowAddForm] = useState(false);
  const [newVariantSize, setNewVariantSize] = useState("");
  const [newVariantColor, setNewVariantColor] = useState("");
  const [newVariantQuantity, setNewVariantQuantity] = useState("");
  const [quantityInputs, setQuantityInputs] = useState<Record<string, string>>(
    {},
  );
  // Keep local input strings in sync with incoming variants
  useEffect(() => {
    const map: Record<string, string> = {};
    variants?.forEach((v) => {
      if (quantityInputs[v.id] === undefined) {
        map[v.id] = v.quantity.toString();
      } else {
        map[v.id] = quantityInputs[v.id];
      }
    });
    setQuantityInputs(map);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variants]);

  // Debug logging
  console.log("VariantManager - Received variants:", variants);
  console.log("VariantManager - Variants length:", variants?.length || 0);

  const handleAddVariant = () => {
    if (quantityOnlyMode) {
      return;
    }
    if (!newVariantSize.trim() && !newVariantColor.trim()) {
      Alert.alert("Error", "Please select at least a size or color");
      return;
    }

    const quantity = parseInt(newVariantQuantity);
    if (isNaN(quantity) || quantity < 0) {
      Alert.alert("Error", "Please enter a valid quantity");
      return;
    }

    // Check if this combination already exists
    const existingVariant = variants.find(
      (variant) =>
        variant.size === newVariantSize && variant.color === newVariantColor,
    );

    if (existingVariant) {
      Alert.alert("Error", "This size-color combination already exists");
      return;
    }

    const newVariant: Variant = {
      id: Date.now().toString(),
      size: newVariantSize.trim() || null,
      color: newVariantColor.trim() || null,
      quantity: quantity,
    };

    onVariantsChange([...variants, newVariant]);
    setNewVariantSize("");
    setNewVariantColor("");
    setNewVariantQuantity("");
    setShowAddForm(false);
  };

  const handleRemoveVariant = (variantId: string) => {
    if (quantityOnlyMode) {
      return;
    }
    Alert.alert(
      "Remove Variant",
      "Are you sure you want to remove this variant?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: () => {
            onVariantsChange(
              variants.filter((variant) => variant.id !== variantId),
            );
          },
        },
      ],
    );
  };

  const handleQuantityChange = (variantId: string, newQuantity: string) => {
    // allow empty input while typing
    setQuantityInputs((prev) => ({ ...prev, [variantId]: newQuantity }));
    const quantity = parseInt(newQuantity, 10);
    if (!isNaN(quantity) && quantity >= 0) {
      onVariantsChange(
        variants.map((variant) =>
          variant.id === variantId ? { ...variant, quantity } : variant,
        ),
      );
    }
  };

  const handleQuantityBlur = (variantId: string) => {
    const current = quantityInputs[variantId];
    if (current === "" || isNaN(parseInt(current, 10))) {
      // normalize to 0 on blur if left empty
      setQuantityInputs((prev) => ({ ...prev, [variantId]: "0" }));
      onVariantsChange(
        variants.map((variant) =>
          variant.id === variantId ? { ...variant, quantity: 0 } : variant,
        ),
      );
    }
  };

  const totalQuantity = variants.reduce(
    (sum, variant) => sum + variant.quantity,
    0,
  );

  const getVariantDisplayName = (variant: Variant) => {
    const parts = [];
    if (variant.size) parts.push(variant.size);
    if (variant.color) parts.push(variant.color);
    return parts.join(" - ") || "No variant";
  };

  return (
    <View style={styles.container}>
      <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
        Size-Color Variants with Quantities
      </Text>

      {/* Current Variants */}
      {variants && variants.length > 0 ? (
        <View style={styles.variantsContainer}>
          {variants.map((variant) => (
            <View
              key={variant.id}
              style={[styles.variantRow, { borderColor: colors.borderColor }]}
            >
              <View style={styles.variantInfo}>
                <Text style={[styles.variantName, { color: colors.darkText }]}>
                  {getVariantDisplayName(variant)}
                </Text>
                <Text
                  style={[
                    styles.variantQuantity,
                    { color: colors.secondaryText },
                  ]}
                >
                  Quantity: {variant.quantity}
                </Text>
              </View>
              <View style={styles.variantActions}>
                <CustomTextInput
                  placeholder="Qty"
                  value={
                    quantityInputs[variant.id] ?? variant.quantity.toString()
                  }
                  onChangeText={(value) =>
                    handleQuantityChange(variant.id, value)
                  }
                  onBlur={() => handleQuantityBlur(variant.id)}
                  keyboardType="numeric"
                  containerStyle={styles.quantityInput}
                />
                {!quantityOnlyMode && (
                  <TouchableOpacity
                    style={[
                      styles.removeButton,
                      { backgroundColor: colors.error },
                    ]}
                    onPress={() => handleRemoveVariant(variant.id)}
                  >
                    <Text
                      style={[
                        styles.removeButtonText,
                        { color: colors.buttonText },
                      ]}
                    >
                      Remove
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          ))}
          <View style={[styles.totalRow, { borderColor: colors.borderColor }]}>
            <Text style={[styles.totalLabel, { color: colors.darkText }]}>
              Total Quantity:
            </Text>
            <Text style={[styles.totalQuantity, { color: colors.primary }]}>
              {totalQuantity}
            </Text>
          </View>
        </View>
      ) : (
        <View style={styles.noVariantsContainer}>
          <Text
            style={[styles.noVariantsText, { color: colors.secondaryText }]}
          >
            No variants added yet. Click "Add Variant" to get started.
          </Text>
        </View>
      )}

      {/* Add New Variant */}
      {!quantityOnlyMode && !showAddForm ? (
        <CustomButton
          title="Add Variant"
          variant="secondary"
          onPress={() => setShowAddForm(true)}
          containerStyle={styles.addButton}
        />
      ) : !quantityOnlyMode && showAddForm ? (
        <View style={[styles.addForm, { borderColor: colors.borderColor }]}>
          <Text style={[styles.addFormTitle, { color: colors.darkText }]}>
            Add New Variant
          </Text>

          {/* Size Selection */}
          <View style={styles.selectionContainer}>
            <Text style={[styles.selectionLabel, { color: colors.darkText }]}>
              Select Size (Optional):
            </Text>
            <View style={styles.optionsGrid}>
              <TouchableOpacity
                style={[
                  styles.optionButton,
                  {
                    backgroundColor:
                      newVariantSize === "" ? colors.primary : colors.gray,
                    borderColor: colors.borderColor,
                  },
                ]}
                onPress={() => setNewVariantSize("")}
              >
                <Text
                  style={[
                    styles.optionText,
                    {
                      color:
                        newVariantSize === ""
                          ? colors.buttonText
                          : colors.darkText,
                    },
                  ]}
                >
                  None
                </Text>
              </TouchableOpacity>
              {sizeOptions.map((option) => (
                <TouchableOpacity
                  key={option}
                  style={[
                    styles.optionButton,
                    {
                      backgroundColor:
                        newVariantSize === option
                          ? colors.primary
                          : colors.gray,
                      borderColor: colors.borderColor,
                    },
                  ]}
                  onPress={() => setNewVariantSize(option)}
                >
                  <Text
                    style={[
                      styles.optionText,
                      {
                        color:
                          newVariantSize === option
                            ? colors.buttonText
                            : colors.darkText,
                      },
                    ]}
                  >
                    {option}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Color Selection */}
          <View style={styles.selectionContainer}>
            <Text style={[styles.selectionLabel, { color: colors.darkText }]}>
              Select Color (Optional):
            </Text>
            <View style={styles.optionsGrid}>
              <TouchableOpacity
                style={[
                  styles.optionButton,
                  {
                    backgroundColor:
                      newVariantColor === "" ? colors.primary : colors.gray,
                    borderColor: colors.borderColor,
                  },
                ]}
                onPress={() => setNewVariantColor("")}
              >
                <Text
                  style={[
                    styles.optionText,
                    {
                      color:
                        newVariantColor === ""
                          ? colors.buttonText
                          : colors.darkText,
                    },
                  ]}
                >
                  None
                </Text>
              </TouchableOpacity>
              {colorOptions.map((option) => (
                <TouchableOpacity
                  key={option}
                  style={[
                    styles.optionButton,
                    {
                      backgroundColor:
                        newVariantColor === option
                          ? colors.primary
                          : colors.gray,
                      borderColor: colors.borderColor,
                    },
                  ]}
                  onPress={() => setNewVariantColor(option)}
                >
                  <Text
                    style={[
                      styles.optionText,
                      {
                        color:
                          newVariantColor === option
                            ? colors.buttonText
                            : colors.darkText,
                      },
                    ]}
                  >
                    {option}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <CustomTextInput
            label="Quantity"
            placeholder="Enter quantity"
            value={newVariantQuantity}
            onChangeText={setNewVariantQuantity}
            keyboardType="numeric"
          />

          <View style={styles.addFormActions}>
            <CustomButton
              title="Cancel"
              variant="secondary"
              onPress={() => {
                setShowAddForm(false);
                setNewVariantSize("");
                setNewVariantColor("");
                setNewVariantQuantity("");
              }}
              containerStyle={styles.cancelButton}
            />
            <CustomButton
              title="Add"
              variant="primary"
              onPress={handleAddVariant}
              containerStyle={styles.confirmButton}
            />
          </View>
        </View>
      ) : null}

      {error && (
        <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: heightToDp(2),
  },
  sectionTitle: {
    fontSize: widthToDp(4.27),
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: heightToDp(1),
  },
  variantsContainer: {
    marginBottom: heightToDp(1.5),
  },
  variantRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: widthToDp(3.2),
    borderWidth: 1,
    borderRadius: 8,
    marginBottom: heightToDp(0.5),
  },
  variantInfo: {
    flex: 1,
  },
  variantName: {
    fontSize: widthToDp(4),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  variantQuantity: {
    fontSize: widthToDp(3.2),
    fontWeight: "400",
    fontFamily: "Poppins",
    marginTop: heightToDp(0.25),
  },
  variantActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: widthToDp(2),
  },
  quantityInput: {
    width: widthToDp(20),
    marginBottom: 0,
  },
  removeButton: {
    paddingHorizontal: widthToDp(3.2),
    paddingVertical: heightToDp(0.75),
    borderRadius: 6,
  },
  removeButtonText: {
    fontSize: widthToDp(3.2),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: widthToDp(3.2),
    borderTopWidth: 1,
    marginTop: heightToDp(0.5),
  },
  totalLabel: {
    fontSize: widthToDp(4),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  totalQuantity: {
    fontSize: widthToDp(4),
    fontWeight: "700",
    fontFamily: "Poppins",
  },
  addButton: {
    marginTop: heightToDp(1),
  },
  addForm: {
    borderWidth: 1,
    borderRadius: 8,
    padding: widthToDp(4),
    marginTop: heightToDp(1),
  },
  addFormTitle: {
    fontSize: widthToDp(4.27),
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: heightToDp(1.5),
  },
  selectionContainer: {
    marginBottom: heightToDp(1.5),
  },
  selectionLabel: {
    fontSize: widthToDp(3.73),
    fontWeight: "500",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.75),
  },
  optionsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: widthToDp(1.6),
  },
  optionButton: {
    paddingHorizontal: widthToDp(3.2),
    paddingVertical: heightToDp(0.75),
    borderRadius: 6,
    borderWidth: 1,
  },
  optionText: {
    fontSize: widthToDp(3.2),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  addFormActions: {
    flexDirection: "row",
    gap: widthToDp(2),
    marginTop: heightToDp(1.5),
  },
  cancelButton: {
    flex: 1,
  },
  confirmButton: {
    flex: 1,
  },
  errorText: {
    fontSize: widthToDp(3.2),
    fontWeight: "400",
    fontFamily: "Poppins",
    marginTop: heightToDp(0.5),
  },
  noVariantsContainer: {
    padding: widthToDp(4),
    alignItems: "center",
    marginBottom: heightToDp(1),
  },
  noVariantsText: {
    fontSize: widthToDp(3.73),
    fontWeight: "400",
    fontFamily: "Poppins",
    textAlign: "center",
  },
});
