import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity, ScrollView, Alert, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme';
import { supabase } from '../lib/supabase';

export const ProfileScreen = ({ navigation }: any) => {
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [videoCount, setVideoCount] = useState(0);

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data } = await supabase.from('profiles').select('*').eq('id', user.id).single();
      if (data) setProfile(data);
      
      const { count } = await supabase.from('videos').select('*', { count: 'exact', head: true }).eq('user_id', user.id);
      if (count !== null) setVideoCount(count);
    }
    setLoading(false);
  };

  const handleLogout = async () => {
    Alert.alert(
      "Déconnexion",
      "Voulez-vous vraiment quitter Fluxo ?",
      [
        { text: "Annuler", style: "cancel" },
        { text: "Déconnexion", style: "destructive", onPress: async () => await supabase.auth.signOut() }
      ]
    );
  };

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color={COLORS.accent} /></View>;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.username}>@{profile?.username || 'utilisateur'}</Text>
        <TouchableOpacity onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={26} color="#FFF" />
        </TouchableOpacity>
      </View>

      <View style={styles.statsContainer}>
        <Image 
          source={{ uri: profile?.avatar_url || 'https://i.pravatar.cc/150?img=33' }} 
          style={styles.avatar} 
        />
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{videoCount}</Text>
            <Text style={styles.statLabel}>Vidéos</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>0</Text>
            <Text style={styles.statLabel}>Abonnés</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>0</Text>
            <Text style={styles.statLabel}>Abonnements</Text>
          </View>
        </View>
      </View>

      <TouchableOpacity style={styles.editButton} onPress={() => navigation.navigate('EditProfile')}>
        <Text style={styles.editButtonText}>Modifier le profil</Text>
      </TouchableOpacity>

      <View style={styles.gridContainer}>
        <View style={styles.gridPlaceholder}>
          <Ionicons name="videocam-outline" size={40} color="#333" />
          <Text style={styles.placeholderText}>Vos vidéos apparaîtront ici</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  center: { flex: 1, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, paddingTop: 60 },
  username: { color: '#FFF', fontSize: 20, fontWeight: '800' },
  statsContainer: { alignItems: 'center', marginTop: 10 },
  avatar: { width: 100, height: 100, borderRadius: 50, borderWidth: 2, borderColor: COLORS.accent },
  statsRow: { flexDirection: 'row', marginTop: 20, width: '80%', justifyContent: 'space-around' },
  statItem: { alignItems: 'center' },
  statNumber: { color: '#FFF', fontSize: 18, fontWeight: '800' },
  statLabel: { color: '#888', fontSize: 12, marginTop: 4 },
  editButton: { backgroundColor: '#222', marginHorizontal: 20, marginTop: 25, height: 45, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  editButtonText: { color: '#FFF', fontWeight: '600' },
  gridContainer: { flex: 1, marginTop: 30, borderTopWidth: 1, borderTopColor: '#111' },
  gridPlaceholder: { alignItems: 'center', marginTop: 50 },
  placeholderText: { color: '#666', marginTop: 10 }
});
