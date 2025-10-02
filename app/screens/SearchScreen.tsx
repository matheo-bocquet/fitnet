import React, { useState, useEffect, useContext } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ScrollView,
  Modal,
} from 'react-native';
import { useRouter } from 'expo-router';
import db from '../../db/db';
import { AuthContext } from '../contexts/AuthContext';

interface User {
  id: number;
  pseudo: string;
  bio: string;
  sports: string;
  niveau: string;
  role: string;
  verifie: number;
  is_following?: boolean;
  followers_count?: number;
  posts_count?: number;
}

interface TagResult {
  tag: string;
  count: number;
}

const SPORTS_LIST = [
  'Tous',
  'Course',
  'Musculation',
  'Cyclisme',
  'Natation',
  'Yoga',
  'Boxe',
  'CrossFit',
  'Escalade',
];

const NIVEAUX_LIST = ['Tous', 'Débutant', 'Intermédiaire', 'Avancé', 'Expert'];

export default function SearchScreen() {
  const { user } = useContext(AuthContext);
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'users' | 'tags'>('users');
  const [users, setUsers] = useState<User[]>([]);
  const [tags, setTags] = useState<TagResult[]>([]);
  const [suggestions, setSuggestions] = useState<User[]>([]);
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [selectedSport, setSelectedSport] = useState('Tous');
  const [selectedNiveau, setSelectedNiveau] = useState('Tous');

  useEffect(() => {
    loadSuggestions();
  }, []);

  useEffect(() => {
    const hasFilters = selectedSport !== 'Tous' || selectedNiveau !== 'Tous';
    if (searchQuery.trim() || hasFilters) {
      handleSearch();
    } else {
      setUsers([]);
      setTags([]);
    }
  }, [searchQuery, activeTab, selectedSport, selectedNiveau]);

  const loadSuggestions = () => {
    try {
      const result = db.getAllSync<User>(`
        SELECT 
          u.*,
          (SELECT COUNT(*) FROM abonnements WHERE abonne_id = u.id) as followers_count,
          (SELECT COUNT(*) FROM publications WHERE utilisateur_id = u.id) as posts_count,
          (SELECT COUNT(*) FROM abonnements WHERE utilisateur_id = ${user?.id || 1} AND abonne_id = u.id) as is_following
        FROM utilisateurs u
        WHERE u.id != ${user?.id || 1}
        AND NOT EXISTS (
          SELECT 1 FROM abonnements 
          WHERE utilisateur_id = ${user?.id || 1} AND abonne_id = u.id
        )
        ORDER BY followers_count DESC
        LIMIT 10
      `);
      setSuggestions(result);
    } catch (error) {
      console.error('Erreur chargement suggestions:', error);
    }
  };

  const handleSearch = () => {
    if (activeTab === 'users') {
      searchUsers();
    } else {
      searchTags();
    }
  };

  const searchUsers = () => {
    try {
      let query = `
        SELECT 
          u.*,
          (SELECT COUNT(*) FROM abonnements WHERE abonne_id = u.id) as followers_count,
          (SELECT COUNT(*) FROM publications WHERE utilisateur_id = u.id) as posts_count,
          (SELECT COUNT(*) FROM abonnements WHERE utilisateur_id = ${user?.id || 1} AND abonne_id = u.id) as is_following
        FROM utilisateurs u
        WHERE u.id != ${user?.id || 1}
      `;

      const params: any[] = [];
      const conditions: string[] = [];

      if (searchQuery.trim()) {
        conditions.push('(u.pseudo LIKE ? OR u.bio LIKE ?)');
        params.push(`%${searchQuery}%`, `%${searchQuery}%`);
      }

      if (selectedSport !== 'Tous') {
        conditions.push('u.sports LIKE ?');
        params.push(`%${selectedSport}%`);
      }

      if (selectedNiveau !== 'Tous') {
        conditions.push('u.niveau = ?');
        params.push(selectedNiveau);
      }

      if (conditions.length > 0) {
        query += ' AND ' + conditions.join(' AND ');
      }

      query += ` ORDER BY followers_count DESC LIMIT 50`;

      const result = db.getAllSync<User>(query, params);
      setUsers(result);
    } catch (error) {
      console.error('Erreur recherche utilisateurs:', error);
    }
  };

  const searchTags = () => {
    try {
      const result = db.getAllSync<TagResult>(`
        SELECT 
          tag,
          COUNT(*) as count
        FROM tags_publication
        WHERE tag LIKE ?
        GROUP BY tag
        ORDER BY count DESC
        LIMIT 50
      `, [`%${searchQuery}%`]);
      setTags(result);
    } catch (error) {
      console.error('Erreur recherche tags:', error);
    }
  };

  const handleFollow = (userId: number, isFollowing: boolean) => {
    try {
      if (isFollowing) {
        db.runSync(
          `DELETE FROM abonnements WHERE utilisateur_id = ? AND abonne_id = ?`,
          [user?.id || 1, userId]
        );
      } else {
        db.runSync(
          `INSERT INTO abonnements (utilisateur_id, abonne_id) VALUES (?, ?)`,
          [user?.id || 1, userId]
        );
      }
      
      if (searchQuery.trim() || selectedSport !== 'Tous' || selectedNiveau !== 'Tous') {
        handleSearch();
      } else {
        loadSuggestions();
      }
    } catch (error) {
      console.error('Erreur follow:', error);
    }
  };

  const resetFilters = () => {
    setSelectedSport('Tous');
    setSelectedNiveau('Tous');
    setFilterModalVisible(false);
  };

  const applyFilters = () => {
    setFilterModalVisible(false);
    handleSearch();
  };

  const renderUserItem = ({ item }: { item: User }) => (
    <TouchableOpacity 
      style={styles.userCard}
      onPress={() => router.push(`/screens/UserProfileScreen?userId=${item.id}`)}
      activeOpacity={0.7}
    >
      <View style={styles.userInfo}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{item.pseudo[0].toUpperCase()}</Text>
        </View>
        <View style={styles.userDetails}>
          <View style={styles.userHeader}>
            <Text style={styles.userName}>{item.pseudo}</Text>
            {item.verifie === 1 && <Text style={styles.verifiedBadge}>✓</Text>}
            {item.role === 'coach' && <View style={styles.coachBadge}><Text style={styles.coachBadgeText}>Coach</Text></View>}
          </View>
          {item.bio && <Text style={styles.userBio} numberOfLines={2}>{item.bio}</Text>}
          <View style={styles.userMeta}>
            <Text style={styles.metaText}>{item.sports}</Text>
            <Text style={styles.metaDot}>•</Text>
            <Text style={styles.metaText}>{item.niveau}</Text>
            <Text style={styles.metaDot}>•</Text>
            <Text style={styles.metaText}>{item.followers_count || 0} abonnés</Text>
          </View>
        </View>
      </View>
      <TouchableOpacity
        style={[styles.followBtn, item.is_following ? styles.followingBtn : null]}
        onPress={(e) => {
          e.stopPropagation();
          handleFollow(item.id, !!item.is_following);
        }}
      >
        <Text style={[styles.followBtnText, item.is_following ? styles.followingBtnText : null]}>
          {item.is_following ? 'Abonné' : 'Suivre'}
        </Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );

  const renderTagItem = ({ item }: { item: TagResult }) => (
    <TouchableOpacity style={styles.tagCard} activeOpacity={0.7}>
      <View style={styles.tagIcon}>
        <Text style={styles.tagIconText}>#</Text>
      </View>
      <View style={styles.tagInfo}>
        <Text style={styles.tagName}>#{item.tag}</Text>
        <Text style={styles.tagCount}>{item.count} publication{item.count > 1 ? 's' : ''}</Text>
      </View>
      <View style={styles.tagArrow}>
        <Text style={styles.tagArrowText}>→</Text>
      </View>
    </TouchableOpacity>
  );

  const hasActiveFilters = selectedSport !== 'Tous' || selectedNiveau !== 'Tous';

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Recherche</Text>
        
        <View style={styles.searchContainer}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            placeholder={activeTab === 'users' ? 'Chercher des sportifs...' : 'Chercher des tags...'}
            placeholderTextColor="#666"
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCorrect={false}
            autoCapitalize="none"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Text style={styles.clearBtn}>✕</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.tabs}>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'users' && styles.activeTab]}
            onPress={() => setActiveTab('users')}
          >
            <Text style={[styles.tabText, activeTab === 'users' && styles.activeTabText]}>
              Utilisateurs
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'tags' && styles.activeTab]}
            onPress={() => setActiveTab('tags')}
          >
            <Text style={[styles.tabText, activeTab === 'tags' && styles.activeTabText]}>
              Tags
            </Text>
          </TouchableOpacity>
        </View>

        {activeTab === 'users' && (
          <TouchableOpacity
            style={styles.filterBtn}
            onPress={() => setFilterModalVisible(true)}
          >
            <Text style={styles.filterBtnText}>Filtres</Text>
            {hasActiveFilters && <View style={styles.filterBadge} />}
          </TouchableOpacity>
        )}
      </View>

      {searchQuery.trim() || hasActiveFilters ? (
        <FlatList
          data={activeTab === 'users' ? users : tags}
          keyExtractor={(item, index) =>
            activeTab === 'users' ? (item as User).id.toString() : index.toString()
          }
          renderItem={activeTab === 'users' ? renderUserItem : renderTagItem}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyIcon}>🔍</Text>
              <Text style={styles.emptyText}>Aucun résultat</Text>
              <Text style={styles.emptySubtext}>Essayez une autre recherche ou modifiez vos filtres</Text>
            </View>
          }
        />
      ) : (
        <ScrollView contentContainerStyle={styles.suggestionsContainer}>
          <Text style={styles.sectionTitle}>Découvrir</Text>
          <Text style={styles.sectionSubtitle}>Nouveaux sportifs à suivre</Text>
          {suggestions.map((item) => (
            <View key={item.id}>
              {renderUserItem({ item })}
            </View>
          ))}
          {suggestions.length === 0 && (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyIcon}>👥</Text>
              <Text style={styles.emptyText}>Aucune suggestion pour le moment</Text>
            </View>
          )}
        </ScrollView>
      )}

      <Modal
        visible={filterModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setFilterModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Filtres</Text>
              <TouchableOpacity onPress={() => setFilterModalVisible(false)}>
                <Text style={styles.closeBtn}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalContent}>
              <Text style={styles.filterLabel}>Sport</Text>
              <View style={styles.filterOptions}>
                {SPORTS_LIST.map((sport) => (
                  <TouchableOpacity
                    key={sport}
                    style={[
                      styles.filterChip,
                      selectedSport === sport && styles.filterChipSelected,
                    ]}
                    onPress={() => setSelectedSport(sport)}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        selectedSport === sport && styles.filterChipTextSelected,
                      ]}
                    >
                      {sport}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.filterLabel}>Niveau</Text>
              <View style={styles.filterOptions}>
                {NIVEAUX_LIST.map((niveau) => (
                  <TouchableOpacity
                    key={niveau}
                    style={[
                      styles.filterChip,
                      selectedNiveau === niveau && styles.filterChipSelected,
                    ]}
                    onPress={() => setSelectedNiveau(niveau)}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        selectedNiveau === niveau && styles.filterChipTextSelected,
                      ]}
                    >
                      {niveau}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.resetBtn} onPress={resetFilters}>
                <Text style={styles.resetBtnText}>Réinitialiser</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.applyBtn} onPress={applyFilters}>
                <Text style={styles.applyBtnText}>Appliquer</Text>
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
    padding: 15,
    backgroundColor: '#000',
    borderBottomWidth: 1,
    borderBottomColor: '#1a1a1a',
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 15,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    paddingHorizontal: 15,
    marginBottom: 15,
  },
  searchIcon: {
    fontSize: 18,
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    height: 50,
    color: '#fff',
    fontSize: 16,
  },
  clearBtn: {
    color: '#666',
    fontSize: 22,
    padding: 5,
  },
  tabs: {
    flexDirection: 'row',
    marginBottom: 15,
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeTab: {
    borderBottomColor: '#007AFF',
  },
  tabText: {
    fontSize: 16,
    color: '#666',
    fontWeight: '500',
  },
  activeTabText: {
    color: '#007AFF',
    fontWeight: '600',
  },
  filterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1a1a1a',
    paddingVertical: 12,
    borderRadius: 10,
  },
  filterBtnText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '500',
  },
  filterBadge: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#007AFF',
    marginLeft: 8,
  },
  listContent: {
    padding: 15,
  },
  userCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    padding: 15,
    borderRadius: 12,
    marginBottom: 12,
  },
  userInfo: {
    flexDirection: 'row',
    flex: 1,
  },
  avatar: {
    width: 55,
    height: 55,
    borderRadius: 27.5,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: {
    color: '#fff',
    fontSize: 22,
    fontWeight: 'bold',
  },
  userDetails: {
    flex: 1,
  },
  userHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 5,
  },
  userName: {
    fontSize: 17,
    fontWeight: '600',
    color: '#fff',
    marginRight: 6,
  },
  verifiedBadge: {
    color: '#007AFF',
    fontSize: 18,
    marginRight: 6,
  },
  coachBadge: {
    backgroundColor: '#ff9500',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 5,
  },
  coachBadgeText: {
    fontSize: 11,
    color: '#fff',
    fontWeight: '600',
  },
  userBio: {
    fontSize: 14,
    color: '#999',
    marginBottom: 6,
  },
  userMeta: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaText: {
    fontSize: 13,
    color: '#666',
  },
  metaDot: {
    color: '#666',
    marginHorizontal: 6,
  },
  followBtn: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 8,
  },
  followingBtn: {
    backgroundColor: '#2a2a2a',
  },
  followBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  followingBtnText: {
    color: '#666',
  },
  tagCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    padding: 15,
    borderRadius: 12,
    marginBottom: 12,
  },
  tagIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  tagIconText: {
    color: '#fff',
    fontSize: 26,
    fontWeight: 'bold',
  },
  tagInfo: {
    flex: 1,
  },
  tagName: {
    fontSize: 17,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 4,
  },
  tagCount: {
    fontSize: 14,
    color: '#666',
  },
  tagArrow: {
    padding: 5,
  },
  tagArrowText: {
    color: '#007AFF',
    fontSize: 22,
  },
  suggestionsContainer: {
    padding: 15,
  },
  sectionTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 5,
  },
  sectionSubtitle: {
    fontSize: 15,
    color: '#666',
    marginBottom: 20,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingTop: 80,
  },
  emptyIcon: {
    fontSize: 70,
    marginBottom: 20,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 15,
    color: '#666',
    textAlign: 'center',
    paddingHorizontal: 40,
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
    maxHeight: '80%',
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
  filterLabel: {
    fontSize: 17,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 15,
    marginTop: 10,
  },
  filterOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 10,
  },
  filterChip: {
    backgroundColor: '#2a2a2a',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 22,
    marginRight: 10,
    marginBottom: 10,
  },
  filterChipSelected: {
    backgroundColor: '#007AFF',
  },
  filterChipText: {
    color: '#666',
    fontSize: 15,
    fontWeight: '500',
  },
  filterChipTextSelected: {
    color: '#fff',
    fontWeight: '600',
  },
  modalActions: {
    flexDirection: 'row',
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#2a2a2a',
  },
  resetBtn: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#2a2a2a',
    marginRight: 10,
    alignItems: 'center',
  },
  resetBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  applyBtn: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#007AFF',
    alignItems: 'center',
  },
  applyBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});