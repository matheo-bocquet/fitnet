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

interface AdminUsersScreenProps {
  navigation: NavigationProp<any>;
}

interface User {
  id: number;
  pseudo: string;
  email: string;
  role: string;
  verifie: number;
  bio?: string;
  sports?: string;
  niveau?: string;
}

interface CountResult {
  count: number;
}

type FilterRole = 'all' | 'utilisateur' | 'coach' | 'admin';
type SortBy = 'recent' | 'name' | 'role';

export default function AdminUsersScreen({ navigation }: AdminUsersScreenProps) {
  const { user: currentUser } = useContext(AuthContext);
  const [users, setUsers] = useState<User[]>([]);
  const [filteredUsers, setFilteredUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterRole, setFilterRole] = useState<FilterRole>('all');
  const [sortBy, setSortBy] = useState<SortBy>('recent');
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [showActionModal, setShowActionModal] = useState(false);

  // Vérification admin
  useEffect(() => {
    if (currentUser?.role !== 'admin') {
      Alert.alert('Accès refusé', 'Seuls les administrateurs peuvent accéder à cette page');
      navigation.goBack();
    }
  }, [currentUser]);

  useEffect(() => {
    loadUsers();
  }, []);

  useEffect(() => {
    filterAndSortUsers();
  }, [users, searchQuery, filterRole, sortBy]);

  const loadUsers = async () => {
    try {
      const result = db.getAllSync<User>(
        `SELECT id, pseudo, email, role, verifie, bio, sports, niveau 
         FROM utilisateurs 
         ORDER BY id DESC`
      );
      setUsers(result);
    } catch (error) {
      console.error('Erreur chargement utilisateurs:', error);
      Alert.alert('Erreur', 'Impossible de charger les utilisateurs');
    } finally {
      setLoading(false);
    }
  };

  const filterAndSortUsers = () => {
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
    if (filterRole !== 'all') {
      filtered = filtered.filter((user) => user.role === filterRole);
    }

    // Trier
    switch (sortBy) {
      case 'name':
        filtered.sort((a, b) => a.pseudo.localeCompare(b.pseudo));
        break;
      case 'role':
        filtered.sort((a, b) => a.role.localeCompare(b.role));
        break;
      case 'recent':
      default:
        filtered.sort((a, b) => b.id - a.id);
        break;
    }

    setFilteredUsers(filtered);
  };

  const openUserActions = (user: User) => {
    setSelectedUser(user);
    setShowActionModal(true);
  };

  const changeUserRole = (newRole: string) => {
    if (!selectedUser) return;
    
    if (selectedUser.id === currentUser?.id) {
      Alert.alert('Erreur', 'Vous ne pouvez pas modifier votre propre rôle');
      return;
    }

    const roleLabels: { [key: string]: string } = {
      utilisateur: 'Utilisateur',
      coach: 'Coach',
      admin: 'Administrateur',
      moderator: 'Modérateur',
    };

    Alert.alert(
      'Changer le rôle',
      `Voulez-vous changer le rôle de ${selectedUser.pseudo} en "${roleLabels[newRole]}" ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Confirmer',
          onPress: () => {
            try {
              db.runSync(
                `UPDATE utilisateurs SET role = ? WHERE id = ?`,
                [newRole, selectedUser.id]
              );
              
              // Vérifier automatiquement si coach ou admin
              if (newRole === 'coach' || newRole === 'admin' || newRole === 'moderator') {
                db.runSync(`UPDATE utilisateurs SET verifie = 1 WHERE id = ?`, [selectedUser.id]);
              }
              
              // Notification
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
              
              Alert.alert('✅ Succès', 'Rôle modifié avec succès');
              setShowActionModal(false);
              loadUsers();
            } catch (error) {
              console.error('Erreur changement rôle:', error);
              Alert.alert('Erreur', 'Impossible de changer le rôle');
            }
          },
        },
      ]
    );
  };

  const toggleVerification = () => {
    if (!selectedUser) return;

    const newStatus = selectedUser.verifie === 1 ? 0 : 1;
    const action = newStatus === 1 ? 'vérifier' : 'retirer la vérification de';

    Alert.alert(
      'Vérification',
      `Voulez-vous ${action} ${selectedUser.pseudo} ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Confirmer',
          onPress: () => {
            try {
              db.runSync(
                `UPDATE utilisateurs SET verifie = ? WHERE id = ?`,
                [newStatus, selectedUser.id]
              );
              Alert.alert('✅ Succès', 'Statut de vérification modifié');
              setShowActionModal(false);
              loadUsers();
            } catch (error) {
              console.error('Erreur vérification:', error);
              Alert.alert('Erreur', 'Impossible de modifier la vérification');
            }
          },
        },
      ]
    );
  };

  const deleteUser = () => {
    if (!selectedUser) return;
    
    if (selectedUser.id === currentUser?.id) {
      Alert.alert('Erreur', 'Vous ne pouvez pas supprimer votre propre compte');
      return;
    }

    Alert.alert(
      'Supprimer le compte',
      `⚠️ ATTENTION : Voulez-vous vraiment supprimer définitivement le compte de ${selectedUser.pseudo} ?\n\nCette action est irréversible et supprimera toutes ses données.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: () => {
            try {
              // Supprimer toutes les données liées
              db.runSync(`DELETE FROM publications WHERE utilisateur_id = ?`, [selectedUser.id]);
              db.runSync(`DELETE FROM commentaires WHERE utilisateur_id = ?`, [selectedUser.id]);
              db.runSync(`DELETE FROM likes WHERE utilisateur_id = ?`, [selectedUser.id]);
              db.runSync(`DELETE FROM abonnements WHERE utilisateur_id = ? OR abonne_id = ?`, [
                selectedUser.id,
                selectedUser.id,
              ]);
              db.runSync(`DELETE FROM statistiques WHERE utilisateur_id = ?`, [selectedUser.id]);
              db.runSync(`DELETE FROM objectifs WHERE utilisateur_id = ?`, [selectedUser.id]);
              db.runSync(`DELETE FROM participants_defis WHERE utilisateur_id = ?`, [
                selectedUser.id,
              ]);
              db.runSync(`DELETE FROM utilisateur_badges WHERE utilisateur_id = ?`, [
                selectedUser.id,
              ]);
              db.runSync(`DELETE FROM notifications WHERE utilisateur_id = ?`, [selectedUser.id]);
              db.runSync(`DELETE FROM signalements WHERE utilisateur_id = ?`, [selectedUser.id]);
              db.runSync(`DELETE FROM messages WHERE expediteur_id = ? OR destinataire_id = ?`, [
                selectedUser.id,
                selectedUser.id,
              ]);
              db.runSync(`DELETE FROM utilisateurs WHERE id = ?`, [selectedUser.id]);

              Alert.alert('✅ Succès', 'Utilisateur supprimé définitivement');
              setShowActionModal(false);
              loadUsers();
            } catch (error) {
              console.error('Erreur suppression utilisateur:', error);
              Alert.alert('Erreur', 'Impossible de supprimer l\'utilisateur');
            }
          },
        },
      ]
    );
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

  const getRoleLabel = (role: string) => {
    switch (role) {
      case 'admin':
        return 'Admin';
      case 'coach':
        return 'Coach';
      case 'moderator':
        return 'Modo';
      default:
        return 'User';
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
        <Text style={styles.loadingText}>Chargement des utilisateurs...</Text>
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
          <Text style={styles.headerTitle}>Utilisateurs</Text>
          <Text style={styles.headerSubtitle}>{filteredUsers.length} membres</Text>
        </View>
        <TouchableOpacity onPress={loadUsers} style={styles.refreshButton}>
          <Ionicons name="refresh" size={22} color="#1E1E2D" />
        </TouchableOpacity>
      </View>

      {/* Barre de recherche */}
      <View style={styles.searchContainer}>
        <View style={styles.searchIcon}>
          <Ionicons name="search" size={20} color="#8F92A1" />
        </View>
        <TextInput
          style={styles.searchInput}
          placeholder="Rechercher par pseudo ou email..."
          placeholderTextColor="#8F92A1"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.clearButton}>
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
          style={[styles.filterChip, filterRole === 'all' && styles.filterChipActive]}
          onPress={() => setFilterRole('all')}
        >
          <Ionicons
            name="apps"
            size={16}
            color={filterRole === 'all' ? '#FFFFFF' : '#8F92A1'}
            style={{ marginRight: 6 }}
          />
          <Text style={[styles.filterChipText, filterRole === 'all' && styles.filterChipTextActive]}>
            Tous
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterChip, filterRole === 'utilisateur' && styles.filterChipActive]}
          onPress={() => setFilterRole('utilisateur')}
        >
          <Ionicons
            name="person-outline"
            size={16}
            color={filterRole === 'utilisateur' ? '#FFFFFF' : '#8F92A1'}
            style={{ marginRight: 6 }}
          />
          <Text
            style={[
              styles.filterChipText,
              filterRole === 'utilisateur' && styles.filterChipTextActive,
            ]}
          >
            Utilisateurs
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterChip, filterRole === 'coach' && styles.filterChipActive]}
          onPress={() => setFilterRole('coach')}
        >
          <Ionicons
            name="fitness-outline"
            size={16}
            color={filterRole === 'coach' ? '#FFFFFF' : '#8F92A1'}
            style={{ marginRight: 6 }}
          />
          <Text style={[styles.filterChipText, filterRole === 'coach' && styles.filterChipTextActive]}>
            Coachs
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterChip, filterRole === 'admin' && styles.filterChipActive]}
          onPress={() => setFilterRole('admin')}
        >
          <Ionicons
            name="shield-checkmark-outline"
            size={16}
            color={filterRole === 'admin' ? '#FFFFFF' : '#8F92A1'}
            style={{ marginRight: 6 }}
          />
          <Text style={[styles.filterChipText, filterRole === 'admin' && styles.filterChipTextActive]}>
            Admins
          </Text>
        </TouchableOpacity>

        <View style={styles.divider} />

        <TouchableOpacity
          style={[styles.filterChip, sortBy === 'recent' && styles.filterChipActive]}
          onPress={() => setSortBy('recent')}
        >
          <Ionicons
            name="time-outline"
            size={16}
            color={sortBy === 'recent' ? '#FFFFFF' : '#8F92A1'}
            style={{ marginRight: 6 }}
          />
          <Text style={[styles.filterChipText, sortBy === 'recent' && styles.filterChipTextActive]}>
            Récents
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterChip, sortBy === 'name' && styles.filterChipActive]}
          onPress={() => setSortBy('name')}
        >
          <Ionicons
            name="text-outline"
            size={16}
            color={sortBy === 'name' ? '#FFFFFF' : '#8F92A1'}
            style={{ marginRight: 6 }}
          />
          <Text style={[styles.filterChipText, sortBy === 'name' && styles.filterChipTextActive]}>
            Nom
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
              onPress={() => openUserActions(user)}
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
                {user.bio && <Text style={styles.userBio} numberOfLines={1}>{user.bio}</Text>}
              </View>

              <View style={styles.userRight}>
                <View style={[styles.roleBadge, { backgroundColor: getRoleColor(user.role) + '20' }]}>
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

      {/* Modal Actions */}
      <Modal
        visible={showActionModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowActionModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderLeft}>
                <Ionicons name="settings" size={24} color="#1E1E2D" />
                <Text style={styles.modalTitle}>{selectedUser?.pseudo}</Text>
              </View>
              <TouchableOpacity onPress={() => setShowActionModal(false)}>
                <Ionicons name="close" size={28} color="#8F92A1" />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalSubtitle}>{selectedUser?.email}</Text>

            <ScrollView style={styles.modalActions} showsVerticalScrollIndicator={false}>
              {/* Vérification */}
              <TouchableOpacity 
                style={styles.actionButton} 
                onPress={toggleVerification}
                activeOpacity={0.7}
              >
                <LinearGradient
                  colors={selectedUser?.verifie === 1 ? ['#FF3B30', '#FF6B9D'] : ['#5B67CA', '#667eea']}
                  style={styles.actionGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                >
                  <View style={styles.actionIcon}>
                    <Ionicons
                      name={selectedUser?.verifie === 1 ? 'close-circle' : 'checkmark-circle'}
                      size={24}
                      color="#FFFFFF"
                    />
                  </View>
                  <Text style={styles.actionText}>
                    {selectedUser?.verifie === 1 ? 'Retirer la vérification' : 'Vérifier le compte'}
                  </Text>
                </LinearGradient>
              </TouchableOpacity>

              {/* Changer en Coach */}
              {selectedUser?.role !== 'coach' && (
                <TouchableOpacity
                  style={styles.actionButton}
                  onPress={() => changeUserRole('coach')}
                  activeOpacity={0.7}
                >
                  <LinearGradient
                    colors={['#FF9500', '#FFC371']}
                    style={styles.actionGradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                  >
                    <View style={styles.actionIcon}>
                      <Ionicons name="fitness" size={24} color="#FFFFFF" />
                    </View>
                    <Text style={styles.actionText}>Promouvoir en Coach</Text>
                  </LinearGradient>
                </TouchableOpacity>
              )}

              {/* Changer en Admin */}
              {selectedUser?.role !== 'admin' && (
                <TouchableOpacity
                  style={styles.actionButton}
                  onPress={() => changeUserRole('admin')}
                  activeOpacity={0.7}
                >
                  <LinearGradient
                    colors={['#FF3B30', '#FF6B9D']}
                    style={styles.actionGradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                  >
                    <View style={styles.actionIcon}>
                      <Ionicons name="shield-checkmark" size={24} color="#FFFFFF" />
                    </View>
                    <Text style={styles.actionText}>Promouvoir en Admin</Text>
                  </LinearGradient>
                </TouchableOpacity>
              )}

              {/* Rétrograder en Utilisateur */}
              {selectedUser?.role !== 'utilisateur' && (
                <TouchableOpacity
                  style={styles.actionButton}
                  onPress={() => changeUserRole('utilisateur')}
                  activeOpacity={0.7}
                >
                  <LinearGradient
                    colors={['#5B67CA', '#667eea']}
                    style={styles.actionGradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                  >
                    <View style={styles.actionIcon}>
                      <Ionicons name="person" size={24} color="#FFFFFF" />
                    </View>
                    <Text style={styles.actionText}>Rétrograder en Utilisateur</Text>
                  </LinearGradient>
                </TouchableOpacity>
              )}

              <View style={styles.actionDivider} />

              {/* Supprimer */}
              <TouchableOpacity 
                style={styles.actionButtonDanger} 
                onPress={deleteUser}
                activeOpacity={0.7}
              >
                <View style={styles.dangerIcon}>
                  <Ionicons name="trash" size={24} color="#FF3B30" />
                </View>
                <View style={styles.dangerContent}>
                  <Text style={styles.actionTextDanger}>Supprimer définitivement</Text>
                  <Text style={styles.dangerSubtext}>Action irréversible</Text>
                </View>
                <Ionicons name="warning" size={20} color="#FF3B30" />
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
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
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 20,
    marginTop: 20,
    borderRadius: 16,
    paddingHorizontal: 16,
    height: 52,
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
    marginTop: 16,
    maxHeight: 50,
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
  divider: {
    width: 1,
    height: 32,
    backgroundColor: '#E8EAED',
    marginHorizontal: 4,
  },
  scrollView: {
    flex: 1,
    marginTop: 16,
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
  userBio: {
    fontSize: 12,
    color: '#C7C9D9',
    marginTop: 4,
    fontWeight: '500',
  },
  userRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  roleBadge: {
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
    maxHeight: '85%',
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
  modalSubtitle: {
    fontSize: 14,
    color: '#8F92A1',
    paddingHorizontal: 20,
    paddingTop: 12,
    fontWeight: '500',
  },
  modalActions: {
    paddingHorizontal: 20,
    paddingTop: 20,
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
    padding: 16,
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
  actionText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    flex: 1,
  },
  actionDivider: {
    height: 1,
    backgroundColor: '#E8EAED',
    marginVertical: 16,
  },
  actionButtonDanger: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#FF3B30',
    shadowColor: '#FF3B30',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 6,
  },
  dangerIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FF3B3020',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  dangerContent: {
    flex: 1,
  },
  actionTextDanger: {
    color: '#FF3B30',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 2,
  },
  dangerSubtext: {
    color: '#8F92A1',
    fontSize: 12,
    fontWeight: '500',
  },
});