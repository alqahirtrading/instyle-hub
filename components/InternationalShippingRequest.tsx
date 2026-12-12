import { Colors } from "@/constants/Colors";
import { useColorScheme } from "@/hooks/useColorScheme";
import React, { useState } from "react";
import {
  Alert,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

interface InternationalShippingRequestProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (request: {
    customerName: string;
    email: string;
    phone: string;
    address: string;
    orderValue: number;
    items: string[];
  }) => void;
  orderValue: number;
  cartItems: Array<{
    product: { name: string };
    quantity: number;
  }>;
}

export default function InternationalShippingRequest({
  visible,
  onClose,
  onSubmit,
  orderValue,
  cartItems,
}: InternationalShippingRequestProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  const [formData, setFormData] = useState({
    customerName: "",
    email: "",
    phone: "",
    address: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    // Validate form
    if (!formData.customerName.trim()) {
      Alert.alert("Error", "Please enter your name");
      return;
    }
    if (!formData.email.trim() || !formData.email.includes("@")) {
      Alert.alert("Error", "Please enter a valid email address");
      return;
    }
    if (!formData.phone.trim()) {
      Alert.alert("Error", "Please enter your phone number");
      return;
    }
    if (!formData.address.trim()) {
      Alert.alert("Error", "Please enter your address");
      return;
    }

    setIsSubmitting(true);

    try {
      const items = cartItems.map(
        (item) => `${item.product.name} (Qty: ${item.quantity})`
      );

      await onSubmit({
        customerName: formData.customerName.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        address: formData.address.trim(),
        orderValue,
        items,
      });

      Alert.alert(
        "Request Submitted",
        "Your international shipping request has been submitted. We will contact you with the final shipping cost within 24 hours.",
        [{ text: "OK", onPress: onClose }]
      );

      // Reset form
      setFormData({
        customerName: "",
        email: "",
        phone: "",
        address: "",
      });
    } catch (error) {
      Alert.alert("Error", "Failed to submit request. Please try again.");
      console.error("International shipping request error:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>
            International Shipping Request
          </Text>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Text style={[styles.closeText, { color: colors.primary }]}>✕</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.content}>
          <Text style={[styles.description, { color: colors.secondaryText }]}>
            International shipping requires admin approval. Please provide your
            details below and we'll contact you with the final shipping cost.
          </Text>

          <View style={styles.orderSummary}>
            <Text style={[styles.summaryTitle, { color: colors.text }]}>
              Order Summary
            </Text>
            <Text style={[styles.orderValue, { color: colors.primary }]}>
              Order Value: ₹{orderValue.toFixed(2)}
            </Text>
            <Text style={[styles.itemCount, { color: colors.secondaryText }]}>
              {cartItems.length} item(s) in cart
            </Text>
          </View>

          <View style={styles.form}>
            <Text style={[styles.label, { color: colors.text }]}>
              Full Name *
            </Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
              value={formData.customerName}
              onChangeText={(text) =>
                setFormData((prev) => ({ ...prev, customerName: text }))
              }
              placeholder="Enter your full name"
              placeholderTextColor={colors.placeholder}
            />

            <Text style={[styles.label, { color: colors.text }]}>Email *</Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
              value={formData.email}
              onChangeText={(text) =>
                setFormData((prev) => ({ ...prev, email: text }))
              }
              placeholder="Enter your email"
              placeholderTextColor={colors.placeholder}
              keyboardType="email-address"
              autoCapitalize="none"
            />

            <Text style={[styles.label, { color: colors.text }]}>
              Phone Number *
            </Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
              value={formData.phone}
              onChangeText={(text) =>
                setFormData((prev) => ({ ...prev, phone: text }))
              }
              placeholder="Enter your phone number"
              placeholderTextColor={colors.placeholder}
              keyboardType="phone-pad"
            />

            <Text style={[styles.label, { color: colors.text }]}>
              Delivery Address *
            </Text>
            <TextInput
              style={[
                styles.input,
                styles.textArea,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
              value={formData.address}
              onChangeText={(text) =>
                setFormData((prev) => ({ ...prev, address: text }))
              }
              placeholder="Enter your complete delivery address"
              placeholderTextColor={colors.placeholder}
              multiline
              numberOfLines={4}
            />
          </View>

          <TouchableOpacity
            style={[
              styles.submitButton,
              { backgroundColor: colors.primary },
              isSubmitting && styles.submitButtonDisabled,
            ]}
            onPress={handleSubmit}
            disabled={isSubmitting}
          >
            <Text style={[styles.submitText, { color: colors.background }]}>
              {isSubmitting ? "Submitting..." : "Submit Request"}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0, 0, 0, 0.1)",
  },
  title: {
    fontSize: 18,
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  closeButton: {
    padding: 8,
  },
  closeText: {
    fontSize: 20,
    fontWeight: "600",
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  description: {
    fontSize: 14,
    fontFamily: "Poppins",
    // lineHeight: 20,
    marginBottom: 20,
  },
  orderSummary: {
    backgroundColor: "rgba(0, 0, 0, 0.05)",
    padding: 16,
    borderRadius: 8,
    marginBottom: 24,
  },
  summaryTitle: {
    fontSize: 16,
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: 8,
  },
  orderValue: {
    fontSize: 18,
    fontWeight: "700",
    fontFamily: "Poppins",
    marginBottom: 4,
  },
  itemCount: {
    fontSize: 14,
    fontFamily: "Poppins",
  },
  form: {
    flex: 1,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: 8,
    marginTop: 16,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    fontFamily: "Poppins",
  },
  textArea: {
    height: 100,
    textAlignVertical: "top",
  },
  submitButton: {
    paddingVertical: 16,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 24,
    marginBottom: 20,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitText: {
    fontSize: 16,
    fontWeight: "600",
    fontFamily: "Poppins",
  },
});
