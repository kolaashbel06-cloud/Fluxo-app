import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, Alert, KeyboardAvoidingView, Platform, Image } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme';
import { supabase } from '../lib/supabase';
import * as WebBrowser from 'expo-web-browser';
import * as AuthSession from 'expo-auth-session';

WebBrowser.maybeCompleteAuthSession();

export const LoginScreen = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLogin, setIsLogin] = useState(true);

  const handleAuth = async () => {
    if (!email || !password) return Alert.alert("Erreur", "Remplissez les champs.");
    const { error } = isLogin 
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password });
    if (error) Alert.alert("Erreur", error.message);
  };

  const handleGoogleAuth = async () => {
    try {
      const redirectUrl = AuthSession.makeRedirectUri({ scheme: 'fluxoapp' });
      const { data, error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: redirectUrl } });
      if (error) throw error;
      if (data?.url) await WebBrowser.openAuthSessionAsync(data.url, redirectUrl);
    } catch (err: any) {
      Alert.alert("Erreur", "Vérifiez la configuration Google dans Supabase.");
    }
  };

  return (
    <View style={styles.container}>
      <LinearGradient colors={['#000000', '#0A0A0A', '#000000']} style={StyleSheet.absoluteFill} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.content}>
        
        <View style={styles.header}>
          <Text style={styles.logoText}>FLUXO</Text>
          <Text style={styles.subtitle}>L'infini en mouvement.</Text>
        </View>

        <BlurView intensity={20} tint="dark" style={styles.formContainer}>
          
          {/* BOUTON GOOGLE EN GRAND */}
          <TouchableOpacity style={styles.googleButton} onPress={handleGoogleAuth}>
            <View style={styles.googleIconContainer}>
              <Image source={require('../../assets/google_logo.png')} style={styles.googleLogo} />
            </View>
            <Text style={styles.googleButtonText}>Continuer avec Google</Text>
          </TouchableOpacity>

          <View style={styles.dividerContainer}>
            <View style={styles.divider} />
            <Text style={styles.dividerText}>OU</Text>
            <View style={styles.divider} />
          </View>

          <Text style={styles.emailLabel}>Saisissez votre adresse email</Text>

          <TextInput
            style={styles.input}
            placeholder="votre@email.com"
            placeholderTextColor="#666"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <TextInput
            style={styles.input}
            placeholder="Mot de passe"
            placeholderTextColor="#666"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />

          <TouchableOpacity onPress={handleAuth}>
            <LinearGradient colors={[COLORS.accent, '#0088FF']} start={{x:0, y:0}} end={{x:1, y:0}} style={styles.primaryButton}>
              <Text style={styles.buttonText}>{isLogin ? 'Se connecter' : "S'inscrire"}</Text>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => setIsLogin(!isLogin)} style={{ marginTop: 20 }}>
            <Text style={styles.switchText}>
              {isLogin ? "Pas de compte ? S'inscrire" : "Déjà membre ? Se connecter"}
            </Text>
          </TouchableOpacity>
        </BlurView>

      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  content: { flex: 1, justifyContent: 'center', padding: 24 },
  header: { alignItems: 'center', marginBottom: 40 },
  logoText: { fontSize: 52, fontWeight: '900', color: '#FFF', letterSpacing: 8, textShadowColor: COLORS.accent, textShadowOffset: {width: 0, height: 0}, textShadowRadius: 20 },
  subtitle: { color: '#888', fontSize: 14, letterSpacing: 2, marginTop: 10 },
  formContainer: { padding: 24, borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  
  googleButton: { flexDirection: 'row', backgroundColor: '#FFF', height: 56, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  googleIconContainer: { position: 'absolute', left: 16 },
  googleLogo: { width: 24, height: 24, resizeMode: 'contain' },
  googleButtonText: { color: '#000', fontSize: 16, fontWeight: '700' },
  
  dividerContainer: { flexDirection: 'row', alignItems: 'center', marginVertical: 15 },
  divider: { flex: 1, height: 1, backgroundColor: 'rgba(255,255,255,0.1)' },
  dividerText: { color: '#666', paddingHorizontal: 10, fontSize: 12, fontWeight: '600' },
  
  emailLabel: { color: '#AAA', fontSize: 13, marginBottom: 12 },
  input: { backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 12, padding: 16, color: '#FFF', marginBottom: 16, borderWidth: 1, borderColor: '#222' },
  primaryButton: { height: 56, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginTop: 8 },
  buttonText: { color: '#000', fontSize: 16, fontWeight: '900', letterSpacing: 1 },
  switchText: { color: COLORS.accent, textAlign: 'center', fontWeight: '600' },
});
