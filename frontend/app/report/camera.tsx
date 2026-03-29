import * as React from "react";
import { StyleSheet, View, StatusBar, Text, TouchableOpacity, Platform, Dimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CameraView, useCameraPermissions, useMicrophonePermissions } from "expo-camera";
import { useRouter } from "expo-router";
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming, runOnJS, withSequence } from "react-native-reanimated";
import * as NavigationBar from 'expo-navigation-bar';
import { Ionicons } from '@expo/vector-icons';

// Assuming these exist in your project
import { BRAND } from '../../constants/theme';

const { width } = Dimensions.get('window');
const MARGIN_H = 16; 
const CAMERA_WIDTH = width - (MARGIN_H * 2);
const CAMERA_HEIGHT = CAMERA_WIDTH * 1.33; // 4:3 Aspect Ratio

const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
};

export default function CameraScreen() {
    const router = useRouter();
    const [cameraPermission, requestCameraPermission] = useCameraPermissions();
    const [microphonePermission, requestMicrophonePermissions] = useMicrophonePermissions();
    const cameraRef = React.useRef<CameraView>(null);

    const [mode, setMode] = React.useState<"picture" | "video">("picture");
    const [facing, setFacing] = React.useState<"back" | "front">("back");
    const [flash, setFlash] = React.useState<"off" | "on">("off");
    const [torch, setTorch] = React.useState<boolean>(false);
    const [zoom, setZoom] = React.useState(0);
    const [micOn, setMicOn] = React.useState(true);
    const [isRecording, setIsRecording] = React.useState(false);
    const [duration, setDuration] = React.useState(0);
    const [isModeSwitching, setIsModeSwitching] = React.useState(false);

    const zoomShared = useSharedValue(0);
    const startZoom = useSharedValue(0);
    const innerScale = useSharedValue(1);
    const innerRadius = useSharedValue(34); 

    const timerRef = React.useRef<ReturnType<typeof setInterval> | null>(null);
    const isRecordingRef = React.useRef(false);

    React.useEffect(() => {
        if (Platform.OS === 'android') {
            NavigationBar.setVisibilityAsync("hidden");
            NavigationBar.setBehaviorAsync("overlay-swipe");
        }
    }, []);

    const updateZoom = (val: number) => {
        const clamped = Math.min(Math.max(val, 0), 1);
        setZoom(clamped);
        zoomShared.value = clamped;
    };

    const cleanupRecordingState = React.useCallback(() => {
        setIsRecording(false);
        isRecordingRef.current = false;
        setIsModeSwitching(false);
        if (timerRef.current) {
            clearInterval(timerRef.current);
            timerRef.current = null;
        }
    }, []);

    const actuallyRecord = React.useCallback(async () => {
        if (!cameraRef.current) return;
        isRecordingRef.current = true;
        setIsRecording(true);
        setDuration(0);
        timerRef.current = setInterval(() => setDuration(p => p + 1), 1000);

        innerScale.value = withTiming(0.55, { duration: 300 });
        innerRadius.value = withTiming(8, { duration: 300 });

        try {
            const video = await cameraRef.current.recordAsync({ maxDuration: 60 });
            if (video?.uri) {
                router.push({ pathname: "/report/preview", params: { media: video.uri, type: "video" } });
            }
            cleanupRecordingState();
        } catch (e) {
            console.error("Video failed", e);
            cleanupRecordingState();
        }
    }, []);

    React.useEffect(() => {
        if (mode === 'video' && isModeSwitching && !isRecordingRef.current) {
            const t = setTimeout(() => actuallyRecord(), 50);
            return () => clearTimeout(t);
        }
    }, [mode, isModeSwitching]);

    const takePicture = React.useCallback(async () => {
        if (isRecording) return;
        innerScale.value = withSequence(withTiming(0.85, { duration: 50 }), withTiming(1, { duration: 50 }));
        
        if (cameraRef.current) {
            try {
                const photo = await cameraRef.current.takePictureAsync({ quality: 0.7 });
                if (photo?.uri) {
                    router.push({ pathname: "/report/preview", params: { media: photo.uri, type: "photo" } });
                }
            } catch (e) { console.error("Photo failed", e); }
        }
    }, [isRecording]);

    const startRecordingSequence = React.useCallback(() => {
        if (!microphonePermission?.granted) return;
        setMode("video");
        setIsModeSwitching(true);
    }, [microphonePermission]);

    const stopRecordingSequence = React.useCallback(() => {
        innerScale.value = withTiming(1, { duration: 300 });
        innerRadius.value = withTiming(34, { duration: 300 });
        if (isRecordingRef.current) cameraRef.current?.stopRecording();
    }, []);

    const tap = Gesture.Tap().maxDuration(200).onEnd(() => runOnJS(takePicture)());
    const longPress = Gesture.LongPress().minDuration(300)
        .onStart(() => runOnJS(startRecordingSequence)())
        .onFinalize(() => runOnJS(stopRecordingSequence)());
    const pinch = Gesture.Pinch()
        .onStart(() => { startZoom.value = zoomShared.value; })
        .onUpdate((e) => {
            const delta = (e.scale - 1) * 0.5;
            const next = Math.min(Math.max(startZoom.value + delta, 0), 1);
            runOnJS(updateZoom)(next);
        });

    const animatedInnerStyle = useAnimatedStyle(() => ({
        transform: [{ scale: innerScale.value }],
        borderRadius: innerRadius.value,
    }));

    if (!cameraPermission?.granted || !microphonePermission?.granted) {
        return (
            <View style={styles.loadingContainer}>
                <View style={styles.permissionCard}>
                    <View style={styles.permissionIcon}>
                        <Ionicons name="camera-outline" size={42} color={BRAND.red} />
                    </View>
                    <Text style={styles.permissionTitle}>Camera Access Required</Text>
                    <Text style={styles.permissionText}>
                        To capture emergency reports, we need access to your camera and microphone.
                    </Text>
                    <TouchableOpacity 
                        style={styles.permissionBtn}
                        onPress={() => { requestCameraPermission(); requestMicrophonePermissions(); }}
                    >
                        <Text style={styles.permissionBtnText}>Grant Permissions</Text>
                    </TouchableOpacity>
                </View>
            </View>
        );
    }

    return (
        <GestureHandlerRootView style={{ flex: 1 }}>
            <StatusBar barStyle="dark-content" backgroundColor={BRAND.white} />
            <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
                
                <View style={styles.header} />

                <GestureDetector gesture={Gesture.Race(pinch, tap, longPress)}>
                    <View style={styles.cameraContainer}>
                        <CameraView
                            ref={cameraRef}
                            style={styles.camera}
                            facing={facing}
                            flash={flash}
                            enableTorch={torch}
                            mode={mode}
                            zoom={zoom}
                            mute={!micOn}
                        >
                            {isRecording && (
                                <View style={styles.recordingBadge}>
                                    <View style={styles.recordingDot} />
                                    <Text style={styles.recordingText}>{formatTime(duration)}</Text>
                                </View>
                            )}
                            
                            <View style={styles.zoomRow}>
                                {[0, 0.5, 1].map((z) => (
                                    <TouchableOpacity 
                                        key={z} 
                                        style={[styles.zoomPill, zoom === z && styles.zoomPillActive]} 
                                        onPress={() => updateZoom(z)}
                                    >
                                        <Text style={[styles.zoomText, zoom === z && styles.zoomTextActive]}>
                                            {z === 0 ? '1' : z === 0.5 ? '2' : '3'}{zoom === z && '×'}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        </CameraView>
                    </View>
                </GestureDetector>

                <View style={styles.controlsSection}>
                    <View style={styles.controlsRow}>
                        <TouchableOpacity 
                            style={[styles.iconBtn, torch && styles.iconBtnActive]} 
                            onPress={() => setTorch(!torch)}
                        >
                            <Ionicons 
                                name={torch ? "flashlight" : "flashlight-outline"} 
                                size={22} 
                                color={torch ? BRAND.dark : BRAND.subtle} 
                            />
                        </TouchableOpacity>
                        
                        <TouchableOpacity 
                            style={[styles.iconBtn, flash === "on" && styles.iconBtnActive]} 
                            onPress={() => setFlash(flash === "on" ? "off" : "on")}
                        >
                            <Ionicons 
                                name={flash === "on" ? "flash" : "flash-off"} 
                                size={22} 
                                color={flash === "on" ? BRAND.dark : BRAND.subtle} 
                            />
                        </TouchableOpacity>

                        <TouchableOpacity 
                            style={styles.iconBtn} 
                            onPress={() => setFacing(facing === "back" ? "front" : "back")}
                        >
                            <Ionicons name="camera-reverse-outline" size={22} color={BRAND.subtle} />
                        </TouchableOpacity>

                        <TouchableOpacity 
                            style={[styles.iconBtn, micOn && styles.iconBtnMicActive]} 
                            onPress={() => setMicOn(!micOn)}
                        >
                            <Ionicons 
                                name={micOn ? "mic" : "mic-off"} 
                                size={22} 
                                color={micOn ? BRAND.white : BRAND.subtle} 
                            />
                        </TouchableOpacity>
                    </View>

                    <View style={styles.shutterArea}>
                        <GestureDetector gesture={Gesture.Race(longPress, tap)}>
                            {/* Updated ShutterOuter to remove shadows dynamically */}
                            <View style={[
                                styles.shutterOuter,
                                isRecording && { elevation: 0, shadowOpacity: 0 }
                            ]}>
                                <Animated.View style={[styles.shutterInner, animatedInnerStyle]} />
                            </View>
                        </GestureDetector>
                        <Text style={styles.hintText}>
                            {isRecording ? 'Recording...' : 'Tap for photo • Hold for video'}
                        </Text>
                    </View>
                </View>

            </SafeAreaView>
        </GestureHandlerRootView>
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
        backgroundColor: BRAND.white,
        paddingHorizontal: 24,
    },
    permissionCard: {
        alignItems: 'center',
        backgroundColor: BRAND.white,
        padding: 32,
        borderRadius: 20,
        maxWidth: 360,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 12,
        elevation: 4,
    },
    permissionIcon: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: BRAND.light,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 20,
    },
    permissionTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: BRAND.dark,
        marginBottom: 12,
        textAlign: 'center',
    },
    permissionText: {
        fontSize: 15,
        color: BRAND.subtle,
        textAlign: 'center',
        lineHeight: 22,
        marginBottom: 28,
    },
    permissionBtn: {
        backgroundColor: BRAND.red,
        paddingHorizontal: 32,
        paddingVertical: 15,
        borderRadius: 12,
        width: '100%',
    },
    permissionBtnText: {
        color: BRAND.white,
        fontSize: 16,
        fontWeight: '600',
        textAlign: 'center',
    },
    
    header: {
        height: 56,
    },

    cameraContainer: { 
        width: CAMERA_WIDTH, 
        height: CAMERA_HEIGHT, 
        alignSelf: 'center',
        borderRadius: 24, 
        overflow: "hidden", 
        backgroundColor: "black",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.15,
        shadowRadius: 20,
        elevation: 8,
    },
    camera: { flex: 1 },
    
    recordingBadge: { 
        position: 'absolute', 
        top: 20, 
        left: 20, 
        flexDirection: "row", 
        alignItems: "center", 
        backgroundColor: 'rgba(255, 59, 48, 0.95)', 
        paddingHorizontal: 12, 
        paddingVertical: 7, 
        borderRadius: 20, 
        gap: 6,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
        elevation: 3,
    },
    recordingDot: { 
        width: 6, 
        height: 6, 
        borderRadius: 3, 
        backgroundColor: 'white' 
    },
    recordingText: { 
        color: 'white', 
        fontSize: 14, 
        fontWeight: '700',
        letterSpacing: 0.2,
    },
    
    zoomRow: { 
        position: 'absolute', 
        bottom: 20, 
        alignSelf: 'center', 
        flexDirection: 'row', 
        backgroundColor: 'rgba(0, 0, 0, 0.6)', 
        borderRadius: 25, 
        padding: 4, 
        gap: 4 
    },
    zoomPill: { 
        paddingHorizontal: 16, 
        paddingVertical: 7, 
        borderRadius: 20,
        minWidth: 46,
        alignItems: 'center',
        justifyContent: 'center',
    },
    zoomPillActive: { 
        backgroundColor: BRAND.yellow 
    },
    zoomText: { 
        color: 'white', 
        fontWeight: '600', 
        fontSize: 13,
        letterSpacing: -0.2,
    },
    zoomTextActive: { 
        color: BRAND.dark,
        fontWeight: '700',
    },
    
    controlsSection: {
        flex: 1,
        justifyContent: 'space-evenly',
        paddingVertical: 16,
        paddingBottom: 24,
    },
    
    controlsRow: { 
        flexDirection: "row", 
        justifyContent: "center", 
        gap: 20,
        alignItems: "center",
        paddingHorizontal: 20,
    },
    iconBtn: { 
        width: 50, 
        height: 50, 
        borderRadius: 25, 
        backgroundColor: BRAND.light, 
        justifyContent: "center", 
        alignItems: "center",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 4,
        elevation: 2,
    },
    iconBtnActive: { 
        backgroundColor: BRAND.yellow,
    },
    iconBtnMicActive: { 
        backgroundColor: BRAND.red,
    },
    
    shutterArea: {
        alignItems: "center", 
        gap: 14,
        paddingTop: 8,
    },
    shutterOuter: { 
        width: 82, 
        height: 82, 
        borderRadius: 41, 
        borderWidth: 5, 
        borderColor: BRAND.red, 
        justifyContent: "center", 
        alignItems: "center",
        // Removed shadowColor and elevation to prevent "white shadow" glitch on Android
    },
    shutterInner: { 
        width: 66, 
        height: 66, 
        backgroundColor: BRAND.red, 
        borderRadius: 33 
    },
    hintText: { 
        fontSize: 13, 
        fontWeight: '600', 
        color: BRAND.subtle,
        letterSpacing: -0.1,
    },
});