import React, { useContext } from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { View, ActivityIndicator } from 'react-native';
import { AuthContext } from '../contexts/AuthContext';

// Screens utilisateur
import FeedScreen from './FeedScreen';
import SearchScreen from './SearchScreen';
import ChallengesScreen from './ChallengesScreen';
import StatsScreen from './StatsScreen';
import ProfileScreen from './ProfileScreen';
import MessagingScreen from './MessagingScreen';

// Screens coach
import ChallengeCoachScreen from './ChallengeCoachScreen';
import ProfileCoachScreen from './ProfileCoachScreen';
import StatsCoachScreen from './StatsCoachScreen';

const Tab = createBottomTabNavigator();

export default function TabsNavigator() {
  const { user, isLoading } = useContext(AuthContext);

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000' }}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  const isCoachOrAdmin = user?.role === 'coach' || user?.role === 'admin';

  return (
    <Tab.Navigator 
      screenOptions={{ 
        headerShown: false,
        tabBarStyle: {
          backgroundColor: '#000',
          borderTopColor: '#333',
        },
        tabBarActiveTintColor: '#007AFF',
        tabBarInactiveTintColor: '#666',
        tabBarLabelStyle: {
          fontSize: 11,
        },
      }}
    >
      {/* Tabs accessibles à tous les utilisateurs */}
      <Tab.Screen name="Feed" component={FeedScreen} options={{ tabBarLabel: 'Accueil' }} />
      <Tab.Screen name="Search" component={SearchScreen} options={{ tabBarLabel: 'Recherche' }} />
      <Tab.Screen name="Messages" component={MessagingScreen} options={{ tabBarLabel: 'Messages' }} />
      <Tab.Screen name="Challenges" component={ChallengesScreen} options={{ tabBarLabel: 'Défis' }} />
      <Tab.Screen name="Stats" component={StatsScreen} options={{ tabBarLabel: 'Stats' }} />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ tabBarLabel: 'Profil' }} />

      {/* Tabs uniquement pour coach / admin */}
      {isCoachOrAdmin && (
        <>
          <Tab.Screen name="FeedCoach" component={FeedScreen} options={{ tabBarLabel: 'Accueil Coach' }} />
          <Tab.Screen name="SearchCoach" component={SearchScreen} options={{ tabBarLabel: 'Recherche Coach' }} />
          <Tab.Screen name="MessagesCoach" component={MessagingScreen} options={{ tabBarLabel: 'Messages Coach' }} />
          <Tab.Screen name="ChallengeCoach" component={ChallengeCoachScreen} options={{ tabBarLabel: 'Défis Coach' }} />
          <Tab.Screen name="StatsCoach" component={StatsCoachScreen} options={{ tabBarLabel: 'Stats Coach' }} />
          <Tab.Screen name="ProfileCoach" component={ProfileCoachScreen} options={{ tabBarLabel: 'Profil Coach' }} />
        </>
      )}
    </Tab.Navigator>
  );
}
