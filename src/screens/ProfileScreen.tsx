import React, { useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  ScrollView,
  RefreshControl,
  Share,
  Animated,
  Easing,
  LayoutChangeEvent,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { COLORS } from '../theme';
import { supabase } from '../lib/supabase';

/* ------------------------------- Utilitaires ------------------------------- */

/** 1200 -> 1,2K · 1500000 -> 1,5M */
const formatCount = (n: number = 0) => {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace('.', ',').replace(',0', '')}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace('.', ',').replace(',0', '')}K`;
  return String(n);
};

const TABS = [
  { key: 'videos', icon: 'grid-outline', activeIcon: 'grid', emptyIcon: 'videocam-outline', emptyTitle: 'Aucune vidéo', emptyText: 'Les vidéos que vous publiez apparaîtront ici.' },
  { key: 'likes', icon: 'heart-outline', activeIcon: 'heart', emptyIcon: 'heart-outline', emptyTitle: "Aucun j'aime", emptyText: "Les vidéos que vous aimez apparaîtront ici." },
  { key: 'saved', icon: 'bookmark-outline', activeIcon: 'bookmark', emptyIcon: 'bookmark-outline', emptyTitle: 'Rien de sauvegardé', emptyText: 'Les vidéos que vous enregistrez apparaîtront ici.' },
] as const;

/* ---------------------------------- Écran ---------------------------------- */

export const ProfileScreen = ({ navigation }: any) => {
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState(0);
  const [tabsWidth, setTabsWidth] = useState(0);

  // À brancher sur vos vraies tables (vidéos, abonnés, abonnements)
  const [stats] = useState({ videos: 0, followers: 0, following: 0 });

  const indicator = useRef(new Animated.Value(0)).current;

  /* ------------------------------- Données ------------------------------- */

  const fetchProfile = useCallback(async () => {
    try {
      setError(null);
      // getSession lit la session locale : plus rapide et ne dépend pas du réseau
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) return;

      // maybeSingle : pas d'erreur si le profil n'existe pas encore
      const { data, error: err } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
      if (err) throw err;
      setProfile(data ?? {});
    } catch (e: any) {
      setError(e?.message || 'Erreur inconnue');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Recharge à chaque retour sur l'écran (ex. après "Modifier le profil")
  useFocusEffect(
    useCallback(() => {
      fetchProfile();
    }, [fetchProfile])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchProfile();
  };

  /* ------------------------------- Actions ------------------------------- */

  const handleLogout = () => {
    Alert.alert('Se déconnecter', 'Voulez-vous vraiment vous déconnecter ?', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Se déconnecter', style: 'destructive', onPress: () => supabase.auth.signOut() },
    ]);
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `Découvre mon profil sur FLUXO : @${profile?.username || 'utilisateur'}`,
      });
    } catch {
      /* annulé */
    }
  };

  const selectTab = (index: number) => {
    setActiveTab(index);
    Animated.timing(indicator, {
      toValue: index,
      duration: 250,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  };

  const onTabsLayout = (e: LayoutChangeEvent) => setTabsWidth(e.nativeEvent.layout.width);
  const tabWidth = tabsWidth / TABS.length;

  /* --------------------------------- États --------------------------------- */

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.accent} />
      </View>
    );
  }

  if (error && !profile) {
    return (
      <View style={styles.center}>
        <Ionicons name="cloud-offline-outline" size={48} color="#555" />
        <Text style={styles.errorTitle}>Impossible de charger le profil</Text>
        <Text style={styles.errorDetail}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={() => { setLoading(true); fetchProfile(); }}>
          <Text style={styles.retryText}>Réessayer</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const tab = TABS[activeTab];
  const username = profile?.username || 'utilisateur';

  /* --------------------------------- Rendu --------------------------------- */

  return (
    <View style={styles.container}>
      {/* En-tête */}
      <View style={styles.header}>
        <View style={styles.headerSide} />
        <Text style={styles.headerTitle} numberOfLines={1}>
          @{username}
        </Text>
        <View style={[styles.headerSide, { alignItems: 'flex-end' }]}>
          <TouchableOpacity
            onPress={handleLogout}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            accessibilityLabel="Se déconnecter"
          >
            <Ionicons name="log-out-outline" size={26} color="#FFF" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.accent} colors={[COLORS.accent]} />}
      >
        {/* Identité */}
        <View style={styles.identity}>
          <View style={styles.avatarRing}>
            <Image
              source={{ uri: profile?.avatar_url || 'https://i.pravatar.cc/150?img=33' }}
              style={styles.avatar}
            />
          </View>
          <Text style={styles.displayName}>{profile?.display_name || 'Nouvel Utilisateur'}</Text>
          <Text style={styles.username}>@{username}</Text>
        </View>

        {/* Stats */}
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{formatCount(stats.following)}</Text>
            <Text style={styles.statLabel}>Abonnements</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{formatCount(stats.followers)}</Text>
            <Text style={styles.statLabel}>Abonnés</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{formatCount(stats.videos)}</Text>
            <Text style={styles.statLabel}>Vidéos</Text>
          </View>
        </View>

        {/* Boutons */}
        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={styles.editButton}
            onPress={() => navigation.navigate('EditProfile')}
            activeOpacity={0.8}
          >
            <Text style={styles.editButtonText}>Modifier le profil</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.iconButton}
            onPress={handleShare}
            activeOpacity={0.8}
            accessibilityLabel="Partager le profil"
          >
            <Ionicons name="share-social-outline" size={20} color="#FFF" />
          </TouchableOpacity>
        </View>

        {/* Bio */}
        {profile?.bio ? (
          <Text style={styles.bio}>{profile.bio}</Text>
        ) : (
          <TouchableOpacity onPress={() => navigation.navigate('EditProfile')} style={styles.bioPlaceholder}>
            <Ionicons name="add" size={16} color="#888" />
            <Text style={styles.bioPlaceholderText}>Ajouter une bio</Text>
          </TouchableOpacity>
        )}

        {/* Onglets */}
        <View style={styles.tabs} onLayout={onTabsLayout}>
          {TABS.map((t, i) => (
            <TouchableOpacity key={t.key} style={styles.tabButton} onPress={() => selectTab(i)} activeOpacity={0.7}>
              <Ionicons
                name={(activeTab === i ? t.activeIcon : t.icon) as any}
                size={22}
                color={activeTab === i ? '#FFF' : '#666'}
              />
            </TouchableOpacity>
          ))}
          {tabWidth > 0 && (
            <Animated.View
              style={[
                styles.tabIndicator,
                {
                  width: tabWidth,
                  transform: [{ translateX: Animated.multiply(indicator, tabWidth) }],
                },
              ]}
            />
          )}
        </View>

        {/* Contenu de l'onglet (état vide) */}
        <View style={styles.empty}>
          <View style={styles.emptyIconWrap}>
            <Ionicons name={tab.emptyIcon as any} size={34} color="#666" />
          </View>
          <Text style={styles.emptyTitle}>{tab.emptyTitle}</Text>
          <Text style={styles.emptyText}>{tab.emptyText}</Text>
        </View>
      </ScrollView>
    </View>
  );
};

/* --------------------------------- Styles --------------------------------- */

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  center: { flex: 1, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center', padding: 24 },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 12,
  },
  headerSide: { width: 40 },
  headerTitle: { flex: 1, textAlign: 'center', color: '#FFF', fontSize: 17, fontWeight: '700' },

  identity: { alignItems: 'center', paddingTop: 12 },
  avatarRing: {
    width: 108,
    height: 108,
    borderRadius: 54,
    borderWidth: 2,
    borderColor: COLORS.accent,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  avatar: { width: 98, height: 98, borderRadius: 49, backgroundColor: '#111' },
  displayName: { color: '#FFF', fontSize: 22, fontWeight: '800' },
  username: { color: '#888', fontSize: 14, marginTop: 4 },

  statsRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 22 },
  statItem: { alignItems: 'center', minWidth: 90, paddingHorizontal: 8 },
  statDivider: { width: StyleSheet.hairlineWidth, height: 22, backgroundColor: '#333' },
  statNumber: { color: '#FFF', fontSize: 18, fontWeight: '800' },
  statLabel: { color: '#888', fontSize: 12, marginTop: 4 },

  actionsRow: { flexDirection: 'row', justifyContent: 'center', paddingHorizontal: 20, marginTop: 22 },
  editButton: {
    flex: 1,
    maxWidth: 240,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#1C1C1E',
    justifyContent: 'center',
    alignItems: 'center',
  },
  editButtonText: { color: '#FFF', fontWeight: '700', fontSize: 15 },
  iconButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#1C1C1E',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },

  bio: { color: '#DDD', fontSize: 14, lineHeight: 20, textAlign: 'center', paddingHorizontal: 32, marginTop: 16 },
  bioPlaceholder: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 16 },
  bioPlaceholderText: { color: '#888', fontSize: 14, marginLeft: 2 },

  tabs: {
    flexDirection: 'row',
    marginTop: 24,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#222',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#222',
  },
  tabButton: { flex: 1, height: 48, justifyContent: 'center', alignItems: 'center' },
  tabIndicator: { position: 'absolute', bottom: 0, left: 0, height: 2, backgroundColor: '#FFF' },

  empty: { alignItems: 'center', paddingTop: 60, paddingHorizontal: 40, paddingBottom: 60 },
  emptyIconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#111',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  emptyTitle: { color: '#FFF', fontSize: 17, fontWeight: '700' },
  emptyText: { color: '#777', fontSize: 13, textAlign: 'center', marginTop: 6, lineHeight: 18 },

  errorTitle: { color: '#AAA', fontSize: 15, marginTop: 14, marginBottom: 6 },
  errorDetail: { color: '#666', fontSize: 12, textAlign: 'center', marginBottom: 18, paddingHorizontal: 20 },
  retryButton: { backgroundColor: COLORS.accent, paddingHorizontal: 24, paddingVertical: 13, borderRadius: 24 },
  retryText: { color: '#000', fontWeight: '800' },
});
