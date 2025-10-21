import React, { useState, useContext } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { AuthContext } from '../contexts/AuthContext';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const { login } = useContext(AuthContext);
  const router = useRouter();

  const handleLogin = () => {
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedPassword = password.trim();

    if (!trimmedEmail || !trimmedPassword) {
      Alert.alert('Erreur', 'Veuillez remplir tous les champs.');
      return;
    }

    console.log('Tentative de connexion avec:', trimmedEmail);

    const success = login(trimmedEmail, trimmedPassword);
    if (success) {
      console.log('Connexion réussie, redirection vers TabsNavigator');
      router.replace('/screens/TabsNavigator');
    } else {
      Alert.alert('Erreur', 'Email ou mot de passe incorrect');
    }
  };

  return (
    <LinearGradient
      colors={['#667eea', '#764ba2']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.container}
    >
      {/* Carte flottante gauche - Décoration */}
      <View style={styles.decorativeCard}>
        <View style={styles.logoContainer}>
          <Ionicons name="fitness" size={80} color="white" />
        </View>
      </View>

      {/* Carte principale - Formulaire */}
      <View style={styles.formCard}>
        {/* Logo et titre */}
        <View style={styles.header}>
          <View style={styles.logoSmall}>
            <Ionicons name="fitness" size={32} color="#667eea" />
          </View>
          <Text style={styles.brandName}>FitNet</Text>
        </View>

        <Text style={styles.subtitle}>Connectez-vous pour continuer</Text>

        {/* Champ Email */}
        <View style={styles.inputContainer}>
          <TextInput 
            placeholder="Email" 
            placeholderTextColor="#999" 
            value={email} 
            onChangeText={setEmail} 
            style={styles.input}
            autoCapitalize="none"
            keyboardType="email-address"
            autoCorrect={false}
          />
          <Ionicons name="mail-outline" size={20} color="#667eea" style={styles.inputIcon} />
        </View>

        {/* Champ Mot de passe */}
        <View style={styles.inputContainer}>
          <TextInput
            placeholder="Mot de passe"
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
            placeholderTextColor="#999"
            style={styles.input}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <TouchableOpacity 
            onPress={() => setShowPassword(!showPassword)}
            style={styles.inputIcon}
          >
            <Ionicons 
              name={showPassword ? "eye-off-outline" : "eye-outline"} 
              size={20} 
              color="#667eea" 
            />
          </TouchableOpacity>
        </View>

        {/* Lien mot de passe oublié */}
        <TouchableOpacity style={styles.forgotContainer}>
          <Text style={styles.forgotText}>Mot de passe oublié ?</Text>
        </TouchableOpacity>

        {/* Bouton de connexion avec gradient */}
        <TouchableOpacity onPress={handleLogin} style={styles.buttonWrapper}>
          <LinearGradient
            colors={['#667eea', '#764ba2']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.button}
          >
            <Text style={styles.buttonText}>Se connecter</Text>
          </LinearGradient>
        </TouchableOpacity>

        {/* Lien inscription */}
        <View style={styles.registerContainer}>
          <Text style={styles.registerQuestion}>Pas encore de compte ? </Text>
          <TouchableOpacity onPress={() => router.push('/screens/RegisterScreen')}>
            <Text style={styles.registerLink}>S'inscrire</Text>
          </TouchableOpacity>
        </View>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  decorativeCard: {
    position: 'absolute',
    left: 20,
    top: '25%',
    width: 200,
    height: 320,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
  },
  logoContainer: {
    width: 140,
    height: 100,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  formCard: {
    width: '90%',
    maxWidth: 400,
    backgroundColor: 'white',
    borderRadius: 30,
    padding: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.3,
    shadowRadius: 30,
    elevation: 15,
    marginLeft: 'auto',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  logoSmall: {
    width: 50,
    height: 50,
    backgroundColor: '#f0f4ff',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  brandName: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1a1a1a',
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
    marginBottom: 30,
  },
  inputContainer: {
    position: 'relative',
    marginBottom: 20,
  },
  input: { 
    borderWidth: 1.5,
    color: '#1a1a1a', 
    borderColor: '#e0e0e0', 
    borderRadius: 14, 
    padding: 16,
    paddingRight: 50,
    fontSize: 15,
    backgroundColor: '#fafafa',
  },
  inputIcon: {
    position: 'absolute',
    right: 16,
    top: 18,
  },
  forgotContainer: {
    alignItems: 'flex-end',
    marginBottom: 25,
  },
  forgotText: {
    color: '#667eea',
    fontSize: 14,
    fontWeight: '500',
  },
  buttonWrapper: {
    borderRadius: 14,
    overflow: 'hidden',
    marginBottom: 20,
  },
  button: { 
    padding: 18,
    borderRadius: 14,
    alignItems: 'center',
  },
  buttonText: { 
    color: '#fff', 
    fontWeight: '700', 
    fontSize: 16,
    letterSpacing: 0.5,
  },
  registerContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
  },
  registerQuestion: {
    color: '#666',
    fontSize: 14,
  },
  registerLink: {
    color: '#667eea',
    fontSize: 14,
    fontWeight: '600',
  },
});