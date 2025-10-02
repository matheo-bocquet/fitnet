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
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { AuthContext } from '../contexts/AuthContext';
import db from '../../db/db';

interface Message {
  id: number;
  conversation_id: number;
  expediteur_id: number;
  destinataire_id: number;
  contenu: string;
  date_envoi: string;
  lu: number;
}

export default function ChatScreen() {
  const { user } = useContext(AuthContext);
  const router = useRouter();
  const { conversationId, otherUserId, otherUserPseudo } = useLocalSearchParams();
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [currentConversationId, setCurrentConversationId] = useState<number | null>(null);
  const flatListRef = useRef<FlatList>(null);

  const conversationIdNumber = conversationId 
    ? (Array.isArray(conversationId) ? parseInt(conversationId[0]) : parseInt(conversationId as string))
    : null;
  
  const otherUserIdNumber = otherUserId
    ? (Array.isArray(otherUserId) ? parseInt(otherUserId[0]) : parseInt(otherUserId as string))
    : null;

  const otherUserPseudoString = Array.isArray(otherUserPseudo) ? otherUserPseudo[0] : otherUserPseudo as string;

  useEffect(() => {
    if (conversationIdNumber) {
      setCurrentConversationId(conversationIdNumber);
      loadMessages(conversationIdNumber);
      markMessagesAsRead(conversationIdNumber);
    } else if (otherUserIdNumber) {
      findOrCreateConversation();
    }

    // Rafraîchir les messages toutes les 2 secondes
    const interval = setInterval(() => {
      if (currentConversationId) {
        loadMessages(currentConversationId);
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [conversationIdNumber, otherUserIdNumber, currentConversationId]);

  const findOrCreateConversation = async () => {
    if (!user?.id || !otherUserIdNumber) return;

    try {
      // Chercher une conversation existante
      const existing = db.getAllSync<{ id: number }>(`
        SELECT id FROM conversations 
        WHERE (utilisateur1_id = ${user.id} AND utilisateur2_id = ${otherUserIdNumber})
        OR (utilisateur1_id = ${otherUserIdNumber} AND utilisateur2_id = ${user.id})
      `);

      if (existing.length > 0) {
        setCurrentConversationId(existing[0].id);
        loadMessages(existing[0].id);
      } else {
        // Créer une nouvelle conversation
        const result = db.runSync(
          `INSERT INTO conversations (utilisateur1_id, utilisateur2_id, date_creation, derniere_activite)
           VALUES (?, ?, ?, ?)`,
          [user.id, otherUserIdNumber, new Date().toISOString(), new Date().toISOString()]
        );
        setCurrentConversationId(result.lastInsertRowId as number);
        loadMessages(result.lastInsertRowId as number);
      }
    } catch (error) {
      console.error('Erreur conversation:', error);
    }
  };

  const loadMessages = (convId: number) => {
    try {
      const result = db.getAllSync<Message>(`
        SELECT * FROM messages 
        WHERE conversation_id = ?
        ORDER BY date_envoi ASC
      `, [convId]);
      setMessages(result);
    } catch (error) {
      console.error('Erreur chargement messages:', error);
    }
  };

  const markMessagesAsRead = (convId: number) => {
    if (!user?.id) return;

    try {
      db.runSync(
        `UPDATE messages SET lu = 1 
         WHERE conversation_id = ? AND destinataire_id = ? AND lu = 0`,
        [convId, user.id]
      );
    } catch (error) {
      console.error('Erreur marquage messages lus:', error);
    }
  };

  const handleSendMessage = () => {
    if (!newMessage.trim() || !currentConversationId || !user?.id || !otherUserIdNumber) return;

    try {
      db.runSync(
        `INSERT INTO messages (conversation_id, expediteur_id, destinataire_id, contenu, date_envoi, lu)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [currentConversationId, user.id, otherUserIdNumber, newMessage.trim(), new Date().toISOString(), 0]
      );

      // Mettre à jour la dernière activité de la conversation
      db.runSync(
        `UPDATE conversations SET derniere_activite = ? WHERE id = ?`,
        [new Date().toISOString(), currentConversationId]
      );

      setNewMessage('');
      loadMessages(currentConversationId);

      // Scroller vers le bas
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    } catch (error) {
      console.error('Erreur envoi message:', error);
    }
  };

  const renderMessage = ({ item }: { item: Message }) => {
    const isMyMessage = item.expediteur_id === user?.id;
    
    return (
      <View
        style={[
          styles.messageContainer,
          isMyMessage ? styles.myMessageContainer : styles.otherMessageContainer,
        ]}
      >
        <View
          style={[
            styles.messageBubble,
            isMyMessage ? styles.myMessageBubble : styles.otherMessageBubble,
          ]}
        >
          <Text
            style={[
              styles.messageText,
              isMyMessage ? styles.myMessageText : styles.otherMessageText,
            ]}
          >
            {item.contenu}
          </Text>
          <Text
            style={[
              styles.messageTime,
              isMyMessage ? styles.myMessageTime : styles.otherMessageTime,
            ]}
          >
            {new Date(item.date_envoi).toLocaleTimeString('fr-FR', {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {otherUserPseudoString ? otherUserPseudoString[0].toUpperCase() : '?'}
          </Text>
        </View>
        <Text style={styles.headerTitle}>{otherUserPseudoString || 'Conversation'}</Text>
        <View style={{ width: 40 }} />
      </View>

      <FlatList
        ref={flatListRef}
        data={messages}
        renderItem={renderMessage}
        keyExtractor={(item) => item.id.toString()}
        contentContainerStyle={styles.messagesList}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>💬</Text>
            <Text style={styles.emptyText}>Aucun message</Text>
            <Text style={styles.emptySubtext}>Commencez la conversation</Text>
          </View>
        }
      />

      <View style={styles.inputContainer}>
        <TextInput
          style={styles.input}
          placeholder="Écrivez un message..."
          placeholderTextColor="#666"
          value={newMessage}
          onChangeText={setNewMessage}
          multiline
          maxLength={500}
        />
        <TouchableOpacity
          style={[styles.sendButton, !newMessage.trim() && styles.sendButtonDisabled]}
          onPress={handleSendMessage}
          disabled={!newMessage.trim()}
        >
          <Text style={styles.sendButtonText}>➤</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1a1a1a',
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
  },
  backIcon: {
    fontSize: 28,
    color: '#fff',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  avatarText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  headerTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
  },
  messagesList: {
    padding: 15,
    flexGrow: 1,
  },
  messageContainer: {
    marginBottom: 12,
    maxWidth: '75%',
  },
  myMessageContainer: {
    alignSelf: 'flex-end',
  },
  otherMessageContainer: {
    alignSelf: 'flex-start',
  },
  messageBubble: {
    borderRadius: 18,
    paddingHorizontal: 15,
    paddingVertical: 10,
  },
  myMessageBubble: {
    backgroundColor: '#007AFF',
    borderBottomRightRadius: 4,
  },
  otherMessageBubble: {
    backgroundColor: '#1a1a1a',
    borderBottomLeftRadius: 4,
  },
  messageText: {
    fontSize: 16,
    lineHeight: 22,
    marginBottom: 4,
  },
  myMessageText: {
    color: '#fff',
  },
  otherMessageText: {
    color: '#fff',
  },
  messageTime: {
    fontSize: 11,
  },
  myMessageTime: {
    color: 'rgba(255,255,255,0.7)',
    textAlign: 'right',
  },
  otherMessageTime: {
    color: '#666',
  },
  inputContainer: {
    flexDirection: 'row',
    padding: 15,
    borderTopWidth: 1,
    borderTopColor: '#1a1a1a',
    alignItems: 'flex-end',
  },
  input: {
    flex: 1,
    backgroundColor: '#1a1a1a',
    borderRadius: 22,
    paddingHorizontal: 18,
    paddingVertical: 10,
    color: '#fff',
    fontSize: 16,
    maxHeight: 100,
    marginRight: 10,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonDisabled: {
    backgroundColor: '#2a2a2a',
  },
  sendButtonText: {
    color: '#fff',
    fontSize: 20,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 100,
  },
  emptyIcon: {
    fontSize: 70,
    marginBottom: 20,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 15,
    color: '#666',
  },
});