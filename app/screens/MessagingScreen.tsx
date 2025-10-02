import React, { useState, useEffect, useContext } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
} from 'react-native';
import { useRouter } from 'expo-router';
import { AuthContext } from '../contexts/AuthContext';
import db from '../../db/db';

interface Conversation {
  id: number;
  autre_utilisateur_id: number;
  autre_utilisateur_pseudo: string;
  dernier_message: string;
  date_dernier_message: string;
  messages_non_lus: number;
}

export default function MessagingScreen() {
  const { user } = useContext(AuthContext);
  const router = useRouter();
  const [conversations, setConversations] = useState<Conversation[]>([]);

  useEffect(() => {
    if (user) {
      loadConversations();
      
      // Rafraîchir toutes les 3 secondes
      const interval = setInterval(loadConversations, 3000);
      return () => clearInterval(interval);
    }
  }, [user]);

  const loadConversations = () => {
    if (!user?.id) return;

    try {
      // Récupérer toutes les conversations où l'utilisateur est impliqué
      const result = db.getAllSync<any>(`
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

      setConversations(result);
    } catch (error) {
      console.error('Erreur chargement conversations:', error);
    }
  };

  const handleOpenConversation = (conversation: Conversation) => {
    router.push(`/screens/ChatScreen?conversationId=${conversation.id}&otherUserId=${conversation.autre_utilisateur_id}&otherUserPseudo=${conversation.autre_utilisateur_pseudo}`);
  };

  const getTimeAgo = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'À l\'instant';
    if (diffMins < 60) return `${diffMins}m`;
    if (diffHours < 24) return `${diffHours}h`;
    if (diffDays < 7) return `${diffDays}j`;
    return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  };

  const renderConversation = ({ item }: { item: Conversation }) => (
    <TouchableOpacity
      style={styles.conversationCard}
      onPress={() => handleOpenConversation(item)}
    >
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>
          {item.autre_utilisateur_pseudo[0].toUpperCase()}
        </Text>
      </View>

      <View style={styles.conversationInfo}>
        <View style={styles.conversationHeader}>
          <Text style={styles.userName}>{item.autre_utilisateur_pseudo}</Text>
          <Text style={styles.timeAgo}>
            {item.date_dernier_message ? getTimeAgo(item.date_dernier_message) : ''}
          </Text>
        </View>
        <View style={styles.messagePreview}>
          <Text
            style={[
              styles.lastMessage,
              item.messages_non_lus > 0 && styles.lastMessageUnread,
            ]}
            numberOfLines={1}
          >
            {item.dernier_message || 'Aucun message'}
          </Text>
          {item.messages_non_lus > 0 && (
            <View style={styles.unreadBadge}>
              <Text style={styles.unreadCount}>{item.messages_non_lus}</Text>
            </View>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Messages</Text>
      </View>

      <FlatList
        data={conversations}
        renderItem={renderConversation}
        keyExtractor={(item) => item.id.toString()}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>💬</Text>
            <Text style={styles.emptyText}>Aucune conversation</Text>
            <Text style={styles.emptySubtext}>
              Commencez à discuter depuis un profil utilisateur
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  header: {
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#1a1a1a',
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#fff',
  },
  listContent: {
    flexGrow: 1,
  },
  conversationCard: {
    flexDirection: 'row',
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#1a1a1a',
  },
  avatar: {
    width: 55,
    height: 55,
    borderRadius: 27.5,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: {
    color: '#fff',
    fontSize: 22,
    fontWeight: 'bold',
  },
  conversationInfo: {
    flex: 1,
  },
  conversationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
  },
  userName: {
    fontSize: 17,
    fontWeight: '600',
    color: '#fff',
  },
  timeAgo: {
    fontSize: 13,
    color: '#666',
  },
  messagePreview: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  lastMessage: {
    fontSize: 15,
    color: '#999',
    flex: 1,
  },
  lastMessageUnread: {
    color: '#fff',
    fontWeight: '500',
  },
  unreadBadge: {
    backgroundColor: '#007AFF',
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
    marginLeft: 8,
  },
  unreadCount: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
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
    textAlign: 'center',
    paddingHorizontal: 40,
  },
});