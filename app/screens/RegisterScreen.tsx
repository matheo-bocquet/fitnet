import React, { useState, useContext } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import db from '../../db/db';
import { Picker } from '@react-native-picker/picker';
import { useRouter } from 'expo-router';
import { AuthContext } from '../contexts/AuthContext';

export default function RegisterScreen() {
  const [pseudo, setPseudo] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('utilisateur');
  const [confirmPassword, setConfirmPassword] = useState('');
  const router = useRouter();
  const { login } = useContext(AuthContext);

  const handleRegister = () => {
    // IMPORTANT : Normaliser EXACTEMENT comme dans le login
    const trimmedPseudo = pseudo.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedPassword = password.trim();
    const trimmedConfirmPassword = confirmPassword.trim();

    // Vérification des champs vides
    if (!trimmedPseudo || !trimmedEmail || !trimmedPassword) {
      Alert.alert('Erreur', 'Veuillez remplir tous les champs.');
      return;
    }

    // Validation du pseudo (minimum 3 caractères)
    if (trimmedPseudo.length < 3) {
      Alert.alert('Erreur', 'Le pseudo doit contenir au moins 3 caractères.');
      return;
    }

    // Validation basique de l'email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      Alert.alert('Erreur', 'Veuillez entrer un email valide.');
      return;
    }

    // Validation du mot de passe (minimum 4 caractères pour simplifier les tests)
    if (trimmedPassword.length < 4) {
      Alert.alert('Erreur', 'Le mot de passe doit contenir au moins 4 caractères.');
      return;
    }

    // Vérification de la confirmation du mot de passe
    if (trimmedPassword !== trimmedConfirmPassword) {
      Alert.alert('Erreur', 'Les mots de passe ne correspondent pas.');
      return;
    }

    try {
      // Vérifier si l'utilisateur existe déjà
      const existingUser = db.getAllSync(
        `SELECT * FROM utilisateurs WHERE email = ?`,
        [trimmedEmail]
      );
      
      if (existingUser.length > 0) {
        Alert.alert('Erreur', 'Cet email est déjà utilisé.');
        return;
      }

      // Vérifier si le pseudo existe déjà
      const existingPseudo = db.getAllSync(
        `SELECT * FROM utilisateurs WHERE pseudo = ?`,
        [trimmedPseudo]
      );
      
      if (existingPseudo.length > 0) {
        Alert.alert('Erreur', 'Ce pseudo est déjà utilisé.');
        return;
      }

      // DEBUG : Logger ce qui va être inséré
      console.log('=== INSCRIPTION ===');
      console.log('Pseudo:', trimmedPseudo);
      console.log('Email:', trimmedEmail);
      console.log('Password (longueur):', trimmedPassword.length);
      console.log('Password (premier char):', trimmedPassword.charCodeAt(0));
      console.log('Password (dernier char):', trimmedPassword.charCodeAt(trimmedPassword.length - 1));

      // Insérer le nouvel utilisateur avec les valeurs normalisées
      db.runSync(
        `INSERT INTO utilisateurs (pseudo, email, mot_de_passe, role, verifie) VALUES (?, ?, ?, ?, ?)`,
        [trimmedPseudo, trimmedEmail, trimmedPassword, role, 0]
      );

      // Vérifier que l'utilisateur a bien été créé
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
              // Connexion automatique après inscription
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
    <View style={styles.container}>
      <Text style={styles.title}>Créer un compte</Text>
      
      <TextInput
        placeholder="Pseudo"
        value={pseudo}
        placeholderTextColor="#999"
        onChangeText={setPseudo}
        style={styles.input}
        autoCapitalize="none"
        autoCorrect={false}
      />
      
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
      
      <TextInput
        placeholder="Mot de passe (min. 4 caractères)"
        value={password}
        placeholderTextColor="#999"
        onChangeText={setPassword}
        style={styles.input}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
      />
      
      <TextInput
        placeholder="Confirmer le mot de passe"
        value={confirmPassword}
        placeholderTextColor="#999"
        onChangeText={setConfirmPassword}
        style={styles.input}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
      />

      <View style={styles.pickerContainer}>
        <Picker
          selectedValue={role}
          onValueChange={(itemValue) => setRole(itemValue)}
          style={styles.picker}
        >
          <Picker.Item label="Utilisateur" value="utilisateur" />
          <Picker.Item label="Coach" value="coach" />
        </Picker>
      </View>
      
      <TouchableOpacity style={styles.button} onPress={handleRegister}>
        <Text style={styles.buttonText}>S'inscrire</Text>
      </TouchableOpacity>
      
      <TouchableOpacity onPress={() => router.back()}>
        <Text style={styles.linkText}>Déjà un compte ? Se connecter</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    justifyContent: 'center', 
    padding: 20,
    backgroundColor: '#000'
  },
  title: { 
    fontSize: 24, 
    fontWeight: 'bold', 
    marginBottom: 20, 
    textAlign: 'center',
    color: 'white'
  },
  input: { 
    borderWidth: 1, 
    color: 'white', 
    borderColor: '#ccc', 
    borderRadius: 10, 
    padding: 12, 
    marginBottom: 15,
    backgroundColor: '#1a1a1a'
  },
  button: { 
    backgroundColor: '#007AFF', 
    padding: 15, 
    borderRadius: 10,
    marginTop: 10
  },
  buttonText: { 
    color: '#fff', 
    fontWeight: '600', 
    textAlign: 'center',
    fontSize: 16
  },
  linkText: { 
    marginTop: 15, 
    color: '#007AFF', 
    textAlign: 'center',
    fontSize: 14
  },
  pickerContainer: { borderWidth: 1, borderColor: '#ccc', borderRadius: 10, marginBottom: 15, backgroundColor: '#1a1a1a' },
  picker: { color: 'white' }
});