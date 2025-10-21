import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  ActivityIndicator,
  Alert,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { NavigationProp } from '@react-navigation/native';
import db from '../../../db/db';

interface AdminContentScreenProps {
  navigation: NavigationProp<any>;
}

interface Report {
  id: number;
  utilisateur_id: number;
  publication_id: number;
  raison: string;
  date: string;
}

interface ReportWithDetails extends Report {
  reporter_pseudo: string;
  post_texte: string;
  post_auteur_pseudo: string;
  post_auteur_id: number;
  post_date: string;
}

interface CountResult {
  count: number;
}

interface ReporterInfo {
  pseudo: string;
}

interface PostInfo {
  texte: string;
  utilisateur_id: number;
  date: string;
}

interface AuthorInfo {
  pseudo: string;
}

type FilterStatus = 'all' | 'recent' | 'urgent';

export default function AdminContentScreen({ navigation }: AdminContentScreenProps) {
  const [reports, setReports] = useState<ReportWithDetails[]>([]);
  const [filteredReports, setFilteredReports] = useState<ReportWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  const [selectedReport, setSelectedReport] = useState<ReportWithDetails | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);

  useEffect(() => {
    loadReports();
  }, []);

  useEffect(() => {
    filterReports();
  }, [reports, filterStatus]);

  const loadReports = async () => {
    try {
      const result = db.getAllSync<Report>(
        `SELECT * FROM signalements ORDER BY date DESC`
      );

      const enriched: ReportWithDetails[] = result.map((report) => {
        const reporterResult = db.getAllSync<ReporterInfo>(
          `SELECT pseudo FROM utilisateurs WHERE id = ?`,
          [report.utilisateur_id]
        );
        const reporter_pseudo = reporterResult[0]?.pseudo || 'Utilisateur supprimé';

        const postResult = db.getAllSync<PostInfo>(
          `SELECT texte, utilisateur_id, date FROM publications WHERE id = ?`,
          [report.publication_id]
        );

        if (postResult.length > 0) {
          const post = postResult[0];
          
          const authorResult = db.getAllSync<AuthorInfo>(
            `SELECT pseudo FROM utilisateurs WHERE id = ?`,
            [post.utilisateur_id]
          );
          const post_auteur_pseudo = authorResult[0]?.pseudo || 'Utilisateur supprimé';

          return {
            ...report,
            reporter_pseudo,
            post_texte: post.texte,
            post_auteur_pseudo,
            post_auteur_id: post.utilisateur_id,
            post_date: post.date,
          };
        }

        return {
          ...report,
          reporter_pseudo,
          post_texte: '[Publication supprimée]',
          post_auteur_pseudo: 'Inconnu',
          post_auteur_id: 0,
          post_date: '',
        };
      });

      setReports(enriched);
    } catch (error) {
      console.error('Erreur chargement signalements:', error);
      Alert.alert('Erreur', 'Impossible de charger les signalements');
    } finally {
      setLoading(false);
    }
  };

  const filterReports = () => {
    let filtered = [...reports];

    switch (filterStatus) {
      case 'recent':
        filtered = filtered.filter((report) => {
          const reportDate = new Date(report.date);
          const now = new Date();
          const diffHours = (now.getTime() - reportDate.getTime()) / (1000 * 60 * 60);
          return diffHours <= 24;
        });
        break;
      case 'urgent':
        filtered = filtered.filter((report) =>
          report.raison.toLowerCase().includes('harcèlement') ||
          report.raison.toLowerCase().includes('violence') ||
          report.raison.toLowerCase().includes('spam')
        );
        break;
      default:
        break;
    }

    setFilteredReports(filtered);
  };

  const openReportDetail = (report: ReportWithDetails) => {
    setSelectedReport(report);
    setShowDetailModal(true);
  };

  const deletePost = () => {
    if (!selectedReport) return;

    Alert.alert(
      'Supprimer la publication',
      `Voulez-vous supprimer la publication de ${selectedReport.post_auteur_pseudo} ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: () => {
            try {
              db.runSync(`DELETE FROM commentaires WHERE publication_id = ?`, [
                selectedReport.publication_id,
              ]);
              db.runSync(`DELETE FROM likes WHERE publication_id = ?`, [
                selectedReport.publication_id,
              ]);
              db.runSync(`DELETE FROM tags_publication WHERE publication_id = ?`, [
                selectedReport.publication_id,
              ]);
              db.runSync(`DELETE FROM signalements WHERE publication_id = ?`, [
                selectedReport.publication_id,
              ]);
              db.runSync(`DELETE FROM publications WHERE id = ?`, [
                selectedReport.publication_id,
              ]);

              Alert.alert('Succès', 'Publication supprimée');
              setShowDetailModal(false);
              loadReports();
            } catch (error) {
              console.error('Erreur suppression publication:', error);
              Alert.alert('Erreur', 'Impossible de supprimer la publication');
            }
          },
        },
      ]
    );
  };

  const dismissReport = () => {
    if (!selectedReport) return;

    Alert.alert(
      'Rejeter le signalement',
      'Le signalement sera supprimé sans action sur la publication.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Rejeter',
          onPress: () => {
            try {
              db.runSync(`DELETE FROM signalements WHERE id = ?`, [selectedReport.id]);
              Alert.alert('Succès', 'Signalement rejeté');
              setShowDetailModal(false);
              loadReports();
            } catch (error) {
              console.error('Erreur rejet signalement:', error);
              Alert.alert('Erreur', 'Impossible de rejeter le signalement');
            }
          },
        },
      ]
    );
  };

  const warnUser = () => {
    if (!selectedReport) return;

    Alert.alert(
      'Avertir l\'utilisateur',
      `Un avertissement sera envoyé à ${selectedReport.post_auteur_pseudo}. Le signalement sera marqué comme traité.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Avertir',
          style: 'destructive',
          onPress: () => {
            try {
              db.runSync(
                `INSERT INTO notifications (utilisateur_id, type, message, date, lu)
                 VALUES (?, ?, ?, ?, ?)`,
                [
                  selectedReport.post_auteur_id,
                  'avertissement',
                  `Votre publication a été signalée pour: ${selectedReport.raison}. Veuillez respecter les règles de la communauté.`,
                  new Date().toISOString(),
                  0,
                ]
              );

              db.runSync(`DELETE FROM signalements WHERE id = ?`, [selectedReport.id]);

              Alert.alert('Succès', 'Avertissement envoyé');
              setShowDetailModal(false);
              loadReports();
            } catch (error) {
              console.error('Erreur avertissement:', error);
              Alert.alert('Erreur', 'Impossible d\'envoyer l\'avertissement');
            }
          },
        },
      ]
    );
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffHours / 24);

    if (diffHours < 1) return 'Il y a moins d\'1h';
    if (diffHours < 24) return `Il y a ${diffHours}h`;
    if (diffDays < 7) return `Il y a ${diffDays}j`;

    return date.toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'short',
    });
  };

  const getRaisonColor = (raison: string) => {
    const lowerRaison = raison.toLowerCase();
    if (lowerRaison.includes('harcèlement') || lowerRaison.includes('violence'))
      return ['#f5576c', '#f093fb'];
    if (lowerRaison.includes('spam')) 
      return ['#fa709a', '#fee140'];
    if (lowerRaison.includes('contenu inapproprié')) 
      return ['#ff9a9e', '#fecfef'];
    return ['#667eea', '#764ba2'];
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#f5576c" />
        <Text style={styles.loadingText}>Chargement des signalements...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#F8F9FE" />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#1E1E2D" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Modération</Text>
        <View style={styles.headerRight}>
          {filteredReports.length > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{filteredReports.length}</Text>
            </View>
          )}
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filtersScroll}
        contentContainerStyle={styles.filtersContent}
      >
        <TouchableOpacity
          style={[styles.filterChip, filterStatus === 'all' && styles.filterChipActive]}
          onPress={() => setFilterStatus('all')}
        >
          <Text
            style={[styles.filterChipText, filterStatus === 'all' && styles.filterChipTextActive]}
          >
            Tous ({reports.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterChip, filterStatus === 'recent' && styles.filterChipActive]}
          onPress={() => setFilterStatus('recent')}
        >
          <Ionicons
            name="time"
            size={16}
            color={filterStatus === 'recent' ? '#FFFFFF' : '#8F92A1'}
            style={{ marginRight: 6 }}
          />
          <Text
            style={[
              styles.filterChipText,
              filterStatus === 'recent' && styles.filterChipTextActive,
            ]}
          >
            Dernières 24h
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterChip, filterStatus === 'urgent' && styles.filterChipActive]}
          onPress={() => setFilterStatus('urgent')}
        >
          <Ionicons
            name="alert-circle"
            size={16}
            color={filterStatus === 'urgent' ? '#FFFFFF' : '#8F92A1'}
            style={{ marginRight: 6 }}
          />
          <Text
            style={[
              styles.filterChipText,
              filterStatus === 'urgent' && styles.filterChipTextActive,
            ]}
          >
            Urgents
          </Text>
        </TouchableOpacity>
      </ScrollView>

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {filteredReports.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconContainer}>
              <Ionicons name="shield-checkmark" size={64} color="#43e97b" />
            </View>
            <Text style={styles.emptyTitle}>Aucun signalement</Text>
            <Text style={styles.emptySubtext}>La communauté est saine ! 🎉</Text>
          </View>
        ) : (
          filteredReports.map((report) => (
            <TouchableOpacity
              key={report.id}
              style={styles.reportCard}
              onPress={() => openReportDetail(report)}
              activeOpacity={0.8}
            >
              <View style={styles.reportHeader}>
                <View style={styles.reportInfo}>
                  <LinearGradient
                    colors={getRaisonColor(report.raison)}
                    style={styles.reportIcon}
                  >
                    <Ionicons name="alert-circle" size={18} color="#FFFFFF" />
                  </LinearGradient>
                  <Text style={styles.reportDate}>{formatDate(report.date)}</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color="#8F92A1" />
              </View>

              <View style={styles.raisonContainer}>
                <LinearGradient
                  colors={[...getRaisonColor(report.raison), ...getRaisonColor(report.raison).map(c => c + '40')]}
                  style={styles.raisonBadge}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                >
                  <Text style={styles.raisonText}>{report.raison}</Text>
                </LinearGradient>
              </View>

              <Text style={styles.postContent} numberOfLines={2}>
                {report.post_texte}
              </Text>

              <View style={styles.reportFooter}>
                <View style={styles.userInfo}>
                  <View style={styles.userAvatar}>
                    <Ionicons name="person" size={12} color="#667eea" />
                  </View>
                  <Text style={styles.userText}>Par {report.post_auteur_pseudo}</Text>
                </View>
                <View style={styles.userInfo}>
                  <View style={[styles.userAvatar, { backgroundColor: '#f5576c15' }]}>
                    <Ionicons name="flag" size={12} color="#f5576c" />
                  </View>
                  <Text style={styles.userText}>Signalé par {report.reporter_pseudo}</Text>
                </View>
              </View>
            </TouchableOpacity>
          ))
        )}

        <View style={{ height: 40 }} />
      </ScrollView>

      <Modal
        visible={showDetailModal}
        transparent
        animationType="slide"
        onRequestClose={() => {
          setShowDetailModal(false);
          setSelectedReport(null);
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {selectedReport && (
              <LinearGradient
                colors={getRaisonColor(selectedReport.raison)}
                style={styles.modalHeader}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              >
                <Text style={styles.modalTitle}>Détails du signalement</Text>
                <TouchableOpacity
                  onPress={() => {
                    setShowDetailModal(false);
                    setSelectedReport(null);
                  }}
                  style={styles.closeButton}
                >
                  <Ionicons name="close" size={28} color="#FFFFFF" />
                </TouchableOpacity>
              </LinearGradient>
            )}

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              {selectedReport && (
                <>
                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Motif du signalement</Text>
                    <View style={styles.raisonLargeContainer}>
                      <LinearGradient
                        colors={[...getRaisonColor(selectedReport.raison), ...getRaisonColor(selectedReport.raison).map(c => c + '30')]}
                        style={styles.raisonBadgeLarge}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                      >
                        <Ionicons name="alert-circle" size={20} color="#FFFFFF" />
                        <Text style={styles.raisonTextLarge}>{selectedReport.raison}</Text>
                      </LinearGradient>
                    </View>
                  </View>

                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Publication signalée</Text>
                    <View style={styles.postPreview}>
                      <View style={styles.postHeader}>
                        <View style={styles.postAuthorAvatar}>
                          <Ionicons name="person" size={20} color="#667eea" />
                        </View>
                        <View>
                          <Text style={styles.postAuthor}>{selectedReport.post_auteur_pseudo}</Text>
                          <Text style={styles.postDate}>{formatDate(selectedReport.post_date)}</Text>
                        </View>
                      </View>
                      <Text style={styles.postText}>{selectedReport.post_texte}</Text>
                    </View>
                  </View>

                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Informations</Text>
                    <View style={styles.infoCard}>
                      <View style={styles.infoRow}>
                        <View style={styles.infoIconContainer}>
                          <Ionicons name="flag" size={16} color="#667eea" />
                        </View>
                        <View style={styles.infoContent}>
                          <Text style={styles.infoLabel}>Signalé par</Text>
                          <Text style={styles.infoValue}>{selectedReport.reporter_pseudo}</Text>
                        </View>
                      </View>
                      <View style={styles.infoDivider} />
                      <View style={styles.infoRow}>
                        <View style={styles.infoIconContainer}>
                          <Ionicons name="calendar" size={16} color="#4facfe" />
                        </View>
                        <View style={styles.infoContent}>
                          <Text style={styles.infoLabel}>Date</Text>
                          <Text style={styles.infoValue}>
                            {new Date(selectedReport.date).toLocaleString('fr-FR')}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </View>

                  <View style={styles.actionsSection}>
                    <TouchableOpacity style={styles.actionButton} onPress={warnUser}>
                      <LinearGradient
                        colors={['#fa709a', '#fee140']}
                        style={styles.actionGradient}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                      >
                        <Ionicons name="warning" size={20} color="#FFFFFF" />
                        <Text style={styles.actionText}>Avertir l'utilisateur</Text>
                      </LinearGradient>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.actionButton} onPress={deletePost}>
                      <LinearGradient
                        colors={['#f5576c', '#f093fb']}
                        style={styles.actionGradient}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                      >
                        <Ionicons name="trash" size={20} color="#FFFFFF" />
                        <Text style={styles.actionText}>Supprimer la publication</Text>
                      </LinearGradient>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.actionButtonSecondary} onPress={dismissReport}>
                      <Ionicons name="close-circle" size={20} color="#667eea" />
                      <Text style={styles.actionTextSecondary}>Rejeter le signalement</Text>
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FE',
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#F8F9FE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#8F92A1',
    marginTop: 12,
    fontSize: 15,
    fontWeight: '600',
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
  headerRight: {
    width: 40,
    alignItems: 'flex-end',
  },
  badge: {
    backgroundColor: '#f5576c',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    shadowColor: '#f5576c',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  filtersScroll: {
    marginTop: 12,
    marginBottom: 16,
  },
  filtersContent: {
    paddingHorizontal: 24,
    gap: 10,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 6,
    height:50,
    borderRadius: 12,
    marginRight: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  filterChipActive: {
    backgroundColor: '#667eea',
  },
  filterChipText: {
    color: '#8F92A1',
    fontSize: 14,
    fontWeight: '700',
  },
  filterChipTextActive: {
    color: '#FFFFFF',
  },
  scrollView: {
    flex: 1,
    paddingHorizontal: 24,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
  },
  emptyIconContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#43e97b15',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  emptyTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1E1E2D',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 15,
    color: '#8F92A1',
    textAlign: 'center',
  },
  reportCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  reportHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  reportInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  reportIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  reportDate: {
    fontSize: 13,
    color: '#8F92A1',
    fontWeight: '600',
  },
  raisonContainer: {
    marginBottom: 14,
  },
  raisonBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  raisonText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  postContent: {
    fontSize: 15,
    color: '#1E1E2D',
    lineHeight: 22,
    marginBottom: 14,
    fontWeight: '500',
  },
  reportFooter: {
    gap: 10,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#F0F2F5',
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  userAvatar: {
    width: 24,
    height: 24,
    borderRadius: 8,
    backgroundColor: '#667eea15',
    justifyContent: 'center',
    alignItems: 'center',
  },
  userText: {
    fontSize: 13,
    color: '#8F92A1',
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 24,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalBody: {
    padding: 24,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1E1E2D',
    marginBottom: 12,
  },
  raisonLargeContainer: {
    alignSelf: 'flex-start',
  },
  raisonBadgeLarge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 14,
    gap: 10,
  },
  raisonTextLarge: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  postPreview: {
    backgroundColor: '#F8F9FE',
    borderRadius: 16,
    padding: 18,
  },
  postHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
    gap: 12,
  },
  postAuthorAvatar: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#667eea15',
    justifyContent: 'center',
    alignItems: 'center',
  },
  postAuthor: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E1E2D',
    marginBottom: 2,
  },
  postDate: {
    fontSize: 13,
    color: '#8F92A1',
    fontWeight: '600',
  },
  postText: {
    fontSize: 15,
    color: '#1E1E2D',
    lineHeight: 22,
    fontWeight: '500',
  },
  infoCard: {
    backgroundColor: '#F8F9FE',
    borderRadius: 16,
    padding: 16,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  infoIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  infoContent: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 13,
    color: '#8F92A1',
    fontWeight: '600',
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 15,
    color: '#1E1E2D',
    fontWeight: '700',
  },
  infoDivider: {
    height: 1,
    backgroundColor: '#E8EAED',
    marginVertical: 12,
  },
  actionsSection: {
    gap: 12,
    marginTop: 8,
  },
  actionButton: {
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 6,
  },
  actionGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
    gap: 10,
  },
  actionText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  actionButtonSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8F9FE',
    padding: 18,
    borderRadius: 16,
    gap: 10,
  },
  actionTextSecondary: {
    fontSize: 16,
    fontWeight: '700',
    color: '#667eea',
  },
});