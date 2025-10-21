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
  SafeAreaView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { AuthContext } from '../../contexts/AuthContext';
import db from '../../../db/db';

interface Utilisateur {
  id: number;
  pseudo: string;
  bio: string;
  sports: string;
  niveau: string;
  role: string;
  verifie: number;
  suit_deja?: boolean;
  nombre_abonnes?: number;
  nombre_publications?: number;
}

interface ResultatTag {
  tag: string;
  count: number;
}

const LISTE_SPORTS = [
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

const LISTE_NIVEAUX = ['Tous', 'Débutant', 'Intermédiaire', 'Avancé', 'Expert'];

export default function EcranRecherche() {
  const { user } = useContext(AuthContext);
  const router = useRouter();
  const [requeteRecherche, setRequeteRecherche] = useState('');
  const [ongletActif, setOngletActif] = useState<'utilisateurs' | 'tags'>('utilisateurs');
  const [utilisateurs, setUtilisateurs] = useState<Utilisateur[]>([]);
  const [tags, setTags] = useState<ResultatTag[]>([]);
  const [suggestions, setSuggestions] = useState<Utilisateur[]>([]);
  const [modaleFiltresVisible, setModaleFiltresVisible] = useState(false);
  const [sportSelectionne, setSportSelectionne] = useState('Tous');
  const [niveauSelectionne, setNiveauSelectionne] = useState('Tous');

  useEffect(() => {
    chargerSuggestions();
  }, []);

  useEffect(() => {
    const aDesFiltres = sportSelectionne !== 'Tous' || niveauSelectionne !== 'Tous';
    if (requeteRecherche.trim() || aDesFiltres) {
      gererRecherche();
    } else {
      setUtilisateurs([]);
      setTags([]);
    }
  }, [requeteRecherche, ongletActif, sportSelectionne, niveauSelectionne]);

  const chargerSuggestions = () => {
    try {
      const resultat = db.getAllSync<Utilisateur>(`
        SELECT 
          u.*,
          (SELECT COUNT(*) FROM abonnements WHERE abonne_id = u.id) as nombre_abonnes,
          (SELECT COUNT(*) FROM publications WHERE utilisateur_id = u.id) as nombre_publications,
          (SELECT COUNT(*) FROM abonnements WHERE utilisateur_id = ${user?.id || 1} AND abonne_id = u.id) as suit_deja
        FROM utilisateurs u
        WHERE u.id != ${user?.id || 1}
        AND NOT EXISTS (
          SELECT 1 FROM abonnements 
          WHERE utilisateur_id = ${user?.id || 1} AND abonne_id = u.id
        )
        ORDER BY nombre_abonnes DESC
        LIMIT 10
      `);
      setSuggestions(resultat);
    } catch (erreur) {
      console.error('Erreur chargement suggestions:', erreur);
    }
  };

  const gererRecherche = () => {
    if (ongletActif === 'utilisateurs') {
      rechercherUtilisateurs();
    } else {
      rechercherTags();
    }
  };

  const rechercherUtilisateurs = () => {
    try {
      let requete = `
        SELECT 
          u.*,
          (SELECT COUNT(*) FROM abonnements WHERE abonne_id = u.id) as nombre_abonnes,
          (SELECT COUNT(*) FROM publications WHERE utilisateur_id = u.id) as nombre_publications,
          (SELECT COUNT(*) FROM abonnements WHERE utilisateur_id = ${user?.id || 1} AND abonne_id = u.id) as suit_deja
        FROM utilisateurs u
        WHERE u.id != ${user?.id || 1}
      `;

      const params: any[] = [];
      const conditions: string[] = [];

      if (requeteRecherche.trim()) {
        conditions.push('(u.pseudo LIKE ? OR u.bio LIKE ?)');
        params.push(`%${requeteRecherche}%`, `%${requeteRecherche}%`);
      }

      if (sportSelectionne !== 'Tous') {
        conditions.push('u.sports LIKE ?');
        params.push(`%${sportSelectionne}%`);
      }

      if (niveauSelectionne !== 'Tous') {
        conditions.push('u.niveau = ?');
        params.push(niveauSelectionne);
      }

      if (conditions.length > 0) {
        requete += ' AND ' + conditions.join(' AND ');
      }

      requete += ` ORDER BY nombre_abonnes DESC LIMIT 50`;

      const resultat = db.getAllSync<Utilisateur>(requete, params);
      setUtilisateurs(resultat);
    } catch (erreur) {
      console.error('Erreur recherche utilisateurs:', erreur);
    }
  };

  const rechercherTags = () => {
    try {
      const resultat = db.getAllSync<ResultatTag>(`
        SELECT 
          tag,
          COUNT(*) as count
        FROM tags_publication
        WHERE tag LIKE ?
        GROUP BY tag
        ORDER BY count DESC
        LIMIT 50
      `, [`%${requeteRecherche}%`]);
      setTags(resultat);
    } catch (erreur) {
      console.error('Erreur recherche tags:', erreur);
    }
  };

  const gererSuivre = (idUtilisateur: number, suitDeja: boolean) => {
    try {
      if (suitDeja) {
        db.runSync(
          `DELETE FROM abonnements WHERE utilisateur_id = ? AND abonne_id = ?`,
          [user?.id || 1, idUtilisateur]
        );
      } else {
        db.runSync(
          `INSERT INTO abonnements (utilisateur_id, abonne_id) VALUES (?, ?)`,
          [user?.id || 1, idUtilisateur]
        );
      }
      
      if (requeteRecherche.trim() || sportSelectionne !== 'Tous' || niveauSelectionne !== 'Tous') {
        gererRecherche();
      } else {
        chargerSuggestions();
      }
    } catch (erreur) {
      console.error('Erreur follow:', erreur);
    }
  };

  const reinitialiserFiltres = () => {
    setSportSelectionne('Tous');
    setNiveauSelectionne('Tous');
    setModaleFiltresVisible(false);
  };

  const appliquerFiltres = () => {
    setModaleFiltresVisible(false);
    gererRecherche();
  };

  const obtenirCouleurAvatar = (nom: string) => {
    const couleurs = ['#FF6B9D', '#C471ED', '#12D8FA', '#FFC371', '#FA709A', '#4FACFE'];
    const index = nom.charCodeAt(0) % couleurs.length;
    return couleurs[index];
  };

  const renduUtilisateur = ({ item }: { item: Utilisateur }) => (
    <TouchableOpacity 
      style={styles.carteUtilisateur}
      onPress={() => router.push({
        pathname: '/screens/UserProfileScreen',
        params: { userId: item.id }
      })}
      activeOpacity={0.7}
    >
      <View style={styles.infoUtilisateur}>
        <View style={[styles.avatar, { backgroundColor: obtenirCouleurAvatar(item.pseudo) }]}>
          <Text style={styles.texteAvatar}>{item.pseudo[0].toUpperCase()}</Text>
        </View>
        <View style={styles.detailsUtilisateur}>
          <View style={styles.enTeteUtilisateur}>
            <Text style={styles.nomUtilisateur}>{item.pseudo}</Text>
            {item.verifie === 1 && <Text style={styles.badgeVerifie}>✓</Text>}
            {item.role === 'coach' && (
              <View style={styles.badgeCoach}>
                <Text style={styles.texteBadgeCoach}>Coach</Text>
              </View>
            )}
          </View>
          {item.bio && <Text style={styles.bioUtilisateur} numberOfLines={2}>{item.bio}</Text>}
          <View style={styles.metaUtilisateur}>
            <View style={styles.puceInfo}>
              <Text style={styles.iconeInfo}>⚡</Text>
              <Text style={styles.texteInfo}>{item.sports}</Text>
            </View>
            <View style={styles.puceInfo}>
              <Text style={styles.iconeInfo}>📊</Text>
              <Text style={styles.texteInfo}>{item.niveau}</Text>
            </View>
            <View style={styles.puceInfo}>
              <Text style={styles.iconeInfo}>👥</Text>
              <Text style={styles.texteInfo}>{item.nombre_abonnes || 0}</Text>
            </View>
          </View>
        </View>
      </View>
      <TouchableOpacity
        style={[styles.boutonSuivre, item.suit_deja ? styles.boutonSuivi : null]}
        onPress={(e) => {
          e.stopPropagation();
          gererSuivre(item.id, !!item.suit_deja);
        }}
      >
        <Text style={[styles.texteBoutonSuivre, item.suit_deja ? styles.texteBoutonSuivi : null]}>
          {item.suit_deja ? 'Abonné' : 'Suivre'}
        </Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );

  const renduTag = ({ item }: { item: ResultatTag }) => (
    <TouchableOpacity style={styles.carteTag} activeOpacity={0.7}>
      <View style={styles.iconeTag}>
        <Text style={styles.texteIconeTag}>#</Text>
      </View>
      <View style={styles.infoTag}>
        <Text style={styles.nomTag}>#{item.tag}</Text>
        <Text style={styles.compteTag}>{item.count} publication{item.count > 1 ? 's' : ''}</Text>
      </View>
      <View style={styles.flecheTag}>
        <Text style={styles.texteFlecheTag}>→</Text>
      </View>
    </TouchableOpacity>
  );

  const aFiltresActifs = sportSelectionne !== 'Tous' || niveauSelectionne !== 'Tous';

  return (
    <SafeAreaView style={styles.conteneur}>
      <View style={styles.enTete}>
        <Text style={styles.titre}>Recherche</Text>
        
        <View style={styles.conteneurRecherche}>
          <Text style={styles.iconeRecherche}>🔍</Text>
          <TextInput
            style={styles.champRecherche}
            placeholder={ongletActif === 'utilisateurs' ? 'Chercher des sportifs...' : 'Chercher des tags...'}
            placeholderTextColor="#8F92A1"
            value={requeteRecherche}
            onChangeText={setRequeteRecherche}
            autoCorrect={false}
            autoCapitalize="none"
          />
          {requeteRecherche.length > 0 && (
            <TouchableOpacity onPress={() => setRequeteRecherche('')} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Text style={styles.boutonEffacer}>✕</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.onglets}>
          <TouchableOpacity
            style={[styles.onglet, ongletActif === 'utilisateurs' && styles.ongletActif]}
            onPress={() => setOngletActif('utilisateurs')}
          >
            <Text style={[styles.texteOnglet, ongletActif === 'utilisateurs' && styles.texteOngletActif]}>
              👥 Utilisateurs
            </Text>
            {ongletActif === 'utilisateurs' && <View style={styles.indicateurOnglet} />}
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.onglet, ongletActif === 'tags' && styles.ongletActif]}
            onPress={() => setOngletActif('tags')}
          >
            <Text style={[styles.texteOnglet, ongletActif === 'tags' && styles.texteOngletActif]}>
              # Tags
            </Text>
            {ongletActif === 'tags' && <View style={styles.indicateurOnglet} />}
          </TouchableOpacity>
        </View>

        {ongletActif === 'utilisateurs' && (
          <TouchableOpacity
            style={styles.boutonFiltres}
            onPress={() => setModaleFiltresVisible(true)}
          >
            <Text style={styles.texteBoutonFiltres}>⚙️ Filtres</Text>
            {aFiltresActifs && <View style={styles.badgeFiltres} />}
          </TouchableOpacity>
        )}
      </View>

      {requeteRecherche.trim() || aFiltresActifs ? (
        <FlatList
          data={ongletActif === 'utilisateurs' ? utilisateurs : tags}
          keyExtractor={(item, index) =>
            ongletActif === 'utilisateurs' ? (item as Utilisateur).id.toString() : index.toString()
          }
          renderItem={ongletActif === 'utilisateurs' ? renduUtilisateur : renduTag}
          contentContainerStyle={styles.contenuListe}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.conteneurVide}>
              <View style={styles.conteneurIconeVide}>
                <Text style={styles.iconeVide}>🔍</Text>
              </View>
              <Text style={styles.texteVide}>Aucun résultat</Text>
              <Text style={styles.sousTexteVide}>Essaie une autre recherche ou modifie tes filtres</Text>
            </View>
          }
        />
      ) : (
        <ScrollView contentContainerStyle={styles.conteneurSuggestions} showsVerticalScrollIndicator={false}>
          <Text style={styles.titreSection}>Découvrir</Text>
          <Text style={styles.sousTitreSection}>Nouveaux sportifs à suivre</Text>
          {suggestions.map((item) => (
            <View key={item.id}>
              {renduUtilisateur({ item })}
            </View>
          ))}
          {suggestions.length === 0 && (
            <View style={styles.conteneurVide}>
              <View style={styles.conteneurIconeVide}>
                <Text style={styles.iconeVide}>👥</Text>
              </View>
              <Text style={styles.texteVide}>Aucune suggestion</Text>
              <Text style={styles.sousTexteVide}>Reviens plus tard pour découvrir de nouveaux sportifs !</Text>
            </View>
          )}
        </ScrollView>
      )}

      <Modal
        visible={modaleFiltresVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModaleFiltresVisible(false)}
      >
        <View style={styles.surCoucheModale}>
          <View style={styles.conteneurModale}>
            <View style={styles.enTeteModale}>
              <Text style={styles.titreModale}>Filtres</Text>
              <TouchableOpacity onPress={() => setModaleFiltresVisible(false)}>
                <Text style={styles.boutonFermer}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.contenuModale} showsVerticalScrollIndicator={false}>
              <Text style={styles.labelFiltre}>Sport</Text>
              <View style={styles.optionsFiltres}>
                {LISTE_SPORTS.map((sport) => (
                  <TouchableOpacity
                    key={sport}
                    style={[
                      styles.puceFiltre,
                      sportSelectionne === sport && styles.puceFiltreSelectionnee,
                    ]}
                    onPress={() => setSportSelectionne(sport)}
                  >
                    <Text
                      style={[
                        styles.textePuceFiltre,
                        sportSelectionne === sport && styles.textePuceFiltreSelectionnee,
                      ]}
                    >
                      {sport}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.labelFiltre}>Niveau</Text>
              <View style={styles.optionsFiltres}>
                {LISTE_NIVEAUX.map((niveau) => (
                  <TouchableOpacity
                    key={niveau}
                    style={[
                      styles.puceFiltre,
                      niveauSelectionne === niveau && styles.puceFiltreSelectionnee,
                    ]}
                    onPress={() => setNiveauSelectionne(niveau)}
                  >
                    <Text
                      style={[
                        styles.textePuceFiltre,
                        niveauSelectionne === niveau && styles.textePuceFiltreSelectionnee,
                      ]}
                    >
                      {niveau}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>

            <View style={styles.actionsModale}>
              <TouchableOpacity style={styles.boutonReinitialiser} onPress={reinitialiserFiltres}>
                <Text style={styles.texteBoutonReinitialiser}>Réinitialiser</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.boutonAppliquer} onPress={appliquerFiltres}>
                <Text style={styles.texteBoutonAppliquer}>Appliquer</Text>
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
    padding: 20,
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
    marginBottom: 16,
  },
  conteneurRecherche: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FE',
    borderRadius: 16,
    paddingHorizontal: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E8EAED',
  },
  iconeRecherche: {
    fontSize: 20,
    marginRight: 12,
  },
  champRecherche: {
    flex: 1,
    height: 50,
    color: '#1E1E2D',
    fontSize: 15,
    fontWeight: '500',
  },
  boutonEffacer: {
    color: '#8F92A1',
    fontSize: 22,
    padding: 5,
  },
  onglets: {
    flexDirection: 'row',
    marginBottom: 16,
    backgroundColor: '#F8F9FE',
    borderRadius: 12,
    padding: 4,
  },
  onglet: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 10,
    position: 'relative',
  },
  ongletActif: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  texteOnglet: {
    fontSize: 14,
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
  boutonFiltres: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F0F2FF',
    paddingVertical: 14,
    borderRadius: 12,
  },
  texteBoutonFiltres: {
    color: '#5B67CA',
    fontSize: 15,
    fontWeight: '700',
  },
  badgeFiltres: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#FF6B9D',
    marginLeft: 8,
  },
  contenuListe: {
    padding: 20,
  },
  carteUtilisateur: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 20,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  infoUtilisateur: {
    flexDirection: 'row',
    flex: 1,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  texteAvatar: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '700',
  },
  detailsUtilisateur: {
    flex: 1,
  },
  enTeteUtilisateur: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  nomUtilisateur: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1E1E2D',
    marginRight: 6,
  },
  badgeVerifie: {
    color: '#12D8FA',
    fontSize: 18,
    marginRight: 6,
  },
  badgeCoach: {
    backgroundColor: '#FFC371',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  texteBadgeCoach: {
    fontSize: 11,
    color: '#FFFFFF',
    fontWeight: '700',
  },
  bioUtilisateur: {
    fontSize: 14,
    color: '#8F92A1',
    marginBottom: 8,
    fontWeight: '500',
  },
  metaUtilisateur: {
    flexDirection: 'row',
    gap: 12,
  },
  puceInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FE',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  iconeInfo: {
    fontSize: 14,
    marginRight: 4,
  },
  texteInfo: {
    fontSize: 12,
    color: '#1E1E2D',
    fontWeight: '600',
  },
  boutonSuivre: {
    backgroundColor: '#5B67CA',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 14,
    shadowColor: '#5B67CA',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  boutonSuivi: {
    backgroundColor: '#F0F2FF',
    shadowOpacity: 0,
  },
  texteBoutonSuivre: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  texteBoutonSuivi: {
    color: '#8F92A1',
  },
  carteTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 20,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  iconeTag: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FF6B9D',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  texteIconeTag: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '700',
  },
  infoTag: {
    flex: 1,
  },
  nomTag: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1E1E2D',
    marginBottom: 4,
  },
  compteTag: {
    fontSize: 14,
    color: '#8F92A1',
    fontWeight: '500',
  },
  flecheTag: {
    padding: 8,
  },
  texteFlecheTag: {
    color: '#5B67CA',
    fontSize: 24,
  },
  conteneurSuggestions: {
    padding: 20,
  },
  titreSection: {
    fontSize: 24,
    fontWeight: '800',
    color: '#1E1E2D',
    marginBottom: 6,
  },
  sousTitreSection: {
    fontSize: 15,
    color: '#8F92A1',
    marginBottom: 20,
    fontWeight: '500',
  },
  conteneurVide: {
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
    maxHeight: '80%',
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
  labelFiltre: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1E1E2D',
    marginBottom: 12,
    marginTop: 10,
  },
  optionsFiltres: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 16,
  },
  puceFiltre: {
    backgroundColor: '#F8F9FE',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E8EAED',
  },
  puceFiltreSelectionnee: {
    backgroundColor: '#5B67CA',
    borderColor: '#5B67CA',
  },
  textePuceFiltre: {
    color: '#8F92A1',
    fontSize: 14,
    fontWeight: '600',
  },
  textePuceFiltreSelectionnee: {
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
  boutonReinitialiser: {
    flex: 1,
    padding: 16,
    borderRadius: 16,
    backgroundColor: '#F8F9FE',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E8EAED',
  },
  texteBoutonReinitialiser: {
    color: '#8F92A1',
    fontSize: 16,
    fontWeight: '700',
  },
  boutonAppliquer: {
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
  texteBoutonAppliquer: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});