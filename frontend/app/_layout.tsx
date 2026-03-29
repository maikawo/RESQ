import { Stack, useFocusEffect } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Platform } from 'react-native';
import * as NavigationBar from 'expo-navigation-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SplashScreen from 'expo-splash-screen';
import * as Notifications from 'expo-notifications';
import * as Mapbox from '@rnmapbox/maps';

SplashScreen.preventAutoHideAsync();

Mapbox.setAccessToken(process.env.EXPO_PUBLIC_MAPBOX_PK ?? null);

Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
    }),
});

const ONBOARDING_COMPLETED_KEY = '@onboarding_status';

const setImmersiveMode = async () => {
    if (Platform.OS === 'android') {
        try {
            await NavigationBar.setVisibilityAsync('hidden');
        } catch (e) { console.warn(e); }
    }
};

export default function RootLayout() {
    const [isOnboardingComplete, setIsOnboardingComplete] = useState<boolean | null>(null);

    useEffect(() => {
        async function checkStatus() {
            setImmersiveMode();
            try {
                const status = await AsyncStorage.getItem(ONBOARDING_COMPLETED_KEY);
                setIsOnboardingComplete(status === 'true');
            } catch (e) { setIsOnboardingComplete(false); }
        }
        checkStatus();
    }, []);

    // Set up Android notification channel on mount
    useEffect(() => {
        async function setupNotifications() {
            if (Platform.OS === 'android') {
                await Notifications.deleteNotificationChannelAsync('emergency-channel');
                await Notifications.setNotificationChannelAsync('emergency-channel', {
                    name: 'Emergency Alerts',
                    importance: Notifications.AndroidImportance.MAX,
                    vibrationPattern: [0, 250, 250, 250],
                    sound: 'notification.mp3',
                    lightColor: '#FF231F7C',
                });
            }
            // Notification permission is requested in the Options screen, not here
        }
        setupNotifications();
    }, []);

    useEffect(() => {
        if (isOnboardingComplete !== null) SplashScreen.hideAsync();
    }, [isOnboardingComplete]);

    useFocusEffect(React.useCallback(() => { setImmersiveMode(); }, []));

    if (isOnboardingComplete === null) return null;

    return (
        <>
            <StatusBar style="dark" />
            <Stack initialRouteName={isOnboardingComplete ? 'options' : '(fto)'}>
                <Stack.Screen name="(fto)" options={{ headerShown: false }} />
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                <Stack.Screen name="options" options={{ headerShown: false }} />
                <Stack.Screen name="report" options={{ headerShown: false }} />
            </Stack>
        </>
    );
}