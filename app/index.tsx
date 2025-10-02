import { useEffect, useContext } from 'react';
import { useRouter } from 'expo-router';
import { View, ActivityIndicator } from 'react-native';
import { AuthContext } from './contexts/AuthContext';

export default function Index() {
  const router = useRouter();
  const { user, isLoading } = useContext(AuthContext);

  useEffect(() => {
    if (isLoading) return;

    console.log('Index - User:', user);

    if (user) {
      // Utilisateur connecté, aller vers les tabs
      router.replace('/screens/TabsNavigator');
    } else {
      // Pas d'utilisateur, aller vers le login
      router.replace('/screens/LoginScreen');
    }
  }, [user, isLoading]);

  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000' }}>
      <ActivityIndicator size="large" color="#007AFF" />
    </View>
  );
}