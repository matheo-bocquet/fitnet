import React, { useState, useEffect, useContext } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { AuthContext } from '../contexts/AuthContext';
import db from '../../db/db';

const { width } = Dimensions.get('window');

interface StatCoach {
  id: number;
  date: string;
  nouveaux_followers: number;
  vues_programmes: number;
  inscriptions_programmes: number;
  completions_seances: number;
}

interface StatsCoachSummary {
  total_followers: number;
  total_views: number;
  total_inscriptions: number;
  total_completions: number;
  avg_views: number;
  avg_completions: number;
}

export default function StatsCoachScreen() {
  const { user } = useContext(AuthContext);
  const [stats, setStats] = useState<StatCoach[]>([]);
  const [summary, setSummary] = useState<StatsCoachSummary>({
    total_followers: 0,
    total_views: 0,
    total_inscriptions: 0,
    total_completions: 0,
    avg_views: 0,
    avg_completions: 0,
  });

  useEffect(() => {
    if (user?.id) {
      loadStats();
      loadSummary();
    }
  }, [user]);

  const loadStats = () => {
    if (!user?.id) return;

    try {
      const result = db.getAllSync<StatCoach>(
        `SELECT * FROM stats_coach WHERE coach_id = ? ORDER BY date DESC LIMIT 30`,
        [user.id]
      ).map((r) => ({
        ...r,
        // forcer les valeurs en number
        nouveaux_followers: Number(r.nouveaux_followers || 0),
        vues_programmes: Number(r.vues_programmes || 0),
        inscriptions_programmes: Number(r.inscriptions_programmes || 0),
        completions_seances: Number(r.completions_seances || 0),
      }));
      setStats(result);
    } catch (error) {
      console.error('Erreur chargement stats coach:', error);
    }
  };

  const loadSummary = () => {
    if (!user?.id) return;

    try {
      const result = db.getAllSync<any>(
        `
        SELECT 
          COALESCE(SUM(nouveaux_followers), 0) as total_followers,
          COALESCE(SUM(vues_programmes), 0) as total_views,
          COALESCE(SUM(inscriptions_programmes), 0) as total_inscriptions,
          COALESCE(SUM(completions_seances), 0) as total_completions,
          COALESCE(AVG(vues_programmes), 0) as avg_views,
          COALESCE(AVG(completions_seances), 0) as avg_completions
        FROM stats_coach
        WHERE coach_id = ?
      `,
        [user.id]
      );

      if (result.length > 0) {
        const r = result[0];
        setSummary({
          total_followers: Number(r.total_followers),
          total_views: Number(r.total_views),
          total_inscriptions: Number(r.total_inscriptions),
          total_completions: Number(r.total_completions),
          avg_views: Number(r.avg_views),
          avg_completions: Number(r.avg_completions),
        });
      }
    } catch (error) {
      console.error('Erreur chargement résumé coach:', error);
    }
  };

  const renderChart = (statKey: keyof StatCoach, title: string, color: string) => {
    const chartData = stats.slice(0, 7).reverse();
    if (chartData.length === 0) return null;

    const maxValue = Math.max(...chartData.map((s) => Number(s[statKey] || 0)));
    const chartHeight = 150;
    const barWidth = (width - 60) / chartData.length;

    return (
      <View style={styles.chartContainer}>
        <Text style={styles.chartTitle}>{title}</Text>
        <View style={styles.chart}>
          <View style={styles.barsContainer}>
            {chartData.map((stat) => {
              const value = Number(stat[statKey] || 0);
              const height = maxValue > 0 ? (value / maxValue) * chartHeight : 0;

              return (
                <View key={stat.id} style={styles.barWrapper}>
                  <View style={[styles.bar, { height, width: barWidth - 10, backgroundColor: color }]}>
                    <Text style={styles.barValue}>{value}</Text>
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
        <Text style={styles.title}>Dashboard Coach</Text>
      </View>

      <ScrollView style={styles.content}>
        {/* Dashboard summary */}
        <View style={styles.summaryGrid}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryIcon}>👥</Text>
            <Text style={styles.summaryValue}>{summary.total_followers}</Text>
            <Text style={styles.summaryLabel}>Nouveaux followers</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryIcon}>👁️</Text>
            <Text style={styles.summaryValue}>{summary.total_views}</Text>
            <Text style={styles.summaryLabel}>Vues programmes</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryIcon}>📝</Text>
            <Text style={styles.summaryValue}>{summary.total_inscriptions}</Text>
            <Text style={styles.summaryLabel}>Inscriptions</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryIcon}>🏆</Text>
            <Text style={styles.summaryValue}>{summary.total_completions}</Text>
            <Text style={styles.summaryLabel}>Séances complétées</Text>
          </View>
        </View>

        {/* Charts */}
        {renderChart('nouveaux_followers', 'Nouveaux followers (7 derniers jours)', '#007AFF')}
        {renderChart('vues_programmes', 'Vues programmes (7 derniers jours)', '#ff9500')}
        {renderChart('inscriptions_programmes', 'Inscriptions (7 derniers jours)', '#34c759')}
        {renderChart('completions_seances', 'Séances complétées (7 derniers jours)', '#ff2d55')}

        {stats.length === 0 && (
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>📊</Text>
            <Text style={styles.emptyText}>Aucune statistique disponible</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  header: { padding: 15, borderBottomWidth: 1, borderBottomColor: '#1a1a1a' },
  title: { fontSize: 28, fontWeight: 'bold', color: '#fff' },
  content: { flex: 1, padding: 15 },
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 20 },
  summaryCard: {
    width: '48%',
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 15,
    marginBottom: 10,
    marginRight: '2%',
    alignItems: 'center',
  },
  summaryIcon: { fontSize: 32, marginBottom: 10 },
  summaryValue: { fontSize: 20, fontWeight: 'bold', color: '#fff', marginBottom: 5 },
  summaryLabel: { fontSize: 12, color: '#999', textAlign: 'center' },
  chartContainer: { backgroundColor: '#1a1a1a', borderRadius: 12, padding: 15, marginBottom: 20 },
  chartTitle: { fontSize: 16, fontWeight: '600', color: '#fff', marginBottom: 15 },
  chart: { height: 180 },
  barsContainer: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around', height: 150 },
  barWrapper: { alignItems: 'center', justifyContent: 'flex-end', flex: 1 },
  bar: { borderTopLeftRadius: 4, borderTopRightRadius: 4, justifyContent: 'flex-start', alignItems: 'center', paddingTop: 5, minHeight: 20 },
  barValue: { color: '#fff', fontSize: 10, fontWeight: '600' },
  barLabel: { color: '#666', fontSize: 10, marginTop: 5 },
  emptyState: { alignItems: 'center', paddingTop: 80 },
  emptyIcon: { fontSize: 70, marginBottom: 20 },
  emptyText: { fontSize: 18, fontWeight: '600', color: '#fff', textAlign: 'center' },
});
