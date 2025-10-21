import React, { useState, useEffect, useContext } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { AuthContext } from '../../contexts/AuthContext';
import db from '../../../db/db';

interface UserProfile {
  id: number;
  pseudo: string;
  email: string;
  bio: string;
  sports: string;
  niveau: string;
  objectifs: string;
  role: string;
  verifie: number;
  followers_count?: number;
  following_count?: number;
  posts_count?: number;
  is_following?: boolean;
}

interface Post {
  id: number;
  texte: string;
  media: string;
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

export default function UserProfileScreen() {
  const router = useRouter();
  const { userId } = useLocalSearchParams();
  const { user: currentUser } = useContext(AuthContext);
  
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [badges, setBadges] = useState<Badge[]>([]);
  const [activeTab, setActiveTab] = useState<'posts' | 'badges'>('posts');
  const [loading, setLoading] = useState(true);

  // Convertir userId en number
  const userIdNumber = userId ? (Array.isArray(userId) ? parseInt(userId[0]) : parseInt(userId as string)) : null;

  useEffect(() => {
    if (userIdNumber) {
      loadProfile();
      loadPosts();
      loadBadges();
    }
  }, [userIdNumber]);

  const loadProfile = () => {
    if (!userIdNumber) return;
    
    try {
      const result = db.getAllSync<UserProfile>(`
        SELECT 
          u.*,
          (SELECT COUNT(*) FROM abonnements WHERE abonne_id = u.id) as followers_count,
          (SELECT COUNT(*) FROM abonnements WHERE utilisateur_id = u.id) as following_count,
          (SELECT COUNT(*) FROM publications WHERE utilisateur_id = u.id) as posts_count,
          (SELECT COUNT(*) FROM abonnements WHERE utilisateur_id = ${currentUser?.id || 1} AND abonne_id = u.id) as is_following
        FROM utilisateurs u
        WHERE u.id = ?
      `, [userIdNumber]);

      if (result.length > 0) {
        setProfile(result[0]);
      }
      setLoading(false);
    } catch (error) {
      console.error('Erreur chargement profil:', error);
      setLoading(false);
    }
  };

  const loadPosts = () => {
    if (!userIdNumber) return;
    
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
      `, [userIdNumber]);
      setPosts(result);
    } catch (error) {
      console.error('Erreur chargement posts:', error);
    }
  };

  const loadBadges = () => {
    if (!userIdNumber) return;
    
    try {
      const result = db.getAllSync<Badge>(`
        SELECT b.*, ub.date_attribue
        FROM utilisateur_badges ub
        JOIN badges b ON ub.badge_id = b.id
        WHERE ub.utilisateur_id = ?
        ORDER BY ub.date_attribue DESC
      `, [userIdNumber]);
      setBadges(result);
    } catch (error) {
      console.error('Erreur chargement badges:', error);
    }
  };

  const handleFollow = () => {
    if (!profile) return;

    try {
      if (profile.is_following) {
        db.runSync(
          `DELETE FROM abonnements WHERE utilisateur_id = ? AND abonne_id = ?`,
          [currentUser?.id || 1, profile.id]
        );
      } else {
        db.runSync(
          `INSERT INTO abonnements (utilisateur_id, abonne_id) VALUES (?, ?)`,
          [currentUser?.id || 1, profile.id]
        );
      }
      loadProfile();
    } catch (error) {
      console.error('Erreur follow:', error);
    }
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
          Obtenu le {new Date(item.date_attribue).toLocaleDateString('fr-FR')}
        </Text>
      </View>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  if (!profile) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>Utilisateur introuvable</Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>Retour</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{profile.pseudo}</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView>
        {/* Profil Header */}
        <View style={styles.profileHeader}>
          <View style={styles.avatarLarge}>
            <Text style={styles.avatarLargeText}>{profile.pseudo[0].toUpperCase()}</Text>
          </View>
          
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

          {/* Stats */}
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

          {/* Infos */}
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
              <Text style={styles.objectifsLabel}>🎯 Objectifs</Text>
              <Text style={styles.objectifsText}>{profile.objectifs}</Text>
            </View>
          )}

          {/* Actions */}
          {currentUser?.id !== profile.id && (
            <View style={styles.actions}>
              <TouchableOpacity
                style={[styles.followButton, profile.is_following && styles.followingButton]}
                onPress={handleFollow}
              >
                <Text style={[styles.followButtonText, profile.is_following && styles.followingButtonText]}>
                  {profile.is_following ? 'Abonné' : 'Suivre'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.messageButton}
                onPress={() => router.push(`/screens/ChatScreen?otherUserId=${profile.id}&otherUserPseudo=${profile.pseudo}`)}
              >
                <Text style={styles.messageButtonText}>Message</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Tabs */}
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

        {/* Content */}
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
          ) : (
            badges.length > 0 ? (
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
            )
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
  },
  errorText: {
    color: '#fff',
    fontSize: 18,
    marginBottom: 20,
  },
  backBtn: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  backBtnText: {
    color: '#fff',
    fontWeight: '600',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
  },
  backIcon: {
    fontSize: 28,
    color: '#fff',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
  },
  profileHeader: {
    padding: 20,
    alignItems: 'center',
  },
  avatarLarge: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 15,
  },
  avatarLargeText: {
    color: '#fff',
    fontSize: 42,
    fontWeight: 'bold',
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
  actions: {
    flexDirection: 'row',
    width: '100%',
  },
  followButton: {
    flex: 1,
    backgroundColor: '#007AFF',
    paddingVertical: 12,
    borderRadius: 10,
    marginRight: 10,
    alignItems: 'center',
  },
  followingButton: {
    backgroundColor: '#333',
  },
  followButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  followingButtonText: {
    color: '#999',
  },
  messageButton: {
    flex: 1,
    backgroundColor: '#1a1a1a',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#333',
  },
  messageButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  tabs: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#333',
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
    color: '#999',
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
    backgroundColor: '#333',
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
    color: '#999',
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
});