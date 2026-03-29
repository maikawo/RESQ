import React, { useState, useRef } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Dimensions, StatusBar, Animated } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BRAND } from '../../constants/theme';

const { width } = Dimensions.get('window');
const ONBOARDING_COMPLETED_KEY = '@onboarding_status';

const slides = [
    { key: 'reports', title: 'Report Instantly', description: 'Instantly report emergencies using media evidence, or quickly access local hotlines even when you are offline.', icon: 'alert-circle', iconColor: '#FF3B30', iconBg: '#FFE5E5' },
    { key: 'tracking', title: 'Track Live Updates', description: 'Track your assigned responder live on a map to see their exact location and receive real-time estimated arrival times (ETA).', icon: 'navigate-circle', iconColor: '#FF9500', iconBg: '#FFF5E5' },
    { key: 'history', title: 'Incident History', description: 'Keep a comprehensive, searchable record of your past reported incidents for quick reference and documentation.', icon: 'document-text', iconColor: '#5AC8FA', iconBg: '#E5F7FF' },
];

export default function OnboardingScreen() {
    const router = useRouter();
    const [currentIndex, setCurrentIndex] = useState(0);
    const scrollX = useRef(new Animated.Value(0)).current;
    const slidesRef = useRef<FlatList>(null);

    const finishOnboarding = async () => {
        await AsyncStorage.setItem(ONBOARDING_COMPLETED_KEY, 'true');
        // ✅ NAVIGATION FIX: Points to app/options.tsx
        router.replace('/options');
    };

    const handleNextButtonPress = () => {
        if (currentIndex < slides.length - 1) {
            slidesRef.current?.scrollToIndex({ index: currentIndex + 1, animated: true });
        } else {
            finishOnboarding();
        }
    };

    const renderSlide = ({ item }: any) => (
        <View style={styles.slide}>
            <View style={[styles.iconContainer, { backgroundColor: item.iconBg }]}>
                {/* @ts-ignore */}
                <Ionicons name={item.icon} size={64} color={item.iconColor} />
            </View>
            <Text style={styles.slideTitle}>{item.title}</Text>
            <Text style={styles.slideDescription}>{item.description}</Text>
        </View>
    );

    return (
        <SafeAreaView style={styles.container}>
            <StatusBar barStyle="dark-content" />
            
            {/* 🟢 NEW: Header with Skip Button */}
            <View style={styles.header}>
                {/* Only show Skip if not on the last slide */}
                {currentIndex < slides.length - 1 ? (
                    <TouchableOpacity onPress={finishOnboarding} style={styles.skipButton}>
                        <Text style={styles.skipText}>Skip</Text>
                    </TouchableOpacity>
                ) : (
                    /* Placeholder to keep layout stable if needed, or just null */
                    <View />
                )}
            </View>

            <Animated.FlatList
                data={slides}
                ref={slidesRef}
                renderItem={renderSlide}
                keyExtractor={(item) => item.key}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], { useNativeDriver: false })}
                onViewableItemsChanged={useRef(({ viewableItems }: any) => {
                    if (viewableItems.length > 0) setCurrentIndex(viewableItems[0].index);
                }).current}
                style={{ flex: 1 }}
            />
            <View style={styles.bottomContainer}>
                <TouchableOpacity onPress={handleNextButtonPress} style={styles.primaryButton}>
                    <Text style={styles.primaryButtonText}>{currentIndex === slides.length - 1 ? 'Get Started' : 'Next'}</Text>
                </TouchableOpacity>
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: BRAND.white },
    
    // 🟢 NEW: Header Styles
    header: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        paddingHorizontal: 24,
        paddingTop: 12,
        height: 50, // Fixed height prevents jumps
    },
    skipButton: {
        padding: 8,
    },
    skipText: {
        fontSize: 16,
        fontWeight: '600',
        color: BRAND.subtle, // Using the subtle gray for a less aggressive look
    },

    slide: { width, flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40 },
    iconContainer: { width: 120, height: 120, borderRadius: 28, justifyContent: 'center', alignItems: 'center', marginBottom: 40 },
    slideTitle: { fontSize: 28, fontWeight: '800', color: BRAND.dark, textAlign: 'center', marginBottom: 16 },
    slideDescription: { fontSize: 16, color: BRAND.subtle, textAlign: 'center', lineHeight: 24 },
    bottomContainer: { padding: 24, backgroundColor: BRAND.white, borderTopWidth: 1, borderTopColor: BRAND.grey },
    primaryButton: { backgroundColor: BRAND.red, paddingVertical: 18, borderRadius: 12, alignItems: 'center' },
    primaryButtonText: { fontSize: 17, fontWeight: '700', color: BRAND.white },
});