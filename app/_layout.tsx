import { Stack } from 'expo-router';
import { AuthProvider } from './contexts/AuthContext';
import { useEffect, useState } from 'react';
import { View, ActivityIndicator, TouchableOpacity, Text, Alert } from 'react-native';
import { initDb } from '../db/initDb';
import { resetDatabase, clearAllData } from '../db/resetDb';

// ⚠️ METTRE À false EN PRODUCTION
const DEBUG_MODE = true;

export default function RootLayout() {
  const [dbReady, setDbReady] = useState(false);

  useEffect(() => {
    const setupDatabase = () => {
      try {
        console.log('Initialisation de la base de données...');
        initDb();
        console.log('Base de données prête');
        setDbReady(true);
      } catch (error) {
        console.error('Erreur initialisation DB:', error);
        setDbReady(true);
      }
    };

    setupDatabase();
  }, []);

  const handleResetDB = () => {
    Alert.alert(
      '⚠️ Reset Base de Données',
      'Voulez-vous vraiment supprimer la base de données ? L\'app devra être redémarrée.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Reset complet (supprimer le fichier)',
          style: 'destructive',
          onPress: async () => {
            await resetDatabase();
            Alert.alert('✅ DB supprimée', 'Redémarrez l\'app');
          }
        },
        {
          text: 'Vider les données seulement',
          onPress: () => {
            clearAllData();
            Alert.alert('✅ Données vidées', 'Redémarrez l\'app pour réinsérer les données d\'exemple');
          }
        }
      ]
    );
  };

  if (!dbReady) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000' }}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <>
      <AuthProvider>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="screens/LoginScreen" />
          <Stack.Screen name="screens/RegisterScreen" />
          <Stack.Screen name="screens/TabsNavigator" />
          <Stack.Screen name="screens/UserProfileScreen" />
        </Stack>
      </AuthProvider>
      
      
    </>
  );
}