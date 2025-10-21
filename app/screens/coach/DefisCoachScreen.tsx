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
  RefreshControl,
  SafeAreaView,
  Dimensions,
} from 'react-native';
import { AuthContext } from '../../contexts/AuthContext';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import db from '../../../db/db';

const { width } = Dimensions.get('window');
const cardWidth = (width - 52) / 2;

interface Defi {
  id: number;
  titre: string;
  description: string;
  date_debut: string;
  date_fin: string;
  recompense?: string;
  nombre_participants?: number;
  taux_completion?: number;
  est_actif?: boolean;
}

interface Participant {
  id: number;
  pseudo: string;
  progression: number;
  date_inscription: string;
}

interface StatsCoach {
  total_defis: number;
  total_participants: number;
  defis_actifs: number;
  taux_completion_moyen: number;
}

export default function DefisCoachScreen() {
  const { user } = useContext(AuthContext);
  const [defis, setDefis] = useState<Defi[]>([]);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [defiSelectionne, setDefiSelectionne] = useState<Defi | null>(null);
  const [modaleCreationVisible, setModaleCreationVisible] = useState(false);
  const [modaleStatsVisible, setModaleStatsVisible] = useState(false);
  const [statsCoach, setStatsCoach] = useState<StatsCoach | null>(null);
  const [enActualisation, setEnActualisation] = useState(false);
  const [filtreStatut, setFiltreStatut] = useState<'tous' | 'actifs' | 'termines'>('tous');
  
  const [nouveauDefi, setNouveauDefi] = useState({
    titre: '',
    description: '',
    duree: '30',
    recompense: '',
  });

  useEffect(() => {
    chargerDefisCoach();
    chargerStatsCoach();
  }, [filtreStatut]);

  const chargerDefisCoach = () => {
    try {
      let requete = `
        SELECT 
          d.*,
          (SELECT COUNT(*) FROM participants_defis WHERE defi_id = d.id) as nombre_participants,
          (SELECT AVG(progression) FROM participants_defis WHERE defi_id = d.id) as taux_completion,
          CASE 
            WHEN datetime(d.date_fin) > datetime('now') THEN 1
            ELSE 0
          END as est_actif
        FROM defis d
        WHERE d.createur_id = ${user?.id || 1}
      `;

      if (filtreStatut === 'actifs') {
        requete += ` AND datetime(d.date_fin) > datetime('now')`;
      } else if (filtreStatut === 'termines') {
        requete += ` AND datetime(d.date_fin) <= datetime('now')`;
      }

      requete += ` ORDER BY d.date_debut DESC`;

      const resultat = db.getAllSync<Defi>(requete);
      setDefis(resultat);
    } catch (erreur) {
      console.error('Erreur chargement défis coach:', erreur);
      Alert.alert('❌ Erreur', 'Impossible de charger les défis');
    }
  };

  const chargerStatsCoach = () => {
    try {
      const stats = db.getFirstSync<StatsCoach>(`
        SELECT 
          COUNT(DISTINCT d.id) as total_defis,
          COUNT(DISTINCT pd.utilisateur_id) as total_participants,
          SUM(CASE WHEN datetime(d.date_fin) > datetime('now') THEN 1 ELSE 0 END) as defis_actifs,
          AVG(pd.progression) as taux_completion_moyen
        FROM defis d
        LEFT JOIN participants_defis pd ON d.id = pd.defi_id
        WHERE d.createur_id = ${user?.id || 1}
      `);
      setStatsCoach(stats || {
        total_defis: 0,
        total_participants: 0,
        defis_actifs: 0,
        taux_completion_moyen: 0
      });
    } catch (erreur) {
      console.error('Erreur chargement stats:', erreur);
    }
  };

  const chargerParticipants = (idDefi: number) => {
    try {
      const resultat = db.getAllSync<Participant>(`
        SELECT 
          u.id, 
          u.pseudo, 
          pd.progression,
          pd.date_inscription
        FROM participants_defis pd
        JOIN utilisateurs u ON pd.utilisateur_id = u.id
        WHERE pd.defi_id = ${idDefi}
        ORDER BY pd.progression DESC
      `);
      setParticipants(resultat);
    } catch (erreur) {
      console.error('Erreur chargement participants:', erreur);
    }
  };

  const validerDonneesDefi = (): boolean => {
    if (!nouveauDefi.titre.trim()) {
      Alert.alert('❌ Erreur', 'Le titre est obligatoire');
      return false;
    }
    if (nouveauDefi.titre.length < 5) {
      Alert.alert('❌ Erreur', 'Le titre doit contenir au moins 5 caractères');
      return false;
    }
    if (!nouveauDefi.description.trim()) {
      Alert.alert('❌ Erreur', 'La description est obligatoire');
      return false;
    }
    if (nouveauDefi.description.length < 20) {
      Alert.alert('❌ Erreur', 'La description doit contenir au moins 20 caractères');
      return false;
    }
    const duree = parseInt(nouveauDefi.duree);
    if (isNaN(duree) || duree < 7 || duree > 365) {
      Alert.alert('❌ Erreur', 'La durée doit être entre 7 et 365 jours');
      return false;
    }
    return true;
  };

  const gererCreationDefi = () => {
    if (!validerDonneesDefi()) {
      return;
    }

    try {
      const dateDebut = new Date().toISOString();
      const dateFin = new Date(Date.now() + parseInt(nouveauDefi.duree) * 24 * 60 * 60 * 1000).toISOString();

      db.runSync(
        `INSERT INTO defis (titre, description, createur_id, date_debut, date_fin, recompense) 
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          nouveauDefi.titre.trim(),
          nouveauDefi.description.trim(),
          user?.id || 1,
          dateDebut,
          dateFin,
          nouveauDefi.recompense.trim() || null
        ]
      );

      const abonnes = db.getAllSync<{id: number}>(`
        SELECT utilisateur_id as id FROM abonnements WHERE abonne_id = ${user?.id || 1}
      `);

      abonnes.forEach((abonne) => {
        db.runSync(
          `INSERT INTO notifications (utilisateur_id, type, message, date, lu)
           VALUES (?, ?, ?, ?, ?)`,
          [
            abonne.id,
            'nouveau_defi',
            `${user?.pseudo || 'Un coach'} a créé un nouveau défi : ${nouveauDefi.titre}`,
            new Date().toISOString(),
            0
          ]
        );
      });

      Alert.alert('✅ Succès', 'Ton défi a été créé avec succès !');
      setModaleCreationVisible(false);
      setNouveauDefi({ titre: '', description: '', duree: '30', recompense: '' });
      chargerDefisCoach();
      chargerStatsCoach();
    } catch (erreur) {
      console.error('Erreur création défi:', erreur);
      Alert.alert('❌ Erreur', 'Impossible de créer le défi');
    }
  };

  const gererSuppressionDefi = (defi: Defi) => {
    if (defi.nombre_participants && defi.nombre_participants > 0) {
      Alert.alert(
        '⚠️ Attention',
        `Ce défi a ${defi.nombre_participants} participant(s). Es-tu sûr de vouloir le supprimer ?`,
        [
          { text: 'Annuler', style: 'cancel' },
          {
            text: 'Supprimer',
            style: 'destructive',
            onPress: () => supprimerDefi(defi.id),
          },
        ]
      );
    } else {
      Alert.alert(
        'Supprimer le défi',
        'Es-tu sûr de vouloir supprimer ce défi ?',
        [
          { text: 'Annuler', style: 'cancel' },
          {
            text: 'Supprimer',
            style: 'destructive',
            onPress: () => supprimerDefi(defi.id),
          },
        ]
      );
    }
  };

  const supprimerDefi = (idDefi: number) => {
    try {
      db.runSync(`DELETE FROM participants_defis WHERE defi_id = ?`, [idDefi]);
      db.runSync(`DELETE FROM defis WHERE id = ?`, [idDefi]);
      chargerDefisCoach();
      chargerStatsCoach();
      setDefiSelectionne(null);
      Alert.alert('✅ Succès', 'Défi supprimé');
    } catch (erreur) {
      console.error('Erreur suppression défi:', erreur);
      Alert.alert('❌ Erreur', 'Impossible de supprimer le défi');
    }
  };

  const surActualisation = async () => {
    setEnActualisation(true);
    await chargerDefisCoach();
    await chargerStatsCoach();
    setEnActualisation(false);
  };

  const obtenirJoursRestants = (dateFinStr: string) => {
    const dateFin = new Date(dateFinStr);
    const maintenant = new Date();
    const diff = dateFin.getTime() - maintenant.getTime();
    const jours = Math.ceil(diff / (1000 * 60 * 60 * 24));
    return jours;
  };

  const obtenirBadgeStatut = (defi: Defi) => {
    const jours = obtenirJoursRestants(defi.date_fin);
    if (jours < 0) return { texte: 'Terminé', couleur: '#8F92A1' };
    if (jours <= 7) return { texte: 'Fin proche', couleur: '#FF6B9D' };
    return { texte: 'En cours', couleur: '#43e97b' };
  };

  const renduCarteDefi = ({ item, index }: { item: Defi; index: number }) => {
    const joursRestants = obtenirJoursRestants(item.date_fin);
    const statut = obtenirBadgeStatut(item);
    const tauxCompletion = item.taux_completion || 0;
    const couleurs = [
      ['#667eea', '#764ba2'],
      ['#f093fb', '#f5576c'],
      ['#4facfe', '#00f2fe'],
      ['#43e97b', '#38f9d7'],
      ['#fa709a', '#fee140']
    ];
    const gradient = couleurs[index % couleurs.length];

    return (
      <TouchableOpacity
        style={styles.carteDefi}
        onPress={() => {
          setDefiSelectionne(item);
          chargerParticipants(item.id);
        }}
        activeOpacity={0.8}
      >
        <LinearGradient colors={gradient} style={styles.enteteCarteDefi}>
          <View style={styles.conteneurIconeDefi}>
            <Ionicons name="trophy" size={32} color="#FFFFFF" />
          </View>
          <View style={[styles.badgeStatut, { backgroundColor: statut.couleur }]}>
            <Text style={styles.texteStatut}>{statut.texte}</Text>
          </View>
        </LinearGradient>

        <View style={styles.contenuCarteDefi}>
          <Text style={styles.titreDefi} numberOfLines={2}>{item.titre}</Text>
          <Text style={styles.descriptionDefi} numberOfLines={2}>
            {item.description}
          </Text>

          {item.recompense && (
            <View style={styles.conteneurRecompense}>
              <Ionicons name="gift" size={16} color="#FFD700" />
              <Text style={styles.texteRecompense}>{item.recompense}</Text>
            </View>
          )}

          <View style={styles.metaDefi}>
            <View style={styles.elementMeta}>
              <Ionicons name="people" size={16} color="#667eea" />
              <Text style={styles.texteMeta}>{item.nombre_participants || 0}</Text>
            </View>
            <View style={styles.elementMeta}>
              <Ionicons name="time-outline" size={16} color="#667eea" />
              <Text style={styles.texteMeta}>
                {joursRestants > 0 ? `${joursRestants}j` : 'Fini'}
              </Text>
            </View>
          </View>

          <View style={styles.statistiquesDefi}>
            <View style={styles.enTeteProgression}>
              <Text style={styles.labelStat}>Progression moyenne</Text>
              <Text style={styles.valeurProgression}>{Math.round(tauxCompletion)}%</Text>
            </View>
            <View style={styles.barreProgression}>
              <LinearGradient
                colors={gradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={[styles.remplissageProgression, { width: `${Math.min(Math.round(tauxCompletion), 100)}%` }]}
              />
            </View>
          </View>

          <View style={styles.actionsCarteDefi}>
            <TouchableOpacity
              style={styles.boutonAction}
              onPress={() => {
                setDefiSelectionne(item);
                chargerParticipants(item.id);
              }}
            >
              <Ionicons name="people" size={18} color="#667eea" />
              <Text style={styles.texteAction}>Participants</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.boutonAction, styles.boutonSupprimer]}
              onPress={() => gererSuppressionDefi(item)}
            >
              <Ionicons name="trash-outline" size={18} color="#FF6B9D" />
              <Text style={styles.texteSupprimer}>Supprimer</Text>
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renduParticipant = ({ item, index }: { item: Participant; index: number }) => {
    const medailles = ['🥇', '🥈', '🥉'];
    const dateInscription = new Date(item.date_inscription);
    const joursDepuisInscription = Math.floor((Date.now() - dateInscription.getTime()) / (1000 * 60 * 60 * 24));

    return (
      <View style={styles.carteParticipant}>
        <View style={styles.infoParticipant}>
          <View style={[
            styles.rangParticipant,
            index < 3 && styles.rangParticipantTop
          ]}>
            <Text style={styles.texteRang}>
              {index < 3 ? medailles[index] : `#${index + 1}`}
            </Text>
          </View>
          <View style={styles.detailsParticipant}>
            <Text style={styles.nomParticipant}>{item.pseudo}</Text>
            <Text style={styles.metaParticipant}>
              Inscrit il y a {joursDepuisInscription}j
            </Text>
          </View>
        </View>
        <View style={styles.conteneurProgressionParticipant}>
          <Text style={styles.progressionParticipant}>{Math.round(item.progression)}%</Text>
          <View style={styles.miniBarreProgression}>
            <LinearGradient
              colors={['#667eea', '#764ba2']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={[styles.miniRemplissageProgression, { width: `${Math.min(item.progression, 100)}%` }]}
            />
          </View>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.conteneur}>
      <View style={styles.enTete}>
        <View>
          <Text style={styles.titre}>Mes Défis Coach</Text>
          <Text style={styles.sousTitre}>Gérez vos défis communautaires 🏆</Text>
        </View>
        <View style={styles.actionsEntete}>
          <TouchableOpacity
            style={styles.boutonStats}
            onPress={() => setModaleStatsVisible(true)}
          >
            <Ionicons name="analytics-outline" size={20} color="#667eea" />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setModaleCreationVisible(true)}>
            <LinearGradient colors={['#667eea', '#764ba2']} style={styles.boutonCreer}>
              <Ionicons name="add-circle" size={20} color="#FFFFFF" />
              <Text style={styles.texteCreer}>Créer</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.conteneurFiltres}>
        {(['tous', 'actifs', 'termines'] as const).map((filtre) => (
          <TouchableOpacity
            key={filtre}
            style={[styles.boutonFiltre, filtreStatut === filtre && styles.boutonFiltreActif]}
            onPress={() => setFiltreStatut(filtre)}
          >
            <Text style={[styles.texteFiltre, filtreStatut === filtre && styles.texteFiltreActif]}>
              {filtre === 'tous' ? 'Tous' : filtre === 'actifs' ? 'En cours' : 'Terminés'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <FlatList
        data={defis}
        renderItem={renduCarteDefi}
        keyExtractor={(item) => item.id.toString()}
        contentContainerStyle={styles.contenuListe}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={enActualisation} onRefresh={surActualisation} tintColor="#667eea" />
        }
        ListEmptyComponent={
          <View style={styles.etatVide}>
            <View style={styles.conteneurIconeVide}>
              <Ionicons name="trophy-outline" size={64} color="#667eea" />
            </View>
            <Text style={styles.texteVide}>
              {filtreStatut === 'actifs' ? 'Aucun défi actif' :
               filtreStatut === 'termines' ? 'Aucun défi terminé' :
               'Aucun défi créé'}
            </Text>
            <Text style={styles.sousTexteVide}>
              {filtreStatut === 'tous' && 'Créez votre premier défi pour motiver votre communauté !'}
            </Text>
          </View>
        }
      />

      {/* Modale Statistiques */}
      <Modal
        visible={modaleStatsVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModaleStatsVisible(false)}
      >
        <View style={styles.surCoucheModale}>
          <View style={styles.boiteModaleStats}>
            <View style={styles.enteteModale}>
              <Text style={styles.titreModale}>Statistiques Coach</Text>
              <TouchableOpacity onPress={() => setModaleStatsVisible(false)}>
                <Text style={styles.boutonFermer}>✕</Text>
              </TouchableOpacity>
            </View>
            
            {statsCoach && (
              <View style={styles.grilleStats}>
                <LinearGradient colors={['#667eea', '#764ba2']} style={styles.carteStatistique}>
                  <View style={styles.iconeStatContainer}>
                    <Ionicons name="trophy" size={28} color="#FFFFFF" />
                  </View>
                  <Text style={styles.valeurStat}>{statsCoach.total_defis}</Text>
                  <Text style={styles.labelStatistique}>Défis créés</Text>
                </LinearGradient>

                <LinearGradient colors={['#f093fb', '#f5576c']} style={styles.carteStatistique}>
                  <View style={styles.iconeStatContainer}>
                    <Ionicons name="flame" size={28} color="#FFFFFF" />
                  </View>
                  <Text style={styles.valeurStat}>{statsCoach.defis_actifs}</Text>
                  <Text style={styles.labelStatistique}>Défis actifs</Text>
                </LinearGradient>

                <LinearGradient colors={['#4facfe', '#00f2fe']} style={styles.carteStatistique}>
                  <View style={styles.iconeStatContainer}>
                    <Ionicons name="people" size={28} color="#FFFFFF" />
                  </View>
                  <Text style={styles.valeurStat}>{statsCoach.total_participants}</Text>
                  <Text style={styles.labelStatistique}>Participants totaux</Text>
                </LinearGradient>

                <LinearGradient colors={['#43e97b', '#38f9d7']} style={styles.carteStatistique}>
                  <View style={styles.iconeStatContainer}>
                    <Ionicons name="checkmark-circle" size={28} color="#FFFFFF" />
                  </View>
                  <Text style={styles.valeurStat}>
                    {Math.round(statsCoach.taux_completion_moyen || 0)}%
                  </Text>
                  <Text style={styles.labelStatistique}>Taux complétion</Text>
                </LinearGradient>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* Modale Détails Défi */}
      <Modal
        visible={!!defiSelectionne}
        animationType="slide"
        onRequestClose={() => setDefiSelectionne(null)}
      >
        <SafeAreaView style={styles.conteneurModaleDetails}>
          {defiSelectionne && (
            <>
              <View style={styles.enteteDetails}>
                <View style={styles.conteneurTitreDetails}>
                  <View style={styles.iconeRetour}>
                    <TouchableOpacity onPress={() => setDefiSelectionne(null)}>
                      <Ionicons name="arrow-back" size={24} color="#1E1E2D" />
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.titreDetails} numberOfLines={2}>
                    {defiSelectionne.titre}
                  </Text>
                </View>
              </View>
              
              <ScrollView style={styles.contenuDetails} showsVerticalScrollIndicator={false}>
                <View style={styles.carteDescription}>
                  <Text style={styles.labelSection}>📝 Description</Text>
                  <Text style={styles.descriptionDetails}>{defiSelectionne.description}</Text>
                </View>
                
                {defiSelectionne.recompense && (
                  <View style={styles.recompenseDetails}>
                    <Text style={styles.labelRecompense}>🏆 Récompense</Text>
                    <Text style={styles.texteRecompenseDetails}>{defiSelectionne.recompense}</Text>
                  </View>
                )}

                <View style={styles.statsDetails}>
                  <View style={styles.elementStatDetails}>
                    <Ionicons name="calendar-outline" size={20} color="#667eea" />
                    <View style={styles.infoStatDetails}>
                      <Text style={styles.labelStatDetails}>Date fin</Text>
                      <Text style={styles.valeurStatDetails}>
                        {new Date(defiSelectionne.date_fin).toLocaleDateString('fr-FR', {
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric'
                        })}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.elementStatDetails}>
                    <Ionicons name="time-outline" size={20} color="#667eea" />
                    <View style={styles.infoStatDetails}>
                      <Text style={styles.labelStatDetails}>Jours restants</Text>
                      <Text style={styles.valeurStatDetails}>
                        {Math.max(0, obtenirJoursRestants(defiSelectionne.date_fin))} jours
                      </Text>
                    </View>
                  </View>
                </View>

                <Text style={styles.titreSection}>
                  Participants ({participants.length})
                </Text>
                
                {participants.length === 0 ? (
                  <View style={styles.participantsVides}>
                    <View style={styles.iconeVidesContainer}>
                      <Ionicons name="people-outline" size={48} color="#8F92A1" />
                    </View>
                    <Text style={styles.texteVidesParticipants}>Aucun participant</Text>
                    <Text style={styles.sousTexteVidesParticipants}>
                      Partage ton défi pour attirer des participants
                    </Text>
                  </View>
                ) : (
                  <FlatList
                    data={participants}
                    renderItem={renduParticipant}
                    keyExtractor={(item) => item.id.toString()}
                    scrollEnabled={false}
                  />
                )}

                <View style={{ height: 40 }} />
              </ScrollView>
            </>
          )}
        </SafeAreaView>
      </Modal>

      {/* Modale Création */}
      <Modal
        visible={modaleCreationVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModaleCreationVisible(false)}
      >
        <View style={styles.surCoucheModale}>
          <View style={styles.boiteModale}>
            <View style={styles.enteteModale}>
              <Text style={styles.titreModale}>Créer un défi</Text>
              <TouchableOpacity onPress={() => setModaleCreationVisible(false)}>
                <Text style={styles.boutonFermer}>✕</Text>
              </TouchableOpacity>
            </View>
            
            <ScrollView style={styles.contenuModale} showsVerticalScrollIndicator={false}>
              <Text style={styles.labelSaisie}>Titre du défi</Text>
              <TextInput
                style={styles.champSaisie}
                placeholder="Ex: 30 jours de course"
                placeholderTextColor="#8F92A1"
                value={nouveauDefi.titre}
                onChangeText={(text) => setNouveauDefi({ ...nouveauDefi, titre: text })}
                maxLength={100}
              />
              
              <Text style={styles.labelSaisie}>Description complète</Text>
              <TextInput
                style={[styles.champSaisie, styles.zoneTexte]}
                placeholder="Décris le défi en détail..."
                placeholderTextColor="#8F92A1"
                value={nouveauDefi.description}
                onChangeText={(text) => setNouveauDefi({ ...nouveauDefi, description: text })}
                multiline
                maxLength={500}
              />
              
              <Text style={styles.labelSaisie}>Durée (en jours)</Text>
              <TextInput
                style={styles.champSaisie}
                placeholder="Entre 7 et 365 jours"
                placeholderTextColor="#8F92A1"
                value={nouveauDefi.duree}
                onChangeText={(text) => setNouveauDefi({ ...nouveauDefi, duree: text.replace(/[^0-9]/g, '') })}
                keyboardType="number-pad"
                maxLength={3}
              />

              <Text style={styles.labelSaisie}>Récompense (optionnel)</Text>
              <TextInput
                style={styles.champSaisie}
                placeholder="Ex: Badge Champion"
                placeholderTextColor="#8F92A1"
                value={nouveauDefi.recompense}
                onChangeText={(text) => setNouveauDefi({ ...nouveauDefi, recompense: text })}
                maxLength={100}
              />
            </ScrollView>

            <View style={styles.actionsModale}>
              <TouchableOpacity
                style={styles.boutonAnnuler}
                onPress={() => {
                  setModaleCreationVisible(false);
                  setNouveauDefi({ titre: '', description: '', duree: '30', recompense: '' });
                }}
              >
                <Text style={styles.texteBoutonAnnuler}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={gererCreationDefi}>
                <LinearGradient colors={['#667eea', '#764ba2']} style={styles.boutonSoumettre}>
                  <Text style={styles.texteBoutonSoumettre}>Créer le défi</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  conteneur: {
    flex: 1,
    backgroundColor: '#F8F9FE',
  },
  enTete: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 20,
    backgroundColor: '#FFFFFF',
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 5,
  },
  titre: {
    fontSize: 28,
    fontWeight: '800',
    color: '#1E1E2D',
    marginBottom: 4,
  },
  sousTitre: {
    fontSize: 14,
    color: '#8F92A1',
    fontWeight: '500',
  },
  actionsEntete: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  boutonStats: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F0F2FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  boutonCreer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 16,
    shadowColor: '#667eea',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  texteCreer: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
  conteneurFiltres: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 10,
  },
  boutonFiltre: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#E8EAED',
  },
  boutonFiltreActif: {
    backgroundColor: '#F0F2FF',
    borderColor: '#667eea',
  },
  texteFiltre: {
    color: '#8F92A1',
    fontWeight: '600',
    fontSize: 14,
  },
  texteFiltreActif: {
    color: '#667eea',
    fontWeight: '700',
  },
  contenuListe: {
    padding: 20,
  },
  carteDefi: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    marginBottom: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 8,
  },
  enteteCarteDefi: {
    height: 120,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  conteneurIconeDefi: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255,255,255,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgeStatut: {
    position: 'absolute',
    top: 16,
    right: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  texteStatut: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  contenuCarteDefi: {
    padding: 20,
  },
  titreDefi: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1E1E2D',
    marginBottom: 8,
  },
  descriptionDefi: {
    fontSize: 15,
    color: '#8F92A1',
    lineHeight: 22,
    marginBottom: 16,
    fontWeight: '500',
  },
  conteneurRecompense: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF8E1',
    padding: 12,
    borderRadius: 12,
    marginBottom: 16,
    gap: 8,
    borderWidth: 1,
    borderColor: '#FFE082',
  },
  texteRecompense: {
    color: '#F57C00',
    fontWeight: '600',
    flex: 1,
    fontSize: 14,
  },
  metaDefi: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  elementMeta: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FE',
    padding: 12,
    borderRadius: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: '#E8EAED',
  },
  texteMeta: {
    fontSize: 13,
    color: '#1E1E2D',
    fontWeight: '600',
    flex: 1,
  },
  statistiquesDefi: {
    marginBottom: 16,
  },
  enTeteProgression: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  labelStat: {
    fontSize: 13,
    color: '#8F92A1',
    fontWeight: '600',
  },
  barreProgression: {
    height: 8,
    backgroundColor: '#F0F2FF',
    borderRadius: 4,
    overflow: 'hidden',
  },
  remplissageProgression: {
    height: '100%',
    borderRadius: 4,
  },
  valeurProgression: {
    fontSize: 16,
    fontWeight: '700',
    color: '#667eea',
  },
  actionsCarteDefi: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  boutonAction: {
    flex: 1,
    backgroundColor: '#F0F2FF',
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  texteAction: {
    color: '#667eea',
    fontWeight: '700',
    fontSize: 14,
  },
  boutonSupprimer: {
    backgroundColor: '#FFE8F0',
  },
  texteSupprimer: {
    color: '#FF6B9D',
    fontWeight: '700',
    fontSize: 14,
  },
  etatVide: {
    alignItems: 'center',
    marginTop: 80,
    paddingHorizontal: 40,
  },
  conteneurIconeVide: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#F0F2FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  texteVide: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1E1E2D',
    marginBottom: 8,
    textAlign: 'center',
  },
  sousTexteVide: {
    fontSize: 15,
    color: '#8F92A1',
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 22,
  },
  surCoucheModale: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  boiteModaleStats: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 24,
    maxHeight: '70%',
  },
  grilleStats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 20,
  },
  carteStatistique: {
    width: cardWidth,
    padding: 20,
    borderRadius: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 6,
  },
  iconeStatContainer: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.25)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  valeurStat: {
    fontSize: 32,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 6,
  },
  labelStatistique: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.95)',
    textAlign: 'center',
    fontWeight: '600',
  },
  conteneurModaleDetails: {
    flex: 1,
    backgroundColor: '#F8F9FE',
  },
  enteteDetails: {
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 20,
    backgroundColor: '#FFFFFF',
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 5,
  },
  conteneurTitreDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  iconeRetour: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F8F9FE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  titreDetails: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1E1E2D',
    flex: 1,
  },
  contenuDetails: {
    flex: 1,
    padding: 20,
  },
  carteDescription: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    borderRadius: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  labelSection: {
    fontSize: 15,
    fontWeight: '700',
    color: '#667eea',
    marginBottom: 12,
  },
  descriptionDetails: {
    fontSize: 15,
    color: '#1E1E2D',
    lineHeight: 22,
    fontWeight: '500',
  },
  recompenseDetails: {
    backgroundColor: '#FFF8E1',
    padding: 20,
    borderRadius: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#FFE082',
  },
  labelRecompense: {
    color: '#F57C00',
    fontWeight: '700',
    marginBottom: 8,
    fontSize: 15,
  },
  texteRecompenseDetails: {
    color: '#1E1E2D',
    fontSize: 16,
    fontWeight: '600',
  },
  statsDetails: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
  },
  elementStatDetails: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 20,
    alignItems: 'center',
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  infoStatDetails: {
    flex: 1,
  },
  labelStatDetails: {
    fontSize: 12,
    color: '#8F92A1',
    marginBottom: 4,
    fontWeight: '600',
  },
  valeurStatDetails: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1E1E2D',
  },
  titreSection: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1E1E2D',
    marginBottom: 16,
    marginTop: 8,
  },
  participantsVides: {
    padding: 60,
    alignItems: 'center',
  },
  iconeVidesContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#F8F9FE',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  texteVidesParticipants: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1E1E2D',
    marginBottom: 8,
  },
  sousTexteVidesParticipants: {
    fontSize: 14,
    color: '#8F92A1',
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 20,
  },
  carteParticipant: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  infoParticipant: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  rangParticipant: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F8F9FE',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    borderWidth: 2,
    borderColor: '#E8EAED',
  },
  rangParticipantTop: {
    backgroundColor: '#FFF8E1',
    borderColor: '#FFD700',
  },
  texteRang: {
    fontSize: 20,
  },
  detailsParticipant: {
    flex: 1,
  },
  nomParticipant: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E1E2D',
    marginBottom: 4,
  },
  metaParticipant: {
    fontSize: 12,
    color: '#8F92A1',
    fontWeight: '500',
  },
  conteneurProgressionParticipant: {
    alignItems: 'flex-end',
  },
  progressionParticipant: {
    fontSize: 18,
    fontWeight: '700',
    color: '#667eea',
    marginBottom: 6,
  },
  miniBarreProgression: {
    width: 80,
    height: 6,
    backgroundColor: '#F0F2FF',
    borderRadius: 3,
    overflow: 'hidden',
  },
  miniRemplissageProgression: {
    height: '100%',
    borderRadius: 3,
  },
  boiteModale: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '85%',
  },
  enteteModale: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E8EAED',
  },
  titreModale: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1E1E2D',
  },
  boutonFermer: {
    fontSize: 30,
    color: '#8F92A1',
    fontWeight: '300',
  },
  contenuModale: {
    padding: 20,
  },
  labelSaisie: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1E1E2D',
    marginBottom: 8,
    marginTop: 4,
  },
  champSaisie: {
    backgroundColor: '#F8F9FE',
    color: '#1E1E2D',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    fontSize: 15,
    fontWeight: '500',
    borderWidth: 1,
    borderColor: '#E8EAED',
  },
  zoneTexte: {
    height: 100,
    textAlignVertical: 'top',
  },
  actionsModale: {
    flexDirection: 'row',
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#E8EAED',
    gap: 12,
  },
  boutonAnnuler: {
    flex: 1,
    padding: 16,
    borderRadius: 16,
    backgroundColor: '#F8F9FE',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E8EAED',
  },
  texteBoutonAnnuler: {
    color: '#8F92A1',
    fontSize: 16,
    fontWeight: '700',
  },
  boutonSoumettre: {
    flex: 1,
    padding: 16,
    borderRadius: 16,
    alignItems: 'center',
    shadowColor: '#667eea',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  texteBoutonSoumettre: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});