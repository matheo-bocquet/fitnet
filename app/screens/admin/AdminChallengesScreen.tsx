import React, { useState, useEffect } from 'react';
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
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { NavigationProp } from '@react-navigation/native';
import db from '../../../db/db';

const { width } = Dimensions.get('window');

interface AdminChallengesScreenProps {
  navigation: NavigationProp<any>;
}

interface Challenge {
  id: number;
  titre: string;
  description: string;
  createur_id: number;
  date_debut: string;
  date_fin: string;
  recompense?: string;
}

interface ChallengeWithStats extends Challenge {
  participants: number;
  createur_pseudo: string;
}

interface ParticipantCount {
  count: number;
}

interface CreatorInfo {
  pseudo: string;
}

export default function AdminChallengesScreen({ navigation }: AdminChallengesScreenProps) {
  const [challenges, setChallenges] = useState<ChallengeWithStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedChallenge, setSelectedChallenge] = useState<ChallengeWithStats | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);

  const [formData, setFormData] = useState({
    titre: '',
    description: '',
    dateDebut: '',
    dateFin: '',
    recompense: '',
  });

  useEffect(() => {
    loadChallenges();
  }, []);

  const loadChallenges = async () => {
    try {
      const result = db.getAllSync<Challenge>(
        `SELECT * FROM defis ORDER BY date_debut DESC`
      );

      const enriched: ChallengeWithStats[] = result.map((challenge) => {
        const participantsResult = db.getAllSync<ParticipantCount>(
          `SELECT COUNT(*) as count FROM participants_defis WHERE defi_id = ?`,
          [challenge.id]
        );
        const participants = participantsResult[0]?.count || 0;

        const creatorResult = db.getAllSync<CreatorInfo>(
          `SELECT pseudo FROM utilisateurs WHERE id = ?`,
          [challenge.createur_id]
        );
        const createur_pseudo = creatorResult[0]?.pseudo || 'Inconnu';

        return {
          ...challenge,
          participants,
          createur_pseudo,
        };
      });

      setChallenges(enriched);
    } catch (error) {
      console.error('Erreur chargement défis:', error);
      Alert.alert('Erreur', 'Impossible de charger les défis');
    } finally {
      setLoading(false);
    }
  };

  const createChallenge = () => {
    if (!formData.titre.trim() || !formData.description.trim()) {
      Alert.alert('Erreur', 'Veuillez remplir tous les champs obligatoires');
      return;
    }

    const now = new Date().toISOString();
    const endDate = new Date();
    endDate.setDate(endDate.getDate() + 30);

    try {
      db.runSync(
        `INSERT INTO defis (titre, description, createur_id, date_debut, date_fin, recompense)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          formData.titre,
          formData.description,
          1,
          formData.dateDebut || now,
          formData.dateFin || endDate.toISOString(),
          formData.recompense || null,
        ]
      );

      Alert.alert('Succès', 'Défi officiel créé avec succès');
      setShowCreateModal(false);
      resetForm();
      loadChallenges();
    } catch (error) {
      console.error('Erreur création défi:', error);
      Alert.alert('Erreur', 'Impossible de créer le défi');
    }
  };

  const updateChallenge = () => {
    if (!selectedChallenge || !formData.titre.trim()) {
      Alert.alert('Erreur', 'Veuillez remplir tous les champs obligatoires');
      return;
    }

    try {
      db.runSync(
        `UPDATE defis SET titre = ?, description = ?, date_fin = ?, recompense = ? WHERE id = ?`,
        [
          formData.titre,
          formData.description,
          formData.dateFin || selectedChallenge.date_fin,
          formData.recompense || null,
          selectedChallenge.id,
        ]
      );

      Alert.alert('Succès', 'Défi modifié avec succès');
      setShowEditModal(false);
      setSelectedChallenge(null);
      resetForm();
      loadChallenges();
    } catch (error) {
      console.error('Erreur modification défi:', error);
      Alert.alert('Erreur', 'Impossible de modifier le défi');
    }
  };

  const deleteChallenge = (challenge: ChallengeWithStats) => {
    Alert.alert(
      'Supprimer le défi',
      `Voulez-vous vraiment supprimer le défi "${challenge.titre}" ?\n\n${challenge.participants} participants seront affectés.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: () => {
            try {
              db.runSync(`DELETE FROM participants_defis WHERE defi_id = ?`, [challenge.id]);
              db.runSync(`DELETE FROM defis WHERE id = ?`, [challenge.id]);
              Alert.alert('Succès', 'Défi supprimé');
              loadChallenges();
            } catch (error) {
              console.error('Erreur suppression défi:', error);
              Alert.alert('Erreur', 'Impossible de supprimer le défi');
            }
          },
        },
      ]
    );
  };

  const openEditModal = (challenge: ChallengeWithStats) => {
    setSelectedChallenge(challenge);
    setFormData({
      titre: challenge.titre,
      description: challenge.description,
      dateDebut: challenge.date_debut,
      dateFin: challenge.date_fin,
      recompense: challenge.recompense || '',
    });
    setShowEditModal(true);
  };

  const resetForm = () => {
    setFormData({
      titre: '',
      description: '',
      dateDebut: '',
      dateFin: '',
      recompense: '',
    });
  };

  const isActive = (challenge: ChallengeWithStats) => {
    const now = new Date();
    const endDate = new Date(challenge.date_fin);
    return endDate >= now;
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#43e97b" />
        <Text style={styles.loadingText}>Chargement des défis...</Text>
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
        <Text style={styles.headerTitle}>Défis officiels</Text>
        <TouchableOpacity style={styles.addButton} onPress={() => setShowCreateModal(true)}>
          <LinearGradient
            colors={['#43e97b', '#38f9d7']}
            style={styles.addButtonGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <Ionicons name="add" size={24} color="#FFFFFF" />
          </LinearGradient>
        </TouchableOpacity>
      </View>

      {/* Stats Cards */}
      <View style={styles.statsContainer}>
        <LinearGradient
          colors={['#667eea15', '#764ba215']}
          style={styles.statCard}
        >
          <View style={[styles.statIconContainer, { backgroundColor: '#667eea' }]}>
            <Ionicons name="trophy" size={20} color="#FFFFFF" />
          </View>
          <Text style={styles.statNumber}>{challenges.length}</Text>
          <Text style={styles.statLabel}>Total défis</Text>
        </LinearGradient>

        <LinearGradient
          colors={['#43e97b15', '#38f9d715']}
          style={styles.statCard}
        >
          <View style={[styles.statIconContainer, { backgroundColor: '#43e97b' }]}>
            <Ionicons name="flash" size={20} color="#FFFFFF" />
          </View>
          <Text style={styles.statNumber}>{challenges.filter((c) => isActive(c)).length}</Text>
          <Text style={styles.statLabel}>Actifs</Text>
        </LinearGradient>

        <LinearGradient
          colors={['#4facfe15', '#00f2fe15']}
          style={styles.statCard}
        >
          <View style={[styles.statIconContainer, { backgroundColor: '#4facfe' }]}>
            <Ionicons name="people" size={20} color="#FFFFFF" />
          </View>
          <Text style={styles.statNumber}>
            {challenges.reduce((sum, c) => sum + c.participants, 0)}
          </Text>
          <Text style={styles.statLabel}>Participants</Text>
        </LinearGradient>
      </View>

      {/* Liste des défis */}
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {challenges.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconContainer}>
              <Ionicons name="trophy-outline" size={64} color="#667eea" />
            </View>
            <Text style={styles.emptyTitle}>Aucun défi officiel</Text>
            <Text style={styles.emptySubtitle}>Créez votre premier défi pour engager la communauté</Text>
            <TouchableOpacity
              style={styles.createFirstButton}
              onPress={() => setShowCreateModal(true)}
            >
              <LinearGradient
                colors={['#43e97b', '#38f9d7']}
                style={styles.createFirstGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              >
                <Ionicons name="add-circle" size={22} color="#FFFFFF" />
                <Text style={styles.createFirstButtonText}>Créer le premier défi</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        ) : (
          challenges.map((challenge) => (
            <View key={challenge.id} style={styles.challengeCard}>
              <View style={styles.challengeHeader}>
                <View style={styles.challengeTitleRow}>
                  <LinearGradient
                    colors={isActive(challenge) ? ['#43e97b', '#38f9d7'] : ['#8F92A1', '#666']}
                    style={styles.challengeIconContainer}
                  >
                    <Ionicons name="trophy" size={22} color="#FFFFFF" />
                  </LinearGradient>
                  <View style={styles.challengeTitleContainer}>
                    <Text style={styles.challengeTitle}>{challenge.titre}</Text>
                    <Text style={styles.challengeCreator}>Par {challenge.createur_pseudo}</Text>
                  </View>
                </View>
                <View
                  style={[
                    styles.statusBadge,
                    { backgroundColor: isActive(challenge) ? '#43e97b20' : '#8F92A120' },
                  ]}
                >
                  <View style={[
                    styles.statusDot,
                    { backgroundColor: isActive(challenge) ? '#43e97b' : '#8F92A1' }
                  ]} />
                  <Text
                    style={[
                      styles.statusText,
                      { color: isActive(challenge) ? '#43e97b' : '#8F92A1' },
                    ]}
                  >
                    {isActive(challenge) ? 'Actif' : 'Terminé'}
                  </Text>
                </View>
              </View>

              <Text style={styles.challengeDescription} numberOfLines={2}>
                {challenge.description}
              </Text>

              <View style={styles.challengeInfo}>
                <View style={styles.infoItem}>
                  <Ionicons name="calendar" size={16} color="#667eea" />
                  <Text style={styles.infoText}>
                    {formatDate(challenge.date_debut)} → {formatDate(challenge.date_fin)}
                  </Text>
                </View>

                <View style={styles.infoItem}>
                  <Ionicons name="people" size={16} color="#4facfe" />
                  <Text style={styles.infoText}>{challenge.participants} participants</Text>
                </View>

                {challenge.recompense && (
                  <View style={styles.infoItem}>
                    <Ionicons name="gift" size={16} color="#fa709a" />
                    <Text style={[styles.infoText, { color: '#fa709a' }]}>
                      {challenge.recompense}
                    </Text>
                  </View>
                )}
              </View>

              <View style={styles.challengeActions}>
                <TouchableOpacity
                  style={styles.actionButton}
                  onPress={() => openEditModal(challenge)}
                >
                  <Ionicons name="create" size={18} color="#667eea" />
                  <Text style={[styles.actionButtonText, { color: '#667eea' }]}>Modifier</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.actionButton, styles.actionButtonDanger]}
                  onPress={() => deleteChallenge(challenge)}
                >
                  <Ionicons name="trash" size={18} color="#f5576c" />
                  <Text style={[styles.actionButtonText, { color: '#f5576c' }]}>Supprimer</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Modal Création/Édition */}
      <Modal
        visible={showCreateModal || showEditModal}
        transparent
        animationType="slide"
        onRequestClose={() => {
          setShowCreateModal(false);
          setShowEditModal(false);
          resetForm();
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <LinearGradient
              colors={['#43e97b', '#38f9d7']}
              style={styles.modalHeader}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              <Text style={styles.modalTitle}>
                {showEditModal ? 'Modifier le défi' : 'Créer un défi officiel'}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  setShowCreateModal(false);
                  setShowEditModal(false);
                  resetForm();
                }}
                style={styles.closeButton}
              >
                <Ionicons name="close" size={28} color="#FFFFFF" />
              </TouchableOpacity>
            </LinearGradient>

            <ScrollView style={styles.modalForm} showsVerticalScrollIndicator={false}>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Titre du défi *</Text>
                <View style={styles.inputContainer}>
                  <Ionicons name="trophy" size={20} color="#667eea" style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="Ex: 30 jours de course"
                    placeholderTextColor="#8F92A1"
                    value={formData.titre}
                    onChangeText={(text) => setFormData({ ...formData, titre: text })}
                  />
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Description *</Text>
                <View style={[styles.inputContainer, styles.textAreaContainer]}>
                  <Ionicons name="document-text" size={20} color="#667eea" style={styles.inputIconTop} />
                  <TextInput
                    style={[styles.input, styles.textArea]}
                    placeholder="Décrivez les objectifs du défi..."
                    placeholderTextColor="#8F92A1"
                    multiline
                    numberOfLines={4}
                    value={formData.description}
                    onChangeText={(text) => setFormData({ ...formData, description: text })}
                    textAlignVertical="top"
                  />
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Récompense (optionnel)</Text>
                <View style={styles.inputContainer}>
                  <Ionicons name="gift" size={20} color="#fa709a" style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="Ex: Badge Champion"
                    placeholderTextColor="#8F92A1"
                    value={formData.recompense}
                    onChangeText={(text) => setFormData({ ...formData, recompense: text })}
                  />
                </View>
              </View>

              <View style={styles.helperCard}>
                <Ionicons name="information-circle" size={20} color="#667eea" />
                <Text style={styles.helperText}>
                  Par défaut, le défi démarrera maintenant et durera 30 jours
                </Text>
              </View>

              <TouchableOpacity 
                style={styles.submitButton} 
                onPress={showEditModal ? updateChallenge : createChallenge}
              >
                <LinearGradient
                  colors={['#43e97b', '#38f9d7']}
                  style={styles.submitGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                >
                  <Ionicons 
                    name={showEditModal ? "checkmark-circle" : "add-circle"} 
                    size={24} 
                    color="#FFFFFF" 
                  />
                  <Text style={styles.submitButtonText}>
                    {showEditModal ? 'Enregistrer' : 'Créer le défi'}
                  </Text>
                </LinearGradient>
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
    paddingHorizontal: 24,
    paddingVertical: 16,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1E1E2D',
    flex: 1,
    textAlign: 'center',
  },
  addButton: {
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#43e97b',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  addButtonGradient: {
    width: 48,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginTop: 16,
    marginBottom: 20,
    gap: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  statIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  statNumber: {
    fontSize: 24,
    fontWeight: '800',
    color: '#1E1E2D',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#8F92A1',
    fontWeight: '600',
  },
  scrollView: {
    flex: 1,
    paddingHorizontal: 24,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
  },
  emptyIconContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#667eea15',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  emptyTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1E1E2D',
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 15,
    color: '#8F92A1',
    textAlign: 'center',
    marginBottom: 32,
    paddingHorizontal: 40,
    lineHeight: 22,
  },
  createFirstButton: {
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#43e97b',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  createFirstGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 28,
    paddingVertical: 16,
    gap: 10,
  },
  createFirstButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  challengeCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  challengeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  challengeTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  challengeIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  challengeTitleContainer: {
    flex: 1,
  },
  challengeTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1E1E2D',
    marginBottom: 2,
  },
  challengeCreator: {
    fontSize: 13,
    color: '#8F92A1',
    fontWeight: '500',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    gap: 6,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
  },
  challengeDescription: {
    fontSize: 15,
    color: '#8F92A1',
    lineHeight: 22,
    marginBottom: 16,
  },
  challengeInfo: {
    gap: 10,
    marginBottom: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#F0F2F5',
  },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  infoText: {
    fontSize: 14,
    color: '#1E1E2D',
    fontWeight: '500',
  },
  challengeActions: {
    flexDirection: 'row',
    gap: 12,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8F9FE',
    padding: 14,
    borderRadius: 12,
    gap: 8,
  },
  actionButtonDanger: {
    backgroundColor: '#f5576c10',
  },
  actionButtonText: {
    fontSize: 14,
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 24,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalForm: {
    padding: 24,
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1E1E2D',
    marginBottom: 10,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FE',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E8EAED',
    paddingHorizontal: 16,
  },
  textAreaContainer: {
    alignItems: 'flex-start',
    paddingTop: 14,
  },
  inputIcon: {
    marginRight: 12,
  },
  inputIconTop: {
    marginRight: 12,
    marginTop: 2,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: '#1E1E2D',
    paddingVertical: 14,
    fontWeight: '500',
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
  },
  helperCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#667eea10',
    padding: 16,
    borderRadius: 14,
    gap: 12,
    marginBottom: 24,
  },
  helperText: {
    flex: 1,
    fontSize: 13,
    color: '#667eea',
    lineHeight: 20,
    fontWeight: '500',
  },
  submitButton: {
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#43e97b',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  submitGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
    gap: 10,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});