import React, { useState } from 'react';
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
} from 'react-native';
import db from '../../db/db';
import * as ImagePicker from 'expo-image-picker';

// ID de l'utilisateur connecté (à remplacer par ton système d'auth)
const CURRENT_USER_ID = 1;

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
  const [texte, setTexte] = useState('');
  const [selectedSport, setSelectedSport] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [customTag, setCustomTag] = useState('');
  const [hasMedia, setHasMedia] = useState(false);
  
  // Statistiques
  const [showStats, setShowStats] = useState(false);
  const [distance, setDistance] = useState('');
  const [duree, setDuree] = useState('');
  const [poids, setPoids] = useState('');
  const [repetitions, setRepetitions] = useState('');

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
  // Demander la permission d'accès à la caméra et à la galerie
  const cameraPermission = await ImagePicker.requestCameraPermissionsAsync();
  const galleryPermission = await ImagePicker.requestMediaLibraryPermissionsAsync();

  if (cameraPermission.status !== 'granted' || galleryPermission.status !== 'granted') {
    Alert.alert('Permission requise', 'Veuillez autoriser l’accès à la caméra et à la galerie.');
    return;
  }

  Alert.alert(
    'Ajouter un média',
    'Choisir une source',
    [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Prendre une photo',
        onPress: async () => {
          try {
            const result = await ImagePicker.launchCameraAsync({
              allowsEditing: true,
              quality: 1,
            });
            if (!result.canceled) {
              console.log('Photo URI:', result.assets[0].uri);
              setHasMedia(true);
              Alert.alert('Photo ajoutée', 'Votre photo a été ajoutée avec succès !');
            }
          } catch (error) {
            console.log(error);
            Alert.alert('Erreur', 'Impossible de prendre la photo.');
          }
        },
      },
      {
        text: 'Galerie',
        onPress: async () => {
          try {
            const result = await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ImagePicker.MediaTypeOptions.Images,
              allowsEditing: true,
              quality: 1,
            });
            if (!result.canceled) {
              console.log('Image URI:', result.assets[0].uri);
              setHasMedia(true);
              Alert.alert('Photo sélectionnée', 'Votre image a été ajoutée avec succès !');
            }
          } catch (error) {
            console.log(error);
            Alert.alert('Erreur', 'Impossible de sélectionner l’image.');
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
    return true;
  };

  const handlePublish = () => {
    if (!validatePost()) return;

    try {
      // Insérer la publication
      const result = db.runSync(
        `INSERT INTO publications (utilisateur_id, texte, media, date)
         VALUES (?, ?, ?, ?)`,
        [CURRENT_USER_ID, texte, hasMedia ? 'image' : '', new Date().toISOString()]
      );

      const publicationId = result.lastInsertRowId;

      // Insérer les tags
      tags.forEach(tag => {
        db.runSync(
          `INSERT INTO tags_publication (publication_id, tag) VALUES (?, ?)`,
          [publicationId, tag]
        );
      });

      // Insérer les statistiques si renseignées
      if (showStats && (distance || duree || poids || repetitions)) {
        db.runSync(
          `INSERT INTO statistiques (utilisateur_id, date, distance, duree, poids, repetitions)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            CURRENT_USER_ID,
            new Date().toISOString(),
            distance ? parseFloat(distance) : null,
            duree ? parseInt(duree) : null,
            poids ? parseFloat(poids) : null,
            repetitions ? parseInt(repetitions) : null,
          ]
        );
      }

      Alert.alert('✅ Publié !', 'Votre publication a été partagée', [
        {
          text: 'OK',
          onPress: () => {
            // Réinitialiser le formulaire
            setTexte('');
            setTags([]);
            setSelectedSport('');
            setHasMedia(false);
            setShowStats(false);
            setDistance('');
            setDuree('');
            setPoids('');
            setRepetitions('');
            
            // Callback ou navigation
            if (onPostCreated) {
              onPostCreated();
            } else if (navigation) {
              navigation.goBack();
            }
          },
        },
      ]);
    } catch (error) {
      console.error('Erreur lors de la publication:', error);
      Alert.alert('Erreur', 'Impossible de publier. Veuillez réessayer.');
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation?.goBack()}>
          <Text style={styles.cancelBtn}>Annuler</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Nouvelle publication</Text>
        <TouchableOpacity onPress={handlePublish}>
          <Text style={styles.publishBtn}>Publier</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Zone de texte principale */}
        <View style={styles.section}>
          <TextInput
            style={styles.textInput}
            placeholder="Raconte ton entraînement... 💪"
            placeholderTextColor="#999"
            multiline
            value={texte}
            onChangeText={setTexte}
            maxLength={500}
          />
          <Text style={styles.charCount}>{texte.length}/500</Text>
        </View>

        {/* Sélection du sport */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Sport pratiqué</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.sportsList}>
            {SPORTS_LIST.map(sport => (
              <TouchableOpacity
                key={sport}
                style={[
                  styles.sportChip,
                  selectedSport === sport && styles.sportChipSelected,
                ]}
                onPress={() => setSelectedSport(sport)}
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
          <Text style={styles.sectionTitle}>Tags (max 10)</Text>
          
          {/* Tags sélectionnés */}
          {tags.length > 0 && (
            <View style={styles.selectedTags}>
              {tags.map(tag => (
                <TouchableOpacity
                  key={tag}
                  style={styles.selectedTag}
                  onPress={() => removeTag(tag)}
                >
                  <Text style={styles.selectedTagText}>#{tag}</Text>
                  <Text style={styles.removeTagBtn}> ✕</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Input pour tag personnalisé */}
          <View style={styles.tagInputContainer}>
            <TextInput
              style={styles.tagInput}
              placeholder="Ajouter un tag..."
              placeholderTextColor="#999"
              value={customTag}
              onChangeText={setCustomTag}
              onSubmitEditing={() => addTag(customTag)}
              returnKeyType="done"
            />
            <TouchableOpacity
              style={styles.addTagBtn}
              onPress={() => addTag(customTag)}
            >
              <Text style={styles.addTagBtnText}>+</Text>
            </TouchableOpacity>
          </View>

          {/* Suggestions de tags */}
          <Text style={styles.suggestionsLabel}>Suggestions :</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tagsList}>
            {TAGS_SUGGESTIONS.map(tag => (
              <TouchableOpacity
                key={tag}
                style={[
                  styles.tagChip,
                  tags.includes(tag) && styles.tagChipDisabled,
                ]}
                onPress={() => addTag(tag)}
                disabled={tags.includes(tag) || tags.length >= 10}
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
        </View>

        {/* Média */}
        <View style={styles.section}>
          <TouchableOpacity style={styles.mediaBtn} onPress={handleMediaPicker}>
            <Text style={styles.mediaBtnIcon}>📷</Text>
            <Text style={styles.mediaBtnText}>
              {hasMedia ? 'Média ajouté ✓' : 'Ajouter une photo/vidéo'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Statistiques */}
        <View style={styles.section}>
          <TouchableOpacity
            style={styles.statsToggle}
            onPress={() => setShowStats(!showStats)}
          >
            <Text style={styles.statsToggleText}>
              📊 Ajouter des statistiques {showStats ? '▲' : '▼'}
            </Text>
          </TouchableOpacity>

          {showStats && (
            <View style={styles.statsContainer}>
              <View style={styles.statRow}>
                <View style={styles.statInput}>
                  <Text style={styles.statLabel}>Distance (km)</Text>
                  <TextInput
                    style={styles.statField}
                    placeholder="0.0"
                    keyboardType="decimal-pad"
                    value={distance}
                    onChangeText={setDistance}
                  />
                </View>
                <View style={styles.statInput}>
                  <Text style={styles.statLabel}>Durée (min)</Text>
                  <TextInput
                    style={styles.statField}
                    placeholder="0"
                    keyboardType="number-pad"
                    value={duree}
                    onChangeText={setDuree}
                  />
                </View>
              </View>

              <View style={styles.statRow}>
                <View style={styles.statInput}>
                  <Text style={styles.statLabel}>Poids (kg)</Text>
                  <TextInput
                    style={styles.statField}
                    placeholder="0.0"
                    keyboardType="decimal-pad"
                    value={poids}
                    onChangeText={setPoids}
                  />
                </View>
                <View style={styles.statInput}>
                  <Text style={styles.statLabel}>Répétitions</Text>
                  <TextInput
                    style={styles.statField}
                    placeholder="0"
                    keyboardType="number-pad"
                    value={repetitions}
                    onChangeText={setRepetitions}
                  />
                </View>
              </View>
            </View>
          )}
        </View>

        {/* Conseils */}
        <View style={styles.tipsContainer}>
          <Text style={styles.tipsTitle}>💡 Conseils</Text>
          <Text style={styles.tipsText}>
            • Sois précis dans ta description{'\n'}
            • Ajoute des tags pour toucher plus de monde{'\n'}
            • Partage tes statistiques pour suivre ta progression{'\n'}
            • Une photo rend ton post plus engageant
          </Text>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    backgroundColor: '#fff',
  },
  cancelBtn: {
    fontSize: 16,
    color: '#999',
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  publishBtn: {
    fontSize: 16,
    color: '#007AFF',
    fontWeight: '600',
  },
  content: {
    flex: 1,
  },
  section: {
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  textInput: {
    fontSize: 16,
    minHeight: 120,
    textAlignVertical: 'top',
    color: '#000',
  },
  charCount: {
    textAlign: 'right',
    fontSize: 12,
    color: '#999',
    marginTop: 5,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
    color: '#000',
  },
  sportsList: {
    flexDirection: 'row',
  },
  sportChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#f0f0f0',
    marginRight: 10,
  },
  sportChipSelected: {
    backgroundColor: '#007AFF',
  },
  sportChipText: {
    fontSize: 14,
    color: '#666',
  },
  sportChipTextSelected: {
    color: '#fff',
    fontWeight: '600',
  },
  selectedTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 12,
  },
  selectedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#007AFF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 15,
    marginRight: 8,
    marginBottom: 8,
  },
  selectedTagText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
  },
  removeTagBtn: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  tagInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  tagInput: {
    flex: 1,
    height: 40,
    backgroundColor: '#f5f5f5',
    borderRadius: 20,
    paddingHorizontal: 15,
    fontSize: 14,
  },
  addTagBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 10,
  },
  addTagBtnText: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
  },
  suggestionsLabel: {
    fontSize: 12,
    color: '#999',
    marginBottom: 8,
  },
  tagsList: {
    flexDirection: 'row',
  },
  tagChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 15,
    backgroundColor: '#e3f2fd',
    marginRight: 8,
  },
  tagChipDisabled: {
    backgroundColor: '#f0f0f0',
  },
  tagChipText: {
    fontSize: 13,
    color: '#007AFF',
  },
  tagChipTextDisabled: {
    color: '#ccc',
  },
  mediaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 15,
    backgroundColor: '#f5f5f5',
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#e0e0e0',
    borderStyle: 'dashed',
  },
  mediaBtnIcon: {
    fontSize: 24,
    marginRight: 10,
  },
  mediaBtnText: {
    fontSize: 16,
    color: '#666',
  },
  statsToggle: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
  },
  statsToggleText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#333',
  },
  statsContainer: {
    marginTop: 15,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 15,
  },
  statInput: {
    flex: 1,
    marginHorizontal: 5,
  },
  statLabel: {
    fontSize: 14,
    color: '#666',
    marginBottom: 5,
  },
  statField: {
    height: 45,
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 16,
  },
  tipsContainer: {
    margin: 15,
    padding: 15,
    backgroundColor: '#fff9e6',
    borderRadius: 10,
    borderLeftWidth: 4,
    borderLeftColor: '#ffc107',
  },
  tipsTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
    color: '#333',
  },
  tipsText: {
    fontSize: 14,
    lineHeight: 22,
    color: '#666',
  },
});