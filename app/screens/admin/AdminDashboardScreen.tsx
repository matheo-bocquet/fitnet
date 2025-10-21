import React, { useState, useEffect, useContext } from 'react';
import { 
  View, 
  Text, 
  TouchableOpacity, 
  ScrollView, 
  StyleSheet,
  SafeAreaView,
  StatusBar,
  ActivityIndicator,
  Dimensions 
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { AuthContext } from '../../contexts/AuthContext';
import { NavigationProp } from '@react-navigation/native';
import db from '../../../db/db';

const { width } = Dimensions.get('window');
const cardWidth = (width - 60) / 2;

interface AdminDashboardScreenProps {
  navigation: NavigationProp<any>;
}

interface AdminSection {
  id: string;
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
  gradient: string[];
  screen: string;
  description: string;
  trend?: string;
}

interface AdminStats {
  totalUsers: number;
  totalCoaches: number;
  totalPosts: number;
  pendingReports: number;
  activeChallenges: number;
  totalPrograms: number;
}

interface CountResult {
  count: number;
}

export default function AdminDashboardScreen({ navigation }: AdminDashboardScreenProps) {
  const { user } = useContext(AuthContext);
  const [stats, setStats] = useState<AdminStats>({
    totalUsers: 0,
    totalCoaches: 0,
    totalPosts: 0,
    pendingReports: 0,
    activeChallenges: 0,
    totalPrograms: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    try {
      const usersResult = db.getAllSync<CountResult>('SELECT COUNT(*) as count FROM utilisateurs');
      const totalUsers = usersResult[0]?.count || 0;

      const coachesResult = db.getAllSync<CountResult>(
        "SELECT COUNT(*) as count FROM utilisateurs WHERE role = 'coach' OR role = 'admin'"
      );
      const totalCoaches = coachesResult[0]?.count || 0;

      const postsResult = db.getAllSync<CountResult>('SELECT COUNT(*) as count FROM publications');
      const totalPosts = postsResult[0]?.count || 0;

      const reportsResult = db.getAllSync<CountResult>('SELECT COUNT(*) as count FROM signalements');
      const pendingReports = reportsResult[0]?.count || 0;

      const now = new Date().toISOString();
      const challengesResult = db.getAllSync<CountResult>(
        `SELECT COUNT(*) as count FROM defis WHERE date_fin >= ?`,
        [now]
      );
      const activeChallenges = challengesResult[0]?.count || 0;

      const programsResult = db.getAllSync<CountResult>('SELECT COUNT(*) as count FROM programmes');
      const totalPrograms = programsResult[0]?.count || 0;

      setStats({
        totalUsers,
        totalCoaches,
        totalPosts,
        pendingReports,
        activeChallenges,
        totalPrograms,
      });
    } catch (error) {
      console.error('Erreur chargement stats admin:', error);
    } finally {
      setLoading(false);
    }
  };

  const adminSections: AdminSection[] = [
    {
      id: 'users',
      title: 'Utilisateurs',
      icon: 'people',
      gradient: ['#667eea', '#764ba2'],
      screen: 'AdminUsers',
      description: 'Gérer les comptes',
      trend: '+15.03%'
    },
    {
      id: 'content',
      title: 'Modération',
      icon: 'shield-checkmark',
      gradient: ['#f093fb', '#f5576c'],
      screen: 'AdminContent',
      description: `${stats.pendingReports} signalements`,
      trend: '-8.2%'
    },
    {
      id: 'roles',
      title: 'Rôles',
      icon: 'ribbon',
      gradient: ['#4facfe', '#00f2fe'],
      screen: 'AdminRoles',
      description: 'Permissions',
      trend: '+2.5%'
    },
    {
      id: 'challenges',
      title: 'Défis',
      icon: 'trophy',
      gradient: ['#43e97b', '#38f9d7'],
      screen: 'AdminChallenges',
      description: `${stats.activeChallenges} actifs`,
      trend: '+12%'
    },
    {
      id: 'stats',
      title: 'Statistiques',
      icon: 'analytics',
      gradient: ['#fa709a', '#fee140'],
      screen: 'AdminStats',
      description: 'Vue d\'ensemble',
      trend: '+6.8%'
    },
    {
      id: 'notifications',
      title: 'Notifications',
      icon: 'notifications',
      gradient: ['#30cfd0', '#330867'],
      screen: 'AdminNotifications',
      description: 'Messages globaux',
      trend: ''
    },
    {
      id: 'security',
      title: 'Sécurité',
      icon: 'lock-closed',
      gradient: ['#a8edea', '#fed6e3'],
      screen: 'AdminSecurity',
      description: 'RGPD & logs',
      trend: ''
    },
    {
      id: 'programs',
      title: 'Programmes',
      icon: 'barbell',
      gradient: ['#ff9a9e', '#fecfef'],
      screen: 'AdminPrograms',
      description: `${stats.totalPrograms} programmes`,
      trend: '+22%'
    },
  ];

  const statsCards = [
    {
      title: 'Utilisateurs',
      value: stats.totalUsers,
      icon: 'people',
      trend: '+11.01%',
      color: '#667eea',
      bgGradient: ['#667eea15', '#764ba215']
    },
    {
      title: 'Publications',
      value: stats.totalPosts,
      trend: '-0.03%',
      icon: 'newspaper',
      color: '#f5576c',
      bgGradient: ['#f5576c15', '#f093fb15']
    },
    {
      title: 'Coachs',
      value: stats.totalCoaches,
      trend: '+15.03%',
      icon: 'fitness',
      color: '#43e97b',
      bgGradient: ['#43e97b15', '#38f9d715']
    },
    {
      title: 'Actifs',
      value: stats.activeChallenges,
      trend: '+6.08%',
      icon: 'flash',
      color: '#4facfe',
      bgGradient: ['#4facfe15', '#00f2fe15']
    },
  ];

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#667eea" />
        <Text style={styles.loadingText}>Chargement...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#F8F9FE" />
      
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Bonjour 👋</Text>
          <Text style={styles.username}>{user?.pseudo}</Text>
        </View>
        <TouchableOpacity style={styles.notificationButton} onPress={loadStats}>
          <Ionicons name="refresh" size={22} color="#1E1E2D" />
        </TouchableOpacity>
      </View>

      <ScrollView 
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Overview</Text>
          <TouchableOpacity>
            <Text style={styles.seeAll}>Voir tout</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.statsGrid}>
          {statsCards.map((stat, index) => (
            <LinearGradient
              key={index}
              colors={stat.bgGradient}
              style={styles.statCard}
            >
              <View style={styles.statHeader}>
                <View style={[styles.statIconContainer, { backgroundColor: stat.color + '20' }]}>
                  <Ionicons name={stat.icon as any} size={20} color={stat.color} />
                </View>
                <View style={[
                  styles.trendBadge, 
                  { backgroundColor: stat.trend.startsWith('+') ? '#34C75920' : '#FF3B3020' }
                ]}>
                  <Ionicons 
                    name={stat.trend.startsWith('+') ? 'trending-up' : 'trending-down'} 
                    size={10} 
                    color={stat.trend.startsWith('+') ? '#34C759' : '#FF3B30'} 
                  />
                  <Text style={[
                    styles.trendText,
                    { color: stat.trend.startsWith('+') ? '#34C759' : '#FF3B30' }
                  ]}>
                    {stat.trend}
                  </Text>
                </View>
              </View>
              <Text style={styles.statValue}>{stat.value.toLocaleString()}</Text>
              <Text style={styles.statTitle}>{stat.title}</Text>
            </LinearGradient>
          ))}
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Actions Admin</Text>
        </View>

        <View style={styles.sectionsGrid}>
          {adminSections.map((section) => (
            <TouchableOpacity
              key={section.id}
              style={styles.sectionCard}
              onPress={() => navigation.navigate(section.screen)}
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={section.gradient}
                style={styles.sectionGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              >
                <View style={styles.sectionContent}>
                  <View style={styles.sectionIcon}>
                    <Ionicons name={section.icon} size={28} color="#FFFFFF" />
                  </View>
                  
                  <View style={styles.sectionInfo}>
                    <Text style={styles.sectionTitle2}>{section.title}</Text>
                    <Text style={styles.sectionDescription}>{section.description}</Text>
                  </View>

                  {section.trend && (
                    <View style={styles.sectionTrendBadge}>
                      <Text style={styles.sectionTrendText}>{section.trend}</Text>
                    </View>
                  )}

                  <View style={styles.arrowContainer}>
                    <Ionicons name="chevron-forward" size={20} color="#FFFFFF" />
                  </View>
                </View>
              </LinearGradient>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Actions rapides</Text>
        </View>

        <TouchableOpacity 
          style={styles.quickActionCard}
          onPress={() => navigation.navigate('AdminNotifications')}
        >
          <LinearGradient
            colors={['#667eea', '#764ba2']}
            style={styles.quickActionGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
          >
            <Ionicons name="megaphone" size={24} color="#FFFFFF" />
            <Text style={styles.quickActionText}>Envoyer notification globale</Text>
            <Ionicons name="arrow-forward" size={20} color="#FFFFFF" />
          </LinearGradient>
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.quickActionCard}
          onPress={() => navigation.navigate('AdminChallenges')}
        >
          <LinearGradient
            colors={['#43e97b', '#38f9d7']}
            style={styles.quickActionGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
          >
            <Ionicons name="add-circle" size={24} color="#FFFFFF" />
            <Text style={styles.quickActionText}>Créer un défi officiel</Text>
            <Ionicons name="arrow-forward" size={20} color="#FFFFFF" />
          </LinearGradient>
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.quickActionCard}
          onPress={() => navigation.navigate('AdminStats')}
        >
          <LinearGradient
            colors={['#fa709a', '#fee140']}
            style={styles.quickActionGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
          >
            <Ionicons name="download" size={24} color="#FFFFFF" />
            <Text style={styles.quickActionText}>Exporter les statistiques</Text>
            <Ionicons name="arrow-forward" size={20} color="#FFFFFF" />
          </LinearGradient>
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FE',
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#F8F9FE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#8F92A1',
    marginTop: 12,
    fontSize: 15,
    fontWeight: '600',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 24,
  },
  greeting: {
    fontSize: 15,
    color: '#8F92A1',
    fontWeight: '500',
    marginBottom: 4,
  },
  username: {
    fontSize: 28,
    fontWeight: '800',
    color: '#1E1E2D',
  },
  notificationButton: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  scrollView: {
    flex: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1E1E2D',
  },
  seeAll: {
    fontSize: 14,
    color: '#667eea',
    fontWeight: '600',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    marginBottom: 24,
    gap: 12,
  },
  statCard: {
    width: cardWidth,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  statHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  statIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  trendBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    gap: 4,
  },
  trendText: {
    fontSize: 11,
    fontWeight: '700',
  },
  statValue: {
    fontSize: 28,
    fontWeight: '800',
    color: '#1E1E2D',
    marginBottom: 4,
  },
  statTitle: {
    fontSize: 13,
    color: '#8F92A1',
    fontWeight: '600',
  },
  sectionsGrid: {
    paddingHorizontal: 24,
    gap: 12,
    marginBottom: 24,
  },
  sectionCard: {
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
  },
  sectionGradient: {
    padding: 20,
  },
  sectionContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sectionIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  sectionInfo: {
    flex: 1,
  },
  sectionTitle2: {
    fontSize: 17,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  sectionDescription: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.8)',
    fontWeight: '500',
  },
  sectionTrendBadge: {
    backgroundColor: 'rgba(255,255,255,0.25)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    marginRight: 12,
  },
  sectionTrendText: {
    fontSize: 12,
    color: '#FFFFFF',
    fontWeight: '700',
  },
  arrowContainer: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  quickActionCard: {
    marginHorizontal: 24,
    marginBottom: 12,
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
  },
  quickActionGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 18,
    gap: 12,
  },
  quickActionText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});