import React, { useState, useRef, useEffect } from "react";
import {
    View, Text, Image, StyleSheet, TouchableOpacity, Modal, StatusBar, ScrollView, Alert, ActivityIndicator, Dimensions, Platform, PanResponder, Animated
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Video, ResizeMode } from "expo-av";
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';

const API_BASE_URL = "http://192.168.145.23:8080";
import { BRAND } from "../../constants/theme";

const { width, height: SCREEN_HEIGHT } = Dimensions.get('window');
const MARGIN_H = 16;
const MEDIA_WIDTH = width - (MARGIN_H * 2);
const MEDIA_HEIGHT = MEDIA_WIDTH * 1.25; // Slightly shorter to fit tab layout better

const EMERGENCY_TYPES = [
    { label: "Vehicular Accident", value: "Vehicular Accident", icon: "car", color: "#5856D6", bg: "#F0F0FF" },
    { label: "Medical Emergency", value: "Medical Emergency", icon: "medkit", color: "#FF9500", bg: "#FFF5E5" },
    { label: "Fire Incident", value: "Fire Incident", icon: "flame", color: "#FF3B30", bg: "#FFE5E5" },
    { label: "Crime (Theft/Robbery)", value: "Crime (Theft/Robbery)", icon: "alert-circle", color: "#FF2D55", bg: "#FFE5EA" },
    { label: "Natural Disaster", value: "Natural Disaster", icon: "thunderstorm", color: "#5AC8FA", bg: "#E5F7FF" },
    { label: "Violence / Assault", value: "Violence / Assault", icon: "hand-left", color: "#C62828", bg: "#FFEBEE" },
    { label: "Drowning / Water Rescue", value: "Drowning Incident", icon: "water", color: "#007AFF", bg: "#E3F2FD" },
    { label: "Other / Unsure", value: "Other", icon: "help-circle", color: "#8E8E93", bg: "#F2F2F7" },
];

export default function TabPreviewScreen() {
    const router = useRouter();
    const params = useLocalSearchParams();

    // Handle Media from Camera or Picker
    const media = (Array.isArray(params.media) ? params.media[0] : params.media) as string;
    const rawType = (Array.isArray(params.type) ? params.type[0] : params.type) as string;
    const isVideo = rawType ? rawType.toLowerCase().includes('video') : false;

    const [selectedType, setSelectedType] = useState<string | null>(null);
    const [otherDescription, setOtherDescription] = useState("");
    const activeTypeData = EMERGENCY_TYPES.find(t => t.value === selectedType);

    const [modalVisible, setModalVisible] = useState(false);
    
    // Dynamic Modal State
    const [notificationId, setNotificationId] = useState<string | null>(null);
    const [fullReportId, setFullReportId] = useState<string | null>(null);
    const [isFirstTime, setIsFirstTime] = useState(false);
    
    const [isSending, setIsSending] = useState(false);
    const [address, setAddress] = useState<string>("Locating...");
    const [coordinates, setCoordinates] = useState<any>(null);
    const [currentDate, setCurrentDate] = useState("DD/MM/YYYY");
    const [currentTime, setCurrentTime] = useState("HH:MM");

    const panY = useRef(new Animated.Value(SCREEN_HEIGHT)).current;

    // --- ANIMATIONS ---
    const openModal = () => {
        setModalVisible(true);
        Animated.spring(panY, { toValue: 0, useNativeDriver: true, damping: 20, stiffness: 90 }).start();
    };

    const closeModal = () => {
        Animated.timing(panY, { toValue: SCREEN_HEIGHT, duration: 250, useNativeDriver: true }).start(() => {
            setModalVisible(false);
        });
    };

    const panResponder = useRef(
        PanResponder.create({
            onStartShouldSetPanResponder: () => true,
            onPanResponderMove: (_, gestureState) => { if (gestureState.dy > 0) panY.setValue(gestureState.dy); },
            onPanResponderRelease: (_, gestureState) => {
                if (gestureState.dy > 120) closeModal();
                else Animated.spring(panY, { toValue: 0, useNativeDriver: true }).start();
            },
        })
    ).current;

    // --- LOCATION & TIME ---
    const fetchAccurateLocation = async () => {
        try {
            let { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== 'granted') { setAddress("GPS Permission Denied"); return; }
            let location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
            setCoordinates(location.coords);
            const geocode = await Location.reverseGeocodeAsync({ latitude: location.coords.latitude, longitude: location.coords.longitude });
            if (geocode && geocode.length > 0) {
                const loc = geocode[0];
                const parts = [loc.street || loc.name, loc.district || loc.subregion, loc.city].filter(p => p && !p.toLowerCase().includes('marinduque') && !p.toLowerCase().includes('philippines'));
                setAddress(parts.join(', ') || "Location acquired");
            } else { setAddress(`${location.coords.latitude.toFixed(6)}, ${location.coords.longitude.toFixed(6)}`); }
        } catch (error) { setAddress("GPS Unavailable"); }
    };

    useEffect(() => {
        if (!media) return;
        const now = new Date();
        setCurrentDate(`${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`);
        setCurrentTime(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        fetchAccurateLocation();
    }, [media]);

    // --- SUBMISSION ---
    const canSendReport = () => {
        if (!selectedType || !coordinates || address.includes("Locating")) return false;
        if (selectedType === 'Other' && !otherDescription.trim()) return false;
        return true;
    };

    const handleSend = async () => {
        if (!canSendReport()) return;
        setIsSending(true);
        
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 15000);

        try {
            const formData = new FormData();
            formData.append('incidentType', selectedType === 'Other' ? `Other: ${otherDescription}` : selectedType!);
            formData.append('location', address);
            formData.append('date', currentDate);
            formData.append('time', currentTime);
            formData.append('coordinates', JSON.stringify({ lat: coordinates.latitude, long: coordinates.longitude }));
            // 🟢 Removed AI Analysis field

            const fileUri = Platform.OS === 'ios' ? media.replace('file://', '') : media;
            // @ts-ignore
            formData.append('mediaFile', { uri: fileUri, name: isVideo ? 'evidence.mp4' : 'evidence.jpg', type: isVideo ? 'video/mp4' : 'image/jpeg' });

            const response = await fetch(`${API_BASE_URL}/api/reports`, { 
                method: 'POST', 
                body: formData,
                signal: controller.signal
            });
            
            clearTimeout(timeoutId);
            const data = await response.json();

            if (response.ok) {
                const reportId = data.report?._id;
                const savedUser = await AsyncStorage.getItem('user_contact_info');
                
                if (savedUser) {
                    setIsFirstTime(false);
                    const user = JSON.parse(savedUser);
                    // Background update for contact info
                    fetch(`${API_BASE_URL}/api/reports/${reportId}`, {
                        method: 'PATCH',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ reporterName: user.name, reporterPhone: user.phone })
                    }).catch(err => console.log("Bg update failed", err));
                } else {
                    setIsFirstTime(true);
                }

                setFullReportId(reportId);
                setNotificationId("#" + (reportId.slice(-6).toUpperCase() || "SENT"));
            } else {
                Alert.alert("Failed", "Server rejected the report.");
            }
        } catch (error) { 
            Alert.alert("Connection Error", "Could not reach the server. Check your connection.");
        } finally { setIsSending(false); }
    };

    const handleModalAction = () => {
        setNotificationId(null);
        if (isFirstTime) {
            router.replace({ pathname: "/report/contact-info", params: { reportId: fullReportId } });
        } else {
            router.replace({ pathname: "/(tabs)/maps", params: { reportId: fullReportId } });
        }
    };

    if (!media) return <View style={styles.container}><ActivityIndicator size="large" color={BRAND.red} /></View>;

    return (
        <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
            <StatusBar barStyle="dark-content" backgroundColor={BRAND.white} />
            
            {/* Header Area - Updated */}
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                    <Ionicons name="arrow-back" size={24} color={BRAND.dark} />
                </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.scrollContent} bounces={false} showsVerticalScrollIndicator={false}>
                <View style={styles.mediaContainer}>
                    {isVideo ? 
                        <Video source={{ uri: media }} style={styles.media} resizeMode={ResizeMode.COVER} shouldPlay isLooping /> : 
                        <Image source={{ uri: media }} style={styles.media} resizeMode="cover" />
                    }
                    <View style={styles.mediaBadge}>
                        <Ionicons name="checkmark-circle" size={16} color={BRAND.white} />
                        <Text style={styles.mediaBadgeText}>Evidence Attached</Text>
                    </View>
                </View>

                <View style={styles.detailsCard}>
                    <TouchableOpacity style={styles.detailRow} onPress={openModal}>
                        <View style={styles.detailLeft}>
                            <View style={[styles.detailIcon, { backgroundColor: activeTypeData?.bg || BRAND.light }]}>
                                <Ionicons name={(activeTypeData?.icon as any) || "help-circle"} size={22} color={activeTypeData?.color || BRAND.subtle} />
                            </View>
                            <View style={styles.detailContent}>
                                <Text style={styles.detailLabel}>Emergency Type</Text>
                                <Text style={[styles.detailValue, !selectedType && {color: BRAND.subtle}]}>
                                    {activeTypeData?.label || "Select Type"}
                                </Text>
                            </View>
                        </View>
                        <Ionicons name="chevron-down" size={20} color={BRAND.subtle} />
                    </TouchableOpacity>

                    {/* 🟢 Removed AI Verification Row */}

                    <View style={styles.divider} />
                    
                    <View style={styles.detailRow}>
                        <View style={styles.detailLeft}>
                            <View style={[styles.detailIcon, { backgroundColor: '#E8F5E9' }]}>
                                <Ionicons name="location" size={22} color={BRAND.green} />
                            </View>
                            <View style={styles.detailContent}>
                                <Text style={styles.detailLabel}>Location</Text>
                                <Text style={styles.detailValue} numberOfLines={2}>{address}</Text>
                            </View>
                        </View>
                    </View>
                    
                    <View style={styles.divider} />
                    
                    <View style={styles.detailRow}>
                        <View style={styles.detailLeft}>
                            <View style={[styles.detailIcon, { backgroundColor: '#FFF5E5' }]}>
                                <Ionicons name="time" size={22} color={BRAND.orange} />
                            </View>
                            <View style={styles.detailContent}>
                                <Text style={styles.detailLabel}>Time & Date</Text>
                                <Text style={styles.detailValue}>{currentTime} • {currentDate}</Text>
                            </View>
                        </View>
                    </View>
                </View>
            </ScrollView>

            <View style={styles.footer}>
                <TouchableOpacity style={styles.retakeButton} onPress={() => router.back()}>
                    <Ionicons name="camera-outline" size={24} color={BRAND.dark} />
                    <Text style={styles.retakeText}>Retake</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                    style={[styles.sendButton, !canSendReport() && styles.sendButtonDisabled]} 
                    onPress={handleSend} 
                    disabled={!canSendReport() || isSending}
                >
                    {isSending ? <ActivityIndicator color="white" /> : <Text style={styles.sendButtonText}>Send Report</Text>}
                </TouchableOpacity>
            </View>

            <Modal visible={modalVisible} transparent animationType="none">
                <View style={styles.modalOverlay}>
                    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.4)' }]} />
                    <Animated.View style={[styles.modalContent, { transform: [{ translateY: panY }] }]}>
                        <View {...panResponder.panHandlers} style={styles.dragHandleArea}>
                            <View style={styles.dragIndicator} />
                            <Text style={styles.modalTitle}>Select Emergency Type</Text>
                        </View>
                        <ScrollView showsVerticalScrollIndicator={false} bounces={false}>
                            {EMERGENCY_TYPES.map((item) => (
                                <TouchableOpacity key={item.value} style={styles.typeOption} onPress={() => { setSelectedType(item.value); closeModal(); }}>
                                    <View style={[styles.typeIcon, { backgroundColor: item.bg }]}>
                                        <Ionicons name={item.icon as any} size={24} color={item.color} />
                                    </View>
                                    <Text style={styles.typeLabel}>{item.label}</Text>
                                    {selectedType === item.value && <Ionicons name="checkmark-circle" size={24} color={BRAND.red} />}
                                </TouchableOpacity>
                            ))}
                        </ScrollView>
                    </Animated.View>
                </View>
            </Modal>

            {/* 🟢 Removed Mismatch Warning Modal */}

            <Modal visible={!!notificationId} transparent animationType="fade">
                <View style={styles.alertOverlay}>
                    <View style={styles.alertCard}>
                        <View style={[styles.alertIcon, {backgroundColor: BRAND.green}]}>
                            <Ionicons name="checkmark" size={32} color="white" />
                        </View>
                        <Text style={styles.alertTitle}>Report Sent!</Text>
                        <View style={styles.successMessageContainer}>
                            <Text style={styles.alertMessage}>Emergency responders have been notified.</Text>
                            <View style={styles.idContainer}>
                                <Text style={styles.idLabel}>REFERENCE ID</Text>
                                <Text style={styles.idValue}>{notificationId}</Text>
                            </View>
                        </View>
                        <TouchableOpacity style={[styles.alertButton, {backgroundColor: BRAND.red}]} onPress={handleModalAction}>
                            <Text style={styles.alertButtonText}>{isFirstTime ? "Complete Form" : "View Live Map"}</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: BRAND.white },
    header: { paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center' },
    backButton: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    // Removed headerTitle style as it's no longer used
    
    scrollContent: { paddingBottom: 100 }, // Extra padding for footer
    
    mediaContainer: { width: MEDIA_WIDTH, height: MEDIA_HEIGHT, alignSelf: 'center', marginTop: 10, marginBottom: 20, borderRadius: 24, overflow: "hidden", backgroundColor: "black", borderWidth: 1, borderColor: BRAND.grey },
    media: { width: "100%", height: "100%" },
    mediaBadge: { position: 'absolute', bottom: 16, right: 16, flexDirection: 'row', backgroundColor: 'rgba(0,0,0,0.7)', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, gap: 6, alignItems: 'center' },
    mediaBadgeText: { color: BRAND.white, fontSize: 13, fontWeight: '700' },
    
    detailsCard: { width: MEDIA_WIDTH, alignSelf: 'center', backgroundColor: BRAND.white, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: BRAND.grey, elevation: 2 },
    detailRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12 },
    detailLeft: { flexDirection: 'row', alignItems: 'center', gap: 16, flex: 1 },
    detailIcon: { width: 48, height: 48, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
    detailContent: { flex: 1 },
    detailLabel: { fontSize: 12, fontWeight: '800', color: BRAND.subtle, textTransform: 'uppercase', marginBottom: 4 },
    detailValue: { fontSize: 16, fontWeight: '700', color: BRAND.dark },
    divider: { height: 1, backgroundColor: BRAND.grey, marginVertical: 4 },
    otherInputContainer: { marginTop: 4, marginBottom: 12 },
    otherInput: { backgroundColor: BRAND.light, borderRadius: 12, padding: 10, fontSize: 15, color: BRAND.dark, borderWidth: 1, borderColor: BRAND.grey, minHeight: 60, textAlignVertical: 'top' },
    
    // 🟢 Removed Verification Styles (verificationStatus, verificationRow, verificationText)
    
    footer: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: BRAND.white, paddingHorizontal: 24, paddingTop: 16, paddingBottom: Platform.OS === 'ios' ? 32 : 24, flexDirection: 'row', gap: 12, borderTopWidth: 1, borderTopColor: BRAND.grey },
    retakeButton: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, borderRadius: 12, backgroundColor: BRAND.light, minWidth: 80 },
    retakeText: { fontSize: 12, fontWeight: '700', color: BRAND.dark },
    sendButton: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 16, borderRadius: 12, backgroundColor: BRAND.red },
    sendButtonDisabled: { backgroundColor: BRAND.grey, opacity: 0.5 },
    sendButtonText: { fontSize: 16, fontWeight: '800', color: BRAND.white },
    modalOverlay: { flex: 1, justifyContent: 'flex-end' },
    modalContent: { backgroundColor: BRAND.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 24, maxHeight: '80%' },
    dragHandleArea: { paddingTop: 12, paddingBottom: 20, alignItems: 'center' },
    dragIndicator: { width: 38, height: 5, backgroundColor: BRAND.grey, borderRadius: 10, marginBottom: 15 },
    modalTitle: { fontSize: 20, fontWeight: '800', color: BRAND.dark },
    typeOption: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, gap: 16, borderBottomWidth: 1, borderBottomColor: BRAND.grey },
    typeIcon: { width: 48, height: 48, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
    typeLabel: { fontSize: 16, fontWeight: '700', color: BRAND.dark, flex: 1 },
    
    alertOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 24 },
    alertCard: { width: '100%', maxWidth: 320, backgroundColor: BRAND.white, borderRadius: 24, padding: 32, alignItems: 'center' },
    alertIcon: { width: 64, height: 64, borderRadius: 32, justifyContent: 'center', alignItems: 'center', marginBottom: 20 },
    alertTitle: { fontSize: 24, fontWeight: '900', color: BRAND.dark, marginBottom: 12, textAlign: 'center' },
    
    successMessageContainer: { width: '100%', marginBottom: 24, alignItems: 'center' },
    alertMessage: { fontSize: 15, color: BRAND.subtle, textAlign: 'center', marginBottom: 20, lineHeight: 22, fontWeight: '600' },
    
    idContainer: { 
        backgroundColor: '#FFFCF0', 
        paddingVertical: 12, 
        paddingHorizontal: 20, 
        borderRadius: 8, 
        alignItems: 'center', 
        width: '100%', 
        borderWidth: 1, 
        borderColor: BRAND.yellow, 
        borderStyle: 'dashed' 
    },
    idLabel: { fontSize: 11, fontWeight: '700', color: BRAND.subtle, textTransform: 'uppercase', marginBottom: 4, letterSpacing: 1 },
    idValue: { fontSize: 20, fontWeight: '800', color: BRAND.dark, letterSpacing: 0.5 },
    
    alertButton: { width: '100%', paddingVertical: 16, borderRadius: 12, backgroundColor: BRAND.red, alignItems: 'center' },
    alertButtonText: { fontSize: 16, fontWeight: '800', color: BRAND.white },
});