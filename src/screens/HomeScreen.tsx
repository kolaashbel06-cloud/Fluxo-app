import React, { useRef, useState, useEffect } from 'react';
import { FlatList, View, StyleSheet, Dimensions, ActivityIndicator, Text } from 'react-native';
import { useStore } from '../store/useStore';
import { VideoItem } from '../components/VideoItem';
import { COLORS } from '../theme';
import { supabase } from '../lib/supabase';

const { height: WINDOW_HEIGHT } = Dimensions.get('window');

export const HomeScreen = () => {
  const { videos, setVideos, setLikedVideoIds } = useStore();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchFeed();
  }, []);

  const fetchFeed = async () => {
    // Requête complexe pour joindre la table profiles
    const { data, error } = await supabase
      .from('videos')
      .select('*, profiles(username, avatar_url)')
      .order('created_at', { ascending: false });
    
    if (data) setVideos(data as any);

    // Récupérer les likes de l'utilisateur
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data: likes } = await supabase.from('likes').select('video_id').eq('user_id', user.id);
      if (likes) setLikedVideoIds(likes.map(l => l.video_id));
    }
    setLoading(false);
  };

  const onViewableItemsChanged = useRef(({ viewableItems }: any) => {
    if (viewableItems.length > 0) setCurrentIndex(viewableItems[0].index);
  }).current;

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color={COLORS.accent} /></View>;
  if (videos.length === 0) return <View style={styles.center}><Text style={{color: '#FFF'}}>Aucune vidéo pour le moment.</Text></View>;

  return (
    <View style={styles.container}>
      <FlatList
        data={videos}
        renderItem={({ item, index }) => <VideoItem item={item} isVisible={index === currentIndex} />}
        keyExtractor={(item) => item.id}
        pagingEnabled
        showsVerticalScrollIndicator={false}
        snapToInterval={WINDOW_HEIGHT}
        snapToAlignment="start"
        decelerationRate="fast"
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={{ itemVisiblePercentThreshold: 50 }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  center: { flex: 1, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center' }
});
