import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Image,
  Alert,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  LayoutAnimation,
  UIManager,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme';
import { supabase } from '../lib/supabase';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

/* ------------------------------- Constantes ------------------------------- */

const DAY = 24 * 60 * 60 * 1000;
const DISPLAY_COOLDOWN_DAYS = 7;
const USERNAME_COOLDOWN_DAYS = 30;
const NAME_MAX = 30;
const USERNAME_MIN = 3;
const USERNAME_MAX = 24;
const BIO_MAX = 80;

type UsernameStatus = 'idle' | 'checking' | 'available' | 'taken' | 'invalid';

/** Jours restants avant de pouvoir modifier à nouveau (0 = modifiable). */
const daysLeft = (last: string | null, cooldownDays: number) => {
  if (!last) return 0;
  const remaining = cooldownDays * DAY - (Date.now() - new Date(last).getTime());
  return remaining > 0 ? Math.ceil(remaining / DAY) : 0;
};

const isUsernameValid = (u: string) =>
  u.length >= USERNAME_MIN && u.length <= USERNAME_MAX && /^[a-z0-9_.]+$/.test(u);

/* ------------------------------ Ligne de champ ------------------------------ */

type FieldRowProps = {
  label: string;
  children: React.ReactNode;
  hint?: React.ReactNode;
  locked?: boolean;
  lockMessage?: string;
};

const FieldRow = ({ label, children, hint, locked, lockMessage }: FieldRowProps) => (
  <View style={styles.fieldBlock}>
    <View style={styles.fieldRow}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.fieldInputWrap}>{children}</View>
      {locked && <Ionicons name="lock-closed" size={16} color="#666" />}
    </View>
    {locked && lockMessage ? <Text style={styles.lockText}>{lockMessage}</Text> : null}
    {!locked && hint ? <View style={styles.hintWrap}>{hint}</View> : null}
  </View>
);

/* --------------------------------- Écran --------------------------------- */

export const EditProfileScreen = ({ navigation }: any) => {
  const [userId, setUserId] = useState<string | null>(null);
  const [initialLoading, setInitialLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  const [lastDisplayChange, setLastDisplayChange] = useState<string | null>(null);
  const [lastUsernameChange, setLastUsernameChange] = useState<string | null>(null);

  const [usernameStatus, setUsernameStatus] = useState<UsernameStatus>('idle');

  // Valeurs d'origine pour détecter les modifications
  const initial = useRef({ displayName: '', username: '', bio: '', avatarUrl: null as string | null });

  /* ------------------------------ Chargement ------------------------------ */

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user || !active) return;
        setUserId(user.id);

        const { data } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
        if (data && active) {
          const values = {
            displayName: data.display_name || '',
            username: data.username || '',
            bio: data.bio || '',
            avatarUrl: data.avatar_url || null,
          };
          initial.current = values;
          setDisplayName(values.displayName);
          setUsername(values.username);
          setBio(values.bio);
          setAvatarUrl(values.avatarUrl);
          setLastDisplayChange(data.last_display_name_change);
          setLastUsernameChange(data.last_username_change);
        }
      } finally {
        if (active) setInitialLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  /* ------------------------------ Dérivés ------------------------------ */

  const displayDaysLeft = useMemo(() => daysLeft(lastDisplayChange, DISPLAY_COOLDOWN_DAYS), [lastDisplayChange]);
  const usernameDaysLeft = useMemo(() => daysLeft(lastUsernameChange, USERNAME_COOLDOWN_DAYS), [lastUsernameChange]);
  const displayLocked = displayDaysLeft > 0;
  const usernameLocked = usernameDaysLeft > 0;

  const displayChanged = displayName.trim() !== initial.current.displayName;
  const usernameChanged = username !== initial.current.username;
  const bioChanged = bio.trim() !== initial.current.bio;
  const avatarChanged = avatarUrl !== initial.current.avatarUrl;
  const isDirty = displayChanged || usernameChanged || bioChanged || avatarChanged;

  const usernameOk = !usernameChanged || usernameStatus === 'available';
  const canSave = isDirty && usernameOk && !saving && displayName.trim().length > 0;

  /* ------------------- Vérification du nom d'utilisateur ------------------- */

  useEffect(() => {
    if (!usernameChanged || usernameLocked) {
      setUsernameStatus('idle');
      return;
    }
    if (!isUsernameValid(username)) {
      setUsernameStatus(username.length === 0 ? 'idle' : 'invalid');
      return;
    }
    setUsernameStatus('checking');
    const timer = setTimeout(async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('id')
        .eq('username', username)
        .neq('id', userId ?? '')
        .maybeSingle();
      if (error) return setUsernameStatus('idle');
      setUsernameStatus(data ? 'taken' : 'available');
    }, 500);
    return () => clearTimeout(timer);
  }, [username, usernameChanged, usernameLocked, userId]);

  /* ------------------------------- Avatar ------------------------------- */

  const pickImage = useCallback(async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      return Alert.alert('Permission requise', "Autorisez l'accès à vos photos dans les réglages.");
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!result.canceled && result.assets[0]?.uri) {
      setAvatarUrl(result.assets[0].uri);
    }
  }, []);

  const handleAvatarPress = () => {
    if (!avatarUrl) return pickImage();
    Alert.alert('Photo de profil', undefined, [
      { text: 'Choisir une photo', onPress: pickImage },
      { text: 'Supprimer la photo', style: 'destructive', onPress: () => setAvatarUrl(null) },
      { text: 'Annuler', style: 'cancel' },
    ]);
  };

  /* ------------------------------- Fermeture ------------------------------- */

  const handleClose = () => {
    if (!isDirty || saving) return navigation.goBack();
    Alert.alert('Abandonner les modifications ?', 'Vos changements ne seront pas enregistrés.', [
      { text: 'Continuer', style: 'cancel' },
      { text: 'Abandonner', style: 'destructive', onPress: () => navigation.goBack() },
    ]);
  };

  /* ------------------------------ Sauvegarde ------------------------------ */

  const handleSave = async () => {
    if (!userId || !canSave) return;
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const updates: Record<string, any> = {};

      // Avatar : upload seulement si c'est une image locale
      if (avatarChanged) {
        if (avatarUrl && !avatarUrl.startsWith('http')) {
          const response = await fetch(avatarUrl);
          const arrayBuffer = await response.arrayBuffer();
          const fileName = `${userId}-${Date.now()}.jpg`;

          const { error: uploadError } = await supabase.storage
            .from('avatars')
            .upload(fileName, arrayBuffer, { contentType: 'image/jpeg' });
          if (uploadError) throw uploadError;

          const {
            data: { publicUrl },
          } = supabase.storage.from('avatars').getPublicUrl(fileName);
          updates.avatar_url = publicUrl;
        } else {
          updates.avatar_url = avatarUrl; // null = photo supprimée
        }
      }

      if (displayChanged && !displayLocked) {
        updates.display_name = displayName.trim();
        updates.last_display_name_change = now;
      }
      if (usernameChanged && !usernameLocked) {
        updates.username = username;
        updates.last_username_change = now;
      }
      if (bioChanged) updates.bio = bio.trim();

      const { error } = await supabase.from('profiles').upsert({ id: userId, ...updates });
      if (error) {
        if ((error as any).code === '23505') {
          setUsernameStatus('taken');
          throw new Error("Ce nom d'utilisateur est déjà pris.");
        }
        throw error;
      }
      navigation.goBack();
    } catch (e: any) {
      Alert.alert('Erreur', e.message || "Impossible d'enregistrer le profil.");
    } finally {
      setSaving(false);
    }
  };

  /* --------------------------- Indication username --------------------------- */

  const usernameHint = () => {
    if (!usernameChanged) {
      return <Text style={styles.hintText}>fluxo.app/@{username || 'votre_pseudo'}</Text>;
    }
    switch (usernameStatus) {
      case 'checking':
        return (
          <View style={styles.statusRow}>
            <ActivityIndicator size="small" color="#888" />
            <Text style={[styles.hintText, { marginLeft: 6 }]}>Vérification…</Text>
          </View>
        );
      case 'available':
        return (
          <View style={styles.statusRow}>
            <Ionicons name="checkmark-circle" size={15} color="#3DDC84" />
            <Text style={[styles.hintText, { color: '#3DDC84', marginLeft: 6 }]}>Disponible</Text>
          </View>
        );
      case 'taken':
        return (
          <View style={styles.statusRow}>
            <Ionicons name="close-circle" size={15} color="#FF5C5C" />
            <Text style={[styles.hintText, { color: '#FF5C5C', marginLeft: 6 }]}>Déjà pris</Text>
          </View>
        );
      case 'invalid':
        return (
          <Text style={[styles.hintText, { color: '#FF5C5C' }]}>
            {USERNAME_MIN} à {USERNAME_MAX} caractères : lettres, chiffres, _ et .
          </Text>
        );
      default:
        return null;
    }
  };

  /* --------------------------------- Rendu --------------------------------- */

  if (initialLoading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color={COLORS.accent} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* En-tête */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={handleClose}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          accessibilityLabel="Fermer"
        >
          <Ionicons name="close" size={28} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.title} accessibilityRole="header">
          Modifier le profil
        </Text>
        <TouchableOpacity
          onPress={handleSave}
          disabled={!canSave}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          style={styles.saveWrap}
        >
          {saving ? (
            <ActivityIndicator color={COLORS.accent} />
          ) : (
            <Text style={[styles.saveText, !canSave && styles.saveTextDisabled]}>Enregistrer</Text>
          )}
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
          {/* Avatar */}
          <View style={styles.avatarSection}>
            <TouchableOpacity onPress={handleAvatarPress} activeOpacity={0.85} accessibilityLabel="Changer la photo de profil">
              {avatarUrl ? (
                <Image source={{ uri: avatarUrl }} style={styles.avatar} />
              ) : (
                <View style={[styles.avatar, styles.avatarPlaceholder]}>
                  <Ionicons name="person" size={48} color="#444" />
                </View>
              )}
              <View style={styles.cameraOverlay}>
                <Ionicons name="camera" size={26} color="#FFF" />
              </View>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleAvatarPress}>
              <Text style={styles.changePhotoText}>Changer la photo</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.sectionTitle}>À propos de vous</Text>

          {/* Nom d'affichage */}
          <FieldRow
            label="Nom"
            locked={displayLocked}
            lockMessage={`Modifiable dans ${displayDaysLeft} jour${displayDaysLeft > 1 ? 's' : ''}`}
            hint={<Text style={styles.hintText}>Modifiable tous les {DISPLAY_COOLDOWN_DAYS} jours</Text>}
          >
            <TextInput
              style={[styles.fieldInput, displayLocked && styles.fieldInputLocked]}
              value={displayName}
              onChangeText={setDisplayName}
              placeholder="Votre nom"
              placeholderTextColor="#555"
              maxLength={NAME_MAX}
              editable={!displayLocked}
              returnKeyType="next"
              autoCorrect={false}
            />
          </FieldRow>

          {/* Nom d'utilisateur */}
          <FieldRow
            label="Pseudo"
            locked={usernameLocked}
            lockMessage={`Modifiable dans ${usernameDaysLeft} jour${usernameDaysLeft > 1 ? 's' : ''}`}
            hint={usernameHint()}
          >
            <TextInput
              style={[styles.fieldInput, usernameLocked && styles.fieldInputLocked]}
              value={username}
              onChangeText={(t) => {
                LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                setUsername(t.toLowerCase().replace(/[^a-z0-9_.]/g, ''));
              }}
              placeholder="votre_pseudo"
              placeholderTextColor="#555"
              maxLength={USERNAME_MAX}
              editable={!usernameLocked}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="next"
            />
          </FieldRow>

          {/* Bio */}
          <FieldRow
            label="Bio"
            hint={
              <Text style={[styles.hintText, { textAlign: 'right' }]}>
                {bio.length}/{BIO_MAX}
              </Text>
            }
          >
            <TextInput
              style={[styles.fieldInput, styles.bioInput]}
              value={bio}
              onChangeText={setBio}
              placeholder="Ajoutez une bio"
              placeholderTextColor="#555"
              maxLength={BIO_MAX}
              multiline
              textAlignVertical="top"
            />
          </FieldRow>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

/* --------------------------------- Styles --------------------------------- */

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  center: { justifyContent: 'center', alignItems: 'center' },
  scroll: { paddingBottom: 60 },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#222',
  },
  title: { color: '#FFF', fontSize: 17, fontWeight: '700' },
  saveWrap: { minWidth: 90, alignItems: 'flex-end' },
  saveText: { color: COLORS.accent, fontSize: 16, fontWeight: '700' },
  saveTextDisabled: { color: '#555' },

  avatarSection: { alignItems: 'center', paddingVertical: 28 },
  avatar: { width: 110, height: 110, borderRadius: 55 },
  avatarPlaceholder: { backgroundColor: '#111', justifyContent: 'center', alignItems: 'center' },
  cameraOverlay: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 55,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  changePhotoText: { color: '#FFF', fontSize: 14, fontWeight: '700', marginTop: 12 },

  sectionTitle: {
    color: '#777',
    fontSize: 13,
    fontWeight: '600',
    paddingHorizontal: 20,
    paddingBottom: 8,
  },

  fieldBlock: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#1E1E1E',
  },
  fieldRow: { flexDirection: 'row', alignItems: 'flex-start' },
  fieldLabel: { color: '#FFF', fontSize: 15, fontWeight: '600', width: 84, paddingTop: 2 },
  fieldInputWrap: { flex: 1 },
  fieldInput: { color: '#FFF', fontSize: 15, padding: 0, paddingTop: 2 },
  fieldInputLocked: { color: '#666' },
  bioInput: { minHeight: 70 },

  hintWrap: { marginTop: 8, marginLeft: 84 },
  hintText: { color: '#666', fontSize: 12 },
  lockText: { color: '#888', fontSize: 12, marginTop: 8, marginLeft: 84 },
  statusRow: { flexDirection: 'row', alignItems: 'center' },
});
