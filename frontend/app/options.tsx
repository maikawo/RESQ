import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, Linking, ActivityIndicator, Dimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { useCameraPermissions, useMicrophonePermissions } from 'expo-camera';

import { BRAND } from '../constants/theme';

const { width } = Dimensions.get('window');
const BUTTON_SIZE = Math.min(width * 0.45, 200);

export default function OptionsScreen() {
    const router = useRouter();

    const [cameraPermission, requestCameraPermission] = useCameraPermissions();
    const [micPermission, requestMicPermission] = useMicrophonePermissions();
    const [locPermission, requestLocPermission] = Location.useForegroundPermissions();
    const [isLoadingPermissions, setIsLoadingPermissions] = useState(true);

    // Request notifications, location, and microphone on mount
    useEffect(() => {
        const initPermissions = async () => {
            try {
                await Notifications.requestPermissionsAsync();
                await Location.requestForegroundPermissionsAsync();
                if (!micPermission?.granted) await requestMicPermission();
            } catch (error) {
                console.error("Permission Error:", error);
            } finally {
                setIsLoadingPermissions(false);
            }
        };

        setTimeout(() => initPermissions(), 100);
    }, []);

    // Request a permission, prompting the user to open Settings if permanently denied
    const ensurePermission = async (
        permissionStatus: any,
        requestHook: () => Promise<any>,
        name: string
    ): Promise<boolean> => {
        if (permissionStatus?.granted) return true;

        const result = await requestHook();
        if (result.granted) return true;

        return new Promise((resolve) => {
            Alert.alert(
                `${name} Required`,
                `We cannot proceed without ${name.toLowerCase()} access. This is required for emergency assistance.`,
                [
                    { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
                    { text: "Open Settings", onPress: () => { Linking.openSettings(); resolve(false); } },
                    { text: "Try Again", onPress: async () => { const retry = await requestHook(); resolve(retry.granted); } }
                ]
            );
        });
    };

    // Report requires location + microphone + camera
    const handleReportPress = async () => {
        const locGranted = await ensurePermission(locPermission, requestLocPermission, "Location");
        if (!locGranted) return;

        const micGranted = await ensurePermission(micPermission, requestMicPermission, "Microphone");
        if (!micGranted) return;

        const camGranted = await ensurePermission(cameraPermission, requestCameraPermission, "Camera");
        if (!camGranted) return;

        router.push('/report/camera');
    };

    if (isLoadingPermissions) {
        return (
            <SafeAreaView style={styles.container}>
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color={BRAND.red} />
                    <Text style={styles.loadingText}>Initializing Security Protocols...</Text>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.container} edges={['top', 'left', 'right', 'bottom']}>
            <StatusBar style="dark" />

            <View style={styles.contentContainer}>
                <View style={styles.header}>
                    <Text style={styles.title}>Emergency Assistance</Text>
                    <Text style={styles.subtitle}>Choose an action to get immediate help</Text>
                </View>

                <TouchableOpacity
                    style={styles.reportButton}
                    activeOpacity={0.8}
                    onPress={handleReportPress}
                >
                    <Ionicons name="camera" size={56} color={BRAND.white} />
                    <Text style={styles.buttonTitle}>Report</Text>
                </TouchableOpacity>
            </View>

            <View style={styles.footer}>
                <View style={styles.infoCard}>
                    <Ionicons name="information-circle-outline" size={20} color={BRAND.subtle} />
                    <Text style={styles.infoText}>
                        Report requires internet and securely transmits your location.
                    </Text>
                </View>
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: BRAND.white,
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        gap: 16,
    },
    loadingText: {
        fontSize: 16,
        fontWeight: '600',
        color: BRAND.subtle,
        marginTop: 8,
    },
    contentContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 24,
    },
    header: {
        alignItems: 'center',
        marginBottom: 40,
        width: '100%',
    },
    title: {
        fontSize: 28,
        fontWeight: '800',
        color: BRAND.dark,
        letterSpacing: -0.5,
        marginBottom: 8,
        textAlign: 'center',
    },
    subtitle: {
        fontSize: 15,
        color: BRAND.subtle,
        fontWeight: '500',
        lineHeight: 22,
        textAlign: 'center',
    },
    reportButton: {
        width: BUTTON_SIZE,
        height: BUTTON_SIZE,
        borderRadius: BUTTON_SIZE / 2,
        backgroundColor: BRAND.red,
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.30,
        shadowRadius: 4.65,
        elevation: 8,
    },
    buttonTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: BRAND.white,
        letterSpacing: -0.3,
        marginTop: 12,
    },
    footer: {
        width: '100%',
        paddingHorizontal: 24,
        paddingBottom: 24,
        alignItems: 'center',
    },
    infoCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: BRAND.light,
        borderRadius: 12,
        padding: 16,
        gap: 12,
        width: '100%',
        maxWidth: 400,
    },
    infoText: {
        flex: 1,
        fontSize: 13,
        fontWeight: '500',
        color: BRAND.subtle,
        lineHeight: 18,
    },
});