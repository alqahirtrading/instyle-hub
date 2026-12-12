// CustomerPoliciesTextScreen.tsx
import { imagePath } from "@/assets/images/imagepath";
import { heightToDp, widthToDp } from "@/constants/Responsive";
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

export default function CustomerPoliciesTextScreen() {
  const handleBackPress = () => {
    router.back();
  };
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        {/* <Image
          source={imagePath.logo}
          resizeMode="contain"
          style={styles.logo}
        /> */}

        <View style={styles.header}>
          <TouchableOpacity onPress={handleBackPress}>
            <Image source={imagePath.backButton} style={styles.backButton} />
          </TouchableOpacity>
        </View>

        {/* Header / Address strip like in PDF */}
        <Text style={styles.brand}>InStyle Hub</Text>
        <Text style={styles.address}>
          Addresses : Lalbazar - Illahi Bagh – Zukura – Kanipora
        </Text>

        {/* Page Title */}
        <Text style={styles.title}>CUSTOMER LEGAL DOCUMENTS</Text>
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
              "Name, Contact Details (email, phone number)",
              "Shipping/Billing Address",
              "Payment Information",
              "Order History and Preferences",
              "Other information you provide during account creation or order placement",
            ]}
          />
          <Text style={styles.subhead}>How We Use Your Data:</Text>
          <Bullets
            items={[
              "To process and fulfill orders",
              "To communicate updates, promotions, and notifications",
              "To improve our services and customer experience",
              "To comply with legal obligations",
            ]}
          />
          <Text style={styles.subhead}>Data Sharing:</Text>
          <Text style={styles.paragraph}>
            We do not sell your personal data. We may share information with
            payment processors, logistics partners, or as required by law.
          </Text>
          <Text style={styles.subhead}>Your Rights:</Text>
          <Bullets
            items={[
              "Access, correction, and deletion of personal data",
              "Withdraw consent for data processing",
            ]}
          />
          <Text style={styles.subhead}>Contact Us:</Text>
          <Bullets
            items={["Email: info@instylehub.com", "Phone: +91 9906111566"]}
          />
        </Section>

        {/* 2. Terms & Conditions */}
        <Section title="2. Terms & Conditions (T&C)">
          <Numbered
            items={[
              "Acceptance: By using Instyle Hub, you agree to these T&C.",
              "Account Responsibilities: Maintain accurate information, secure account credentials, and comply with applicable laws.",
              "Ordering & Payment: Responsible for providing correct shipping details; payment methods accepted are [Insert Payment Methods]; all payments are secure.",
              "Order Cancellation: Orders may be cancelled within 1 day before dispatch.",
              "Delivery & Shipping Policy: Expected delivery timelines apply; platform not responsible for courier delays.",
              "Platform Rights: We may modify, suspend, or terminate services at any time.",
              "Intellectual Property: All content on Instyle Hub belongs to the platform or respective vendors.",
              "Limitation of Liability: Platform not responsible for vendor errors, product defects, or delivery delays.",
              "Promotions & Offers Terms: Discounts, coupons, and offers are subject to terms; platform may change them at any time.",
              "Customer Support Channels: Support available via app chat, email, or phone; timely response expected.",
              "Governing Law: Indian law, jurisdiction Budgam, J&K- India",
              "Force Majeure: Platform not liable for events beyond control (natural disasters, strikes, pandemics).",
            ]}
          />
        </Section>

        {/* 3. Refund & Return Policy */}
        <Section title="3. Refund & Return Policy">
          <Numbered items={["Return Eligibility:"]} />
          <Bullets
            inset
            items={[
              "Non-perishable items: 7 days from delivery.",
              "Grocery/perishable items (milk, vegetables, etc.): 1 day from delivery.",
            ]}
          />
          <Numbered
            startAt={2}
            items={[
              "Initiating a Return: Customers can request returns via the Instyle Hub app.",
              "Refund Process: Refunds processed within 14 days after product verification.",
              "Fees & Charges: Shipping charges may apply for returns unless otherwise stated.",
              "Dispute Handling: Platform mediates disputes and escalates if unresolved.",
            ]}
          />
        </Section>

        {/* 4. Grievance Redressal Policy */}
        <Section title="4. Grievance Redressal Policy">
          <Bullets
            items={[
              "Grievance Officer: Mr. Arif Mehraj",
              "Acknowledgment: Complaints acknowledged within 48 hours.",
              "Resolution: Complaints resolved within 30 days.",
            ]}
          />
        </Section>

        <Text style={styles.ack}>
          Acknowledgment: By using Instyle Hub, you confirm that you have read,
          understood, and agreed to these policies.
        </Text>

        {/* Footer brand & address (as in PDF repeating) */}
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
  logo: {
    width: widthToDp(90),
    height: heightToDp(20),
    alignSelf: "center",

    marginBottom: 8,
    resizeMode: "contain",
  },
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
    // lineHeight: 22,
    fontStyle: "italic",
  },

  footer: { marginTop: 24, alignItems: "center" },
  brandFooter: { fontWeight: "700", color: "#111827" },
  addressFooter: { color: "#4B5563", marginTop: 4 },
});
