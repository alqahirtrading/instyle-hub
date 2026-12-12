import React, { useState } from "react";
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
import { useColorScheme } from "../hooks/useColorScheme";
import { ThemedText } from "./ThemedText";

interface DropdownItem {
  label: string;
  value: string;
}

interface CustomDropdownProps {
  label: string;
  value: string;
  items: DropdownItem[];
  onValueChange: (value: string | null) => void;
  placeholder?: string;
  error?: string;
  containerStyle?: any;
  disabled?: boolean;
  helperText?: string;
}

export default function CustomDropdown({
  label,
  value,
  items,
  onValueChange,
  placeholder = "Select an option",
  error,
  containerStyle,
  disabled = false,
  helperText,
}: CustomDropdownProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  const [isModalVisible, setIsModalVisible] = useState(false);

  // Get selected item label
  const selectedItem = items.find((item) => item.value === value);
  const displayText = selectedItem ? selectedItem.label : placeholder;
  const isPlaceholder = !selectedItem;

  // Handle option selection
  const handleOptionSelect = (selectedValue: string) => {
    onValueChange(selectedValue);
    setIsModalVisible(false);
  };

  // Handle clear selection
  const handleClear = () => {
    onValueChange(null);
    setIsModalVisible(false);
  };

  return (
    <View style={[styles.container, containerStyle]}>
      <ThemedText style={[styles.label, { color: colors.darkText }]}>
        {label}
      </ThemedText>

      {/* Dropdown Button */}
      <TouchableOpacity
        style={[
          styles.dropdownButton,
          {
            backgroundColor: colors.background,
            borderColor: error ? "#FF3B30" : colors.borderColor,
            opacity: disabled ? 0.6 : 1,
          },
        ]}
        onPress={() => !disabled && setIsModalVisible(true)}
        activeOpacity={0.7}
        disabled={disabled}
      >
        <Text
          style={[
            styles.dropdownText,
            {
              color: isPlaceholder
                ? colors.secondaryText
                : colors.darkText,
            },
          ]}
          numberOfLines={1}
        >
          {displayText}
        </Text>
        <Text style={[styles.arrow, { color: colors.secondaryText }]}>▼</Text>
      </TouchableOpacity>

      {/* Error Message */}
      {error && <ThemedText style={styles.errorText}>{error}</ThemedText>}

      {/* Helper Text */}
      {helperText && !error && (
        <ThemedText style={[styles.helperText, { color: colors.secondaryText }]}>
          {helperText}
        </ThemedText>
      )}

      {/* Modal */}
      <Modal
        visible={isModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setIsModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalContent,
              { backgroundColor: colors.background },
            ]}
          >
            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.darkText }]}>
                {label}
              </Text>
              <TouchableOpacity
                onPress={() => setIsModalVisible(false)}
                style={styles.closeButton}
              >
                <Text
                  style={[styles.closeButtonText, { color: colors.primary }]}
                >
                  Done
                </Text>
              </TouchableOpacity>
            </View>

            {/* Clear Button (when value is selected) */}
            {value && (
              <View style={styles.selectionInfo}>
                <View style={styles.selectionInfoSpacer} />
                <TouchableOpacity
                  onPress={handleClear}
                  style={styles.clearButton}
                >
                  <Text
                    style={[styles.clearButtonText, { color: colors.danger }]}
                  >
                    Clear
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Options List */}
            <ScrollView
              style={styles.optionsContainer}
              showsVerticalScrollIndicator={false}
            >
              {items.map((item) => {
                const isSelected = value === item.value;

                return (
                  <TouchableOpacity
                    key={item.value}
                    style={[
                      styles.optionItem,
                      {
                        backgroundColor: isSelected
                          ? colors.primary
                          : colors.background,
                        borderColor: isSelected
                          ? colors.primary
                          : colors.borderColor,
                      },
                    ]}
                    onPress={() => handleOptionSelect(item.value)}
                  >
                    <View style={styles.optionContent}>
                      <View
                        style={[
                          styles.checkbox,
                          {
                            backgroundColor: isSelected
                              ? colors.buttonText
                              : colors.background,
                            borderColor: isSelected
                              ? colors.buttonText
                              : colors.borderColor,
                          },
                        ]}
                      >
                        {isSelected && (
                          <Text
                            style={[
                              styles.checkmark,
                              { color: colors.primary },
                            ]}
                          >
                            ✓
                          </Text>
                        )}
                      </View>
                      <Text
                        style={[
                          styles.optionText,
                          {
                            color: isSelected
                              ? colors.buttonText
                              : colors.darkText,
                          },
                        ]}
                      >
                        {item.label}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: heightToDp(3),
  },
  label: {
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
  arrow: {
    fontSize: widthToDp(3.2),
    marginLeft: widthToDp(2.67),
  },
  errorText: {
    fontSize: widthToDp(3.73),
    fontWeight: "400",
    fontFamily: "Poppins",
    color: "#FF3B30",
    marginTop: widthToDp(0.53),
  },
  helperText: {
    fontSize: widthToDp(3.2),
    fontWeight: "400",
    fontFamily: "Poppins",
    marginTop: widthToDp(0.8),
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    borderTopLeftRadius: widthToDp(4),
    borderTopRightRadius: widthToDp(4),
    maxHeight: "80%",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: widthToDp(4),
    paddingVertical: heightToDp(2.5),
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0, 0, 0, 0.1)",
  },
  modalTitle: {
    fontSize: widthToDp(4.8),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  closeButton: {
    paddingHorizontal: widthToDp(2.67),
    paddingVertical: heightToDp(1),
  },
  closeButtonText: {
    fontSize: widthToDp(4),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  selectionInfo: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    paddingHorizontal: widthToDp(4),
    paddingVertical: heightToDp(1.5),
  },
  selectionInfoSpacer: {
    flex: 1,
  },
  clearButton: {
    paddingHorizontal: widthToDp(2),
    paddingVertical: heightToDp(0.5),
  },
  clearButtonText: {
    fontSize: widthToDp(3.47),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  optionsContainer: {
    maxHeight: heightToDp(50),
  },
  optionItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: widthToDp(4),
    paddingVertical: heightToDp(2.5),
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0, 0, 0, 0.05)",
  },
  optionContent: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  checkbox: {
    width: widthToDp(5.33),
    height: widthToDp(5.33),
    borderRadius: widthToDp(1.33),
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    marginRight: widthToDp(3.2),
  },
  checkmark: {
    fontSize: widthToDp(3.2),
    fontWeight: "bold",
  },
  optionText: {
    fontSize: widthToDp(4),
    fontFamily: "Poppins",
    flex: 1,
  },
});
