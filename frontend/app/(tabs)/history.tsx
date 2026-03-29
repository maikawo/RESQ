import React, { useState, useCallback, useMemo } from 'react';
import { 
    View, Text, StyleSheet, FlatList, ActivityIndicator, 
    TouchableOpacity, RefreshControl, Modal, ScrollView, Image, Dimensions, StatusBar, Alert, Platform 
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { Video, ResizeMode } from 'expo-av';

import { BRAND } from '../../constants/theme';
import { API_BASE_URL } from '../../constants/config';

const FILTERS = [
    { id: 'All', label: 'All', icon: 'layers' },
    { id: 'Vehicular', label: 'Accident', icon: 'car' },
    { id: 'Medical', label: 'Medical', icon: 'medkit' },
    { id: 'Fire', label: 'Fire', icon: 'flame' },
    { id: 'Crime', label: 'Crime', icon: 'alert-circle' },
];

const getTypeStyles = (type: string) => {
    const t = type?.toLowerCase() || "";
    if (t.includes('vehicular')) return { icon: 'car', color: '#3b82f6', bg: '#dbeafe' };
    if (t.includes('medical')) return { icon: 'medkit', color: BRAND.orange, bg: '#ffedd5' };
    if (t.includes('fire')) return { icon: 'flame', color: BRAND.red, bg: '#fee2e2' };
    if (t.includes('crime')) return { icon: 'alert-circle', color: '#8b5cf6', bg: '#ede9fe' };
    return { icon: 'help-circle', color: BRAND.subtle, bg: BRAND.light };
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

const getStatusLabel = (status: string) => {
    const s = status?.toLowerCase() || "";
    if (s === 'resolved') return "ASSISTANCE COMPLETE";
    if (s === 'duplicate') return "ARCHIVED (DUPLICATE)";
    if (s === 'invalid') return "ARCHIVED (INVALID)";
    return status.toUpperCase();
};

export default function HistoryScreen() {
    const [data, setData] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [activeFilter, setActiveFilter] = useState('All');
    
    const currentYear = new Date().getFullYear();
    const [selectedYear, setSelectedYear] = useState(currentYear);
    const [showYearPicker, setShowYearPicker] = useState(false);

    const [selectedReport, setSelectedReport] = useState<any>(null);
    const [modalVisible, setModalVisible] = useState(false);

    const fetchReports = async () => {
        try {
            const response = await fetch(`${API_BASE_URL}/api/reports`);
            const json = await response.json();
            const historyData = json.filter((r: any) => 
                ['Resolved', 'Archived', 'Duplicate', 'Invalid'].includes(r.status)
            );
            setData(historyData.sort((a: any, b: any) => 
                new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
            ));
        } catch (e) {
            console.log('History Fetch Error:', e);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useFocusEffect(
        useCallback(() => {
            fetchReports();
        }, [])
    );

    const availableYears = useMemo(() => {
        const years = new Set(data.map(r => new Date(r.createdAt).getFullYear()));
        return Array.from(years).sort((a, b) => b - a);
    }, [data]);

    const groupedData = useMemo(() => {
        let filtered = data.filter(r => new Date(r.createdAt).getFullYear() === selectedYear);
        if (activeFilter !== 'All') {
            filtered = filtered.filter(r => r.incidentType.includes(activeFilter));
        }
        const groups: { title: string; data: any[] }[] = [];
        filtered.forEach(report => {
            const date = new Date(report.createdAt);
            const title = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
            let group = groups.find(g => g.title === title);
            if (!group) {
                group = { title, data: [] };
                groups.push(group);
            }
            group.data.push(report);
        });
        return groups;
    }, [data, activeFilter, selectedYear]);

    // Archive is restricted to Dec 31 only and not yet supported by the backend
    const handleArchive = () => {
        const today = new Date();
        const isEndOfYear = today.getMonth() === 11 && today.getDate() === 31; 
        if (!isEndOfYear) {
            Alert.alert("Action Restricted", "Archiving is only available at the end of the year (December 31st).");
            return;
        }
        Alert.alert("Not Available", "Archiving is not yet supported.");
    };

    // Helper to build full media URL for locally stored files
    const getMediaUrl = (mediaUrl: string) => {
        if (!mediaUrl) return null;
        if (mediaUrl.startsWith('http')) return mediaUrl;
        return `${API_BASE_URL}${mediaUrl}`;
    };

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <StatusBar barStyle="dark-content" />
            
            <View style={styles.header}>
                <View>
                    <Text style={styles.headerTitle}>Incident History</Text>
                    <Text style={styles.headerSub}>
                        {groupedData.reduce((acc, g) => acc + g.data.length, 0)} records • {selectedYear}
                    </Text>
                </View>
                <View style={styles.headerActions}>
                    <TouchableOpacity style={styles.iconBtn} onPress={() => setShowYearPicker(true)}>
                        <Ionicons name="calendar-outline" size={20} color={BRAND.dark} />
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.iconBtn, {marginLeft: 8}]} onPress={handleArchive}>
                        <Ionicons name="archive-outline" size={20} color={BRAND.dark} />
                    </TouchableOpacity>
                </View>
            </View>

            <View style={styles.filterContainer}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterContent}>
                    {FILTERS.map((filter) => (
                        <TouchableOpacity 
                            key={filter.id} 
                            style={[styles.filterChip, activeFilter === filter.id && styles.filterChipActive]}
                            onPress={() => setActiveFilter(filter.id)}
                        >
                            <Ionicons name={filter.icon as any} size={14} color={activeFilter === filter.id ? BRAND.white : BRAND.subtle} />
                            <Text style={[styles.filterText, activeFilter === filter.id && styles.filterTextActive]}>{filter.label}</Text>
                        </TouchableOpacity>
                    ))}
                </ScrollView>
            </View>

            {loading ? <View style={styles.center}><ActivityIndicator color={BRAND.red} /></View> : (
                <FlatList
                    data={groupedData}
                    keyExtractor={(item) => item.title}
                    contentContainerStyle={{ paddingBottom: 100, paddingTop: 20 }}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={fetchReports} />}
                    renderItem={({ item: group }) => (
                        <View style={styles.section}>
                            <Text style={styles.sectionHeader}>{group.title}</Text>
                            {group.data.map((report) => {
                                const typeStyle = getTypeStyles(report.incidentType);
                                return (
                                    <TouchableOpacity 
                                        key={report._id} 
                                        style={styles.card} 
                                        onPress={() => { setSelectedReport(report); setModalVisible(true); }}
                                    >
                                        <View style={[styles.cardIcon, { backgroundColor: typeStyle.bg }]}>
                                            <Ionicons name={typeStyle.icon as any} size={20} color={typeStyle.color} />
                                        </View>
                                        <View style={styles.cardBody}>
                                            <View style={styles.cardRow}>
                                                <Text style={styles.cardTitle}>{report.incidentType}</Text>
                                                <View style={[styles.miniStatus, { backgroundColor: getStatusColor(report.status) }]} />
                                            </View>
                                            <Text style={styles.cardLoc} numberOfLines={1}>{report.address || "Location unavailable"}</Text>
                                            <Text style={styles.cardTime}>
                                                {new Date(report.createdAt).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}
                                            </Text>
                                        </View>
                                        <Ionicons name="chevron-forward" size={16} color={BRAND.grey} />
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    )}
                />
            )}

            <Modal visible={modalVisible} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setModalVisible(false)}>
                {selectedReport && (
                    <View style={styles.modalContainer}>
                        <View style={styles.modalHeader}>
                            <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.backBtn}>
                                <Ionicons name="arrow-back" size={24} color={BRAND.dark} />
                            </TouchableOpacity>
                            <Text style={styles.modalTitle}>Report Details</Text>
                            <View style={{width: 40}} />
                        </View>

                        <ScrollView contentContainerStyle={styles.modalContent} showsVerticalScrollIndicator={false}>
                            <View style={styles.detailSection}>
                                <Text style={styles.sectionTitle}>STATUS</Text>
                                <View style={styles.infoCard}>
                                    <View style={styles.overviewHeader}>
                                        <View style={[styles.typeIconBig, { backgroundColor: getTypeStyles(selectedReport.incidentType).bg }]}>
                                            <Ionicons name={getTypeStyles(selectedReport.incidentType).icon as any} size={28} color={getTypeStyles(selectedReport.incidentType).color} />
                                        </View>
                                        <View style={{flex: 1}}>
                                            <Text style={styles.bigType}>{selectedReport.incidentType}</Text>
                                            <View style={styles.statusBadge}>
                                                <View style={[styles.statusDot, { backgroundColor: getStatusColor(selectedReport.status) }]} />
                                                <Text style={[styles.statusText, { color: getStatusColor(selectedReport.status) }]}>
                                                    {getStatusLabel(selectedReport.status)}
                                                </Text>
                                            </View>
                                        </View>
                                    </View>
                                    <View style={styles.divider} />
                                    <View style={styles.metaRow}>
                                        <Ionicons name="time-outline" size={16} color={BRAND.subtle} />
                                        <Text style={styles.metaText}>
                                            {new Date(selectedReport.createdAt).toLocaleDateString()} • {new Date(selectedReport.createdAt).toLocaleTimeString()}
                                        </Text>
                                    </View>
                                    <View style={styles.metaRow}>
                                        <Ionicons name="document-text-outline" size={16} color={BRAND.subtle} />
                                        <Text style={styles.metaText}>ID: #{selectedReport._id.slice(-6).toUpperCase()}</Text>
                                    </View>
                                </View>
                            </View>

                            <View style={styles.detailSection}>
                                <Text style={styles.sectionTitle}>LOCATION</Text>
                                <View style={styles.infoCard}>
                                    <View style={styles.row}>
                                        <Ionicons name="location" size={20} color={BRAND.red} />
                                        <Text style={styles.locationText}>{selectedReport.address || "Location data not available"}</Text>
                                    </View>
                                </View>
                            </View>

                            <View style={styles.detailSection}>
                                <Text style={styles.sectionTitle}>OFFICIAL RESPONSE</Text>
                                <View style={styles.infoCard}>
                                    <DetailRow icon="alert-circle" color={'#8b5cf6'} label="Priority" value={selectedReport.priority || "Standard"} />
                                    <View style={styles.divider} />
                                    <DetailRow icon="business" color={'#3b82f6'} label="Agency" value={selectedReport.assignedAgency || "Dispatch Center"} />
                                    <View style={styles.divider} />
                                    <DetailRow icon="people" color={BRAND.dark} label="Responder" value={selectedReport.respondersSent || "Emergency Unit"} />
                                </View>
                            </View>

                            {selectedReport.mediaUrl && (
                                <View style={styles.detailSection}>
                                    <Text style={styles.sectionTitle}>EVIDENCE</Text>
                                    <View style={styles.mediaContainer}>
                                        {selectedReport.mediaUrl.endsWith('.mp4') ? (
                                            <Video 
                                                source={{ uri: getMediaUrl(selectedReport.mediaUrl)! }} 
                                                style={styles.media} 
                                                useNativeControls 
                                                resizeMode={ResizeMode.COVER} 
                                                shouldPlay 
                                                isLooping 
                                            />
                                        ) : (
                                            <Image 
                                                source={{ uri: getMediaUrl(selectedReport.mediaUrl)! }} 
                                                style={styles.media} 
                                                resizeMode="cover" 
                                            />
                                        )}
                                    </View>
                                </View>
                            )}

                            <View style={styles.detailSection}>
                                <Text style={styles.sectionTitle}>TIMELINE</Text>
                                <View style={styles.timelineBox}>
                                    {selectedReport.statusHistory && selectedReport.statusHistory.length > 0 ? (
                                        [...selectedReport.statusHistory].reverse().map((log: any, i: number) => (
                                            <View key={i} style={styles.timelineItem}>
                                                <View style={styles.timelineDot} />
                                                <View style={styles.timelineContent}>
                                                    <Text style={styles.timelineMsg}>{log.message || log.status}</Text>
                                                    <Text style={styles.timelineDate}>{new Date(log.timestamp).toLocaleTimeString()} • {new Date(log.timestamp).toLocaleDateString()}</Text>
                                                </View>
                                            </View>
                                        ))
                                    ) : (
                                        <Text style={{color: BRAND.subtle, fontStyle: 'italic'}}>No detailed logs available.</Text>
                                    )}
                                </View>
                            </View>
                            <View style={{height: 40}} />
                        </ScrollView>
                    </View>
                )}
            </Modal>

            <Modal visible={showYearPicker} transparent animationType="fade">
                <View style={styles.overlay}>
                    <View style={styles.pickerCard}>
                        <Text style={styles.pickerTitle}>Select Year</Text>
                        {availableYears.map(y => (
                            <TouchableOpacity key={y} onPress={() => { setSelectedYear(y); setShowYearPicker(false); }} style={styles.pickerItem}>
                                <Text style={[styles.pickerText, selectedYear === y && {color: BRAND.red, fontWeight:'800'}]}>{y}</Text>
                            </TouchableOpacity>
                        ))}
                        <TouchableOpacity onPress={() => setShowYearPicker(false)} style={styles.closePicker}>
                            <Text style={styles.closeText}>Close</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}

const DetailRow = ({ icon, color, label, value }: any) => (
    <View style={styles.detailRow}>
        <View style={styles.rowLeft}>
            <Ionicons name={icon as any} size={18} color={color} />
            <Text style={styles.rowLabel}>{label}</Text>
        </View>
        <Text style={styles.rowValue}>{value}</Text>
    </View>
);

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: BRAND.light },
    header: { paddingHorizontal: 24, paddingVertical: 16, paddingTop: Platform.OS === 'android' ? 40 : 16, backgroundColor: BRAND.white, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    headerTitle: { fontSize: 24, fontWeight: '800', color: BRAND.dark },
    headerSub: { fontSize: 13, color: BRAND.subtle, marginTop: 8 },
    headerActions: { flexDirection: 'row' },
    iconBtn: { padding: 8, backgroundColor: BRAND.light, borderRadius: 20 },
    filterContainer: { paddingVertical: 12, backgroundColor: BRAND.white },
    filterContent: { paddingHorizontal: 24, gap: 8 },
    filterChip: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, paddingHorizontal: 14, borderRadius: 20, backgroundColor: BRAND.light, gap: 6, borderWidth: 1, borderColor: 'transparent' },
    filterChipActive: { backgroundColor: BRAND.dark, borderColor: BRAND.dark },
    filterText: { fontSize: 13, fontWeight: '600', color: BRAND.subtle },
    filterTextActive: { color: BRAND.white },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    section: { marginBottom: 24 },
    sectionHeader: { fontSize: 12, fontWeight: '700', color: BRAND.subtle, marginHorizontal: 24, marginBottom: 8, letterSpacing: 1 },
    card: { flexDirection: 'row', backgroundColor: BRAND.white, marginHorizontal: 24, marginBottom: 12, padding: 16, borderRadius: 16, alignItems: 'center', gap: 16, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: {width:0, height:2} },
    cardIcon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    cardBody: { flex: 1 },
    cardRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 },
    miniStatus: { width: 8, height: 8, borderRadius: 4 },
    cardTitle: { fontSize: 15, fontWeight: '700', color: BRAND.dark },
    cardTime: { fontSize: 12, color: BRAND.subtle, marginTop: 4 },
    cardLoc: { fontSize: 13, color: BRAND.subtle, fontWeight: '500' },
    modalContainer: { flex: 1, backgroundColor: BRAND.light },
    modalHeader: { paddingHorizontal: 24, paddingTop: 60, paddingBottom: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: BRAND.white },
    backBtn: { padding: 4 },
    modalTitle: { fontSize: 18, fontWeight: '800', color: BRAND.dark },
    modalContent: { padding: 24 },
    detailSection: { marginBottom: 24 },
    sectionTitle: { fontSize: 12, fontWeight: '800', color: BRAND.subtle, marginBottom: 8, letterSpacing: 1 },
    infoCard: { backgroundColor: BRAND.white, borderRadius: 16, padding: 16, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 10 },
    overviewHeader: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 16 },
    typeIconBig: { width: 56, height: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    bigType: { fontSize: 18, fontWeight: '800', color: BRAND.dark, marginBottom: 4 },
    statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    statusDot: { width: 8, height: 8, borderRadius: 4 },
    statusText: { fontSize: 12, fontWeight: '700' },
    metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
    metaText: { fontSize: 14, color: BRAND.subtle, fontWeight: '500' },
    row: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
    locationText: { flex: 1, fontSize: 15, color: BRAND.dark, lineHeight: 22, fontWeight: '500' },
    detailRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 },
    rowLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    rowLabel: { fontSize: 14, color: BRAND.subtle, fontWeight: '500' },
    rowValue: { fontSize: 14, fontWeight: '700', color: BRAND.dark },
    divider: { height: 1, backgroundColor: BRAND.grey, marginVertical: 12 },
    mediaContainer: { height: 200, borderRadius: 12, overflow: 'hidden', backgroundColor: 'black' },
    media: { width: '100%', height: '100%' },
    timelineBox: { paddingLeft: 12 },
    timelineItem: { flexDirection: 'row', marginBottom: 20, alignItems: 'flex-start' },
    timelineDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: BRAND.grey, marginTop: 6, marginRight: 16 },
    timelineContent: { flex: 1 },
    timelineMsg: { fontSize: 14, fontWeight: '600', color: BRAND.dark },
    timelineDate: { fontSize: 12, color: BRAND.subtle, marginTop: 2 },
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 40 },
    pickerCard: { backgroundColor: BRAND.white, borderRadius: 20, padding: 24, alignItems: 'center' },
    pickerTitle: { fontSize: 18, fontWeight: '800', color: BRAND.dark, marginBottom: 20 },
    pickerItem: { paddingVertical: 12, width: '100%', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: BRAND.light },
    pickerText: { fontSize: 16, color: BRAND.dark, fontWeight: '500' },
    closePicker: { marginTop: 20, paddingVertical: 12, width: '100%', alignItems: 'center', backgroundColor: BRAND.light, borderRadius: 12 },
    closeText: { fontSize: 14, fontWeight: '700', color: BRAND.dark },
});