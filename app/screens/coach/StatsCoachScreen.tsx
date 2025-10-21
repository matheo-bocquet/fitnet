import React, { useState, useEffect, useContext } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  RefreshControl,
  SafeAreaView,
  Alert,
  TextInput,
  Modal,
} from 'react-native';
import { AuthContext } from '../../contexts/AuthContext';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import db from '../../../db/db';

const { width } = Dimensions.get('window');

interface StatCoach {
  id: number;
  date: string;
  nouveaux_followers: number;
  vues_programmes: number;
  inscriptions_programmes: number;
  completions_seances: number;
}

interface StatsCoachSummary {
  total_followers: number;
  total_views: number;
  total_inscriptions: number;
  total_completions: number;
  avg_views: number;
  avg_completions: number;
  active_participants: number;
  total_programs: number;
  avg_program_rating: number;
  total_tips: number;
}

interface TopProgram {
  id: number;
  titre: string;
  participants: number;
  avg_progression: number;
}

interface RecentActivity {
  type: string;
  message: string;
  date: string;
}

export default function StatsCoachScreen() {
  const { user } = useContext(AuthContext);
  const [ongletActif, setOngletActif] = useState<'vueEnsemble' | 'programmes' | 'engagement'>('vueEnsemble');
  const [stats, setStats] = useState<StatCoach[]>([]);
  const [resume, setResume] = useState<StatsCoachSummary>({
    total_followers: 0,
    total_views: 0,
    total_inscriptions: 0,
    total_completions: 0,
    avg_views: 0,
    avg_completions: 0,
    active_participants: 0,
    total_programs: 0,
    avg_program_rating: 0,
    total_tips: 0,
  });
  const [topProgrammes, setTopProgrammes] = useState<TopProgram[]>([]);
  const [activitesRecentes, setActivitesRecentes] = useState<RecentActivity[]>([]);
  const [enActualisation, setEnActualisation] = useState(false);
  const [periode, setPeriode] = useState<'7jours' | '30jours' | 'tout'>('7jours');
  const [afficherModalAjout, setAfficherModalAjout] = useState(false);
  const [nouveauProgramme, setNouveauProgramme] = useState({
    titre: '',
    description: '',
    duree: '',
    niveau: 'Débutant',
    categorie: 'Musculation',
    objectifs: '',
    exercices: '',
    imageUri: '',
    videoUri: '',
    pdfUri: '',
  });

  useEffect(() => {
    if (user?.id) {
      chargerToutesDonnees();
    }
  }, [user, periode]);

  const chargerToutesDonnees = () => {
    chargerStats();
    chargerResume();
    chargerTopProgrammes();
    chargerActivitesRecentes();
  };

  const surActualisation = async () => {
    setEnActualisation(true);
    await chargerToutesDonnees();
    setEnActualisation(false);
  };

  const chargerStats = () => {
    if (!user?.id) return;

    try {
      const limitejours = periode === '7jours' ? 7 : periode === '30jours' ? 30 : 365;
      const result = db.getAllSync<StatCoach>(
        `SELECT * FROM stats_coach WHERE coach_id = ? ORDER BY date DESC LIMIT ?`,
        [user.id, limitejours]
      ).map((r) => ({
        ...r,
        nouveaux_followers: Number(r.nouveaux_followers || 0),
        vues_programmes: Number(r.vues_programmes || 0),
        inscriptions_programmes: Number(r.inscriptions_programmes || 0),
        completions_seances: Number(r.completions_seances || 0),
      }));
      setStats(result);
    } catch (error) {
      console.error('Erreur chargement stats coach:', error);
    }
  };

  const chargerResume = () => {
    if (!user?.id) return;

    try {
      const statsResult = db.getAllSync<any>(
        `SELECT 
          COALESCE(SUM(nouveaux_followers), 0) as total_followers,
          COALESCE(SUM(vues_programmes), 0) as total_views,
          COALESCE(SUM(inscriptions_programmes), 0) as total_inscriptions,
          COALESCE(SUM(completions_seances), 0) as total_completions,
          COALESCE(AVG(vues_programmes), 0) as avg_views,
          COALESCE(AVG(completions_seances), 0) as avg_completions
        FROM stats_coach
        WHERE coach_id = ?`,
        [user.id]
      );

      const participantsActifs = db.getAllSync<any>(
        `SELECT COUNT(DISTINCT utilisateur_id) as count
        FROM participants_programmes
        WHERE programme_id IN (SELECT id FROM programmes WHERE coach_id = ?)
        AND statut = 'actif'`,
        [user.id]
      );

      const compteProgrammes = db.getAllSync<any>(
        `SELECT COUNT(*) as count FROM programmes WHERE coach_id = ?`,
        [user.id]
      );

      const noteMoyenne = db.getAllSync<any>(
        `SELECT COALESCE(AVG(note), 0) as avg_rating
        FROM avis_programmes
        WHERE programme_id IN (SELECT id FROM programmes WHERE coach_id = ?)`,
        [user.id]
      );

      const compteTips = db.getAllSync<any>(
        `SELECT COUNT(*) as count FROM tips_coach WHERE coach_id = ?`,
        [user.id]
      );

      setResume({
        total_followers: Number(statsResult[0]?.total_followers || 0),
        total_views: Number(statsResult[0]?.total_views || 0),
        total_inscriptions: Number(statsResult[0]?.total_inscriptions || 0),
        total_completions: Number(statsResult[0]?.total_completions || 0),
        avg_views: Number(statsResult[0]?.avg_views || 0),
        avg_completions: Number(statsResult[0]?.avg_completions || 0),
        active_participants: Number(participantsActifs[0]?.count || 0),
        total_programs: Number(compteProgrammes[0]?.count || 0),
        avg_program_rating: Number(noteMoyenne[0]?.avg_rating || 0),
        total_tips: Number(compteTips[0]?.count || 0),
      });
    } catch (error) {
      console.error('Erreur chargement résumé coach:', error);
    }
  };

  const chargerTopProgrammes = () => {
    if (!user?.id) return;

    try {
      const result = db.getAllSync<any>(
        `SELECT 
          p.id,
          p.titre,
          COUNT(DISTINCT pp.utilisateur_id) as participants,
          COALESCE(AVG(pp.progression), 0) as avg_progression
        FROM programmes p
        LEFT JOIN participants_programmes pp ON p.id = pp.programme_id AND pp.statut = 'actif'
        WHERE p.coach_id = ?
        GROUP BY p.id
        ORDER BY participants DESC
        LIMIT 5`,
        [user.id]
      );

      setTopProgrammes(result.map(r => ({
        id: r.id,
        titre: r.titre,
        participants: Number(r.participants || 0),
        avg_progression: Number(r.avg_progression || 0),
      })));
    } catch (error) {
      console.error('Erreur chargement top programmes:', error);
    }
  };

  const chargerActivitesRecentes = () => {
    if (!user?.id) return;

    try {
      const activities: RecentActivity[] = [];

      const inscriptions = db.getAllSync<any>(
        `SELECT u.pseudo, pp.date_inscription, p.titre
        FROM participants_programmes pp
        JOIN utilisateurs u ON pp.utilisateur_id = u.id
        JOIN programmes p ON pp.programme_id = p.id
        WHERE p.coach_id = ?
        ORDER BY pp.date_inscription DESC
        LIMIT 5`,
        [user.id]
      );

      inscriptions.forEach(i => {
        activities.push({
          type: 'inscription',
          message: `${i.pseudo} s'est inscrit à "${i.titre}"`,
          date: i.date_inscription,
        });
      });

      const avis = db.getAllSync<any>(
        `SELECT u.pseudo, a.note, a.date, p.titre
        FROM avis_programmes a
        JOIN utilisateurs u ON a.utilisateur_id = u.id
        JOIN programmes p ON a.programme_id = p.id
        WHERE p.coach_id = ?
        ORDER BY a.date DESC
        LIMIT 5`,
        [user.id]
      );

      avis.forEach(a => {
        activities.push({
          type: 'avis',
          message: `${a.pseudo} a noté "${a.titre}" ${a.note}/5⭐`,
          date: a.date,
        });
      });

      activities.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      setActivitesRecentes(activities.slice(0, 10));
    } catch (error) {
      console.error('Erreur chargement activités:', error);
    }
  };

  const choisirImage = async () => {
    const resultat = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [16, 9],
      quality: 0.8,
    });

    if (!resultat.canceled) {
      setNouveauProgramme({...nouveauProgramme, imageUri: resultat.assets[0].uri});
    }
  };

  const choisirVideo = async () => {
    const resultat = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Videos,
      allowsEditing: true,
      quality: 0.8,
    });

    if (!resultat.canceled) {
      setNouveauProgramme({...nouveauProgramme, videoUri: resultat.assets[0].uri});
    }
  };

  const choisirPdf = async () => {
    const resultat = await DocumentPicker.getDocumentAsync({
      type: 'application/pdf',
      copyToCacheDirectory: true,
    });

    if (!resultat.canceled) {
      setNouveauProgramme({...nouveauProgramme, pdfUri: resultat.assets[0].uri});
    }
  };

  const gererAjoutProgramme = () => {
    if (!user?.id || !nouveauProgramme.titre.trim()) {
      Alert.alert('Erreur', 'Le titre est obligatoire');
      return;
    }

    try {
      db.runSync(
        `INSERT INTO programmes (coach_id, titre, description, duree, niveau, objectifs, exercices, categorie, date_creation, image, video, pdf)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          user.id,
          nouveauProgramme.titre,
          nouveauProgramme.description,
          nouveauProgramme.duree,
          nouveauProgramme.niveau,
          nouveauProgramme.objectifs,
          nouveauProgramme.exercices,
          nouveauProgramme.categorie,
          new Date().toISOString(),
          nouveauProgramme.imageUri,
          nouveauProgramme.videoUri,
          nouveauProgramme.pdfUri,
        ]
      );

      Alert.alert('✅ Succès', 'Programme créé avec succès !');
      setAfficherModalAjout(false);
      setNouveauProgramme({
        titre: '',
        description: '',
        duree: '',
        niveau: 'Débutant',
        categorie: 'Musculation',
        objectifs: '',
        exercices: '',
        imageUri: '',
        videoUri: '',
        pdfUri: '',
      });
      chargerToutesDonnees();
    } catch (error) {
      console.error('Erreur création programme:', error);
      Alert.alert('❌ Erreur', 'Impossible de créer le programme');
    }
  };

  const afficherGraphique = (cleStat: keyof StatCoach, titre: string, couleur: string) => {
    const donneesGraphique = stats.slice(0, periode === '7jours' ? 7 : periode === '30jours' ? 30 : stats.length).reverse();
    if (donneesGraphique.length === 0) return null;

    const valeurMax = Math.max(...donneesGraphique.map((s) => Number(s[cleStat] || 0)), 1);
    const hauteurGraphique = 150;
    const largeurBarre = Math.max((width - 60) / donneesGraphique.length, 15);

    return (
      <View style={styles.conteneurGraphique}>
        <Text style={styles.titreGraphique}>{titre}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.graphique}>
            <View style={styles.conteneurBarres}>
              {donneesGraphique.map((stat) => {
                const valeur = Number(stat[cleStat] || 0);
                const hauteur = valeurMax > 0 ? (valeur / valeurMax) * hauteurGraphique : 0;

                return (
                  <View key={stat.id} style={styles.envelopeBarre}>
                    <View style={[styles.barre, { height: hauteur, width: largeurBarre - 5, backgroundColor: couleur }]}>
                      <Text style={styles.valeurBarre}>{valeur}</Text>
                    </View>
                    <Text style={styles.labelBarre}>
                      {new Date(stat.date).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        </ScrollView>
      </View>
    );
  };

  const afficherVueEnsemble = () => (
    <View>
      <View style={styles.grilleResume}>
        <LinearGradient colors={['#667eea', '#764ba2']} style={styles.carteResume}>
          <View style={styles.iconeConteneurResume}>
            <Ionicons name="people" size={28} color="#FFFFFF" />
          </View>
          <Text style={styles.valeurResume}>{resume.active_participants}</Text>
          <Text style={styles.labelResume}>Participants actifs</Text>
        </LinearGradient>

        <LinearGradient colors={['#f093fb', '#f5576c']} style={styles.carteResume}>
          <View style={styles.iconeConteneurResume}>
            <Ionicons name="eye" size={28} color="#FFFFFF" />
          </View>
          <Text style={styles.valeurResume}>{resume.total_views}</Text>
          <Text style={styles.labelResume}>Vues totales</Text>
        </LinearGradient>

        <LinearGradient colors={['#4facfe', '#00f2fe']} style={styles.carteResume}>
          <View style={styles.iconeConteneurResume}>
            <Ionicons name="person-add" size={28} color="#FFFFFF" />
          </View>
          <Text style={styles.valeurResume}>{resume.total_inscriptions}</Text>
          <Text style={styles.labelResume}>Inscriptions</Text>
        </LinearGradient>

        <LinearGradient colors={['#43e97b', '#38f9d7']} style={styles.carteResume}>
          <View style={styles.iconeConteneurResume}>
            <Ionicons name="checkmark-circle" size={28} color="#FFFFFF" />
          </View>
          <Text style={styles.valeurResume}>{resume.total_completions}</Text>
          <Text style={styles.labelResume}>Séances complétées</Text>
        </LinearGradient>
      </View>

      <View style={styles.selecteurPeriode}>
        {(['7jours', '30jours', 'tout'] as const).map((p) => (
          <TouchableOpacity
            key={p}
            style={[styles.boutonPeriode, periode === p && styles.boutonPeriodeActif]}
            onPress={() => setPeriode(p)}
          >
            <Text style={[styles.texteBoutonPeriode, periode === p && styles.texteBoutonPeriodeActif]}>
              {p === '7jours' ? '7 jours' : p === '30jours' ? '30 jours' : 'Tout'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {afficherGraphique('nouveaux_followers', 'Nouveaux abonnés', '#667eea')}
      {afficherGraphique('vues_programmes', 'Vues programmes', '#f5576c')}
      {afficherGraphique('inscriptions_programmes', 'Inscriptions', '#00f2fe')}
      {afficherGraphique('completions_seances', 'Séances complétées', '#38f9d7')}
    </View>
  );

  const afficherProgrammes = () => (
    <View>
      <View style={styles.enteteProgrammes}>
        <View>
          <Text style={styles.titreSectionBlanc}>Top Programmes</Text>
          <View style={styles.ligneStat}>
            <View style={styles.badgeStat}>
              <Ionicons name="folder" size={14} color="#667eea" />
              <Text style={styles.labelStat}>{resume.total_programs} total</Text>
            </View>
            <View style={styles.badgeStat}>
              <Ionicons name="star" size={14} color="#FFC371" />
              <Text style={styles.labelStat}>{resume.avg_program_rating.toFixed(1)}</Text>
            </View>
          </View>
        </View>
        <TouchableOpacity onPress={() => setAfficherModalAjout(true)}>
          <LinearGradient colors={['#667eea', '#764ba2']} style={styles.boutonAjouter}>
            <Ionicons name="add-circle" size={22} color="#FFFFFF" />
            <Text style={styles.texteAjouter}>Créer</Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>

      {topProgrammes.map((programme) => (
        <View key={programme.id} style={styles.carteProgramme}>
          <View style={styles.enteteProgrammeItem}>
            <Text style={styles.titreProgramme}>{programme.titre}</Text>
            <View style={styles.badgeParticipants}>
              <Ionicons name="people" size={14} color="#FFFFFF" />
              <Text style={styles.texteBadgeParticipants}>{programme.participants}</Text>
            </View>
          </View>
          
          <View style={styles.statsProgramme}>
            <View style={styles.statProgramme}>
              <Text style={styles.labelStatProgramme}>Progression moyenne</Text>
              <Text style={styles.valeurStatProgramme}>{programme.avg_progression.toFixed(0)}%</Text>
            </View>
          </View>

          <View style={styles.fondBarreProgression}>
            <LinearGradient
              colors={['#43e97b', '#38f9d7']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={[styles.remplissageBarreProgression, { width: `${Math.min(programme.avg_progression, 100)}%` }]}
            />
          </View>
        </View>
      ))}

      {topProgrammes.length === 0 && (
        <View style={styles.etatVide}>
          <View style={styles.conteneurIconeVide}>
            <Ionicons name="barbell-outline" size={64} color="#667eea" />
          </View>
          <Text style={styles.texteVide}>Aucun programme créé</Text>
          <Text style={styles.sousTexteVide}>Crée ton premier programme d'entraînement</Text>
          <TouchableOpacity onPress={() => setAfficherModalAjout(true)}>
            <LinearGradient colors={['#667eea', '#764ba2']} style={styles.boutonVide}>
              <Text style={styles.texteBoutonVide}>Créer mon premier programme</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );

  const afficherEngagement = () => (
    <View>
      <Text style={styles.titreSectionBlanc}>Activité récente</Text>
      
      {activitesRecentes.map((activite, index) => (
        <View key={index} style={styles.carteActivite}>
          <View style={[
            styles.iconeActivite,
            { backgroundColor: activite.type === 'inscription' ? '#4FACFE20' : '#FFC37120' }
          ]}>
            <Ionicons 
              name={activite.type === 'inscription' ? 'person-add' : 'star'} 
              size={24} 
              color={activite.type === 'inscription' ? '#4FACFE' : '#FFC371'} 
            />
          </View>
          <View style={styles.contenuActivite}>
            <Text style={styles.messageActivite}>{activite.message}</Text>
            <Text style={styles.dateActivite}>
              {new Date(activite.date).toLocaleDateString('fr-FR', {
                day: 'numeric',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </Text>
          </View>
        </View>
      ))}

      {activitesRecentes.length === 0 && (
        <View style={styles.etatVide}>
          <View style={styles.conteneurIconeVide}>
            <Ionicons name="notifications-off-outline" size={64} color="#8F92A1" />
          </View>
          <Text style={styles.texteVide}>Aucune activité récente</Text>
          <Text style={styles.sousTexteVide}>Les actions de tes participants apparaîtront ici</Text>
        </View>
      )}

      <View style={styles.sectionTips}>
        <Text style={styles.titreSectionBlanc}>Tes Conseils</Text>
        <LinearGradient colors={['#FA709A', '#FEE140']} style={styles.carteTips}>
          <View style={styles.iconeConteneurTips}>
            <Ionicons name="bulb" size={32} color="#FFFFFF" />
          </View>
          <Text style={styles.valeurTips}>{resume.total_tips}</Text>
          <Text style={styles.labelTips}>Tips publiés</Text>
        </LinearGradient>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.conteneur}>
      <View style={styles.entete}>
        <View>
          <Text style={styles.titre}>Dashboard Coach</Text>
          <Text style={styles.sousTitre}>Suivez vos performances 📊</Text>
        </View>
      </View>

      <View style={styles.onglets}>
        <TouchableOpacity
          style={[styles.onglet, ongletActif === 'vueEnsemble' && styles.ongletActif]}
          onPress={() => setOngletActif('vueEnsemble')}
        >
          <Ionicons name="analytics" size={20} color={ongletActif === 'vueEnsemble' ? '#5B67CA' : '#8F92A1'} />
          <Text style={[styles.texteOnglet, ongletActif === 'vueEnsemble' && styles.texteOngletActif]}>
            Vue d'ensemble
          </Text>
          {ongletActif === 'vueEnsemble' && <View style={styles.indicateurOnglet} />}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.onglet, ongletActif === 'programmes' && styles.ongletActif]}
          onPress={() => setOngletActif('programmes')}
        >
          <Ionicons name="barbell" size={20} color={ongletActif === 'programmes' ? '#5B67CA' : '#8F92A1'} />
          <Text style={[styles.texteOnglet, ongletActif === 'programmes' && styles.texteOngletActif]}>
            Programmes
          </Text>
          {ongletActif === 'programmes' && <View style={styles.indicateurOnglet} />}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.onglet, ongletActif === 'engagement' && styles.ongletActif]}
          onPress={() => setOngletActif('engagement')}
        >
          <Ionicons name="heart" size={20} color={ongletActif === 'engagement' ? '#5B67CA' : '#8F92A1'} />
          <Text style={[styles.texteOnglet, ongletActif === 'engagement' && styles.texteOngletActif]}>
            Engagement
          </Text>
          {ongletActif === 'engagement' && <View style={styles.indicateurOnglet} />}
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.contenu}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={enActualisation} onRefresh={surActualisation} tintColor="#5B67CA" />
        }
      >
        {ongletActif === 'vueEnsemble' && afficherVueEnsemble()}
        {ongletActif === 'programmes' && afficherProgrammes()}
        {ongletActif === 'engagement' && afficherEngagement()}
        
        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Modale création programme */}
      <Modal
        visible={afficherModalAjout}
        animationType="slide"
        transparent
        onRequestClose={() => setAfficherModalAjout(false)}
      >
        <View style={styles.surCoucheModale}>
          <View style={styles.conteneurModale}>
            <View style={styles.enteteModale}>
              <Text style={styles.titreModale}>Nouveau Programme</Text>
              <TouchableOpacity onPress={() => setAfficherModalAjout(false)}>
                <Text style={styles.boutonFermer}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.contenuModale} showsVerticalScrollIndicator={false}>
              <Text style={styles.labelSaisie}>Titre du programme</Text>
              <TextInput
                style={styles.champTexte}
                placeholder="Ex: Programme Force 8 semaines"
                placeholderTextColor="#8F92A1"
                value={nouveauProgramme.titre}
                onChangeText={(text) => setNouveauProgramme({...nouveauProgramme, titre: text})}
              />

              <Text style={styles.labelSaisie}>Description</Text>
              <TextInput
                style={[styles.champTexte, styles.zoneTexte]}
                placeholder="Décris ton programme en détail..."
                placeholderTextColor="#8F92A1"
                multiline
                numberOfLines={4}
                value={nouveauProgramme.description}
                onChangeText={(text) => setNouveauProgramme({...nouveauProgramme, description: text})}
              />

              <Text style={styles.labelSaisie}>Durée</Text>
              <TextInput
                style={styles.champTexte}
                placeholder="Ex: 8 semaines"
                placeholderTextColor="#8F92A1"
                value={nouveauProgramme.duree}
                onChangeText={(text) => setNouveauProgramme({...nouveauProgramme, duree: text})}
              />

              <Text style={styles.labelSaisie}>Objectifs</Text>
              <TextInput
                style={styles.champTexte}
                placeholder="Ex: Augmenter la force de 20%"
                placeholderTextColor="#8F92A1"
                value={nouveauProgramme.objectifs}
                onChangeText={(text) => setNouveauProgramme({...nouveauProgramme, objectifs: text})}
              />

              <Text style={styles.labelSaisie}>Exercices</Text>
              <TextInput
                style={[styles.champTexte, styles.zoneTexte]}
                placeholder="Ex: Squat, Bench Press, Deadlift..."
                placeholderTextColor="#8F92A1"
                multiline
                value={nouveauProgramme.exercices}
                onChangeText={(text) => setNouveauProgramme({...nouveauProgramme, exercices: text})}
              />

              <Text style={styles.labelSaisie}>Niveau</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.defilementOptions}>
                {['Débutant', 'Intermédiaire', 'Avancé', 'Expert'].map((niveau) => (
                  <TouchableOpacity
                    key={niveau}
                    style={[
                      styles.puceOption,
                      nouveauProgramme.niveau === niveau && styles.puceOptionSelectionnee,
                    ]}
                    onPress={() => setNouveauProgramme({...nouveauProgramme, niveau})}
                  >
                    <Text style={[
                      styles.textePuceOption,
                      nouveauProgramme.niveau === niveau && styles.textePuceOptionSelectionnee,
                    ]}>{niveau}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <Text style={styles.labelSaisie}>Catégorie</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.defilementOptions}>
                {['Musculation', 'Cardio', 'Course', 'Yoga', 'CrossFit', 'Boxe'].map((cat) => (
                  <TouchableOpacity
                    key={cat}
                    style={[
                      styles.puceOption,
                      nouveauProgramme.categorie === cat && styles.puceOptionSelectionnee,
                    ]}
                    onPress={() => setNouveauProgramme({...nouveauProgramme, categorie: cat})}
                  >
                    <Text style={[
                      styles.textePuceOption,
                      nouveauProgramme.categorie === cat && styles.textePuceOptionSelectionnee,
                    ]}>{cat}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <Text style={styles.sousTitreSection}>Médias du programme</Text>

              <TouchableOpacity style={styles.boutonMedia} onPress={choisirImage}>
                <View style={[styles.iconeMedia, { backgroundColor: nouveauProgramme.imageUri ? '#34C75920' : '#5B67CA20' }]}>
                  <Ionicons 
                    name={nouveauProgramme.imageUri ? "checkmark-circle" : "image"} 
                    size={24} 
                    color={nouveauProgramme.imageUri ? "#34C759" : "#5B67CA"} 
                  />
                </View>
                <Text style={styles.texteMedia}>
                  {nouveauProgramme.imageUri ? "Image ajoutée ✓" : "Ajouter une image"}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.boutonMedia} onPress={choisirVideo}>
                <View style={[styles.iconeMedia, { backgroundColor: nouveauProgramme.videoUri ? '#34C75920' : '#5B67CA20' }]}>
                  <Ionicons 
                    name={nouveauProgramme.videoUri ? "checkmark-circle" : "videocam"} 
                    size={24} 
                    color={nouveauProgramme.videoUri ? "#34C759" : "#5B67CA"} 
                  />
                </View>
                <Text style={styles.texteMedia}>
                  {nouveauProgramme.videoUri ? "Vidéo ajoutée ✓" : "Ajouter une vidéo"}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.boutonMedia} onPress={choisirPdf}>
                <View style={[styles.iconeMedia, { backgroundColor: nouveauProgramme.pdfUri ? '#34C75920' : '#5B67CA20' }]}>
                  <Ionicons 
                    name={nouveauProgramme.pdfUri ? "checkmark-circle" : "document-text"} 
                    size={24} 
                    color={nouveauProgramme.pdfUri ? "#34C759" : "#5B67CA"} 
                  />
                </View>
                <Text style={styles.texteMedia}>
                  {nouveauProgramme.pdfUri ? "PDF ajouté ✓" : "Ajouter un PDF"}
                </Text>
              </TouchableOpacity>
            </ScrollView>

            <View style={styles.actionsModale}>
              <TouchableOpacity
                style={styles.boutonAnnuler}
                onPress={() => setAfficherModalAjout(false)}
              >
                <Text style={styles.texteBoutonAnnuler}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={gererAjoutProgramme}>
                <LinearGradient colors={['#667eea', '#764ba2']} style={styles.boutonSauvegarder}>
                  <Text style={styles.texteBoutonSauvegarder}>Créer le programme</Text>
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
  entete: {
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
    marginBottom: 4,
  },
  sousTitre: {
    fontSize: 15,
    color: '#8F92A1',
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
    gap: 6,
    position: 'relative',
  },
  ongletActif: {
    backgroundColor: '#F0F2FF',
  },
  texteOnglet: {
    fontSize: 13,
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
    width: 40,
    height: 3,
    backgroundColor: '#5B67CA',
    borderRadius: 2,
  },
  contenu: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  grilleResume: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 24,
  },
  carteResume: {
    width: (width - 52) / 2,
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 6,
  },
  iconeConteneurResume: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.25)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  valeurResume: {
    fontSize: 32,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 6,
  },
  labelResume: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.95)',
    textAlign: 'center',
    fontWeight: '600',
  },
  selecteurPeriode: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 4,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  boutonPeriode: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 12,
  },
  boutonPeriodeActif: {
    backgroundColor: '#F0F2FF',
  },
  texteBoutonPeriode: {
    fontSize: 14,
    color: '#8F92A1',
    fontWeight: '600',
  },
  texteBoutonPeriodeActif: {
    color: '#5B67CA',
    fontWeight: '700',
  },
  conteneurGraphique: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  titreGraphique: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1E1E2D',
    marginBottom: 20,
  },
  graphique: {
    height: 180,
  },
  conteneurBarres: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 150,
  },
  envelopeBarre: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginRight: 8,
  },
  barre: {
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    justifyContent: 'flex-start',
    alignItems: 'center',
    paddingTop: 8,
    minHeight: 30,
  },
  valeurBarre: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  labelBarre: {
    color: '#8F92A1',
    fontSize: 11,
    marginTop: 8,
    fontWeight: '500',
  },
  titreSectionBlanc: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1E1E2D',
    marginBottom: 16,
  },
  enteteProgrammes: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  ligneStat: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  badgeStat: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FE',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    gap: 6,
  },
  labelStat: {
    fontSize: 13,
    color: '#1E1E2D',
    fontWeight: '600',
  },
  boutonAjouter: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 16,
    gap: 6,
    shadowColor: '#667eea',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  texteAjouter: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
  carteProgramme: {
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
  enteteProgrammeItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  titreProgramme: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1E1E2D',
    flex: 1,
    marginRight: 12,
  },
  badgeParticipants: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#4FACFE',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    gap: 4,
  },
  texteBadgeParticipants: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  statsProgramme: {
    marginBottom: 16,
  },
  statProgramme: {
    flex: 1,
  },
  labelStatProgramme: {
    fontSize: 13,
    color: '#8F92A1',
    marginBottom: 6,
    fontWeight: '500',
  },
  valeurStatProgramme: {
    fontSize: 24,
    fontWeight: '800',
    color: '#1E1E2D',
  },
  fondBarreProgression: {
    height: 10,
    backgroundColor: '#F0F2F5',
    borderRadius: 6,
    overflow: 'hidden',
  },
  remplissageBarreProgression: {
    height: '100%',
    borderRadius: 6,
  },
  carteActivite: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    marginBottom: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  iconeActivite: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  contenuActivite: {
    flex: 1,
  },
  messageActivite: {
    fontSize: 15,
    color: '#1E1E2D',
    marginBottom: 6,
    fontWeight: '500',
    lineHeight: 22,
  },
  dateActivite: {
    fontSize: 13,
    color: '#8F92A1',
    fontWeight: '500',
  },
  sectionTips: {
    marginTop: 24,
  },
  carteTips: {
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
    shadowColor: '#FA709A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 8,
  },
  iconeConteneurTips: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255,255,255,0.25)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  valeurTips: {
    fontSize: 48,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  labelTips: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.95)',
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
    marginBottom: 24,
    paddingHorizontal: 40,
    lineHeight: 22,
  },
  boutonVide: {
    paddingHorizontal: 28,
    paddingVertical: 16,
    borderRadius: 16,
    shadowColor: '#667eea',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  texteBoutonVide: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 16,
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
  champTexte: {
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
  sousTitreSection: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1E1E2D',
    marginBottom: 16,
    marginTop: 8,
  },
  boutonMedia: {
    backgroundColor: '#F8F9FE',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E8EAED',
  },
  iconeMedia: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  texteMedia: {
    color: '#1E1E2D',
    fontSize: 15,
    fontWeight: '600',
    flex: 1,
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