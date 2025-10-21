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
  Switch,
  SafeAreaView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { AuthContext } from '../../contexts/AuthContext';
import db from '../../../db/db';

interface DonneesProfil {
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
}

interface Publication {
  id: number;
  texte: string;
  date: string;
  nombre_likes: number;
  nombre_commentaires: number;
}

interface Badge {
  id: number;
  nom: string;
  description: string;
  date_attribue: string;
}

const OPTIONS_SPORTS = ['Course', 'Musculation', 'Cyclisme', 'Natation', 'Yoga', 'Boxe', 'CrossFit', 'Escalade'];
const OPTIONS_NIVEAU = ['Débutant', 'Intermédiaire', 'Avancé', 'Expert'];

export default function EcranProfil() {
  const { user, logout } = useContext(AuthContext);
  const router = useRouter();
  const [profil, setProfil] = useState<DonneesProfil | null>(null);
  const [publications, setPublications] = useState<Publication[]>([]);
  const [badges, setBadges] = useState<Badge[]>([]);
  const [ongletActif, setOngletActif] = useState<'publications' | 'badges' | 'parametres'>('publications');
  const [modaleEditionVisible, setModaleEditionVisible] = useState(false);
  const [modeSombre, setModeSombre] = useState(false);
  const [formulaireEdition, setFormulaireEdition] = useState({
    pseudo: '',
    bio: '',
    sports: '',
    niveau: '',
    objectifs: '',
  });
  const [formulaireParametres, setFormulaireParametres] = useState({
    email: '',
    motDePasse: '',
    confirmationMotDePasse: '',
  });

  useEffect(() => {
    if (user) {
      chargerProfil();
      chargerPublications();
      chargerBadges();
    }
  }, [user]);

  const chargerProfil = () => {
    if (!user?.id) return;

    try {
      const resultat = db.getAllSync<DonneesProfil>(`
        SELECT 
          u.*,
          (SELECT COUNT(*) FROM abonnements WHERE abonne_id = u.id) as nombre_abonnes,
          (SELECT COUNT(*) FROM abonnements WHERE utilisateur_id = u.id) as nombre_abonnements,
          (SELECT COUNT(*) FROM publications WHERE utilisateur_id = u.id) as nombre_publications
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
        setFormulaireParametres({
          email: resultat[0].email,
          motDePasse: '',
          confirmationMotDePasse: '',
        });
      }
    } catch (erreur) {
      console.error('Erreur chargement profil:', erreur);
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

  const chargerBadges = () => {
    if (!user?.id) return;

    try {
      const resultat = db.getAllSync<Badge>(`
        SELECT b.*, ub.date_attribue
        FROM utilisateur_badges ub
        JOIN badges b ON ub.badge_id = b.id
        WHERE ub.utilisateur_id = ?
        ORDER BY ub.date_attribue DESC
      `, [user.id]);
      setBadges(resultat);
    } catch (erreur) {
      console.error('Erreur chargement badges:', erreur);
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

      Alert.alert('Succès', 'Profil mis à jour');
      setModaleEditionVisible(false);
      chargerProfil();
    } catch (erreur) {
      console.error('Erreur sauvegarde profil:', erreur);
      Alert.alert('Erreur', 'Impossible de sauvegarder le profil');
    }
  };

  const gererSauvegardeParametres = () => {
    if (!user?.id) return;

    // Validation email
    if (!formulaireParametres.email.includes('@')) {
      Alert.alert('Erreur', 'Email invalide');
      return;
    }

    // Validation mot de passe si changement
    if (formulaireParametres.motDePasse && formulaireParametres.motDePasse !== formulaireParametres.confirmationMotDePasse) {
      Alert.alert('Erreur', 'Les mots de passe ne correspondent pas');
      return;
    }

    try {
      if (formulaireParametres.motDePasse) {
        db.runSync(
          `UPDATE utilisateurs SET email = ?, mot_de_passe = ? WHERE id = ?`,
          [formulaireParametres.email, formulaireParametres.motDePasse, user.id]
        );
      } else {
        db.runSync(
          `UPDATE utilisateurs SET email = ? WHERE id = ?`,
          [formulaireParametres.email, user.id]
        );
      }

      Alert.alert('Succès', 'Paramètres mis à jour');
      setFormulaireParametres({ ...formulaireParametres, motDePasse: '', confirmationMotDePasse: '' });
      chargerProfil();
    } catch (erreur) {
      console.error('Erreur sauvegarde paramètres:', erreur);
      Alert.alert('Erreur', 'Impossible de sauvegarder les paramètres');
    }
  };

  const gererChangementPhotoProfil = () => {
    Alert.alert(
      'Photo de profil',
      'Fonctionnalité à venir',
      [{ text: 'OK' }]
    );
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
        {new Date(item.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}
      </Text>
      <View style={styles.statsPublication}>
        <View style={styles.statItem}>
          <Text style={styles.statIcone}>❤️</Text>
          <Text style={styles.statTexte}>{item.nombre_likes}</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={styles.statIcone}>💬</Text>
          <Text style={styles.statTexte}>{item.nombre_commentaires}</Text>
        </View>
      </View>
    </View>
  );

  const renduBadge = ({ item }: { item: Badge }) => (
    <View style={styles.carteBadge}>
      <View style={styles.iconeBadge}>
        <Text style={styles.texteIconeBadge}>🏆</Text>
      </View>
      <View style={styles.infoBadge}>
        <Text style={styles.nomBadge}>{item.nom}</Text>
        <Text style={styles.descriptionBadge}>{item.description}</Text>
        <Text style={styles.dateBadge}>
          {new Date(item.date_attribue).toLocaleDateString('fr-FR')}
        </Text>
      </View>
    </View>
  );

  if (!profil) {
    return (
      <SafeAreaView style={styles.conteneur}>
        <Text style={styles.texteErreur}>Chargement...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.conteneur}>
      <View style={styles.enTete}>
        <Text style={styles.titre}>Profil</Text>

<TouchableOpacity style={styles.boutonDeconnexion} onPress={gererDeconnexion}>
          <Text style={styles.texteBoutonDeconnexion}>⏻</Text>
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* En-tête du profil */}
        <View style={styles.enTeteProfil}>
          <TouchableOpacity style={styles.conteneurAvatar} onPress={gererChangementPhotoProfil}>
            <View style={[styles.avatarGrand, { backgroundColor: obtenirCouleurAvatar(profil.pseudo) }]}>
              <Text style={styles.texteAvatarGrand}>{profil.pseudo[0].toUpperCase()}</Text>
            </View>
            <View style={styles.iconeCamera}>
              <Text style={styles.texteIconeCamera}>📷</Text>
            </View>
          </TouchableOpacity>

          <View style={styles.conteneurNom}>
            <Text style={styles.nomProfil}>{profil.pseudo}</Text>
            {profil.verifie === 1 && <Text style={styles.badgeVerifie}>✓</Text>}
            {profil.role === 'coach' && (
              <View style={styles.badgeCoach}>
                <Text style={styles.texteBadgeCoach}>Coach</Text>
              </View>
            )}
          </View>

          {profil.bio && <Text style={styles.bio}>{profil.bio}</Text>}

          {/* Statistiques */}
          <View style={styles.stats}>
            <View style={styles.statElement}>
              <Text style={styles.nombreStat}>{profil.nombre_publications || 0}</Text>
              <Text style={styles.labelStat}>Publications</Text>
            </View>
            <View style={styles.separateurStat} />
            <View style={styles.statElement}>
              <Text style={styles.nombreStat}>{profil.nombre_abonnes || 0}</Text>
              <Text style={styles.labelStat}>Abonnés</Text>
            </View>
            <View style={styles.separateurStat} />
            <View style={styles.statElement}>
              <Text style={styles.nombreStat}>{profil.nombre_abonnements || 0}</Text>
              <Text style={styles.labelStat}>Abonnements</Text>
            </View>
          </View>

          {/* Cartes d'infos */}
          <View style={styles.cartesInfo}>
            <View style={styles.carteInfo}>
              <Text style={styles.labelInfo}>⚡ Sport</Text>
              <Text style={styles.valeurInfo}>{profil.sports || 'Non renseigné'}</Text>
            </View>
            <View style={styles.carteInfo}>
              <Text style={styles.labelInfo}>📊 Niveau</Text>
              <Text style={styles.valeurInfo}>{profil.niveau || 'Non renseigné'}</Text>
            </View>
          </View>

          {profil.objectifs && (
            <View style={styles.carteObjectifs}>
              <Text style={styles.labelObjectifs}>🎯 Mes objectifs</Text>
              <Text style={styles.texteObjectifs}>{profil.objectifs}</Text>
            </View>
          )}

          <TouchableOpacity style={styles.boutonEditerProfil} onPress={() => setModaleEditionVisible(true)}>
            <Text style={styles.texteBoutonEditerProfil}>✏️ Éditer le profil</Text>
          </TouchableOpacity>
        </View>

        {/* Onglets */}
        <View style={styles.onglets}>
          <TouchableOpacity
            style={[styles.onglet, ongletActif === 'publications' && styles.ongletActif]}
            onPress={() => setOngletActif('publications')}
          >
            <Text style={[styles.texteOnglet, ongletActif === 'publications' && styles.texteOngletActif]}>
              📝 Posts
            </Text>
            {ongletActif === 'publications' && <View style={styles.indicateurOnglet} />}
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.onglet, ongletActif === 'badges' && styles.ongletActif]}
            onPress={() => setOngletActif('badges')}
          >
            <Text style={[styles.texteOnglet, ongletActif === 'badges' && styles.texteOngletActif]}>
              🏆 Badges
            </Text>
            {ongletActif === 'badges' && <View style={styles.indicateurOnglet} />}
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.onglet, ongletActif === 'parametres' && styles.ongletActif]}
            onPress={() => setOngletActif('parametres')}
          >
            <Text style={[styles.texteOnglet, ongletActif === 'parametres' && styles.texteOngletActif]}>
              ⚙️ Paramètres
            </Text>
            {ongletActif === 'parametres' && <View style={styles.indicateurOnglet} />}
          </TouchableOpacity>
        </View>

        {/* Contenu des onglets */}
        <View style={styles.contenu}>
          {ongletActif === 'publications' ? (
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
                  <Text style={styles.iconeVide}>📝</Text>
                </View>
                <Text style={styles.texteVide}>Aucune publication</Text>
                <Text style={styles.sousTexteVide}>Commence à partager tes exploits sportifs !</Text>
              </View>
            )
          ) : ongletActif === 'badges' ? (
            badges.length > 0 ? (
              <FlatList
                data={badges}
                renderItem={renduBadge}
                keyExtractor={(item) => item.id.toString()}
                scrollEnabled={false}
              />
            ) : (
              <View style={styles.etatVide}>
                <View style={styles.conteneurIconeVide}>
                  <Text style={styles.iconeVide}>🏆</Text>
                </View>
                <Text style={styles.texteVide}>Aucun badge</Text>
                <Text style={styles.sousTexteVide}>Relève des défis pour gagner des badges !</Text>
              </View>
            )
          ) : (
            <View style={styles.contenuParametres}>
              {/* Section Apparence */}
              <View style={styles.sectionParametres}>
                <Text style={styles.titreSectionParametres}>🎨 Apparence</Text>
                <View style={styles.optionParametre}>
                  <View>
                    <Text style={styles.labelParametre}>Mode sombre</Text>
                    <Text style={styles.descriptionParametre}>Activer le thème sombre</Text>
                  </View>
                  <Switch
                    value={modeSombre}
                    onValueChange={setModeSombre}
                    trackColor={{ false: '#E8EAED', true: '#C471ED' }}
                    thumbColor={modeSombre ? '#FFFFFF' : '#FFFFFF'}
                  />
                </View>
              </View>

              {/* Section Compte */}
              <View style={styles.sectionParametres}>
                <Text style={styles.titreSectionParametres}>👤 Informations du compte</Text>
                
                <Text style={styles.labelChamp}>Email</Text>
                <TextInput
                  style={styles.champSaisie}
                  placeholder="Email"
                  placeholderTextColor="#8F92A1"
                  value={formulaireParametres.email}
                  onChangeText={(text) => setFormulaireParametres({ ...formulaireParametres, email: text })}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />

                <Text style={styles.labelChamp}>Nouveau mot de passe</Text>
                <TextInput
                  style={styles.champSaisie}
                  placeholder="Laisser vide pour ne pas changer"
                  placeholderTextColor="#8F92A1"
                  value={formulaireParametres.motDePasse}
                  onChangeText={(text) => setFormulaireParametres({ ...formulaireParametres, motDePasse: text })}
                  secureTextEntry
                />

                <Text style={styles.labelChamp}>Confirmer le mot de passe</Text>
                <TextInput
                  style={styles.champSaisie}
                  placeholder="Confirmer le mot de passe"
                  placeholderTextColor="#8F92A1"
                  value={formulaireParametres.confirmationMotDePasse}
                  onChangeText={(text) => setFormulaireParametres({ ...formulaireParametres, confirmationMotDePasse: text })}
                  secureTextEntry
                />

                <TouchableOpacity style={styles.boutonSauvegarderParametres} onPress={gererSauvegardeParametres}>
                  <Text style={styles.texteBoutonSauvegarderParametres}>💾 Sauvegarder</Text>
                </TouchableOpacity>
              </View>

              {/* Section Confidentialité */}
              <View style={styles.sectionParametres}>
                <Text style={styles.titreSectionParametres}>🔒 Confidentialité</Text>
                <TouchableOpacity style={styles.optionParametreBouton}>
                  <Text style={styles.labelParametreBouton}>Compte privé</Text>
                  <Text style={styles.flecheParametre}>→</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.optionParametreBouton}>
                  <Text style={styles.labelParametreBouton}>Données et confidentialité</Text>
                  <Text style={styles.flecheParametre}>→</Text>
                </TouchableOpacity>
              </View>

              {/* Section Notifications */}
              <View style={styles.sectionParametres}>
                <Text style={styles.titreSectionParametres}>🔔 Notifications</Text>
                <TouchableOpacity style={styles.optionParametreBouton}>
                  <Text style={styles.labelParametreBouton}>Push notifications</Text>
                  <Text style={styles.flecheParametre}>→</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.optionParametreBouton}>
                  <Text style={styles.labelParametreBouton}>Notifications par email</Text>
                  <Text style={styles.flecheParametre}>→</Text>
                </TouchableOpacity>
              </View>

              {/* Section Aide */}
              <View style={styles.sectionParametres}>
                <Text style={styles.titreSectionParametres}>❓ Aide & Support</Text>
                <TouchableOpacity style={styles.optionParametreBouton}>
                  <Text style={styles.labelParametreBouton}>Centre d'aide</Text>
                  <Text style={styles.flecheParametre}>→</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.optionParametreBouton}>
                  <Text style={styles.labelParametreBouton}>Conditions d'utilisation</Text>
                  <Text style={styles.flecheParametre}>→</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.optionParametreBouton}>
                  <Text style={styles.labelParametreBouton}>À propos</Text>
                  <Text style={styles.flecheParametre}>→</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Modale d'édition du profil */}
      <Modal
        visible={modaleEditionVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModaleEditionVisible(false)}
      >
        <View style={styles.surCoucheModale}>
          <View style={styles.conteneurModale}>
            <View style={styles.enTeteModale}>
              <Text style={styles.titreModale}>Éditer le profil</Text>
              <TouchableOpacity onPress={() => setModaleEditionVisible(false)}>
                <Text style={styles.boutonFermer}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.contenuModale}>
              <Text style={styles.labelSaisie}>Pseudo</Text>
              <TextInput
                style={styles.champSaisieModale}
                placeholder="Ton pseudo"
                placeholderTextColor="#8F92A1"
                value={formulaireEdition.pseudo}
                onChangeText={(text) => setFormulaireEdition({ ...formulaireEdition, pseudo: text })}
              />

              <Text style={styles.labelSaisie}>Bio</Text>
              <TextInput
                style={[styles.champSaisieModale, styles.zoneTexte]}
                placeholder="Parle-nous de toi..."
                placeholderTextColor="#8F92A1"
                value={formulaireEdition.bio}
                onChangeText={(text) => setFormulaireEdition({ ...formulaireEdition, bio: text })}
                multiline
              />

              <Text style={styles.labelSaisie}>Sport pratiqué</Text>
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

              <Text style={styles.labelSaisie}>Niveau</Text>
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

              <Text style={styles.labelSaisie}>Objectifs</Text>
              <TextInput
                style={[styles.champSaisieModale, styles.zoneTexte]}
                placeholder="Tes objectifs sportifs..."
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
              <TouchableOpacity style={styles.boutonSauvegarder} onPress={gererSauvegardeProfil}>
                <Text style={styles.texteBoutonSauvegarder}>Sauvegarder</Text>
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
    alignItems: 'center',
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
  boutonDeconnexion: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFE8F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  texteBoutonDeconnexion: {
    fontSize: 22,
    color: '#FF6B9D',
  },
  texteErreur: {
    color: '#1E1E2D',
    fontSize: 16,
    textAlign: 'center',
    marginTop: 50,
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
  conteneurAvatar: {
    position: 'relative',
    marginBottom: 16,
  },
  avatarGrand: {
    width: 110,
    height: 110,
    borderRadius: 55,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
  },
  texteAvatarGrand: {
    color: '#FFFFFF',
    fontSize: 48,
    fontWeight: '700',
  },
  iconeCamera: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#5B67CA',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    shadowColor: '#5B67CA',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  texteIconeCamera: {
    fontSize: 16,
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
    marginRight: 8,
  },
  badgeVerifie: {
    color: '#12D8FA',
    fontSize: 22,
    marginRight: 8,
  },
  badgeCoach: {
    backgroundColor: '#FFC371',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  texteBadgeCoach: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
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
  stats: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FE',
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
    width: '100%',
  },
  statElement: {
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
    marginBottom: 20,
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
  boutonEditerProfil: {
    backgroundColor: '#5B67CA',
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 20,
    width: '100%',
    alignItems: 'center',
    shadowColor: '#5B67CA',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  texteBoutonEditerProfil: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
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
    padding: 20,
  },
  cartePublication: {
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
    marginBottom: 12,
    fontWeight: '500',
  },
  statsPublication: {
    flexDirection: 'row',
    gap: 16,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statIcone: {
    fontSize: 16,
  },
  statTexte: {
    fontSize: 14,
    color: '#8F92A1',
    fontWeight: '600',
  },
  carteBadge: {
    flexDirection: 'row',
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
  iconeBadge: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#FFC371',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  texteIconeBadge: {
    fontSize: 28,
  },
  infoBadge: {
    flex: 1,
    justifyContent: 'center',
  },
  nomBadge: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1E1E2D',
    marginBottom: 4,
  },
  descriptionBadge: {
    fontSize: 14,
    color: '#8F92A1',
    marginBottom: 6,
    fontWeight: '500',
  },
  dateBadge: {
    fontSize: 12,
    color: '#5B67CA',
    fontWeight: '600',
  },
  etatVide: {
    alignItems: 'center',
    paddingVertical: 60,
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
    fontWeight: '500',
    textAlign: 'center',
  },
  contenuParametres: {
    gap: 16,
  },
  sectionParametres: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  titreSectionParametres: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1E1E2D',
    marginBottom: 16,
  },
  optionParametre: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  labelParametre: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1E1E2D',
    marginBottom: 4,
  },
  descriptionParametre: {
    fontSize: 13,
    color: '#8F92A1',
    fontWeight: '500',
  },
  labelChamp: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1E1E2D',
    marginBottom: 8,
    marginTop: 12,
  },
  champSaisie: {
    backgroundColor: '#F8F9FE',
    borderRadius: 16,
    padding: 16,
    color: '#1E1E2D',
    fontSize: 15,
    fontWeight: '500',
    borderWidth: 1,
    borderColor: '#E8EAED',
  },
  boutonSauvegarderParametres: {
    backgroundColor: '#34C759',
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: 'center',
    marginTop: 20,
    shadowColor: '#34C759',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  texteBoutonSauvegarderParametres: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  optionParametreBouton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F2F5',
  },
  labelParametreBouton: {
    fontSize: 15,
    fontWeight: '500',
    color: '#1E1E2D',
  },
  flecheParametre: {
    fontSize: 18,
    color: '#8F92A1',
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
    backgroundColor: '#5B67CA',
    alignItems: 'center',
    shadowColor: '#5B67CA',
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