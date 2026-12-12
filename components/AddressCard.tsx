import { Colors } from "@/constants/Colors";
import { heightToDp, widthToDp } from "@/constants/Responsive";
import { useColorScheme } from "@/hooks/useColorScheme";
import { Ionicons } from "@expo/vector-icons";
import React, { memo } from "react";
import {
  GestureResponderEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

interface AddressCardProps {
  address: {
    id: string;
    name: string;
    full_address: string;
    is_default: boolean;
  };
  isSelected: boolean;
  onPress: () => void;
  onDelete?: () => void;
  showDeleteButton?: boolean;
}

export const AddressCard: React.FC<AddressCardProps> = memo(({
  address,
  isSelected,
  onPress,
  onDelete,
  showDeleteButton = false,
}) => {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  const handleDelete = (e: GestureResponderEvent) => {
    e.stopPropagation();
    onDelete?.();
  };

  return (
    <Pressable
      style={({ pressed }) => [
        styles.container,
        {
          borderColor: isSelected ? colors.primary : colors.lightGray,
          backgroundColor: colors.background,
          opacity: pressed ? 0.92 : 1,
        },
      ]}
      onPress={onPress}
      unstable_pressDelay={0}
    >
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={[styles.name, { color: colors.text }]}>
            {address.name}
          </Text>
          <View style={styles.headerRight}>
            {address.is_default && (
              <View
                style={[
                  styles.defaultBadge,
                  { backgroundColor: colors.accent },
                ]}
              >
                <Text
                  style={[styles.defaultText, { color: colors.buttonText }]}
                >
                  Default
                </Text>
              </View>
            )}
            {showDeleteButton && onDelete && (
              <Pressable
                style={styles.deleteButton}
                onPress={handleDelete}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                unstable_pressDelay={0}
              >
                <Ionicons
                  name="trash-outline"
                  size={widthToDp(4.5)}
                  color={colors.error}
                />
              </Pressable>
            )}
          </View>
        </View>
        <Text style={[styles.addressText, { color: colors.secondaryText }]}>
          {address.full_address}
        </Text>
      </View>
    </Pressable>
  );
}, (prevProps, nextProps) => {
  // Custom comparison function for React.memo
  return (
    prevProps.address.id === nextProps.address.id &&
    prevProps.address.name === nextProps.address.name &&
    prevProps.address.full_address === nextProps.address.full_address &&
    prevProps.address.is_default === nextProps.address.is_default &&
    prevProps.isSelected === nextProps.isSelected &&
    prevProps.showDeleteButton === nextProps.showDeleteButton
  );
});

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderRadius: 8,
    padding: widthToDp(4),
    marginBottom: heightToDp(2),
  },
  content: {
    gap: heightToDp(1),
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: widthToDp(2),
  },
  name: {
    fontSize: widthToDp(4),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  addressText: {
    fontSize: widthToDp(3.5),
    fontFamily: "Poppins",
  },
  defaultBadge: {
    paddingHorizontal: widthToDp(2),
    paddingVertical: heightToDp(0.5),
    borderRadius: 4,
  },
  defaultText: {
    fontSize: widthToDp(2.5),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  deleteButton: {
    padding: widthToDp(1),
  },
});
