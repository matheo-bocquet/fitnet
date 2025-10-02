import React, { useEffect, useState } from 'react';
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
} from 'react-native';
import db from '../../db/db';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import { useRouter } from 'expo-router';

type FeedScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Tabs'>;

interface Post {
  id: number;
  utilisateur_id: number;
  texte: string;
  media: string;
  date: string;
  pseudo?: string;
  email?: string;
  likes_count?: number;
  comments_count?: number;
  is_liked?: boolean;
  is_following?: boolean;
  tags?: string[];
}

interface Comment {
  id: number;
  publication_id: number;
  utilisateur_id: number;
  texte: string;
  date: string;
  pseudo?: string;
}

const CURRENT_USER_ID = 1;

export default function FeedScreen() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [commentModalVisible, setCommentModalVisible] = useState(false);
  const [selectedPost, setSelectedPost] = useState<Post | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const navigation = useNavigation<FeedScreenNavigationProp>();
  const router = useRouter();


  useEffect(() => {
    loadPosts();
  }, []);

  const loadPosts = () => {
    try {
      const result = db.getAllSync<Post>(`
        SELECT 
          p.*,
          u.pseudo,
          u.email,
          (SELECT COUNT(*) FROM likes WHERE publication_id = p.id) as likes_count,
          (SELECT COUNT(*) FROM commentaires WHERE publication_id = p.id) as comments_count,
          (SELECT COUNT(*) FROM likes WHERE publication_id = p.id AND utilisateur_id = ${CURRENT_USER_ID}) as is_liked,
          (SELECT COUNT(*) FROM abonnements WHERE utilisateur_id = ${CURRENT_USER_ID} AND abonne_id = p.utilisateur_id) as is_following
        FROM publications p
        LEFT JOIN utilisateurs u ON p.utilisateur_id = u.id
        ORDER BY p.date DESC
      `);

      // Récupérer les tags pour chaque publication
      const postsWithTags = result.map(post => {
        const tags = db.getAllSync<{ tag: string }>(`
          SELECT tag FROM tags_publication WHERE publication_id = ${post.id}
        `);
        return { ...post, tags: tags.map(t => t.tag) };
      });

      setPosts(postsWithTags);
    } catch (error) {
      console.error('Erreur lors du chargement des publications:', error);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadPosts();
    setRefreshing(false);
  };

  const handleLike = (postId: number, isLiked: boolean) => {
    try {
      if (isLiked) {
        // Unlike
        db.runSync(`DELETE FROM likes WHERE publication_id = ? AND utilisateur_id = ?`, [postId, CURRENT_USER_ID]);
      } else {
        // Like
        db.runSync(`INSERT INTO likes (publication_id, utilisateur_id) VALUES (?, ?)`, [postId, CURRENT_USER_ID]);
      }
      loadPosts();
    } catch (error) {
      console.error('Erreur lors du like:', error);
    }
  };

  const handleFollow = (userId: number, isFollowing: boolean) => {
    try {
      if (isFollowing) {
        // Unfollow
        db.runSync(`DELETE FROM abonnements WHERE utilisateur_id = ? AND abonne_id = ?`, [CURRENT_USER_ID, userId]);
      } else {
        // Follow
        db.runSync(`INSERT INTO abonnements (utilisateur_id, abonne_id) VALUES (?, ?)`, [CURRENT_USER_ID, userId]);
      }
      loadPosts();
    } catch (error) {
      console.error('Erreur lors du follow:', error);
    }
  };

  const openComments = (post: Post) => {
    setSelectedPost(post);
    loadComments(post.id);
    setCommentModalVisible(true);
  };

  const loadComments = (postId: number) => {
    try {
      const result = db.getAllSync<Comment>(`
        SELECT c.*, u.pseudo
        FROM commentaires c
        LEFT JOIN utilisateurs u ON c.utilisateur_id = u.id
        WHERE c.publication_id = ${postId}
        ORDER BY c.date DESC
      `);
      setComments(result);
    } catch (error) {
      console.error('Erreur lors du chargement des commentaires:', error);
    }
  };

  const addComment = () => {
    if (!newComment.trim() || !selectedPost) return;

    try {
      db.runSync(
        `INSERT INTO commentaires (publication_id, utilisateur_id, texte, date) VALUES (?, ?, ?, ?)`,
        [selectedPost.id, CURRENT_USER_ID, newComment, new Date().toISOString()]
      );
      setNewComment('');
      loadComments(selectedPost.id);
      loadPosts(); // Mettre à jour le compteur de commentaires
    } catch (error) {
      console.error('Erreur lors de l\'ajout du commentaire:', error);
    }
  };

  const handleReport = (postId: number) => {
    Alert.alert(
      'Signaler cette publication',
      'Choisissez une raison',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Contenu inapproprié',
          onPress: () => reportPost(postId, 'Contenu inapproprié'),
        },
        {
          text: 'Spam',
          onPress: () => reportPost(postId, 'Spam'),
        },
        {
          text: 'Harcèlement',
          onPress: () => reportPost(postId, 'Harcèlement'),
        },
      ]
    );
  };

  const reportPost = (postId: number, raison: string) => {
    try {
      db.runSync(
        `INSERT INTO signalements (utilisateur_id, publication_id, raison, date) VALUES (?, ?, ?, ?)`,
        [CURRENT_USER_ID, postId, raison, new Date().toISOString()]
      );
      Alert.alert('Merci', 'Le contenu a été signalé et sera examiné.');
    } catch (error) {
      console.error('Erreur lors du signalement:', error);
    }
  };

  const renderPost = ({ item }: { item: Post }) => (
    <View style={styles.postContainer}>
      {/* Header avec profil utilisateur */}
      <View style={styles.postHeader}>
        <View style={styles.userInfo}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{item.pseudo?.[0]?.toUpperCase()}</Text>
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
        <View style={styles.headerActions}>
          {item.utilisateur_id !== CURRENT_USER_ID && (
            <TouchableOpacity
              style={[styles.followBtn, item.is_following ? styles.followingBtn : null]}
              onPress={() => handleFollow(item.utilisateur_id, !!item.is_following)}
            >
              <Text style={[styles.followBtnText, item.is_following ? styles.followingBtnText : null]}>
                {item.is_following ? 'Abonné' : 'Suivre'}
              </Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={() => handleReport(item.id)} style={styles.reportBtn}>
            <Text style={styles.reportBtnText}>⋮</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Contenu du post */}
      <Text style={styles.postText}>{item.texte}</Text>

      {/* Tags */}
      {item.tags && item.tags.length > 0 && (
        <View style={styles.tagsContainer}>
          {item.tags.map((tag, index) => (
            <TouchableOpacity key={index} style={styles.tag}>
              <Text style={styles.tagText}>#{tag}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Media placeholder */}
      {item.media ? (
            <Image source={{ uri: item.media }} style={styles.mediaImage} />
            ) : null}

      {/* Actions (likes, commentaires) */}
      <View style={styles.actions}>
        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => handleLike(item.id, !!item.is_liked)}
        >
          <Text style={styles.actionIcon}>{item.is_liked ? '❤️' : '🤍'}</Text>
          <Text style={styles.actionText}>{item.likes_count || 0}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionBtn} onPress={() => openComments(item)}>
          <Text style={styles.actionIcon}>💬</Text>
          <Text style={styles.actionText}>{item.comments_count || 0}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionBtn}>
          <Text style={styles.actionIcon}>🔗</Text>
          <Text style={styles.actionText}>Partager</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Fil d'actualité</Text>
        <TouchableOpacity onPress={() => router.push('/screens/CreatePostScreen')}>
            <Text>+ Publier</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={posts}
        keyExtractor={(item) => item.id.toString()}
        renderItem={renderPost}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>🏃‍♂️</Text>
            <Text style={styles.emptyTitle}>Aucune publication</Text>
            <Text style={styles.emptySubtitle}>
              Commence à suivre des sportifs pour voir leurs entraînements !
            </Text>
          </View>
        }
      />

      {/* Modal des commentaires */}
      <Modal
        visible={commentModalVisible}
        animationType="slide"
        onRequestClose={() => setCommentModalVisible(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Commentaires</Text>
            <TouchableOpacity onPress={() => setCommentModalVisible(false)}>
              <Text style={styles.closeBtn}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.commentsList}>
            {comments.map((comment) => (
              <View key={comment.id} style={styles.commentItem}>
                <View style={styles.commentAvatar}>
                  <Text style={styles.commentAvatarText}>
                    {comment.pseudo?.[0]?.toUpperCase()}
                  </Text>
                </View>
                <View style={styles.commentContent}>
                  <Text style={styles.commentPseudo}>{comment.pseudo}</Text>
                  <Text style={styles.commentText}>{comment.texte}</Text>
                  <Text style={styles.commentDate}>
                    {new Date(comment.date).toLocaleDateString('fr-FR')}
                  </Text>
                </View>
              </View>
            ))}
          </ScrollView>

          <View style={styles.commentInputContainer}>
            <TextInput
              style={styles.commentInput}
              placeholder="Ajouter un commentaire..."
              value={newComment}
              onChangeText={setNewComment}
              multiline
            />
            <TouchableOpacity style={styles.sendBtn} onPress={addComment}>
              <Text style={styles.sendBtnText}>➤</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  newPostBtn: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 20,
  },
  newPostBtnText: {
    color: '#fff',
    fontWeight: '600',
  },
  postContainer: {
    backgroundColor: '#fff',
    marginBottom: 10,
    padding: 15,
  },
  postHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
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
  pseudo: {
    fontSize: 16,
    fontWeight: '600',
  },
  date: {
    fontSize: 12,
    color: '#999',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  followBtn: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 15,
    marginRight: 10,
  },
  followingBtn: {
    backgroundColor: '#e0e0e0',
  },
  followBtnText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  followingBtnText: {
    color: '#666',
  },
  reportBtn: {
    padding: 5,
  },
  reportBtnText: {
    fontSize: 20,
    color: '#999',
  },
  postText: {
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 12,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 12,
  },
  tag: {
    backgroundColor: '#e3f2fd',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 15,
    marginRight: 8,
    marginBottom: 5,
  },
  tagText: {
    color: '#007AFF',
    fontSize: 13,
    fontWeight: '500',
  },
  mediaPlaceholder: {
    height: 200,
    backgroundColor: '#f0f0f0',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  mediaText: {
    color: '#999',
    fontSize: 16,
  },
  actions: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    paddingTop: 12,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 20,
  },
  actionIcon: {
    fontSize: 18,
    marginRight: 5,
  },
  actionText: {
    fontSize: 14,
    color: '#666',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 100,
  },
  emptyText: {
    fontSize: 60,
    marginBottom: 20,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
    paddingHorizontal: 40,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  closeBtn: {
    fontSize: 24,
    color: '#999',
  },
  commentsList: {
    flex: 1,
  },
  commentItem: {
    flexDirection: 'row',
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  commentAvatar: {
    width: 35,
    height: 35,
    borderRadius: 17.5,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  commentAvatarText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  commentContent: {
    flex: 1,
  },
  commentPseudo: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 5,
  },
  commentText: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 5,
  },
  commentDate: {
    fontSize: 12,
    color: '#999',
  },
  commentInputContainer: {
    flexDirection: 'row',
    padding: 15,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
    alignItems: 'flex-end',
  },
  commentInput: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 10,
    marginRight: 10,
    maxHeight: 100,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendBtnText: {
    color: '#fff',
    fontSize: 18,
  },
  mediaImage: {
  width: '100%',
  height: 200,
  borderRadius: 10,
  marginBottom: 12,
  resizeMode: 'cover',
},
});