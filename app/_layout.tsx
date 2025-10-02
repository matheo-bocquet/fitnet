import { Stack } from 'expo-router';
import { AuthProvider } from './contexts/AuthContext';
import { useEffect, useState } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { initDb } from '../db/initDb';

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

  if (!dbReady) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000' }}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <AuthProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="screens/LoginScreen" />
        <Stack.Screen name="screens/RegisterScreen" />
        <Stack.Screen name="screens/TabsNavigator" />
        <Stack.Screen name="screens/UserProfileScreen" />
      </Stack>
    </AuthProvider>
  );
}