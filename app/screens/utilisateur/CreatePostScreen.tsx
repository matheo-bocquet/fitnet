import React, { useState, useContext } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  ScrollView,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  StatusBar,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { AuthContext } from '../../contexts/AuthContext';
import db from '../../../db/db';
import * as ImagePicker from 'expo-image-picker';

const SPORTS_LIST = [
  'Course',
  'Musculation',
  'Cyclisme',
  'Natation',
  'Yoga',
  'Boxe',
  'CrossFit',
  'Escalade',
  'Autre',
];

const TAGS_SUGGESTIONS = [
  'muscu',
  'course',
  'cardio',
  'jambes',
  'bras',
  'dos',
  'pectoraux',
  'abdos',
  'velo',
  'natation',
  'yoga',
  'hiit',
  'endurance',
  'force',
  'souplesse',
];

interface CreatePostScreenProps {
  navigation?: any;
  onPostCreated?: () => void;
}

export default function CreatePostScreen({ navigation, onPostCreated }: CreatePostScreenProps) {
  const { user } = useContext(AuthContext);
  const [texte, setTexte] = useState('');
  const [selectedSport, setSelectedSport] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [customTag, setCustomTag] = useState('');
  const [hasMedia, setHasMedia] = useState(false);
  const [mediaUri, setMediaUri] = useState<string>('');
  const [isPublishing, setIsPublishing] = useState(false);
  
  // Statistiques
  const [showStats, setShowStats] = useState(false);
  const [distance, setDistance] = useState('');
  const [duree, setDuree] = useState('');
  const [poids, setPoids] = useState('');
  const [repetitions, setRepetitions] = useState('');

  // Vérification de l'authentification
  if (!user) {
    Alert.alert('Erreur', 'Vous devez être connecté pour publier');
    navigation?.goBack();
    return null;
  }

  const addTag = (tag: string) => {
    const cleanTag = tag.trim().toLowerCase().replace('#', '');
    if (cleanTag && !tags.includes(cleanTag) && tags.length < 10) {
      setTags([...tags, cleanTag]);
      setCustomTag('');
    }
  };

  const removeTag = (tagToRemove: string) => {
    setTags(tags.filter(tag => tag !== tagToRemove));
  };

  const handleMediaPicker = async () => {
    const cameraPermission = await ImagePicker.requestCameraPermissionsAsync();
    const galleryPermission = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (cameraPermission.status !== 'granted' || galleryPermission.status !== 'granted') {
      Alert.alert('Permission requise', 'Veuillez autoriser l\'accès à la caméra et à la galerie.');
      return;
    }

    Alert.alert(
      'Ajouter un média',
      'Choisir une source',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: '📷 Prendre une photo',
          onPress: async () => {
            try {
              const result = await ImagePicker.launchCameraAsync({
                allowsEditing: true,
                quality: 0.8,
                aspect: [4, 3],
              });
              if (!result.canceled) {
                setMediaUri(result.assets[0].uri);
                setHasMedia(true);
              }
            } catch (error) {
              console.error('Erreur photo:', error);
              Alert.alert('Erreur', 'Impossible de prendre la photo.');
            }
          },
        },
        {
          text: '🖼️ Galerie',
          onPress: async () => {
            try {
              const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ImagePicker.MediaTypeOptions.Images,
                allowsEditing: true,
                quality: 0.8,
                aspect: [4, 3],
              });
              if (!result.canceled) {
                setMediaUri(result.assets[0].uri);
                setHasMedia(true);
              }
            } catch (error) {
              console.error('Erreur galerie:', error);
              Alert.alert('Erreur', 'Impossible de sélectionner l image.');
            }
          },
        },
      ],
      { cancelable: true }
    );
  };

  const validatePost = (): boolean => {
    if (!texte.trim()) {
      Alert.alert('Erreur', 'Veuillez écrire un texte pour votre publication');
      return false;
    }
    if (texte.trim().length < 10) {
      Alert.alert('Erreur', 'Votre publication doit contenir au moins 10 caractères');
      return false;
    }
    return true;
  };

  const handlePublish = async () => {
    if (!validatePost()) return;
    if (isPublishing) return;

    setIsPublishing(true);

    try {
      // Insérer la publication
      const result = db.runSync(
        `INSERT INTO publications (utilisateur_id, texte, media, date)
         VALUES (?, ?, ?, ?)`,
        [user.id, texte.trim(), mediaUri || '', new Date().toISOString()]
      );

      const publicationId = result.lastInsertRowId;

      // Insérer les tags
      if (tags.length > 0) {
        tags.forEach(tag => {
          db.runSync(
            `INSERT INTO tags_publication (publication_id, tag) VALUES (?, ?)`,
            [publicationId, tag]
          );
        });
      }

      // Insérer le sport si sélectionné
      if (selectedSport) {
        db.runSync(
          `INSERT INTO tags_publication (publication_id, tag) VALUES (?, ?)`,
          [publicationId, selectedSport.toLowerCase()]
        );
      }

      // Insérer les statistiques si renseignées
      if (showStats && (distance || duree || poids || repetitions)) {
        db.runSync(
          `INSERT INTO statistiques (utilisateur_id, date, distance, duree, poids, repetitions)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            user.id,
            new Date().toISOString(),
            distance ? parseFloat(distance) : null,
            duree ? parseInt(duree) : null,
            poids ? parseFloat(poids) : null,
            repetitions ? parseInt(repetitions) : null,
          ]
        );
      }

      Alert.alert('✅ Publié !', 'Votre publication a été partagée avec succès', [
        {
          text: 'OK',
          onPress: () => {
            // Réinitialiser le formulaire
            resetForm();
            
            // Callback ou navigation
            if (onPostCreated) {
              onPostCreated();
            }
            if (navigation) {
              navigation.goBack();
            }
          },
        },
      ]);
    } catch (error) {
      console.error('Erreur lors de la publication:', error);
      Alert.alert('Erreur', 'Impossible de publier. Veuillez réessayer.');
    } finally {
      setIsPublishing(false);
    }
  };

  const resetForm = () => {
    setTexte('');
    setTags([]);
    setSelectedSport('');
    setHasMedia(false);
    setMediaUri('');
    setShowStats(false);
    setDistance('');
    setDuree('');
    setPoids('');
    setRepetitions('');
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#F8F9FE" />
      
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity 
            onPress={() => navigation?.goBack()} 
            style={styles.headerButton}
            disabled={isPublishing}
          >
            <Ionicons name="close" size={26} color="#8F92A1" />
          </TouchableOpacity>
          <Text style={styles.title}>Nouvelle publication</Text>
          <TouchableOpacity 
            onPress={handlePublish} 
            style={[styles.publishButton, isPublishing && styles.publishButtonDisabled]}
            disabled={isPublishing}
          >
            {isPublishing ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <LinearGradient
                colors={['#FF6B9D', '#C471ED']}
                style={styles.publishGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              >
                <Text style={styles.publishBtnText}>Publier</Text>
              </LinearGradient>
            )}
          </TouchableOpacity>
        </View>

        <ScrollView 
          style={styles.content} 
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* User Info */}
          <View style={styles.userSection}>
            <View style={[styles.userAvatar, { backgroundColor: getAvatarColor(user.pseudo) }]}>
              <Text style={styles.userAvatarText}>{user.pseudo?.[0]?.toUpperCase()}</Text>
            </View>
            <View>
              <Text style={styles.userName}>{user.pseudo}</Text>
              <Text style={styles.userRole}>
                {user.role === 'admin' ? '👑 Admin' : user.role === 'coach' ? '💪 Coach' : '🏃 Membre'}
              </Text>
            </View>
          </View>

          {/* Zone de texte principale */}
          <View style={styles.section}>
            <TextInput
              style={styles.textInput}
              placeholder="Raconte ton entraînement... 💪"
              placeholderTextColor="#8F92A1"
              multiline
              value={texte}
              onChangeText={setTexte}
              maxLength={500}
              editable={!isPublishing}
            />
            <View style={styles.charCountContainer}>
              <Text style={[
                styles.charCount,
                texte.length > 450 && styles.charCountWarning,
                texte.length === 500 && styles.charCountDanger
              ]}>
                {texte.length}/500
              </Text>
            </View>
          </View>

          {/* Sélection du sport */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              <Ionicons name="fitness" size={18} color="#1E1E2D" /> Sport pratiqué
            </Text>
            <ScrollView 
              horizontal 
              showsHorizontalScrollIndicator={false} 
              style={styles.sportsList}
            >
              {SPORTS_LIST.map(sport => (
                <TouchableOpacity
                  key={sport}
                  style={[
                    styles.sportChip,
                    selectedSport === sport && styles.sportChipSelected,
                  ]}
                  onPress={() => setSelectedSport(sport)}
                  disabled={isPublishing}
                >
                  <Text
                    style={[
                      styles.sportChipText,
                      selectedSport === sport && styles.sportChipTextSelected,
                    ]}
                  >
                    {sport}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {/* Tags */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              <Ionicons name="pricetags" size={18} color="#1E1E2D" /> Tags {tags.length > 0 && `(${tags.length}/10)`}
            </Text>
            
            {/* Tags sélectionnés */}
            {tags.length > 0 && (
              <View style={styles.selectedTags}>
                {tags.map(tag => (
                  <TouchableOpacity
                    key={tag}
                    style={styles.selectedTag}
                    onPress={() => removeTag(tag)}
                    disabled={isPublishing}
                  >
                    <Text style={styles.selectedTagText}>#{tag}</Text>
                    <Ionicons name="close-circle" size={16} color="#FFFFFF" style={styles.removeTagIcon} />
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {/* Input pour tag personnalisé */}
            {tags.length < 10 && (
              <View style={styles.tagInputContainer}>
                <Ionicons name="add-circle-outline" size={20} color="#8F92A1" style={styles.tagInputIcon} />
                <TextInput
                  style={styles.tagInput}
                  placeholder="Ajouter un tag personnalisé..."
                  placeholderTextColor="#8F92A1"
                  value={customTag}
                  onChangeText={setCustomTag}
                  onSubmitEditing={() => addTag(customTag)}
                  returnKeyType="done"
                  editable={!isPublishing}
                />
                {customTag.length > 0 && (
                  <TouchableOpacity
                    style={styles.addTagBtn}
                    onPress={() => addTag(customTag)}
                    disabled={isPublishing}
                  >
                    <Ionicons name="checkmark" size={20} color="#FFFFFF" />
                  </TouchableOpacity>
                )}
              </View>
            )}

            {/* Suggestions de tags */}
            {tags.length < 10 && (
              <>
                <Text style={styles.suggestionsLabel}>Suggestions populaires :</Text>
                <ScrollView 
                  horizontal 
                  showsHorizontalScrollIndicator={false} 
                  style={styles.tagsList}
                >
                  {TAGS_SUGGESTIONS.map(tag => (
                    <TouchableOpacity
                      key={tag}
                      style={[
                        styles.tagChip,
                        tags.includes(tag) && styles.tagChipDisabled,
                      ]}
                      onPress={() => addTag(tag)}
                      disabled={tags.includes(tag) || tags.length >= 10 || isPublishing}
                    >
                      <Text
                        style={[
                          styles.tagChipText,
                          tags.includes(tag) && styles.tagChipTextDisabled,
                        ]}
                      >
                        #{tag}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </>
            )}
          </View>

          {/* Média */}
          <View style={styles.section}>
            <TouchableOpacity 
              style={[styles.mediaBtn, hasMedia && styles.mediaBtnActive]} 
              onPress={handleMediaPicker}
              disabled={isPublishing}
            >
              <View style={styles.mediaBtnContent}>
                <View style={[styles.mediaBtnIcon, hasMedia && styles.mediaBtnIconActive]}>
                  <Ionicons 
                    name={hasMedia ? "checkmark-circle" : "camera"} 
                    size={24} 
                    color={hasMedia ? "#34C759" : "#8F92A1"} 
                  />
                </View>
                <View style={styles.mediaBtnTextContainer}>
                  <Text style={[styles.mediaBtnText, hasMedia && styles.mediaBtnTextActive]}>
                    {hasMedia ? 'Média ajouté ✓' : 'Ajouter une photo/vidéo'}
                  </Text>
                  {hasMedia && (
                    <Text style={styles.mediaBtnSubtext}>Appuyez pour changer</Text>
                  )}
                </View>
              </View>
              {!hasMedia && (
                <Ionicons name="chevron-forward" size={20} color="#8F92A1" />
              )}
            </TouchableOpacity>
          </View>

          {/* Statistiques */}
          <View style={styles.section}>
            <TouchableOpacity
              style={styles.statsToggle}
              onPress={() => setShowStats(!showStats)}
              disabled={isPublishing}
            >
              <View style={styles.statsToggleLeft}>
                <View style={[styles.statsToggleIcon, showStats && styles.statsToggleIconActive]}>
                  <Ionicons 
                    name="bar-chart" 
                    size={20} 
                    color={showStats ? "#FFFFFF" : "#8F92A1"} 
                  />
                </View>
                <Text style={styles.statsToggleText}>Ajouter des statistiques</Text>
              </View>
              <Ionicons 
                name={showStats ? "chevron-up" : "chevron-down"} 
                size={20} 
                color="#8F92A1" 
              />
            </TouchableOpacity>

            {showStats && (
              <View style={styles.statsContainer}>
                <View style={styles.statRow}>
                  <View style={styles.statInput}>
                    <View style={styles.statLabelContainer}>
                      <Ionicons name="navigate" size={14} color="#8F92A1" />
                      <Text style={styles.statLabel}>Distance (km)</Text>
                    </View>
                    <TextInput
                      style={styles.statField}
                      placeholder="0.0"
                      placeholderTextColor="#C7C9D9"
                      keyboardType="decimal-pad"
                      value={distance}
                      onChangeText={setDistance}
                      editable={!isPublishing}
                    />
                  </View>
                  <View style={styles.statInput}>
                    <View style={styles.statLabelContainer}>
                      <Ionicons name="time" size={14} color="#8F92A1" />
                      <Text style={styles.statLabel}>Durée (min)</Text>
                    </View>
                    <TextInput
                      style={styles.statField}
                      placeholder="0"
                      placeholderTextColor="#C7C9D9"
                      keyboardType="number-pad"
                      value={duree}
                      onChangeText={setDuree}
                      editable={!isPublishing}
                    />
                  </View>
                </View>

                <View style={styles.statRow}>
                  <View style={styles.statInput}>
                    <View style={styles.statLabelContainer}>
                      <Ionicons name="barbell" size={14} color="#8F92A1" />
                      <Text style={styles.statLabel}>Poids (kg)</Text>
                    </View>
                    <TextInput
                      style={styles.statField}
                      placeholder="0.0"
                      placeholderTextColor="#C7C9D9"
                      keyboardType="decimal-pad"
                      value={poids}
                      onChangeText={setPoids}
                      editable={!isPublishing}
                    />
                  </View>
                  <View style={styles.statInput}>
                    <View style={styles.statLabelContainer}>
                      <Ionicons name="repeat" size={14} color="#8F92A1" />
                      <Text style={styles.statLabel}>Répétitions</Text>
                    </View>
                    <TextInput
                      style={styles.statField}
                      placeholder="0"
                      placeholderTextColor="#C7C9D9"
                      keyboardType="number-pad"
                      value={repetitions}
                      onChangeText={setRepetitions}
                      editable={!isPublishing}
                    />
                  </View>
                </View>
              </View>
            )}
          </View>

          {/* Conseils */}
          <View style={styles.tipsContainer}>
            <View style={styles.tipsHeader}>
              <Ionicons name="bulb" size={20} color="#FFA726" />
              <Text style={styles.tipsTitle}>Conseils pour une bonne publication</Text>
            </View>
            <View style={styles.tipsList}>
              <View style={styles.tipItem}>
                <Ionicons name="checkmark-circle" size={16} color="#34C759" />
                <Text style={styles.tipsText}>Sois précis dans ta description</Text>
              </View>
              <View style={styles.tipItem}>
                <Ionicons name="checkmark-circle" size={16} color="#34C759" />
                <Text style={styles.tipsText}>Ajoute des tags pour plus de visibilité</Text>
              </View>
              <View style={styles.tipItem}>
                <Ionicons name="checkmark-circle" size={16} color="#34C759" />
                <Text style={styles.tipsText}>Partage tes statistiques de progression</Text>
              </View>
              <View style={styles.tipItem}>
                <Ionicons name="checkmark-circle" size={16} color="#34C759" />
                <Text style={styles.tipsText}>Une photo rend ton post plus attractif</Text>
              </View>
            </View>
          </View>

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// Fonction helper pour générer une couleur d'avatar
const getAvatarColor = (name: string) => {
  const colors = ['#FF6B9D', '#C471ED', '#12D8FA', '#FFC371', '#FA709A', '#4FACFE'];
  const index = name.charCodeAt(0) % colors.length;
  return colors[index];
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FE',
  },
  keyboardView: {
    flex: 1,
  },
  header: {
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
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F8F9FE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1E1E2D',
  },
  publishButton: {
    borderRadius: 20,
    overflow: 'hidden',
  },
  publishButtonDisabled: {
    opacity: 0.6,
  },
  publishGradient: {
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  publishBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  content: {
    flex: 1,
    paddingTop: 20,
  },
  userSection: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E8EAED',
  },
  userAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  userAvatarText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
  },
  userName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E1E2D',
    marginBottom: 2,
  },
  userRole: {
    fontSize: 13,
    color: '#8F92A1',
    fontWeight: '500',
  },
  section: {
    padding: 20,
  },
  textInput: {
    fontSize: 16,
    minHeight: 140,
    textAlignVertical: 'top',
    color: '#1E1E2D',
    lineHeight: 24,
    fontWeight: '500',
  },
  charCountContainer: {
    alignItems: 'flex-end',
    marginTop: 8,
  },
  charCount: {
    fontSize: 12,
    color: '#8F92A1',
    fontWeight: '600',
  },
  charCountWarning: {
    color: '#FFA726',
  },
  charCountDanger: {
    color: '#FF3B30',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 16,
    color: '#1E1E2D',
  },
  sportsList: {
    flexDirection: 'row',
  },
  sportChip: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    marginRight: 10,
    borderWidth: 2,
    borderColor: '#E8EAED',
  },
  sportChipSelected: {
    backgroundColor: '#FF6B9D',
    borderColor: '#FF6B9D',
    shadowColor: '#FF6B9D',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  sportChipText: {
    fontSize: 14,
    color: '#8F92A1',
    fontWeight: '600',
  },
  sportChipTextSelected: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  selectedTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 16,
    gap: 8,
  },
  selectedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#5B67CA',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    gap: 6,
    shadowColor: '#5B67CA',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  selectedTagText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  removeTagIcon: {
    marginLeft: 2,
  },
  tagInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    paddingHorizontal: 16,
    marginBottom: 16,
    borderWidth: 2,
    borderColor: '#E8EAED',
    height: 48,
  },
  tagInputIcon: {
    marginRight: 8,
  },
  tagInput: {
    flex: 1,
    fontSize: 15,
    color: '#1E1E2D',
    fontWeight: '500',
  },
  addTagBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#34C759',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  suggestionsLabel: {
    fontSize: 12,
    color: '#8F92A1',
    marginBottom: 12,
    fontWeight: '600',
  },
  tagsList: {
    flexDirection: 'row',
  },
  tagChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: '#F0F2FF',
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#E0E3FF',
  },
  tagChipDisabled: {
    backgroundColor: '#F0F0F0',
    borderColor: '#E0E0E0',
  },
  tagChipText: {
    fontSize: 13,
    color: '#5B67CA',
    fontWeight: '600',
  },
  tagChipTextDisabled: {
    color: '#C7C9D9',
  },
  mediaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#E8EAED',
  },
  mediaBtnActive: {
    borderColor: '#34C759',
    backgroundColor: '#F0FFF4',
  },
  mediaBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  mediaBtnIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F8F9FE',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  mediaBtnIconActive: {
    backgroundColor: '#E8F5E9',
  },
  mediaBtnTextContainer: {
    flex: 1,
  },
  mediaBtnText: {
    fontSize: 15,
    color: '#1E1E2D',
    fontWeight: '600',
  },
  mediaBtnTextActive: {
    color: '#34C759',
    fontWeight: '700',
  },
  mediaBtnSubtext: {
    fontSize: 12,
    color: '#8F92A1',
    marginTop: 2,
    fontWeight: '500',
  },
  statsToggle: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#E8EAED',
  },
  statsToggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  statsToggleIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F8F9FE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  statsToggleIconActive: {
    backgroundColor: '#5B67CA',
  },
  statsToggleText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1E1E2D',
  },
  statsContainer: {
    marginTop: 20,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 2,
    borderColor: '#E8EAED',
  },
  statRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  statInput: {
    flex: 1,
  },
  statLabelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  statLabel: {
    fontSize: 13,
    color: '#8F92A1',
    fontWeight: '600',
  },
  statField: {
    height: 48,
    backgroundColor: '#F8F9FE',
    borderRadius: 12,
    paddingHorizontal: 16,
    fontSize: 16,
    color: '#1E1E2D',
    fontWeight: '600',
    borderWidth: 1,
    borderColor: '#E8EAED',
  },
  tipsContainer: {
    marginHorizontal: 20,
    marginBottom: 20,
    padding: 20,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderLeftWidth: 4,
    borderLeftColor: '#FFA726',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  tipsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 16,
  },
  tipsTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E1E2D',
  },
  tipsList: {
    gap: 12,
  },
  tipItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  tipsText: {
    fontSize: 14,
    lineHeight: 20,
    color: '#8F92A1',
    fontWeight: '500',
    flex: 1,
  },
});