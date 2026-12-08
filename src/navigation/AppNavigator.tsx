import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { View, StyleSheet, Text } from 'react-native';
import { Session } from '@supabase/supabase-js';
import { COLORS } from '../theme';

import { LoginScreen } from '../screens/LoginScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { EditProfileScreen } from '../screens/EditProfileScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const Placeholder = ({ name }: { name: string }) => (
  <View style={{ flex: 1, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center' }}>
    <Text style={{ color: '#FFF', fontSize: 20 }}>{name}</Text>
  </View>
);

const MainTabs = () => (
  <Tab.Navigator
    screenOptions={({ route }) => ({
      headerShown: false,
      tabBarStyle: styles.tabBar,
      tabBarShowLabel: false,
      tabBarActiveTintColor: '#FFF',
      tabBarInactiveTintColor: '#666',
      tabBarIcon: ({ color, focused }) => {
        let iconName: any;
        if (route.name === 'Accueil') iconName = focused ? 'home' : 'home-outline';
        else if (route.name === 'Découvrir') iconName = focused ? 'search' : 'search-outline';
        else if (route.name === 'Créer') return (
          <View style={styles.createBtn}><Ionicons name="add" size={28} color="#000" /></View>
        );
        else if (route.name === 'Boîte') iconName = focused ? 'chatbox' : 'chatbox-outline';
        else if (route.name === 'Profil') iconName = focused ? 'person' : 'person-outline';
        
        return <Ionicons name={iconName} size={26} color={color} />;
      },
    })}
  >
    <Tab.Screen name="Accueil" component={HomeScreen} />
    <Tab.Screen name="Découvrir" children={() => <Placeholder name="Découvrir" />} />
    <Tab.Screen name="Créer" children={() => <Placeholder name="Créer" />} />
    <Tab.Screen name="Boîte" children={() => <Placeholder name="Boîte de réception" />} />
    <Tab.Screen name="Profil" component={ProfileScreen} />
  </Tab.Navigator>
);

export const AppNavigator = ({ session }: { session: Session | null }) => {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {session && session.user ? (
        <>
          <Stack.Screen name="Main" component={MainTabs} />
          <Stack.Screen name="EditProfile" component={EditProfileScreen} options={{ presentation: 'modal' }} />
        </>
      ) : (
        <Stack.Screen name="Login" component={LoginScreen} />
      )}
    </Stack.Navigator>
  );
};

const styles = StyleSheet.create({
  tabBar: { backgroundColor: '#000', borderTopColor: '#111', borderTopWidth: 1, height: 60, paddingBottom: 5, paddingTop: 5 },
  createBtn: { width: 45, height: 30, backgroundColor: COLORS.accent, borderRadius: 8, justifyContent: 'center', alignItems: 'center', flexDirection: 'row', shadowColor: COLORS.accent, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.8, shadowRadius: 10 }
});
