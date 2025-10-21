import React, { useState, useEffect, useContext } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  SafeAreaView,
  Modal,
  TextInput,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { AuthContext } from '../../contexts/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import db from '../../../db/db';

interface Conversation {
  id: number;
  autre_utilisateur_id: number;
  autre_utilisateur_pseudo: string;
  dernier_message: string;
  date_dernier_message: string;
  messages_non_lus: number;
}

interface Utilisateur {
  id: number;
  pseudo: string;
  bio: string;
  role: string;
  verifie: number;
}

export default function EcranMessagerie() {
  const { user } = useContext(AuthContext);
  const router = useRouter();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [modaleNouvelleConvVisible, setModaleNouvelleConvVisible] = useState(false);
  const [utilisateurs, setUtilisateurs] = useState<Utilisateur[]>([]);
  const [rechercheTexte, setRechercheTexte] = useState('');

  useEffect(() => {
    if (user) {
      chargerConversations();
      
      // Rafraîchir toutes les 3 secondes
      const interval = setInterval(chargerConversations, 3000);
      return () => clearInterval(interval);
    }
  }, [user]);

  const chargerConversations = () => {
    if (!user?.id) return;

    try {
      const resultat = db.getAllSync<any>(`
        SELECT 
          c.id,
          c.utilisateur1_id,
          c.utilisateur2_id,
          c.derniere_activite,
          CASE 
            WHEN c.utilisateur1_id = ${user.id} THEN u2.id
            ELSE u1.id
          END as autre_utilisateur_id,
          CASE 
            WHEN c.utilisateur1_id = ${user.id} THEN u2.pseudo
            ELSE u1.pseudo
          END as autre_utilisateur_pseudo,
          (
            SELECT contenu 
            FROM messages 
            WHERE conversation_id = c.id 
            ORDER BY date_envoi DESC 
            LIMIT 1
          ) as dernier_message,
          (
            SELECT date_envoi 
            FROM messages 
            WHERE conversation_id = c.id 
            ORDER BY date_envoi DESC 
            LIMIT 1
          ) as date_dernier_message,
          (
            SELECT COUNT(*) 
            FROM messages 
            WHERE conversation_id = c.id 
            AND destinataire_id = ${user.id} 
            AND lu = 0
          ) as messages_non_lus
        FROM conversations c
        LEFT JOIN utilisateurs u1 ON c.utilisateur1_id = u1.id
        LEFT JOIN utilisateurs u2 ON c.utilisateur2_id = u2.id
        WHERE c.utilisateur1_id = ${user.id} OR c.utilisateur2_id = ${user.id}
        ORDER BY c.derniere_activite DESC
      `);

      setConversations(resultat);
    } catch (erreur) {
      console.error('Erreur chargement conversations:', erreur);
    }
  };

  const chargerUtilisateurs = () => {
    if (!user?.id) return;

    try {
      // Récupérer tous les utilisateurs sauf l'utilisateur actuel
      const resultat = db.getAllSync<Utilisateur>(`
        SELECT id, pseudo, bio, role, verifie
        FROM utilisateurs
        WHERE id != ${user.id}
        ORDER BY pseudo ASC
      `);
      setUtilisateurs(resultat);
    } catch (erreur) {
      console.error('Erreur chargement utilisateurs:', erreur);
    }
  };

  const ouvrirModaleNouvelleConv = () => {
    chargerUtilisateurs();
    setModaleNouvelleConvVisible(true);
  };

  const creerOuOuvrirConversation = (utilisateurId: number, utilisateurPseudo: string) => {
    if (!user?.id) return;

    try {
      // Vérifier si une conversation existe déjà
      const conversationExistante = db.getAllSync<any>(`
        SELECT id
        FROM conversations
        WHERE (utilisateur1_id = ${user.id} AND utilisateur2_id = ${utilisateurId})
           OR (utilisateur1_id = ${utilisateurId} AND utilisateur2_id = ${user.id})
        LIMIT 1
      `);

      let conversationId;

      if (conversationExistante.length > 0) {
        // Conversation existe déjà
        conversationId = conversationExistante[0].id;
      } else {
        // Créer une nouvelle conversation
        db.runSync(
          `INSERT INTO conversations (utilisateur1_id, utilisateur2_id, date_creation, derniere_activite)
           VALUES (?, ?, ?, ?)`,
          [user.id, utilisateurId, new Date().toISOString(), new Date().toISOString()]
        );

        // Récupérer l'ID de la conversation créée
        const nouvelleConv = db.getAllSync<any>(
          `SELECT id FROM conversations WHERE utilisateur1_id = ? AND utilisateur2_id = ? LIMIT 1`,
          [user.id, utilisateurId]
        );
        conversationId = nouvelleConv[0].id;
      }

      setModaleNouvelleConvVisible(false);
      setRechercheTexte('');

      // Ouvrir la conversation
      router.push({
        pathname: '/screens/utilisateur/ChatScreen',
        params: {
          conversationId: conversationId,
          otherUserId: utilisateurId,
          otherUserPseudo: utilisateurPseudo,
        },
      });
    } catch (erreur) {
      console.error('Erreur création conversation:', erreur);
      Alert.alert('❌ Erreur', 'Impossible de créer la conversation');
    }
  };

  const ouvrirConversation = (conversation: Conversation) => {
    router.push({
      pathname: '/screens/utilisateur/ChatScreen',
      params: {
        conversationId: conversation.id,
        otherUserId: conversation.autre_utilisateur_id,
        otherUserPseudo: conversation.autre_utilisateur_pseudo,
      },
    });
  };

  const obtenirTempsEcoule = (dateStr: string) => {
    const date = new Date(dateStr);
    const maintenant = new Date();
    const diffMs = maintenant.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHeures = Math.floor(diffMs / 3600000);
    const diffJours = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'À l\'instant';
    if (diffMins < 60) return `${diffMins}m`;
    if (diffHeures < 24) return `${diffHeures}h`;
    if (diffJours < 7) return `${diffJours}j`;
    return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  };

  const obtenirCouleurAvatar = (nom: string) => {
    const couleurs = ['#FF6B9D', '#C471ED', '#12D8FA', '#FFC371', '#FA709A', '#4FACFE'];
    const index = nom.charCodeAt(0) % couleurs.length;
    return couleurs[index];
  };

  const obtenirUtilisateursFiltres = () => {
    if (!rechercheTexte.trim()) {
      return utilisateurs;
    }
    const recherche = rechercheTexte.toLowerCase();
    return utilisateurs.filter(u => 
      u.pseudo.toLowerCase().includes(recherche) ||
      (u.bio && u.bio.toLowerCase().includes(recherche))
    );
  };

  const renduConversation = ({ item }: { item: Conversation }) => (
    <TouchableOpacity
      style={styles.carteConversation}
      onPress={() => ouvrirConversation(item)}
      activeOpacity={0.7}
    >
      <View style={[styles.avatar, { backgroundColor: obtenirCouleurAvatar(item.autre_utilisateur_pseudo) }]}>
        <Text style={styles.texteAvatar}>
          {item.autre_utilisateur_pseudo[0].toUpperCase()}
        </Text>
        {item.messages_non_lus > 0 && <View style={styles.indicateurActif} />}
      </View>

      <View style={styles.infoConversation}>
        <View style={styles.enTeteConversation}>
          <Text style={styles.nomUtilisateur}>{item.autre_utilisateur_pseudo}</Text>
          <Text style={styles.tempsEcoule}>
            {item.date_dernier_message ? obtenirTempsEcoule(item.date_dernier_message) : ''}
          </Text>
        </View>
        <View style={styles.apercuMessage}>
          <Text
            style={[
              styles.dernierMessage,
              item.messages_non_lus > 0 && styles.dernierMessageNonLu,
            ]}
            numberOfLines={1}
          >
            {item.dernier_message || 'Aucun message'}
          </Text>
          {item.messages_non_lus > 0 && (
            <View style={styles.badgeNonLu}>
              <Text style={styles.compteNonLu}>{item.messages_non_lus}</Text>
            </View>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );

  const renduUtilisateur = ({ item }: { item: Utilisateur }) => (
    <TouchableOpacity
      style={styles.carteUtilisateur}
      onPress={() => creerOuOuvrirConversation(item.id, item.pseudo)}
      activeOpacity={0.7}
    >
      <View style={[styles.avatarUtilisateur, { backgroundColor: obtenirCouleurAvatar(item.pseudo) }]}>
        <Text style={styles.texteAvatarUtilisateur}>
          {item.pseudo[0].toUpperCase()}
        </Text>
      </View>

      <View style={styles.infoUtilisateur}>
        <View style={styles.enTeteUtilisateur}>
          <Text style={styles.nomUtilisateurModale}>{item.pseudo}</Text>
          {item.verifie === 1 && (
            <Ionicons name="checkmark-circle" size={18} color="#12D8FA" />
          )}
          {item.role === 'coach' && (
            <View style={styles.badgeCoach}>
              <Text style={styles.texteBadgeCoach}>Coach</Text>
            </View>
          )}
        </View>
        {item.bio && (
          <Text style={styles.bioUtilisateur} numberOfLines={1}>
            {item.bio}
          </Text>
        )}
      </View>

      <Ionicons name="chevron-forward" size={20} color="#8F92A1" />
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.conteneur}>
      <View style={styles.enTete}>
        <TouchableOpacity 
          style={styles.boutonRetour}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={24} color="#5B67CA" />
        </TouchableOpacity>
        <Text style={styles.titre}>Messages</Text>
        <TouchableOpacity 
          style={styles.boutonNouveau}
          onPress={ouvrirModaleNouvelleConv}
        >
          <Ionicons name="create-outline" size={24} color="#5B67CA" />
        </TouchableOpacity>
      </View>

      <FlatList
        data={conversations}
        renderItem={renduConversation}
        keyExtractor={(item) => item.id.toString()}
        contentContainerStyle={styles.contenuListe}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.etatVide}>
            <View style={styles.conteneurIconeVide}>
              <Ionicons name="chatbubbles-outline" size={64} color="#667eea" />
            </View>
            <Text style={styles.texteVide}>Aucune conversation</Text>
            <Text style={styles.sousTexteVide}>
              Commence à discuter en créant une nouvelle conversation
            </Text>
            <TouchableOpacity onPress={ouvrirModaleNouvelleConv}>
              <LinearGradient colors={['#667eea', '#764ba2']} style={styles.boutonVide}>
                <Ionicons name="add-circle" size={20} color="#FFFFFF" />
                <Text style={styles.texteBoutonVide}>Nouvelle conversation</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        }
      />

      {/* Modale Nouvelle Conversation */}
      <Modal
        visible={modaleNouvelleConvVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModaleNouvelleConvVisible(false)}
      >
        <View style={styles.surCoucheModale}>
          <View style={styles.conteneurModale}>
            <View style={styles.enteteModale}>
              <Text style={styles.titreModale}>Nouvelle conversation</Text>
              <TouchableOpacity onPress={() => setModaleNouvelleConvVisible(false)}>
                <Text style={styles.boutonFermer}>✕</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.conteneurRecherche}>
              <View style={styles.barreRecherche}>
                <Ionicons name="search" size={20} color="#8F92A1" />
                <TextInput
                  style={styles.champRecherche}
                  placeholder="Rechercher un utilisateur..."
                  placeholderTextColor="#8F92A1"
                  value={rechercheTexte}
                  onChangeText={setRechercheTexte}
                  autoFocus
                />
                {rechercheTexte.length > 0 && (
                  <TouchableOpacity onPress={() => setRechercheTexte('')}>
                    <Ionicons name="close-circle" size={20} color="#8F92A1" />
                  </TouchableOpacity>
                )}
              </View>
            </View>

            <FlatList
              data={obtenirUtilisateursFiltres()}
              renderItem={renduUtilisateur}
              keyExtractor={(item) => item.id.toString()}
              showsVerticalScrollIndicator={false}
              ListEmptyComponent={
                <View style={styles.etatVideModale}>
                  <Ionicons name="person-outline" size={48} color="#8F92A1" />
                  <Text style={styles.texteVideModale}>
                    {rechercheTexte ? 'Aucun utilisateur trouvé' : 'Aucun utilisateur disponible'}
                  </Text>
                </View>
              }
            />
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
  boutonRetour: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F0F2FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  titre: {
    fontSize: 24,
    fontWeight: '800',
    color: '#1E1E2D',
    flex: 1,
    textAlign: 'center',
  },
  boutonNouveau: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F0F2FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  contenuListe: {
    flexGrow: 1,
    paddingTop: 12,
  },
  carteConversation: {
    flexDirection: 'row',
    padding: 16,
    marginHorizontal: 20,
    marginBottom: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
    position: 'relative',
  },
  texteAvatar: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '700',
  },
  indicateurActif: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#34C759',
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  infoConversation: {
    flex: 1,
    justifyContent: 'center',
  },
  enTeteConversation: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  nomUtilisateur: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1E1E2D',
  },
  tempsEcoule: {
    fontSize: 13,
    color: '#8F92A1',
    fontWeight: '500',
  },
  apercuMessage: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dernierMessage: {
    fontSize: 15,
    color: '#8F92A1',
    flex: 1,
    fontWeight: '500',
  },
  dernierMessageNonLu: {
    color: '#1E1E2D',
    fontWeight: '600',
  },
  badgeNonLu: {
    backgroundColor: '#FF6B9D',
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
    marginLeft: 10,
    shadowColor: '#FF6B9D',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  compteNonLu: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  etatVide: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 120,
    paddingHorizontal: 40,
  },
  conteneurIconeVide: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#F0F2FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  texteVide: {
    fontSize: 24,
    fontWeight: '800',
    color: '#1E1E2D',
    marginBottom: 12,
  },
  sousTexteVide: {
    fontSize: 16,
    color: '#8F92A1',
    textAlign: 'center',
    lineHeight: 24,
    fontWeight: '500',
    marginBottom: 32,
  },
  boutonVide: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 16,
    gap: 8,
    shadowColor: '#667eea',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  texteBoutonVide: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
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
    paddingBottom: 20,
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
  conteneurRecherche: {
    padding: 20,
    paddingBottom: 12,
  },
  barreRecherche: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FE',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
    borderWidth: 1,
    borderColor: '#E8EAED',
  },
  champRecherche: {
    flex: 1,
    fontSize: 15,
    color: '#1E1E2D',
    fontWeight: '500',
  },
  carteUtilisateur: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    marginHorizontal: 20,
    marginBottom: 8,
    backgroundColor: '#F8F9FE',
    borderRadius: 16,
  },
  avatarUtilisateur: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  texteAvatarUtilisateur: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
  },
  infoUtilisateur: {
    flex: 1,
  },
  enTeteUtilisateur: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  nomUtilisateurModale: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E1E2D',
  },
  badgeCoach: {
    backgroundColor: '#FFC371',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  texteBadgeCoach: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  bioUtilisateur: {
    fontSize: 13,
    color: '#8F92A1',
    fontWeight: '500',
  },
  etatVideModale: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  texteVideModale: {
    fontSize: 16,
    color: '#8F92A1',
    fontWeight: '500',
    marginTop: 12,
  },
});