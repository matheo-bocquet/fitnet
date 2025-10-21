import React, { useState, useEffect, useContext } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  ActivityIndicator,
  Alert,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { NavigationProp } from '@react-navigation/native';
import { AuthContext } from '../../contexts/AuthContext';
import db from '../../../db/db';

interface AdminRolesScreenProps {
  navigation: NavigationProp<any>;
}

interface User {
  id: number;
  pseudo: string;
  email: string;
  role: string;
  verifie: number;
  bio?: string;
}

interface RoleStats {
  utilisateurs: number;
  coachs: number;
  admins: number;
  moderators: number;
}

interface CountResult {
  count: number;
}

type RoleFilter = 'all' | 'pending' | 'coach' | 'admin';

export default function AdminRolesScreen({ navigation }: AdminRolesScreenProps) {
  const { user: currentUser } = useContext(AuthContext);
  const [users, setUsers] = useState<User[]>([]);
  const [filteredUsers, setFilteredUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [showRoleModal, setShowRoleModal] = useState(false);
  const [processingRole, setProcessingRole] = useState(false);
  const [roleStats, setRoleStats] = useState<RoleStats>({
    utilisateurs: 0,
    coachs: 0,
    admins: 0,
    moderators: 0,
  });

  // Vérification admin
  useEffect(() => {
    if (currentUser?.role !== 'admin') {
      Alert.alert('Accès refusé', 'Seuls les administrateurs peuvent accéder à cette page');
      navigation.goBack();
    }
  }, [currentUser]);

  useEffect(() => {
    loadUsers();
    loadRoleStats();
  }, []);

  useEffect(() => {
    filterUsers();
  }, [users, searchQuery, roleFilter]);

  const loadUsers = async () => {
    try {
      const result = db.getAllSync<User>(
        `SELECT id, pseudo, email, role, verifie, bio 
         FROM utilisateurs 
         ORDER BY 
           CASE role 
             WHEN 'admin' THEN 1 
             WHEN 'coach' THEN 2 
             WHEN 'moderator' THEN 3 
             ELSE 4 
           END,
           pseudo ASC`
      );
      setUsers(result);
    } catch (error) {
      console.error('Erreur chargement utilisateurs:', error);
      Alert.alert('Erreur', 'Impossible de charger les utilisateurs');
    } finally {
      setLoading(false);
    }
  };

  const loadRoleStats = async () => {
    try {
      const utilisateursResult = db.getAllSync<CountResult>(
        `SELECT COUNT(*) as count FROM utilisateurs WHERE role = 'utilisateur'`
      );
      const utilisateurs = utilisateursResult[0]?.count || 0;

      const coachsResult = db.getAllSync<CountResult>(
        `SELECT COUNT(*) as count FROM utilisateurs WHERE role = 'coach'`
      );
      const coachs = coachsResult[0]?.count || 0;

      const adminsResult = db.getAllSync<CountResult>(
        `SELECT COUNT(*) as count FROM utilisateurs WHERE role = 'admin'`
      );
      const admins = adminsResult[0]?.count || 0;

      const moderatorsResult = db.getAllSync<CountResult>(
        `SELECT COUNT(*) as count FROM utilisateurs WHERE role = 'moderator'`
      );
      const moderators = moderatorsResult[0]?.count || 0;

      setRoleStats({
        utilisateurs,
        coachs,
        admins,
        moderators,
      });
    } catch (error) {
      console.error('Erreur chargement stats rôles:', error);
    }
  };

  const filterUsers = () => {
    let filtered = [...users];

    // Filtrer par recherche
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (user) =>
          user.pseudo.toLowerCase().includes(query) ||
          user.email.toLowerCase().includes(query)
      );
    }

    // Filtrer par rôle
    switch (roleFilter) {
      case 'pending':
        filtered = filtered.filter((user) => user.role === 'utilisateur' && user.verifie === 0);
        break;
      case 'coach':
        filtered = filtered.filter((user) => user.role === 'coach');
        break;
      case 'admin':
        filtered = filtered.filter((user) => user.role === 'admin' || user.role === 'moderator');
        break;
      default:
        break;
    }

    setFilteredUsers(filtered);
  };

  const openRoleModal = (user: User) => {
    if (user.id === currentUser?.id) {
      Alert.alert('Attention', 'Vous ne pouvez pas modifier votre propre rôle');
      return;
    }
    setSelectedUser(user);
    setShowRoleModal(true);
  };

  const changeRole = async (newRole: string) => {
    if (!selectedUser || processingRole) return;

    const roleLabels: { [key: string]: string } = {
      utilisateur: 'Utilisateur',
      coach: 'Coach',
      admin: 'Administrateur',
      moderator: 'Modérateur',
    };

    Alert.alert(
      'Confirmer le changement',
      `Voulez-vous vraiment changer le rôle de ${selectedUser.pseudo} en "${roleLabels[newRole]}" ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Confirmer',
          style: 'default',
          onPress: async () => {
            setProcessingRole(true);
            try {
              // Mettre à jour le rôle
              db.runSync(`UPDATE utilisateurs SET role = ? WHERE id = ?`, [
                newRole,
                selectedUser.id,
              ]);

              // Si coach, admin ou modérateur, vérifier automatiquement
              if (newRole === 'coach' || newRole === 'admin' || newRole === 'moderator') {
                db.runSync(`UPDATE utilisateurs SET verifie = 1 WHERE id = ?`, [selectedUser.id]);
              }

              // Créer une notification pour l'utilisateur
              db.runSync(
                `INSERT INTO notifications (utilisateur_id, type, message, date, lu)
                 VALUES (?, ?, ?, ?, ?)`,
                [
                  selectedUser.id,
                  'role_change',
                  `🎉 Votre rôle a été modifié en ${roleLabels[newRole]}`,
                  new Date().toISOString(),
                  0,
                ]
              );

              Alert.alert(
                '✅ Succès', 
                `Le rôle de ${selectedUser.pseudo} a été modifié en ${roleLabels[newRole]}`
              );
              
              setShowRoleModal(false);
              setSelectedUser(null);
              await loadUsers();
              await loadRoleStats();
            } catch (error) {
              console.error('Erreur changement rôle:', error);
              Alert.alert('Erreur', 'Impossible de changer le rôle. Veuillez réessayer.');
            } finally {
              setProcessingRole(false);
            }
          },
        },
      ]
    );
  };

  const getRoleIcon = (role: string): keyof typeof Ionicons.glyphMap => {
    switch (role) {
      case 'admin':
        return 'shield-checkmark';
      case 'coach':
        return 'fitness';
      case 'moderator':
        return 'shield-outline';
      default:
        return 'person';
    }
  };

  const getRoleColor = (role: string) => {
    switch (role) {
      case 'admin':
        return '#FF3B30';
      case 'coach':
        return '#FF9500';
      case 'moderator':
        return '#5856D6';
      default:
        return '#5B67CA';
    }
  };

  const getRoleGradient = (role: string): string[] => {
    switch (role) {
      case 'admin':
        return ['#FF3B30', '#FF6B9D'];
      case 'coach':
        return ['#FF9500', '#FFC371'];
      case 'moderator':
        return ['#5856D6', '#764ba2'];
      default:
        return ['#5B67CA', '#667eea'];
    }
  };

  const getRoleLabel = (role: string) => {
    switch (role) {
      case 'admin':
        return 'Admin';
      case 'coach':
        return 'Coach';
      case 'moderator':
        return 'Modérateur';
      default:
        return 'Utilisateur';
    }
  };

  const getAvatarColor = (name: string) => {
    const colors = ['#FF6B9D', '#C471ED', '#12D8FA', '#FFC371', '#FA709A', '#4FACFE'];
    const index = name.charCodeAt(0) % colors.length;
    return colors[index];
  };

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

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity 
          onPress={() => navigation.goBack()} 
          style={styles.backButton}
        >
          <Ionicons name="arrow-back" size={24} color="#1E1E2D" />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Gestion des rôles</Text>
          <Text style={styles.headerSubtitle}>{users.length} utilisateurs</Text>
        </View>
        <TouchableOpacity onPress={loadUsers} style={styles.refreshButton}>
          <Ionicons name="refresh" size={22} color="#1E1E2D" />
        </TouchableOpacity>
      </View>

      {/* Stats rôles */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.statsScroll}
        contentContainerStyle={styles.statsContent}
      >
        <LinearGradient
          colors={['#5B67CA', '#667eea']}
          style={styles.roleStatCard}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <View style={styles.roleStatIconContainer}>
            <Ionicons name="people" size={14} color="#FFFFFF" />
          </View>
          <Text style={styles.roleStatNumber}>{roleStats.utilisateurs}</Text>
          <Text style={styles.roleStatLabel}>Utilisateurs</Text>
        </LinearGradient>

        <LinearGradient
          colors={['#FF9500', '#FFC371']}
          style={styles.roleStatCard}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <View style={styles.roleStatIconContainer}>
            <Ionicons name="fitness" size={14} color="#FFFFFF" />
          </View>
          <Text style={styles.roleStatNumber}>{roleStats.coachs}</Text>
          <Text style={styles.roleStatLabel}>Coachs</Text>
        </LinearGradient>

        <LinearGradient
          colors={['#5856D6', '#764ba2']}
          style={styles.roleStatCard}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <View style={styles.roleStatIconContainer}>
            <Ionicons name="shield-outline" size={14} color="#FFFFFF" />
          </View>
          <Text style={styles.roleStatNumber}>{roleStats.moderators}</Text>
          <Text style={styles.roleStatLabel}>Modérateurs</Text>
        </LinearGradient>

        <LinearGradient
          colors={['#FF3B30', '#FF6B9D']}
          style={styles.roleStatCard}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <View style={styles.roleStatIconContainer}>
            <Ionicons name="shield-checkmark" size={14} color="#FFFFFF" />
          </View>
          <Text style={styles.roleStatNumber}>{roleStats.admins}</Text>
          <Text style={styles.roleStatLabel}>Admins</Text>
        </LinearGradient>
      </ScrollView>

      {/* Barre de recherche */}
      <View style={styles.searchContainer}>
        <View style={styles.searchIcon}>
          <Ionicons name="search" size={20} color="#8F92A1" />
        </View>
        <TextInput
          style={styles.searchInput}
          placeholder="Rechercher par nom ou email..."
          placeholderTextColor="#8F92A1"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity 
            onPress={() => setSearchQuery('')}
            style={styles.clearButton}
          >
            <Ionicons name="close-circle" size={20} color="#8F92A1" />
          </TouchableOpacity>
        )}
      </View>

      {/* Filtres */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filtersScroll}
        contentContainerStyle={styles.filtersContent}
      >
        <TouchableOpacity
          style={[styles.filterChip, roleFilter === 'all' && styles.filterChipActive]}
          onPress={() => setRoleFilter('all')}
        >
          <Ionicons
            name="apps"
            size={16}
            color={roleFilter === 'all' ? '#FFFFFF' : '#8F92A1'}
            style={{ marginRight: 6 }}
          />
          <Text
            style={[styles.filterChipText, roleFilter === 'all' && styles.filterChipTextActive]}
          >
            Tous
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterChip, roleFilter === 'pending' && styles.filterChipActive]}
          onPress={() => setRoleFilter('pending')}
        >
          <Ionicons
            name="time-outline"
            size={16}
            color={roleFilter === 'pending' ? '#FFFFFF' : '#8F92A1'}
            style={{ marginRight: 6 }}
          />
          <Text
            style={[styles.filterChipText, roleFilter === 'pending' && styles.filterChipTextActive]}
          >
            En attente
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterChip, roleFilter === 'coach' && styles.filterChipActive]}
          onPress={() => setRoleFilter('coach')}
        >
          <Ionicons
            name="fitness-outline"
            size={16}
            color={roleFilter === 'coach' ? '#FFFFFF' : '#8F92A1'}
            style={{ marginRight: 6 }}
          />
          <Text
            style={[styles.filterChipText, roleFilter === 'coach' && styles.filterChipTextActive]}
          >
            Coachs
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterChip, roleFilter === 'admin' && styles.filterChipActive]}
          onPress={() => setRoleFilter('admin')}
        >
          <Ionicons
            name="shield-checkmark-outline"
            size={16}
            color={roleFilter === 'admin' ? '#FFFFFF' : '#8F92A1'}
            style={{ marginRight: 6 }}
          />
          <Text
            style={[styles.filterChipText, roleFilter === 'admin' && styles.filterChipTextActive]}
          >
            Staff
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Liste des utilisateurs */}
      <ScrollView 
        style={styles.scrollView} 
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {filteredUsers.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIcon}>
              <Ionicons name="people-outline" size={64} color="#C7C9D9" />
            </View>
            <Text style={styles.emptyTitle}>Aucun utilisateur trouvé</Text>
            <Text style={styles.emptyText}>
              {searchQuery 
                ? 'Essayez une autre recherche' 
                : 'Changez de filtre pour voir plus d\'utilisateurs'}
            </Text>
          </View>
        ) : (
          filteredUsers.map((user) => (
            <TouchableOpacity
              key={user.id}
              style={styles.userCard}
              onPress={() => openRoleModal(user)}
              activeOpacity={0.7}
            >
              <View style={[styles.userAvatar, { backgroundColor: getAvatarColor(user.pseudo) }]}>
                <Text style={styles.userAvatarText}>{user.pseudo[0]?.toUpperCase()}</Text>
              </View>

              <View style={styles.userInfo}>
                <View style={styles.userHeader}>
                  <Text style={styles.userName}>{user.pseudo}</Text>
                  {user.verifie === 1 && (
                    <View style={styles.verifiedBadge}>
                      <Ionicons name="checkmark-circle" size={16} color="#12D8FA" />
                    </View>
                  )}
                  {user.id === currentUser?.id && (
                    <View style={styles.youBadge}>
                      <Text style={styles.youBadgeText}>Vous</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.userEmail} numberOfLines={1}>{user.email}</Text>
              </View>

              <View style={styles.userRight}>
                <View
                  style={[styles.roleBadge, { backgroundColor: getRoleColor(user.role) + '20' }]}
                >
                  <Ionicons 
                    name={getRoleIcon(user.role)} 
                    size={14} 
                    color={getRoleColor(user.role)} 
                    style={{ marginRight: 4 }}
                  />
                  <Text style={[styles.roleText, { color: getRoleColor(user.role) }]}>
                    {getRoleLabel(user.role)}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color="#8F92A1" />
              </View>
            </TouchableOpacity>
          ))
        )}

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Modal Changement de rôle */}
      <Modal
        visible={showRoleModal}
        transparent
        animationType="slide"
        onRequestClose={() => {
          if (!processingRole) {
            setShowRoleModal(false);
            setSelectedUser(null);
          }
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderLeft}>
                <Ionicons name="swap-horizontal" size={24} color="#1E1E2D" />
                <Text style={styles.modalTitle}>Changer le rôle</Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  if (!processingRole) {
                    setShowRoleModal(false);
                    setSelectedUser(null);
                  }
                }}
                disabled={processingRole}
              >
                <Ionicons name="close" size={28} color="#8F92A1" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {selectedUser && (
                <>
                  <View style={styles.modalUserInfo}>
                    <View style={[
                      styles.modalUserAvatar, 
                      { backgroundColor: getAvatarColor(selectedUser.pseudo) }
                    ]}>
                      <Text style={styles.modalUserAvatarText}>
                        {selectedUser.pseudo[0]?.toUpperCase()}
                      </Text>
                    </View>
                    <View style={styles.modalUserDetails}>
                      <Text style={styles.modalUserName}>{selectedUser.pseudo}</Text>
                      <Text style={styles.modalUserEmail}>{selectedUser.email}</Text>
                      <View style={styles.modalCurrentRoleContainer}>
                        <Ionicons 
                          name={getRoleIcon(selectedUser.role)} 
                          size={14} 
                          color={getRoleColor(selectedUser.role)} 
                        />
                        <Text style={[
                          styles.modalCurrentRole,
                          { color: getRoleColor(selectedUser.role) }
                        ]}>
                          Rôle actuel : {getRoleLabel(selectedUser.role)}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.rolesContainer}>
                    <Text style={styles.rolesTitle}>Sélectionnez un nouveau rôle</Text>

                    {/* Utilisateur */}
                    <TouchableOpacity
                      style={[
                        styles.roleOption,
                        selectedUser.role === 'utilisateur' && styles.roleOptionCurrent,
                      ]}
                      onPress={() => changeRole('utilisateur')}
                      disabled={selectedUser.role === 'utilisateur' || processingRole}
                      activeOpacity={0.7}
                    >
                      <View style={styles.roleOptionContent}>
                        <LinearGradient
                          colors={getRoleGradient('utilisateur')}
                          style={styles.roleIconContainer}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 1 }}
                        >
                          <Ionicons name="person" size={24} color="#FFFFFF" />
                        </LinearGradient>
                        <View style={styles.roleOptionInfo}>
                          <Text style={styles.roleOptionTitle}>Utilisateur</Text>
                          <Text style={styles.roleOptionDesc}>
                            Accès standard à l'application
                          </Text>
                        </View>
                      </View>
                      {selectedUser.role === 'utilisateur' && (
                        <View style={styles.currentRoleBadge}>
                          <Text style={styles.currentRoleText}>Actuel</Text>
                        </View>
                      )}
                    </TouchableOpacity>

                    {/* Coach */}
                    <TouchableOpacity
                      style={[
                        styles.roleOption,
                        selectedUser.role === 'coach' && styles.roleOptionCurrent,
                      ]}
                      onPress={() => changeRole('coach')}
                      disabled={selectedUser.role === 'coach' || processingRole}
                      activeOpacity={0.7}
                    >
                      <View style={styles.roleOptionContent}>
                        <LinearGradient
                          colors={getRoleGradient('coach')}
                          style={styles.roleIconContainer}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 1 }}
                        >
                          <Ionicons name="fitness" size={24} color="#FFFFFF" />
                        </LinearGradient>
                        <View style={styles.roleOptionInfo}>
                          <Text style={styles.roleOptionTitle}>Coach</Text>
                          <Text style={styles.roleOptionDesc}>
                            Peut créer programmes et défis
                          </Text>
                        </View>
                      </View>
                      {selectedUser.role === 'coach' && (
                        <View style={styles.currentRoleBadge}>
                          <Text style={styles.currentRoleText}>Actuel</Text>
                        </View>
                      )}
                    </TouchableOpacity>

                    {/* Modérateur */}
                    <TouchableOpacity
                      style={[
                        styles.roleOption,
                        selectedUser.role === 'moderator' && styles.roleOptionCurrent,
                      ]}
                      onPress={() => changeRole('moderator')}
                      disabled={selectedUser.role === 'moderator' || processingRole}
                      activeOpacity={0.7}
                    >
                      <View style={styles.roleOptionContent}>
                        <LinearGradient
                          colors={getRoleGradient('moderator')}
                          style={styles.roleIconContainer}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 1 }}
                        >
                          <Ionicons name="shield-outline" size={24} color="#FFFFFF" />
                        </LinearGradient>
                        <View style={styles.roleOptionInfo}>
                          <Text style={styles.roleOptionTitle}>Modérateur</Text>
                          <Text style={styles.roleOptionDesc}>
                            Modération des contenus
                          </Text>
                        </View>
                      </View>
                      {selectedUser.role === 'moderator' && (
                        <View style={styles.currentRoleBadge}>
                          <Text style={styles.currentRoleText}>Actuel</Text>
                        </View>
                      )}
                    </TouchableOpacity>

                    {/* Administrateur */}
                    <TouchableOpacity
                      style={[
                        styles.roleOption,
                        selectedUser.role === 'admin' && styles.roleOptionCurrent,
                      ]}
                      onPress={() => changeRole('admin')}
                      disabled={selectedUser.role === 'admin' || processingRole}
                      activeOpacity={0.7}
                    >
                      <View style={styles.roleOptionContent}>
                        <LinearGradient
                          colors={getRoleGradient('admin')}
                          style={styles.roleIconContainer}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 1 }}
                        >
                          <Ionicons name="shield-checkmark" size={24} color="#FFFFFF" />
                        </LinearGradient>
                        <View style={styles.roleOptionInfo}>
                          <Text style={styles.roleOptionTitle}>Administrateur</Text>
                          <Text style={styles.roleOptionDesc}>
                            Accès complet à la plateforme
                          </Text>
                        </View>
                      </View>
                      {selectedUser.role === 'admin' && (
                        <View style={styles.currentRoleBadge}>
                          <Text style={styles.currentRoleText}>Actuel</Text>
                        </View>
                      )}
                    </TouchableOpacity>
                  </View>

                  {/* Info importante */}
                  <View style={styles.warningContainer}>
                    <View style={styles.warningIcon}>
                      <Ionicons name="information-circle" size={20} color="#FF9500" />
                    </View>
                    <Text style={styles.warningText}>
                      Le changement de rôle est immédiat et une notification sera envoyée à l'utilisateur.
                    </Text>
                  </View>
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Indicateur de traitement */}
      {processingRole && (
        <View style={styles.processingOverlay}>
          <View style={styles.processingContainer}>
            <ActivityIndicator size="large" color="#667eea" />
            <Text style={styles.processingText}>Modification en cours...</Text>
          </View>
        </View>
      )}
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
  statsScroll: {
    marginTop: 8,
    marginBottom: 4,
    maxHeight: 70,
  },
  statsContent: {
    paddingHorizontal: 20,
    gap: 8,
  },
  roleStatCard: {
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    minWidth: 85,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  roleStatIconContainer: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  roleStatNumber: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 0,
  },
  roleStatLabel: {
    fontSize: 9,
    color: 'rgba(255, 255, 255, 0.9)',
    fontWeight: '600',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 20,
    marginTop: 12,
    borderRadius: 16,
    paddingHorizontal: 16,
    height: 48,
    borderWidth: 2,
    borderColor: '#E8EAED',
  },
  searchIcon: {
    marginRight: 12,
  },
  searchInput: {
    flex: 1,
    color: '#1E1E2D',
    fontSize: 15,
    fontWeight: '500',
  },
  clearButton: {
    padding: 4,
  },
  filtersScroll: {
    marginTop: 12,
    maxHeight: 44,
  },
  filtersContent: {
    paddingHorizontal: 20,
    gap: 8,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    marginRight: 8,
    borderWidth: 2,
    borderColor: '#E8EAED',
  },
  filterChipActive: {
    backgroundColor: '#667eea',
    borderColor: '#667eea',
  },
  filterChipText: {
    color: '#8F92A1',
    fontSize: 14,
    fontWeight: '600',
  },
  filterChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  scrollView: {
    flex: 1,
    marginTop: 12,
  },
  scrollContent: {
    paddingHorizontal: 20,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
  },
  emptyIcon: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#F0F2FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1E1E2D',
    marginBottom: 8,
  },
  emptyText: {
    color: '#8F92A1',
    fontSize: 15,
    textAlign: 'center',
    fontWeight: '500',
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  userAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  userAvatarText: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '700',
  },
  userInfo: {
    flex: 1,
    marginRight: 12,
  },
  userHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  userName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E1E2D',
  },
  verifiedBadge: {
    marginLeft: 2,
  },
  youBadge: {
    backgroundColor: '#F0F2FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    marginLeft: 4,
  },
  youBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#5B67CA',
  },
  userEmail: {
    fontSize: 14,
    color: '#8F92A1',
    fontWeight: '500',
  },
  userRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  roleText: {
    fontSize: 13,
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#F8F9FE',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingBottom: 40,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderBottomWidth: 1,
    borderBottomColor: '#E8EAED',
  },
  modalHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1E1E2D',
  },
  modalUserInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#FFFFFF',
    marginHorizontal: 20,
    marginTop: 20,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  modalUserAvatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  modalUserAvatarText: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '700',
  },
  modalUserDetails: {
    flex: 1,
  },
  modalUserName: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1E1E2D',
    marginBottom: 4,
  },
  modalUserEmail: {
    fontSize: 14,
    color: '#8F92A1',
    marginBottom: 8,
    fontWeight: '500',
  },
  modalCurrentRoleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  modalCurrentRole: {
    fontSize: 13,
    fontWeight: '600',
  },
  rolesContainer: {
    padding: 20,
  },
  rolesTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E1E2D',
    marginBottom: 16,
  },
  roleOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: '#E8EAED',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  roleOptionCurrent: {
    borderColor: '#667eea',
    backgroundColor: '#F0F2FF',
  },
  roleOptionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  roleIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  roleOptionInfo: {
    flex: 1,
  },
  roleOptionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E1E2D',
    marginBottom: 4,
  },
  roleOptionDesc: {
    fontSize: 13,
    color: '#8F92A1',
    fontWeight: '500',
  },
  currentRoleBadge: {
    backgroundColor: '#667eea',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    marginLeft: 8,
  },
  currentRoleText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  warningContainer: {
    flexDirection: 'row',
    backgroundColor: '#FFF9E6',
    padding: 16,
    marginHorizontal: 20,
    borderRadius: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#FF9500',
    gap: 12,
  },
  warningIcon: {
    marginTop: 2,
  },
  warningText: {
    flex: 1,
    fontSize: 13,
    color: '#8F5E1E',
    lineHeight: 20,
    fontWeight: '500',
  },
  processingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  processingContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 32,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 10,
  },
  processingText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1E1E2D',
    marginTop: 16,
  },
});