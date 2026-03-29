import React, { useState } from 'react';
import { 
    View, Text, TextInput, StyleSheet, TouchableOpacity, 
    Alert, SafeAreaView, KeyboardAvoidingView, Platform, ActivityIndicator 
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from "@expo/vector-icons";
import { BRAND } from '../../constants/theme';
const API_BASE_URL = "http://192.168.145.23:8080";

export default function ContactInfoScreen() {
    const router = useRouter();
    const { reportId } = useLocalSearchParams(); 

    const [name, setName] = useState('');
    const [phone, setPhone] = useState('');
    
    // Error States
    const [nameError, setNameError] = useState('');
    const [phoneError, setPhoneError] = useState('');
    
    const [loading, setLoading] = useState(false);

    const handleNameChange = (text: string) => {
        setName(text);
        if (text.length > 0) {
            const isValid = /^[a-zA-Z\s]*$/.test(text);
            if (!isValid) setNameError("Invalid character. Use letters only.");
            else setNameError('');
        } else setNameError('');
    };

    const handlePhoneChange = (text: string) => {
        setPhone(text);
        if (text.length === 0) { setPhoneError(''); return; }
        // Strict Philippine Mobile Number Validation
        if (/[^0-9]/.test(text)) { setPhoneError("Invalid character. Numbers only."); return; }
        if (text.length >= 1 && text[0] !== '0') { setPhoneError("Must start with 09."); return; }
        if (text.length >= 2 && !text.startsWith('09')) { setPhoneError("Must start with 09."); return; }
        if (text.length > 11) { setPhoneError("Too long. Max 11 digits."); return; }
        setPhoneError('');
    };

    const handleContinue = async () => {
        setNameError('');
        setPhoneError('');
        
        const cleanName = name.trim();
        const cleanPhone = phone.trim();
        let valid = true;

        // Validation Logic
        if (!cleanName) { setNameError("Full name is required."); valid = false; }
        else if (!/^[a-zA-Z\s]+$/.test(cleanName)) { setNameError("Invalid name. Letters only."); valid = false; }

        if (!cleanPhone) { setPhoneError("Phone number is required."); valid = false; }
        else if (cleanPhone.length !== 11 || !cleanPhone.startsWith('09')) { setPhoneError("Invalid format. Must be 11 digits."); valid = false; }

        if (!valid) return;

        // Prevent submitting without a Report ID (Edge case protection)
        if (!reportId) {
            Alert.alert("Error", "Report ID missing. Returning to map.");
            router.replace("/(tabs)/maps");
            return;
        }

        setLoading(true);

        // 🟢 SAFETY TIMEOUT: If server takes >5s, we force navigation so user isn't stuck
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000);

        try {
            // 1. Save locally for future auto-fill
            const userInfo = { name: cleanName, phone: cleanPhone };
            await AsyncStorage.setItem('user_contact_info', JSON.stringify(userInfo));

            // 2. Send to Server (Updates the specific report from 'Anonymous' to this User)
            // The keys 'reporterName' and 'reporterPhone' MATCH your backend controller
            const response = await fetch(`${API_BASE_URL}/api/reports/${reportId}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ reporterName: cleanName, reporterPhone: cleanPhone }),
                signal: controller.signal
            });

            clearTimeout(timeoutId);

            if (response.ok) {
                console.log("✅ Contact info linked to report on server");
            } else {
                console.log("⚠️ Server updated failed, but local save worked");
            }

            // 🟢 SUCCESS: Go to Map with the Report ID highlighted
            router.replace({ pathname: "/(tabs)/maps", params: { reportId } });

        } catch (error) {
            console.log("Network error or timeout, forcing navigation:", error);
            // 🟢 FAILSAFE: Even if server fails, let user through
            router.replace({ pathname: "/(tabs)/maps", params: { reportId } });
        } finally {
            setLoading(false);
        }
    };

    return (
        <SafeAreaView style={styles.container}>
            <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
                <View style={styles.content}>
                    <View style={styles.header}>
                        <View style={styles.iconContainer}>
                            <Ionicons name="person-circle" size={48} color={BRAND.red} />
                        </View>
                        <Text style={styles.title}>User Contact Info</Text>
                        <Text style={styles.subtitle}>Responders need your details to coordinate the rescue.</Text>
                    </View>

                    <View style={styles.form}>
                        {/* NAME INPUT */}
                        <View style={styles.inputGroup}>
                            <Text style={styles.label}>Full Name</Text>
                            <TextInput 
                                style={[styles.input, nameError ? styles.inputError : null]} 
                                placeholder="Juan Dela Cruz" 
                                placeholderTextColor={BRAND.subtle}
                                value={name} 
                                onChangeText={handleNameChange}
                                autoCapitalize="words" 
                            />
                            {nameError ? (
                                <View style={styles.errorRow}>
                                    <Ionicons name="alert-circle" size={14} color={BRAND.red} />
                                    <Text style={styles.errorText}>{nameError}</Text>
                                </View>
                            ) : null}
                        </View>

                        {/* PHONE INPUT */}
                        <View style={styles.inputGroup}>
                            <Text style={styles.label}>Mobile Number</Text>
                            <TextInput 
                                style={[styles.input, phoneError ? styles.inputError : null]} 
                                placeholder="09171234567" 
                                placeholderTextColor={BRAND.subtle}
                                value={phone} 
                                onChangeText={handlePhoneChange} 
                                keyboardType="phone-pad" 
                                maxLength={11} 
                            />
                            {phoneError ? (
                                <View style={styles.errorRow}>
                                    <Ionicons name="alert-circle" size={14} color={BRAND.red} />
                                    <Text style={styles.errorText}>{phoneError}</Text>
                                </View>
                            ) : null}
                        </View>
                    </View>

                    <TouchableOpacity style={styles.saveButton} onPress={handleContinue} disabled={loading}>
                        {loading ? (
                            <ActivityIndicator color="white" />
                        ) : (
                            <Text style={styles.saveButtonText}>Save & View Map</Text>
                        )}
                    </TouchableOpacity>
                </View>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: BRAND.white },
    content: { flex: 1, padding: 24, justifyContent: 'center' },
    header: { alignItems: 'center', marginBottom: 32 },
    iconContainer: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#FFF1F2', justifyContent: 'center', alignItems: 'center', marginBottom: 16 },
    title: { fontSize: 24, fontWeight: '800', color: BRAND.dark, textAlign: 'center' },
    subtitle: { fontSize: 15, color: BRAND.subtle, textAlign: 'center', marginTop: 8, paddingHorizontal: 20 },
    form: { gap: 20, marginBottom: 32 },
    inputGroup: { gap: 8 },
    label: { fontSize: 13, fontWeight: '700', color: BRAND.dark, textTransform: 'uppercase' },
    input: { 
        backgroundColor: BRAND.light, 
        borderRadius: 12, 
        padding: 16, 
        fontSize: 16, 
        borderWidth: 1, 
        borderColor: BRAND.grey, 
        color: BRAND.dark 
    },
    inputError: { 
        borderColor: BRAND.red, 
        backgroundColor: '#FFF5F5' 
    },
    errorRow: { 
        flexDirection: 'row', 
        alignItems: 'center', 
        gap: 4, 
        marginTop: 4,
        paddingLeft: 4
    },
    errorText: { 
        color: BRAND.red, 
        fontSize: 12, 
        fontWeight: '600' 
    },
    saveButton: { backgroundColor: BRAND.red, borderRadius: 12, paddingVertical: 16, alignItems: 'center' },
    saveButtonText: { color: 'white', fontSize: 16, fontWeight: '700' },
});