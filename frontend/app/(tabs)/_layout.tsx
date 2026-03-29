import { Tabs } from 'expo-router';
import React from 'react';
import { Ionicons } from '@expo/vector-icons';
import { View } from 'react-native';
import { BRAND } from '../../constants/theme';

const TabIcon = ({ name, color, focused }: any) => (
    <View style={{ opacity: focused ? 1 : 0.6 }}>
        <Ionicons name={name} size={24} color={color} />
    </View>
);

export default function TabLayout() {
    return (
        <Tabs screenOptions={{
            headerShown: false,
            tabBarActiveTintColor: BRAND.red,
            tabBarInactiveTintColor: BRAND.subtle,
            tabBarStyle: { height: 70, paddingBottom: 10, paddingTop: 10 }
        }}>
            {/* Hidden utility screens */}
            <Tabs.Screen name="index" options={{ href: null }} />
            <Tabs.Screen name="preview" options={{ href: null }} />

            <Tabs.Screen name="history" options={{
                title: 'History',
                tabBarIcon: (p) => <TabIcon name={p.focused ? "time" : "time-outline"} {...p} />
            }} />
            <Tabs.Screen name="maps" options={{
                title: 'Live Map',
                tabBarIcon: (p) => <TabIcon name={p.focused ? "location" : "location-outline"} {...p} />
            }} />
            <Tabs.Screen name="camera" options={{
                title: 'Report',
                tabBarIcon: (p) => <TabIcon name={p.focused ? "camera" : "camera-outline"} {...p} />
            }} />
        </Tabs>
    );
}