import React, { useEffect, useState, useContext } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  Image,
  RefreshControl,
  Modal,
  TextInput,
  Alert,
  ScrollView,
  SafeAreaView,
} from 'react-native';
import db from '../../../db/db';
import { useRouter } from 'expo-router';
import { AuthContext } from '../../contexts/AuthContext';

interface Publication {
  id: number;
  utilisateur_id: number;
  texte: string;
  media: string;
  date: string;
  pseudo?: string;
  email?: string;
  nombre_likes?: number;
  nombre_commentaires?: number;
  a_like?: boolean;
  suit_auteur?: boolean;
  tags?: string[];
}

interface Commentaire {
  id: number;
  publication_id: number;
  utilisateur_id: number;
  texte: string;
  date: string;
  pseudo?: string;
}

interface Programme {
  id: number;
  coach_id: number;
  titre: string;
  description: string;
  duree: string;
  niveau: string;
  objectifs: string;
  exercices: string;
  categorie: string;
  pseudo_coach: string;
  coach_verifie: number;
  nombre_participants: number;
  note_moyenne: number;
  est_inscrit: boolean;
}

export default function EcranFil() {
  const { user } = useContext(AuthContext);
  const router = useRouter();
  const [ongletActif, setOngletActif] = useState<'fil' | 'programmes'>('fil');
  const [publications, setPublications] = useState<Publication[]>([]);
  const [programmes, setProgrammes] = useState<Programme[]>([]);
  const [actualisation, setActualisation] = useState(false);
  const [modaleCommentairesVisible, setModaleCommentairesVisible] = useState(false);
  const [publicationSelectionnee, setPublicationSelectionnee] = useState<Publication | null>(null);
  const [commentaires, setCommentaires] = useState<Commentaire[]>([]);
  const [nouveauCommentaire, setNouveauCommentaire] = useState('');
  const [categorieSelectionnee, setCategorieSelectionnee] = useState<string>('Tous');

  const categories = ['Tous', 'Musculation', 'Cardio', 'Course', 'Yoga', 'CrossFit', 'Boxe', 'Natation', 'Cyclisme'];
  const ID_UTILISATEUR_ACTUEL = user?.id || 1;

  useEffect(() => {
    if (ongletActif === 'fil') {
      chargerPublications();
    } else {
      chargerProgrammes();
    }
  }, [ongletActif]);

  const chargerPublications = () => {
    try {
      const resultat = db.getAllSync<Publication>(`
        SELECT 
          p.*,
          u.pseudo,
          u.email,
          (SELECT COUNT(*) FROM likes WHERE publication_id = p.id) as nombre_likes,
          (SELECT COUNT(*) FROM commentaires WHERE publication_id = p.id) as nombre_commentaires,
          (SELECT COUNT(*) FROM likes WHERE publication_id = p.id AND utilisateur_id = ?) as a_like,
          (SELECT COUNT(*) FROM abonnements WHERE utilisateur_id = ? AND abonne_id = p.utilisateur_id) as suit_auteur
        FROM publications p
        LEFT JOIN utilisateurs u ON p.utilisateur_id = u.id
        ORDER BY p.date DESC
      `, [ID_UTILISATEUR_ACTUEL, ID_UTILISATEUR_ACTUEL]);

      const publicationsAvecTags = resultat.map(pub => {
        const tags = db.getAllSync<{ tag: string }>(`
          SELECT tag FROM tags_publication WHERE publication_id = ?
        `, [pub.id]);
        return { ...pub, tags: tags.map(t => t.tag) };
      });

      setPublications(publicationsAvecTags);
    } catch (erreur) {
      console.error('Erreur lors du chargement des publications:', erreur);
    }
  };

  const chargerProgrammes = () => {
    try {
      const resultat = db.getAllSync<any>(`
        SELECT 
          p.*,
          u.pseudo as pseudo_coach,
          u.verifie as coach_verifie,
          COUNT(DISTINCT pp.utilisateur_id) as nombre_participants,
          COALESCE(AVG(ap.note), 0) as note_moyenne,
          EXISTS(
            SELECT 1 FROM participants_programmes pp2 
            WHERE pp2.programme_id = p.id 
            AND pp2.utilisateur_id = ?
            AND pp2.statut = 'actif'
          ) as est_inscrit
        FROM programmes p
        JOIN utilisateurs u ON p.coach_id = u.id
        LEFT JOIN participants_programmes pp ON p.id = pp.programme_id
        LEFT JOIN avis_programmes ap ON p.id = ap.programme_id
        GROUP BY p.id
        ORDER BY nombre_participants DESC, p.date_creation DESC
      `, [ID_UTILISATEUR_ACTUEL]);

      setProgrammes(resultat.map(r => ({
        ...r,
        est_inscrit: Boolean(r.est_inscrit)
      })));
    } catch (erreur) {
      console.error('Erreur chargement programmes:', erreur);
    }
  };

  const actualiser = () => {
    setActualisation(true);
    if (ongletActif === 'fil') {
      chargerPublications();
    } else {
      chargerProgrammes();
    }
    setActualisation(false);
  };

  const gererLike = (idPublication: number, aLike: boolean) => {
    try {
      if (aLike) {
        db.runSync(`DELETE FROM likes WHERE publication_id = ? AND utilisateur_id = ?`, [idPublication, ID_UTILISATEUR_ACTUEL]);
      } else {
        db.runSync(`INSERT INTO likes (publication_id, utilisateur_id) VALUES (?, ?)`, [idPublication, ID_UTILISATEUR_ACTUEL]);
      }
      chargerPublications();
    } catch (erreur) {
      console.error('Erreur lors du like:', erreur);
    }
  };

  const gererAbonnement = (idUtilisateur: number, suitDeja: boolean) => {
    try {
      if (suitDeja) {
        db.runSync(`DELETE FROM abonnements WHERE utilisateur_id = ? AND abonne_id = ?`, [ID_UTILISATEUR_ACTUEL, idUtilisateur]);
      } else {
        db.runSync(`INSERT INTO abonnements (utilisateur_id, abonne_id) VALUES (?, ?)`, [ID_UTILISATEUR_ACTUEL, idUtilisateur]);
      }
      chargerPublications();
    } catch (erreur) {
      console.error('Erreur lors de l\'abonnement:', erreur);
    }
  };

  const gererInscriptionProgramme = (idProgramme: number, estInscrit: boolean) => {
    if (estInscrit) {
      Alert.alert(
        'Se désinscrire',
        'Veux-tu vraiment te désinscrire de ce programme ?',
        [
          { text: 'Annuler', style: 'cancel' },
          {
            text: 'Désinscrire',
            style: 'destructive',
            onPress: () => {
              try {
                db.runSync(
                  `UPDATE participants_programmes SET statut = 'inactif' WHERE programme_id = ? AND utilisateur_id = ?`,
                  [idProgramme, ID_UTILISATEUR_ACTUEL]
                );
                Alert.alert('✅', 'Tu es désinscrit du programme');
                chargerProgrammes();
              } catch (erreur) {
                console.error('Erreur désinscription:', erreur);
              }
            },
          },
        ]
      );
    } else {
      try {
        db.runSync(
          `INSERT INTO participants_programmes (programme_id, utilisateur_id, date_inscription, progression, statut)
           VALUES (?, ?, ?, ?, ?)`,
          [idProgramme, ID_UTILISATEUR_ACTUEL, new Date().toISOString(), 0, 'actif']
        );
        Alert.alert('🎉 Inscrit !', 'Tu es maintenant inscrit à ce programme');
        chargerProgrammes();
      } catch (erreur) {
        console.error('Erreur inscription:', erreur);
      }
    }
  };

  const ouvrirCommentaires = (pub: Publication) => {
    setPublicationSelectionnee(pub);
    chargerCommentaires(pub.id);
    setModaleCommentairesVisible(true);
  };

  const chargerCommentaires = (idPublication: number) => {
    try {
      const resultat = db.getAllSync<Commentaire>(`
        SELECT c.*, u.pseudo
        FROM commentaires c
        LEFT JOIN utilisateurs u ON c.utilisateur_id = u.id
        WHERE c.publication_id = ?
        ORDER BY c.date DESC
      `, [idPublication]);
      setCommentaires(resultat);
    } catch (erreur) {
      console.error('Erreur lors du chargement des commentaires:', erreur);
    }
  };

  const ajouterCommentaire = () => {
    if (!nouveauCommentaire.trim() || !publicationSelectionnee) return;

    try {
      db.runSync(
        `INSERT INTO commentaires (publication_id, utilisateur_id, texte, date) VALUES (?, ?, ?, ?)`,
        [publicationSelectionnee.id, ID_UTILISATEUR_ACTUEL, nouveauCommentaire, new Date().toISOString()]
      );
      setNouveauCommentaire('');
      chargerCommentaires(publicationSelectionnee.id);
      chargerPublications();
    } catch (erreur) {
      console.error('Erreur lors de l\'ajout du commentaire:', erreur);
    }
  };

  const gererSignalement = (idPublication: number) => {
    Alert.alert(
      'Signaler cette publication',
      'Choisis une raison',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Contenu inapproprié',
          onPress: () => signalerPublication(idPublication, 'Contenu inapproprié'),
        },
        {
          text: 'Spam',
          onPress: () => signalerPublication(idPublication, 'Spam'),
        },
        {
          text: 'Harcèlement',
          onPress: () => signalerPublication(idPublication, 'Harcèlement'),
        },
      ]
    );
  };

  const signalerPublication = (idPublication: number, raison: string) => {
    try {
      db.runSync(
        `INSERT INTO signalements (utilisateur_id, publication_id, raison, date) VALUES (?, ?, ?, ?)`,
        [ID_UTILISATEUR_ACTUEL, idPublication, raison, new Date().toISOString()]
      );
      Alert.alert('Merci', 'Le contenu a été signalé et sera examiné.');
    } catch (erreur) {
      console.error('Erreur lors du signalement:', erreur);
    }
  };

  const obtenirProgrammesFiltres = () => {
    if (categorieSelectionnee === 'Tous') {
      return programmes;
    }
    return programmes.filter(p => p.categorie === categorieSelectionnee);
  };

  const renduPublication = ({ item }: { item: Publication }) => (
    <View style={styles.conteneurPublication}>
      <View style={styles.enTetePublication}>
        <View style={styles.infoUtilisateur}>
          <View style={[styles.avatar, { backgroundColor: obtenirCouleurAvatar(item.pseudo || '') }]}>
            <Text style={styles.texteAvatar}>{item.pseudo?.[0]?.toUpperCase()}</Text>
          </View>
          <View>
            <Text style={styles.pseudo}>{item.pseudo}</Text>
            <Text style={styles.date}>
              {new Date(item.date).toLocaleDateString('fr-FR', {
                day: 'numeric',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </Text>
          </View>
        </View>
        <View style={styles.actionsEnTete}>
          {item.utilisateur_id !== ID_UTILISATEUR_ACTUEL && (
            <TouchableOpacity
              style={[styles.boutonSuivre, item.suit_auteur ? styles.boutonSuivi : null]}
              onPress={() => gererAbonnement(item.utilisateur_id, !!item.suit_auteur)}
            >
              <Text style={[styles.texteBoutonSuivre, item.suit_auteur ? styles.texteBoutonSuivi : null]}>
                {item.suit_auteur ? 'Abonné' : 'Suivre'}
              </Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={() => gererSignalement(item.id)} style={styles.boutonSignaler}>
            <Text style={styles.texteBoutonSignaler}>⋮</Text>
          </TouchableOpacity>
        </View>
      </View>

      <Text style={styles.textePublication}>{item.texte}</Text>

      {item.tags && item.tags.length > 0 && (
        <View style={styles.conteneurTags}>
          {item.tags.map((tag, index) => (
            <TouchableOpacity key={index} style={styles.tag}>
              <Text style={styles.texteTag}>#{tag}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {item.media ? (
        <Image source={{ uri: item.media }} style={styles.imageMedia} />
      ) : null}

      <View style={styles.actions}>
        <TouchableOpacity
          style={styles.boutonAction}
          onPress={() => gererLike(item.id, !!item.a_like)}
        >
          <View style={[styles.conteneurIconeAction, item.a_like && styles.conteneurIconeActionActif]}>
            <Text style={styles.iconeAction}>{item.a_like ? '❤️' : '🤍'}</Text>
          </View>
          <Text style={styles.texteAction}>{item.nombre_likes || 0}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.boutonAction} onPress={() => ouvrirCommentaires(item)}>
          <View style={styles.conteneurIconeAction}>
            <Text style={styles.iconeAction}>💬</Text>
          </View>
          <Text style={styles.texteAction}>{item.nombre_commentaires || 0}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.boutonAction}>
          <View style={styles.conteneurIconeAction}>
            <Text style={styles.iconeAction}>🔗</Text>
          </View>
          <Text style={styles.texteAction}>Partager</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renduProgramme = ({ item }: { item: Programme }) => (
    <View style={styles.carteProgramme}>
      <View style={styles.decorationCarte} />
      
      <View style={styles.badgeProgramme}>
        <Text style={styles.texteBadgeProgramme}>{item.categorie}</Text>
      </View>
      
      <View style={styles.enTeteProgramme}>
        <View style={styles.infoCoach}>
          <View style={[styles.avatarCoach, { backgroundColor: obtenirCouleurAvatar(item.pseudo_coach || '') }]}>
            <Text style={styles.texteAvatarCoach}>{item.pseudo_coach?.[0]?.toUpperCase()}</Text>
          </View>
          <View>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={styles.nomCoach}>{item.pseudo_coach}</Text>
              {item.coach_verifie ? <Text style={styles.badgeVerifie}> ✓</Text> : null}
            </View>
            <Text style={styles.labelCoach}>Coach</Text>
          </View>
        </View>
      </View>

      <Text style={styles.titreProgramme}>{item.titre}</Text>
      <Text style={styles.descriptionProgramme} numberOfLines={2}>{item.description}</Text>

      <View style={styles.metaProgramme}>
        <View style={styles.elementMeta}>
          <Text style={styles.iconeMeta}>⏱️</Text>
          <Text style={styles.texteMeta}>{item.duree}</Text>
        </View>
        <View style={styles.elementMeta}>
          <Text style={styles.iconeMeta}>📊</Text>
          <Text style={styles.texteMeta}>{item.niveau}</Text>
        </View>
        <View style={styles.elementMeta}>
          <Text style={styles.iconeMeta}>👥</Text>
          <Text style={styles.texteMeta}>{item.nombre_participants}</Text>
        </View>
        {item.note_moyenne > 0 && (
          <View style={styles.elementMeta}>
            <Text style={styles.iconeMeta}>⭐</Text>
            <Text style={styles.texteMeta}>{item.note_moyenne.toFixed(1)}</Text>
          </View>
        )}
      </View>

      <TouchableOpacity
        style={[styles.boutonInscription, item.est_inscrit && styles.boutonInscrit]}
        onPress={() => gererInscriptionProgramme(item.id, item.est_inscrit)}
      >
        <Text style={[styles.texteBoutonInscription, item.est_inscrit && styles.texteBoutonInscrit]}>
          {item.est_inscrit ? '✓ Inscrit' : 'S\'inscrire'}
        </Text>
      </TouchableOpacity>
    </View>
  );

  const obtenirCouleurAvatar = (nom: string) => {
    const couleurs = ['#FF6B9D', '#C471ED', '#12D8FA', '#FFC371', '#FA709A', '#4FACFE'];
    const index = nom.charCodeAt(0) % couleurs.length;
    return couleurs[index];
  };

  return (
    <SafeAreaView style={styles.conteneur}>
      <View style={styles.enTete}>
        <Text style={styles.titre}>FitConnect</Text>
        <View style={styles.actionsEnTeteApp}>
          <TouchableOpacity 
            style={styles.boutonMessage}
            onPress={() => router.push('/screens/utilisateur/MessagingScreen')}
          >
            <Text style={styles.iconeMessage}>✉️</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => router.push('/screens/utilisateur/CreatePostScreen')}>
            <View style={styles.boutonNouvellePublication}>
              <Text style={styles.texteNouvellePublication}>+ Publier</Text>
            </View>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.onglets}>
        <TouchableOpacity
          style={[styles.onglet, ongletActif === 'fil' && styles.ongletActif]}
          onPress={() => setOngletActif('fil')}
        >
          <Text style={[styles.texteOnglet, ongletActif === 'fil' && styles.texteOngletActif]}>
            📱 Fil
          </Text>
          {ongletActif === 'fil' && <View style={styles.indicateurOnglet} />}
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.onglet, ongletActif === 'programmes' && styles.ongletActif]}
          onPress={() => setOngletActif('programmes')}
        >
          <Text style={[styles.texteOnglet, ongletActif === 'programmes' && styles.texteOngletActif]}>
            💪 Programmes
          </Text>
          {ongletActif === 'programmes' && <View style={styles.indicateurOnglet} />}
        </TouchableOpacity>
      </View>

      {ongletActif === 'programmes' && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.defilementCategories}
          contentContainerStyle={styles.conteneurCategories}
        >
          {categories.map((cat) => (
            <TouchableOpacity
              key={cat}
              style={[styles.puceCategorie, categorieSelectionnee === cat && styles.puceCategorieActive]}
              onPress={() => setCategorieSelectionnee(cat)}
            >
              <Text style={[styles.textePuceCategorie, categorieSelectionnee === cat && styles.textePuceCategorieActive]}>
                {cat}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      {ongletActif === 'fil' ? (
        <FlatList
          data={publications}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renduPublication}
          refreshControl={<RefreshControl refreshing={actualisation} onRefresh={actualiser} tintColor="#FF6B9D" />}
          ListEmptyComponent={
            <View style={styles.conteneurVide}>
              <Text style={styles.texteVide}>🏃‍♂️</Text>
              <Text style={styles.titreVide}>Aucune publication</Text>
              <Text style={styles.sousTitreVide}>
                Commence à suivre des sportifs pour voir leurs entraînements !
              </Text>
            </View>
          }
        />
      ) : (
        <FlatList
          data={obtenirProgrammesFiltres()}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renduProgramme}
          refreshControl={<RefreshControl refreshing={actualisation} onRefresh={actualiser} tintColor="#FF6B9D" />}
          contentContainerStyle={{ padding: 20 }}
          ListEmptyComponent={
            <View style={styles.conteneurVide}>
              <Text style={styles.texteVide}>💪</Text>
              <Text style={styles.titreVide}>Aucun programme</Text>
              <Text style={styles.sousTitreVide}>
                Aucun programme disponible dans cette catégorie
              </Text>
            </View>
          }
        />
      )}

      <Modal
        visible={modaleCommentairesVisible}
        animationType="slide"
        onRequestClose={() => setModaleCommentairesVisible(false)}
      >
        <View style={styles.conteneurModale}>
          <View style={styles.enTeteModale}>
            <Text style={styles.titreModale}>Commentaires</Text>
            <TouchableOpacity onPress={() => setModaleCommentairesVisible(false)}>
              <Text style={styles.boutonFermer}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.listeCommentaires}>
            {commentaires.map((commentaire) => (
              <View key={commentaire.id} style={styles.elementCommentaire}>
                <View style={[styles.avatarCommentaire, { backgroundColor: obtenirCouleurAvatar(commentaire.pseudo || '') }]}>
                  <Text style={styles.texteAvatarCommentaire}>
                    {commentaire.pseudo?.[0]?.toUpperCase()}
                  </Text>
                </View>
                <View style={styles.contenuCommentaire}>
                  <Text style={styles.pseudoCommentaire}>{commentaire.pseudo}</Text>
                  <Text style={styles.texteCommentaire}>{commentaire.texte}</Text>
                  <Text style={styles.dateCommentaire}>
                    {new Date(commentaire.date).toLocaleDateString('fr-FR')}
                  </Text>
                </View>
              </View>
            ))}
          </ScrollView>

          <View style={styles.conteneurSaisieCommentaire}>
            <TextInput
              style={styles.saisieCommentaire}
              placeholder="Ajouter un commentaire..."
              placeholderTextColor="#999"
              value={nouveauCommentaire}
              onChangeText={setNouveauCommentaire}
              multiline
            />
            <TouchableOpacity style={styles.boutonEnvoyer} onPress={ajouterCommentaire}>
              <Text style={styles.texteBoutonEnvoyer}>➤</Text>
            </TouchableOpacity>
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
    backgroundColor: 'linear-gradient(135deg, #FF6B9D 0%, #C471ED 100%)',
    color: '#FF6B9D',
  },
  actionsEnTeteApp: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  boutonMessage: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F0F2FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconeMessage: {
    fontSize: 20,
  },
  boutonNouvellePublication: {
    backgroundColor: '#FF6B9D',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 24,
    shadowColor: '#FF6B9D',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  texteNouvellePublication: {
    color: '#FFFFFF',
    fontSize: 15,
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
    paddingVertical: 14,
    alignItems: 'center',
    borderRadius: 12,
    position: 'relative',
  },
  ongletActif: {
    backgroundColor: '#F0F2FF',
  },
  texteOnglet: {
    fontSize: 15,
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
  defilementCategories: {
    marginTop: 16,
    maxHeight: 50,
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
    backgroundColor: '#C471ED',
    borderColor: '#C471ED',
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
  conteneurPublication: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 20,
    marginTop: 16,
    padding: 20,
    borderRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  enTetePublication: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  infoUtilisateur: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  texteAvatar: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
  },
  pseudo: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E1E2D',
    marginBottom: 2,
  },
  date: {
    fontSize: 13,
    color: '#8F92A1',
    fontWeight: '500',
  },
  actionsEnTete: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  boutonSuivre: {
    backgroundColor: '#FF6B9D',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 10,
    shadowColor: '#FF6B9D',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  boutonSuivi: {
    backgroundColor: '#E8EAED',
    shadowOpacity: 0,
  },
  texteBoutonSuivre: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  texteBoutonSuivi: {
    color: '#8F92A1',
  },
  boutonSignaler: {
    padding: 8,
  },
  texteBoutonSignaler: {
    fontSize: 22,
    color: '#8F92A1',
  },
  textePublication: {
    fontSize: 16,
    lineHeight: 24,
    marginBottom: 16,
    color: '#1E1E2D',
    fontWeight: '500',
  },
  conteneurTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 16,
    gap: 8,
  },
  tag: {
    backgroundColor: '#F0F2FF',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E0E3FF',
  },
  texteTag: {
    color: '#5B67CA',
    fontSize: 13,
    fontWeight: '600',
  },
  imageMedia: {
    width: '100%',
    height: 240,
    borderRadius: 20,
    marginBottom: 16,
    resizeMode: 'cover',
  },
  actions: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#F0F2F5',
    paddingTop: 16,
    gap: 16,
  },
  boutonAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  conteneurIconeAction: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F8F9FE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  conteneurIconeActionActif: {
    backgroundColor: '#FFE8F0',
  },
  iconeAction: {
    fontSize: 18,
  },
  texteAction: {
    fontSize: 14,
    color: '#8F92A1',
    fontWeight: '600',
  },
  carteProgramme: {
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    padding: 24,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 6,
    position: 'relative',
    overflow: 'hidden',
  },
  decorationCarte: {
    position: 'absolute',
    top: -50,
    right: -50,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: '#FFF0F5',
    opacity: 0.5,
  },
  badgeProgramme: {
    backgroundColor: '#C471ED',
    alignSelf: 'flex-start',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 16,
    marginBottom: 16,
    shadowColor: '#C471ED',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 3,
  },
  texteBadgeProgramme: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  enTeteProgramme: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  infoCoach: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarCoach: {
    width: 42,
    height: 42,
    borderRadius: 21,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  texteAvatarCoach: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  nomCoach: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1E1E2D',
  },
  badgeVerifie: {
    color: '#12D8FA',
    fontSize: 18,
  },
  labelCoach: {
    fontSize: 12,
    color: '#8F92A1',
    fontWeight: '500',
    marginTop: 2,
  },
  titreProgramme: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1E1E2D',
    marginBottom: 10,
  },
  descriptionProgramme: {
    fontSize: 15,
    color: '#8F92A1',
    lineHeight: 22,
    marginBottom: 18,
    fontWeight: '500',
  },
  metaProgramme: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 20,
  },
  elementMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FE',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E8EAED',
  },
  iconeMeta: {
    fontSize: 14,
    marginRight: 6,
  },
  texteMeta: {
    fontSize: 13,
    color: '#1E1E2D',
    fontWeight: '600',
  },
  boutonInscription: {
    backgroundColor: '#12D8FA',
    paddingVertical: 16,
    borderRadius: 20,
    alignItems: 'center',
    shadowColor: '#12D8FA',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  boutonInscrit: {
    backgroundColor: '#E8FAF0',
    shadowColor: '#34C759',
  },
  texteBoutonInscription: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  texteBoutonInscrit: {
    color: '#34C759',
  },
  conteneurVide: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 120,
    paddingHorizontal: 40,
  },
  texteVide: {
    fontSize: 72,
    marginBottom: 24,
  },
  titreVide: {
    fontSize: 24,
    fontWeight: '800',
    marginBottom: 12,
    color: '#1E1E2D',
  },
  sousTitreVide: {
    fontSize: 16,
    color: '#8F92A1',
    textAlign: 'center',
    lineHeight: 24,
    fontWeight: '500',
  },
  conteneurModale: {
    flex: 1,
    backgroundColor: '#F8F9FE',
  },
  enTeteModale: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
  titreModale: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1E1E2D',
  },
  boutonFermer: {
    fontSize: 28,
    color: '#8F92A1',
    fontWeight: '300',
  },
  listeCommentaires: {
    flex: 1,
    paddingTop: 16,
  },
  elementCommentaire: {
    flexDirection: 'row',
    padding: 20,
    backgroundColor: '#FFFFFF',
    marginHorizontal: 20,
    marginBottom: 12,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  avatarCommentaire: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  texteAvatarCommentaire: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  contenuCommentaire: {
    flex: 1,
  },
  pseudoCommentaire: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 6,
    color: '#1E1E2D',
  },
  texteCommentaire: {
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 6,
    color: '#1E1E2D',
    fontWeight: '500',
  },
  dateCommentaire: {
    fontSize: 12,
    color: '#8F92A1',
    fontWeight: '500',
  },
  conteneurSaisieCommentaire: {
    flexDirection: 'row',
    padding: 20,
    backgroundColor: '#FFFFFF',
    alignItems: 'flex-end',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 10,
  },
  saisieCommentaire: {
    flex: 1,
    backgroundColor: '#F8F9FE',
    borderRadius: 24,
    paddingHorizontal: 20,
    paddingVertical: 14,
    marginRight: 12,
    maxHeight: 100,
    color: '#1E1E2D',
    fontSize: 15,
    fontWeight: '500',
    borderWidth: 1,
    borderColor: '#E8EAED',
  },
  boutonEnvoyer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FF6B9D',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#FF6B9D',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  texteBoutonEnvoyer: {
    color: '#FFFFFF',
    fontSize: 20,
  },
});