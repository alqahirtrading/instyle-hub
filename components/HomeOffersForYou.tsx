import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { HOME_SECTION_GAP } from "../constants/homepageSpacing";

const OFFERS = [
  { colors: ["#9BFFBC", "#4DC675"] as const, border: "#4DC675" },
  { colors: ["#9BC3FF", "#AC6AD0"] as const, border: "#AC6AD0" },
  { colors: ["#FF9B9B", "#D0966A"] as const, border: "#D0966A" },
];

export default function HomeOffersForYou() {
  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Offers For You</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        {OFFERS.map((offer, index) => (
          <View
            key={index}
            style={[styles.cardBorder, { borderColor: offer.border }]}
            pointerEvents="none"
          >
            <View style={[styles.card, { backgroundColor: offer.colors[1] }]}>
              <Text style={styles.title}>First Order</Text>
              <Text style={styles.discount}>Up to $200 off</Text>
              <Text style={styles.subtitle}>on your first order</Text>
              <View style={styles.codeBox}>
                <Text style={styles.codeText}>
                  <Text style={styles.codeLabel}>Code:</Text> First200
                </Text>
              </View>
              <Text style={styles.shopNow}>Shop Now →</Text>
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: HOME_SECTION_GAP,
  },
  heading: {
    fontFamily: "Poppins",
    fontWeight: "600",
    fontSize: widthToDp(3.73),
    color: "#000",
    letterSpacing: 0.2,
    paddingHorizontal: widthToDp(6.93),
    marginBottom: heightToDp(1.5),
  },
  scroll: {
    paddingHorizontal: widthToDp(6.93),
    gap: widthToDp(2.67),
  },
  cardBorder: {
    width: widthToDp(26.67),
    borderRadius: 12,
    borderWidth: 1.2,
    overflow: "hidden",
  },
  card: {
    paddingHorizontal: widthToDp(2.4),
    paddingVertical: heightToDp(1.6),
    minHeight: heightToDp(15.5),
    justifyContent: "flex-start",
  },
  title: {
    fontFamily: "Poppins",
    fontWeight: "600",
    fontSize: widthToDp(2.93),
    color: "#fff",
    letterSpacing: 0.2,
    textAlign: "center",
  },
  discount: {
    fontFamily: "Poppins",
    fontWeight: "600",
    fontSize: widthToDp(2.93),
    color: "#fff",
    letterSpacing: 0.2,
    textAlign: "center",
    marginTop: heightToDp(0.6),
  },
  subtitle: {
    fontFamily: "Poppins",
    fontSize: widthToDp(2.27),
    color: "#fff",
    letterSpacing: 0.2,
    textAlign: "center",
    marginTop: heightToDp(0.3),
    marginBottom: heightToDp(0.8),
  },
  codeBox: {
    borderWidth: 1,
    borderColor: "#fff",
    borderStyle: "dashed",
    borderRadius: 4,
    paddingVertical: heightToDp(0.4),
    alignItems: "center",
  },
  codeText: {
    fontFamily: "Poppins",
    fontWeight: "600",
    fontSize: widthToDp(2.67),
    color: "#fff",
  },
  codeLabel: {
    fontFamily: "Poppins",
    fontWeight: "400",
  },
  shopNow: {
    fontFamily: "Poppins",
    fontSize: widthToDp(2.67),
    color: "#fff",
    marginTop: heightToDp(0.8),
  },
});
