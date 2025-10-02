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
  date_debut: string;
  date_fin: string;
  participants_count?: number;
}

interface Participant {
  id: number;
  pseudo: string;
  progression: number;
}

export default function ChallengeCoachScreen() {
  const { user } = useContext(AuthContext);
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [selectedChallenge, setSelectedChallenge] = useState<Challenge | null>(null);
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [newChallenge, setNewChallenge] = useState({
    titre: '',
    description: '',
    duree: '30',
  });

  useEffect(() => {
    loadCoachChallenges();
  }, []);

  const loadCoachChallenges = () => {
    try {
      const result = db.getAllSync<Challenge>(`
        SELECT 
          d.*,
          (SELECT COUNT(*) FROM participants_defis WHERE defi_id = d.id) as participants_count
        FROM defis d
        WHERE d.createur_id = ${user?.id || 1}
        ORDER BY d.date_debut DESC
      `);
      setChallenges(result);
    } catch (error) {
      console.error('Erreur chargement défis coach:', error);
    }
  };

  const loadParticipants = (challengeId: number) => {
    try {
      const result = db.getAllSync<Participant>(`
        SELECT u.id, u.pseudo, pd.progression
        FROM participants_defis pd
        JOIN utilisateurs u ON pd.utilisateur_id = u.id
        WHERE pd.defi_id = ${challengeId}
        ORDER BY pd.progression DESC
      `);
      setParticipants(result);
    } catch (error) {
      console.error('Erreur chargement participants:', error);
    }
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
      loadCoachChallenges();
    } catch (error) {
      console.error('Erreur création défi:', error);
    }
  };

  const handleDeleteChallenge = (challengeId: number) => {
    Alert.alert(
      'Supprimer le défi',
      'Êtes-vous sûr de vouloir supprimer ce défi ?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: () => {
            try {
              db.runSync(`DELETE FROM defis WHERE id = ?`, [challengeId]);
              db.runSync(`DELETE FROM participants_defis WHERE defi_id = ?`, [challengeId]);
              loadCoachChallenges();
              setSelectedChallenge(null);
            } catch (error) {
              console.error('Erreur suppression défi:', error);
            }
          },
        },
      ]
    );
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
      <TouchableOpacity
        style={styles.challengeCard}
        onPress={() => {
          setSelectedChallenge(item);
          loadParticipants(item.id);
        }}
      >
        <View style={styles.challengeHeader}>
          <Text style={styles.challengeTitle}>{item.titre}</Text>
          <Text style={styles.challengeDays}>{daysRemaining}j restants</Text>
        </View>

        <Text style={styles.challengeDescription} numberOfLines={2}>
          {item.description}
        </Text>

        <View style={styles.challengeMeta}>
          <Text style={styles.metaText}>{item.participants_count || 0} participants</Text>
        </View>

        <TouchableOpacity
          style={styles.deleteBtn}
          onPress={() => handleDeleteChallenge(item.id)}
        >
          <Text style={styles.deleteBtnText}>Supprimer</Text>
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  const renderParticipant = ({ item }: { item: Participant }) => (
    <View style={styles.participantCard}>
      <Text style={styles.participantName}>{item.pseudo}</Text>
      <Text style={styles.participantProgress}>{item.progression}%</Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Mes Défis Coach</Text>
        <TouchableOpacity
          style={styles.createBtn}
          onPress={() => setCreateModalVisible(true)}
        >
          <Text style={styles.createBtnText}>+ Créer</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={challenges}
        renderItem={renderChallengeCard}
        keyExtractor={(item) => item.id.toString()}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>🏆</Text>
            <Text style={styles.emptyText}>Aucun défi créé</Text>
            <Text style={styles.emptySubtext}>Créez votre premier défi!</Text>
          </View>
        }
      />

      {/* Modal détails du défi + participants */}
      <Modal
        visible={!!selectedChallenge}
        animationType="slide"
        onRequestClose={() => setSelectedChallenge(null)}
      >
        <View style={styles.modalContainer}>
          {selectedChallenge && (
            <>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>{selectedChallenge.titre}</Text>
                <TouchableOpacity onPress={() => setSelectedChallenge(null)}>
                  <Text style={styles.closeBtn}>✕</Text>
                </TouchableOpacity>
              </View>
              <Text style={styles.modalDesc}>{selectedChallenge.description}</Text>
              <Text style={styles.sectionTitle}>Participants</Text>
              <FlatList
                data={participants}
                renderItem={renderParticipant}
                keyExtractor={(item) => item.id.toString()}
                contentContainerStyle={styles.listContent}
                ListEmptyComponent={<Text style={styles.emptySubtext}>Aucun participant</Text>}
              />
            </>
          )}
        </View>
      </Modal>

      {/* Modal création */}
      <Modal
        visible={createModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setCreateModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Créer un défi</Text>
            <TextInput
              style={styles.input}
              placeholder="Titre"
              placeholderTextColor="#666"
              value={newChallenge.titre}
              onChangeText={(text) => setNewChallenge({ ...newChallenge, titre: text })}
            />
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Description"
              placeholderTextColor="#666"
              value={newChallenge.description}
              onChangeText={(text) => setNewChallenge({ ...newChallenge, description: text })}
              multiline
            />
            <TextInput
              style={styles.input}
              placeholder="Durée (jours)"
              placeholderTextColor="#666"
              value={newChallenge.duree}
              onChangeText={(text) => setNewChallenge({ ...newChallenge, duree: text })}
              keyboardType="number-pad"
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setCreateModalVisible(false)}
              >
                <Text style={styles.cancelBtnText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.submitBtn}
                onPress={handleCreateChallenge}
              >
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
  container: { flex: 1, backgroundColor: '#000' },
  header: { flexDirection: 'row', justifyContent: 'space-between', padding: 15 },
  title: { fontSize: 22, fontWeight: 'bold', color: '#fff' },
  createBtn: { backgroundColor: '#007AFF', padding: 10, borderRadius: 8 },
  createBtnText: { color: '#fff', fontWeight: '600' },
  listContent: { padding: 15 },
  challengeCard: { backgroundColor: '#1a1a1a', padding: 15, borderRadius: 12, marginBottom: 12 },
  challengeHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  challengeTitle: { color: '#fff', fontSize: 16, fontWeight: '600' },
  challengeDays: { color: '#007AFF', fontWeight: '500' },
  challengeDescription: { color: '#aaa', marginBottom: 10 },
  challengeMeta: { flexDirection: 'row', justifyContent: 'space-between' },
  metaText: { color: '#fff' },
  deleteBtn: { marginTop: 10, backgroundColor: '#2a2a2a', padding: 8, borderRadius: 6 },
  deleteBtnText: { color: '#ff3b30', textAlign: 'center' },
  emptyState: { alignItems: 'center', marginTop: 60 },
  emptyIcon: { fontSize: 50 },
  emptyText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  emptySubtext: { color: '#666' },
  modalContainer: { flex: 1, backgroundColor: '#000', padding: 15 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  modalTitle: { fontSize: 20, fontWeight: 'bold', color: '#fff' },
  modalDesc: { color: '#aaa', marginBottom: 20 },
  sectionTitle: { color: '#fff', fontSize: 18, marginBottom: 10 },
  participantCard: { flexDirection: 'row', justifyContent: 'space-between', padding: 12, backgroundColor: '#1a1a1a', borderRadius: 10, marginBottom: 8 },
  participantName: { color: '#fff', fontWeight: '500' },
  participantProgress: { color: '#007AFF', fontWeight: '600' },
  modalOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.8)' },
  modalBox: { backgroundColor: '#1a1a1a', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20 },
  input: { backgroundColor: '#2a2a2a', color: '#fff', borderRadius: 8, padding: 12, marginBottom: 12 },
  textArea: { height: 80, textAlignVertical: 'top' },
  modalActions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 15 },
  cancelBtn: { backgroundColor: '#2a2a2a', padding: 12, borderRadius: 8, flex: 1, marginRight: 10 },
  cancelBtnText: { color: '#fff', textAlign: 'center' },
  submitBtn: { backgroundColor: '#007AFF', padding: 12, borderRadius: 8, flex: 1 },
  submitBtnText: { color: '#fff', textAlign: 'center', fontWeight: '600' },
  closeBtn: { color: '#666', fontSize: 24 },
});
