import React, { useRef, useState, useEffect } from 'react';
import { 
    View, Text, StyleSheet, StatusBar, ScrollView, Animated, 
    PanResponder, Dimensions, ActivityIndicator 
} from 'react-native';
import Mapbox from '@rnmapbox/maps'; 
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Audio } from 'expo-av';
import * as Notifications from 'expo-notifications'; 

import { BRAND } from '../../constants/theme';
import { useReportUpdates } from '../../hooks/useReportUpdates';
import { API_BASE_URL } from '../../constants/config';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

const TIMELINE_STEPS = [
    { id: 1, label: "Reported", status: "New" }, 
    { id: 2, label: "Acknowledged", status: ["Accepted", "Escalated", "Duplicate", "Invalid"] }, 
    { id: 3, label: "Dispatched", status: "Dispatched" }, 
    { id: 4, label: "Resolved", status: "Resolved" },
];

const getCategoryIcon = (type: string) => {
    const t = type?.toLowerCase() || "";
    if (t.includes('vehicular')) return 'car';
    if (t.includes('medical')) return 'medkit';
    if (t.includes('fire')) return 'flame';
    if (t.includes('crime') || t.includes('theft')) return 'alert-circle';
    return 'help-circle';
};

const getStepFromStatus = (status: string) => {
    const s = status?.toLowerCase() || "";
    if (s === 'resolved') return 4;
    if (s === 'dispatched' || s === 'en route') return 3;
    if (s === 'accepted' || s === 'acknowledged' || s === 'escalated' || s === 'duplicate' || s === 'invalid') return 2;
    return 1;
};

const getStatusColor = (status: string) => {
    const s = status?.toLowerCase() || "";
    if (s === 'resolved') return BRAND.green;
    if (s === 'dispatched') return BRAND.yellow;
    if (s === 'accepted') return BRAND.orange;
    if (s === 'escalated') return '#5856D6'; 
    if (s === 'duplicate' || s === 'invalid') return BRAND.subtle; 
    return BRAND.red;
};

const { height: SCREEN_HEIGHT } = Dimensions.get('window');
const SHEET_MAX_HEIGHT = SCREEN_HEIGHT * 0.85; 
const SHEET_MIN_HEIGHT = SCREEN_HEIGHT * 0.55; 
const MAX_DRAG_Y = SCREEN_HEIGHT * 0.15; 
const MIN_DRAG_Y = SHEET_MAX_HEIGHT - SHEET_MIN_HEIGHT; 

export default function MapScreen() {
    const params = useLocalSearchParams();
    const mongoId = params.reportId as string; 
    
    const [reportData, setReportData] = useState<any>(null);
    const [currentStatus, setCurrentStatus] = useState("New");
    const lastStatusRef = useRef<string | null>(null);
    const [latestLog, setLatestLog] = useState("Connecting...");
    const [coords, setCoords] = useState([121.8487, 13.4463]); 
    const [responderCoords, setResponderCoords] = useState<number[] | null>(null);
    const [routeFeature, setRouteFeature] = useState<any>(null);
    
    const cameraRef = useRef<Mapbox.Camera>(null);
    const panY = useRef(new Animated.Value(MIN_DRAG_Y)).current;
    const lastGestureDy = useRef(MIN_DRAG_Y);
    const soundObject = useRef<Audio.Sound | null>(null);

    const { reportStatus, isConnected } = useReportUpdates(mongoId);

    useEffect(() => {
        const configureAudio = async () => {
            try {
                await Audio.setAudioModeAsync({
                    playsInSilentModeIOS: true,
                    staysActiveInBackground: true,
                    shouldDuckAndroid: true,
                });
            } catch (e) { console.log(e); }
        };
        configureAudio();
        return () => { if (soundObject.current) soundObject.current.unloadAsync(); };
    }, []);

    const fitCameraToFrame = (userLoc: number[], resLoc: number[] | null) => {
        if (!cameraRef.current) return;
        const bottomPadding = SHEET_MIN_HEIGHT + 60; 
        const topPadding = 80;

        if (resLoc) {
            const maxLng = Math.max(userLoc[0], resLoc[0]);
            const minLng = Math.min(userLoc[0], resLoc[0]);
            const maxLat = Math.max(userLoc[1], resLoc[1]);
            const minLat = Math.min(userLoc[1], resLoc[1]);
            cameraRef.current.fitBounds(
                [maxLng, maxLat],
                [minLng, minLat],
                [topPadding, 60, bottomPadding, 60],
                1500
            );
        } else {
            cameraRef.current.setCamera({
                centerCoordinate: userLoc,
                zoomLevel: 16,
                animationDuration: 1500,
                padding: { paddingBottom: bottomPadding, paddingLeft: 0, paddingRight: 0, paddingTop: 0 }
            });
        }
    };

    const getCompletionTime = (targetStatus: string | string[]) => {
        if (!reportData) return null;
        const targets = Array.isArray(targetStatus) ? targetStatus : [targetStatus];
        if (targets.includes('New')) {
            return new Date(reportData.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
        }
        const entry = reportData.statusHistory?.find((h: any) => targets.includes(h.status));
        return entry ? new Date(entry.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : null;
    };

    const sendSystemNotification = async (status: string, message: string) => {
        let title = "Status Update";
        let body = message || "Tap to view.";
        switch (status) {
            case 'Accepted': title = "Report Acknowledged"; break;
            case 'Escalated': title = "Report Forwarded"; body = "Forwarded to agency."; break;
            case 'Duplicate': title = "Report Merged"; body = "Duplicate report detected."; break;
            case 'Dispatched': title = "Responders Dispatched"; break;
            case 'Resolved': title = "Incident Resolved"; break;
            default: return; 
        }
        await Notifications.scheduleNotificationAsync({
            content: { title, body, sound: 'default' },
            trigger: null, 
        });
    };

    const playUpdateSound = async () => {
        try {
            if (soundObject.current) await soundObject.current.unloadAsync();
            const { sound } = await Audio.Sound.createAsync(
                require('../../assets/notification.mp3'), 
                { shouldPlay: true, volume: 1.0 }
            );
            soundObject.current = sound;
        } catch (e) { console.log(e); }
    };

    const processReportData = (data: any) => {
        setReportData(data);
        setCurrentStatus(data.status);

        let initialCoords = [121.8487, 13.4463];
        let newResCoords: number[] | null = null;

        if (data.location?.coordinates) {
            initialCoords = data.location.coordinates;
            if (Math.abs(coords[0] - initialCoords[0]) > 0.0001) {
                 setCoords(initialCoords);
            }
        }

        if (data.responderCoordinates) {
            const rLng = Number(data.responderCoordinates.long || data.responderCoordinates.longitude);
            const rLat = Number(data.responderCoordinates.lat || data.responderCoordinates.latitude);
            if (!isNaN(rLng) && !isNaN(rLat)) {
                newResCoords = [rLng, rLat];
                setResponderCoords(newResCoords);
                setRouteFeature({
                    type: 'Feature',
                    properties: {},
                    geometry: { type: 'LineString', coordinates: [initialCoords, newResCoords] },
                });
            }
        }

        if (data.statusHistory?.length > 0) {
            const reversedHistory = [...data.statusHistory].reverse();
            setLatestLog(reversedHistory[0].message || data.status);
        }

        fitCameraToFrame(initialCoords, newResCoords);
    };

    useEffect(() => {
        if (!reportStatus || reportStatus._id !== mongoId) return;
        const incomingStatus = reportStatus.status;
        if (lastStatusRef.current === null) {
            lastStatusRef.current = incomingStatus;
            processReportData(reportStatus);
            return; 
        }
        if (incomingStatus !== lastStatusRef.current) {
            const lastMsg = reportStatus.statusHistory?.slice(-1)[0]?.message || "";
            if (['Accepted', 'Escalated', 'Dispatched', 'Resolved'].includes(incomingStatus)) {
                playUpdateSound();
                sendSystemNotification(incomingStatus, lastMsg);
            }
            lastStatusRef.current = incomingStatus;
        }
        processReportData(reportStatus);
    }, [reportStatus]);

    const panResponder = useRef(
        PanResponder.create({
            onMoveShouldSetPanResponder: (_, gestureState) => Math.abs(gestureState.dy) > 10,
            onPanResponderGrant: () => { panY.setOffset(lastGestureDy.current); panY.setValue(0); },
            onPanResponderMove: (_, gestureState) => {
                const newValue = lastGestureDy.current + gestureState.dy;
                if (newValue >= MAX_DRAG_Y && newValue <= MIN_DRAG_Y) panY.setValue(gestureState.dy);
            },
            onPanResponderRelease: (_, gestureState) => {
                panY.flattenOffset();
                const currentY = lastGestureDy.current + gestureState.dy;
                let target = MIN_DRAG_Y;
                if (gestureState.vy < -0.5) target = MAX_DRAG_Y;
                else if (gestureState.vy > 0.5) target = MIN_DRAG_Y;
                else if (currentY < (MAX_DRAG_Y + MIN_DRAG_Y) / 2) target = MAX_DRAG_Y;
                Animated.spring(panY, { toValue: target, useNativeDriver: true, tension: 60, friction: 9 }).start();
                lastGestureDy.current = target;
            }
        })
    ).current;

    const currentStep = getStepFromStatus(currentStatus);

    if (!reportData) return <View style={styles.loadingContainer}><ActivityIndicator size="large" color={BRAND.red} /></View>;

    return (
        <View style={styles.container}>
            <StatusBar barStyle="dark-content" backgroundColor="transparent" translucent />

            <View style={[styles.connectionBadge, { backgroundColor: isConnected ? BRAND.green : BRAND.red }]}>
                <View style={[styles.connectionDot, { backgroundColor: BRAND.white }]} />
                <Text style={styles.connectionText}>{isConnected ? 'LIVE' : 'OFFLINE'}</Text>
            </View>

            <View style={styles.mapContainer}>
                <Mapbox.MapView 
                    style={styles.map}
                    styleURL={Mapbox.StyleURL.Street}
                    logoEnabled={false} scaleBarEnabled={false} attributionEnabled={false}
                >
                    <Mapbox.Camera 
                        ref={cameraRef} 
                        zoomLevel={15} 
                        centerCoordinate={coords} 
                        animationMode="flyTo" 
                        animationDuration={1500} 
                    />
                    
                    {routeFeature && (
                        <Mapbox.ShapeSource id="routeSource" shape={routeFeature}>
                            <Mapbox.LineLayer 
                                id="routeLine" 
                                style={{ lineColor: BRAND.yellow, lineWidth: 4, lineCap: 'round', lineDasharray: [2, 2] }} 
                            />
                        </Mapbox.ShapeSource>
                    )}

                    <Mapbox.PointAnnotation id="user" coordinate={coords}>
                        <View style={[styles.mapMarker, { backgroundColor: BRAND.red }]}>
                            <Ionicons name="location-sharp" size={24} color={BRAND.white} />
                        </View>
                    </Mapbox.PointAnnotation>

                    {responderCoords && (
                        <Mapbox.PointAnnotation 
                            key={`responder-${responderCoords[0]}-${responderCoords[1]}`} 
                            id="responder" 
                            coordinate={responderCoords}
                        >
                            <View style={[styles.mapMarker, { backgroundColor: BRAND.yellow }]}>
                                <Ionicons name="car-sport" size={20} color={BRAND.dark} />
                            </View>
                        </Mapbox.PointAnnotation>
                    )}
                </Mapbox.MapView>
            </View>

            <Animated.View style={[styles.sheet, { 
                height: SHEET_MAX_HEIGHT, 
                transform: [{ translateY: panY.interpolate({ inputRange: [MAX_DRAG_Y, MIN_DRAG_Y], outputRange: [MAX_DRAG_Y, MIN_DRAG_Y], extrapolate: 'clamp' }) }] 
            }]}>
                <View {...panResponder.panHandlers} style={styles.sheetHeader}>
                    <View style={styles.dragPill} />
                    <View style={styles.headerRow}>
                        <View style={styles.incidentIconContainer}>
                            <Ionicons name={getCategoryIcon(reportData.incidentType) as any} size={28} color={BRAND.red} />
                        </View>
                        <View style={styles.incidentInfo}>
                            <Text style={styles.incidentTitle}>{reportData.incidentType}</Text> 
                            <View style={styles.locationRow}>
                                <Ionicons name="location-outline" size={14} color={BRAND.subtle} />
                                <Text style={styles.incidentLocation} numberOfLines={1}>
                                    {reportData.address || "Tracking location..."}
                                </Text>
                            </View>
                        </View>
                        <View style={styles.idBadge}>
                            <Text style={styles.idLabel}>ID NO.</Text>
                            <Text style={styles.idText}>#{mongoId.slice(-6).toUpperCase()}</Text>
                        </View>
                    </View>
                </View>

                <ScrollView 
                    style={styles.sheetBody} 
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={{ paddingBottom: 200 }} 
                >
                    <View style={[styles.updateBox, { borderLeftColor: BRAND.red }]}>
                        <View style={styles.updateHeader}>
                            <Ionicons name="chatbubble-ellipses" size={16} color={BRAND.red} />
                            <Text style={[styles.updateLabel, { color: BRAND.red }]}>
                                {currentStatus === 'Resolved' ? 'INCIDENT RESOLVED' : 
                                 currentStatus === 'Duplicate' ? 'REPORT CLOSED' : 
                                 currentStatus === 'Invalid' ? 'REPORT CLOSED' : 'LATEST UPDATE'}
                            </Text>
                        </View>
                        <Text style={styles.updateText}>"{latestLog}"</Text>
                    </View>
                    
                    <View style={styles.timelineSection}>
                        <Text style={styles.sectionTitle}>RESPONSE PROGRESS</Text>
                        <View style={styles.timeline}>
                            {TIMELINE_STEPS.map((step, i) => {
                                const isDone = currentStep >= step.id;
                                const isCurrent = currentStep === step.id;
                                const completedTime = isDone ? getCompletionTime(step.status) : null;
                                const isDuplicate = currentStatus === 'Duplicate' || currentStatus === 'Invalid';

                                return (
                                    <View key={step.id} style={styles.stepRow}>
                                        <View style={styles.stepLeft}>
                                            <View style={[styles.stepCircle, { 
                                                backgroundColor: isDone ? BRAND.green : BRAND.white, 
                                                borderColor: isDone ? BRAND.green : BRAND.grey, 
                                                borderWidth: isCurrent ? 3 : 2
                                            }]}>
                                                {isDone && <Ionicons name="checkmark" size={12} color={BRAND.white} />}
                                            </View>
                                            {i < TIMELINE_STEPS.length - 1 && (
                                                <View style={[styles.stepLine, { backgroundColor: isDone ? BRAND.green : BRAND.grey }]} />
                                            )}
                                        </View>
                                        <View style={styles.stepContent}>
                                            <View style={{flex: 1}}>
                                                <Text style={[styles.stepText, { 
                                                    color: isDone ? BRAND.dark : BRAND.subtle, 
                                                    fontWeight: isCurrent ? '800' : isDone ? '700' : '500' 
                                                }]}>
                                                    {step.label}
                                                </Text>
                                                {isDone && step.label === "Acknowledged" && currentStatus === 'Escalated' && (
                                                    <Text style={[styles.stepSubtext, {color: '#5856D6'}]}>Forwarded to Agency</Text>
                                                )}
                                                {isDone && step.label === "Acknowledged" && isDuplicate && (
                                                    <Text style={[styles.stepSubtext, {color: BRAND.subtle, fontWeight: '700'}]}>Info is duplicated. Report closed.</Text>
                                                )}
                                                {isCurrent && !isDone && !isDuplicate && (
                                                    <Text style={styles.stepSubtext}>In Progress...</Text>
                                                )}
                                                {isDone && step.label === "Dispatched" && !isDuplicate && (
                                                    <View style={styles.infoBox}>
                                                        <View style={styles.infoRow}>
                                                            <Text style={styles.infoText}><Text style={{fontWeight: '700'}}>ETA:</Text> {reportData.eta || "10m"}</Text>
                                                            <Text style={styles.infoText}><Text style={{fontWeight: '700'}}>Prio:</Text> {reportData.priority || "High"}</Text>
                                                        </View>
                                                        <Text style={[styles.infoText, {marginTop: 2}]}><Text style={{fontWeight: '700'}}>Team:</Text> {reportData.respondersSent || "Emergency Unit"}</Text>
                                                    </View>
                                                )}
                                            </View>
                                            {completedTime && (
                                                <Text style={styles.stepTime}>{completedTime}</Text>
                                            )}
                                        </View>
                                    </View>
                                );
                            })}
                        </View>
                    </View>
                </ScrollView>
            </Animated.View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: BRAND.light },
    loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: BRAND.white },
    mapContainer: { flex: 1 },
    map: { flex: 1 },
    mapMarker: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', shadowColor: "#000", shadowOpacity: 0.3, elevation: 8, borderWidth: 3, borderColor: BRAND.white },
    connectionBadge: { position: 'absolute', top: 60, right: 16, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, zIndex: 100, elevation: 5, gap: 6, shadowColor: '#000', shadowOpacity: 0.2 },
    connectionDot: { width: 8, height: 8, borderRadius: 4 },
    connectionText: { color: BRAND.white, fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
    sheet: { position: 'absolute', bottom: 0, width: '100%', backgroundColor: BRAND.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, shadowColor: "#000", shadowOpacity: 0.2, elevation: 20, zIndex: 20 },
    sheetHeader: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 20, backgroundColor: BRAND.white, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
    dragPill: { width: 40, height: 5, backgroundColor: BRAND.grey, borderRadius: 10, alignSelf: 'center', marginBottom: 20 },
    headerRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
    incidentIconContainer: { width: 56, height: 56, borderRadius: 16, backgroundColor: '#FFF1F2', alignItems: 'center', justifyContent: 'center' },
    incidentInfo: { flex: 1 },
    incidentTitle: { fontSize: 20, fontWeight: '800', color: BRAND.dark, marginBottom: 4 },
    locationRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    incidentLocation: { fontSize: 14, color: BRAND.subtle, fontWeight: '500', flex: 1 },
    idBadge: { backgroundColor: '#F3F4F6', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: '#E5E7EB', minWidth: 80, alignItems: 'center' },
    idLabel: { fontSize: 9, fontWeight: '700', color: '#9CA3AF', marginBottom: 2 },
    idText: { fontWeight: '800', fontSize: 14, color: '#4B5563', letterSpacing: 0.5 },
    sheetBody: { paddingHorizontal: 24 },
    sectionTitle: { fontSize: 11, fontWeight: '800', color: BRAND.subtle, letterSpacing: 1, marginBottom: 16 },
    updateBox: { backgroundColor: BRAND.light, padding: 20, borderRadius: 16, borderLeftWidth: 4, marginBottom: 32 },
    updateHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
    updateLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
    updateText: { fontSize: 16, fontWeight: '700', color: BRAND.dark, lineHeight: 24 },
    timelineSection: { marginBottom: 32 },
    timeline: { paddingLeft: 4 },
    stepRow: { flexDirection: 'row', marginBottom: 24, alignItems: 'flex-start' }, 
    stepLeft: { alignItems: 'center', marginRight: 16, width: 24 },
    stepCircle: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', zIndex: 1, borderWidth: 2 },
    stepLine: { width: 2, flex: 1, position: 'absolute', top: 24, bottom: -24, zIndex: 0 },
    stepContent: { flex: 1, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
    stepText: { fontSize: 16 },
    stepSubtext: { fontSize: 12, color: BRAND.subtle, fontWeight: '600', marginTop: 2, fontStyle: 'italic' },
    stepTime: { fontSize: 13, fontWeight: '700', color: BRAND.green, paddingTop: 4 }, 
    infoBox: { marginTop: 6, backgroundColor: '#F0FFF4', padding: 8, borderRadius: 8, borderWidth: 1, borderColor: '#C6F6D5' },
    infoRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
    infoText: { fontSize: 12, color: '#2F855A', marginBottom: 2 },
});