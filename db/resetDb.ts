// db/resetDb.ts
import * as FileSystem from 'expo-file-system';
import db from './db';

export const resetDatabase = async () => {
  try {
    console.log('🗑️  Suppression de la base de données...');
    
    // Fermer la connexion
    try {
      db.closeSync();
    } catch (e) {
      console.log('DB déjà fermée');
    }
    
    // Chemin de la base de données
    const dbPath = `${FileSystem.documentDirectory}SQLite/myapp.db`;
    
    // Supprimer le fichier
    await FileSystem.deleteAsync(dbPath, { idempotent: true });
    
    console.log('✅ Base de données supprimée avec succès');
    console.log('⚠️  REDÉMARREZ L\'APPLICATION pour recréer la DB');
    
    return true;
  } catch (error) {
    console.error('❌ Erreur lors de la suppression de la DB:', error);
    return false;
  }
};

// Fonction pour supprimer toutes les données sans supprimer les tables
export const clearAllData = () => {
  try {
    console.log('🧹 Nettoyage de toutes les données...');
    
    const tables = [
      'messages',
      'conversations',
      'signalements',
      'notifications',
      'utilisateur_badges',
      'badges',
      'participants_defis',
      'defis',
      'objectifs',
      'statistiques',
      'abonnements',
      'likes',
      'commentaires',
      'tags_publication',
      'publications',
      'seances_completees',
      'exercices_seance',
      'seances',
      'avis_programmes',
      'tips_coach',
      'stats_coach',
      'participants_programmes',
      'programmes',
      'utilisateurs'
    ];
    
    tables.forEach(table => {
      try {
        db.runSync(`DELETE FROM ${table}`);
        console.log(`✅ ${table} vidée`);
      } catch (e) {
        console.log(`⚠️  ${table} n'existe pas ou erreur`);
      }
    });
    
    console.log('✅ Toutes les données ont été supprimées');
    return true;
  } catch (error) {
    console.error('❌ Erreur lors du nettoyage:', error);
    return false;
  }
};