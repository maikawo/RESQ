import React from 'react';
import { TouchableOpacity, StyleSheet, View } from 'react-native';
import { Ionicons } from "@expo/vector-icons";
import { BRAND } from '../constants/theme';

export default function CameraButton({ onPress, onLongPress, iconName = "camera", isActive = false }: any) {
  return (
    <TouchableOpacity
      onPress={onPress}
      onLongPress={onLongPress}
      style={[styles.container, isActive && { backgroundColor: BRAND.red }]}
    >
      <Ionicons name={iconName} size={28} color={isActive ? BRAND.white : BRAND.dark} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 72, height: 72, borderRadius: 36,
    backgroundColor: BRAND.light,
    justifyContent: 'center', alignItems: 'center',
    borderWidth: 4, borderColor: BRAND.white,
    shadowColor: "#000", shadowOffset: {width: 0, height: 2}, shadowOpacity: 0.2, elevation: 4
  },
});