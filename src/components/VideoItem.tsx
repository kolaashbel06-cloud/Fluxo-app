import React, { useRef, useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Pressable,
  Animated,
  Easing,
  ActivityIndicator,
  Share,
  GestureResponderEvent,
} from 'react-native';
import { Video, ResizeMode, AVPlaybackStatus } from 'expo-av';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../theme';
import { useStore, Video as VideoType } from '../store/useStore';
import { supabase } from '../lib/supabase';

const DOUBLE_TAP_DELAY = 280;
const HEART_SIZE = 110;

/** 1200 -> 1,2K · 1500000 -> 1,5M */
const formatCount = (n: number = 0) => {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace('.', ',').replace(',0', '')}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace('.', ',').replace(',0', '')}K`;
  return String(n);
};

const VideoItemComponent = ({ item, isVisible }: { item: VideoType; isVisible: boolean }) => {
  const videoRef = useRef<Video>(null);

  // Sélecteurs : seule la vidéo concernée se redessine quand un like change
  const isLiked = useStore((s) => s.likedVideoIds.includes(item.id));
  const toggleLikeLocal = useStore((s) => s.toggleLikeLocal);

  const [localLikes, setLocalLikes] = useState(item.likes_count);
  const [paused, setPaused] = useState(false);
  const [buffering, setBuffering] = useState(true);
  const [captionOpen, setCaptionOpen] = useState(false);
  const [heartPos, setHeartPos] = useState({ x: 0, y: 0 });

  const lastTap = useRef(0);
  const tapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const likingRef = useRef(false);

  // Animations
  const rotation = useRef(new Animated.Value(0)).current;
  const progress = useRef(new Animated.Value(0)).current;
  const heartScale = useRef(new Animated.Value(0)).current;
  const heartOpacity = useRef(new Animated.Value(0)).current;
  const likePop = useRef(new Animated.Value(1)).current;

  // Resynchronise le compteur si le fil est actualisé
  useEffect(() => {
    setLocalLikes(item.likes_count);
  }, [item.likes_count]);

  /* ---------------------------- Lecture / pause ---------------------------- */

  useEffect(() => {
    // Nouvelle vidéo visible : on repart de zéro ; masquée : retour au début
    setPaused(false);
    if (!isVisible) videoRef.current?.setPositionAsync(0).catch(() => {});
  }, [isVisible]);

  useEffect(() => {
    return () => {
      if (tapTimer.current) clearTimeout(tapTimer.current);
    };
  }, []);

  const shouldPlay = isVisible && !paused;

  const onPlaybackStatusUpdate = useCallback(
    (status: AVPlaybackStatus) => {
      if (!status.isLoaded) return;
      setBuffering(status.isBuffering && status.shouldPlay);
      if (status.durationMillis) progress.setValue(status.positionMillis / status.durationMillis);
    },
    [progress]
  );

  /* ------------------------------ Disque musique ------------------------------ */

  useEffect(() => {
    if (!isVisible) {
      rotation.setValue(0);
      return;
    }
    if (paused) return; // on fige le disque pendant la pause

    const loop = Animated.loop(
      Animated.timing(rotation, { toValue: 1, duration: 8000, easing: Easing.linear, useNativeDriver: true })
    );
    loop.start();
    return () => loop.stop();
  }, [isVisible, paused, rotation]);

  const rotate = rotation.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  /* --------------------------------- Likes --------------------------------- */

  const toggleLike = useCallback(
    async (onlyLike = false) => {
      if (likingRef.current) return;
      if (onlyLike && isLiked) return;
      likingRef.current = true;

      const wasLiked = isLiked;

      // Mise à jour immédiate de l'interface (optimiste)
      toggleLikeLocal(item.id);
      setLocalLikes((p) => Math.max(0, wasLiked ? p - 1 : p + 1));
      Animated.sequence([
        Animated.spring(likePop, { toValue: 1.3, useNativeDriver: true, speed: 40, bounciness: 12 }),
        Animated.spring(likePop, { toValue: 1, useNativeDriver: true, speed: 30 }),
      ]).start();

      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) throw new Error('not-authenticated');

        const { error } = wasLiked
          ? await supabase.from('likes').delete().match({ user_id: user.id, video_id: item.id })
          : await supabase.from('likes').insert({ user_id: user.id, video_id: item.id });
        if (error) throw error;
      } catch {
        // En cas d'échec, on annule le changement affiché
        toggleLikeLocal(item.id);
        setLocalLikes((p) => Math.max(0, wasLiked ? p + 1 : p - 1));
      } finally {
        likingRef.current = false;
      }
    },
    [isLiked, item.id, toggleLikeLocal, likePop]
  );

  /* ----------------------------- Tap / double tap ----------------------------- */

  const playHeart = (x: number, y: number) => {
    setHeartPos({ x: x - HEART_SIZE / 2, y: y - HEART_SIZE / 2 });
    heartScale.setValue(0.3);
    heartOpacity.setValue(1);
    Animated.parallel([
      Animated.spring(heartScale, { toValue: 1, useNativeDriver: true, bounciness: 14 }),
      Animated.sequence([
        Animated.delay(450),
        Animated.timing(heartOpacity, { toValue: 0, duration: 250, useNativeDriver: true }),
      ]),
    ]).start();
  };

  const handleTap = (e: GestureResponderEvent) => {
    const now = Date.now();
    const { locationX, locationY } = e.nativeEvent;

    if (now - lastTap.current < DOUBLE_TAP_DELAY) {
      // Double tap : like + cœur à l'endroit touché
      if (tapTimer.current) clearTimeout(tapTimer.current);
      lastTap.current = 0;
      playHeart(locationX, locationY);
      toggleLike(true);
      return;
    }

    // Tap simple : pause / lecture (après un court délai pour laisser place au double tap)
    lastTap.current = now;
    if (tapTimer.current) clearTimeout(tapTimer.current);
    tapTimer.current = setTimeout(() => setPaused((p) => !p), DOUBLE_TAP_DELAY);
  };

  /* -------------------------------- Partage -------------------------------- */

  const handleShare = async () => {
    try {
      await Share.share({
        message: `Regarde cette vidéo de @${item.profiles?.username} sur FLUXO : ${item.caption || ''}`.trim(),
      });
    } catch {
      /* annulé */
    }
  };

  /* --------------------------------- Rendu --------------------------------- */

  const avatar = item.profiles?.avatar_url;

  return (
    <Pressable style={styles.container} onPress={handleTap}>
      <Video
        ref={videoRef}
        source={{ uri: item.video_url }}
        style={StyleSheet.absoluteFill}
        resizeMode={ResizeMode.COVER}
        shouldPlay={shouldPlay}
        isLooping
        isMuted={false}
        progressUpdateIntervalMillis={250}
        onPlaybackStatusUpdate={onPlaybackStatusUpdate}
      />

      <LinearGradient colors={['transparent', 'rgba(0,0,0,0.9)']} style={styles.bottomGradient} pointerEvents="none" />

      {/* Chargement */}
      {isVisible && buffering && !paused && (
        <View style={styles.centerOverlay} pointerEvents="none">
          <ActivityIndicator size="large" color="#FFF" />
        </View>
      )}

      {/* Icône lecture quand la vidéo est en pause */}
      {isVisible && paused && (
        <View style={styles.centerOverlay} pointerEvents="none">
          <Ionicons name="play" size={80} color="rgba(255,255,255,0.7)" />
        </View>
      )}

      {/* Cœur du double tap */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.heart,
          { left: heartPos.x, top: heartPos.y, opacity: heartOpacity, transform: [{ scale: heartScale }] },
        ]}
      >
        <Ionicons name="heart" size={HEART_SIZE} color={COLORS.accent} />
      </Animated.View>

      {/* Actions (droite) */}
      <View style={styles.sideActions}>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => toggleLike()}
          accessibilityLabel={isLiked ? "Retirer le j'aime" : "J'aime"}
        >
          <Animated.View style={{ transform: [{ scale: likePop }] }}>
            <Ionicons
              name={isLiked ? 'heart' : 'heart-outline'}
              size={42}
              color={isLiked ? COLORS.accent : '#FFF'}
            />
          </Animated.View>
          <Text style={styles.actionText}>{formatCount(localLikes)}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionButton} accessibilityLabel="Commenter">
          <Ionicons name="chatbubble-ellipses" size={36} color="#FFF" />
          <Text style={styles.actionText}>Commenter</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionButton} onPress={handleShare} accessibilityLabel="Partager">
          <Ionicons name="arrow-redo" size={36} color="#FFF" />
          <Text style={styles.actionText}>Partager</Text>
        </TouchableOpacity>

        <Animated.View style={[styles.musicDisc, { transform: [{ rotate }] }]}>
          {avatar ? (
            <Image source={{ uri: avatar }} style={styles.discImage} />
          ) : (
            <View style={[styles.discImage, styles.discPlaceholder]}>
              <Ionicons name="musical-note" size={14} color="#888" />
            </View>
          )}
        </Animated.View>
      </View>

      {/* Infos (bas) */}
      <View style={styles.bottomInfo}>
        <Text style={styles.displayName} numberOfLines={1}>
          {item.profiles?.display_name}
        </Text>
        <Text style={styles.username}>@{item.profiles?.username}</Text>
        {!!item.caption && (
          <Pressable onPress={() => setCaptionOpen((o) => !o)}>
            <Text style={styles.caption} numberOfLines={captionOpen ? undefined : 2}>
              {item.caption}
            </Text>
          </Pressable>
        )}
        {!!item.music_name && (
          <View style={styles.musicRow}>
            <Ionicons name="musical-notes" size={14} color="#FFF" />
            <Text style={styles.musicText} numberOfLines={1}>
              {item.music_name}
            </Text>
          </View>
        )}
      </View>

      {/* Barre de progression */}
      <View style={styles.progressTrack} pointerEvents="none">
        <Animated.View
          style={[styles.progressFill, { width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]}
        />
      </View>
    </Pressable>
  );
};

// Évite de redessiner toutes les vidéos à chaque changement du fil
export const VideoItem = React.memo(VideoItemComponent);

/* --------------------------------- Styles --------------------------------- */

const shadow = {
  textShadowColor: 'rgba(0,0,0,0.8)',
  textShadowOffset: { width: 1, height: 1 },
  textShadowRadius: 4,
};

const styles = StyleSheet.create({
  // Prend la hauteur donnée par l'écran parent (plus de Dimensions fixe)
  container: { width: '100%', height: '100%', backgroundColor: '#000' },
  bottomGradient: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 400 },
  centerOverlay: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center' },
  heart: { position: 'absolute', shadowColor: COLORS.accent, shadowOpacity: 1, shadowRadius: 20 },

  sideActions: { position: 'absolute', right: 12, bottom: 80, alignItems: 'center' },
  actionButton: { alignItems: 'center', marginBottom: 24 },
  actionText: { color: '#FFF', fontSize: 13, fontWeight: '700', marginTop: 6, ...shadow },

  musicDisc: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#222',
    borderWidth: 8,
    borderColor: '#111',
    marginTop: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  discImage: { width: 28, height: 28, borderRadius: 14 },
  discPlaceholder: { backgroundColor: '#333', justifyContent: 'center', alignItems: 'center' },

  bottomInfo: { position: 'absolute', bottom: 30, left: 16, right: 80 },
  displayName: { color: '#FFF', fontSize: 18, fontWeight: '900', marginBottom: 2, ...shadow },
  username: { color: '#DDD', fontSize: 14, fontWeight: '600', marginBottom: 10, ...shadow },
  caption: { color: '#FFF', fontSize: 15, marginBottom: 12, lineHeight: 22, ...shadow },
  musicRow: { flexDirection: 'row', alignItems: 'center' },
  musicText: { color: '#FFF', fontSize: 13, marginLeft: 8, fontWeight: '500', flex: 1 },

  progressTrack: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 2, backgroundColor: 'rgba(255,255,255,0.2)' },
  progressFill: { height: 2, backgroundColor: '#FFF' },
});
