import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme';
import { supabase } from '../lib/supabase';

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

  return (
    <View style={styles.container}>
      <LinearGradient colors={['#000000', '#050A10']} style={StyleSheet.absoluteFill} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.content}>
        
        <View style={styles.header}>
          {/* Le logo iconique */}
          <Text style={styles.logoText}>FLUXO</Text>
          <Text style={styles.subtitle}>L'infini en mouvement.</Text>
        </View>

        <BlurView intensity={15} tint="dark" style={styles.formContainer}>
          <TextInput
            style={styles.input}
            placeholder="Email"
            placeholderTextColor="#666"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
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
              <Text style={styles.buttonText}>{isLogin ? 'Connexion' : "S'inscrire"}</Text>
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
  logoText: { fontSize: 52, fontWeight: '900', color: '#FFF', letterSpacing: 8, textShadowColor: COLORS.accent, textShadowOffset: {width: 0, height: 0}, textShadowRadius: 15 },
  subtitle: { color: '#888', fontSize: 14, letterSpacing: 2, marginTop: 10 },
  formContainer: { padding: 24, borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  input: { backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 12, padding: 16, color: '#FFF', marginBottom: 16, borderWidth: 1, borderColor: '#222' },
  primaryButton: { height: 56, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginTop: 8 },
  buttonText: { color: '#000', fontSize: 16, fontWeight: '900', letterSpacing: 1 },
  switchText: { color: COLORS.accent, textAlign: 'center', fontWeight: '600' },
});
