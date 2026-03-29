import React from "react";
import { TouchableOpacity, Text, StyleSheet, View } from "react-native";
import { BRAND } from "../constants/theme";

export default function ZoomButton({ zoom, onPress }: any) {
  const levels = [{ l: "1x", v: 0 }, { l: "2x", v: 0.01 }, { l: "3x", v: 0.02 }]; // Adjusted values for Expo Camera
  return (
    <View style={styles.container}>
      {levels.map((lvl) => (
        <TouchableOpacity 
            key={lvl.l} 
            onPress={() => onPress(lvl.v)} 
            style={[styles.option, Math.abs(zoom - lvl.v) < 0.005 && styles.selected]}
        >
            <Text style={[styles.text, Math.abs(zoom - lvl.v) < 0.005 && styles.selectedText]}>{lvl.l}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexDirection: 'row', backgroundColor: 'rgba(0,0,0,0.4)', borderRadius: 20, padding: 4, gap: 8, marginBottom: 20 },
  option: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 },
  selected: { backgroundColor: BRAND.white },
  text: { color: BRAND.white, fontWeight: '600', fontSize: 12 },
  selectedText: { color: BRAND.dark },
});