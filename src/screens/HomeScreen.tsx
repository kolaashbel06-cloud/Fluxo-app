import React, { useRef, useState, useEffect, useCallback } from 'react';
import {
  FlatList,
  View,
  StyleSheet,
  ActivityIndicator,
  Text,
  TouchableOpacity,
  RefreshControl,
  LayoutChangeEvent,
} from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useStore, Video } from '../store/useStore';
import { VideoItem } from '../components/VideoItem';
import { COLORS } from '../theme';
import { supabase } from '../lib/supabase';

const PAGE_SIZE = 8;

export const HomeScreen = () => {
  const { videos, setVideos, setLikedVideoIds } = useStore();
  const isFocused = useIsFocused(); // false quand on change d'onglet : les vidéos se mettent en pause

  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(false);
  const [itemHeight, setItemHeight] = useState(0); // hauteur réelle de la zone (hors barre d'onglets)

  const pageRef = useRef(0);
  const hasMoreRef = useRef(true);
  const fetchingRef = useRef(false);

  /* ------------------------------- Données ------------------------------- */

  const loadPage = useCallback(
    async (reset = false) => {
      if (fetchingRef.current) return;
      if (!reset && !hasMoreRef.current) return;
      fetchingRef.current = true;

      try {
        const page = reset ? 0 : pageRef.current;
        const from = page * PAGE_SIZE;

        const { data, error: err } = await supabase
          .from('videos')
          .select('*, profiles(display_name, username, avatar_url)')
          .order('created_at', { ascending: false })
          .range(from, from + PAGE_SIZE - 1);
        if (err) throw err;

        const rows = (data ?? []) as unknown as Video[];
        hasMoreRef.current = rows.length === PAGE_SIZE;
        pageRef.current = page + 1;

        if (reset) {
          setVideos(rows);
        } else {
          // Évite les doublons si de nouvelles vidéos arrivent entre deux pages
          const current = useStore.getState().videos;
          const known = new Set(current.map((v) => v.id));
          setVideos([...current, ...rows.filter((v) => !known.has(v.id))]);
        }
        setError(false);
      } catch {
        if (reset) setError(true);
      } finally {
        fetchingRef.current = false;
      }
    },
    [setVideos]
  );

  const loadLikes = useCallback(async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;
      const { data: likes } = await supabase.from('likes').select('video_id').eq('user_id', user.id);
      if (likes) setLikedVideoIds(likes.map((l) => l.video_id));
    } catch {
      /* les likes sont secondaires : on n'empêche pas l'affichage du feed */
    }
  }, [setLikedVideoIds]);

  // Vidéos et likes en parallèle (plus rapide qu'à la suite)
  useEffect(() => {
    (async () => {
      await Promise.all([loadPage(true), loadLikes()]);
      setLoading(false);
    })();
  }, [loadPage, loadLikes]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([loadPage(true), loadLikes()]);
    setCurrentIndex(0);
    setRefreshing(false);
  }, [loadPage, loadLikes]);

  const onEndReached = useCallback(async () => {
    if (fetchingRef.current || !hasMoreRef.current) return;
    setLoadingMore(true);
    await loadPage(false);
    setLoadingMore(false);
  }, [loadPage]);

  /* ----------------------------- Vidéo visible ----------------------------- */

  const onViewableItemsChanged = useRef(({ viewableItems }: any) => {
    if (viewableItems.length > 0 && viewableItems[0].index != null) {
      setCurrentIndex(viewableItems[0].index);
    }
  }).current;

  // Doit rester stable (une nouvelle valeur à chaque rendu provoque une erreur FlatList)
  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 60 }).current;

  const onLayout = (e: LayoutChangeEvent) => {
    const h = Math.round(e.nativeEvent.layout.height);
    if (h > 0 && h !== itemHeight) setItemHeight(h);
  };

  const renderItem = useCallback(
    ({ item, index }: { item: Video; index: number }) => (
      <View style={{ height: itemHeight, overflow: 'hidden' }}>
        <VideoItem item={item} isVisible={isFocused && index === currentIndex} />
      </View>
    ),
    [itemHeight, currentIndex, isFocused]
  );

  const getItemLayout = useCallback(
    (_: any, index: number) => ({ length: itemHeight, offset: itemHeight * index, index }),
    [itemHeight]
  );

  /* --------------------------------- États --------------------------------- */

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.accent} />
      </View>
    );
  }

  if (error && videos.length === 0) {
    return (
      <View style={styles.center}>
        <Ionicons name="cloud-offline-outline" size={48} color="#555" />
        <Text style={styles.stateTitle}>Impossible de charger le fil</Text>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={() => {
            setLoading(true);
            loadPage(true).then(() => setLoading(false));
          }}
        >
          <Text style={styles.retryText}>Réessayer</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (videos.length === 0) {
    return (
      <View style={styles.center}>
        <Ionicons name="videocam-outline" size={48} color="#555" />
        <Text style={styles.stateTitle}>Aucune vidéo pour le moment</Text>
        <TouchableOpacity style={styles.retryButton} onPress={onRefresh}>
          <Text style={styles.retryText}>Actualiser</Text>
        </TouchableOpacity>
      </View>
    );
  }

  /* --------------------------------- Rendu --------------------------------- */

  return (
    <View style={styles.container} onLayout={onLayout}>
      {itemHeight > 0 && (
        <FlatList
          data={videos}
          renderItem={renderItem}
          keyExtractor={(item) => item.id}
          extraData={currentIndex}
          getItemLayout={getItemLayout}
          pagingEnabled
          snapToInterval={itemHeight}
          snapToAlignment="start"
          decelerationRate="fast"
          disableIntervalMomentum
          showsVerticalScrollIndicator={false}
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={viewabilityConfig}
          // Performances : on ne garde que quelques vidéos en mémoire
          initialNumToRender={2}
          maxToRenderPerBatch={2}
          windowSize={3}
          removeClippedSubviews
          // Chargement progressif
          onEndReached={onEndReached}
          onEndReachedThreshold={1.5}
          ListFooterComponent={
            loadingMore ? (
              <View style={[styles.footer, { height: itemHeight }]}>
                <ActivityIndicator color={COLORS.accent} />
              </View>
            ) : null
          }
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={COLORS.accent}
              colors={[COLORS.accent]}
              progressViewOffset={40}
            />
          }
        />
      )}

      {/* Titre flottant, comme sur TikTok */}
      <View style={styles.topBar} pointerEvents="none">
        <Text style={styles.topTitle}>Pour toi</Text>
        <View style={styles.topUnderline} />
      </View>
    </View>
  );
};

/* --------------------------------- Styles --------------------------------- */

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  center: { flex: 1, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center', padding: 24 },

  stateTitle: { color: '#AAA', fontSize: 15, marginTop: 14, marginBottom: 18, textAlign: 'center' },
  retryButton: { backgroundColor: COLORS.accent, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12 },
  retryText: { color: '#000', fontWeight: '800' },

  footer: { justifyContent: 'center', alignItems: 'center' },

  topBar: { position: 'absolute', top: 54, left: 0, right: 0, alignItems: 'center' },
  topTitle: {
    color: '#FFF',
    fontSize: 17,
    fontWeight: '700',
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  topUnderline: { width: 28, height: 3, borderRadius: 2, backgroundColor: '#FFF', marginTop: 6 },
});
