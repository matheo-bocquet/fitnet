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
} from 'react-native';
import { AuthContext } from '../../contexts/AuthContext';
import db from '../../../db/db';

interface Defi {
  id: number;
  titre: string;
  description: string;
  createur_id: number;
  pseudo_createur?: string;
  date_debut: string;
  date_fin: string;
  nombre_participants?: number;
  participe?: boolean;
  progression_utilisateur?: number;
  recompense?: string;
}

interface MesDefis {
  id: number;
  titre: string;
  description: string;
  date_fin: string;
  progression: number;
  recompense?: string;
}

interface Badge {
  id: number;
  nom: string;
  description: string;
  date_attribue?: string;
}

export default function EcranDefis() {
  const { user } = useContext(AuthContext);
  const [ongletActif, setOngletActif] = useState<'disponibles' | 'maProgression' | 'badges'>('disponibles');
  const [defis, setDefis] = useState<Defi[]>([]);
  const [mesDefis, setMesDefis] = useState<MesDefis[]>([]);
  const [mesBadges, setMesBadges] = useState<Badge[]>([]);
  const [badgesDisponibles, setBadgesDisponibles] = useState<Badge[]>([]);
  const [modaleCreationVisible, setModaleCreationVisible] = useState(false);
  const [nouveauDefi, setNouveauDefi] = useState({
    titre: '',
    description: '',
    duree: '30',
    recompense: '',
  });

  useEffect(() => {
    chargerDefis();
    chargerMesDefis();
    chargerBadges();
  }, []);

  const chargerDefis = () => {
    try {
      const resultat = db.getAllSync<Defi>(`
        SELECT 
          d.*,
          u.pseudo as pseudo_createur,
          (SELECT COUNT(*) FROM participants_defis WHERE defi_id = d.id) as nombre_participants,
          (SELECT COUNT(*) FROM participants_defis WHERE defi_id = d.id AND utilisateur_id = ${user?.id || 1}) as participe
        FROM defis d
        LEFT JOIN utilisateurs u ON d.createur_id = u.id
        WHERE date(d.date_fin) >= date('now')
        ORDER BY d.date_debut DESC
      `);
      setDefis(resultat);
    } catch (erreur) {
      console.error('Erreur chargement défis:', erreur);
    }
  };

  const chargerMesDefis = () => {
    try {
      const resultat = db.getAllSync<MesDefis>(`
        SELECT 
          d.id,
          d.titre,
          d.description,
          d.date_fin,
          d.recompense,
          pd.progression
        FROM participants_defis pd
        JOIN defis d ON pd.defi_id = d.id
        WHERE pd.utilisateur_id = ${user?.id || 1}
        AND date(d.date_fin) >= date('now')
        ORDER BY d.date_fin ASC
      `);
      setMesDefis(resultat);
    } catch (erreur) {
      console.error('Erreur chargement mes défis:', erreur);
    }
  };

  const chargerBadges = () => {
    try {
      // Badges obtenus
      const obtenus = db.getAllSync<Badge>(`
        SELECT b.*, ub.date_attribue
        FROM utilisateur_badges ub
        JOIN badges b ON ub.badge_id = b.id
        WHERE ub.utilisateur_id = ${user?.id || 1}
        ORDER BY ub.date_attribue DESC
      `);
      setMesBadges(obtenus);

      // Tous les badges disponibles
      const tous = db.getAllSync<Badge>(`SELECT * FROM badges ORDER BY id`);
      setBadgesDisponibles(tous);
    } catch (erreur) {
      console.error('Erreur chargement badges:', erreur);
    }
  };

  const gererRejoindreDefi = (idDefi: number) => {
    try {
      db.runSync(
        `INSERT INTO participants_defis (defi_id, utilisateur_id, progression) VALUES (?, ?, ?)`,
        [idDefi, user?.id || 1, 0]
      );
      Alert.alert('Défi rejoint ! 🎉', 'Bonne chance dans ce défi !');
      chargerDefis();
      chargerMesDefis();
      verifierEtAttribuerBadges();
    } catch (erreur) {
      console.error('Erreur rejoindre défi:', erreur);
    }
  };

  const gererQuitterDefi = (idDefi: number) => {
    Alert.alert(
      'Quitter le défi',
      'Es-tu sûr de vouloir abandonner ce défi ?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Quitter',
          style: 'destructive',
          onPress: () => {
            try {
              db.runSync(
                `DELETE FROM participants_defis WHERE defi_id = ? AND utilisateur_id = ?`,
                [idDefi, user?.id || 1]
              );
              chargerDefis();
              chargerMesDefis();
            } catch (erreur) {
              console.error('Erreur quitter défi:', erreur);
            }
          },
        },
      ]
    );
  };

  const gererMajProgression = (idDefi: number, progressionActuelle: number) => {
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
                  `UPDATE participants_defis SET progression = ? WHERE defi_id = ? AND utilisateur_id = ?`,
                  [nouvelleProgression, idDefi, user?.id || 1]
                );
                chargerMesDefis();
                
                if (nouvelleProgression === 100) {
                  Alert.alert('Bravo ! 🎉', 'Tu as complété ce défi !');
                  verifierEtAttribuerBadges();
                }
              } catch (erreur) {
                console.error('Erreur mise à jour progression:', erreur);
              }
            } else {
              Alert.alert('Erreur', 'La progression doit être entre 0 et 100');
            }
          },
        },
      ],
      'plain-text',
      progressionActuelle.toString()
    );
  };

  const gererCreerDefi = () => {
    if (!nouveauDefi.titre.trim() || !nouveauDefi.description.trim()) {
      Alert.alert('Erreur', 'Veuillez remplir tous les champs');
      return;
    }

    try {
      const dateDebut = new Date().toISOString();
      const dateFin = new Date(Date.now() + parseInt(nouveauDefi.duree) * 24 * 60 * 60 * 1000).toISOString();

      db.runSync(
        `INSERT INTO defis (titre, description, createur_id, date_debut, date_fin, recompense) VALUES (?, ?, ?, ?, ?, ?)`,
        [nouveauDefi.titre, nouveauDefi.description, user?.id || 1, dateDebut, dateFin, nouveauDefi.recompense]
      );

      Alert.alert('Défi créé ! ✨', 'Ton défi a été créé avec succès !');
      setModaleCreationVisible(false);
      setNouveauDefi({ titre: '', description: '', duree: '30', recompense: '' });
      chargerDefis();
      verifierEtAttribuerBadges();
    } catch (erreur) {
      console.error('Erreur création défi:', erreur);
    }
  };

  const verifierEtAttribuerBadges = () => {
    try {
      // Badge "Débutant" - Première participation
      const nombreParticipations = db.getAllSync<{ count: number }>(`
        SELECT COUNT(*) as count FROM participants_defis WHERE utilisateur_id = ${user?.id || 1}
      `)[0];

      if (nombreParticipations && nombreParticipations.count === 1) {
        const aDebutantBadge = db.getAllSync(`
          SELECT * FROM utilisateur_badges WHERE utilisateur_id = ${user?.id || 1} AND badge_id = 1
        `);
        
        if (aDebutantBadge.length === 0) {
          db.runSync(
            `INSERT INTO utilisateur_badges (utilisateur_id, badge_id, date_attribue) VALUES (?, ?, ?)`,
            [user?.id || 1, 1, new Date().toISOString()]
          );
          Alert.alert('Nouveau badge ! 🏆', 'Tu as obtenu le badge "Débutant" !');
        }
      }

      // Badge "Champion" - 10 défis complétés
      const nombreCompletes = db.getAllSync<{ count: number }>(`
        SELECT COUNT(*) as count FROM participants_defis WHERE utilisateur_id = ${user?.id || 1} AND progression = 100
      `)[0];

      if (nombreCompletes && nombreCompletes.count >= 10) {
        const aChampionBadge = db.getAllSync(`
          SELECT * FROM utilisateur_badges WHERE utilisateur_id = ${user?.id || 1} AND badge_id = 2
        `);
        
        if (aChampionBadge.length === 0) {
          db.runSync(
            `INSERT INTO utilisateur_badges (utilisateur_id, badge_id, date_attribue) VALUES (?, ?, ?)`,
            [user?.id || 1, 2, new Date().toISOString()]
          );
          Alert.alert('Nouveau badge ! 🏆', 'Tu as obtenu le badge "Champion" !');
        }
      }

      chargerBadges();
    } catch (erreur) {
      console.error('Erreur attribution badges:', erreur);
    }
  };

  const obtenirJoursRestants = (dateFinStr: string) => {
    const dateFin = new Date(dateFinStr);
    const maintenant = new Date();
    const diff = dateFin.getTime() - maintenant.getTime();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  };

  const obtenirCouleurGradient = (index: number) => {
    const couleurs = [
      { debut: '#FF6B9D', fin: '#FFA06B' },
      { debut: '#5B67CA', fin: '#12D8FA' },
      { debut: '#C471ED', fin: '#FF6B9D' },
      { debut: '#FFC371', fin: '#FF6B9D' },
      { debut: '#12D8FA', fin: '#5B67CA' },
    ];
    return couleurs[index % couleurs.length];
  };

  const renduCarteDefi = ({ item, index }: { item: Defi; index: number }) => {
    const joursRestants = obtenirJoursRestants(item.date_fin);
    const gradient = obtenirCouleurGradient(index);
    
    return (
      <View style={styles.carteDefi}>
        <View style={[styles.banniereDefi, { backgroundColor: gradient.debut }]}>
          <View style={styles.illustrationDefi}>
            <Text style={styles.emojiIllustration}>🏆</Text>
          </View>
          <View style={styles.badgeEnCours}>
            <Text style={styles.texteBadgeEnCours}>En cours</Text>
          </View>
        </View>

        <View style={styles.contenuDefi}>
          <Text style={styles.titreDefi}>{item.titre}</Text>
          <Text style={styles.descriptionDefi} numberOfLines={2}>
            {item.description}
          </Text>

          <View style={styles.infoDefi}>
            <View style={styles.elementInfo}>
              <Text style={styles.iconeInfo}>📅</Text>
              <Text style={styles.texteInfo}>Du {new Date(item.date_debut).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })} au {new Date(item.date_fin).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })}</Text>
            </View>
            {item.recompense && (
              <View style={styles.elementInfo}>
                <Text style={styles.iconeInfo}>🎁</Text>
                <Text style={styles.texteInfo}>{item.recompense}</Text>
              </View>
            )}
          </View>

          <View style={styles.metaDefi}>
            <View style={styles.elementMeta}>
              <Text style={styles.iconeMeta}>👥</Text>
              <Text style={styles.texteMeta}>{item.nombre_participants || 0} participants</Text>
            </View>
            <View style={styles.elementMeta}>
              <Text style={styles.iconeMeta}>⏰</Text>
              <Text style={styles.texteMeta}>{joursRestants} jours restants</Text>
            </View>
          </View>

          {item.participe ? (
            <TouchableOpacity
              style={[styles.boutonDefi, styles.boutonQuitter]}
              onPress={() => gererQuitterDefi(item.id)}
            >
              <Text style={styles.texteQuitter}>Quitter</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.boutonDefi, { backgroundColor: gradient.debut }]}
              onPress={() => gererRejoindreDefi(item.id)}
            >
              <Text style={styles.texteBoutonDefi}>Rejoindre</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  const renduMonDefi = ({ item, index }: { item: MesDefis; index: number }) => {
    const joursRestants = obtenirJoursRestants(item.date_fin);
    const gradient = obtenirCouleurGradient(index);
    
    return (
      <View style={styles.carteMonDefi}>
        <View style={styles.enTeteMonDefi}>
          <View style={[styles.iconeMonDefi, { backgroundColor: gradient.debut }]}>
            <Text style={styles.emojiMonDefi}>🎯</Text>
          </View>
          <View style={styles.infoMonDefi}>
            <Text style={styles.titreMonDefi}>{item.titre}</Text>
            <Text style={styles.tempsRestant}>{joursRestants} jours restants</Text>
          </View>
        </View>

        <Text style={styles.descriptionMonDefi} numberOfLines={2}>
          {item.description}
        </Text>

        {item.recompense && (
          <View style={styles.recompense}>
            <Text style={styles.texteRecompense}>🎁 {item.recompense}</Text>
          </View>
        )}

        <View style={styles.conteneurProgression}>
          <View style={styles.fondBarreProgression}>
            <View style={[styles.remplissageBarreProgression, { width: `${item.progression}%`, backgroundColor: gradient.debut }]} />
          </View>
          <Text style={[styles.texteProgression, { color: gradient.debut }]}>
            {item.progression.toFixed(0)}%
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.boutonMaj, { backgroundColor: gradient.debut }]}
          onPress={() => gererMajProgression(item.id, item.progression)}
        >
          <Text style={styles.texteBoutonMaj}>✏️ Mettre à jour</Text>
        </TouchableOpacity>
      </View>
    );
  };

  const renduBadge = (badge: Badge, obtenu: boolean) => (
    <View style={[styles.carteBadge, !obtenu && styles.carteBadgeVerrouille]}>
      <View style={[styles.conteneurIconeBadge, !obtenu && styles.iconeVerrouillee]}>
        <Text style={styles.iconeBadge}>{obtenu ? '🏆' : '🔒'}</Text>
      </View>
      <Text style={[styles.nomBadge, !obtenu && styles.nomBadgeVerrouille]}>
        {badge.nom}
      </Text>
      <Text style={[styles.descBadge, !obtenu && styles.descBadgeVerrouille]}>
        {badge.description}
      </Text>
      {obtenu && badge.date_attribue && (
        <Text style={styles.dateBadge}>
          {new Date(badge.date_attribue).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })}
        </Text>
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.conteneur}>
      <View style={styles.enTete}>
        <Text style={styles.titre}>Défis</Text>
        <TouchableOpacity
          style={styles.boutonCreer}
          onPress={() => setModaleCreationVisible(true)}
        >
          <Text style={styles.texteBoutonCreer}>+ Créer</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.onglets}>
        <TouchableOpacity
          style={[styles.onglet, ongletActif === 'disponibles' && styles.ongletActif]}
          onPress={() => setOngletActif('disponibles')}
        >
          <Text style={[styles.texteOnglet, ongletActif === 'disponibles' && styles.texteOngletActif]}>
            🏆 Disponibles
          </Text>
          {ongletActif === 'disponibles' && <View style={styles.indicateurOnglet} />}
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.onglet, ongletActif === 'maProgression' && styles.ongletActif]}
          onPress={() => setOngletActif('maProgression')}
        >
          <Text style={[styles.texteOnglet, ongletActif === 'maProgression' && styles.texteOngletActif]}>
            📊 Ma progression
          </Text>
          {ongletActif === 'maProgression' && <View style={styles.indicateurOnglet} />}
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.onglet, ongletActif === 'badges' && styles.ongletActif]}
          onPress={() => setOngletActif('badges')}
        >
          <Text style={[styles.texteOnglet, ongletActif === 'badges' && styles.texteOngletActif]}>
            🎖️ Badges ({mesBadges.length})
          </Text>
          {ongletActif === 'badges' && <View style={styles.indicateurOnglet} />}
        </TouchableOpacity>
      </View>

      {ongletActif === 'disponibles' && (
        <FlatList
          data={defis}
          renderItem={renduCarteDefi}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={styles.contenuListe}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.etatVide}>
              <View style={styles.conteneurIconeVide}>
                <Text style={styles.iconeVide}>🏆</Text>
              </View>
              <Text style={styles.texteVide}>Aucun défi disponible</Text>
              <Text style={styles.sousTexteVide}>Sois le premier à en créer un !</Text>
            </View>
          }
        />
      )}

      {ongletActif === 'maProgression' && (
        <FlatList
          data={mesDefis}
          renderItem={renduMonDefi}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={styles.contenuListe}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.etatVide}>
              <View style={styles.conteneurIconeVide}>
                <Text style={styles.iconeVide}>🎯</Text>
              </View>
              <Text style={styles.texteVide}>Tu ne participes à aucun défi</Text>
              <Text style={styles.sousTexteVide}>Rejoins un défi pour commencer !</Text>
            </View>
          }
        />
      )}

      {ongletActif === 'badges' && (
        <ScrollView contentContainerStyle={styles.contenuBadges} showsVerticalScrollIndicator={false}>
<Text style={styles.titreSection}>Mes badges</Text>
          <View style={styles.grilleBadges}>
            {badgesDisponibles.map((badge) => {
              const obtenu = mesBadges.find((b) => b.id === badge.id);
              return (
                <View key={badge.id} style={styles.conteneurBadge}>
                  {renduBadge(obtenu || badge, !!obtenu)}
                </View>
              );
            })}
          </View>
        </ScrollView>
      )}

      <Modal
        visible={modaleCreationVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModaleCreationVisible(false)}
      >
        <View style={styles.surCoucheModale}>
          <View style={styles.conteneurModale}>
            <View style={styles.enTeteModale}>
              <Text style={styles.titreModale}>Créer un défi</Text>
              <TouchableOpacity onPress={() => setModaleCreationVisible(false)}>
                <Text style={styles.boutonFermer}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.contenuModale}>
              <Text style={styles.labelSaisie}>Titre du défi</Text>
              <TextInput
                style={styles.champSaisie}
                placeholder="Ex: 30 jours de course"
                placeholderTextColor="#8F92A1"
                value={nouveauDefi.titre}
                onChangeText={(text) => setNouveauDefi({ ...nouveauDefi, titre: text })}
              />

              <Text style={styles.labelSaisie}>Description</Text>
              <TextInput
                style={[styles.champSaisie, styles.zoneTexte]}
                placeholder="Décris le défi..."
                placeholderTextColor="#8F92A1"
                value={nouveauDefi.description}
                onChangeText={(text) => setNouveauDefi({ ...nouveauDefi, description: text })}
                multiline
              />

              <Text style={styles.labelSaisie}>Récompense (optionnel)</Text>
              <TextInput
                style={styles.champSaisie}
                placeholder="Ex: Badge Champion"
                placeholderTextColor="#8F92A1"
                value={nouveauDefi.recompense}
                onChangeText={(text) => setNouveauDefi({ ...nouveauDefi, recompense: text })}
              />

              <Text style={styles.labelSaisie}>Durée (jours)</Text>
              <TextInput
                style={styles.champSaisie}
                placeholder="30"
                placeholderTextColor="#8F92A1"
                value={nouveauDefi.duree}
                onChangeText={(text) => setNouveauDefi({ ...nouveauDefi, duree: text })}
                keyboardType="number-pad"
              />
            </ScrollView>

            <View style={styles.actionsModale}>
              <TouchableOpacity
                style={styles.boutonAnnuler}
                onPress={() => setModaleCreationVisible(false)}
              >
                <Text style={styles.texteBoutonAnnuler}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.boutonSoumettre} onPress={gererCreerDefi}>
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
  boutonCreer: {
    backgroundColor: '#FF6B9D',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 20,
    shadowColor: '#FF6B9D',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  texteBoutonCreer: {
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
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 12,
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
  contenuListe: {
    padding: 20,
  },
  carteDefi: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    marginBottom: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
  },
  banniereDefi: {
    height: 140,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  illustrationDefi: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255,255,255,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  emojiIllustration: {
    fontSize: 48,
  },
  badgeEnCours: {
    position: 'absolute',
    top: 16,
    right: 16,
    backgroundColor: 'rgba(255,255,255,0.9)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  texteBadgeEnCours: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1E1E2D',
  },
  contenuDefi: {
    padding: 20,
  },
  titreDefi: {
    fontSize: 22,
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
  infoDefi: {
    marginBottom: 16,
  },
  elementInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  iconeInfo: {
    fontSize: 16,
    marginRight: 8,
  },
  texteInfo: {
    fontSize: 13,
    color: '#8F92A1',
    fontWeight: '500',
    flex: 1,
  },
  metaDefi: {
    flexDirection: 'row',
    marginBottom: 16,
    gap: 12,
  },
  elementMeta: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FE',
    padding: 12,
    borderRadius: 12,
  },
  iconeMeta: {
    fontSize: 18,
    marginRight: 8,
  },
  texteMeta: {
    fontSize: 13,
    color: '#1E1E2D',
    fontWeight: '600',
  },
  boutonDefi: {
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
  },
  texteBoutonDefi: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  boutonQuitter: {
    backgroundColor: '#F0F2FF',
  },
  texteQuitter: {
    color: '#FF6B9D',
    fontSize: 16,
    fontWeight: '700',
  },
  carteMonDefi: {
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
  enTeteMonDefi: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  iconeMonDefi: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  emojiMonDefi: {
    fontSize: 28,
  },
  infoMonDefi: {
    flex: 1,
    justifyContent: 'center',
  },
  titreMonDefi: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1E1E2D',
    marginBottom: 4,
  },
  tempsRestant: {
    fontSize: 14,
    color: '#5B67CA',
    fontWeight: '600',
  },
  descriptionMonDefi: {
    fontSize: 14,
    color: '#8F92A1',
    marginBottom: 12,
    fontWeight: '500',
  },
  recompense: {
    backgroundColor: '#FFF8E1',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    alignSelf: 'flex-start',
    marginBottom: 16,
  },
  texteRecompense: {
    fontSize: 13,
    color: '#FFC371',
    fontWeight: '700',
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
  boutonMaj: {
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 4,
  },
  texteBoutonMaj: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  contenuBadges: {
    padding: 20,
  },
  titreSection: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1E1E2D',
    marginBottom: 20,
  },
  grilleBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  conteneurBadge: {
    width: '47%',
  },
  carteBadge: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  carteBadgeVerrouille: {
    opacity: 0.5,
  },
  conteneurIconeBadge: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#FFC371',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    shadowColor: '#FFC371',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  iconeVerrouillee: {
    backgroundColor: '#E8EAED',
    shadowOpacity: 0,
  },
  iconeBadge: {
    fontSize: 36,
  },
  nomBadge: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E1E2D',
    marginBottom: 6,
    textAlign: 'center',
  },
  nomBadgeVerrouille: {
    color: '#8F92A1',
  },
  descBadge: {
    fontSize: 12,
    color: '#8F92A1',
    textAlign: 'center',
    marginBottom: 8,
    fontWeight: '500',
  },
  descBadgeVerrouille: {
    color: '#C4C6CF',
  },
  dateBadge: {
    fontSize: 11,
    color: '#5B67CA',
    fontWeight: '600',
    textAlign: 'center',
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
    maxHeight: '85%',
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