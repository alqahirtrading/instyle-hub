import DateTimePicker from "@react-native-community/datetimepicker";
import React, { useEffect, useState } from "react";
import {
  Modal,
  Platform,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { ThemedText } from "./ThemedText";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { useColorScheme } from "../hooks/useColorScheme";

interface DateRangePickerProps {
  visible: boolean;
  startDate: Date;
  endDate: Date;
  onApply: (startDate: Date, endDate: Date) => void;
  onCancel: () => void;
}

export default function DateRangePicker({
  visible,
  startDate,
  endDate,
  onApply,
  onCancel,
}: DateRangePickerProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  const [localStartDate, setLocalStartDate] = useState(startDate);
  const [localEndDate, setLocalEndDate] = useState(endDate);
  const [pickingStartDate, setPickingStartDate] = useState(false);
  const [pickingEndDate, setPickingEndDate] = useState(false);

  // Sync local state when props change (e.g., when modal opens)
  useEffect(() => {
    if (visible) {
      setLocalStartDate(startDate);
      setLocalEndDate(endDate);
      setPickingStartDate(false);
      setPickingEndDate(false);
    }
  }, [visible, startDate, endDate]);

  const formatDate = (date: Date): string => {
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const handleStartDateChange = (event: any, selectedDate?: Date) => {
    if (Platform.OS === "android") {
      setPickingStartDate(false);
      if (event.type === "set" && selectedDate) {
        setLocalStartDate(selectedDate);
      }
    } else {
      if (selectedDate) {
        setLocalStartDate(selectedDate);
      }
    }
  };

  const handleEndDateChange = (event: any, selectedDate?: Date) => {
    if (Platform.OS === "android") {
      setPickingEndDate(false);
      if (event.type === "set" && selectedDate) {
        setLocalEndDate(selectedDate);
      }
    } else {
      if (selectedDate) {
        setLocalEndDate(selectedDate);
      }
    }
  };

  const handleApply = () => {
    onApply(localStartDate, localEndDate);
  };

  const handleCancel = () => {
    setLocalStartDate(startDate);
    setLocalEndDate(endDate);
    setPickingStartDate(false);
    setPickingEndDate(false);
    onCancel();
  };

  const renderDatePicker = (
    date: Date,
    onChange: (event: any, selectedDate?: Date) => void,
    minimumDate?: Date,
    maximumDate?: Date
  ) => {
    if (Platform.OS === "ios") {
      return (
        <DateTimePicker
          value={date}
          mode="date"
          display="spinner"
          onChange={onChange}
          minimumDate={minimumDate}
          maximumDate={maximumDate}
        />
      );
    } else {
      return (
        <DateTimePicker
          value={date}
          mode="date"
          display="default"
          onChange={onChange}
          minimumDate={minimumDate}
          maximumDate={maximumDate}
        />
      );
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleCancel}
    >
      <View style={styles.overlay}>
        <View
          style={[
            styles.container,
            { backgroundColor: colors.background },
          ]}
        >
          <View style={styles.header}>
            <TouchableOpacity onPress={handleCancel}>
              <ThemedText
                style={[styles.button, { color: colors.primary }]}
              >
                Cancel
              </ThemedText>
            </TouchableOpacity>
            <ThemedText
              style={[styles.title, { color: colors.darkText }]}
            >
              Select Date Range
            </ThemedText>
            <TouchableOpacity onPress={handleApply}>
              <ThemedText
                style={[styles.button, { color: colors.primary }]}
              >
                Apply
              </ThemedText>
            </TouchableOpacity>
          </View>

          <View style={styles.content}>
            <View style={styles.dateSection}>
              <ThemedText
                style={[styles.label, { color: colors.secondaryText }]}
              >
                Start Date
              </ThemedText>
              {Platform.OS === "ios" ? (
                <View style={styles.dateDisplay}>
                  <ThemedText
                    style={[styles.dateText, { color: colors.darkText }]}
                  >
                    {formatDate(localStartDate)}
                  </ThemedText>
                </View>
              ) : (
                <TouchableOpacity
                  style={[
                    styles.dateButton,
                    { borderColor: colors.borderColor },
                  ]}
                  onPress={() => setPickingStartDate(true)}
                >
                  <ThemedText
                    style={[styles.dateText, { color: colors.darkText }]}
                  >
                    {formatDate(localStartDate)}
                  </ThemedText>
                </TouchableOpacity>
              )}
              {Platform.OS === "ios" ? (
                renderDatePicker(
                  localStartDate,
                  handleStartDateChange,
                  undefined,
                  localEndDate
                )
              ) : (
                pickingStartDate &&
                renderDatePicker(
                  localStartDate,
                  handleStartDateChange,
                  undefined,
                  localEndDate
                )
              )}
            </View>

            <View style={styles.dateSection}>
              <ThemedText
                style={[styles.label, { color: colors.secondaryText }]}
              >
                End Date
              </ThemedText>
              {Platform.OS === "ios" ? (
                <View style={styles.dateDisplay}>
                  <ThemedText
                    style={[styles.dateText, { color: colors.darkText }]}
                  >
                    {formatDate(localEndDate)}
                  </ThemedText>
                </View>
              ) : (
                <TouchableOpacity
                  style={[
                    styles.dateButton,
                    { borderColor: colors.borderColor },
                  ]}
                  onPress={() => setPickingEndDate(true)}
                >
                  <ThemedText
                    style={[styles.dateText, { color: colors.darkText }]}
                  >
                    {formatDate(localEndDate)}
                  </ThemedText>
                </TouchableOpacity>
              )}
              {Platform.OS === "ios" ? (
                renderDatePicker(
                  localEndDate,
                  handleEndDateChange,
                  localStartDate,
                  new Date()
                )
              ) : (
                pickingEndDate &&
                renderDatePicker(
                  localEndDate,
                  handleEndDateChange,
                  localStartDate,
                  new Date()
                )
              )}
            </View>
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
    justifyContent: "center",
    alignItems: "center",
  },
  container: {
    width: "90%",
    maxWidth: widthToDp(90),
    borderRadius: widthToDp(3.2),
    padding: widthToDp(4),
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: heightToDp(2),
  },
  title: {
    fontSize: widthToDp(4.8),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  button: {
    fontSize: widthToDp(4),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  content: {
    gap: heightToDp(3),
  },
  dateSection: {
    gap: heightToDp(1),
  },
  label: {
    fontSize: widthToDp(3.47),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  dateDisplay: {
    paddingVertical: heightToDp(1),
  },
  dateButton: {
    padding: widthToDp(3),
    borderRadius: widthToDp(2),
    borderWidth: 1,
  },
  dateText: {
    fontSize: widthToDp(4),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
});

