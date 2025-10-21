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
  SafeAreaView,
  Dimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { AuthContext } from '../../contexts/AuthContext';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import db from '../../../db/db';

const { width } = Dimensions.get('window');
const cardWidth = (width - 52) / 2;

interface ProfilCoach {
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
  nombre_abonnes?: number;
  nombre_abonnements?: number;
  nombre_publications?: number;
  nombre_programmes?: number;
}

interface Publication {
  id: number;
  texte: string;
  date: string;
  nombre_likes: number;
  nombre_commentaires: number;
}

interface Programme {
  id: number;
  titre: string;
  description: string;
  duree: string;
  niveau: string;
  categorie: string;
  nombre_participants?: number;
  note_moyenne?: number;
}

interface Defi {
  id: number;
  titre: string;
  description: string;
  date_debut: string;
  date_fin: string;
  recompense?: string;
  nombre_participants?: number;
}

interface StatsCoach {
  nouveaux_followers: number;
  vues_programmes: number;
  inscriptions_programmes: number;
  completions_seances: number;
}

type TypeOnglet = 'publications' | 'programmes' | 'defis' | 'statistiques';

const OPTIONS_SPORTS = ['Course', 'Musculation', 'Cyclisme', 'Natation', 'Yoga', 'Boxe', 'CrossFit', 'Escalade'];
const OPTIONS_NIVEAU = ['Débutant', 'Intermédiaire', 'Avancé', 'Expert'];

export default function ProfilCoachScreen() {
  const { user, logout } = useContext(AuthContext);
  const router = useRouter();
  const [profil, setProfil] = useState<ProfilCoach | null>(null);
  const [publications, setPublications] = useState<Publication[]>([]);
  const [programmes, setProgrammes] = useState<Programme[]>([]);
  const [defis, setDefis] = useState<Defi[]>([]);
  const [statistiques, setStatistiques] = useState<StatsCoach | null>(null);
  const [ongletActif, setOngletActif] = useState<TypeOnglet>('publications');
  const [modaleEditionVisible, setModaleEditionVisible] = useState(false);
  const [formulaireEdition, setFormulaireEdition] = useState({
    pseudo: '',
    bio: '',
    sports: '',
    niveau: '',
    objectifs: '',
  });

  useEffect(() => {
    if (user) {
      chargerProfil();
      chargerPublications();
      chargerProgrammes();
      chargerDefis();
      chargerStatistiques();
    }
  }, [user]);

  const chargerProfil = () => {
    if (!user?.id) return;

    try {
      const resultat = db.getAllSync<ProfilCoach>(`
        SELECT 
          u.*,
          (SELECT COUNT(*) FROM abonnements WHERE abonne_id = u.id) as nombre_abonnes,
          (SELECT COUNT(*) FROM abonnements WHERE utilisateur_id = u.id) as nombre_abonnements,
          (SELECT COUNT(*) FROM publications WHERE utilisateur_id = u.id) as nombre_publications,
          (SELECT COUNT(*) FROM programmes WHERE coach_id = u.id) as nombre_programmes
        FROM utilisateurs u
        WHERE u.id = ?
      `, [user.id]);

      if (resultat.length > 0) {
        setProfil(resultat[0]);
        setFormulaireEdition({
          pseudo: resultat[0].pseudo,
          bio: resultat[0].bio || '',
          sports: resultat[0].sports || '',
          niveau: resultat[0].niveau || '',
          objectifs: resultat[0].objectifs || '',
        });
      }
    } catch (erreur) {
      console.error('Erreur chargement profil coach:', erreur);
    }
  };

  const chargerPublications = () => {
    if (!user?.id) return;

    try {
      const resultat = db.getAllSync<Publication>(`
        SELECT 
          p.*,
          (SELECT COUNT(*) FROM likes WHERE publication_id = p.id) as nombre_likes,
          (SELECT COUNT(*) FROM commentaires WHERE publication_id = p.id) as nombre_commentaires
        FROM publications p
        WHERE p.utilisateur_id = ?
        ORDER BY p.date DESC
        LIMIT 20
      `, [user.id]);
      setPublications(resultat);
    } catch (erreur) {
      console.error('Erreur chargement publications:', erreur);
    }
  };

  const chargerProgrammes = () => {
    if (!user?.id) return;

    try {
      const resultat = db.getAllSync<Programme>(`
        SELECT 
          p.*,
          (SELECT COUNT(*) FROM participants_programmes WHERE programme_id = p.id AND statut = 'actif') as nombre_participants,
          (SELECT AVG(note) FROM avis_programmes WHERE programme_id = p.id) as note_moyenne
        FROM programmes p
        WHERE p.coach_id = ?
        ORDER BY p.date_creation DESC
      `, [user.id]);
      setProgrammes(resultat);
    } catch (erreur) {
      console.error('Erreur chargement programmes:', erreur);
    }
  };

  const chargerDefis = () => {
    if (!user?.id) return;

    try {
      const resultat = db.getAllSync<Defi>(`
        SELECT 
          d.*,
          (SELECT COUNT(*) FROM participants_defis WHERE defi_id = d.id) as nombre_participants
        FROM defis d
        WHERE d.createur_id = ?
        ORDER BY d.date_debut DESC
      `, [user.id]);
      setDefis(resultat);
    } catch (erreur) {
      console.error('Erreur chargement défis:', erreur);
    }
  };

  const chargerStatistiques = () => {
    if (!user?.id) return;

    try {
      const resultat = db.getAllSync<StatsCoach>(`
        SELECT 
          COALESCE(SUM(nouveaux_followers), 0) as nouveaux_followers,
          COALESCE(SUM(vues_programmes), 0) as vues_programmes,
          COALESCE(SUM(inscriptions_programmes), 0) as inscriptions_programmes,
          COALESCE(SUM(completions_seances), 0) as completions_seances
        FROM stats_coach 
        WHERE coach_id = ?
      `, [user.id]);
      
      if (resultat.length > 0) {
        setStatistiques(resultat[0]);
      }
    } catch (erreur) {
      console.error('Erreur chargement stats:', erreur);
    }
  };

  const gererSauvegardeProfil = () => {
    if (!user?.id || !formulaireEdition.pseudo.trim()) {
      Alert.alert('Erreur', 'Le pseudo est obligatoire');
      return;
    }

    try {
      db.runSync(
        `UPDATE utilisateurs 
         SET pseudo = ?, bio = ?, sports = ?, niveau = ?, objectifs = ?
         WHERE id = ?`,
        [
          formulaireEdition.pseudo.trim(),
          formulaireEdition.bio.trim(),
          formulaireEdition.sports,
          formulaireEdition.niveau,
          formulaireEdition.objectifs.trim(),
          user.id,
        ]
      );

      Alert.alert('✅ Succès', 'Profil mis à jour');
      setModaleEditionVisible(false);
      chargerProfil();
    } catch (erreur) {
      console.error('Erreur sauvegarde profil:', erreur);
      Alert.alert('❌ Erreur', 'Impossible de sauvegarder le profil');
    }
  };

  const gererDeconnexion = () => {
    Alert.alert(
      'Déconnexion',
      'Es-tu sûr de vouloir te déconnecter ?',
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

  const obtenirCouleurAvatar = (nom: string) => {
    const couleurs = ['#FF6B9D', '#C471ED', '#12D8FA', '#FFC371', '#FA709A', '#4FACFE'];
    const index = nom.charCodeAt(0) % couleurs.length;
    return couleurs[index];
  };

  const renduPublication = ({ item }: { item: Publication }) => (
    <View style={styles.cartePublication}>
      <Text style={styles.textePublication} numberOfLines={3}>
        {item.texte}
      </Text>
      <Text style={styles.datePublication}>
        {new Date(item.date).toLocaleDateString('fr-FR', { 
          day: 'numeric', 
          month: 'short',
          hour: '2-digit',
          minute: '2-digit'
        })}
      </Text>
      <View style={styles.statsPublication}>
        <View style={styles.statItem}>
          <View style={styles.iconeStatContainer}>
            <Ionicons name="heart" size={16} color="#FF6B9D" />
          </View>
          <Text style={styles.statTexte}>{item.nombre_likes}</Text>
        </View>
        <View style={styles.statItem}>
          <View style={styles.iconeStatContainer}>
            <Ionicons name="chatbubble" size={16} color="#5B67CA" />
          </View>
          <Text style={styles.statTexte}>{item.nombre_commentaires}</Text>
        </View>
      </View>
    </View>
  );

  const renduProgramme = ({ item }: { item: Programme }) => (
    <View style={styles.carteProgramme}>
      <View style={styles.decorationCarte} />
      
      <View style={styles.enteteProgramme}>
        <Text style={styles.titreProgramme} numberOfLines={2}>{item.titre}</Text>
        {item.note_moyenne && item.note_moyenne > 0 && (
          <View style={styles.badgeNote}>
            <Ionicons name="star" size={14} color="#FFC371" />
            <Text style={styles.texteNote}>{item.note_moyenne.toFixed(1)}</Text>
          </View>
        )}
      </View>

      <Text style={styles.descriptionProgramme} numberOfLines={2}>
        {item.description}
      </Text>

      <View style={styles.detailsProgramme}>
        <View style={styles.tagProgramme}>
          <Ionicons name="trending-up" size={12} color="#667eea" />
          <Text style={styles.texteTagProgramme}>{item.niveau}</Text>
        </View>
        <View style={styles.tagProgramme}>
          <Ionicons name="time" size={12} color="#667eea" />
          <Text style={styles.texteTagProgramme}>{item.duree}</Text>
        </View>
        <View style={styles.tagProgramme}>
          <Ionicons name="barbell" size={12} color="#667eea" />
          <Text style={styles.texteTagProgramme}>{item.categorie}</Text>
        </View>
      </View>

      <View style={styles.piedProgramme}>
        <View style={styles.badgeParticipants}>
          <Ionicons name="people" size={14} color="#4FACFE" />
          <Text style={styles.texteParticipants}>
            {item.nombre_participants || 0} inscrits
          </Text>
        </View>
      </View>
    </View>
  );

  const renduDefi = ({ item }: { item: Defi }) => (
    <View style={styles.carteDefi}>
      <View style={styles.enteteDefi}>
        <View style={styles.conteneurTitreDefi}>
          <Ionicons name="trophy" size={24} color="#FFC371" />
          <Text style={styles.titreDefi} numberOfLines={2}>{item.titre}</Text>
        </View>
        <View style={styles.badgeDefi}>
          <Text style={styles.texteBadgeDefi}>Actif</Text>
        </View>
      </View>

      <Text style={styles.descriptionDefi} numberOfLines={2}>
        {item.description}
      </Text>

      <View style={styles.infosDefi}>
        <View style={styles.infoDefiItem}>
          <Ionicons name="calendar-outline" size={16} color="#667eea" />
          <Text style={styles.texteInfoDefi}>
            {new Date(item.date_debut).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}
          </Text>
          <Ionicons name="arrow-forward" size={12} color="#8F92A1" />
          <Text style={styles.texteInfoDefi}>
            {new Date(item.date_fin).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}
          </Text>
        </View>

        {item.recompense && (
          <View style={styles.badgeRecompense}>
            <Ionicons name="gift" size={14} color="#FFD700" />
            <Text style={styles.texteRecompense}>{item.recompense}</Text>
          </View>
        )}
      </View>

      <View style={styles.piedDefi}>
        <View style={styles.badgeParticipantsDefi}>
          <Ionicons name="people" size={14} color="#FFFFFF" />
          <Text style={styles.texteParticipantsDefi}>
            {item.nombre_participants || 0} participants
          </Text>
        </View>
      </View>
    </View>
  );

  const renduStatistiques = () => (
    <View style={styles.conteneurStats}>
      <LinearGradient colors={['#667eea', '#764ba2']} style={styles.carteStatistique}>
        <View style={styles.iconeConteneurStat}>
          <Ionicons name="people" size={28} color="#FFFFFF" />
        </View>
        <Text style={styles.valeurStatistique}>
          {statistiques?.nouveaux_followers || 0}
        </Text>
        <Text style={styles.labelStatistique}>Nouveaux abonnés</Text>
      </LinearGradient>

      <LinearGradient colors={['#f093fb', '#f5576c']} style={styles.carteStatistique}>
        <View style={styles.iconeConteneurStat}>
          <Ionicons name="eye" size={28} color="#FFFFFF" />
        </View>
        <Text style={styles.valeurStatistique}>
          {statistiques?.vues_programmes || 0}
        </Text>
        <Text style={styles.labelStatistique}>Vues programmes</Text>
      </LinearGradient>

      <LinearGradient colors={['#4facfe', '#00f2fe']} style={styles.carteStatistique}>
        <View style={styles.iconeConteneurStat}>
          <Ionicons name="person-add" size={28} color="#FFFFFF" />
        </View>
        <Text style={styles.valeurStatistique}>
          {statistiques?.inscriptions_programmes || 0}
        </Text>
        <Text style={styles.labelStatistique}>Inscriptions</Text>
      </LinearGradient>

      <LinearGradient colors={['#43e97b', '#38f9d7']} style={styles.carteStatistique}>
        <View style={styles.iconeConteneurStat}>
          <Ionicons name="checkmark-circle" size={28} color="#FFFFFF" />
        </View>
        <Text style={styles.valeurStatistique}>
          {statistiques?.completions_seances || 0}
        </Text>
        <Text style={styles.labelStatistique}>Séances complétées</Text>
      </LinearGradient>
    </View>
  );

  if (!profil) {
    return (
      <SafeAreaView style={styles.conteneur}>
        <View style={styles.loadingContainer}>
          <Text style={styles.texteErreur}>Chargement...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.conteneur}>
      <View style={styles.enTete}>
        <Text style={styles.titre}>Profil Coach</Text>
        <View style={styles.actionsEntete}>
          <TouchableOpacity onPress={() => setModaleEditionVisible(true)}>
            <View style={styles.boutonEditer}>
              <Ionicons name="create-outline" size={20} color="#667eea" />
            </View>
          </TouchableOpacity>
          <TouchableOpacity style={styles.boutonDeconnexion} onPress={gererDeconnexion}>
            <Ionicons name="power" size={20} color="#FF6B9D" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.enTeteProfil}>
          <View style={[styles.avatarGrand, { backgroundColor: obtenirCouleurAvatar(profil.pseudo) }]}>
            <Text style={styles.texteAvatarGrand}>{profil.pseudo[0].toUpperCase()}</Text>
            {profil.verifie === 1 && (
              <View style={styles.badgeVerifieAvatar}>
                <Ionicons name="checkmark-circle" size={28} color="#12D8FA" />
              </View>
            )}
          </View>

          <View style={styles.conteneurNom}>
            <Text style={styles.nomProfil}>{profil.pseudo}</Text>
          </View>

          <LinearGradient colors={['#FFC371', '#FF6B9D']} style={styles.badgeCoach}>
            <Ionicons name="star" size={16} color="#FFFFFF" />
            <Text style={styles.texteBadgeCoach}>Coach {profil.verifie === 1 ? 'Certifié' : 'Vérifié'}</Text>
          </LinearGradient>

          {profil.bio && <Text style={styles.bio}>{profil.bio}</Text>}

          <View style={styles.statistiques}>
            <View style={styles.elementStat}>
              <Text style={styles.nombreStat}>{profil.nombre_publications || 0}</Text>
              <Text style={styles.labelStat}>Publications</Text>
            </View>
            <View style={styles.separateurStat} />
            <View style={styles.elementStat}>
              <Text style={styles.nombreStat}>{profil.nombre_abonnes || 0}</Text>
              <Text style={styles.labelStat}>Abonnés</Text>
            </View>
            <View style={styles.separateurStat} />
            <View style={styles.elementStat}>
              <Text style={styles.nombreStat}>{profil.nombre_programmes || 0}</Text>
              <Text style={styles.labelStat}>Programmes</Text>
            </View>
          </View>

          <View style={styles.cartesInfo}>
            <View style={styles.carteInfo}>
              <Text style={styles.labelInfo}>⚡ Spécialité</Text>
              <Text style={styles.valeurInfo}>{profil.sports || 'Non renseigné'}</Text>
            </View>
            <View style={styles.carteInfo}>
              <Text style={styles.labelInfo}>📊 Niveau</Text>
              <Text style={styles.valeurInfo}>{profil.niveau || 'Non renseigné'}</Text>
            </View>
          </View>

          {profil.objectifs && (
            <View style={styles.carteObjectifs}>
              <Text style={styles.labelObjectifs}>💡 Ma mission</Text>
              <Text style={styles.texteObjectifs}>{profil.objectifs}</Text>
            </View>
          )}
        </View>

        <View style={styles.onglets}>
          <TouchableOpacity
            style={[styles.onglet, ongletActif === 'publications' && styles.ongletActif]}
            onPress={() => setOngletActif('publications')}
          >
            <Ionicons name="newspaper" size={18} color={ongletActif === 'publications' ? '#5B67CA' : '#8F92A1'} />
            <Text style={[styles.texteOnglet, ongletActif === 'publications' && styles.texteOngletActif]}>
              Posts
            </Text>
            {ongletActif === 'publications' && <View style={styles.indicateurOnglet} />}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.onglet, ongletActif === 'programmes' && styles.ongletActif]}
            onPress={() => setOngletActif('programmes')}
          >
            <Ionicons name="barbell" size={18} color={ongletActif === 'programmes' ? '#5B67CA' : '#8F92A1'} />
            <Text style={[styles.texteOnglet, ongletActif === 'programmes' && styles.texteOngletActif]}>
              Programmes
            </Text>
            {ongletActif === 'programmes' && <View style={styles.indicateurOnglet} />}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.onglet, ongletActif === 'defis' && styles.ongletActif]}
            onPress={() => setOngletActif('defis')}
          >
            <Ionicons name="trophy" size={18} color={ongletActif === 'defis' ? '#5B67CA' : '#8F92A1'} />
            <Text style={[styles.texteOnglet, ongletActif === 'defis' && styles.texteOngletActif]}>
              Défis
            </Text>
            {ongletActif === 'defis' && <View style={styles.indicateurOnglet} />}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.onglet, ongletActif === 'statistiques' && styles.ongletActif]}
            onPress={() => setOngletActif('statistiques')}
          >
            <Ionicons name="analytics" size={18} color={ongletActif === 'statistiques' ? '#5B67CA' : '#8F92A1'} />
            <Text style={[styles.texteOnglet, ongletActif === 'statistiques' && styles.texteOngletActif]}>
              Stats
            </Text>
            {ongletActif === 'statistiques' && <View style={styles.indicateurOnglet} />}
          </TouchableOpacity>
        </View>

        <View style={styles.contenu}>
          {ongletActif === 'publications' && (
            publications.length > 0 ? (
              <FlatList
                data={publications}
                renderItem={renduPublication}
                keyExtractor={(item) => item.id.toString()}
                scrollEnabled={false}
              />
            ) : (
              <View style={styles.etatVide}>
                <View style={styles.conteneurIconeVide}>
                  <Ionicons name="newspaper-outline" size={64} color="#667eea" />
                </View>
                <Text style={styles.texteVide}>Aucune publication</Text>
                <Text style={styles.sousTexteVide}>Partagez vos conseils et votre expertise avec votre communauté</Text>
              </View>
            )
          )}

          {ongletActif === 'programmes' && (
            programmes.length > 0 ? (
              <FlatList
                data={programmes}
                renderItem={renduProgramme}
                keyExtractor={(item) => item.id.toString()}
                scrollEnabled={false}
              />
            ) : (
              <View style={styles.etatVide}>
                <View style={styles.conteneurIconeVide}>
                  <Ionicons name="barbell-outline" size={64} color="#667eea" />
                </View>
                <Text style={styles.texteVide}>Aucun programme créé</Text>
                <Text style={styles.sousTexteVide}>Créez votre premier programme d'entraînement personnalisé</Text>
              </View>
            )
          )}

          {ongletActif === 'defis' && (
            defis.length > 0 ? (
              <FlatList
                data={defis}
                renderItem={renduDefi}
                keyExtractor={(item) => item.id.toString()}
                scrollEnabled={false}
              />
            ) : (
              <View style={styles.etatVide}>
                <View style={styles.conteneurIconeVide}>
                  <Ionicons name="trophy-outline" size={64} color="#667eea" />
                </View>
                <Text style={styles.texteVide}>Aucun défi lancé</Text>
                <Text style={styles.sousTexteVide}>Motivez votre communauté avec des défis stimulants</Text>
              </View>
            )
          )}

          {ongletActif === 'statistiques' && renduStatistiques()}
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Modale édition profil */}
      <Modal
        visible={modaleEditionVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModaleEditionVisible(false)}
      >
        <View style={styles.surCoucheModale}>
          <View style={styles.conteneurModale}>
            <View style={styles.enteteModale}>
              <Text style={styles.titreModale}>Éditer le profil</Text>
              <TouchableOpacity onPress={() => setModaleEditionVisible(false)}>
                <Text style={styles.boutonFermer}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.contenuModale} showsVerticalScrollIndicator={false}>
              <Text style={styles.labelSaisie}>Pseudo</Text>
              <TextInput
                style={styles.champSaisieModale}
                placeholder="Ton pseudo"
                placeholderTextColor="#8F92A1"
                value={formulaireEdition.pseudo}
                onChangeText={(text) => setFormulaireEdition({ ...formulaireEdition, pseudo: text })}
              />

              <Text style={styles.labelSaisie}>Bio / Présentation</Text>
              <TextInput
                style={[styles.champSaisieModale, styles.zoneTexte]}
                placeholder="Parle de ton expertise et de ta passion..."
                placeholderTextColor="#8F92A1"
                value={formulaireEdition.bio}
                onChangeText={(text) => setFormulaireEdition({ ...formulaireEdition, bio: text })}
                multiline
              />

              <Text style={styles.labelSaisie}>Spécialité</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.defilementOptions}>
                {OPTIONS_SPORTS.map((sport) => (
                  <TouchableOpacity
                    key={sport}
                    style={[
                      styles.puceOption,
                      formulaireEdition.sports === sport && styles.puceOptionSelectionnee,
                    ]}
                    onPress={() => setFormulaireEdition({ ...formulaireEdition, sports: sport })}
                  >
                    <Text
                      style={[
                        styles.textePuceOption,
                        formulaireEdition.sports === sport && styles.textePuceOptionSelectionnee,
                      ]}
                    >
                      {sport}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <Text style={styles.labelSaisie}>Niveau d'expertise</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.defilementOptions}>
                {OPTIONS_NIVEAU.map((niveau) => (
                  <TouchableOpacity
                    key={niveau}
                    style={[
                      styles.puceOption,
                      formulaireEdition.niveau === niveau && styles.puceOptionSelectionnee,
                    ]}
                    onPress={() => setFormulaireEdition({ ...formulaireEdition, niveau: niveau })}
                  >
                    <Text
                      style={[
                        styles.textePuceOption,
                        formulaireEdition.niveau === niveau && styles.textePuceOptionSelectionnee,
                      ]}
                    >
                      {niveau}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <Text style={styles.labelSaisie}>Mission / Objectifs</Text>
              <TextInput
                style={[styles.champSaisieModale, styles.zoneTexte]}
                placeholder="Ta mission en tant que coach..."
                placeholderTextColor="#8F92A1"
                value={formulaireEdition.objectifs}
                onChangeText={(text) => setFormulaireEdition({ ...formulaireEdition, objectifs: text })}
                multiline
              />
            </ScrollView>

            <View style={styles.actionsModale}>
              <TouchableOpacity
                style={styles.boutonAnnuler}
                onPress={() => setModaleEditionVisible(false)}
              >
                <Text style={styles.texteBoutonAnnuler}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={gererSauvegardeProfil}>
                <LinearGradient colors={['#667eea', '#764ba2']} style={styles.boutonSauvegarder}>
                  <Text style={styles.texteBoutonSauvegarder}>Sauvegarder</Text>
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  enTete: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 20,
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
  },
  actionsEntete: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  boutonEditer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F0F2FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  boutonDeconnexion: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFE8F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  texteErreur: {
    color: '#8F92A1',
    fontSize: 16,
    fontWeight: '600',
  },
  enTeteProfil: {
    padding: 24,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 20,
    marginTop: 16,
    borderRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  avatarGrand: {
    width: 110,
    height: 110,
    borderRadius: 55,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
    position: 'relative',
  },
  texteAvatarGrand: {
    color: '#FFFFFF',
    fontSize: 48,
    fontWeight: '700',
  },
  badgeVerifieAvatar: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
  },
  conteneurNom: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  nomProfil: {
    fontSize: 26,
    fontWeight: '800',
    color: '#1E1E2D',
  },
  badgeCoach: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 16,
    marginBottom: 16,
    gap: 6,
    shadowColor: '#FFC371',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 3,
  },
  texteBadgeCoach: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  bio: {
    fontSize: 15,
    color: '#8F92A1',
    textAlign: 'center',
    marginBottom: 20,
    paddingHorizontal: 20,
    lineHeight: 22,
    fontWeight: '500',
  },
  statistiques: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FE',
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
    width: '100%',
  },
  elementStat: {
    flex: 1,
    alignItems: 'center',
  },
  separateurStat: {
    width: 1,
    height: 40,
    backgroundColor: '#E8EAED',
  },
  nombreStat: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1E1E2D',
    marginBottom: 4,
  },
  labelStat: {
    fontSize: 12,
    color: '#8F92A1',
    fontWeight: '600',
  },
  cartesInfo: {
    flexDirection: 'row',
    width: '100%',
    marginBottom: 16,
    gap: 12,
  },
  carteInfo: {
    flex: 1,
    backgroundColor: '#F8F9FE',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E8EAED',
  },
  labelInfo: {
    fontSize: 13,
    color: '#8F92A1',
    marginBottom: 6,
    fontWeight: '600',
  },
  valeurInfo: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E1E2D',
  },
  carteObjectifs: {
    width: '100%',
    backgroundColor: '#F0F2FF',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E0E3FF',
  },
  labelObjectifs: {
    fontSize: 15,
    fontWeight: '700',
    color: '#5B67CA',
    marginBottom: 8,
  },
  texteObjectifs: {
    fontSize: 14,
    color: '#1E1E2D',
    lineHeight: 22,
    fontWeight: '500',
  },
  onglets: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 20,
    marginTop: 16,
    borderRadius: 16,
    padding: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  onglet: {
    flex: 1,
    paddingVertical: 14,
    alignItems: 'center',
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 4,
    position: 'relative',
  },
  ongletActif: {
    backgroundColor: '#F0F2FF',
  },
  texteOnglet: {
    fontSize: 12,
    color: '#8F92A1',
    fontWeight: '600',
  },
  texteOngletActif: {
    color: '#5B67CA',
    fontWeight: '700',
  },
  indicateurOnglet: {
    position: 'absolute',
    bottom: 0,
    width: 30,
    height: 3,
    backgroundColor: '#5B67CA',
    borderRadius: 2,
  },
  contenu: {
    padding: 20,
  },
  cartePublication: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    borderRadius: 20,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  textePublication: {
    fontSize: 15,
    color: '#1E1E2D',
    marginBottom: 12,
    lineHeight: 22,
    fontWeight: '500',
  },
  datePublication: {
    fontSize: 12,
    color: '#8F92A1',
    marginBottom: 16,
    fontWeight: '500',
  },
  statsPublication: {
    flexDirection: 'row',
    gap: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#F0F2F5',
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconeStatContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F8F9FE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  statTexte: {
    fontSize: 14,
    color: '#1E1E2D',
    fontWeight: '600',
  },
  carteProgramme: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    borderRadius: 24,
    marginBottom: 16,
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
    top: -40,
    right: -40,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#F0F2FF',
    opacity: 0.5,
  },
  enteteProgramme: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
    gap: 12,
  },
  titreProgramme: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1E1E2D',
    flex: 1,
  },
  badgeNote: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF8E1',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    gap: 4,
  },
  texteNote: {
    color: '#F57C00',
    fontSize: 13,
    fontWeight: '700',
  },
  descriptionProgramme: {
    fontSize: 14,
    color: '#8F92A1',
    marginBottom: 16,
    lineHeight: 20,
    fontWeight: '500',
  },
  detailsProgramme: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 16,
    gap: 8,
  },
  tagProgramme: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0F2FF',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    gap: 4,
    borderWidth: 1,
    borderColor: '#E0E3FF',
  },
  texteTagProgramme: {
    color: '#667eea',
    fontSize: 12,
    fontWeight: '600',
  },
  piedProgramme: {
    borderTopWidth: 1,
    borderTopColor: '#F0F2F5',
    paddingTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  badgeParticipants: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  texteParticipants: {
    fontSize: 13,
    color: '#4FACFE',
    fontWeight: '600',
  },
  carteDefi: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    borderRadius: 24,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  enteteDefi: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
    gap: 12,
  },
  conteneurTitreDefi: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  titreDefi: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1E1E2D',
    flex: 1,
  },
  badgeDefi: {
    backgroundColor: '#34C759',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  texteBadgeDefi: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  descriptionDefi: {
    fontSize: 14,
    color: '#8F92A1',
    marginBottom: 16,
    lineHeight: 20,
    fontWeight: '500',
  },
  infosDefi: {
    gap: 12,
    marginBottom: 16,
  },
  infoDefiItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0F2FF',
    padding: 12,
    borderRadius: 12,
    gap: 8,
  },
  texteInfoDefi: {
    fontSize: 13,
    color: '#667eea',
    fontWeight: '600',
  },
  badgeRecompense: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF8E1',
    padding: 12,
    borderRadius: 12,
    gap: 8,
  },
  texteRecompense: {
    fontSize: 13,
    color: '#F57C00',
    fontWeight: '600',
  },
  piedDefi: {
    borderTopWidth: 1,
    borderTopColor: '#F0F2F5',
    paddingTop: 16,
  },
  badgeParticipantsDefi: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#667eea',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    gap: 6,
    alignSelf: 'flex-start',
  },
  texteParticipantsDefi: {
    fontSize: 13,
    color: '#FFFFFF',
    fontWeight: '700',
  },
  conteneurStats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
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
  iconeConteneurStat: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.25)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  valeurStatistique: {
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
  etatVide: {
    alignItems: 'center',
    paddingVertical: 60,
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
  },
  sousTexteVide: {
    fontSize: 15,
    color: '#8F92A1',
    fontWeight: '500',
    textAlign: 'center',
    paddingHorizontal: 40,
    lineHeight: 22,
  },
  surCoucheModale: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  conteneurModale: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '90%',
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
  champSaisieModale: {
    backgroundColor: '#F8F9FE',
    borderRadius: 16,
    padding: 16,
    color: '#1E1E2D',
    fontSize: 15,
    fontWeight: '500',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E8EAED',
  },
  zoneTexte: {
    height: 100,
    textAlignVertical: 'top',
  },
  defilementOptions: {
    marginBottom: 16,
  },
  puceOption: {
    backgroundColor: '#F8F9FE',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
    marginRight: 10,
    borderWidth: 1,
    borderColor: '#E8EAED',
  },
  puceOptionSelectionnee: {
    backgroundColor: '#5B67CA',
    borderColor: '#5B67CA',
  },
  textePuceOption: {
    color: '#8F92A1',
    fontSize: 14,
    fontWeight: '600',
  },
  textePuceOptionSelectionnee: {
    color: '#FFFFFF',
    fontWeight: '700',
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
  boutonSauvegarder: {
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
  texteBoutonSauvegarder: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
