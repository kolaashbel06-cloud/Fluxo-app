import React, { useRef, useState } from 'react';
import { View, Text, StyleSheet, Dimensions, TouchableOpacity, Image, Pressable } from 'react-native';
import { Video, ResizeMode, Audio } from 'expo-av';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../theme';
import { useStore, Video as VideoType } from '../store/useStore';
import { supabase } from '../lib/supabase';

const { height: WINDOW_HEIGHT, width: WINDOW_WIDTH } = Dimensions.get('window');

export const VideoItem = ({ item, isVisible }: { item: VideoType, isVisible: boolean }) => {
  const videoRef = useRef<Video>(null);
  const { likedVideoIds, toggleLikeLocal } = useStore();
  const isLiked = likedVideoIds.includes(item.id);
  const [localLikes, setLocalLikes] = useState(item.likes_count);
  const [showHeart, setShowHeart] = useState(false);
  const lastTap = useRef<number>(0);

  React.useEffect(() => {
    if (isVisible) {
      videoRef.current?.playAsync();
    } else {
      videoRef.current?.pauseAsync();
    }
  }, [isVisible]);

  const handleLikeAPI = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    
    toggleLikeLocal(item.id);
    setLocalLikes(prev => isLiked ? prev - 1 : prev + 1);

    if (isLiked) {
      await supabase.from('likes').delete().match({ user_id: user.id, video_id: item.id });
    } else {
      await supabase.from('likes').insert({ user_id: user.id, video_id: item.id });
    }
  };

  const handleDoubleTap = () => {
    const now = Date.now();
    if (now - lastTap.current < 300) {
      if (!isLiked) handleLikeAPI();
      setShowHeart(true);
      setTimeout(() => setShowHeart(false), 800);
    }
    lastTap.current = now;
  };

  return (
    <Pressable style={[styles.container, { height: WINDOW_HEIGHT }]} onPress={handleDoubleTap}>
      <Video
        ref={videoRef}
        source={{ uri: item.video_url }}
        style={StyleSheet.absoluteFill}
        resizeMode={ResizeMode.COVER}
        isLooping
        isMuted={false}
      />

      <LinearGradient colors={['transparent', 'rgba(0,0,0,0.9)']} style={styles.bottomGradient} />

      {/* Animation Double Tap Heart */}
      {showHeart && (
        <View style={styles.heartAnimation}>
          <Ionicons name="heart" size={100} color={COLORS.accent} />
        </View>
      )}

      {/* Barre d'actions (Droite) */}
      <View style={styles.sideActions}>
        <TouchableOpacity style={styles.actionButton} onPress={handleLikeAPI}>
          <Ionicons name={isLiked ? "heart" : "heart-outline"} size={38} color={isLiked ? COLORS.accent : "#FFF"} />
          <Text style={styles.actionText}>{localLikes > 1000 ? (localLikes/1000).toFixed(1) + 'k' : localLikes}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionButton}>
          <Ionicons name="chatbubble-ellipses" size={34} color="#FFF" />
          <Text style={styles.actionText}>Commenter</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionButton}>
          <Ionicons name="arrow-redo" size={34} color="#FFF" />
          <Text style={styles.actionText}>Partager</Text>
        </TouchableOpacity>

        {/* Disque de musique */}
        <View style={styles.musicDisc}>
          <Image source={{ uri: item.profiles.avatar_url }} style={styles.discImage} />
        </View>
      </View>

      {/* Infos (Bas) */}
      <View style={styles.bottomInfo}>
        <Text style={styles.username}>@{item.profiles.username}</Text>
        <Text style={styles.caption} numberOfLines={2}>{item.caption}</Text>
        <View style={styles.musicRow}>
          <Ionicons name="musical-note" size={14} color="#FFF" />
          <Text style={styles.musicText} numberOfLines={1}>{item.music_name}</Text>
        </View>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  container: { width: WINDOW_WIDTH, position: 'relative', backgroundColor: '#000' },
  bottomGradient: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 350 },
  sideActions: { position: 'absolute', right: 10, bottom: 80, alignItems: 'center' },
  actionButton: { alignItems: 'center', marginBottom: 20 },
  actionText: { color: '#FFF', fontSize: 12, fontWeight: '600', marginTop: 4 },
  musicDisc: { width: 45, height: 45, borderRadius: 22.5, backgroundColor: '#333', borderWidth: 8, borderColor: '#222', marginTop: 10, justifyContent: 'center', alignItems: 'center' },
  discImage: { width: 25, height: 25, borderRadius: 12.5 },
  bottomInfo: { position: 'absolute', bottom: 30, left: 15, right: 80 },
  username: { color: '#FFF', fontSize: 16, fontWeight: '800', marginBottom: 6 },
  caption: { color: '#FFF', fontSize: 14, marginBottom: 10, lineHeight: 20 },
  musicRow: { flexDirection: 'row', alignItems: 'center' },
  musicText: { color: '#FFF', fontSize: 13, marginLeft: 6 },
  heartAnimation: { position: 'absolute', alignSelf: 'center', top: '40%', opacity: 0.9 }
});
