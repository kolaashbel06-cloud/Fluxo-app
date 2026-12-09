import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  Image,
  ScrollView,
  Animated,
  Easing,
  ActivityIndicator,
  LayoutAnimation,
  UIManager,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import * as AuthSession from 'expo-auth-session';
import { COLORS } from '../theme';
import { supabase } from '../lib/supabase';

WebBrowser.maybeCompleteAuthSession();

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

/* ----------------------------- Utilitaires ----------------------------- */

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const translateError = (message = '') => {
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials')) return 'Email ou mot de passe incorrect.';
  if (m.includes('already registered') || m.includes('already been registered'))
    return 'Un compte existe déjà avec cet email.';
  if (m.includes('email not confirmed')) return "Confirmez votre email avant de vous connecter.";
  if (m.includes('rate limit') || m.includes('too many'))
    return 'Trop de tentatives. Réessayez dans quelques minutes.';
  if (m.includes('network') || m.includes('fetch')) return 'Problème de connexion. Vérifiez votre réseau.';
  if (m.includes('password should be')) return 'Le mot de passe doit contenir au moins 6 caractères.';
  return 'Une erreur est survenue. Réessayez.';
};

// Lit les paramètres (access_token, refresh_token...) dans l'URL de retour OAuth
const parseAuthParams = (url) => {
  const params = {};
  const raw = url.split('#')[1] || url.split('?')[1] || '';
  raw.split('&').forEach((pair) => {
    const [k, v] = pair.split('=');
    if (k) params[decodeURIComponent(k)] = decodeURIComponent(v || '');
  });
  return params;
};

/* --------------------- Bouton avec effet de pression --------------------- */

const PressableScale = ({ children, onPress, disabled, style, ...rest }) => {
  const scale = useRef(new Animated.Value(1)).current;

  const animate = (to) =>
    Animated.spring(scale, { toValue: to, useNativeDriver: true, speed: 40, bounciness: 6 }).start();

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      onPressIn={() => animate(0.97)}
      onPressOut={() => animate(1)}
      {...rest}
    >
      <Animated.View style={[style, { transform: [{ scale }], opacity: disabled ? 0.6 : 1 }]}>
        {children}
      </Animated.View>
    </Pressable>
  );
};

/* ------------------------------- Écran ---------------------------------- */

export const LoginScreen = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [isLogin, setIsLogin] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [focused, setFocused] = useState(null);
  const [feedback, setFeedback] = useState(null); // { type: 'error' | 'success', text }

  const passwordRef = useRef(null);
  const confirmRef = useRef(null);

  // Animation d'entrée
  const fade = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(30)).current;
  const glow = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(slide, { toValue: 0, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();

    // Légère pulsation du logo
    Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: 1, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(glow, { toValue: 0, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    ).start();
  }, [fade, slide, glow]);

  const busy = loading || googleLoading;

  const showFeedback = useCallback((type, text) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setFeedback({ type, text });
  }, []);

  const clearFeedback = useCallback(() => {
    if (feedback) {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setFeedback(null);
    }
  }, [feedback]);

  const toggleMode = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setIsLogin((v) => !v);
    setFeedback(null);
    setConfirm('');
  };

  /* ---------------------------- Email / mot de passe ---------------------------- */

  const validate = () => {
    if (!EMAIL_REGEX.test(email.trim())) return 'Entrez une adresse email valide.';
    if (password.length < 6) return 'Le mot de passe doit contenir au moins 6 caractères.';
    if (!isLogin && password !== confirm) return 'Les mots de passe ne correspondent pas.';
    return null;
  };

  const handleAuth = async () => {
    if (busy) return;
    const problem = validate();
    if (problem) return showFeedback('error', problem);

    setLoading(true);
    setFeedback(null);
    try {
      const cleanEmail = email.trim().toLowerCase();
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
        if (error) throw error;
      } else {
        const { data, error } = await supabase.auth.signUp({ email: cleanEmail, password });
        if (error) throw error;
        // Pas de session = confirmation par email requise
        if (!data.session) {
          showFeedback('success', 'Compte créé ! Vérifiez votre boîte mail pour confirmer.');
        }
      }
    } catch (e) {
      showFeedback('error', translateError(e.message));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (busy) return;
    if (!EMAIL_REGEX.test(email.trim())) {
      return showFeedback('error', "Entrez votre email ci-dessus pour recevoir le lien de réinitialisation.");
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase());
      if (error) throw error;
      showFeedback('success', 'Email de réinitialisation envoyé. Vérifiez votre boîte mail.');
    } catch (e) {
      showFeedback('error', translateError(e.message));
    } finally {
      setLoading(false);
    }
  };

  /* --------------------------------- Google --------------------------------- */

  const handleGoogle = async () => {
    if (busy) return;
    setGoogleLoading(true);
    setFeedback(null);
    try {
      const redirectTo = AuthSession.makeRedirectUri({ path: 'auth/callback' });

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo, skipBrowserRedirect: true },
      });
      if (error) throw error;

      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (result.type !== 'success') return; // annulé par l'utilisateur

      const { access_token, refresh_token } = parseAuthParams(result.url);
      if (!access_token || !refresh_token) throw new Error('Connexion Google incomplète.');

      const { error: sessionError } = await supabase.auth.setSession({ access_token, refresh_token });
      if (sessionError) throw sessionError;
    } catch (e) {
      showFeedback('error', translateError(e.message));
    } finally {
      setGoogleLoading(false);
    }
  };

  /* --------------------------------- Rendu --------------------------------- */

  const inputStyle = (name) => [styles.inputWrapper, focused === name && styles.inputWrapperFocused];

  return (
    <View style={styles.container}>
      <LinearGradient colors={['#000000', '#0A0A0A', '#000000']} style={StyleSheet.absoluteFill} />

      {/* Halo décoratif en arrière-plan */}
      <Animated.View
        pointerEvents="none"
        style={[styles.halo, { opacity: glow.interpolate({ inputRange: [0, 1], outputRange: [0.65, 1] }) }]}
      >
        <LinearGradient
          colors={[COLORS.accent + '45', COLORS.accent + '14', 'transparent']}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.flex}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View style={{ opacity: fade, transform: [{ translateY: slide }] }}>
            <View style={styles.header}>
              <Text style={styles.logoText} accessibilityRole="header">FLUXO</Text>
              <Text style={styles.subtitle}>L'infini en mouvement.</Text>
            </View>

            <BlurView intensity={20} tint="dark" style={styles.formContainer}>
              {/* Bouton Google */}
              <PressableScale
                onPress={handleGoogle}
                disabled={busy}
                style={styles.googleButton}
                accessibilityRole="button"
                accessibilityLabel="Continuer avec Google"
              >
                <View style={styles.googleIconContainer}>
                  {googleLoading ? (
                    <ActivityIndicator color="#000" />
                  ) : (
                    <Image source={require('../../assets/google_logo.png')} style={styles.googleLogo} />
                  )}
                </View>
                <Text style={styles.googleButtonText}>Continuer avec Google</Text>
              </PressableScale>

              <View style={styles.dividerContainer}>
                <View style={styles.divider} />
                <Text style={styles.dividerText}>OU</Text>
                <View style={styles.divider} />
              </View>

              <Text style={styles.emailLabel}>
                {isLogin ? 'Connectez-vous avec votre email' : 'Créez votre compte'}
              </Text>

              {/* Email */}
              <View style={inputStyle('email')}>
                <Ionicons name="mail-outline" size={20} color={focused === 'email' ? COLORS.accent : '#666'} />
                <TextInput
                  style={styles.input}
                  placeholder="votre@email.com"
                  placeholderTextColor="#666"
                  value={email}
                  onChangeText={(t) => { setEmail(t); clearFeedback(); }}
                  onFocus={() => setFocused('email')}
                  onBlur={() => setFocused(null)}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  textContentType="emailAddress"
                  keyboardType="email-address"
                  returnKeyType="next"
                  onSubmitEditing={() => passwordRef.current?.focus()}
                  editable={!busy}
                />
              </View>

              {/* Mot de passe */}
              <View style={inputStyle('password')}>
                <Ionicons name="lock-closed-outline" size={20} color={focused === 'password' ? COLORS.accent : '#666'} />
                <TextInput
                  ref={passwordRef}
                  style={styles.input}
                  placeholder="Mot de passe"
                  placeholderTextColor="#666"
                  value={password}
                  onChangeText={(t) => { setPassword(t); clearFeedback(); }}
                  onFocus={() => setFocused('password')}
                  onBlur={() => setFocused(null)}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete={isLogin ? 'current-password' : 'new-password'}
                  textContentType={isLogin ? 'password' : 'newPassword'}
                  returnKeyType={isLogin ? 'go' : 'next'}
                  onSubmitEditing={() => (isLogin ? handleAuth() : confirmRef.current?.focus())}
                  editable={!busy}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword((v) => !v)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  accessibilityLabel={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                >
                  <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={20} color="#888" />
                </TouchableOpacity>
              </View>

              {/* Confirmation (inscription uniquement) */}
              {!isLogin && (
                <View style={inputStyle('confirm')}>
                  <Ionicons name="shield-checkmark-outline" size={20} color={focused === 'confirm' ? COLORS.accent : '#666'} />
                  <TextInput
                    ref={confirmRef}
                    style={styles.input}
                    placeholder="Confirmer le mot de passe"
                    placeholderTextColor="#666"
                    value={confirm}
                    onChangeText={(t) => { setConfirm(t); clearFeedback(); }}
                    onFocus={() => setFocused('confirm')}
                    onBlur={() => setFocused(null)}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="go"
                    onSubmitEditing={handleAuth}
                    editable={!busy}
                  />
                </View>
              )}

              {/* Message d'erreur / succès */}
              {feedback && (
                <View style={[styles.feedback, feedback.type === 'error' ? styles.feedbackError : styles.feedbackSuccess]}>
                  <Ionicons
                    name={feedback.type === 'error' ? 'alert-circle' : 'checkmark-circle'}
                    size={18}
                    color={feedback.type === 'error' ? '#FF5C5C' : '#3DDC84'}
                  />
                  <Text style={[styles.feedbackText, { color: feedback.type === 'error' ? '#FF8A8A' : '#7DE8A8' }]}>
                    {feedback.text}
                  </Text>
                </View>
              )}

              {/* Mot de passe oublié */}
              {isLogin && (
                <TouchableOpacity onPress={handleForgotPassword} style={styles.forgotButton} disabled={busy}>
                  <Text style={styles.forgotText}>Mot de passe oublié ?</Text>
                </TouchableOpacity>
              )}

              {/* Bouton principal */}
              <PressableScale
                onPress={handleAuth}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel={isLogin ? 'Se connecter' : "S'inscrire"}
              >
                <LinearGradient
                  colors={[COLORS.accent, '#0088FF']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.primaryButton}
                >
                  {loading ? (
                    <ActivityIndicator color="#000" />
                  ) : (
                    <Text style={styles.buttonText}>{isLogin ? 'Se connecter' : "S'inscrire"}</Text>
                  )}
                </LinearGradient>
              </PressableScale>

              <TouchableOpacity onPress={toggleMode} style={styles.switchButton} disabled={busy}>
                <Text style={styles.switchText}>
                  {isLogin ? "Pas de compte ? S'inscrire" : 'Déjà membre ? Se connecter'}
                </Text>
              </TouchableOpacity>
            </BlurView>

            <Text style={styles.legal}>
              En continuant, vous acceptez nos Conditions d'utilisation et notre Politique de confidentialité.
            </Text>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

/* -------------------------------- Styles -------------------------------- */

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, backgroundColor: '#000' },
  content: { flexGrow: 1, justifyContent: 'center', padding: 24 },

  halo: { position: 'absolute', top: 0, left: 0, right: 0, height: 440 },

  header: { alignItems: 'center', marginBottom: 40 },
  logoText: {
    fontSize: 52,
    fontWeight: '900',
    color: '#FFF',
    letterSpacing: 8,
    textShadowColor: COLORS.accent,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 20,
  },
  subtitle: { color: '#888', fontSize: 14, letterSpacing: 2, marginTop: 10 },

  formContainer: {
    padding: 26,
    borderRadius: 40,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    backgroundColor: Platform.OS === 'android' ? 'rgba(20,20,20,0.85)' : 'transparent',
  },

  googleButton: {
    flexDirection: 'row',
    backgroundColor: '#FFF',
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
    shadowColor: '#FFF',
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 2,
  },
  googleIconContainer: { position: 'absolute', left: 24, width: 30, height: 30, justifyContent: 'center' },
  googleLogo: { width: 30, height: 30, resizeMode: 'contain' },
  googleButtonText: { color: '#000', fontSize: 16, fontWeight: '800' },

  dividerContainer: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  divider: { flex: 1, height: 1, backgroundColor: 'rgba(255,255,255,0.1)' },
  dividerText: { color: '#666', paddingHorizontal: 10, fontSize: 12, fontWeight: '700' },

  emailLabel: { color: '#AAA', fontSize: 13, marginBottom: 12, fontWeight: '600' },

  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 32,
    height: 62,
    paddingHorizontal: 22,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#333',
  },
  inputWrapperFocused: { borderColor: COLORS.accent },
  input: { flex: 1, height: '100%', paddingVertical: 0, paddingHorizontal: 12, color: '#FFF', fontSize: 16 },

  feedback: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 20,
    marginBottom: 12,
    borderWidth: 1,
  },
  feedbackError: { backgroundColor: 'rgba(255,92,92,0.1)', borderColor: 'rgba(255,92,92,0.3)' },
  feedbackSuccess: { backgroundColor: 'rgba(61,220,132,0.1)', borderColor: 'rgba(61,220,132,0.3)' },
  feedbackText: { flex: 1, marginLeft: 8, fontSize: 13, fontWeight: '600' },

  forgotButton: { alignSelf: 'flex-end', marginBottom: 16, paddingVertical: 4 },
  forgotText: { color: '#888', fontSize: 13, fontWeight: '600' },

  primaryButton: { height: 64, borderRadius: 32, justifyContent: 'center', alignItems: 'center', marginTop: 4 },
  buttonText: { color: '#000', fontSize: 16, fontWeight: '900', letterSpacing: 1 },

  switchButton: { marginTop: 20, paddingVertical: 4 },
  switchText: { color: COLORS.accent, textAlign: 'center', fontWeight: '700', fontSize: 14 },

  legal: { color: '#555', fontSize: 11, textAlign: 'center', marginTop: 24, paddingHorizontal: 16, lineHeight: 16 },
});
