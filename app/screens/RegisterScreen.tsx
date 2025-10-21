import React, { useState, useContext } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ScrollView } from 'react-native';
import db from '../../db/db';
import { Picker } from '@react-native-picker/picker';
import { useRouter } from 'expo-router';
import { AuthContext } from '../contexts/AuthContext';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

export default function RegisterScreen() {
  const [pseudo, setPseudo] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('utilisateur');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const router = useRouter();
  const { login } = useContext(AuthContext);

  const handleRegister = () => {
    const trimmedPseudo = pseudo.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedPassword = password.trim();
    const trimmedConfirmPassword = confirmPassword.trim();

    if (!trimmedPseudo || !trimmedEmail || !trimmedPassword) {
      Alert.alert('Erreur', 'Veuillez remplir tous les champs.');
      return;
    }

    if (trimmedPseudo.length < 3) {
      Alert.alert('Erreur', 'Le pseudo doit contenir au moins 3 caractères.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      Alert.alert('Erreur', 'Veuillez entrer un email valide.');
      return;
    }

    if (trimmedPassword.length < 4) {
      Alert.alert('Erreur', 'Le mot de passe doit contenir au moins 4 caractères.');
      return;
    }

    if (trimmedPassword !== trimmedConfirmPassword) {
      Alert.alert('Erreur', 'Les mots de passe ne correspondent pas.');
      return;
    }

    try {
      const existingUser = db.getAllSync(
        `SELECT * FROM utilisateurs WHERE email = ?`,
        [trimmedEmail]
      );
      
      if (existingUser.length > 0) {
        Alert.alert('Erreur', 'Cet email est déjà utilisé.');
        return;
      }

      const existingPseudo = db.getAllSync(
        `SELECT * FROM utilisateurs WHERE pseudo = ?`,
        [trimmedPseudo]
      );
      
      if (existingPseudo.length > 0) {
        Alert.alert('Erreur', 'Ce pseudo est déjà utilisé.');
        return;
      }

      console.log('=== INSCRIPTION ===');
      console.log('Pseudo:', trimmedPseudo);
      console.log('Email:', trimmedEmail);
      console.log('Password (longueur):', trimmedPassword.length);

      db.runSync(
        `INSERT INTO utilisateurs (pseudo, email, mot_de_passe, role, verifie) VALUES (?, ?, ?, ?, ?)`,
        [trimmedPseudo, trimmedEmail, trimmedPassword, role, 0]
      );

      const newUser = db.getAllSync(
        `SELECT id, pseudo, email, mot_de_passe, LENGTH(mot_de_passe) as pwd_length FROM utilisateurs WHERE email = ?`, 
        [trimmedEmail]
      );
      
      console.log('✅ Utilisateur créé:', newUser);

      Alert.alert(
        'Inscription réussie',
        'Connexion automatique...',
        [
          { 
            text: 'OK', 
            onPress: () => {
              const loginSuccess = login(trimmedEmail, trimmedPassword);
              if (loginSuccess) {
                console.log('Connexion auto réussie');
                router.replace('/screens/TabsNavigator');
              } else {
                console.log('Connexion auto échouée');
                router.replace('/screens/LoginScreen');
              }
            }
          }
        ]
      );

    } catch (error) {
      console.error('Erreur lors de l\'inscription:', error);
      Alert.alert('Erreur', 'Impossible de créer le compte. Veuillez réessayer.');
    }
  };

  return (
    <LinearGradient
      colors={['#667eea', '#764ba2']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.container}
    >
      <ScrollView 
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Carte décorative */}
        <View style={styles.decorativeCard}>
          <View style={styles.logoContainer}>
            <Ionicons name="person-add" size={80} color="white" />
          </View>
        </View>

        {/* Carte formulaire */}
        <View style={styles.formCard}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.logoSmall}>
              <Ionicons name="fitness" size={32} color="#667eea" />
            </View>
            <Text style={styles.brandName}>FitNet</Text>
          </View>

          <Text style={styles.subtitle}>Create your account</Text>

          {/* Pseudo */}
          <View style={styles.inputContainer}>
            <TextInput
              placeholder="Username"
              value={pseudo}
              placeholderTextColor="#999"
              onChangeText={setPseudo}
              style={styles.input}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Ionicons name="person-outline" size={20} color="#667eea" style={styles.inputIcon} />
          </View>

          {/* Email */}
          <View style={styles.inputContainer}>
            <TextInput
              placeholder="Email"
              value={email}
              placeholderTextColor="#999"
              onChangeText={setEmail}
              style={styles.input}
              autoCapitalize="none"
              keyboardType="email-address"
              autoCorrect={false}
            />
            <Ionicons name="mail-outline" size={20} color="#667eea" style={styles.inputIcon} />
          </View>

          {/* Mot de passe */}
          <View style={styles.inputContainer}>
            <TextInput
              placeholder="Password (min. 4 characters)"
              value={password}
              placeholderTextColor="#999"
              onChangeText={setPassword}
              style={styles.input}
              secureTextEntry={!showPassword}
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

          {/* Confirmer mot de passe */}
          <View style={styles.inputContainer}>
            <TextInput
              placeholder="Confirm password"
              value={confirmPassword}
              placeholderTextColor="#999"
              onChangeText={setConfirmPassword}
              style={styles.input}
              secureTextEntry={!showConfirmPassword}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <TouchableOpacity 
              onPress={() => setShowConfirmPassword(!showConfirmPassword)}
              style={styles.inputIcon}
            >
              <Ionicons 
                name={showConfirmPassword ? "eye-off-outline" : "eye-outline"} 
                size={20} 
                color="#667eea" 
              />
            </TouchableOpacity>
          </View>

          {/* Sélecteur de rôle */}
          <View style={styles.pickerContainer}>
            <Ionicons name="briefcase-outline" size={20} color="#667eea" style={styles.pickerIcon} />
            <Picker
              selectedValue={role}
              onValueChange={(itemValue) => setRole(itemValue)}
              style={styles.picker}
            >
              <Picker.Item label="👤 Utilisateur" value="utilisateur" />
              <Picker.Item label="💪 Coach" value="coach" />
              <Picker.Item label=" Admin" value="admin" />
            </Picker>
          </View>

          {/* Bouton inscription */}
          <TouchableOpacity onPress={handleRegister} style={styles.buttonWrapper}>
            <LinearGradient
              colors={['#667eea', '#764ba2']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.button}
            >
              <Text style={styles.buttonText}>Sign Up</Text>
            </LinearGradient>
          </TouchableOpacity>

          {/* Lien connexion */}
          <View style={styles.loginContainer}>
            <Text style={styles.loginQuestion}>Already have an account? </Text>
            <TouchableOpacity onPress={() => router.back()}>
              <Text style={styles.loginLink}>Sign In</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    paddingVertical: 40,
  },
  decorativeCard: {
    position: 'absolute',
    left: 20,
    top: '15%',
    width: 200,
    height: 280,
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
    marginBottom: 25,
  },
  inputContainer: {
    position: 'relative',
    marginBottom: 16,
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
  roleLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 12,
    marginTop: 4,
  },
  roleContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
  },
  roleButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 16,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#e0e0e0',
    backgroundColor: '#fafafa',
  },
  roleButtonActive: {
    borderColor: '#667eea',
    backgroundColor: '#667eea',
  },
  roleText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#667eea',
  },
  roleTextActive: {
    color: '#fff',
  },
  buttonWrapper: {
    borderRadius: 14,
    overflow: 'hidden',
    marginTop: 5,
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
  loginContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
  },
  loginQuestion: {
    color: '#666',
    fontSize: 14,
  },
  loginLink: {
    color: '#667eea',
    fontSize: 14,
    fontWeight: '600',
  },
});