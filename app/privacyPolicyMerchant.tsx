// VendorPoliciesTextScreen.tsx
import { imagePath } from "@/assets/images/imagepath";
import { router } from "expo-router";
import React from "react";
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function VendorPoliciesTextScreen() {
  const handleBackPress = () => {
    router.back();
  };
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        {/* Top Logo */}
        {/* Replace with your real logo asset path */}
        {/* <Image
          source={require("./assets/instylehub-logo.png")}
          resizeMode="contain"
          style={styles.logo}
        /> */}

        {/* Add a header with back button  */}
        <View style={styles.header}>
          <TouchableOpacity onPress={handleBackPress}>
            <Image source={imagePath.backButton} style={styles.backButton} />
          </TouchableOpacity>
        </View>

        {/* Header / Address strip */}
        <Text style={styles.brand}>InStyle Hub</Text>
        <Text style={styles.address}>
          Addresses : Lalbazar - Illahi Bagh – Zukura – Kanipora
        </Text>

        {/* Page Title */}
        <Text style={styles.title}>VENDOR LEGAL DOCUMENTS</Text>
        <Text style={styles.company}>
          Company: Al Qahir Trading Private Limited
        </Text>

        {/* 1. Privacy Policy */}
        <Section title="1. Privacy Policy">
          <Text style={styles.line}>Effective Date: 08/09/2025</Text>
          <Text style={styles.paragraph}>
            Al Qahir Trading Private Limited (“we”, “us”, “our”) operates the
            Instyle Hub multi-vendor platform. We respect your privacy and are
            committed to protecting your personal data.
          </Text>
          <Text style={styles.subhead}>Information We Collect:</Text>
          <Bullets
            items={[
              "Vendor Name, Contact Details (email, phone number)",
              "Business Details: License Number / GST, Business Address",
              "Bank Account Details for payments",
              "Other information you provide during registration",
            ]}
          />
          <Text style={styles.subhead}>How We Use Your Data:</Text>
          <Bullets
            items={[
              "To verify vendor credentials and onboard you onto the platform",
              "To process payments (T+7 days) and manage orders",
              "To communicate important updates and notifications",
              "To comply with legal obligations",
            ]}
          />
          <Text style={styles.subhead}>Data Sharing:</Text>
          <Text style={styles.paragraph}>
            We do not sell or share your personal data with third parties except
            as required by law or to provide our services.
          </Text>
          <Text style={styles.subhead}>Your Rights:</Text>
          <Bullets
            items={[
              "Access, correction, and deletion of your personal data",
              "Withdraw consent for data processing at any time",
            ]}
          />
          <Text style={styles.subhead}>Contact Us:</Text>
          <Bullets
            items={["Email: info@instylehub.com", "Phone: +91 9906111566"]}
          />
        </Section>

        {/* 2. Seller Agreement */}
        <Section title="2. Seller Agreement">
          <Text style={styles.paragraph}>
            Between: Al Qahir Trading Private Limited (Platform Operator) and
            Registered Vendor on Instyle Hub
          </Text>
          <Text style={styles.subhead}>Key Terms:</Text>
          <Numbered
            items={[
              "Eligibility: Valid License Number / GST and compliance with Indian law required.",
              "Listing of Products: Vendors responsible for product authenticity, pricing, and legal compliance.",
              "Product Listing Rules: Accurate titles, images, and descriptions; prohibited items include alcohol, tobacco, narcotics, and restricted products.",
              "Order Fulfillment & Shipping: Vendors must ship on time; responsible for lost/damaged items until delivery to customer.",
              "Pricing & Promotions: Vendors must comply with MRP rules; discounts and offers must be accurate.",
              "Commission & Fees: Platform charges 20% or as agreed per successful transaction.",
              "Payments: T+7 days after successful order.",
              "Tax & Compliance: Vendors must comply with GST and other applicable taxes.",
              "Quality & Safety Assurance: Certification required for regulated products.",
              "Platform Communications: Vendors must respond to customer queries promptly.",
              "Termination & Suspension: Platform may suspend or terminate accounts for violations; vendors can appeal within 30 days.",
              "Dispute Resolution: Resolved under Indian law, preferably through mutual discussion before legal recourse.",
            ]}
          />
        </Section>

        {/* 3. Terms & Conditions (T&C) */}
        <Section title="3. Terms & Conditions (T&C)">
          <Numbered
            items={[
              "Acceptance: By registering, vendors agree to these T&C.",
              "Account Responsibilities: Maintain accurate information, secure credentials, comply with laws.",
              "Ordering: Responsible for product info and timely fulfillment.",
              "Platform Rights: Platform can modify, suspend, or terminate services at any time.",
              "Intellectual Property: Vendors grant non-exclusive license to use images, descriptions, logos for promotion.",
              "Limitation of Liability: Platform not responsible for customer/vendor disputes, delays, or errors.",
              "Governing Law: Indian law, jurisdiction Budgam, J&K- India",
              "Force Majeure: Platform/vendor not liable for events beyond control (natural disasters, strikes, pandemics).",
            ]}
          />
        </Section>

        {/* 4. Refund & Return Policy */}
        <Section title="4. Refund & Return Policy">
          <Numbered
            items={[
              "Customer Refunds: Vendors must comply with Indian consumer laws.",
              "Return Eligibility:",
            ]}
          />
          <Bullets
            inset
            items={[
              "Non-perishable items: 7 days from delivery.",
              "Grocery/perishable items (milk, vegetables, etc.): 1 day from delivery.",
            ]}
          />
          <Numbered
            startAt={3}
            items={[
              "Initiating a Return: Customers can request returns via the Instyle Hub app.",
              "Refund Process: Refunds processed within 14 days after product verification.",
              "Fees & Charges: Shipping charges may apply for returns unless otherwise stated.",
              "Dispute Handling: Platform mediates disputes and escalates if unresolved.",
            ]}
          />
        </Section>

        <Text style={styles.ack}>
          Acknowledgment: By registering as a vendor on Instyle Hub, you confirm
          that you have read, understood, and agreed to these policies.
        </Text>

        {/* Footer brand & address */}
        <View style={styles.footer}>
          <Text style={styles.brandFooter}>InStyle Hub</Text>
          <Text style={styles.addressFooter}>
            Addresses : Lalbazar - Illahi Bagh – Zukura – Kanipora
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

/* ---------- helpers ---------- */
function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function Bullets({
  items,
  inset = false,
}: {
  items: string[];
  inset?: boolean;
}) {
  return (
    <View style={[styles.list, inset && styles.inset]}>
      {items.map((t, i) => (
        <View key={i} style={styles.listRow}>
          <Text style={styles.bullet}>•</Text>
          <Text style={styles.listText}>{t}</Text>
        </View>
      ))}
    </View>
  );
}

function Numbered({
  items,
  startAt = 1,
}: {
  items: string[];
  startAt?: number;
}) {
  return (
    <View style={styles.list}>
      {items.map((t, i) => (
        <View key={i} style={styles.listRow}>
          <Text style={styles.number}>{`${startAt + i}.`}</Text>
          <Text style={styles.listText}>{t}</Text>
        </View>
      ))}
    </View>
  );
}

/* ---------- styles ---------- */
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#FFFFFF" },
  container: { padding: 16, paddingBottom: 32 },
  logo: { width: 140, height: 60, alignSelf: "center", marginBottom: 8 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  backButton: { width: 24, height: 24 },
  brand: {
    textAlign: "center",
    fontWeight: "700",
    fontSize: 16,
    color: "#111827",
    marginTop: 4,
  },
  address: {
    textAlign: "center",
    color: "#4B5563",
    marginTop: 4,
    marginBottom: 12,
  },

  title: {
    textAlign: "center",
    fontWeight: "800",
    fontSize: 18,
    color: "#111827",
    marginTop: 8,
    letterSpacing: 0.5,
  },
  company: {
    textAlign: "center",
    color: "#111827",
    marginTop: 6,
    marginBottom: 16,
    fontWeight: "500",
  },

  section: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#E5E7EB",
    paddingTop: 16,
    marginTop: 8,
  },
  sectionTitle: {
    fontWeight: "700",
    fontSize: 16,
    color: "#1F2937",
    marginBottom: 8,
  },
  line: { color: "#111827", marginBottom: 8 },
  paragraph: { color: "#111827", marginBottom: 8 },
  subhead: {
    color: "#1F2937",
    fontWeight: "600",
    marginTop: 8,
    marginBottom: 6,
  },

  list: { marginBottom: 6 },
  inset: { paddingLeft: 20 },
  listRow: { flexDirection: "row", alignItems: "flex-start", marginBottom: 4 },
  bullet: { width: 16, color: "#111827", textAlign: "center" },
  number: { width: 22, color: "#111827", textAlign: "left" },
  listText: { flex: 1, color: "#111827" },

  ack: {
    marginTop: 16,
    color: "#111827",

    fontStyle: "italic",
  },

  footer: { marginTop: 24, alignItems: "center" },
  brandFooter: { fontWeight: "700", color: "#111827" },
  addressFooter: { color: "#4B5563", marginTop: 4 },
});
