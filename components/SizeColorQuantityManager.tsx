import React, { useState } from "react";
import { Alert, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { useColorScheme } from "../hooks/useColorScheme";
import CustomButton from "./ui/CustomButton";
import CustomTextInput from "./ui/CustomTextInput";

interface SizeColorItem {
  id: string;
  name: string;
  quantity: number;
}

interface SizeColorQuantityManagerProps {
  type: "sizes" | "colors";
  items: SizeColorItem[];
  onItemsChange: (items: SizeColorItem[]) => void;
  error?: string;
}

// Predefined options
const sizeOptions = [
  "XS",
  "S",
  "M",
  "L",
  "XL",
  "XXL",
  "XXXL",
  "2",
  "4",
  "6",
  "8",
  "10",
  "12",
  "14",
  "16",
  "18",
  "20",
  "22",
  "24",
  "26",
  "28",
  "30",
  "32",
  "34",
  "36",
  "38",
  "40",
  "42",
  "44",
  "46",
  "48",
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

export default function SizeColorQuantityManager({
  type,
  items,
  onItemsChange,
  error,
}: SizeColorQuantityManagerProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const [showAddForm, setShowAddForm] = useState(false);
  const [newItemName, setNewItemName] = useState("");
  const [newItemQuantity, setNewItemQuantity] = useState("");

  const options = type === "sizes" ? sizeOptions : colorOptions;
  const availableOptions = options.filter(
    (option) => !items.find((item) => item.name === option)
  );

  const handleAddItem = () => {
    if (!newItemName.trim()) {
      Alert.alert(
        "Error",
        `Please select a ${type === "sizes" ? "size" : "color"}`
      );
      return;
    }

    const quantity = parseInt(newItemQuantity);
    if (isNaN(quantity) || quantity < 0) {
      Alert.alert("Error", "Please enter a valid quantity");
      return;
    }

    const newItem: SizeColorItem = {
      id: Date.now().toString(),
      name: newItemName,
      quantity: quantity,
    };

    onItemsChange([...items, newItem]);
    setNewItemName("");
    setNewItemQuantity("");
    setShowAddForm(false);
  };

  const handleRemoveItem = (itemId: string) => {
    Alert.alert(
      "Remove Item",
      `Are you sure you want to remove this ${
        type === "sizes" ? "size" : "color"
      }?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: () => {
            onItemsChange(items.filter((item) => item.id !== itemId));
          },
        },
      ]
    );
  };

  const handleQuantityChange = (itemId: string, newQuantity: string) => {
    const quantity = parseInt(newQuantity);
    if (isNaN(quantity) || quantity < 0) return;

    onItemsChange(
      items.map((item) => (item.id === itemId ? { ...item, quantity } : item))
    );
  };

  const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <View style={styles.container}>
      <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
        {type === "sizes" ? "Sizes" : "Colors"} with Quantities
      </Text>

      {/* Current Items */}
      {items.length > 0 && (
        <View style={styles.itemsContainer}>
          {items.map((item) => (
            <View
              key={item.id}
              style={[styles.itemRow, { borderColor: colors.borderColor }]}
            >
              <View style={styles.itemInfo}>
                <Text style={[styles.itemName, { color: colors.darkText }]}>
                  {item.name}
                </Text>
                <Text
                  style={[styles.itemQuantity, { color: colors.secondaryText }]}
                >
                  Quantity: {item.quantity}
                </Text>
              </View>
              <View style={styles.itemActions}>
                <CustomTextInput
                  placeholder="Qty"
                  value={item.quantity.toString()}
                  onChangeText={(value) => handleQuantityChange(item.id, value)}
                  keyboardType="numeric"
                  containerStyle={styles.quantityInput}
                />
                <TouchableOpacity
                  style={[
                    styles.removeButton,
                    { backgroundColor: colors.error },
                  ]}
                  onPress={() => handleRemoveItem(item.id)}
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
      )}

      {/* Add New Item */}
      {!showAddForm ? (
        <CustomButton
          title={`Add ${type === "sizes" ? "Size" : "Color"}`}
          variant="secondary"
          onPress={() => setShowAddForm(true)}
          containerStyle={styles.addButton}
        />
      ) : (
        <View style={[styles.addForm, { borderColor: colors.borderColor }]}>
          <Text style={[styles.addFormTitle, { color: colors.darkText }]}>
            Add New {type === "sizes" ? "Size" : "Color"}
          </Text>

          {/* Dropdown for selecting size/color */}
          <View style={styles.dropdownContainer}>
            <Text style={[styles.dropdownLabel, { color: colors.darkText }]}>
              Select {type === "sizes" ? "Size" : "Color"}:
            </Text>
            <View style={styles.optionsGrid}>
              {availableOptions.map((option) => (
                <TouchableOpacity
                  key={option}
                  style={[
                    styles.optionButton,
                    {
                      backgroundColor:
                        newItemName === option ? colors.primary : colors.gray,
                      borderColor: colors.borderColor,
                    },
                  ]}
                  onPress={() => setNewItemName(option)}
                >
                  <Text
                    style={[
                      styles.optionText,
                      {
                        color:
                          newItemName === option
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
            value={newItemQuantity}
            onChangeText={setNewItemQuantity}
            keyboardType="numeric"
          />

          <View style={styles.addFormActions}>
            <CustomButton
              title="Cancel"
              variant="secondary"
              onPress={() => {
                setShowAddForm(false);
                setNewItemName("");
                setNewItemQuantity("");
              }}
              containerStyle={styles.cancelButton}
            />
            <CustomButton
              title="Add"
              variant="primary"
              onPress={handleAddItem}
              containerStyle={styles.confirmButton}
            />
          </View>
        </View>
      )}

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
  itemsContainer: {
    marginBottom: heightToDp(1.5),
  },
  itemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: widthToDp(3.2),
    borderWidth: 1,
    borderRadius: 8,
    marginBottom: heightToDp(0.5),
  },
  itemInfo: {
    flex: 1,
  },
  itemName: {
    fontSize: widthToDp(4),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  itemQuantity: {
    fontSize: widthToDp(3.2),
    fontWeight: "400",
    fontFamily: "Poppins",
    marginTop: heightToDp(0.25),
  },
  itemActions: {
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
  dropdownContainer: {
    marginBottom: heightToDp(1.5),
  },
  dropdownLabel: {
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
});
