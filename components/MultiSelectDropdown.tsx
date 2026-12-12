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

interface Option {
  id: string;
  label: string;
  value: string;
}

interface MultiSelectDropdownProps {
  label: string;
  placeholder: string;
  options: Option[];
  selectedValues: string[];
  onSelectionChange: (selectedValues: string[]) => void;
  error?: string;
  disabled?: boolean;
}

export default function MultiSelectDropdown({
  label,
  placeholder,
  options,
  selectedValues,
  onSelectionChange,
  error,
  disabled = false,
}: MultiSelectDropdownProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const [isModalVisible, setIsModalVisible] = useState(false);

  const handleOptionToggle = (value: string) => {
    if (disabled) {
      return;
    }
    const newSelectedValues = selectedValues.includes(value)
      ? selectedValues.filter((v) => v !== value)
      : [...selectedValues, value];

    onSelectionChange(newSelectedValues);
  };

  const getSelectedLabels = () => {
    if (selectedValues.length === 0) {
      return placeholder;
    }
    if (selectedValues.length === 1) {
      const option = options.find((opt) => opt.value === selectedValues[0]);
      return option?.label || selectedValues[0];
    }
    return `${selectedValues.length} items selected`;
  };

  const getDisplayText = () => {
    const selectedLabels = getSelectedLabels();
    return selectedLabels === placeholder ? selectedLabels : selectedLabels;
  };

  const getSelectedPreview = () => {
    if (selectedValues.length === 0) {
      return placeholder;
    }
    if (selectedValues.length === 1) {
      const option = options.find((opt) => opt.value === selectedValues[0]);
      return option?.label || selectedValues[0];
    }
    // Show first 2 selected items + count
    const firstTwo = selectedValues
      .slice(0, 2)
      .map((value) => {
        const option = options.find((opt) => opt.value === value);
        return option?.label || value;
      })
      .join(", ");

    if (selectedValues.length === 2) {
      return firstTwo;
    }
    return `${firstTwo} +${selectedValues.length - 2} more`;
  };

  return (
    <View style={styles.container}>
      {/* Label */}
      <Text style={[styles.label, { color: colors.darkText }]}>{label}</Text>

      {/* Dropdown Button */}
      <TouchableOpacity
        style={[
          styles.dropdownButton,
          {
            backgroundColor: colors.background,
            borderColor: error ? colors.danger : colors.borderColor,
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
              color:
                getSelectedPreview() === placeholder
                  ? colors.secondaryText
                  : colors.darkText,
            },
          ]}
          numberOfLines={1}
        >
          {getSelectedPreview()}
        </Text>

        {/* Selection Badge */}
        {selectedValues.length > 0 && (
          <View
            style={[styles.selectionBadge, { backgroundColor: colors.primary }]}
          >
            <Text
              style={[styles.selectionBadgeText, { color: colors.buttonText }]}
            >
              {selectedValues.length}
            </Text>
          </View>
        )}

        <Text style={[styles.arrow, { color: colors.secondaryText }]}>▼</Text>
      </TouchableOpacity>

      {/* Error Message */}
      {error && (
        <Text style={[styles.errorText, { color: colors.danger }]}>
          {error}
        </Text>
      )}

      {/* Selected Values Display */}
      {selectedValues.length > 0 && (
        <View style={styles.selectedValuesContainer}>
          <Text
            style={[
              styles.selectedValuesLabel,
              { color: colors.secondaryText },
            ]}
          >
            Selected:
          </Text>
          <View style={styles.selectedValuesList}>
            {selectedValues.map((value) => {
              const option = options.find((opt) => opt.value === value);
              return (
                <View
                  key={value}
                  style={[
                    styles.selectedValueChip,
                    { backgroundColor: colors.primary },
                  ]}
                >
                  <Text
                    style={[
                      styles.selectedValueText,
                      { color: colors.buttonText },
                    ]}
                  >
                    {option?.label || value}
                  </Text>
                  <TouchableOpacity
                    onPress={() => handleOptionToggle(value)}
                    style={styles.removeButton}
                  >
                    <Text
                      style={[
                        styles.removeButtonText,
                        { color: colors.buttonText },
                      ]}
                    >
                      ×
                    </Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        </View>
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

            {/* Selection Info */}
            <View style={styles.selectionInfo}>
              <Text
                style={[
                  styles.selectionInfoText,
                  { color: colors.secondaryText },
                ]}
              >
                Select items
              </Text>
              {selectedValues.length > 0 && (
                <TouchableOpacity
                  onPress={() => !disabled && onSelectionChange([])}
                  style={styles.clearButton}
                >
                  <Text
                    style={[styles.clearButtonText, { color: colors.danger }]}
                  >
                    Clear All
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Options List */}
            <ScrollView
              style={styles.optionsContainer}
              showsVerticalScrollIndicator={false}
            >
              {options.map((option) => {
                const isSelected = selectedValues.includes(option.value);

                return (
                  <TouchableOpacity
                    key={option.value}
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
                    onPress={() => handleOptionToggle(option.value)}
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
                        {option.label}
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
    marginBottom: heightToDp(2),
  },
  label: {
    fontSize: widthToDp(3.73), // 14px
    fontWeight: "600",
    marginBottom: heightToDp(1), // 8px
    fontFamily: "Poppins",
  },
  dropdownButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: widthToDp(4), // 15px
    paddingVertical: heightToDp(2.5), // 20px
    borderWidth: 1,
    borderRadius: widthToDp(2.67), // 10px
    minHeight: heightToDp(6.25), // 50px
  },
  dropdownText: {
    flex: 1,
    fontSize: widthToDp(4), // 15px
    fontFamily: "Poppins",
  },
  arrow: {
    fontSize: widthToDp(3.2), // 12px
    marginLeft: widthToDp(2.67), // 10px
  },
  errorText: {
    fontSize: widthToDp(3.2), // 12px
    marginTop: heightToDp(0.5), // 4px
    fontFamily: "Poppins",
  },
  infoText: {
    fontSize: widthToDp(3.2), // 12px
    marginTop: heightToDp(0.5), // 4px
    fontFamily: "Poppins",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    borderTopLeftRadius: widthToDp(4), // 15px
    borderTopRightRadius: widthToDp(4), // 15px
    maxHeight: "80%",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: widthToDp(4), // 15px
    paddingVertical: heightToDp(2.5), // 20px
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0, 0, 0, 0.1)",
  },
  modalTitle: {
    fontSize: widthToDp(4.8), // 18px
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  closeButton: {
    paddingHorizontal: widthToDp(2.67), // 10px
    paddingVertical: heightToDp(1), // 8px
  },
  closeButtonText: {
    fontSize: widthToDp(4), // 15px
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  selectionInfo: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: widthToDp(4), // 15px
    paddingVertical: heightToDp(1.5), // 12px
  },
  selectionInfoText: {
    fontSize: widthToDp(3.47), // 13px
    fontFamily: "Poppins",
  },
  clearButton: {
    paddingHorizontal: widthToDp(2), // 8px
    paddingVertical: heightToDp(0.5), // 4px
  },
  clearButtonText: {
    fontSize: widthToDp(3.47), // 13px
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  optionsContainer: {
    maxHeight: heightToDp(50), // 400px
  },
  optionItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: widthToDp(4), // 15px
    paddingVertical: heightToDp(2.5), // 20px
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0, 0, 0, 0.05)",
  },
  optionContent: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  checkbox: {
    width: widthToDp(5.33), // 20px
    height: widthToDp(5.33), // 20px
    borderRadius: widthToDp(1.33), // 5px
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    marginRight: widthToDp(3.2), // 12px
  },
  checkmark: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "bold",
  },
  optionText: {
    fontSize: widthToDp(4), // 15px
    fontFamily: "Poppins",
    flex: 1,
  },
  selectedValuesContainer: {
    paddingVertical: heightToDp(1.5),
    borderTopWidth: 1,
    borderTopColor: "rgba(0, 0, 0, 0.05)",
  },
  selectedValuesLabel: {
    fontSize: widthToDp(3.47),
    fontWeight: "600",
    marginBottom: heightToDp(0.5),
    fontFamily: "Poppins",
  },
  selectedValuesList: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: widthToDp(1),
  },
  selectedValueChip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: widthToDp(2),
    paddingVertical: heightToDp(0.5),
    borderRadius: widthToDp(1.33),
    borderWidth: 1,
    borderColor: "transparent",
  },
  selectedValueText: {
    fontSize: widthToDp(3.47),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  removeButton: {
    paddingHorizontal: widthToDp(0.5),
    paddingVertical: heightToDp(0.5),
  },
  removeButtonText: {
    fontSize: widthToDp(3.2),
    fontWeight: "bold",
  },
  selectionBadge: {
    position: "absolute",
    top: heightToDp(1), // 8px
    right: widthToDp(2), // 8px
    borderRadius: widthToDp(1.33), // 5px
    paddingHorizontal: widthToDp(1),
    paddingVertical: heightToDp(0.5),
  },
  selectionBadgeText: {
    fontSize: widthToDp(2.67), // 10px
    fontWeight: "600",
    fontFamily: "Poppins",
  },
});
