import { Stack } from 'expo-router';
import React from 'react';

export default function FTOLayout() {
    return (
        <Stack screenOptions={{ headerShown: false }}>
            {/* We only have onboarding here now. Options moved to root. */}
            <Stack.Screen name="onboarding" />
            <Stack.Screen name="index" /> 
        </Stack>
    );
}