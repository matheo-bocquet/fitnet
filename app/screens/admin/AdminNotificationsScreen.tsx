import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  Alert,
  Switch,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { NavigationProp } from '@react-navigation/native';
import db from '../../../db/db';

interface AdminNotificationsScreenProps {
  navigation: NavigationProp<any>;
}

interface CountResult {
  count: number;
}

type NotificationType = 'info' | 'warning' | 'success' | 'urgent';
type TargetAudience = 'all' | 'users' | 'coaches' | 'admins';

export default function AdminNotificationsScreen({ navigation }: AdminNotificationsScreenProps) {
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [notificationType, setNotificationType] = useState<NotificationType>('info');
  const [targetAudience, setTargetAudience] = useState<TargetAudience>('all');
  const [sendEmail, setSendEmail] = useState(false);
  const [sendPush, setSendPush] = useState(true);
  const [preview, setPreview] = useState(false);

  const notificationTypes = [
    {
      type: 'info' as NotificationType,
      label: 'Information',
      icon: 'information-circle',
      gradient: ['#667eea', '#764ba2'],
      description: 'Annonce générale',
    },
    {
      type: 'success' as NotificationType,
      label: 'Succès',
      icon: 'checkmark-circle',
      gradient: ['#43e97b', '#38f9d7'],
      description: 'Bonne nouvelle',
    },
    {
      type: 'warning' as NotificationType,
      label: 'Avertissement',
      icon: 'alert-circle',
      gradient: ['#fa709a', '#fee140'],
      description: 'Attention requise',
    },
    {
      type: 'urgent' as NotificationType,
      label: 'Urgent',
      icon: 'warning',
      gradient: ['#f5576c', '#f093fb'],
      description: 'Action immédiate',
    },
  ];

  const audiences = [
    {
      value: 'all' as TargetAudience,
      label: 'Tous les utilisateurs',
      icon: 'people',
      gradient: ['#667eea', '#764ba2'],
    },
    {
      value: 'users' as TargetAudience,
      label: 'Utilisateurs uniquement',
      icon: 'person',
      gradient: ['#43e97b', '#38f9d7'],
    },
    {
      value: 'coaches' as TargetAudience,
      label: 'Coachs uniquement',
      icon: 'fitness',
      gradient: ['#fa709a', '#fee140'],
    },
    {
      value: 'admins' as TargetAudience,
      label: 'Admins et modérateurs',
      icon: 'shield-checkmark',
      gradient: ['#f5576c', '#f093fb'],
    },
  ];

  const getTargetCount = async (audience: TargetAudience): Promise<number> => {
    try {
      let query = 'SELECT COUNT(*) as count FROM utilisateurs';
      let params: any[] = [];

      switch (audience) {
        case 'users':
          query += " WHERE role = 'utilisateur'";
          break;
        case 'coaches':
          query += " WHERE role = 'coach'";
          break;
        case 'admins':
          query += " WHERE role = 'admin' OR role = 'moderator'";
          break;
        default:
          break;
      }

      const result = db.getAllSync<CountResult>(query, params);
      return result[0]?.count || 0;
    } catch (error) {
      console.error('Erreur comptage utilisateurs:', error);
      return 0;
    }
  };

  const sendNotification = async () => {
    if (!title.trim() || !message.trim()) {
      Alert.alert('Erreur', 'Veuillez remplir le titre et le message');
      return;
    }

    const targetCount = await getTargetCount(targetAudience);

    Alert.alert(
      'Confirmer l\'envoi',
      `Vous allez envoyer cette notification à ${targetCount} utilisateur(s).\n\nContinuer ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Envoyer',
          style: 'destructive',
          onPress: async () => {
            try {
              let query = 'SELECT id FROM utilisateurs';
              let params: any[] = [];

              switch (targetAudience) {
                case 'users':
                  query += " WHERE role = 'utilisateur'";
                  break;
                case 'coaches':
                  query += " WHERE role = 'coach'";
                  break;
                case 'admins':
                  query += " WHERE role = 'admin' OR role = 'moderator'";
                  break;
                default:
                  break;
              }

              const users = db.getAllSync<{ id: number }>(query, params);
              const now = new Date().toISOString();
              const fullMessage = `${title}\n\n${message}`;

              users.forEach((user) => {
                db.runSync(
                  `INSERT INTO notifications (utilisateur_id, type, message, date, lu)
                   VALUES (?, ?, ?, ?, ?)`,
                  [user.id, notificationType, fullMessage, now, 0]
                );
              });

              Alert.alert(
                'Succès',
                `Notification envoyée à ${users.length} utilisateur(s) !`,
                [
                  {
                    text: 'OK',
                    onPress: () => {
                      setTitle('');
                      setMessage('');
                      setNotificationType('info');
                      setTargetAudience('all');
                    },
                  },
                ]
              );
            } catch (error) {
              console.error('Erreur envoi notification:', error);
              Alert.alert('Erreur', 'Impossible d\'envoyer la notification');
            }
          },
        },
      ]
    );
  };

  const getTypeGradient = (type: NotificationType) => {
    const typeObj = notificationTypes.find((t) => t.type === type);
    return typeObj?.gradient || ['#667eea', '#764ba2'];
  };

  const getTypeIcon = (type: NotificationType) => {
    const typeObj = notificationTypes.find((t) => t.type === type);
    return typeObj?.icon || 'information-circle';
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#F8F9FE" />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#1E1E2D" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Notifications</Text>
        <TouchableOpacity
          style={styles.previewButton}
          onPress={() => setPreview(!preview)}
        >
          <Ionicons name={preview ? 'eye-off' : 'eye'} size={22} color="#667eea" />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Type de notification */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Type de notification</Text>
          <View style={styles.typesGrid}>
            {notificationTypes.map((type) => (
              <TouchableOpacity
                key={type.type}
                style={[
                  styles.typeCard,
                  notificationType === type.type && styles.typeCardActive,
                ]}
                onPress={() => setNotificationType(type.type)}
                activeOpacity={0.8}
              >
                {notificationType === type.type ? (
                  <LinearGradient
                    colors={type.gradient}
                    style={styles.typeCardGradient}
                  >
                    <Ionicons name={type.icon as any} size={28} color="#FFFFFF" />
                    <Text style={styles.typeLabelActive}>{type.label}</Text>
                    <Text style={styles.typeDescActive}>{type.description}</Text>
                  </LinearGradient>
                ) : (
                  <>
                    <View style={styles.typeIconContainer}>
                      <Ionicons name={type.icon as any} size={28} color="#8F92A1" />
                    </View>
                    <Text style={styles.typeLabel}>{type.label}</Text>
                    <Text style={styles.typeDesc}>{type.description}</Text>
                  </>
                )}
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Destinataires */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Destinataires</Text>
          {audiences.map((audience) => (
            <TouchableOpacity
              key={audience.value}
              style={[
                styles.audienceOption,
                targetAudience === audience.value && styles.audienceOptionActive,
              ]}
              onPress={() => setTargetAudience(audience.value)}
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={[...audience.gradient.map(c => c + '20')]}
                style={styles.audienceIcon}
              >
                <Ionicons name={audience.icon as any} size={22} color={audience.gradient[0]} />
              </LinearGradient>
              <Text style={styles.audienceLabel}>{audience.label}</Text>
              {targetAudience === audience.value && (
                <View style={styles.checkContainer}>
                  <LinearGradient
                    colors={['#43e97b', '#38f9d7']}
                    style={styles.checkGradient}
                  >
                    <Ionicons name="checkmark" size={18} color="#FFFFFF" />
                  </LinearGradient>
                </View>
              )}
            </TouchableOpacity>
          ))}
        </View>

        {/* Titre */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Titre de la notification</Text>
          <View style={styles.inputContainer}>
            <Ionicons name="text" size={20} color="#667eea" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Ex: Nouvelle fonctionnalité disponible"
              placeholderTextColor="#8F92A1"
              value={title}
              onChangeText={setTitle}
              maxLength={60}
            />
          </View>
          <Text style={styles.charCount}>{title.length}/60 caractères</Text>
        </View>

        {/* Message */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Message</Text>
          <View style={[styles.inputContainer, styles.textAreaContainer]}>
            <Ionicons name="document-text" size={20} color="#667eea" style={styles.inputIconTop} />
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Rédigez votre message ici..."
              placeholderTextColor="#8F92A1"
              multiline
              numberOfLines={6}
              value={message}
              onChangeText={setMessage}
              maxLength={300}
              textAlignVertical="top"
            />
          </View>
          <Text style={styles.charCount}>{message.length}/300 caractères</Text>
        </View>

        {/* Options d'envoi */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Options d'envoi</Text>

          <View style={styles.optionRow}>
            <LinearGradient
              colors={['#667eea15', '#764ba215']}
              style={styles.optionIconContainer}
            >
              <Ionicons name="phone-portrait" size={22} color="#667eea" />
            </LinearGradient>
            <View style={styles.optionText}>
              <Text style={styles.optionLabel}>Notification push</Text>
              <Text style={styles.optionDesc}>Apparaît dans l'application</Text>
            </View>
            <Switch
              value={sendPush}
              onValueChange={setSendPush}
              trackColor={{ false: '#E8EAED', true: '#43e97b' }}
              thumbColor={sendPush ? '#FFFFFF' : '#8F92A1'}
            />
          </View>

          <View style={styles.optionRow}>
            <LinearGradient
              colors={['#fa709a15', '#fee14015']}
              style={styles.optionIconContainer}
            >
              <Ionicons name="mail" size={22} color="#fa709a" />
            </LinearGradient>
            <View style={styles.optionText}>
              <Text style={styles.optionLabel}>Email</Text>
              <Text style={styles.optionDesc}>Envoi par email (à venir)</Text>
            </View>
            <Switch
              value={sendEmail}
              onValueChange={setSendEmail}
              trackColor={{ false: '#E8EAED', true: '#fa709a' }}
              thumbColor={sendEmail ? '#FFFFFF' : '#8F92A1'}
              disabled
            />
          </View>
        </View>

        {/* Prévisualisation */}
        {preview && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Aperçu</Text>
            <View style={styles.previewCard}>
              <View style={styles.previewHeader}>
                <LinearGradient
                  colors={[...getTypeGradient(notificationType).map(c => c + '30')]}
                  style={styles.previewIcon}
                >
                  <Ionicons
                    name={getTypeIcon(notificationType) as any}
                    size={22}
                    color={getTypeGradient(notificationType)[0]}
                  />
                </LinearGradient>
                <View style={styles.previewHeaderText}>
                  <Text style={styles.previewTitle}>{title || 'Titre de la notification'}</Text>
                  <Text style={styles.previewTime}>À l'instant</Text>
                </View>
              </View>
              <Text style={styles.previewMessage}>
                {message || 'Votre message apparaîtra ici...'}
              </Text>
            </View>
          </View>
        )}

        {/* Bouton d'envoi */}
        <TouchableOpacity
          style={styles.sendButton}
          onPress={sendNotification}
          disabled={!title.trim() || !message.trim()}
          activeOpacity={0.8}
        >
          <LinearGradient
            colors={(!title.trim() || !message.trim()) 
              ? ['#E8EAED', '#D1D5DB'] 
              : ['#667eea', '#764ba2']}
            style={styles.sendGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
          >
            <Ionicons name="send" size={22} color="#FFFFFF" />
            <Text style={styles.sendButtonText}>Envoyer la notification</Text>
          </LinearGradient>
        </TouchableOpacity>

        {/* Avertissement */}
        <View style={styles.warningCard}>
          <LinearGradient
            colors={['#fa709a15', '#fee14015']}
            style={styles.warningIconContainer}
          >
            <Ionicons name="information-circle" size={22} color="#fa709a" />
          </LinearGradient>
          <Text style={styles.warningText}>
            Cette action enverra une notification à tous les utilisateurs sélectionnés. 
            Assurez-vous que le message est clair et pertinent.
          </Text>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FE',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingVertical: 16,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1E1E2D',
    flex: 1,
    textAlign: 'center',
  },
  previewButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  scrollView: {
    flex: 1,
    paddingHorizontal: 24,
  },
  section: {
    marginTop: 24,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1E1E2D',
    marginBottom: 14,
  },
  typesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  typeCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  typeCardActive: {
    shadowColor: '#667eea',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  typeCardGradient: {
    padding: 20,
    alignItems: 'center',
  },
  typeIconContainer: {
    padding: 20,
    alignItems: 'center',
  },
  typeLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E1E2D',
    textAlign: 'center',
    marginBottom: 4,
  },
  typeLabelActive: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 12,
    marginBottom: 4,
  },
  typeDesc: {
    fontSize: 12,
    color: '#8F92A1',
    textAlign: 'center',
    marginBottom: 12,
  },
  typeDescActive: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.8)',
    textAlign: 'center',
    marginBottom: 8,
  },
  audienceOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  audienceOptionActive: {
    shadowColor: '#43e97b',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 5,
  },
  audienceIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  audienceLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: '#1E1E2D',
  },
  checkContainer: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  checkGradient: {
    width: 28,
    height: 28,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  textAreaContainer: {
    alignItems: 'flex-start',
    paddingTop: 14,
  },
  inputIcon: {
    marginRight: 12,
  },
  inputIconTop: {
    marginRight: 12,
    marginTop: 2,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: '#1E1E2D',
    paddingVertical: 14,
    fontWeight: '500',
  },
  textArea: {
    height: 120,
    textAlignVertical: 'top',
  },
  charCount: {
    fontSize: 12,
    color: '#8F92A1',
    textAlign: 'right',
    marginTop: 8,
    fontWeight: '600',
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  optionIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  optionText: {
    flex: 1,
  },
  optionLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1E1E2D',
    marginBottom: 4,
  },
  optionDesc: {
    fontSize: 13,
    color: '#8F92A1',
    fontWeight: '500',
  },
  previewCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  previewIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  previewHeaderText: {
    flex: 1,
  },
  previewTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E1E2D',
    marginBottom: 4,
  },
  previewTime: {
    fontSize: 12,
    color: '#8F92A1',
    fontWeight: '600',
  },
  previewMessage: {
    fontSize: 15,
    color: '#1E1E2D',
    lineHeight: 22,
    fontWeight: '500',
  },
  sendButton: {
    borderRadius: 16,
    overflow: 'hidden',
    marginTop: 32,
    shadowColor: '#667eea',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  sendGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
    gap: 12,
  },
  sendButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  warningCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 16,
    marginTop: 16,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  warningIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  warningText: {
    flex: 1,
    fontSize: 14,
    color: '#fa709a',
    lineHeight: 20,
    fontWeight: '600',
  },
});