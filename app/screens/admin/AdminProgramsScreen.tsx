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

interface Programme {
  id: number;
  coach_id: number;
  pseudo_coach: string;
  titre: string;
  description: string;
  duree: string;
  niveau: string;
  categorie: string;
  objectifs: string;
  date_creation: string;
  nombre_participants: number;
  note_moyenne: number;
  coach_verifie: number;
}

interface StatsProgrammes {
  total_programmes: number;
  total_participants: number;
  programmes_actifs: number;
  note_moyenne_globale: number;
  top_categorie: string;
}

interface Coach {
  id: number;
  pseudo: string;
  nombre_programmes: number;
  note_moyenne: number;
}

export default function AdminProgramsScreen() {
  const { user } = useContext(AuthContext);
  const [programmes, setProgrammes] = useState<Programme[]>([]);
  const [programmeSelectionne, setProgrammeSelectionne] = useState<Programme | null>(null);
  const [stats, setStats] = useState<StatsProgrammes | null>(null);
  const [topCoaches, setTopCoaches] = useState<Coach[]>([]);
  const [modaleDetailsVisible, setModaleDetailsVisible] = useState(false);
  const [modaleStatsVisible, setModaleStatsVisible] = useState(false);
  const [enActualisation, setEnActualisation] = useState(false);
  const [filtreCategorie, setFiltreCategorie] = useState<string>('Tous');
  const [rechercheTexte, setRechercheTexte] = useState('');

  const categories = ['Tous', 'Musculation', 'Cardio', 'Course', 'Yoga', 'CrossFit', 'Boxe', 'Natation', 'Cyclisme'];

  useEffect(() => {
    chargerProgrammes();
    chargerStats();
    chargerTopCoaches();
  }, [filtreCategorie]);

  const chargerProgrammes = () => {
    try {
      let requete = `
        SELECT 
          p.*,
          u.pseudo as pseudo_coach,
          u.verifie as coach_verifie,
          (SELECT COUNT(*) FROM participants_programmes WHERE programme_id = p.id AND statut = 'actif') as nombre_participants,
          (SELECT AVG(note) FROM avis_programmes WHERE programme_id = p.id) as note_moyenne
        FROM programmes p
        JOIN utilisateurs u ON p.coach_id = u.id
      `;

      const conditions = [];
      if (filtreCategorie !== 'Tous') {
        conditions.push(`p.categorie = '${filtreCategorie}'`);
      }

      if (conditions.length > 0) {
        requete += ` WHERE ${conditions.join(' AND ')}`;
      }

      requete += ` ORDER BY p.date_creation DESC`;

      const resultat = db.getAllSync<Programme>(requete);
      setProgrammes(resultat);
    } catch (erreur) {
      console.error('Erreur chargement programmes:', erreur);
      Alert.alert('❌ Erreur', 'Impossible de charger les programmes');
    }
  };

  const chargerStats = () => {
    try {
      const statsResult = db.getFirstSync<any>(`
        SELECT 
          COUNT(DISTINCT p.id) as total_programmes,
          COUNT(DISTINCT pp.utilisateur_id) as total_participants,
          COUNT(DISTINCT CASE WHEN pp.statut = 'actif' THEN p.id END) as programmes_actifs,
          AVG(ap.note) as note_moyenne_globale
        FROM programmes p
        LEFT JOIN participants_programmes pp ON p.id = pp.programme_id
        LEFT JOIN avis_programmes ap ON p.id = ap.programme_id
      `);

      const topCatResult = db.getFirstSync<any>(`
        SELECT categorie as top_categorie, COUNT(*) as count
        FROM programmes
        GROUP BY categorie
        ORDER BY count DESC
        LIMIT 1
      `);

      setStats({
        total_programmes: statsResult?.total_programmes || 0,
        total_participants: statsResult?.total_participants || 0,
        programmes_actifs: statsResult?.programmes_actifs || 0,
        note_moyenne_globale: statsResult?.note_moyenne_globale || 0,
        top_categorie: topCatResult?.top_categorie || 'N/A',
      });
    } catch (erreur) {
      console.error('Erreur chargement stats:', erreur);
    }
  };

  const chargerTopCoaches = () => {
    try {
      const resultat = db.getAllSync<Coach>(`
        SELECT 
          u.id,
          u.pseudo,
          COUNT(DISTINCT p.id) as nombre_programmes,
          AVG(ap.note) as note_moyenne
        FROM utilisateurs u
        JOIN programmes p ON u.id = p.coach_id
        LEFT JOIN avis_programmes ap ON p.id = ap.programme_id
        WHERE u.role = 'coach' OR u.role = 'admin'
        GROUP BY u.id
        ORDER BY nombre_programmes DESC
        LIMIT 5
      `);
      setTopCoaches(resultat);
    } catch (erreur) {
      console.error('Erreur chargement top coaches:', erreur);
    }
  };

  const gererSuppression = (programme: Programme) => {
    Alert.alert(
      '⚠️ Supprimer le programme',
      `Es-tu sûr de vouloir supprimer "${programme.titre}" ?\nCette action supprimera aussi les ${programme.nombre_participants} inscriptions.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: () => supprimerProgramme(programme.id),
        },
      ]
    );
  };

  const supprimerProgramme = (idProgramme: number) => {
    try {
      db.runSync(`DELETE FROM participants_programmes WHERE programme_id = ?`, [idProgramme]);
      db.runSync(`DELETE FROM avis_programmes WHERE programme_id = ?`, [idProgramme]);
      db.runSync(`DELETE FROM seances WHERE programme_id = ?`, [idProgramme]);
      db.runSync(`DELETE FROM programmes WHERE id = ?`, [idProgramme]);
      
      Alert.alert('✅ Succès', 'Programme supprimé');
      chargerProgrammes();
      chargerStats();
      chargerTopCoaches();
      setModaleDetailsVisible(false);
      setProgrammeSelectionne(null);
    } catch (erreur) {
      console.error('Erreur suppression programme:', erreur);
      Alert.alert('❌ Erreur', 'Impossible de supprimer le programme');
    }
  };

  const surActualisation = async () => {
    setEnActualisation(true);
    await chargerProgrammes();
    await chargerStats();
    await chargerTopCoaches();
    setEnActualisation(false);
  };

  const obtenirProgrammesFiltres = () => {
    let resultat = programmes;

    if (rechercheTexte.trim()) {
      const recherche = rechercheTexte.toLowerCase();
      resultat = resultat.filter(p => 
        p.titre.toLowerCase().includes(recherche) ||
        p.description.toLowerCase().includes(recherche) ||
        p.pseudo_coach.toLowerCase().includes(recherche)
      );
    }

    return resultat;
  };

  const renduProgramme = ({ item, index }: { item: Programme; index: number }) => {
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
        style={styles.carteProgramme}
        onPress={() => {
          setProgrammeSelectionne(item);
          setModaleDetailsVisible(true);
        }}
        activeOpacity={0.8}
      >
        <View style={styles.decorationCarte} />
        
        <View style={styles.enteteProgramme}>
          <View style={styles.badgeCategorie}>
            <Ionicons name="barbell" size={14} color="#FFFFFF" />
            <Text style={styles.texteCategorie}>{item.categorie}</Text>
          </View>
          {item.note_moyenne > 0 && (
            <View style={styles.badgeNote}>
              <Ionicons name="star" size={14} color="#FFC371" />
              <Text style={styles.texteNote}>{item.note_moyenne.toFixed(1)}</Text>
            </View>
          )}
        </View>

        <Text style={styles.titreProgramme} numberOfLines={2}>{item.titre}</Text>
        
        <View style={styles.infoCoach}>
          <View style={styles.avatarCoach}>
            <Text style={styles.texteAvatarCoach}>
              {item.pseudo_coach[0].toUpperCase()}
            </Text>
          </View>
          <View style={styles.detailsCoach}>
            <Text style={styles.nomCoach} numberOfLines={1}>{item.pseudo_coach}</Text>
            {item.coach_verifie === 1 && (
              <View style={styles.badgeVerifie}>
                <Ionicons name="checkmark-circle" size={14} color="#12D8FA" />
                <Text style={styles.texteVerifie}>Vérifié</Text>
              </View>
            )}
          </View>
        </View>

        <Text style={styles.descriptionProgramme} numberOfLines={2}>
          {item.description}
        </Text>

        <View style={styles.metaProgramme}>
          <View style={styles.elementMeta}>
            <Ionicons name="time-outline" size={14} color="#8F92A1" />
            <Text style={styles.texteMeta}>{item.duree}</Text>
          </View>
          <View style={styles.elementMeta}>
            <Ionicons name="trending-up" size={14} color="#8F92A1" />
            <Text style={styles.texteMeta}>{item.niveau}</Text>
          </View>
          <View style={styles.elementMeta}>
            <Ionicons name="people" size={14} color="#8F92A1" />
            <Text style={styles.texteMeta}>{item.nombre_participants}</Text>
          </View>
        </View>

        <View style={styles.actionsProgramme}>
          <TouchableOpacity
            style={styles.boutonVoir}
            onPress={() => {
              setProgrammeSelectionne(item);
              setModaleDetailsVisible(true);
            }}
          >
            <Ionicons name="eye-outline" size={18} color="#667eea" />
            <Text style={styles.texteVoir}>Voir</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.boutonSupprimer}
            onPress={() => gererSuppression(item)}
          >
            <Ionicons name="trash-outline" size={18} color="#FF6B9D" />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  const renduCoach = ({ item, index }: { item: Coach; index: number }) => {
    const medailles = ['🥇', '🥈', '🥉'];
    
    return (
      <View style={styles.carteCoach}>
        <View style={styles.rangCoach}>
          <Text style={styles.texteRang}>
            {index < 3 ? medailles[index] : `#${index + 1}`}
          </Text>
        </View>
        <View style={styles.infoCoachTop}>
          <Text style={styles.nomCoachTop}>{item.pseudo}</Text>
          <View style={styles.statsCoachTop}>
            <View style={styles.statCoachItem}>
              <Ionicons name="folder" size={12} color="#667eea" />
              <Text style={styles.statCoachTexte}>{item.nombre_programmes}</Text>
            </View>
            {item.note_moyenne > 0 && (
              <View style={styles.statCoachItem}>
                <Ionicons name="star" size={12} color="#FFC371" />
                <Text style={styles.statCoachTexte}>{item.note_moyenne.toFixed(1)}</Text>
              </View>
            )}
          </View>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.conteneur}>
      <View style={styles.enTete}>
        <View>
          <Text style={styles.titre}>Programmes</Text>
          <Text style={styles.sousTitre}>Gestion des programmes d'entraînement</Text>
        </View>
        <TouchableOpacity
          style={styles.boutonStats}
          onPress={() => setModaleStatsVisible(true)}
        >
          <Ionicons name="analytics-outline" size={20} color="#667eea" />
        </TouchableOpacity>
      </View>

      <View style={styles.conteneurRecherche}>
        <View style={styles.barreRecherche}>
          <Ionicons name="search" size={20} color="#8F92A1" />
          <TextInput
            style={styles.champRecherche}
            placeholder="Rechercher un programme..."
            placeholderTextColor="#8F92A1"
            value={rechercheTexte}
            onChangeText={setRechercheTexte}
          />
          {rechercheTexte.length > 0 && (
            <TouchableOpacity onPress={() => setRechercheTexte('')}>
              <Ionicons name="close-circle" size={20} color="#8F92A1" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.defilementCategories}
        contentContainerStyle={styles.conteneurCategories}
      >
        {categories.map((cat) => (
          <TouchableOpacity
            key={cat}
            style={[styles.puceCategorie, filtreCategorie === cat && styles.puceCategorieActive]}
            onPress={() => setFiltreCategorie(cat)}
          >
            <Text style={[styles.textePuceCategorie, filtreCategorie === cat && styles.textePuceCategorieActive]}>
              {cat}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <FlatList
        data={obtenirProgrammesFiltres()}
        renderItem={renduProgramme}
        keyExtractor={(item) => item.id.toString()}
        numColumns={2}
        columnWrapperStyle={styles.colonnes}
        contentContainerStyle={styles.contenuListe}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={enActualisation} onRefresh={surActualisation} tintColor="#667eea" />
        }
        ListEmptyComponent={
          <View style={styles.etatVide}>
            <View style={styles.conteneurIconeVide}>
              <Ionicons name="barbell-outline" size={64} color="#667eea" />
            </View>
            <Text style={styles.texteVide}>Aucun programme trouvé</Text>
            <Text style={styles.sousTexteVide}>
              {rechercheTexte ? 'Essaie une autre recherche' : 'Aucun programme dans cette catégorie'}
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
              <Text style={styles.titreModale}>Statistiques Programmes</Text>
              <TouchableOpacity onPress={() => setModaleStatsVisible(false)}>
                <Text style={styles.boutonFermer}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {stats && (
                <>
                  <View style={styles.grilleStats}>
                    <LinearGradient colors={['#667eea', '#764ba2']} style={styles.carteStatistique}>
                      <View style={styles.iconeStatContainer}>
                        <Ionicons name="folder" size={28} color="#FFFFFF" />
                      </View>
                      <Text style={styles.valeurStat}>{stats.total_programmes}</Text>
                      <Text style={styles.labelStatistique}>Programmes totaux</Text>
                    </LinearGradient>

                    <LinearGradient colors={['#f093fb', '#f5576c']} style={styles.carteStatistique}>
                      <View style={styles.iconeStatContainer}>
                        <Ionicons name="flame" size={28} color="#FFFFFF" />
                      </View>
                      <Text style={styles.valeurStat}>{stats.programmes_actifs}</Text>
                      <Text style={styles.labelStatistique}>Programmes actifs</Text>
                    </LinearGradient>

                    <LinearGradient colors={['#4facfe', '#00f2fe']} style={styles.carteStatistique}>
                      <View style={styles.iconeStatContainer}>
                        <Ionicons name="people" size={28} color="#FFFFFF" />
                      </View>
                      <Text style={styles.valeurStat}>{stats.total_participants}</Text>
                      <Text style={styles.labelStatistique}>Participants totaux</Text>
                    </LinearGradient>

                    <LinearGradient colors={['#43e97b', '#38f9d7']} style={styles.carteStatistique}>
                      <View style={styles.iconeStatContainer}>
                        <Ionicons name="star" size={28} color="#FFFFFF" />
                      </View>
                      <Text style={styles.valeurStat}>{stats.note_moyenne_globale.toFixed(1)}</Text>
                      <Text style={styles.labelStatistique}>Note moyenne</Text>
                    </LinearGradient>
                  </View>

                  <View style={styles.sectionTopCategorie}>
                    <Text style={styles.labelTopCategorie}>📊 Catégorie la plus populaire</Text>
                    <View style={styles.badgeTopCategorie}>
                      <Ionicons name="trophy" size={20} color="#FFC371" />
                      <Text style={styles.texteTopCategorie}>{stats.top_categorie}</Text>
                    </View>
                  </View>

                  <Text style={styles.titreSection}>🏆 Top Coaches</Text>
                  <FlatList
                    data={topCoaches}
                    renderItem={renduCoach}
                    keyExtractor={(item) => item.id.toString()}
                    scrollEnabled={false}
                  />
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modale Détails */}
      <Modal
        visible={modaleDetailsVisible}
        animationType="slide"
        onRequestClose={() => setModaleDetailsVisible(false)}
      >
        <SafeAreaView style={styles.conteneurModaleDetails}>
          {programmeSelectionne && (
            <>
              <View style={styles.enteteDetails}>
                <View style={styles.conteneurTitreDetails}>
                  <TouchableOpacity
                    style={styles.iconeRetour}
                    onPress={() => setModaleDetailsVisible(false)}
                  >
                    <Ionicons name="arrow-back" size={24} color="#1E1E2D" />
                  </TouchableOpacity>
                  <Text style={styles.titreDetails} numberOfLines={2}>
                    {programmeSelectionne.titre}
                  </Text>
                </View>
              </View>

              <ScrollView style={styles.contenuDetails} showsVerticalScrollIndicator={false}>
                <View style={styles.carteCoachDetails}>
                  <View style={styles.avatarCoachGrand}>
                    <Text style={styles.texteAvatarCoachGrand}>
                      {programmeSelectionne.pseudo_coach[0].toUpperCase()}
                    </Text>
                  </View>
                  <View>
                    <Text style={styles.nomCoachDetails}>{programmeSelectionne.pseudo_coach}</Text>
                    {programmeSelectionne.coach_verifie === 1 && (
                      <View style={styles.badgeVerifieDetails}>
                        <Ionicons name="checkmark-circle" size={16} color="#12D8FA" />
                        <Text style={styles.texteVerifieDetails}>Coach vérifié</Text>
                      </View>
                    )}
                  </View>
                </View>

                <View style={styles.carteInfo}>
                  <Text style={styles.labelInfo}>📝 Description</Text>
                  <Text style={styles.texteInfo}>{programmeSelectionne.description}</Text>
                </View>

                {programmeSelectionne.objectifs && (
                  <View style={styles.carteInfo}>
                    <Text style={styles.labelInfo}>🎯 Objectifs</Text>
                    <Text style={styles.texteInfo}>{programmeSelectionne.objectifs}</Text>
                  </View>
                )}

                <View style={styles.grilleMetaDetails}>
                  <View style={styles.elementMetaDetails}>
                    <Ionicons name="calendar-outline" size={20} color="#667eea" />
                    <View style={styles.infoMetaDetails}>
                      <Text style={styles.labelMetaDetails}>Durée</Text>
                      <Text style={styles.valeurMetaDetails}>{programmeSelectionne.duree}</Text>
                    </View>
                  </View>

                  <View style={styles.elementMetaDetails}>
                    <Ionicons name="trending-up" size={20} color="#667eea" />
                    <View style={styles.infoMetaDetails}>
                      <Text style={styles.labelMetaDetails}>Niveau</Text>
                      <Text style={styles.valeurMetaDetails}>{programmeSelectionne.niveau}</Text>
                    </View>
                  </View>

                  <View style={styles.elementMetaDetails}>
                    <Ionicons name="barbell" size={20} color="#667eea" />
                    <View style={styles.infoMetaDetails}>
                      <Text style={styles.labelMetaDetails}>Catégorie</Text>
                      <Text style={styles.valeurMetaDetails}>{programmeSelectionne.categorie}</Text>
                    </View>
                  </View>

                  <View style={styles.elementMetaDetails}>
                    <Ionicons name="people" size={20} color="#667eea" />
                    <View style={styles.infoMetaDetails}>
                      <Text style={styles.labelMetaDetails}>Participants</Text>
                      <Text style={styles.valeurMetaDetails}>{programmeSelectionne.nombre_participants}</Text>
                    </View>
                  </View>
                </View>

                <View style={styles.carteDate}>
                  <Ionicons name="time-outline" size={20} color="#8F92A1" />
                  <Text style={styles.texteDate}>
                    Créé le {new Date(programmeSelectionne.date_creation).toLocaleDateString('fr-FR', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric'
                    })}
                  </Text>
                </View>

                <TouchableOpacity
                  style={styles.boutonSupprimerDetails}
                  onPress={() => gererSuppression(programmeSelectionne)}
                >
                  <LinearGradient colors={['#FF6B9D', '#FF3B30']} style={styles.gradientSupprimer}>
                    <Ionicons name="trash-outline" size={20} color="#FFFFFF" />
                    <Text style={styles.texteBoutonSupprimerDetails}>Supprimer le programme</Text>
                  </LinearGradient>
                </TouchableOpacity>

                <View style={{ height: 40 }} />
              </ScrollView>
            </>
          )}
        </SafeAreaView>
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
  boutonStats: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F0F2FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  conteneurRecherche: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  barreRecherche: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  champRecherche: {
    flex: 1,
    fontSize: 15,
    color: '#1E1E2D',
    fontWeight: '500',
  },
  defilementCategories: {
    maxHeight: 50,
    marginBottom: 8,
  },
  conteneurCategories: {
    paddingHorizontal: 20,
    gap: 10,
  },
  puceCategorie: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    marginRight: 10,
    borderWidth: 2,
    borderColor: '#E8EAED',
  },
  puceCategorieActive: {
    backgroundColor: '#667eea',
    borderColor: '#667eea',
  },
  textePuceCategorie: {
    color: '#8F92A1',
    fontSize: 14,
    fontWeight: '600',
  },
  textePuceCategorieActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  contenuListe: {
    padding: 12,
  },
  colonnes: {
    gap: 12,
    paddingHorizontal: 8,
  },
  carteProgramme: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
    position: 'relative',
    overflow: 'hidden',
  },
  decorationCarte: {
    position: 'absolute',
    top: -30,
    right: -30,
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#F0F2FF',
    opacity: 0.5,
  },
  enteteProgramme: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  badgeCategorie: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#667eea',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    gap: 4,
  },
  texteCategorie: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  badgeNote: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF8E1',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    gap: 4,
  },
  texteNote: {
    color: '#F57C00',
    fontSize: 12,
    fontWeight: '700',
  },
  titreProgramme: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E1E2D',
    marginBottom: 12,
    minHeight: 40,
  },
  infoCoach: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 10,
  },
  avatarCoach: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#667eea',
    justifyContent: 'center',
    alignItems: 'center',
  },
  texteAvatarCoach: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  detailsCoach: {
    flex: 1,
  },
  nomCoach: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1E1E2D',
    marginBottom: 2,
  },
  badgeVerifie: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  texteVerifie: {
    fontSize: 11,
    color: '#12D8FA',
    fontWeight: '600',
  },
  descriptionProgramme: {
    fontSize: 13,
    color: '#8F92A1',
    lineHeight: 18,
    marginBottom: 12,
    fontWeight: '500',
  },
  metaProgramme: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  elementMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FE',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    gap: 4,
  },
  texteMeta: {
    fontSize: 12,
    color: '#1E1E2D',
    fontWeight: '600',
  },
  actionsProgramme: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F0F2F5',
  },
  boutonVoir: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F0F2FF',
    paddingVertical: 10,
    borderRadius: 10,
    gap: 6,
  },
  texteVoir: {
    color: '#667eea',
    fontSize: 13,
    fontWeight: '700',
  },
  boutonSupprimer: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#FFE8F0',
    justifyContent: 'center',
    alignItems: 'center',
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
    maxHeight: '85%',
  },
  enteteModale: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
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
  grilleStats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 24,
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
  sectionTopCategorie: {
    backgroundColor: '#F8F9FE',
    padding: 20,
    borderRadius: 20,
    marginBottom: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E8EAED',
  },
  labelTopCategorie: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1E1E2D',
    marginBottom: 12,
  },
  badgeTopCategorie: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF8E1',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 16,
    gap: 8,
  },
  texteTopCategorie: {
    fontSize: 16,
    fontWeight: '700',
    color: '#F57C00',
  },
  titreSection: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1E1E2D',
    marginBottom: 16,
  },
  carteCoach: {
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
    gap: 12,
  },
  rangCoach: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F0F2FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  texteRang: {
    fontSize: 20,
  },
  infoCoachTop: {
    flex: 1,
  },
  nomCoachTop: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E1E2D',
    marginBottom: 6,
  },
  statsCoachTop: {
    flexDirection: 'row',
    gap: 12,
  },
  statCoachItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statCoachTexte: {
    fontSize: 13,
    fontWeight: '600',
    color: '#8F92A1',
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
  carteCoachDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 20,
    borderRadius: 20,
    marginBottom: 16,
    gap: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  avatarCoachGrand: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#667eea',
    justifyContent: 'center',
    alignItems: 'center',
  },
  texteAvatarCoachGrand: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '700',
  },
  nomCoachDetails: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1E1E2D',
    marginBottom: 6,
  },
  badgeVerifieDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  texteVerifieDetails: {
    fontSize: 13,
    color: '#12D8FA',
    fontWeight: '600',
  },
  carteInfo: {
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
  labelInfo: {
    fontSize: 15,
    fontWeight: '700',
    color: '#667eea',
    marginBottom: 12,
  },
  texteInfo: {
    fontSize: 15,
    color: '#1E1E2D',
    lineHeight: 22,
    fontWeight: '500',
  },
  grilleMetaDetails: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 16,
  },
  elementMetaDetails: {
    width: cardWidth,
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 16,
    alignItems: 'center',
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  infoMetaDetails: {
    flex: 1,
  },
  labelMetaDetails: {
    fontSize: 12,
    color: '#8F92A1',
    marginBottom: 4,
    fontWeight: '600',
  },
  valeurMetaDetails: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1E1E2D',
  },
  carteDate: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FE',
    padding: 16,
    borderRadius: 16,
    gap: 12,
    marginBottom: 24,
  },
  texteDate: {
    fontSize: 14,
    color: '#8F92A1',
    fontWeight: '500',
    flex: 1,
  },
  boutonSupprimerDetails: {
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#FF6B9D',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  gradientSupprimer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
    gap: 10,
  },
  texteBoutonSupprimerDetails: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});