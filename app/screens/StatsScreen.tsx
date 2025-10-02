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
  Dimensions,
} from 'react-native';
import { AuthContext } from '../contexts/AuthContext';
import db from '../../db/db';

const { width } = Dimensions.get('window');

interface Stat {
  id: number;
  date: string;
  distance?: number;
  duree?: number;
  poids?: number;
  repetitions?: number;
}

interface Goal {
  id: number;
  titre: string;
  cible: string;
  progression: number;
  date_limite: string;
}

interface StatsSummary {
  total_workouts: number;
  total_distance: number;
  total_duration: number;
  avg_distance: number;
  avg_duration: number;
}

export default function StatsScreen() {
  const { user } = useContext(AuthContext);
  const [activeTab, setActiveTab] = useState<'overview' | 'history' | 'goals'>('overview');
  const [stats, setStats] = useState<Stat[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [summary, setSummary] = useState<StatsSummary>({
    total_workouts: 0,
    total_distance: 0,
    total_duration: 0,
    avg_distance: 0,
    avg_duration: 0,
  });
  const [createGoalModalVisible, setCreateGoalModalVisible] = useState(false);
  const [newGoal, setNewGoal] = useState({
    titre: '',
    cible: '',
    date_limite: '',
  });

  useEffect(() => {
    if (user) {
      loadStats();
      loadGoals();
      loadSummary();
    }
  }, [user]);

  const loadStats = () => {
    if (!user?.id) return;

    try {
      const result = db.getAllSync<Stat>(`
        SELECT * FROM statistiques 
        WHERE utilisateur_id = ?
        ORDER BY date DESC
        LIMIT 30
      `, [user.id]);
      setStats(result);
    } catch (error) {
      console.error('Erreur chargement stats:', error);
    }
  };

  const loadGoals = () => {
    if (!user?.id) return;

    try {
      const result = db.getAllSync<Goal>(`
        SELECT * FROM objectifs 
        WHERE utilisateur_id = ?
        ORDER BY date_limite ASC
      `, [user.id]);
      setGoals(result);
    } catch (error) {
      console.error('Erreur chargement objectifs:', error);
    }
  };

  const loadSummary = () => {
    if (!user?.id) return;

    try {
      const result = db.getAllSync<any>(`
        SELECT 
          COUNT(*) as total_workouts,
          COALESCE(SUM(distance), 0) as total_distance,
          COALESCE(SUM(duree), 0) as total_duration,
          COALESCE(AVG(distance), 0) as avg_distance,
          COALESCE(AVG(duree), 0) as avg_duration
        FROM statistiques 
        WHERE utilisateur_id = ?
      `, [user.id]);

      if (result.length > 0) {
        setSummary(result[0]);
      }
    } catch (error) {
      console.error('Erreur chargement résumé:', error);
    }
  };

  const handleCreateGoal = () => {
    if (!newGoal.titre.trim() || !newGoal.cible.trim()) {
      Alert.alert('Erreur', 'Veuillez remplir tous les champs obligatoires');
      return;
    }

    try {
      const dateLimit = newGoal.date_limite 
        ? new Date(newGoal.date_limite).toISOString()
        : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

      db.runSync(
        `INSERT INTO objectifs (utilisateur_id, titre, cible, progression, date_limite) 
         VALUES (?, ?, ?, ?, ?)`,
        [user?.id || 1, newGoal.titre, newGoal.cible, 0, dateLimit]
      );

      Alert.alert('Objectif créé', 'Votre objectif a été ajouté');
      setCreateGoalModalVisible(false);
      setNewGoal({ titre: '', cible: '', date_limite: '' });
      loadGoals();
    } catch (error) {
      console.error('Erreur création objectif:', error);
    }
  };

  const handleUpdateGoalProgress = (goalId: number, currentProgress: number) => {
    Alert.prompt(
      'Mettre à jour',
      `Progression actuelle: ${currentProgress.toFixed(1)}%`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Mettre à jour',
          onPress: (value) => {
            const newProgress = parseFloat(value || '0');
            if (newProgress >= 0 && newProgress <= 100) {
              try {
                db.runSync(
                  `UPDATE objectifs SET progression = ? WHERE id = ?`,
                  [newProgress, goalId]
                );
                loadGoals();
                
                if (newProgress === 100) {
                  Alert.alert('Bravo!', 'Objectif atteint!');
                }
              } catch (error) {
                console.error('Erreur mise à jour objectif:', error);
              }
            }
          },
        },
      ],
      'plain-text',
      currentProgress.toString()
    );
  };

  const handleDeleteGoal = (goalId: number) => {
    Alert.alert(
      'Supprimer',
      'Êtes-vous sûr de vouloir supprimer cet objectif ?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: () => {
            try {
              db.runSync(`DELETE FROM objectifs WHERE id = ?`, [goalId]);
              loadGoals();
            } catch (error) {
              console.error('Erreur suppression objectif:', error);
            }
          },
        },
      ]
    );
  };

  const getChartData = () => {
    const last7Days = stats.slice(0, 7).reverse();
    return last7Days;
  };

  const getDaysRemaining = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diff = date.getTime() - now.getTime();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  };

  const renderSimpleChart = () => {
    const chartData = getChartData();
    if (chartData.length === 0) return null;

    const maxDistance = Math.max(...chartData.map(s => s.distance || 0));
    const chartHeight = 150;
    const barWidth = (width - 60) / chartData.length;

    return (
      <View style={styles.chartContainer}>
        <Text style={styles.chartTitle}>Distance (7 derniers jours)</Text>
        <View style={styles.chart}>
          <View style={styles.barsContainer}>
            {chartData.map((stat, index) => {
              const height = maxDistance > 0 ? ((stat.distance || 0) / maxDistance) * chartHeight : 0;
              return (
                <View key={stat.id} style={styles.barWrapper}>
                  <View style={[styles.bar, { height, width: barWidth - 10 }]}>
                    <Text style={styles.barValue}>{stat.distance?.toFixed(1) || '0'}</Text>
                  </View>
                  <Text style={styles.barLabel}>
                    {new Date(stat.date).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      </View>
    );
  };

  const renderDurationChart = () => {
    const chartData = getChartData();
    if (chartData.length === 0) return null;

    const maxDuration = Math.max(...chartData.map(s => s.duree || 0));
    const chartHeight = 150;
    const barWidth = (width - 60) / chartData.length;

    return (
      <View style={styles.chartContainer}>
        <Text style={styles.chartTitle}>Durée en minutes (7 derniers jours)</Text>
        <View style={styles.chart}>
          <View style={styles.barsContainer}>
            {chartData.map((stat, index) => {
              const height = maxDuration > 0 ? ((stat.duree || 0) / maxDuration) * chartHeight : 0;
              return (
                <View key={stat.id} style={styles.barWrapper}>
                  <View style={[styles.bar, { height, width: barWidth - 10, backgroundColor: '#ff9500' }]}>
                    <Text style={styles.barValue}>{stat.duree || '0'}</Text>
                  </View>
                  <Text style={styles.barLabel}>
                    {new Date(stat.date).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Statistiques</Text>
      </View>

      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'overview' && styles.activeTab]}
          onPress={() => setActiveTab('overview')}
        >
          <Text style={[styles.tabText, activeTab === 'overview' && styles.activeTabText]}>
            Vue d'ensemble
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'history' && styles.activeTab]}
          onPress={() => setActiveTab('history')}
        >
          <Text style={[styles.tabText, activeTab === 'history' && styles.activeTabText]}>
            Historique
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'goals' && styles.activeTab]}
          onPress={() => setActiveTab('goals')}
        >
          <Text style={[styles.tabText, activeTab === 'goals' && styles.activeTabText]}>
            Objectifs
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content}>
        {activeTab === 'overview' && (
          <View>
            <View style={styles.summaryGrid}>
              <View style={styles.summaryCard}>
                <Text style={styles.summaryIcon}>🏃‍♂️</Text>
                <Text style={styles.summaryValue}>{summary.total_workouts}</Text>
                <Text style={styles.summaryLabel}>Entraînements</Text>
              </View>
              <View style={styles.summaryCard}>
                <Text style={styles.summaryIcon}>📏</Text>
                <Text style={styles.summaryValue}>{summary.total_distance.toFixed(1)} km</Text>
                <Text style={styles.summaryLabel}>Distance totale</Text>
              </View>
              <View style={styles.summaryCard}>
                <Text style={styles.summaryIcon}>⏱️</Text>
                <Text style={styles.summaryValue}>{Math.round(summary.total_duration)} min</Text>
                <Text style={styles.summaryLabel}>Temps total</Text>
              </View>
              <View style={styles.summaryCard}>
                <Text style={styles.summaryIcon}>📊</Text>
                <Text style={styles.summaryValue}>{summary.avg_distance.toFixed(1)} km</Text>
                <Text style={styles.summaryLabel}>Distance moy.</Text>
              </View>
            </View>

            {renderSimpleChart()}
            {renderDurationChart()}

            {stats.length === 0 && (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>📊</Text>
                <Text style={styles.emptyText}>Aucune statistique</Text>
                <Text style={styles.emptySubtext}>
                  Publiez un entraînement avec des statistiques pour commencer
                </Text>
              </View>
            )}
          </View>
        )}

        {activeTab === 'history' && (
          <View>
            {stats.map((stat) => (
              <View key={stat.id} style={styles.historyCard}>
                <View style={styles.historyHeader}>
                  <Text style={styles.historyDate}>
                    {new Date(stat.date).toLocaleDateString('fr-FR', {
                      weekday: 'short',
                      day: 'numeric',
                      month: 'short',
                    })}
                  </Text>
                </View>
                <View style={styles.historyStats}>
                  {stat.distance && (
                    <View style={styles.historyStat}>
                      <Text style={styles.historyStatLabel}>Distance</Text>
                      <Text style={styles.historyStatValue}>{stat.distance} km</Text>
                    </View>
                  )}
                  {stat.duree && (
                    <View style={styles.historyStat}>
                      <Text style={styles.historyStatLabel}>Durée</Text>
                      <Text style={styles.historyStatValue}>{stat.duree} min</Text>
                    </View>
                  )}
                  {stat.poids && (
                    <View style={styles.historyStat}>
                      <Text style={styles.historyStatLabel}>Poids</Text>
                      <Text style={styles.historyStatValue}>{stat.poids} kg</Text>
                    </View>
                  )}
                  {stat.repetitions && (
                    <View style={styles.historyStat}>
                      <Text style={styles.historyStatLabel}>Répétitions</Text>
                      <Text style={styles.historyStatValue}>{stat.repetitions}</Text>
                    </View>
                  )}
                </View>
              </View>
            ))}

            {stats.length === 0 && (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>📅</Text>
                <Text style={styles.emptyText}>Aucun historique</Text>
              </View>
            )}
          </View>
        )}

        {activeTab === 'goals' && (
          <View>
            <TouchableOpacity
              style={styles.createGoalBtn}
              onPress={() => setCreateGoalModalVisible(true)}
            >
              <Text style={styles.createGoalBtnText}>+ Nouvel objectif</Text>
            </TouchableOpacity>

            {goals.map((goal) => {
              const daysRemaining = getDaysRemaining(goal.date_limite);
              const isCompleted = goal.progression >= 100;
              const isExpired = daysRemaining < 0 && !isCompleted;

              return (
                <View key={goal.id} style={[styles.goalCard, isCompleted && styles.goalCardCompleted]}>
                  <View style={styles.goalHeader}>
                    <Text style={styles.goalTitle}>{goal.titre}</Text>
                    <TouchableOpacity onPress={() => handleDeleteGoal(goal.id)}>
                      <Text style={styles.deleteBtn}>✕</Text>
                    </TouchableOpacity>
                  </View>

                  <Text style={styles.goalTarget}>{goal.cible}</Text>

                  <View style={styles.progressContainer}>
                    <View style={styles.progressBarBg}>
                      <View
                        style={[
                          styles.progressBarFill,
                          { width: `${Math.min(goal.progression, 100)}%` },
                          isCompleted && styles.progressBarCompleted,
                        ]}
                      />
                    </View>
                    <Text style={styles.progressText}>{goal.progression.toFixed(0)}%</Text>
                  </View>

                  <View style={styles.goalFooter}>
                    <Text style={[styles.goalDeadline, isExpired && styles.goalExpired]}>
                      {isCompleted
                        ? 'Objectif atteint'
                        : isExpired
                        ? 'Expiré'
                        : `${daysRemaining} jours restants`}
                    </Text>
                    {!isCompleted && (
                      <TouchableOpacity
                        style={styles.updateProgressBtn}
                        onPress={() => handleUpdateGoalProgress(goal.id, goal.progression)}
                      >
                        <Text style={styles.updateProgressBtnText}>Mettre à jour</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              );
            })}

            {goals.length === 0 && (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>🎯</Text>
                <Text style={styles.emptyText}>Aucun objectif</Text>
                <Text style={styles.emptySubtext}>Créez votre premier objectif</Text>
              </View>
            )}
          </View>
        )}
      </ScrollView>

      <Modal
        visible={createGoalModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setCreateGoalModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Nouvel objectif</Text>
              <TouchableOpacity onPress={() => setCreateGoalModalVisible(false)}>
                <Text style={styles.closeBtn}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalContent}>
              <Text style={styles.inputLabel}>Titre</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: Courir 50 km ce mois"
                placeholderTextColor="#666"
                value={newGoal.titre}
                onChangeText={(text) => setNewGoal({ ...newGoal, titre: text })}
              />

              <Text style={styles.inputLabel}>Cible</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: 50 km en 30 jours"
                placeholderTextColor="#666"
                value={newGoal.cible}
                onChangeText={(text) => setNewGoal({ ...newGoal, cible: text })}
              />

              <Text style={styles.inputLabel}>Date limite (optionnel)</Text>
              <TextInput
                style={styles.input}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#666"
                value={newGoal.date_limite}
                onChangeText={(text) => setNewGoal({ ...newGoal, date_limite: text })}
              />
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setCreateGoalModalVisible(false)}
              >
                <Text style={styles.cancelBtnText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.submitBtn} onPress={handleCreateGoal}>
                <Text style={styles.submitBtnText}>Créer</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
  tabs: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#1a1a1a',
  },
  tab: {
    flex: 1,
    paddingVertical: 15,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeTab: {
    borderBottomColor: '#007AFF',
  },
  tabText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  activeTabText: {
    color: '#007AFF',
    fontWeight: '600',
  },
  content: {
    flex: 1,
    padding: 15,
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 20,
  },
  summaryCard: {
    width: '48%',
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 15,
    marginBottom: 10,
    marginRight: '2%',
    alignItems: 'center',
  },
  summaryIcon: {
    fontSize: 32,
    marginBottom: 10,
  },
  summaryValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 5,
  },
  summaryLabel: {
    fontSize: 12,
    color: '#999',
    textAlign: 'center',
  },
  chartContainer: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 15,
    marginBottom: 20,
  },
  chartTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 15,
  },
  chart: {
    height: 180,
  },
  barsContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    height: 150,
  },
  barWrapper: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    flex: 1,
  },
  bar: {
    backgroundColor: '#007AFF',
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
    justifyContent: 'flex-start',
    alignItems: 'center',
    paddingTop: 5,
    minHeight: 20,
  },
  barValue: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
  },
  barLabel: {
    color: '#666',
    fontSize: 10,
    marginTop: 5,
  },
  historyCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 15,
    marginBottom: 12,
  },
  historyHeader: {
    marginBottom: 12,
  },
  historyDate: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  historyStats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  historyStat: {
    width: '48%',
    marginBottom: 10,
  },
  historyStatLabel: {
    fontSize: 12,
    color: '#999',
    marginBottom: 4,
  },
  historyStatValue: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
  },
  createGoalBtn: {
    backgroundColor: '#007AFF',
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 20,
  },
  createGoalBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  goalCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 15,
    marginBottom: 15,
  },
  goalCardCompleted: {
    borderWidth: 2,
    borderColor: '#34c759',
  },
  goalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  goalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    flex: 1,
  },
  deleteBtn: {
    color: '#ff3b30',
    fontSize: 24,
    padding: 5,
  },
  goalTarget: {
    fontSize: 14,
    color: '#999',
    marginBottom: 15,
  },
  progressContainer: {
    marginBottom: 15,
  },
  progressBarBg: {
    height: 8,
    backgroundColor: '#2a2a2a',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#007AFF',
  },
  progressBarCompleted: {
    backgroundColor: '#34c759',
  },
  progressText: {
    fontSize: 14,
    color: '#fff',
    fontWeight: '600',
    textAlign: 'right',
  },
  goalFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  goalDeadline: {
    fontSize: 13,
    color: '#007AFF',
  },
  goalExpired: {
    color: '#ff3b30',
  },
  updateProgressBtn: {
    backgroundColor: '#2a2a2a',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 8,
  },
  updateProgressBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
  },
  emptyState: {
    alignItems: 'center',
    paddingTop: 80,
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: '#1a1a1a',
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    maxHeight: '75%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#2a2a2a',
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#fff',
  },
  closeBtn: {
    fontSize: 30,
    color: '#666',
  },
  modalContent: {
    padding: 20,
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 10,
  },
  input: {
    backgroundColor: '#2a2a2a',
    borderRadius: 10,
    padding: 15,
    color: '#fff',
    fontSize: 16,
    marginBottom: 20,
  },
  modalActions: {
    flexDirection: 'row',
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#2a2a2a',
  },
  cancelBtn: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#2a2a2a',
    marginRight: 10,
    alignItems: 'center',
  },
  cancelBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  submitBtn: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#007AFF',
    alignItems: 'center',
  },
  submitBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});