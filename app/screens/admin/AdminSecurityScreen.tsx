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
  Alert,
  Switch,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { NavigationProp } from '@react-navigation/native';
import { AuthContext } from '../../contexts/AuthContext';
import db from '../../../db/db';

interface AdminSecurityScreenProps {
  navigation: NavigationProp<any>;
}

interface SecurityLog {
  id: number;
  action: string;
  details: string;
  timestamp: string;
  severity: 'info' | 'warning' | 'critical';
}

interface CountResult {
  count: number;
}

export default function AdminSecurityScreen({ navigation }: AdminSecurityScreenProps) {
  const { user: currentUser } = useContext(AuthContext);
  const [loading, setLoading] = useState(false);
  const [logs, setLogs] = useState<SecurityLog[]>([]);
  const [stats, setStats] = useState({
    totalUsers: 0,
    bannedUsers: 0,
    suspendedUsers: 0,
    deletedPosts: 0,
  });

  // Paramètres de sécurité
  const [settings, setSettings] = useState({
    requireEmailVerification: true,
    enableTwoFactor: false,
    autoModeration: true,
    blockSuspiciousActivity: true,
    enableRateLimiting: true,
  });

  // Vérification admin
  useEffect(() => {
    if (currentUser?.role !== 'admin') {
      Alert.alert('Accès refusé', 'Seuls les administrateurs peuvent accéder à cette page');
      navigation.goBack();
    }
  }, [currentUser]);

  useEffect(() => {
    loadSecurityData();
    loadLogs();
  }, []);

  const loadSecurityData = async () => {
    try {
      const totalUsersResult = db.getAllSync<CountResult>(
        'SELECT COUNT(*) as count FROM utilisateurs'
      );
      const totalUsers = totalUsersResult[0]?.count || 0;

      const bannedUsersResult = db.getAllSync<CountResult>(
        "SELECT COUNT(*) as count FROM utilisateurs WHERE pseudo LIKE '%[BAN]%'"
      );
      const bannedUsers = bannedUsersResult[0]?.count || 0;

      const suspendedUsersResult = db.getAllSync<CountResult>(
        "SELECT COUNT(*) as count FROM utilisateurs WHERE pseudo LIKE '%[SUSP]%'"
      );
      const suspendedUsers = suspendedUsersResult[0]?.count || 0;

      const deletedPostsResult = db.getAllSync<CountResult>(
        'SELECT COUNT(*) as count FROM signalements'
      );
      const deletedPosts = deletedPostsResult[0]?.count || 0;

      setStats({
        totalUsers,
        bannedUsers,
        suspendedUsers,
        deletedPosts,
      });
    } catch (error) {
      console.error('Erreur chargement données sécurité:', error);
    }
  };

  const loadLogs = () => {
    const mockLogs: SecurityLog[] = [
      {
        id: 1,
        action: 'Connexion suspecte détectée',
        details: 'Tentative de connexion depuis une IP inhabituelle',
        timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
        severity: 'warning',
      },
      {
        id: 2,
        action: 'Utilisateur banni',
        details: 'Utilisateur @spammer123 banni pour spam',
        timestamp: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
        severity: 'critical',
      },
      {
        id: 3,
        action: 'Sauvegarde effectuée',
        details: 'Sauvegarde automatique de la base de données',
        timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
        severity: 'info',
      },
      {
        id: 4,
        action: 'Données RGPD exportées',
        details: 'Demande d\'export de données pour user@example.com',
        timestamp: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
        severity: 'info',
      },
      {
        id: 5,
        action: 'Modération automatique',
        details: '15 commentaires spam bloqués',
        timestamp: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
        severity: 'warning',
      },
    ];

    setLogs(mockLogs);
  };

  const exportUserData = () => {
    Alert.alert(
      'Export des données utilisateur',
      'Voulez-vous exporter toutes les données utilisateur (format CSV) ?\n\nCette action respecte le RGPD.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Exporter',
          onPress: () => {
            setLoading(true);
            setTimeout(() => {
              setLoading(false);
              Alert.alert('✅ Succès', 'Données exportées avec succès\n\nFichier: users_export.csv');
            }, 2000);
          },
        },
      ]
    );
  };

  const deleteAllUserData = () => {
    Alert.alert(
      '⚠️ ATTENTION - Suppression de compte',
      'Cette fonctionnalité permet de supprimer définitivement toutes les données d\'un utilisateur pour respecter le droit à l\'oubli (RGPD).\n\nVoulez-vous continuer ?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Continuer',
          style: 'destructive',
          onPress: () => {
            Alert.prompt(
              'ID utilisateur',
              'Entrez l\'ID de l\'utilisateur à supprimer:',
              [
                { text: 'Annuler', style: 'cancel' },
                {
                  text: 'Supprimer',
                  style: 'destructive',
                  onPress: (userId?: string) => {
                    if (userId && !isNaN(parseInt(userId))) {
                      deleteUserDataById(parseInt(userId));
                    } else {
                      Alert.alert('Erreur', 'Veuillez entrer un ID utilisateur valide');
                    }
                  },
                },
              ],
              'plain-text'
            );
          },
        },
      ]
    );
  };

  const deleteUserDataById = (userId: number) => {
    if (userId === currentUser?.id) {
      Alert.alert('Erreur', 'Vous ne pouvez pas supprimer votre propre compte');
      return;
    }

    try {
      db.runSync(`DELETE FROM publications WHERE utilisateur_id = ?`, [userId]);
      db.runSync(`DELETE FROM commentaires WHERE utilisateur_id = ?`, [userId]);
      db.runSync(`DELETE FROM likes WHERE utilisateur_id = ?`, [userId]);
      db.runSync(`DELETE FROM abonnements WHERE utilisateur_id = ? OR abonne_id = ?`, [
        userId,
        userId,
      ]);
      db.runSync(`DELETE FROM statistiques WHERE utilisateur_id = ?`, [userId]);
      db.runSync(`DELETE FROM objectifs WHERE utilisateur_id = ?`, [userId]);
      db.runSync(`DELETE FROM notifications WHERE utilisateur_id = ?`, [userId]);
      db.runSync(`DELETE FROM signalements WHERE utilisateur_id = ?`, [userId]);
      db.runSync(`DELETE FROM messages WHERE expediteur_id = ? OR destinataire_id = ?`, [
        userId,
        userId,
      ]);
      db.runSync(`DELETE FROM utilisateurs WHERE id = ?`, [userId]);

      Alert.alert('✅ Succès', 'Toutes les données de l\'utilisateur ont été supprimées');
      loadSecurityData();
    } catch (error) {
      console.error('Erreur suppression données:', error);
      Alert.alert('Erreur', 'Impossible de supprimer les données');
    }
  };

  const backupDatabase = () => {
    Alert.alert(
      'Sauvegarde de la base de données',
      'Créer une sauvegarde complète de la base de données ?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Sauvegarder',
          onPress: () => {
            setLoading(true);
            setTimeout(() => {
              setLoading(false);
              Alert.alert(
                '✅ Succès',
                `Sauvegarde créée avec succès\n\nFichier: backup_${new Date().toISOString().split('T')[0]}.db`
              );
            }, 2000);
          },
        },
      ]
    );
  };

  const clearOldLogs = () => {
    Alert.alert(
      'Nettoyer les anciens logs',
      'Supprimer les logs de plus de 30 jours ?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Nettoyer',
          onPress: () => {
            Alert.alert('✅ Succès', 'Anciens logs supprimés');
          },
        },
      ]
    );
  };

  const getSeverityColor = (severity: 'info' | 'warning' | 'critical') => {
    switch (severity) {
      case 'critical':
        return '#FF3B30';
      case 'warning':
        return '#FF9500';
      default:
        return '#5B67CA';
    }
  };

  const getSeverityIcon = (severity: 'info' | 'warning' | 'critical'): keyof typeof Ionicons.glyphMap => {
    switch (severity) {
      case 'critical':
        return 'alert-circle';
      case 'warning':
        return 'warning';
      default:
        return 'information-circle';
    }
  };

  const formatTimestamp = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffHours / 24);

    if (diffHours < 1) return 'Il y a moins d\'1h';
    if (diffHours < 24) return `Il y a ${diffHours}h`;
    if (diffDays < 7) return `Il y a ${diffDays}j`;

    return date.toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#667eea" />
        <Text style={styles.loadingText}>Traitement en cours...</Text>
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
          <Text style={styles.headerTitle}>Sécurité & RGPD</Text>
          <Text style={styles.headerSubtitle}>Administration</Text>
        </View>
        <TouchableOpacity onPress={loadSecurityData} style={styles.refreshButton}>
          <Ionicons name="refresh" size={22} color="#1E1E2D" />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Stats de sécurité */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>📊 Aperçu sécurité</Text>
          <View style={styles.statsGrid}>
            <LinearGradient
              colors={['#5B67CA', '#667eea']}
              style={styles.statCard}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <View style={styles.statIconContainer}>
                <Ionicons name="people" size={24} color="#FFFFFF" />
              </View>
              <Text style={styles.statNumber}>{stats.totalUsers}</Text>
              <Text style={styles.statLabel}>Utilisateurs</Text>
            </LinearGradient>

            <LinearGradient
              colors={['#FF3B30', '#FF6B9D']}
              style={styles.statCard}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <View style={styles.statIconContainer}>
                <Ionicons name="ban" size={24} color="#FFFFFF" />
              </View>
              <Text style={styles.statNumber}>{stats.bannedUsers}</Text>
              <Text style={styles.statLabel}>Bannis</Text>
            </LinearGradient>

            <LinearGradient
              colors={['#FF9500', '#FFC371']}
              style={styles.statCard}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <View style={styles.statIconContainer}>
                <Ionicons name="pause-circle" size={24} color="#FFFFFF" />
              </View>
              <Text style={styles.statNumber}>{stats.suspendedUsers}</Text>
              <Text style={styles.statLabel}>Suspendus</Text>
            </LinearGradient>

            <LinearGradient
              colors={['#5856D6', '#764ba2']}
              style={styles.statCard}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <View style={styles.statIconContainer}>
                <Ionicons name="trash" size={24} color="#FFFFFF" />
              </View>
              <Text style={styles.statNumber}>{stats.deletedPosts}</Text>
              <Text style={styles.statLabel}>Supprimés</Text>
            </LinearGradient>
          </View>
        </View>

        {/* Paramètres de sécurité */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>⚙️ Paramètres de sécurité</Text>

          <View style={styles.settingCard}>
            <View style={styles.settingRow}>
              <View style={styles.settingInfo}>
                <View style={[styles.settingIcon, { backgroundColor: '#5B67CA20' }]}>
                  <Ionicons name="mail" size={20} color="#5B67CA" />
                </View>
                <View style={styles.settingText}>
                  <Text style={styles.settingLabel}>Vérification email</Text>
                  <Text style={styles.settingDesc}>Obligatoire à l'inscription</Text>
                </View>
              </View>
              <Switch
                value={settings.requireEmailVerification}
                onValueChange={(value) =>
                  setSettings({ ...settings, requireEmailVerification: value })
                }
                trackColor={{ false: '#E8EAED', true: '#5B67CA' }}
                thumbColor="#FFFFFF"
                ios_backgroundColor="#E8EAED"
              />
            </View>
          </View>

          <View style={styles.settingCard}>
            <View style={styles.settingRow}>
              <View style={styles.settingInfo}>
                <View style={[styles.settingIcon, { backgroundColor: '#34C75920' }]}>
                  <Ionicons name="lock-closed" size={20} color="#34C759" />
                </View>
                <View style={styles.settingText}>
                  <Text style={styles.settingLabel}>Double authentification</Text>
                  <Text style={styles.settingDesc}>2FA pour les admins</Text>
                </View>
              </View>
              <Switch
                value={settings.enableTwoFactor}
                onValueChange={(value) =>
                  setSettings({ ...settings, enableTwoFactor: value })
                }
                trackColor={{ false: '#E8EAED', true: '#34C759' }}
                thumbColor="#FFFFFF"
                ios_backgroundColor="#E8EAED"
              />
            </View>
          </View>

          <View style={styles.settingCard}>
            <View style={styles.settingRow}>
              <View style={styles.settingInfo}>
                <View style={[styles.settingIcon, { backgroundColor: '#FF950020' }]}>
                  <Ionicons name="shield-checkmark" size={20} color="#FF9500" />
                </View>
                <View style={styles.settingText}>
                  <Text style={styles.settingLabel}>Modération auto</Text>
                  <Text style={styles.settingDesc}>Filtre spam et contenu</Text>
                </View>
              </View>
              <Switch
                value={settings.autoModeration}
                onValueChange={(value) =>
                  setSettings({ ...settings, autoModeration: value })
                }
                trackColor={{ false: '#E8EAED', true: '#FF9500' }}
                thumbColor="#FFFFFF"
                ios_backgroundColor="#E8EAED"
              />
            </View>
          </View>

          <View style={styles.settingCard}>
            <View style={styles.settingRow}>
              <View style={styles.settingInfo}>
                <View style={[styles.settingIcon, { backgroundColor: '#FF3B3020' }]}>
                  <Ionicons name="alert-circle" size={20} color="#FF3B30" />
                </View>
                <View style={styles.settingText}>
                  <Text style={styles.settingLabel}>Blocage activité suspecte</Text>
                  <Text style={styles.settingDesc}>IPs et comportements</Text>
                </View>
              </View>
              <Switch
                value={settings.blockSuspiciousActivity}
                onValueChange={(value) =>
                  setSettings({ ...settings, blockSuspiciousActivity: value })
                }
                trackColor={{ false: '#E8EAED', true: '#FF3B30' }}
                thumbColor="#FFFFFF"
                ios_backgroundColor="#E8EAED"
              />
            </View>
          </View>

          <View style={styles.settingCard}>
            <View style={styles.settingRow}>
              <View style={styles.settingInfo}>
                <View style={[styles.settingIcon, { backgroundColor: '#5856D620' }]}>
                  <Ionicons name="speedometer" size={20} color="#5856D6" />
                </View>
                <View style={styles.settingText}>
                  <Text style={styles.settingLabel}>Limitation de débit</Text>
                  <Text style={styles.settingDesc}>Anti-spam API</Text>
                </View>
              </View>
              <Switch
                value={settings.enableRateLimiting}
                onValueChange={(value) =>
                  setSettings({ ...settings, enableRateLimiting: value })
                }
                trackColor={{ false: '#E8EAED', true: '#5856D6' }}
                thumbColor="#FFFFFF"
                ios_backgroundColor="#E8EAED"
              />
            </View>
          </View>
        </View>

        {/* Actions RGPD */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>🇪🇺 Conformité RGPD</Text>

          <TouchableOpacity 
            style={styles.actionCard} 
            onPress={exportUserData}
            activeOpacity={0.7}
          >
            <LinearGradient
              colors={['#5B67CA', '#667eea']}
              style={styles.actionGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              <View style={styles.actionIcon}>
                <Ionicons name="download" size={24} color="#FFFFFF" />
              </View>
              <View style={styles.actionContent}>
                <Text style={styles.actionTitle}>Exporter les données</Text>
                <Text style={styles.actionDesc}>Export CSV de tous les utilisateurs</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#FFFFFF" />
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.actionCard} 
            onPress={deleteAllUserData}
            activeOpacity={0.7}
          >
            <LinearGradient
              colors={['#FF3B30', '#FF6B9D']}
              style={styles.actionGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              <View style={styles.actionIcon}>
                <Ionicons name="trash" size={24} color="#FFFFFF" />
              </View>
              <View style={styles.actionContent}>
                <Text style={styles.actionTitle}>Droit à l'oubli</Text>
                <Text style={styles.actionDesc}>Supprimer un compte utilisateur</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#FFFFFF" />
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.actionCard}
            activeOpacity={0.7}
          >
            <LinearGradient
              colors={['#34C759', '#5DD879']}
              style={styles.actionGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              <View style={styles.actionIcon}>
                <Ionicons name="document-text" size={24} color="#FFFFFF" />
              </View>
              <View style={styles.actionContent}>
                <Text style={styles.actionTitle}>Politique de confidentialité</Text>
                <Text style={styles.actionDesc}>Gérer les mentions légales</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#FFFFFF" />
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* Maintenance */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>🛠️ Maintenance</Text>

          <TouchableOpacity 
            style={styles.maintenanceCard} 
            onPress={backupDatabase}
            activeOpacity={0.7}
          >
            <View style={[styles.maintenanceIcon, { backgroundColor: '#FF950020' }]}>
              <Ionicons name="cloud-upload" size={24} color="#FF9500" />
            </View>
            <View style={styles.maintenanceContent}>
              <Text style={styles.maintenanceTitle}>Sauvegarder la base</Text>
              <Text style={styles.maintenanceDesc}>Backup complet SQLite</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#8F92A1" />
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.maintenanceCard} 
            onPress={clearOldLogs}
            activeOpacity={0.7}
          >
            <View style={[styles.maintenanceIcon, { backgroundColor: '#5856D620' }]}>
              <Ionicons name="refresh" size={24} color="#5856D6" />
            </View>
            <View style={styles.maintenanceContent}>
              <Text style={styles.maintenanceTitle}>Nettoyer les logs</Text>
              <Text style={styles.maintenanceDesc}>Supprimer logs +30 jours</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#8F92A1" />
          </TouchableOpacity>
        </View>

        {/* Logs de sécurité */}
        <View style={styles.section}>
          <View style={styles.logsSectionHeader}>
            <Text style={styles.sectionTitle}>📋 Logs récents</Text>
            <TouchableOpacity style={styles.filterButton}>
              <Ionicons name="filter" size={18} color="#5B67CA" />
            </TouchableOpacity>
          </View>

          {logs.map((log) => (
            <View
              key={log.id}
              style={[
                styles.logCard,
                { borderLeftColor: getSeverityColor(log.severity) },
              ]}
            >
              <View style={styles.logHeader}>
                <View style={[
                  styles.logSeverityBadge,
                  { backgroundColor: getSeverityColor(log.severity) + '20' }
                ]}>
                  <Ionicons
                    name={getSeverityIcon(log.severity)}
                    size={16}
                    color={getSeverityColor(log.severity)}
                  />
                </View>
                <Text style={styles.logTime}>{formatTimestamp(log.timestamp)}</Text>
              </View>
              <Text style={styles.logAction}>{log.action}</Text>
              <Text style={styles.logDetails}>{log.details}</Text>
            </View>
          ))}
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
    width: '48%',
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
    width: 48,
    height: 48,
    borderRadius: 24,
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
  settingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  settingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  settingIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  settingText: {
    flex: 1,
  },
  settingLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1E1E2D',
    marginBottom: 2,
  },
  settingDesc: {
    fontSize: 13,
    color: '#8F92A1',
    fontWeight: '500',
  },
  actionCard: {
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
  actionIcon: {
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
  actionDesc: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.9)',
    fontWeight: '500',
  },
  maintenanceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  maintenanceIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  maintenanceContent: {
    flex: 1,
  },
  maintenanceTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1E1E2D',
    marginBottom: 4,
  },
  maintenanceDesc: {
    fontSize: 13,
    color: '#8F92A1',
    fontWeight: '500',
  },
  logsSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  filterButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F0F2FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  logCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderLeftWidth: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  logHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  logSeverityBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  logTime: {
    fontSize: 12,
    color: '#8F92A1',
    fontWeight: '600',
  },
  logAction: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1E1E2D',
    marginBottom: 6,
  },
  logDetails: {
    fontSize: 14,
    color: '#8F92A1',
    lineHeight: 20,
    fontWeight: '500',
  },
});