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
  Dimensions,
  SafeAreaView,
} from 'react-native';
import { AuthContext } from '../../contexts/AuthContext';
import db from '../../../db/db';

const { width } = Dimensions.get('window');

interface Statistique {
  id: number;
  date: string;
  distance?: number;
  duree?: number;
  poids?: number;
  repetitions?: number;
}

interface Objectif {
  id: number;
  titre: string;
  cible: string;
  progression: number;
  date_limite: string;
}

interface ResumeStat {
  total_entrainements: number;
  distance_totale: number;
  duree_totale: number;
  distance_moyenne: number;
  duree_moyenne: number;
}

export default function EcranStats() {
  const { user } = useContext(AuthContext);
  const [ongletActif, setOngletActif] = useState<'apercu' | 'historique' | 'objectifs'>('apercu');
  const [stats, setStats] = useState<Statistique[]>([]);
  const [objectifs, setObjectifs] = useState<Objectif[]>([]);
  const [resume, setResume] = useState<ResumeStat>({
    total_entrainements: 0,
    distance_totale: 0,
    duree_totale: 0,
    distance_moyenne: 0,
    duree_moyenne: 0,
  });
  const [modaleCreerObjectifVisible, setModaleCreerObjectifVisible] = useState(false);
  const [nouvelObjectif, setNouvelObjectif] = useState({
    titre: '',
    cible: '',
    date_limite: '',
  });

  useEffect(() => {
    if (user) {
      chargerStats();
      chargerObjectifs();
      chargerResume();
    }
  }, [user]);

  const chargerStats = () => {
    if (!user?.id) return;

    try {
      const resultat = db.getAllSync<Statistique>(`
        SELECT * FROM statistiques 
        WHERE utilisateur_id = ?
        ORDER BY date DESC
        LIMIT 30
      `, [user.id]);
      setStats(resultat);
    } catch (erreur) {
      console.error('Erreur chargement stats:', erreur);
    }
  };

  const chargerObjectifs = () => {
    if (!user?.id) return;

    try {
      const resultat = db.getAllSync<Objectif>(`
        SELECT * FROM objectifs 
        WHERE utilisateur_id = ?
        ORDER BY date_limite ASC
      `, [user.id]);
      setObjectifs(resultat);
    } catch (erreur) {
      console.error('Erreur chargement objectifs:', erreur);
    }
  };

  const chargerResume = () => {
    if (!user?.id) return;

    try {
      const resultat = db.getAllSync<any>(`
        SELECT 
          COUNT(*) as total_entrainements,
          COALESCE(SUM(distance), 0) as distance_totale,
          COALESCE(SUM(duree), 0) as duree_totale,
          COALESCE(AVG(distance), 0) as distance_moyenne,
          COALESCE(AVG(duree), 0) as duree_moyenne
        FROM statistiques 
        WHERE utilisateur_id = ?
      `, [user.id]);

      if (resultat.length > 0) {
        setResume(resultat[0]);
      }
    } catch (erreur) {
      console.error('Erreur chargement résumé:', erreur);
    }
  };

  const gererCreerObjectif = () => {
    if (!nouvelObjectif.titre.trim() || !nouvelObjectif.cible.trim()) {
      Alert.alert('Erreur', 'Veuillez remplir tous les champs obligatoires');
      return;
    }

    try {
      const dateLimit = nouvelObjectif.date_limite 
        ? new Date(nouvelObjectif.date_limite).toISOString()
        : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

      db.runSync(
        `INSERT INTO objectifs (utilisateur_id, titre, cible, progression, date_limite) 
         VALUES (?, ?, ?, ?, ?)`,
        [user?.id || 1, nouvelObjectif.titre, nouvelObjectif.cible, 0, dateLimit]
      );

      Alert.alert('Objectif créé', 'Ton objectif a été ajouté');
      setModaleCreerObjectifVisible(false);
      setNouvelObjectif({ titre: '', cible: '', date_limite: '' });
      chargerObjectifs();
    } catch (erreur) {
      console.error('Erreur création objectif:', erreur);
    }
  };

  const gererMajProgressionObjectif = (idObjectif: number, progressionActuelle: number) => {
    Alert.prompt(
      'Mettre à jour',
      `Progression actuelle: ${progressionActuelle.toFixed(1)}%`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Mettre à jour',
          onPress: (valeur?: string) => {
            const nouvelleProgression = parseFloat(valeur || '0');
            if (nouvelleProgression >= 0 && nouvelleProgression <= 100) {
              try {
                db.runSync(
                  `UPDATE objectifs SET progression = ? WHERE id = ?`,
                  [nouvelleProgression, idObjectif]
                );
                chargerObjectifs();
                
                if (nouvelleProgression === 100) {
                  Alert.alert('Bravo!', 'Objectif atteint! 🎉');
                }
              } catch (erreur) {
                console.error('Erreur mise à jour objectif:', erreur);
              }
            }
          },
        },
      ],
      'plain-text',
      progressionActuelle.toString()
    );
  };

  const gererSupprimerObjectif = (idObjectif: number) => {
    Alert.alert(
      'Supprimer',
      'Es-tu sûr de vouloir supprimer cet objectif ?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: () => {
            try {
              db.runSync(`DELETE FROM objectifs WHERE id = ?`, [idObjectif]);
              chargerObjectifs();
            } catch (erreur) {
              console.error('Erreur suppression objectif:', erreur);
            }
          },
        },
      ]
    );
  };

  const obtenirDonneesGraphique = () => {
    const derniers7Jours = stats.slice(0, 7).reverse();
    return derniers7Jours;
  };

  const obtenirJoursRestants = (dateStr: string) => {
    const date = new Date(dateStr);
    const maintenant = new Date();
    const diff = date.getTime() - maintenant.getTime();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  };

  const renduGraphiqueDistance = () => {
    const donneesGraphique = obtenirDonneesGraphique();
    if (donneesGraphique.length === 0) return null;

    const distanceMax = Math.max(...donneesGraphique.map(s => s.distance || 0));
    const hauteurGraphique = 120;
    const largeurBarre = (width - 80) / donneesGraphique.length;

    return (
      <View style={styles.conteneurGraphique}>
        <View style={styles.enTeteGraphique}>
          <Text style={styles.titreGraphique}>Progression Distance</Text>
          <View style={styles.badgePeriode}>
            <Text style={styles.texteBadgePeriode}>7 jours</Text>
          </View>
        </View>
        <View style={styles.graphique}>
          <View style={styles.conteneurBarres}>
            {donneesGraphique.map((stat, index) => {
              const hauteur = distanceMax > 0 ? ((stat.distance || 0) / distanceMax) * hauteurGraphique : 20;
              const couleur = index % 2 === 0 ? '#5B67CA' : '#12D8FA';
              
              return (
                <View key={stat.id} style={styles.conteneurBarre}>
                  <View style={[styles.barre, { height, width: largeurBarre - 10, backgroundColor: couleur }]}>
                    <Text style={styles.valeurBarre}>{(stat.distance || 0).toFixed(1)}</Text>
                  </View>
                  <Text style={styles.labelBarre}>
                    {new Date(stat.date).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.conteneur}>
      <View style={styles.enTete}>
        <Text style={styles.titre}>Statistiques</Text>
      </View>

      <View style={styles.onglets}>
        <TouchableOpacity
          style={[styles.onglet, ongletActif === 'apercu' && styles.ongletActif]}
          onPress={() => setOngletActif('apercu')}
        >
          <Text style={[styles.texteOnglet, ongletActif === 'apercu' && styles.texteOngletActif]}>
            📊 Aperçu
          </Text>
          {ongletActif === 'apercu' && <View style={styles.indicateurOnglet} />}
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.onglet, ongletActif === 'historique' && styles.ongletActif]}
          onPress={() => setOngletActif('historique')}
        >
          <Text style={[styles.texteOnglet, ongletActif === 'historique' && styles.texteOngletActif]}>
            📅 Historique
          </Text>
          {ongletActif === 'historique' && <View style={styles.indicateurOnglet} />}
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.onglet, ongletActif === 'objectifs' && styles.ongletActif]}
          onPress={() => setOngletActif('objectifs')}
        >
          <Text style={[styles.texteOnglet, ongletActif === 'objectifs' && styles.texteOngletActif]}>
            🎯 Objectifs
          </Text>
          {ongletActif === 'objectifs' && <View style={styles.indicateurOnglet} />}
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.contenu} showsVerticalScrollIndicator={false}>
        {ongletActif === 'apercu' && (
          <View>
            <View style={styles.grilleResume}>
              <View style={[styles.carteResume, { backgroundColor: '#5B67CA' }]}>
                <View style={styles.iconeResume}>
                  <Text style={styles.texteIconeResume}>🏃‍♂️</Text>
                </View>
                <Text style={styles.valeurResume}>{resume.total_entrainements}</Text>
                <Text style={styles.labelResume}>Entraînements</Text>
              </View>
              <View style={[styles.carteResume, { backgroundColor: '#12D8FA' }]}>
                <View style={styles.iconeResume}>
                  <Text style={styles.texteIconeResume}>📏</Text>
                </View>
                <Text style={styles.valeurResume}>{resume.distance_totale.toFixed(1)}</Text>
                <Text style={styles.labelResume}>Distance km</Text>
              </View>
              <View style={[styles.carteResume, { backgroundColor: '#FF6B9D' }]}>
                <View style={styles.iconeResume}>
                  <Text style={styles.texteIconeResume}>⏱️</Text>
                </View>
                <Text style={styles.valeurResume}>{Math.round(resume.duree_totale)}</Text>
                <Text style={styles.labelResume}>Minutes</Text>
              </View>
              <View style={[styles.carteResume, { backgroundColor: '#C471ED' }]}>
                <View style={styles.iconeResume}>
                  <Text style={styles.texteIconeResume}>📊</Text>
                </View>
                <Text style={styles.valeurResume}>{resume.distance_moyenne.toFixed(1)}</Text>
                <Text style={styles.labelResume}>Moy. km</Text>
              </View>
            </View>

            {renduGraphiqueDistance()}

            {stats.length === 0 && (
              <View style={styles.etatVide}>
                <View style={styles.conteneurIconeVide}>
                  <Text style={styles.iconeVide}>📊</Text>
                </View>
                <Text style={styles.texteVide}>Aucune statistique</Text>
                <Text style={styles.sousTexteVide}>
                  Commence à t'entraîner pour voir tes progrès !
                </Text>
              </View>
            )}
          </View>
        )}

        {ongletActif === 'historique' && (
          <View>
            {stats.map((stat, index) => (
              <View key={stat.id} style={styles.carteHistorique}>
                <View style={styles.puceDate}>
                  <Text style={styles.jourDate}>
                    {new Date(stat.date).toLocaleDateString('fr-FR', { day: '2-digit' })}
                  </Text>
                  <Text style={styles.moisDate}>
                    {new Date(stat.date).toLocaleDateString('fr-FR', { month: 'short' })}
                  </Text>
                </View>
                <View style={styles.conteneurStatsHistorique}>
                  {stat.distance && (
                    <View style={styles.statHistorique}>
                      <Text style={styles.labelStatHistorique}>Distance</Text>
                      <Text style={styles.valeurStatHistorique}>{stat.distance} km</Text>
                    </View>
                  )}
                  {stat.duree && (
                    <View style={styles.statHistorique}>
                      <Text style={styles.labelStatHistorique}>Durée</Text>
                      <Text style={styles.valeurStatHistorique}>{stat.duree} min</Text>
                    </View>
                  )}
                  {stat.poids && (
                    <View style={styles.statHistorique}>
                      <Text style={styles.labelStatHistorique}>Poids</Text>
                      <Text style={styles.valeurStatHistorique}>{stat.poids} kg</Text>
                    </View>
                  )}
                  {stat.repetitions && (
                    <View style={styles.statHistorique}>
                      <Text style={styles.labelStatHistorique}>Reps</Text>
                      <Text style={styles.valeurStatHistorique}>{stat.repetitions}</Text>
                    </View>
                  )}
                </View>
              </View>
            ))}

            {stats.length === 0 && (
              <View style={styles.etatVide}>
                <View style={styles.conteneurIconeVide}>
                  <Text style={styles.iconeVide}>📅</Text>
                </View>
                <Text style={styles.texteVide}>Aucun historique</Text>
                <Text style={styles.sousTexteVide}>Tes entraînements apparaîtront ici</Text>
              </View>
            )}
          </View>
        )}

        {ongletActif === 'objectifs' && (
          <View>
            <TouchableOpacity
              style={styles.boutonCreerObjectif}
              onPress={() => setModaleCreerObjectifVisible(true)}
            >
              <Text style={styles.texteBoutonCreerObjectif}>+ Nouvel objectif</Text>
            </TouchableOpacity>

            {objectifs.map((objectif, index) => {
              const joursRestants = obtenirJoursRestants(objectif.date_limite);
              const estComplet = objectif.progression >= 100;
              const estExpire = joursRestants < 0 && !estComplet;
              const couleurs = ['#5B67CA', '#12D8FA', '#FF6B9D', '#C471ED', '#FFC371'];
              const couleur = couleurs[index % couleurs.length];

              return (
                <View key={objectif.id} style={[styles.carteObjectif, estComplet && styles.carteObjectifComplete]}>
                  <View style={styles.enTeteObjectif}>
                    <Text style={styles.titreObjectif}>{objectif.titre}</Text>
                    <TouchableOpacity onPress={() => gererSupprimerObjectif(objectif.id)}>
                      <View style={styles.boutonSupprimer}>
                        <Text style={styles.texteSupprimer}>✕</Text>
                      </View>
                    </TouchableOpacity>
                  </View>

                  <Text style={styles.cibleObjectif}>🎯 {objectif.cible}</Text>

                  <View style={styles.conteneurProgression}>
                    <View style={styles.fondBarreProgression}>
                      <View
                        style={[
                          styles.remplissageBarreProgression,
                          { width: `${Math.min(objectif.progression, 100)}%`, backgroundColor: couleur },
                        ]}
                      />
                    </View>
                    <Text style={[styles.texteProgression, { color: couleur }]}>
                      {objectif.progression.toFixed(0)}%
                    </Text>
                  </View>

                  <View style={styles.piedObjectif}>
                    <Text style={[styles.echeanceObjectif, estExpire && styles.objectifExpire]}>
                      {estComplet
                        ? '✅ Objectif atteint'
                        : estExpire
                        ? '⚠️ Expiré'
                        : `⏰ ${joursRestants} jours restants`}
                    </Text>
                    {!estComplet && (
                      <TouchableOpacity
                        style={[styles.boutonMajProgression, { backgroundColor: couleur }]}
                        onPress={() => gererMajProgressionObjectif(objectif.id, objectif.progression)}
                      >
                        <Text style={styles.texteBoutonMajProgression}>Mettre à jour</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              );
            })}

            {objectifs.length === 0 && (
              <View style={styles.etatVide}>
                <View style={styles.conteneurIconeVide}>
                  <Text style={styles.iconeVide}>🎯</Text>
                </View>
                <Text style={styles.texteVide}>Aucun objectif</Text>
                <Text style={styles.sousTexteVide}>Crée ton premier objectif et commence à progresser !</Text>
              </View>
            )}
          </View>
        )}
      </ScrollView>

      {/* Modale création objectif */}
      <Modal
        visible={modaleCreerObjectifVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModaleCreerObjectifVisible(false)}
      >
        <View style={styles.surCoucheModale}>
          <View style={styles.conteneurModale}>
            <View style={styles.enTeteModale}>
              <Text style={styles.titreModale}>Nouvel objectif</Text>
              <TouchableOpacity onPress={() => setModaleCreerObjectifVisible(false)}>
                <Text style={styles.boutonFermer}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.contenuModale}>
              <Text style={styles.labelSaisie}>Titre</Text>
              <TextInput
                style={styles.champSaisie}
                placeholder="Ex: Courir 50 km ce mois"
                placeholderTextColor="#8F92A1"
                value={nouvelObjectif.titre}
                onChangeText={(text) => setNouvelObjectif({ ...nouvelObjectif, titre: text })}
              />

              <Text style={styles.labelSaisie}>Cible</Text>
              <TextInput
                style={styles.champSaisie}
                placeholder="Ex: 50 km en 30 jours"
                placeholderTextColor="#8F92A1"
                value={nouvelObjectif.cible}
                onChangeText={(text) => setNouvelObjectif({ ...nouvelObjectif, cible: text })}
              />

              <Text style={styles.labelSaisie}>Date limite (optionnel)</Text>
              <TextInput
                style={styles.champSaisie}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#8F92A1"
                value={nouvelObjectif.date_limite}
                onChangeText={(text) => setNouvelObjectif({ ...nouvelObjectif, date_limite: text })}
              />
            </ScrollView>

            <View style={styles.actionsModale}>
              <TouchableOpacity
                style={styles.boutonAnnuler}
                onPress={() => setModaleCreerObjectifVisible(false)}
              >
                <Text style={styles.texteBoutonAnnuler}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.boutonSoumettre} onPress={gererCreerObjectif}>
                <Text style={styles.texteBoutonSoumettre}>Créer</Text>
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
    paddingHorizontal: 20,
    paddingVertical: 16,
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
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 12,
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
    width: 30,
    height: 3,
    backgroundColor: '#5B67CA',
    borderRadius: 2,
  },
  contenu: {
    flex: 1,
    padding: 20,
  },
  grilleResume: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 20,
  },
  carteResume: {
    width: (width - 52) / 2,
    borderRadius: 20,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 6,
  },
  iconeResume: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  texteIconeResume: {
    fontSize: 24,
  },
  valeurResume: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  labelResume: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.9)',
    fontWeight: '600',
  },
  conteneurGraphique: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  enTeteGraphique: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  titreGraphique: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1E1E2D',
  },
  badgePeriode: {
    backgroundColor: '#F0F2FF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  texteBadgePeriode: {
    fontSize: 12,
    fontWeight: '600',
    color: '#5B67CA',
  },
  graphique: {
    height: 160,
  },
  conteneurBarres: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    height: 120,
  },
  conteneurBarre: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    flex: 1,
  },
  barre: {
    borderRadius: 8,
    justifyContent: 'flex-start',
    alignItems: 'center',
    paddingTop: 8,
    minHeight: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  valeurBarre: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  labelBarre: {
    color: '#8F92A1',
    fontSize: 10,
    marginTop: 8,
    fontWeight: '600',
  },
  carteHistorique: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  puceDate: {
    width: 60,
    height: 60,
    borderRadius: 16,
    backgroundColor: '#F0F2FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  jourDate: {
    fontSize: 24,
    fontWeight: '800',
    color: '#5B67CA',
  },
  moisDate: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8F92A1',
    textTransform: 'uppercase',
  },
  conteneurStatsHistorique: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  statHistorique: {
    flex: 1,
    minWidth: '45%',
  },
  labelStatHistorique: {
    fontSize: 12,
    color: '#8F92A1',
    marginBottom: 4,
    fontWeight: '600',
  },
  valeurStatHistorique: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1E1E2D',
  },
  boutonCreerObjectif: {
    backgroundColor: '#5B67CA',
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: 'center',
    marginBottom: 20,
    shadowColor: '#5B67CA',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  texteBoutonCreerObjectif: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  carteObjectif: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  carteObjectifComplete: {
    borderWidth: 2,
    borderColor: '#34C759',
  },
  enTeteObjectif: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  titreObjectif: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1E1E2D',
    flex: 1,
  },
  boutonSupprimer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFE8F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  texteSupprimer: {
    color: '#FF6B9D',
    fontSize: 18,
    fontWeight: '600',
  },
  cibleObjectif: {
    fontSize: 14,
    color: '#8F92A1',
    marginBottom: 16,
    fontWeight: '500',
  },
  conteneurProgression: {
    marginBottom: 16,
  },
  fondBarreProgression: {
    height: 10,
    backgroundColor: '#F0F2FF',
    borderRadius: 5,
    overflow: 'hidden',
    marginBottom: 8,
  },
  remplissageBarreProgression: {
    height: '100%',
    borderRadius: 5,
  },
  texteProgression: {
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'right',
  },
  piedObjectif: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  echeanceObjectif: {
    fontSize: 14,
    color: '#5B67CA',
    fontWeight: '600',
  },
  objectifExpire: {
    color: '#FF6B9D',
  },
  boutonMajProgression: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  texteBoutonMajProgression: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  etatVide: {
    alignItems: 'center',
    paddingTop: 80,
  },
  conteneurIconeVide: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#F0F2FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  iconeVide: {
    fontSize: 48,
  },
  texteVide: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1E1E2D',
    marginBottom: 8,
  },
  sousTexteVide: {
    fontSize: 14,
    color: '#8F92A1',
    textAlign: 'center',
    paddingHorizontal: 40,
    fontWeight: '500',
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
    maxHeight: '75%',
  },
  enTeteModale: {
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
  },
  champSaisie: {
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
    backgroundColor: '#5B67CA',
    alignItems: 'center',
    shadowColor: '#5B67CA',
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