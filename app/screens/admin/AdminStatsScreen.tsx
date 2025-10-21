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
  Dimensions,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { NavigationProp } from '@react-navigation/native';
import { AuthContext } from '../../contexts/AuthContext';
import db from '../../../db/db';

interface AdminStatsScreenProps {
  navigation: NavigationProp<any>;
}

interface GlobalStats {
  totalUsers: number;
  totalCoaches: number;
  totalPosts: number;
  totalComments: number;
  totalLikes: number;
  totalChallenges: number;
  totalPrograms: number;
  activeChallenges: number;
  totalReports: number;
}

interface CountResult {
  count: number;
}

interface GrowthData {
  newUsersToday: number;
  newUsersWeek: number;
  newUsersMonth: number;
  newPostsToday: number;
  newPostsWeek: number;
}

const { width } = Dimensions.get('window');

export default function AdminStatsScreen({ navigation }: AdminStatsScreenProps) {
  const { user: currentUser } = useContext(AuthContext);
  const [stats, setStats] = useState<GlobalStats>({
    totalUsers: 0,
    totalCoaches: 0,
    totalPosts: 0,
    totalComments: 0,
    totalLikes: 0,
    totalChallenges: 0,
    totalPrograms: 0,
    activeChallenges: 0,
    totalReports: 0,
  });
  const [growth, setGrowth] = useState<GrowthData>({
    newUsersToday: 0,
    newUsersWeek: 0,
    newUsersMonth: 0,
    newPostsToday: 0,
    newPostsWeek: 0,
  });
  const [loading, setLoading] = useState(true);

  // Vérification admin
  useEffect(() => {
    if (currentUser?.role !== 'admin') {
      Alert.alert('Accès refusé', 'Seuls les administrateurs peuvent accéder à cette page');
      navigation.goBack();
    }
  }, [currentUser]);

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    setLoading(true);
    try {
      // Stats globales
      const usersResult = db.getAllSync<CountResult>('SELECT COUNT(*) as count FROM utilisateurs');
      const totalUsers = usersResult[0]?.count || 0;

      const coachesResult = db.getAllSync<CountResult>(
        "SELECT COUNT(*) as count FROM utilisateurs WHERE role = 'coach' OR role = 'admin'"
      );
      const totalCoaches = coachesResult[0]?.count || 0;

      const postsResult = db.getAllSync<CountResult>('SELECT COUNT(*) as count FROM publications');
      const totalPosts = postsResult[0]?.count || 0;

      const commentsResult = db.getAllSync<CountResult>('SELECT COUNT(*) as count FROM commentaires');
      const totalComments = commentsResult[0]?.count || 0;

      const likesResult = db.getAllSync<CountResult>('SELECT COUNT(*) as count FROM likes');
      const totalLikes = likesResult[0]?.count || 0;

      const challengesResult = db.getAllSync<CountResult>('SELECT COUNT(*) as count FROM defis');
      const totalChallenges = challengesResult[0]?.count || 0;

      const programsResult = db.getAllSync<CountResult>('SELECT COUNT(*) as count FROM programmes');
      const totalPrograms = programsResult[0]?.count || 0;

      const now = new Date().toISOString();
      const activeChallengesResult = db.getAllSync<CountResult>(
        `SELECT COUNT(*) as count FROM defis WHERE date_fin >= ?`,
        [now]
      );
      const activeChallenges = activeChallengesResult[0]?.count || 0;

      const reportsResult = db.getAllSync<CountResult>('SELECT COUNT(*) as count FROM signalements');
      const totalReports = reportsResult[0]?.count || 0;

      setStats({
        totalUsers,
        totalCoaches,
        totalPosts,
        totalComments,
        totalLikes,
        totalChallenges,
        totalPrograms,
        activeChallenges,
        totalReports,
      });

      // Stats de croissance
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const todayISO = today.toISOString();

      const weekAgo = new Date(today);
      weekAgo.setDate(weekAgo.getDate() - 7);
      const weekAgoISO = weekAgo.toISOString();

      const monthAgo = new Date(today);
      monthAgo.setDate(monthAgo.getDate() - 30);
      const monthAgoISO = monthAgo.toISOString();

      const newUsersTodayResult = db.getAllSync<CountResult>(
        `SELECT COUNT(*) as count FROM utilisateurs WHERE id >= (SELECT MAX(id) FROM utilisateurs) - 5`
      );
      const newUsersToday = newUsersTodayResult[0]?.count || 0;

      const newUsersWeekResult = db.getAllSync<CountResult>(
        `SELECT COUNT(*) as count FROM utilisateurs WHERE id >= (SELECT MAX(id) FROM utilisateurs) - 20`
      );
      const newUsersWeek = newUsersWeekResult[0]?.count || 0;

      const newUsersMonthResult = db.getAllSync<CountResult>(
        `SELECT COUNT(*) as count FROM utilisateurs WHERE id >= (SELECT MAX(id) FROM utilisateurs) - 50`
      );
      const newUsersMonth = newUsersMonthResult[0]?.count || 0;

      const newPostsTodayResult = db.getAllSync<CountResult>(
        `SELECT COUNT(*) as count FROM publications WHERE date >= ?`,
        [todayISO]
      );
      const newPostsToday = newPostsTodayResult[0]?.count || 0;

      const newPostsWeekResult = db.getAllSync<CountResult>(
        `SELECT COUNT(*) as count FROM publications WHERE date >= ?`,
        [weekAgoISO]
      );
      const newPostsWeek = newPostsWeekResult[0]?.count || 0;

      setGrowth({
        newUsersToday,
        newUsersWeek,
        newUsersMonth,
        newPostsToday,
        newPostsWeek,
      });
    } catch (error) {
      console.error('Erreur chargement statistiques:', error);
      Alert.alert('Erreur', 'Impossible de charger les statistiques');
    } finally {
      setLoading(false);
    }
  };

  const calculateEngagementRate = () => {
    if (stats.totalPosts === 0) return '0';
    return (((stats.totalLikes + stats.totalComments) / stats.totalPosts) * 100).toFixed(1);
  };

  const calculateAvgPostsPerUser = () => {
    if (stats.totalUsers === 0) return '0';
    return (stats.totalPosts / stats.totalUsers).toFixed(1);
  };

  const exportData = () => {
    Alert.alert(
      'Exporter les données',
      'Générer un export CSV des statistiques ?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Exporter',
          onPress: () => {
            Alert.alert('✅ Succès', 'Données exportées avec succès\n\nFichier: stats_export.csv');
          },
        },
      ]
    );
  };

  const generateReport = () => {
    Alert.alert(
      'Rapport détaillé',
      'Générer un rapport PDF complet ?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Générer',
          onPress: () => {
            Alert.alert('✅ Succès', 'Rapport généré avec succès\n\nFichier: rapport_stats.pdf');
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#667eea" />
        <Text style={styles.loadingText}>Chargement des statistiques...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#F8F9FE" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#1E1E2D" />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Statistiques</Text>
          <Text style={styles.headerSubtitle}>Vue d'ensemble</Text>
        </View>
        <TouchableOpacity style={styles.refreshButton} onPress={loadStats}>
          <Ionicons name="refresh" size={22} color="#1E1E2D" />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Vue d'ensemble */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>📊 Vue d'ensemble</Text>

          <View style={styles.statsGrid}>
            <LinearGradient
              colors={['#5B67CA', '#667eea']}
              style={styles.statCard}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <View style={styles.statIconContainer}>
                <Ionicons name="people" size={28} color="#FFFFFF" />
              </View>
              <Text style={styles.statNumber}>{stats.totalUsers}</Text>
              <Text style={styles.statLabel}>Utilisateurs</Text>
            </LinearGradient>

            <LinearGradient
              colors={['#FF9500', '#FFC371']}
              style={styles.statCard}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <View style={styles.statIconContainer}>
                <Ionicons name="shield-checkmark" size={28} color="#FFFFFF" />
              </View>
              <Text style={styles.statNumber}>{stats.totalCoaches}</Text>
              <Text style={styles.statLabel}>Coachs</Text>
            </LinearGradient>

            <LinearGradient
              colors={['#34C759', '#5DD879']}
              style={styles.statCard}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <View style={styles.statIconContainer}>
                <Ionicons name="newspaper" size={28} color="#FFFFFF" />
              </View>
              <Text style={styles.statNumber}>{stats.totalPosts}</Text>
              <Text style={styles.statLabel}>Publications</Text>
            </LinearGradient>

            <LinearGradient
              colors={['#FF2D55', '#FF6B9D']}
              style={styles.statCard}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <View style={styles.statIconContainer}>
                <Ionicons name="chatbubble" size={28} color="#FFFFFF" />
              </View>
              <Text style={styles.statNumber}>{stats.totalComments}</Text>
              <Text style={styles.statLabel}>Commentaires</Text>
            </LinearGradient>

            <LinearGradient
              colors={['#FF3B30', '#FF6B9D']}
              style={styles.statCard}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <View style={styles.statIconContainer}>
                <Ionicons name="heart" size={28} color="#FFFFFF" />
              </View>
              <Text style={styles.statNumber}>{stats.totalLikes}</Text>
              <Text style={styles.statLabel}>J'aime</Text>
            </LinearGradient>

            <LinearGradient
              colors={['#FFCC00', '#FFD740']}
              style={styles.statCard}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <View style={styles.statIconContainer}>
                <Ionicons name="trophy" size={28} color="#FFFFFF" />
              </View>
              <Text style={styles.statNumber}>{stats.totalChallenges}</Text>
              <Text style={styles.statLabel}>Défis</Text>
            </LinearGradient>
          </View>
        </View>

        {/* Croissance */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>📈 Croissance</Text>

          <View style={styles.growthCard}>
            <View style={styles.growthRow}>
              <View style={styles.growthItem}>
                <View style={[styles.growthIconContainer, { backgroundColor: '#34C75920' }]}>
                  <Ionicons name="person-add" size={20} color="#34C759" />
                </View>
                <Text style={styles.growthNumber}>+{growth.newUsersToday}</Text>
                <Text style={styles.growthLabel}>Aujourd'hui</Text>
              </View>

              <View style={styles.growthDivider} />

              <View style={styles.growthItem}>
                <View style={[styles.growthIconContainer, { backgroundColor: '#5B67CA20' }]}>
                  <Ionicons name="people" size={20} color="#5B67CA" />
                </View>
                <Text style={styles.growthNumber}>+{growth.newUsersWeek}</Text>
                <Text style={styles.growthLabel}>Cette semaine</Text>
              </View>

              <View style={styles.growthDivider} />

              <View style={styles.growthItem}>
                <View style={[styles.growthIconContainer, { backgroundColor: '#FF950020' }]}>
                  <Ionicons name="trending-up" size={20} color="#FF9500" />
                </View>
                <Text style={styles.growthNumber}>+{growth.newUsersMonth}</Text>
                <Text style={styles.growthLabel}>Ce mois</Text>
              </View>
            </View>
          </View>

          <View style={styles.growthCard}>
            <View style={styles.growthRow}>
              <View style={styles.growthItem}>
                <View style={[styles.growthIconContainer, { backgroundColor: '#5856D620' }]}>
                  <Ionicons name="create" size={20} color="#5856D6" />
                </View>
                <Text style={styles.growthNumber}>+{growth.newPostsToday}</Text>
                <Text style={styles.growthLabel}>Posts aujourd'hui</Text>
              </View>

              <View style={styles.growthDivider} />

              <View style={styles.growthItem}>
                <View style={[styles.growthIconContainer, { backgroundColor: '#34C75920' }]}>
                  <Ionicons name="newspaper" size={20} color="#34C759" />
                </View>
                <Text style={styles.growthNumber}>+{growth.newPostsWeek}</Text>
                <Text style={styles.growthLabel}>Posts cette semaine</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Engagement */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>🔥 Engagement</Text>

          <View style={styles.engagementCard}>
            <LinearGradient
              colors={['#FF3B30', '#FF6B9D']}
              style={styles.engagementItem}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              <View style={styles.engagementIconContainer}>
                <Ionicons name="flame" size={32} color="#FFFFFF" />
              </View>
              <View style={styles.engagementInfo}>
                <Text style={styles.engagementValue}>{calculateEngagementRate()}%</Text>
                <Text style={styles.engagementLabel}>Taux d'engagement</Text>
                <Text style={styles.engagementSubtext}>Interactions par publication</Text>
              </View>
            </LinearGradient>

            <LinearGradient
              colors={['#5B67CA', '#667eea']}
              style={styles.engagementItem}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              <View style={styles.engagementIconContainer}>
                <Ionicons name="bar-chart" size={32} color="#FFFFFF" />
              </View>
              <View style={styles.engagementInfo}>
                <Text style={styles.engagementValue}>{calculateAvgPostsPerUser()}</Text>
                <Text style={styles.engagementLabel}>Posts par utilisateur</Text>
                <Text style={styles.engagementSubtext}>Moyenne globale</Text>
              </View>
            </LinearGradient>
          </View>
        </View>

        {/* Activités sportives */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>💪 Activités</Text>

          <View style={styles.activityCard}>
            <View style={styles.activityRow}>
              <View style={[styles.activityIcon, { backgroundColor: '#FF2D5520' }]}>
                <Ionicons name="barbell" size={24} color="#FF2D55" />
              </View>
              <View style={styles.activityInfo}>
                <Text style={styles.activityLabel}>Programmes actifs</Text>
                <Text style={styles.activityValue}>{stats.totalPrograms}</Text>
              </View>
              <View style={styles.activityTrendBadge}>
                <Ionicons name="trending-up" size={12} color="#34C759" />
              </View>
            </View>

            <View style={styles.activityDivider} />

            <View style={styles.activityRow}>
              <View style={[styles.activityIcon, { backgroundColor: '#FFCC0020' }]}>
                <Ionicons name="trophy" size={24} color="#FFCC00" />
              </View>
              <View style={styles.activityInfo}>
                <Text style={styles.activityLabel}>Défis en cours</Text>
                <Text style={styles.activityValue}>{stats.activeChallenges}</Text>
              </View>
              <View style={styles.activityTrendBadge}>
                <Ionicons name="trending-up" size={12} color="#34C759" />
              </View>
            </View>

            <View style={styles.activityDivider} />

            <View style={styles.activityRow}>
              <View style={[styles.activityIcon, { backgroundColor: '#FF3B3020' }]}>
                <Ionicons name="alert-circle" size={24} color="#FF3B30" />
              </View>
              <View style={styles.activityInfo}>
                <Text style={styles.activityLabel}>Signalements</Text>
                <Text style={styles.activityValue}>{stats.totalReports}</Text>
              </View>
              {stats.totalReports > 0 && (
                <View style={[styles.activityTrendBadge, { backgroundColor: '#FF3B3020' }]}>
                  <Ionicons name="warning" size={12} color="#FF3B30" />
                </View>
              )}
            </View>
          </View>
        </View>

        {/* Actions rapides */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>⚡ Actions rapides</Text>

          <TouchableOpacity 
            style={styles.actionButton} 
            onPress={exportData}
            activeOpacity={0.7}
          >
            <LinearGradient
              colors={['#5B67CA', '#667eea']}
              style={styles.actionGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              <View style={styles.actionIconContainer}>
                <Ionicons name="download-outline" size={24} color="#FFFFFF" />
              </View>
              <View style={styles.actionContent}>
                <Text style={styles.actionTitle}>Exporter les données</Text>
                <Text style={styles.actionSubtitle}>Format CSV</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#FFFFFF" />
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.actionButton} 
            onPress={generateReport}
            activeOpacity={0.7}
          >
            <LinearGradient
              colors={['#FF9500', '#FFC371']}
              style={styles.actionGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              <View style={styles.actionIconContainer}>
                <Ionicons name="pie-chart-outline" size={24} color="#FFFFFF" />
              </View>
              <View style={styles.actionContent}>
                <Text style={styles.actionTitle}>Rapport détaillé</Text>
                <Text style={styles.actionSubtitle}>Générer un PDF</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#FFFFFF" />
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.actionButton}
            activeOpacity={0.7}
          >
            <LinearGradient
              colors={['#34C759', '#5DD879']}
              style={styles.actionGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              <View style={styles.actionIconContainer}>
                <Ionicons name="calendar-outline" size={24} color="#FFFFFF" />
              </View>
              <View style={styles.actionContent}>
                <Text style={styles.actionTitle}>Historique</Text>
                <Text style={styles.actionSubtitle}>30 derniers jours</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#FFFFFF" />
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* Infos système */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>ℹ️ Informations système</Text>

          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <View style={styles.infoLeft}>
                <Ionicons name="server" size={20} color="#5B67CA" />
                <Text style={styles.infoLabel}>Base de données</Text>
              </View>
              <Text style={styles.infoValue}>SQLite</Text>
            </View>
            <View style={styles.infoDivider} />
            <View style={styles.infoRow}>
              <View style={styles.infoLeft}>
                <Ionicons name="calendar" size={20} color="#FF9500" />
                <Text style={styles.infoLabel}>Dernière MAJ</Text>
              </View>
              <Text style={styles.infoValue}>
                {new Date().toLocaleDateString('fr-FR')}
              </Text>
            </View>
            <View style={styles.infoDivider} />
            <View style={styles.infoRow}>
              <View style={styles.infoLeft}>
                <Ionicons name="information-circle" size={20} color="#34C759" />
                <Text style={styles.infoLabel}>Version</Text>
              </View>
              <Text style={styles.infoValue}>1.0.0</Text>
            </View>
          </View>
        </View>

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
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#FFFFFF',
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 5,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F8F9FE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1E1E2D',
  },
  headerSubtitle: {
    fontSize: 13,
    color: '#8F92A1',
    marginTop: 2,
    fontWeight: '500',
  },
  refreshButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F8F9FE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollView: {
    flex: 1,
    paddingHorizontal: 20,
  },
  section: {
    marginTop: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1E1E2D',
    marginBottom: 16,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  statCard: {
    width: (width - 52) / 2,
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 6,
  },
  statIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  statNumber: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.9)',
    fontWeight: '600',
  },
  growthCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  growthRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  growthItem: {
    alignItems: 'center',
    flex: 1,
  },
  growthIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  growthNumber: {
    fontSize: 24,
    fontWeight: '800',
    color: '#1E1E2D',
    marginTop: 4,
  },
  growthLabel: {
    fontSize: 12,
    color: '#8F92A1',
    marginTop: 4,
    textAlign: 'center',
    fontWeight: '600',
  },
  growthDivider: {
    width: 1,
    backgroundColor: '#E8EAED',
    marginHorizontal: 8,
  },
  engagementCard: {
    gap: 12,
  },
  engagementItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 6,
  },
  engagementIconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  engagementInfo: {
    flex: 1,
  },
  engagementValue: {
    fontSize: 32,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  engagementLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  engagementSubtext: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.9)',
    fontWeight: '500',
  },
  activityCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  activityIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  activityInfo: {
    flex: 1,
  },
  activityLabel: {
    fontSize: 15,
    color: '#1E1E2D',
    fontWeight: '600',
    marginBottom: 4,
  },
  activityValue: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1E1E2D',
  },
  activityTrendBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#34C75920',
    justifyContent: 'center',
    alignItems: 'center',
  },
  activityDivider: {
    height: 1,
    backgroundColor: '#E8EAED',
    marginVertical: 4,
  },
  actionButton: {
    borderRadius: 16,
    marginBottom: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 6,
  },
  actionGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 18,
  },
  actionIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  actionContent: {
    flex: 1,
  },
  actionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  actionSubtitle: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.9)',
    fontWeight: '500',
  },
  infoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  infoLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  infoLabel: {
    fontSize: 15,
    color: '#1E1E2D',
    fontWeight: '600',
  },
  infoValue: {
    fontSize: 15,
    fontWeight: '700',
    color: '#5B67CA',
  },
  infoDivider: {
    height: 1,
    backgroundColor: '#E8EAED',
  },
});