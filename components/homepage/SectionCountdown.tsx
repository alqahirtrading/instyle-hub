import React, { useEffect, useState } from "react";
import { StyleSheet, Text, TextStyle } from "react-native";
import { widthToDp } from "@/constants/Responsive";

export function formatSectionCountdown(diffMs: number) {
  const clamped = Math.max(0, diffMs);
  const h = Math.floor(clamped / 3600000);
  const m = Math.floor((clamped % 3600000) / 60000);
  const s = Math.floor((clamped % 60000) / 1000);
  return `${String(h).padStart(2, "0")} : ${String(m).padStart(2, "0")} : ${String(s).padStart(2, "0")}`;
}

interface SectionCountdownProps {
  endTime?: string;
  textColor?: string;
  textStyle?: TextStyle;
  onExpired?: () => void;
}

export default function SectionCountdown({
  endTime,
  textColor = "#111111",
  textStyle,
  onExpired,
}: SectionCountdownProps) {
  const hasEnd = Boolean(endTime) && !Number.isNaN(new Date(endTime!).getTime());
  const [label, setLabel] = useState(
    hasEnd ? formatSectionCountdown(new Date(endTime!).getTime() - Date.now()) : "00 : 00 : 00",
  );
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    if (!hasEnd) return;
    const tick = () => {
      const diff = new Date(endTime!).getTime() - Date.now();
      setLabel(formatSectionCountdown(diff));
      if (diff <= 0 && !expired) {
        setExpired(true);
        onExpired?.();
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [endTime, expired, hasEnd, onExpired]);

  return (
    <Text style={[styles.countdown, { color: textColor }, textStyle]}>{label}</Text>
  );
}

export function isSectionCountdownExpired(endTime?: string) {
  if (!endTime) return false;
  const end = new Date(endTime).getTime();
  if (Number.isNaN(end)) return false;
  return end <= Date.now();
}

const styles = StyleSheet.create({
  countdown: {
    fontFamily: "Poppins",
    fontWeight: "700",
    fontSize: widthToDp(3.2),
    letterSpacing: 0.3,
  },
});
