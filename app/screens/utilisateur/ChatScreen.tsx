import React, { useState, useEffect, useContext, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { AuthContext } from '../../contexts/AuthContext';
import db from '../../../db/db';

interface Message {
  id: number;
  conversation_id: number;
  expediteur_id: number;
  destinataire_id: number;
  contenu: string;
  date_envoi: string;
  lu: number;
}

export default function EcranChat() {
  const { user } = useContext(AuthContext);
  const router = useRouter();
  const { conversationId, otherUserId, otherUserPseudo } = useLocalSearchParams();
  const [messages, setMessages] = useState<Message[]>([]);
  const [nouveauMessage, setNouveauMessage] = useState('');
  const [idConversationActuelle, setIdConversationActuelle] = useState<number | null>(null);
  const flatListRef = useRef<FlatList>(null);

  const idConversationNombre = conversationId 
    ? (Array.isArray(conversationId) ? parseInt(conversationId[0]) : parseInt(conversationId as string))
    : null;
  
  const idAutreUtilisateurNombre = otherUserId
    ? (Array.isArray(otherUserId) ? parseInt(otherUserId[0]) : parseInt(otherUserId as string))
    : null;

  const pseudoAutreUtilisateur = Array.isArray(otherUserPseudo) ? otherUserPseudo[0] : otherUserPseudo as string;

  useEffect(() => {
    if (idConversationNombre) {
      setIdConversationActuelle(idConversationNombre);
      chargerMessages(idConversationNombre);
      marquerMessagesCommeLus(idConversationNombre);
    } else if (idAutreUtilisateurNombre) {
      trouverOuCreerConversation();
    }

    // Rafraîchir les messages toutes les 2 secondes
    const interval = setInterval(() => {
      if (idConversationActuelle) {
        chargerMessages(idConversationActuelle);
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [idConversationNombre, idAutreUtilisateurNombre, idConversationActuelle]);

  const trouverOuCreerConversation = async () => {
    if (!user?.id || !idAutreUtilisateurNombre) return;

    try {
      // Chercher une conversation existante
      const existante = db.getAllSync<{ id: number }>(`
        SELECT id FROM conversations 
        WHERE (utilisateur1_id = ${user.id} AND utilisateur2_id = ${idAutreUtilisateurNombre})
        OR (utilisateur1_id = ${idAutreUtilisateurNombre} AND utilisateur2_id = ${user.id})
      `);

      if (existante.length > 0) {
        setIdConversationActuelle(existante[0].id);
        chargerMessages(existante[0].id);
      } else {
        // Créer une nouvelle conversation
        const resultat = db.runSync(
          `INSERT INTO conversations (utilisateur1_id, utilisateur2_id, date_creation, derniere_activite)
           VALUES (?, ?, ?, ?)`,
          [user.id, idAutreUtilisateurNombre, new Date().toISOString(), new Date().toISOString()]
        );
        setIdConversationActuelle(resultat.lastInsertRowId as number);
        chargerMessages(resultat.lastInsertRowId as number);
      }
    } catch (erreur) {
      console.error('Erreur conversation:', erreur);
    }
  };

  const chargerMessages = (idConv: number) => {
    try {
      const resultat = db.getAllSync<Message>(`
        SELECT * FROM messages 
        WHERE conversation_id = ?
        ORDER BY date_envoi ASC
      `, [idConv]);
      setMessages(resultat);
      
      // Scroll vers le bas après chargement
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: false });
      }, 100);
    } catch (erreur) {
      console.error('Erreur chargement messages:', erreur);
    }
  };

  const marquerMessagesCommeLus = (idConv: number) => {
    if (!user?.id) return;

    try {
      db.runSync(
        `UPDATE messages SET lu = 1 
         WHERE conversation_id = ? AND destinataire_id = ? AND lu = 0`,
        [idConv, user.id]
      );
    } catch (erreur) {
      console.error('Erreur marquage messages lus:', erreur);
    }
  };

  const gererEnvoiMessage = () => {
    if (!nouveauMessage.trim() || !idConversationActuelle || !user?.id || !idAutreUtilisateurNombre) return;

    try {
      db.runSync(
        `INSERT INTO messages (conversation_id, expediteur_id, destinataire_id, contenu, date_envoi, lu)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [idConversationActuelle, user.id, idAutreUtilisateurNombre, nouveauMessage.trim(), new Date().toISOString(), 0]
      );

      // Mettre à jour la dernière activité de la conversation
      db.runSync(
        `UPDATE conversations SET derniere_activite = ? WHERE id = ?`,
        [new Date().toISOString(), idConversationActuelle]
      );

      setNouveauMessage('');
      chargerMessages(idConversationActuelle);

      // Scroller vers le bas
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    } catch (erreur) {
      console.error('Erreur envoi message:', erreur);
    }
  };

  const obtenirCouleurAvatar = (nom: string) => {
    const couleurs = ['#FF6B9D', '#C471ED', '#12D8FA', '#FFC371', '#FA709A', '#4FACFE'];
    const index = nom.charCodeAt(0) % couleurs.length;
    return couleurs[index];
  };

  const afficherDateSeparateur = (index: number) => {
    if (index === 0) return true;
    
    const messageActuel = new Date(messages[index].date_envoi);
    const messagePrecedent = new Date(messages[index - 1].date_envoi);
    
    return messageActuel.toDateString() !== messagePrecedent.toDateString();
  };

  const formaterDateSeparateur = (dateStr: string) => {
    const date = new Date(dateStr);
    const aujourdhui = new Date();
    const hier = new Date(aujourdhui);
    hier.setDate(hier.getDate() - 1);

    if (date.toDateString() === aujourdhui.toDateString()) {
      return "Aujourd'hui";
    } else if (date.toDateString() === hier.toDateString()) {
      return "Hier";
    } else {
      return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
    }
  };

  const renduMessage = ({ item, index }: { item: Message; index: number }) => {
    const estMonMessage = item.expediteur_id === user?.id;
    const afficherSeparateur = afficherDateSeparateur(index);
    
    return (
      <>
        {afficherSeparateur && (
          <View style={styles.separateurDate}>
            <View style={styles.ligneSeparateur} />
            <Text style={styles.texteSeparateur}>{formaterDateSeparateur(item.date_envoi)}</Text>
            <View style={styles.ligneSeparateur} />
          </View>
        )}
        
        <View style={[styles.conteneurMessage, estMonMessage ? styles.conteneurMessageMoi : styles.conteneurMessageAutre]}>
          {!estMonMessage && (
            <View style={[styles.avatarMini, { backgroundColor: obtenirCouleurAvatar(pseudoAutreUtilisateur) }]}>
              <Text style={styles.texteAvatarMini}>
                {pseudoAutreUtilisateur?.[0]?.toUpperCase() || '?'}
              </Text>
            </View>
          )}
          
          <View style={[styles.bulleMessage, estMonMessage ? styles.bulleMessageMoi : styles.bulleMessageAutre]}>
            <Text style={[styles.texteMessage, estMonMessage ? styles.texteMessageMoi : styles.texteMessageAutre]}>
              {item.contenu}
            </Text>
            <Text style={[styles.heureMessage, estMonMessage ? styles.heureMessageMoi : styles.heureMessageAutre]}>
              {new Date(item.date_envoi).toLocaleTimeString('fr-FR', {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </Text>
          </View>

          {estMonMessage && (
            <View style={[styles.avatarMini, { backgroundColor: obtenirCouleurAvatar(user?.pseudo || 'U') }]}>
              <Text style={styles.texteAvatarMini}>
                {user?.pseudo?.[0]?.toUpperCase() || 'U'}
              </Text>
            </View>
          )}
        </View>
      </>
    );
  };

  return (
    <SafeAreaView style={styles.conteneur}>
      <KeyboardAvoidingView
        style={styles.conteneur}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
      >
        {/* En-tête */}
        <View style={styles.enTete}>
          <TouchableOpacity 
            style={styles.boutonRetour}
            onPress={() => router.back()}
          >
            <Text style={styles.iconeRetour}>←</Text>
          </TouchableOpacity>
          
          <View style={styles.centreEnTete}>
            <View style={[styles.avatar, { backgroundColor: obtenirCouleurAvatar(pseudoAutreUtilisateur) }]}>
              <Text style={styles.texteAvatar}>
                {pseudoAutreUtilisateur?.[0]?.toUpperCase() || '?'}
              </Text>
            </View>
            <View>
              <Text style={styles.nomUtilisateur}>{pseudoAutreUtilisateur || 'Conversation'}</Text>
              <Text style={styles.statutEnLigne}>En ligne</Text>
            </View>
          </View>

          <View style={styles.espaceurDroit} />
        </View>

        {/* Liste des messages */}
        <FlatList
          ref={flatListRef}
          data={messages}
          renderItem={renduMessage}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={styles.listeMessages}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
          ListEmptyComponent={
            <View style={styles.etatVide}>
              <View style={styles.conteneurIconeVide}>
                <Text style={styles.iconeVide}>💬</Text>
              </View>
              <Text style={styles.texteVide}>Aucun message</Text>
              <Text style={styles.sousTexteVide}>Commence la conversation</Text>
            </View>
          }
        />

        {/* Zone de saisie */}
        <View style={styles.conteneurSaisie}>
          <TextInput
            style={styles.champSaisie}
            placeholder="Message..."
            placeholderTextColor="#8F92A1"
            value={nouveauMessage}
            onChangeText={setNouveauMessage}
            multiline
            maxLength={500}
          />
          <TouchableOpacity
            style={[styles.boutonEnvoyer, !nouveauMessage.trim() && styles.boutonEnvoyerDesactive]}
            onPress={gererEnvoiMessage}
            disabled={!nouveauMessage.trim()}
            activeOpacity={0.7}
          >
            <Text style={styles.texteBoutonEnvoyer}>➤</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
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
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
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
  iconeRetour: {
    fontSize: 24,
    color: '#5B67CA',
    fontWeight: '600',
  },
  centreEnTete: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 12,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  texteAvatar: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
  },
  nomUtilisateur: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1E1E2D',
    marginBottom: 2,
  },
  statutEnLigne: {
    fontSize: 13,
    color: '#34C759',
    fontWeight: '500',
  },
  espaceurDroit: {
    width: 44,
  },
  listeMessages: {
    padding: 20,
    flexGrow: 1,
  },
  separateurDate: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 20,
  },
  ligneSeparateur: {
    flex: 1,
    height: 1,
    backgroundColor: '#E8EAED',
  },
  texteSeparateur: {
    fontSize: 13,
    color: '#8F92A1',
    fontWeight: '600',
    marginHorizontal: 12,
    paddingHorizontal: 12,
    paddingVertical: 4,
    backgroundColor: '#F0F2FF',
    borderRadius: 12,
  },
  conteneurMessage: {
    flexDirection: 'row',
    marginBottom: 12,
    maxWidth: '80%',
    alignItems: 'flex-end',
  },
  conteneurMessageMoi: {
    alignSelf: 'flex-end',
  },
  conteneurMessageAutre: {
    alignSelf: 'flex-start',
  },
  avatarMini: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  texteAvatarMini: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  bulleMessage: {
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginHorizontal: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  bulleMessageMoi: {
    backgroundColor: '#5B67CA',
    borderBottomRightRadius: 4,
  },
  bulleMessageAutre: {
    backgroundColor: '#FFFFFF',
    borderBottomLeftRadius: 4,
  },
  texteMessage: {
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 4,
    fontWeight: '500',
  },
  texteMessageMoi: {
    color: '#FFFFFF',
  },
  texteMessageAutre: {
    color: '#1E1E2D',
  },
  heureMessage: {
    fontSize: 11,
    fontWeight: '500',
  },
  heureMessageMoi: {
    color: 'rgba(255, 255, 255, 0.8)',
    textAlign: 'right',
  },
  heureMessageAutre: {
    color: '#8F92A1',
  },
  conteneurSaisie: {
    flexDirection: 'row',
    padding: 16,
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
  champSaisie: {
    flex: 1,
    backgroundColor: '#F8F9FE',
    borderRadius: 24,
    paddingHorizontal: 20,
    paddingVertical: 12,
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
    backgroundColor: '#5B67CA',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#5B67CA',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  boutonEnvoyerDesactive: {
    backgroundColor: '#E8EAED',
    shadowOpacity: 0,
  },
  texteBoutonEnvoyer: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '600',
  },
  etatVide: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 100,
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
  iconeVide: {
    fontSize: 56,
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
    fontWeight: '500',
  },
});