import { Stack } from 'expo-router';
import React from 'react';
import { StatusBar } from 'expo-status-bar';

export default function ReportLayout() {
  return (
    <>
      {/* Hide Status Bar Globally for this section */}
      <StatusBar hidden style="light" />
      
      <Stack screenOptions={{ headerShown: false, animation: 'slide_from_bottom' }}>
        <Stack.Screen name="camera" />
        <Stack.Screen name="preview" />
        <Stack.Screen name="contact-info" />
      </Stack>
    </>
  );
}