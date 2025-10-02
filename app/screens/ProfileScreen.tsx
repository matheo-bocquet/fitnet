import React, { useState, useEffect, useContext } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
  FlatList,
} from 'react-native';
import { useRouter } from 'expo-router';
import { AuthContext } from '../contexts/AuthContext';
import db from '../../db/db';

interface ProfileData {
  id: number;
  pseudo: string;
  email: string;
  bio: string;
  sports: string;
  niveau: string;
  objectifs: string;
  role: string;
  verifie: number;
  photo_profil?: string;
  followers_count?: number;
  following_count?: number;
  posts_count?: number;
}

interface Post {
  id: number;
  texte: string;
  date: string;
  likes_count: number;
  comments_count: number;
}

interface Badge {
  id: number;
  nom: string;
  description: string;
  date_attribue: string;
}

const SPORTS_OPTIONS = ['Course', 'Musculation', 'Cyclisme', 'Natation', 'Yoga', 'Boxe', 'CrossFit', 'Escalade'];
const NIVEAU_OPTIONS = ['Débutant', 'Intermédiaire', 'Avancé', 'Expert'];

export default function ProfileScreen() {
  const { user, logout } = useContext(AuthContext);
  const router = useRouter();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [badges, setBadges] = useState<Badge[]>([]);
  const [activeTab, setActiveTab] = useState<'posts' | 'badges'>('posts');
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editForm, setEditForm] = useState({
    pseudo: '',
    bio: '',
    sports: '',
    niveau: '',
    objectifs: '',
  });

  useEffect(() => {
    if (user) {
      loadProfile();
      loadPosts();
      loadBadges();
    }
  }, [user]);

  const loadProfile = () => {
    if (!user?.id) return;

    try {
      const result = db.getAllSync<ProfileData>(`
        SELECT 
          u.*,
          (SELECT COUNT(*) FROM abonnements WHERE abonne_id = u.id) as followers_count,
          (SELECT COUNT(*) FROM abonnements WHERE utilisateur_id = u.id) as following_count,
          (SELECT COUNT(*) FROM publications WHERE utilisateur_id = u.id) as posts_count
        FROM utilisateurs u
        WHERE u.id = ?
      `, [user.id]);

      if (result.length > 0) {
        setProfile(result[0]);
        setEditForm({
          pseudo: result[0].pseudo,
          bio: result[0].bio || '',
          sports: result[0].sports || '',
          niveau: result[0].niveau || '',
          objectifs: result[0].objectifs || '',
        });
      }
    } catch (error) {
      console.error('Erreur chargement profil:', error);
    }
  };

  const loadPosts = () => {
    if (!user?.id) return;

    try {
      const result = db.getAllSync<Post>(`
        SELECT 
          p.*,
          (SELECT COUNT(*) FROM likes WHERE publication_id = p.id) as likes_count,
          (SELECT COUNT(*) FROM commentaires WHERE publication_id = p.id) as comments_count
        FROM publications p
        WHERE p.utilisateur_id = ?
        ORDER BY p.date DESC
        LIMIT 20
      `, [user.id]);
      setPosts(result);
    } catch (error) {
      console.error('Erreur chargement posts:', error);
    }
  };

  const loadBadges = () => {
    if (!user?.id) return;

    try {
      const result = db.getAllSync<Badge>(`
        SELECT b.*, ub.date_attribue
        FROM utilisateur_badges ub
        JOIN badges b ON ub.badge_id = b.id
        WHERE ub.utilisateur_id = ?
        ORDER BY ub.date_attribue DESC
      `, [user.id]);
      setBadges(result);
    } catch (error) {
      console.error('Erreur chargement badges:', error);
    }
  };

  const handleSaveProfile = () => {
    if (!user?.id || !editForm.pseudo.trim()) {
      Alert.alert('Erreur', 'Le pseudo est obligatoire');
      return;
    }

    try {
      db.runSync(
        `UPDATE utilisateurs 
         SET pseudo = ?, bio = ?, sports = ?, niveau = ?, objectifs = ?
         WHERE id = ?`,
        [
          editForm.pseudo.trim(),
          editForm.bio.trim(),
          editForm.sports,
          editForm.niveau,
          editForm.objectifs.trim(),
          user.id,
        ]
      );

      Alert.alert('Succès', 'Profil mis à jour');
      setEditModalVisible(false);
      loadProfile();
    } catch (error) {
      console.error('Erreur sauvegarde profil:', error);
      Alert.alert('Erreur', 'Impossible de sauvegarder le profil');
    }
  };

  const handleChangeProfilePicture = () => {
    Alert.alert(
      'Photo de profil',
      'Fonctionnalité à venir',
      [
        { text: 'OK' },
      ]
    );
  };

  const handleLogout = () => {
    Alert.alert(
      'Déconnexion',
      'Êtes-vous sûr de vouloir vous déconnecter ?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Déconnexion',
          style: 'destructive',
          onPress: () => {
            logout();
            router.replace('/screens/LoginScreen');
          },
        },
      ]
    );
  };

  const renderPost = ({ item }: { item: Post }) => (
    <View style={styles.postCard}>
      <Text style={styles.postText} numberOfLines={3}>
        {item.texte}
      </Text>
      <Text style={styles.postDate}>
        {new Date(item.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}
      </Text>
      <View style={styles.postStats}>
        <Text style={styles.postStat}>❤️ {item.likes_count}</Text>
        <Text style={styles.postStat}>💬 {item.comments_count}</Text>
      </View>
    </View>
  );

  const renderBadge = ({ item }: { item: Badge }) => (
    <View style={styles.badgeCard}>
      <View style={styles.badgeIcon}>
        <Text style={styles.badgeIconText}>🏆</Text>
      </View>
      <View style={styles.badgeInfo}>
        <Text style={styles.badgeName}>{item.nom}</Text>
        <Text style={styles.badgeDescription}>{item.description}</Text>
        <Text style={styles.badgeDate}>
          {new Date(item.date_attribue).toLocaleDateString('fr-FR')}
        </Text>
      </View>
    </View>
  );

  if (!profile) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>Chargement...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Profil</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity style={styles.editBtn} onPress={() => setEditModalVisible(true)}>
            <Text style={styles.editBtnText}>Éditer</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
            <Text style={styles.logoutBtnText}>⏻</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView>
        <View style={styles.profileHeader}>
          <TouchableOpacity style={styles.avatarContainer} onPress={handleChangeProfilePicture}>
            <View style={styles.avatarLarge}>
              <Text style={styles.avatarLargeText}>{profile.pseudo[0].toUpperCase()}</Text>
            </View>
            <View style={styles.cameraIcon}>
              <Text style={styles.cameraIconText}>📷</Text>
            </View>
          </TouchableOpacity>

          <View style={styles.nameContainer}>
            <Text style={styles.profileName}>{profile.pseudo}</Text>
            {profile.verifie === 1 && <Text style={styles.verifiedBadge}>✓</Text>}
            {profile.role === 'coach' && (
              <View style={styles.coachBadge}>
                <Text style={styles.coachBadgeText}>Coach</Text>
              </View>
            )}
          </View>

          {profile.bio && <Text style={styles.bio}>{profile.bio}</Text>}

          <View style={styles.stats}>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{profile.posts_count || 0}</Text>
              <Text style={styles.statLabel}>Publications</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{profile.followers_count || 0}</Text>
              <Text style={styles.statLabel}>Abonnés</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{profile.following_count || 0}</Text>
              <Text style={styles.statLabel}>Abonnements</Text>
            </View>
          </View>

          <View style={styles.infoCards}>
            <View style={styles.infoCard}>
              <Text style={styles.infoLabel}>Sport</Text>
              <Text style={styles.infoValue}>{profile.sports || 'Non renseigné'}</Text>
            </View>
            <View style={styles.infoCard}>
              <Text style={styles.infoLabel}>Niveau</Text>
              <Text style={styles.infoValue}>{profile.niveau || 'Non renseigné'}</Text>
            </View>
          </View>

          {profile.objectifs && (
            <View style={styles.objectifsCard}>
              <Text style={styles.objectifsLabel}>🎯 Mes objectifs</Text>
              <Text style={styles.objectifsText}>{profile.objectifs}</Text>
            </View>
          )}
        </View>

        <View style={styles.tabs}>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'posts' && styles.activeTab]}
            onPress={() => setActiveTab('posts')}
          >
            <Text style={[styles.tabText, activeTab === 'posts' && styles.activeTabText]}>
              Publications ({posts.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'badges' && styles.activeTab]}
            onPress={() => setActiveTab('badges')}
          >
            <Text style={[styles.tabText, activeTab === 'badges' && styles.activeTabText]}>
              Badges ({badges.length})
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.content}>
          {activeTab === 'posts' ? (
            posts.length > 0 ? (
              <FlatList
                data={posts}
                renderItem={renderPost}
                keyExtractor={(item) => item.id.toString()}
                scrollEnabled={false}
              />
            ) : (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>📝</Text>
                <Text style={styles.emptyText}>Aucune publication</Text>
              </View>
            )
          ) : badges.length > 0 ? (
            <FlatList
              data={badges}
              renderItem={renderBadge}
              keyExtractor={(item) => item.id.toString()}
              scrollEnabled={false}
            />
          ) : (
            <View style={styles.emptyState}>
              <Text style={styles.emptyIcon}>🏆</Text>
              <Text style={styles.emptyText}>Aucun badge</Text>
            </View>
          )}
        </View>
      </ScrollView>

      <Modal
        visible={editModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setEditModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Éditer le profil</Text>
              <TouchableOpacity onPress={() => setEditModalVisible(false)}>
                <Text style={styles.closeBtn}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalContent}>
              <Text style={styles.inputLabel}>Pseudo</Text>
              <TextInput
                style={styles.input}
                placeholder="Votre pseudo"
                placeholderTextColor="#666"
                value={editForm.pseudo}
                onChangeText={(text) => setEditForm({ ...editForm, pseudo: text })}
              />

              <Text style={styles.inputLabel}>Bio</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Parlez-nous de vous..."
                placeholderTextColor="#666"
                value={editForm.bio}
                onChangeText={(text) => setEditForm({ ...editForm, bio: text })}
                multiline
              />

              <Text style={styles.inputLabel}>Sport pratiqué</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.optionsScroll}>
                {SPORTS_OPTIONS.map((sport) => (
                  <TouchableOpacity
                    key={sport}
                    style={[
                      styles.optionChip,
                      editForm.sports === sport && styles.optionChipSelected,
                    ]}
                    onPress={() => setEditForm({ ...editForm, sports: sport })}
                  >
                    <Text
                      style={[
                        styles.optionChipText,
                        editForm.sports === sport && styles.optionChipTextSelected,
                      ]}
                    >
                      {sport}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <Text style={styles.inputLabel}>Niveau</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.optionsScroll}>
                {NIVEAU_OPTIONS.map((niveau) => (
                  <TouchableOpacity
                    key={niveau}
                    style={[
                      styles.optionChip,
                      editForm.niveau === niveau && styles.optionChipSelected,
                    ]}
                    onPress={() => setEditForm({ ...editForm, niveau: niveau })}
                  >
                    <Text
                      style={[
                        styles.optionChipText,
                        editForm.niveau === niveau && styles.optionChipTextSelected,
                      ]}
                    >
                      {niveau}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <Text style={styles.inputLabel}>Objectifs</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Vos objectifs sportifs..."
                placeholderTextColor="#666"
                value={editForm.objectifs}
                onChangeText={(text) => setEditForm({ ...editForm, objectifs: text })}
                multiline
              />
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setEditModalVisible(false)}
              >
                <Text style={styles.cancelBtnText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleSaveProfile}>
                <Text style={styles.saveBtnText}>Sauvegarder</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#1a1a1a',
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#fff',
  },
  headerActions: {
    flexDirection: 'row',
  },
  editBtn: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
    marginRight: 10,
  },
  editBtnText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  logoutBtn: {
    backgroundColor: '#2a2a2a',
    width: 40,
    height: 40,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoutBtnText: {
    fontSize: 20,
    color: '#fff',
  },
  errorText: {
    color: '#fff',
    fontSize: 16,
    textAlign: 'center',
    marginTop: 50,
  },
  profileHeader: {
    padding: 20,
    alignItems: 'center',
  },
  avatarContainer: {
    position: 'relative',
    marginBottom: 15,
  },
  avatarLarge: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarLargeText: {
    color: '#fff',
    fontSize: 42,
    fontWeight: 'bold',
  },
  cameraIcon: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#2a2a2a',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#000',
  },
  cameraIconText: {
    fontSize: 16,
  },
  nameContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  profileName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginRight: 8,
  },
  verifiedBadge: {
    color: '#007AFF',
    fontSize: 20,
    marginRight: 8,
  },
  coachBadge: {
    backgroundColor: '#ff9500',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  coachBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  bio: {
    fontSize: 15,
    color: '#ccc',
    textAlign: 'center',
    marginBottom: 20,
    paddingHorizontal: 20,
  },
  stats: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 15,
    marginBottom: 20,
    width: '100%',
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: 1,
    height: 30,
    backgroundColor: '#333',
  },
  statNumber: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#999',
  },
  infoCards: {
    flexDirection: 'row',
    width: '100%',
    marginBottom: 15,
  },
  infoCard: {
    flex: 1,
    backgroundColor: '#1a1a1a',
    padding: 15,
    borderRadius: 12,
    marginHorizontal: 5,
  },
  infoLabel: {
    fontSize: 12,
    color: '#999',
    marginBottom: 5,
  },
  infoValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  objectifsCard: {
    width: '100%',
    backgroundColor: '#1a1a1a',
    padding: 15,
    borderRadius: 12,
    marginBottom: 20,
  },
  objectifsLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 8,
  },
  objectifsText: {
    fontSize: 14,
    color: '#ccc',
    lineHeight: 20,
  },
  tabs: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#1a1a1a',
  },
  tab: {
    flex: 1,
    paddingVertical: 15,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeTab: {
    borderBottomColor: '#007AFF',
  },
  tabText: {
    fontSize: 15,
    color: '#666',
    fontWeight: '500',
  },
  activeTabText: {
    color: '#007AFF',
    fontWeight: '600',
  },
  content: {
    padding: 15,
  },
  postCard: {
    backgroundColor: '#1a1a1a',
    padding: 15,
    borderRadius: 12,
    marginBottom: 12,
  },
  postText: {
    fontSize: 15,
    color: '#fff',
    marginBottom: 10,
    lineHeight: 22,
  },
  postDate: {
    fontSize: 12,
    color: '#999',
    marginBottom: 10,
  },
  postStats: {
    flexDirection: 'row',
  },
  postStat: {
    fontSize: 13,
    color: '#ccc',
    marginRight: 15,
  },
  badgeCard: {
    flexDirection: 'row',
    backgroundColor: '#1a1a1a',
    padding: 15,
    borderRadius: 12,
    marginBottom: 12,
  },
  badgeIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  badgeIconText: {
    fontSize: 24,
  },
  badgeInfo: {
    flex: 1,
  },
  badgeName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 5,
  },
  badgeDescription: {
    fontSize: 14,
    color: '#ccc',
    marginBottom: 5,
  },
  badgeDate: {
    fontSize: 12,
    color: '#007AFF',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyIcon: {
    fontSize: 60,
    marginBottom: 15,
  },
  emptyText: {
    fontSize: 16,
    color: '#999',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: '#1a1a1a',
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#2a2a2a',
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#fff',
  },
  closeBtn: {
    fontSize: 30,
    color: '#666',
  },
  modalContent: {
    padding: 20,
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 10,
  },
  input: {
    backgroundColor: '#2a2a2a',
    borderRadius: 10,
    padding: 15,
    color: '#fff',
    fontSize: 16,
    marginBottom: 20,
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
  },
  optionsScroll: {
    marginBottom: 20,
  },
  optionChip: {
    backgroundColor: '#2a2a2a',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
    marginRight: 10,
  },
  optionChipSelected: {
    backgroundColor: '#007AFF',
  },
  optionChipText: {
    color: '#666',
    fontSize: 15,
    fontWeight: '500',
  },
  optionChipTextSelected: {
    color: '#fff',
    fontWeight: '600',
  },
  modalActions: {
    flexDirection: 'row',
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#2a2a2a',
  },
  cancelBtn: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#2a2a2a',
    marginRight: 10,
    alignItems: 'center',
  },
  cancelBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  saveBtn: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#007AFF',
    alignItems: 'center',
  },
  saveBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});