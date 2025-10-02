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
import { AuthContext } from '../contexts/AuthContext';
import db from '../../db/db';

interface Challenge {
  id: number;
  titre: string;
  description: string;
  createur_id: number;
  createur_pseudo?: string;
  date_debut: string;
  date_fin: string;
  participants_count?: number;
  is_participating?: boolean;
  user_progression?: number;
}

interface UserChallenge {
  id: number;
  titre: string;
  description: string;
  date_fin: string;
  progression: number;
}

interface Badge {
  id: number;
  nom: string;
  description: string;
  date_attribue?: string;
}

export default function ChallengesScreen() {
  const { user } = useContext(AuthContext);
  const [activeTab, setActiveTab] = useState<'available' | 'myProgress' | 'badges'>('available');
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [myChallenges, setMyChallenges] = useState<UserChallenge[]>([]);
  const [myBadges, setMyBadges] = useState<Badge[]>([]);
  const [availableBadges, setAvailableBadges] = useState<Badge[]>([]);
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [newChallenge, setNewChallenge] = useState({
    titre: '',
    description: '',
    duree: '30',
  });

  useEffect(() => {
    loadChallenges();
    loadMyChallenges();
    loadBadges();
  }, []);

  const loadChallenges = () => {
    try {
      const result = db.getAllSync<Challenge>(`
        SELECT 
          d.*,
          u.pseudo as createur_pseudo,
          (SELECT COUNT(*) FROM participants_defis WHERE defi_id = d.id) as participants_count,
          (SELECT COUNT(*) FROM participants_defis WHERE defi_id = d.id AND utilisateur_id = ${user?.id || 1}) as is_participating
        FROM defis d
        LEFT JOIN utilisateurs u ON d.createur_id = u.id
        WHERE date(d.date_fin) >= date('now')
        ORDER BY d.date_debut DESC
      `);
      setChallenges(result);
    } catch (error) {
      console.error('Erreur chargement défis:', error);
    }
  };

  const loadMyChallenges = () => {
    try {
      const result = db.getAllSync<UserChallenge>(`
        SELECT 
          d.id,
          d.titre,
          d.description,
          d.date_fin,
          pd.progression
        FROM participants_defis pd
        JOIN defis d ON pd.defi_id = d.id
        WHERE pd.utilisateur_id = ${user?.id || 1}
        AND date(d.date_fin) >= date('now')
        ORDER BY d.date_fin ASC
      `);
      setMyChallenges(result);
    } catch (error) {
      console.error('Erreur chargement mes défis:', error);
    }
  };

  const loadBadges = () => {
    try {
      // Badges obtenus
      const obtained = db.getAllSync<Badge>(`
        SELECT b.*, ub.date_attribue
        FROM utilisateur_badges ub
        JOIN badges b ON ub.badge_id = b.id
        WHERE ub.utilisateur_id = ${user?.id || 1}
        ORDER BY ub.date_attribue DESC
      `);
      setMyBadges(obtained);

      // Tous les badges disponibles
      const all = db.getAllSync<Badge>(`SELECT * FROM badges ORDER BY id`);
      setAvailableBadges(all);
    } catch (error) {
      console.error('Erreur chargement badges:', error);
    }
  };

  const handleJoinChallenge = (challengeId: number) => {
    try {
      db.runSync(
        `INSERT INTO participants_defis (defi_id, utilisateur_id, progression) VALUES (?, ?, ?)`,
        [challengeId, user?.id || 1, 0]
      );
      Alert.alert('Défi rejoint', 'Bonne chance dans ce défi!');
      loadChallenges();
      loadMyChallenges();
      checkAndAwardBadges();
    } catch (error) {
      console.error('Erreur rejoindre défi:', error);
    }
  };

  const handleLeaveChallenge = (challengeId: number) => {
    Alert.alert(
      'Quitter le défi',
      'Êtes-vous sûr de vouloir abandonner ce défi?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Quitter',
          style: 'destructive',
          onPress: () => {
            try {
              db.runSync(
                `DELETE FROM participants_defis WHERE defi_id = ? AND utilisateur_id = ?`,
                [challengeId, user?.id || 1]
              );
              loadChallenges();
              loadMyChallenges();
            } catch (error) {
              console.error('Erreur quitter défi:', error);
            }
          },
        },
      ]
    );
  };

  const handleUpdateProgress = (challengeId: number, currentProgress: number) => {
    Alert.prompt(
      'Mettre à jour la progression',
      `Progression actuelle: ${currentProgress.toFixed(1)}%`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Mettre à jour',
          onPress: (value) => {
            const newProgress = parseFloat(value || '0');
            if (newProgress >= 0 && newProgress <= 100) {
              try {
                db.runSync(
                  `UPDATE participants_defis SET progression = ? WHERE defi_id = ? AND utilisateur_id = ?`,
                  [newProgress, challengeId, user?.id || 1]
                );
                loadMyChallenges();
                
                if (newProgress === 100) {
                  Alert.alert('Bravo!', 'Vous avez complété ce défi!');
                  checkAndAwardBadges();
                }
              } catch (error) {
                console.error('Erreur mise à jour progression:', error);
              }
            } else {
              Alert.alert('Erreur', 'La progression doit être entre 0 et 100');
            }
          },
        },
      ],
      'plain-text',
      currentProgress.toString()
    );
  };

  const handleCreateChallenge = () => {
    if (!newChallenge.titre.trim() || !newChallenge.description.trim()) {
      Alert.alert('Erreur', 'Veuillez remplir tous les champs');
      return;
    }

    try {
      const dateDebut = new Date().toISOString();
      const dateFin = new Date(Date.now() + parseInt(newChallenge.duree) * 24 * 60 * 60 * 1000).toISOString();

      db.runSync(
        `INSERT INTO defis (titre, description, createur_id, date_debut, date_fin) VALUES (?, ?, ?, ?, ?)`,
        [newChallenge.titre, newChallenge.description, user?.id || 1, dateDebut, dateFin]
      );

      Alert.alert('Défi créé', 'Votre défi a été créé avec succès!');
      setCreateModalVisible(false);
      setNewChallenge({ titre: '', description: '', duree: '30' });
      loadChallenges();
      checkAndAwardBadges();
    } catch (error) {
      console.error('Erreur création défi:', error);
    }
  };

  const checkAndAwardBadges = () => {
    try {
      // Badge "Débutant" - Première participation à un défi
      const participationsCount = db.getAllSync<{ count: number }>(`
        SELECT COUNT(*) as count FROM participants_defis WHERE utilisateur_id = ${user?.id || 1}
      `)[0];

      if (participationsCount && participationsCount.count === 1) {
        const hasDebutantBadge = db.getAllSync(`
          SELECT * FROM utilisateur_badges WHERE utilisateur_id = ${user?.id || 1} AND badge_id = 1
        `);
        
        if (hasDebutantBadge.length === 0) {
          db.runSync(
            `INSERT INTO utilisateur_badges (utilisateur_id, badge_id, date_attribue) VALUES (?, ?, ?)`,
            [user?.id || 1, 1, new Date().toISOString()]
          );
          Alert.alert('Nouveau badge!', 'Vous avez obtenu le badge "Débutant"!');
        }
      }

      // Badge "Champion" - 10 défis complétés
      const completedCount = db.getAllSync<{ count: number }>(`
        SELECT COUNT(*) as count FROM participants_defis WHERE utilisateur_id = ${user?.id || 1} AND progression = 100
      `)[0];

      if (completedCount && completedCount.count >= 10) {
        const hasChampionBadge = db.getAllSync(`
          SELECT * FROM utilisateur_badges WHERE utilisateur_id = ${user?.id || 1} AND badge_id = 3
        `);
        
        if (hasChampionBadge.length === 0) {
          db.runSync(
            `INSERT INTO utilisateur_badges (utilisateur_id, badge_id, date_attribue) VALUES (?, ?, ?)`,
            [user?.id || 1, 3, new Date().toISOString()]
          );
          Alert.alert('Nouveau badge!', 'Vous avez obtenu le badge "Champion"!');
        }
      }

      loadBadges();
    } catch (error) {
      console.error('Erreur attribution badges:', error);
    }
  };

  const getDaysRemaining = (dateFinStr: string) => {
    const dateFin = new Date(dateFinStr);
    const now = new Date();
    const diff = dateFin.getTime() - now.getTime();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  };

  const renderChallengeCard = ({ item }: { item: Challenge }) => {
    const daysRemaining = getDaysRemaining(item.date_fin);
    
    return (
      <View style={styles.challengeCard}>
        <View style={styles.challengeHeader}>
          <View style={styles.challengeIcon}>
            <Text style={styles.challengeIconText}>🏆</Text>
          </View>
          <View style={styles.challengeInfo}>
            <Text style={styles.challengeTitle}>{item.titre}</Text>
            <Text style={styles.challengeCreator}>Par {item.createur_pseudo || 'Inconnu'}</Text>
          </View>
        </View>

        <Text style={styles.challengeDescription}>{item.description}</Text>

        <View style={styles.challengeMeta}>
          <View style={styles.metaItem}>
            <Text style={styles.metaLabel}>Participants</Text>
            <Text style={styles.metaValue}>{item.participants_count || 0}</Text>
          </View>
          <View style={styles.metaItem}>
            <Text style={styles.metaLabel}>Temps restant</Text>
            <Text style={styles.metaValue}>{daysRemaining} jours</Text>
          </View>
        </View>

        {item.is_participating ? (
          <TouchableOpacity
            style={[styles.challengeBtn, styles.leaveChallengeBtn]}
            onPress={() => handleLeaveChallenge(item.id)}
          >
            <Text style={styles.leaveBtnText}>Quitter le défi</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={styles.challengeBtn}
            onPress={() => handleJoinChallenge(item.id)}
          >
            <Text style={styles.challengeBtnText}>Rejoindre</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  const renderMyChallengeCard = ({ item }: { item: UserChallenge }) => {
    const daysRemaining = getDaysRemaining(item.date_fin);
    
    return (
      <View style={styles.myChallengeCard}>
        <View style={styles.myChallengeHeader}>
          <Text style={styles.myChallengeTitle}>{item.titre}</Text>
          <Text style={styles.myChallengeDays}>{daysRemaining}j restants</Text>
        </View>

        <Text style={styles.myChallengeDescription} numberOfLines={2}>
          {item.description}
        </Text>

        <View style={styles.progressContainer}>
          <View style={styles.progressBarBg}>
            <View style={[styles.progressBarFill, { width: `${item.progression}%` }]} />
          </View>
          <Text style={styles.progressText}>{item.progression.toFixed(1)}%</Text>
        </View>

        <TouchableOpacity
          style={styles.updateBtn}
          onPress={() => handleUpdateProgress(item.id, item.progression)}
        >
          <Text style={styles.updateBtnText}>Mettre à jour</Text>
        </TouchableOpacity>
      </View>
    );
  };

  const renderBadge = (badge: Badge, obtained: boolean) => (
    <View style={[styles.badgeCard, !obtained && styles.badgeCardLocked]}>
      <View style={[styles.badgeIconContainer, !obtained && styles.badgeIconLocked]}>
        <Text style={styles.badgeIcon}>{obtained ? '🏆' : '🔒'}</Text>
      </View>
      <Text style={[styles.badgeName, !obtained && styles.badgeNameLocked]}>
        {badge.nom}
      </Text>
      <Text style={[styles.badgeDesc, !obtained && styles.badgeDescLocked]}>
        {badge.description}
      </Text>
      {obtained && badge.date_attribue && (
        <Text style={styles.badgeDate}>
          Obtenu le {new Date(badge.date_attribue).toLocaleDateString('fr-FR')}
        </Text>
      )}
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Défis</Text>
        <TouchableOpacity
          style={styles.createBtn}
          onPress={() => setCreateModalVisible(true)}
        >
          <Text style={styles.createBtnText}>+ Créer</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'available' && styles.activeTab]}
          onPress={() => setActiveTab('available')}
        >
          <Text style={[styles.tabText, activeTab === 'available' && styles.activeTabText]}>
            Disponibles
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'myProgress' && styles.activeTab]}
          onPress={() => setActiveTab('myProgress')}
        >
          <Text style={[styles.tabText, activeTab === 'myProgress' && styles.activeTabText]}>
            Ma progression
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'badges' && styles.activeTab]}
          onPress={() => setActiveTab('badges')}
        >
          <Text style={[styles.tabText, activeTab === 'badges' && styles.activeTabText]}>
            Badges ({myBadges.length})
          </Text>
        </TouchableOpacity>
      </View>

      {activeTab === 'available' && (
        <FlatList
          data={challenges}
          renderItem={renderChallengeCard}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Text style={styles.emptyIcon}>🏆</Text>
              <Text style={styles.emptyText}>Aucun défi disponible</Text>
              <Text style={styles.emptySubtext}>Soyez le premier à en créer un!</Text>
            </View>
          }
        />
      )}

      {activeTab === 'myProgress' && (
        <FlatList
          data={myChallenges}
          renderItem={renderMyChallengeCard}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Text style={styles.emptyIcon}>🎯</Text>
              <Text style={styles.emptyText}>Vous ne participez à aucun défi</Text>
              <Text style={styles.emptySubtext}>Rejoignez un défi pour commencer!</Text>
            </View>
          }
        />
      )}

      {activeTab === 'badges' && (
        <ScrollView contentContainerStyle={styles.badgesContent}>
          <Text style={styles.sectionTitle}>Mes badges</Text>
          <View style={styles.badgesGrid}>
            {availableBadges.map((badge) => {
              const obtained = myBadges.find((b) => b.id === badge.id);
              return (
                <View key={badge.id} style={styles.badgeWrapper}>
                  {renderBadge(obtained || badge, !!obtained)}
                </View>
              );
            })}
          </View>
        </ScrollView>
      )}

      <Modal
        visible={createModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setCreateModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Créer un défi</Text>
              <TouchableOpacity onPress={() => setCreateModalVisible(false)}>
                <Text style={styles.closeBtn}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalContent}>
              <Text style={styles.inputLabel}>Titre du défi</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: 30 jours de course"
                placeholderTextColor="#666"
                value={newChallenge.titre}
                onChangeText={(text) => setNewChallenge({ ...newChallenge, titre: text })}
              />

              <Text style={styles.inputLabel}>Description</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Décrivez le défi..."
                placeholderTextColor="#666"
                value={newChallenge.description}
                onChangeText={(text) => setNewChallenge({ ...newChallenge, description: text })}
                multiline
              />

              <Text style={styles.inputLabel}>Durée (jours)</Text>
              <TextInput
                style={styles.input}
                placeholder="30"
                placeholderTextColor="#666"
                value={newChallenge.duree}
                onChangeText={(text) => setNewChallenge({ ...newChallenge, duree: text })}
                keyboardType="number-pad"
              />
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setCreateModalVisible(false)}
              >
                <Text style={styles.cancelBtnText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.submitBtn} onPress={handleCreateChallenge}>
                <Text style={styles.submitBtnText}>Créer</Text>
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
  createBtn: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
  },
  createBtnText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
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
  listContent: {
    padding: 15,
  },
  challengeCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 15,
    padding: 18,
    marginBottom: 15,
  },
  challengeHeader: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  challengeIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  challengeIconText: {
    fontSize: 26,
  },
  challengeInfo: {
    flex: 1,
  },
  challengeTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 4,
  },
  challengeCreator: {
    fontSize: 13,
    color: '#666',
  },
  challengeDescription: {
    fontSize: 15,
    color: '#ccc',
    lineHeight: 22,
    marginBottom: 15,
  },
  challengeMeta: {
    flexDirection: 'row',
    marginBottom: 15,
  },
  metaItem: {
    flex: 1,
  },
  metaLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  metaValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  challengeBtn: {
    backgroundColor: '#007AFF',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  challengeBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  leaveChallengeBtn: {
    backgroundColor: '#2a2a2a',
  },
  leaveBtnText: {
    color: '#ff3b30',
    fontSize: 16,
    fontWeight: '600',
  },
  myChallengeCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 15,
    padding: 18,
    marginBottom: 15,
  },
  myChallengeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  myChallengeTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    flex: 1,
  },
  myChallengeDays: {
    fontSize: 14,
    color: '#007AFF',
    fontWeight: '500',
  },
  myChallengeDescription: {
    fontSize: 14,
    color: '#999',
    marginBottom: 15,
  },
  progressContainer: {
    marginBottom: 15,
  },
  progressBarBg: {
    height: 8,
    backgroundColor: '#2a2a2a',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#007AFF',
  },
  progressText: {
    fontSize: 14,
    color: '#fff',
    fontWeight: '600',
    textAlign: 'right',
  },
  updateBtn: {
    backgroundColor: '#2a2a2a',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  updateBtnText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '500',
  },
  badgesContent: {
    padding: 15,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 20,
  },
  badgesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  badgeWrapper: {
    width: '48%',
    marginBottom: 15,
  },
  badgeCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 15,
    alignItems: 'center',
  },
  badgeCardLocked: {
    opacity: 0.5,
  },
  badgeIconContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  badgeIconLocked: {
    backgroundColor: '#2a2a2a',
  },
  badgeIcon: {
    fontSize: 30,
  },
  badgeName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 5,
    textAlign: 'center',
  },
  badgeNameLocked: {
    color: '#666',
  },
  badgeDesc: {
    fontSize: 12,
    color: '#999',
    textAlign: 'center',
    marginBottom: 5,
  },
  badgeDescLocked: {
    color: '#666',
  },
  badgeDate: {
    fontSize: 11,
    color: '#007AFF',
    textAlign: 'center',
  },
  emptyState: {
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
    maxHeight: '85%',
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
  submitBtn: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#007AFF',
    alignItems: 'center',
  },
  submitBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});