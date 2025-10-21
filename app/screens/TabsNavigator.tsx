import React, { useContext } from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { View, ActivityIndicator } from 'react-native';
import { AuthContext } from '../contexts/AuthContext';
import { Ionicons } from '@expo/vector-icons';

// Screens utilisateur
import FeedScreen from './utilisateur/FeedScreen';
import SearchScreen from './utilisateur/SearchScreen';
import ChallengesScreen from './utilisateur/ChallengesScreen';
import StatsScreen from './utilisateur/StatsScreen';
import ProfileScreen from './utilisateur/ProfileScreen';
import MessagingScreen from './utilisateur/MessagingScreen';

// Screens coach
import DefisCoachScreen from './coach/DefisCoachScreen';
import ProfileCoachScreen from './coach/ProfileCoachScreen';
import StatsCoachScreen from './coach/StatsCoachScreen';

// Screens admin
import AdminDashboardScreen from './admin/AdminDashboardScreen';
import AdminUsersScreen from './admin/AdminUsersScreen';
import AdminContentScreen from './admin/AdminContentScreen';
import AdminRolesScreen from './admin/AdminRolesScreen';
import AdminChallengesScreen from './admin/AdminChallengesScreen';
import AdminStatsScreen from './admin/AdminStatsScreen';
import AdminNotificationsScreen from './admin/AdminNotificationsScreen';
import AdminSecurityScreen from './admin/AdminSecurityScreen';
import AdminProgramsScreen from './admin/AdminProgramsScreen';

const Tab = createBottomTabNavigator();
const AdminStack = createNativeStackNavigator();

// Stack Navigator pour les écrans admin
function AdminStackNavigator() {
  return (
    <AdminStack.Navigator
      screenOptions={{
        headerShown: false,
      }}
    >
      <AdminStack.Screen name="AdminDashboard" component={AdminDashboardScreen} />
      <AdminStack.Screen name="AdminUsers" component={AdminUsersScreen} />
      <AdminStack.Screen name="AdminContent" component={AdminContentScreen} />
      <AdminStack.Screen name="AdminRoles" component={AdminRolesScreen} />
      <AdminStack.Screen name="AdminChallenges" component={AdminChallengesScreen} />
      <AdminStack.Screen name="AdminStats" component={AdminStatsScreen} />
      <AdminStack.Screen name="AdminNotifications" component={AdminNotificationsScreen} />
      <AdminStack.Screen name="AdminSecurity" component={AdminSecurityScreen} />
      <AdminStack.Screen name="AdminPrograms" component={AdminProgramsScreen} />

    </AdminStack.Navigator>
  );
}

export default function NavigateurOnglets() {
  const { user, isLoading } = useContext(AuthContext);

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F8F9FE' }}>
        <ActivityIndicator size="large" color="#5B67CA" />
      </View>
    );
  }

  const estCoach = user?.role === 'coach';
  const estAdmin = user?.role === 'admin';
  const estCoachOuAdmin = estCoach || estAdmin;

  return (
    <Tab.Navigator 
      screenOptions={{ 
        headerShown: false,
        tabBarStyle: {
          backgroundColor: '#FFFFFF',
          borderTopColor: '#E8EAED',
          borderTopWidth: 1,
          height: 60,
          paddingBottom: 8,
          paddingTop: 8,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: 0.1,
          shadowRadius: 12,
          elevation: 10,
        },
        tabBarActiveTintColor: '#5B67CA',
        tabBarInactiveTintColor: '#8F92A1',
        tabBarLabelStyle: { 
          fontSize: 11,
          fontWeight: '600',
        },
      }}
    >
      {estCoachOuAdmin ? (
        <>
          <Tab.Screen 
            name="Feed" 
            component={FeedScreen} 
            options={{ 
              tabBarLabel: 'Accueil',
              tabBarIcon: ({ color, size }) => <Ionicons name="home-outline" size={size} color={color} />
            }} 
          />
          <Tab.Screen 
            name="Search" 
            component={SearchScreen} 
            options={{ 
              tabBarLabel: 'Recherche',
              tabBarIcon: ({ color, size }) => <Ionicons name="search-outline" size={size} color={color} />
            }} 
          />
          
          
          <Tab.Screen 
            name="ChallengeCoach" 
            component={DefisCoachScreen} 
            options={{ 
              tabBarLabel: 'Défis',
              tabBarIcon: ({ color, size }) => <Ionicons name="trophy-outline" size={size} color={color} />
            }} 
          />
          <Tab.Screen 
            name="StatsCoach" 
            component={StatsCoachScreen} 
            options={{ 
              tabBarLabel: 'Stats',
              tabBarIcon: ({ color, size }) => <Ionicons name="stats-chart-outline" size={size} color={color} />
            }} 
          />
          
          {/* Si admin, utiliser le Stack Navigator pour permettre la navigation */}
          <Tab.Screen 
            name="ProfileCoach" 
            component={estAdmin ? AdminStackNavigator : ProfileCoachScreen} 
            options={{ 
              tabBarLabel: estAdmin ? 'Admin' : 'Profil',
              tabBarIcon: ({ color, size }) => (
                <Ionicons 
                  name={estAdmin ? "shield-checkmark-outline" : "person-outline"} 
                  size={size} 
                  color={color} 
                />
              )
            }} 
          />
        </>
      ) : (
        <>
          <Tab.Screen 
            name="Feed" 
            component={FeedScreen} 
            options={{ 
              tabBarLabel: 'Accueil',
              tabBarIcon: ({ color, size }) => <Ionicons name="home-outline" size={size} color={color} />
            }} 
          />
          <Tab.Screen 
            name="Search" 
            component={SearchScreen} 
            options={{ 
              tabBarLabel: 'Recherche',
              tabBarIcon: ({ color, size }) => <Ionicons name="search-outline" size={size} color={color} />
            }} 
          />
          
          <Tab.Screen 
            name="Challenges" 
            component={ChallengesScreen} 
            options={{ 
              tabBarLabel: 'Défis',
              tabBarIcon: ({ color, size }) => <Ionicons name="trophy-outline" size={size} color={color} />
            }} 
          />
          <Tab.Screen 
            name="Stats" 
            component={StatsScreen} 
            options={{ 
              tabBarLabel: 'Stats',
              tabBarIcon: ({ color, size }) => <Ionicons name="stats-chart-outline" size={size} color={color} />
            }} 
          />
          <Tab.Screen 
            name="Profile" 
            component={ProfileScreen} 
            options={{ 
              tabBarLabel: 'Profil',
              tabBarIcon: ({ color, size }) => <Ionicons name="person-outline" size={size} color={color} />
            }} 
          />
        </>
      )}
    </Tab.Navigator>
  );
}