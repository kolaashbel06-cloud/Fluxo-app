import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { View, StyleSheet, Text, Platform } from 'react-native';
import { Session } from '@supabase/supabase-js';
import { COLORS } from '../theme';

import { LoginScreen } from '../screens/LoginScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { EditProfileScreen } from '../screens/EditProfileScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

/* ------------------------- Écrans « bientôt disponible » ------------------------- */

// Définis une seule fois (et non via `children={() => ...}`) pour éviter
// que React ne les recrée et ne les remonte à chaque rendu.
const ComingSoon = ({ title, icon }: { title: string; icon: keyof typeof Ionicons.glyphMap }) => (
  <View style={styles.placeholder}>
    <View style={styles.placeholderIcon}>
      <Ionicons name={icon} size={34} color="#666" />
    </View>
    <Text style={styles.placeholderTitle}>{title}</Text>
    <Text style={styles.placeholderText}>Bientôt disponible</Text>
  </View>
);

const DiscoverScreen = () => <ComingSoon title="Découvrir" icon="search-outline" />;
const CreateScreen = () => <ComingSoon title="Créer" icon="videocam-outline" />;
const InboxScreen = () => <ComingSoon title="Boîte de réception" icon="chatbubbles-outline" />;

/* --------------------------------- Icônes --------------------------------- */

const TAB_ICONS: Record<string, { active: keyof typeof Ionicons.glyphMap; inactive: keyof typeof Ionicons.glyphMap }> = {
  Accueil: { active: 'home', inactive: 'home-outline' },
  Découvrir: { active: 'search', inactive: 'search-outline' },
  Boîte: { active: 'chatbubbles', inactive: 'chatbubbles-outline' },
  Profil: { active: 'person', inactive: 'person-outline' },
};

/* ---------------------------------- Onglets ---------------------------------- */

const MainTabs = () => {
  // Tient compte de la barre de geste (iPhone) et des boutons Android
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, Platform.OS === 'android' ? 8 : 0);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarShowLabel: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: '#FFF',
        tabBarInactiveTintColor: '#666',
        tabBarStyle: [styles.tabBar, { height: 56 + bottomInset, paddingBottom: bottomInset }],
        tabBarItemStyle: styles.tabItem,
        tabBarAccessibilityLabel: route.name,
        tabBarIcon: ({ color, focused }) => {
          if (route.name === 'Créer') {
            return (
              <View style={styles.createBtn}>
                <Ionicons name="add" size={28} color="#000" />
              </View>
            );
          }
          const icons = TAB_ICONS[route.name];
          return <Ionicons name={focused ? icons.active : icons.inactive} size={27} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Accueil" component={HomeScreen} />
      <Tab.Screen name="Découvrir" component={DiscoverScreen} />
      <Tab.Screen name="Créer" component={CreateScreen} />
      <Tab.Screen name="Boîte" component={InboxScreen} />
      <Tab.Screen name="Profil" component={ProfileScreen} />
    </Tab.Navigator>
  );
};

/* -------------------------------- Navigation -------------------------------- */

export const AppNavigator = ({ session }: { session: Session | null }) => {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: '#000' }, // évite le flash blanc entre écrans
      }}
    >
      {session?.user ? (
        <>
          <Stack.Screen name="Main" component={MainTabs} />
          <Stack.Screen
            name="EditProfile"
            component={EditProfileScreen}
            options={{
              presentation: 'modal',
              // Empêche de fermer par glissement : l'écran demande confirmation
              // s'il y a des modifications non enregistrées.
              gestureEnabled: false,
            }}
          />
        </>
      ) : (
        <Stack.Screen name="Login" component={LoginScreen} options={{ animation: 'fade' }} />
      )}
    </Stack.Navigator>
  );
};

/* ---------------------------------- Styles ---------------------------------- */

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: '#000',
    borderTopColor: '#1A1A1A',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 8,
    elevation: 0,
  },
  tabItem: { justifyContent: 'center' },

  createBtn: {
    width: 50,
    height: 34,
    backgroundColor: COLORS.accent,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: COLORS.accent,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 12,
    elevation: 8, // l'ombre colorée n'existe que sur iOS ; ceci donne un relief sur Android
  },

  placeholder: { flex: 1, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center', padding: 24 },
  placeholderIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#111',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  placeholderTitle: { color: '#FFF', fontSize: 20, fontWeight: '700' },
  placeholderText: { color: '#666', marginTop: 8 },
});
