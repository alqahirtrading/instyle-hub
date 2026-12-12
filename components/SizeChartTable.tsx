import React, { useState, useEffect } from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { useColorScheme } from "../hooks/useColorScheme";
import CustomButton from "./ui/CustomButton";
import CustomTextInput from "./ui/CustomTextInput";

interface SizeChartData {
  columns: string[];
  rows: Array<Record<string, string>>;
}

interface SizeChartTableProps {
  data?: SizeChartData;
  onChange: (data: SizeChartData) => void;
  error?: string;
  disabled?: boolean;
}

const DEFAULT_COLUMNS = ["Size", "Chest", "Waist", "Length", "Sleeve", "Shoulder"];

export default function SizeChartTable({
  data,
  onChange,
  error,
  disabled = false,
}: SizeChartTableProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  const [columns, setColumns] = useState<string[]>(
    data?.columns || [...DEFAULT_COLUMNS]
  );
  const [rows, setRows] = useState<Array<Record<string, string>>>(
    data?.rows || []
  );
  const [newColumnName, setNewColumnName] = useState("");

  useEffect(() => {
    if (data) {
      setColumns(data.columns || [...DEFAULT_COLUMNS]);
      setRows(data.rows || []);
    }
  }, [data]);

  const handleAddRow = () => {
    if (disabled) return;
    const newRow: Record<string, string> = {};
    columns.forEach((col) => {
      newRow[col] = "";
    });
    setRows([...rows, newRow]);
    onChange({ columns, rows: [...rows, newRow] });
  };

  const handleRemoveRow = (index: number) => {
    if (disabled) return;
    const newRows = rows.filter((_, i) => i !== index);
    setRows(newRows);
    onChange({ columns, rows: newRows });
  };

  const handleAddColumn = () => {
    if (disabled) return;
    if (!newColumnName.trim()) {
      Alert.alert("Error", "Please enter a column name");
      return;
    }
    if (columns.includes(newColumnName.trim())) {
      Alert.alert("Error", "Column already exists");
      return;
    }
    const newColumn = newColumnName.trim();
    const updatedColumns = [...columns, newColumn];
    const updatedRows = rows.map((row) => ({
      ...row,
      [newColumn]: "",
    }));
    setColumns(updatedColumns);
    setRows(updatedRows);
    setNewColumnName("");
    onChange({ columns: updatedColumns, rows: updatedRows });
  };

  const handleRemoveColumn = (columnName: string) => {
    if (disabled) return;
    if (columns.length <= 1) {
      Alert.alert("Error", "At least one column is required");
      return;
    }
    const updatedColumns = columns.filter((col) => col !== columnName);
    const updatedRows = rows.map((row) => {
      const newRow = { ...row };
      delete newRow[columnName];
      return newRow;
    });
    setColumns(updatedColumns);
    setRows(updatedRows);
    onChange({ columns: updatedColumns, rows: updatedRows });
  };

  const handleCellChange = (
    rowIndex: number,
    columnName: string,
    value: string
  ) => {
    if (disabled) return;
    const updatedRows = rows.map((row, index) => {
      if (index === rowIndex) {
        return { ...row, [columnName]: value };
      }
      return row;
    });
    setRows(updatedRows);
    onChange({ columns, rows: updatedRows });
  };

  return (
    <View style={styles.container}>
      <Text style={[styles.label, { color: colors.darkText }]}>
        Size Chart Table
      </Text>

      {/* Add Column Section */}
      <View style={styles.addColumnContainer}>
        <CustomTextInput
          placeholder="Add new column (e.g., Hip, Inseam)"
          value={newColumnName}
          onChangeText={setNewColumnName}
          containerStyle={styles.columnInput}
          disable={disabled}
        />
        <CustomButton
          title="Add Column"
          variant="secondary"
          onPress={handleAddColumn}
          containerStyle={styles.addColumnButton}
          disabled={disabled}
        />
      </View>

      {/* Table */}
      <ScrollView horizontal showsHorizontalScrollIndicator={true}>
        <View style={styles.tableContainer}>
          {/* Header Row */}
          <View style={[styles.tableRow, styles.headerRow]}>
            {columns.map((column, colIndex) => (
              <View
                key={column}
                style={[
                  styles.tableCell,
                  styles.headerCell,
                  { backgroundColor: colors.primary + "20" },
                ]}
              >
                <Text
                  style={[styles.headerText, { color: colors.primary }]}
                  numberOfLines={1}
                >
                  {column}
                </Text>
                {columns.length > 1 && (
                  <TouchableOpacity
                    style={styles.removeColumnButton}
                    onPress={() => handleRemoveColumn(column)}
                    disabled={disabled}
                  >
                    <Text style={[styles.removeButtonText, { color: colors.danger }]}>
                      ×
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}
            <View style={[styles.tableCell, styles.headerCell]}>
              <Text style={[styles.headerText, { color: colors.primary }]}>
                Actions
              </Text>
            </View>
          </View>

          {/* Data Rows */}
          {rows.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
                No sizes added yet. Click "Add Row" to get started.
              </Text>
            </View>
          ) : (
            rows.map((row, rowIndex) => (
              <View
                key={rowIndex}
                style={[
                  styles.tableRow,
                  { borderColor: colors.borderColor },
                ]}
              >
                {columns.map((column) => (
                  <View
                    key={column}
                    style={[
                      styles.tableCell,
                      { borderColor: colors.borderColor },
                    ]}
                  >
                    <TextInput
                      style={[
                        styles.cellInput,
                        {
                          color: colors.darkText,
                          borderColor: colors.borderColor,
                        },
                      ]}
                      value={row[column] || ""}
                      onChangeText={(value) =>
                        handleCellChange(rowIndex, column, value)
                      }
                      placeholder={`Enter ${column.toLowerCase()}`}
                      placeholderTextColor={colors.placeholderText}
                    />
                  </View>
                ))}
                <View
                  style={[
                    styles.tableCell,
                    styles.actionCell,
                    { borderColor: colors.borderColor },
                  ]}
                >
                  <TouchableOpacity
                    style={[styles.removeRowButton, { backgroundColor: colors.danger }]}
                    onPress={() => handleRemoveRow(rowIndex)}
                  >
                    <Text
                      style={[styles.removeButtonText, { color: colors.buttonText }]}
                    >
                      Remove
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      {/* Add Row Button */}
      <CustomButton
        title="Add Row"
        variant="secondary"
        onPress={handleAddRow}
        containerStyle={styles.addRowButton}
        disabled={disabled}
      />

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
  label: {
    fontSize: widthToDp(4.27),
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: heightToDp(1),
  },
  addColumnContainer: {
    flexDirection: "row",
    gap: widthToDp(2),
    marginBottom: heightToDp(1.5),
  },
  columnInput: {
    flex: 1,
  },
  addColumnButton: {
    width: widthToDp(32),
  },
  tableContainer: {
    borderWidth: 1,
    borderColor: "#E0E0E0",
    borderRadius: 8,
    marginBottom: heightToDp(1),
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
  },
  headerRow: {
    backgroundColor: "#F5F5F5",
  },
  tableCell: {
    minWidth: widthToDp(24),
    padding: widthToDp(2),
    borderRightWidth: 1,
    justifyContent: "center",
  },
  headerCell: {
    paddingVertical: heightToDp(1),
    position: "relative",
  },
  headerText: {
    fontSize: widthToDp(3.73),
    fontWeight: "600",
    fontFamily: "Poppins",
    textAlign: "center",
  },
  cellInput: {
    fontSize: widthToDp(3.47),
    fontFamily: "Poppins",
    padding: widthToDp(1.5),
    borderWidth: 1,
    borderRadius: 4,
    textAlign: "center",
  },
  actionCell: {
    minWidth: widthToDp(20),
  },
  removeRowButton: {
    paddingVertical: heightToDp(0.5),
    paddingHorizontal: widthToDp(2),
    borderRadius: 4,
    alignItems: "center",
  },
  removeColumnButton: {
    position: "absolute",
    top: 2,
    right: 2,
    width: widthToDp(5),
    height: widthToDp(5),
    alignItems: "center",
    justifyContent: "center",
  },
  removeButtonText: {
    fontSize: widthToDp(4.8),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  addRowButton: {
    marginTop: heightToDp(1),
  },
  emptyState: {
    padding: widthToDp(4),
    alignItems: "center",
  },
  emptyText: {
    fontSize: widthToDp(3.73),
    fontFamily: "Poppins",
    textAlign: "center",
  },
  errorText: {
    fontSize: widthToDp(3.2),
    fontFamily: "Poppins",
    marginTop: heightToDp(0.5),
  },
});

