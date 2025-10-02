import React, { useEffect, useState, useContext } from 'react';
import { View, Text, ScrollView, TouchableOpacity, FlatList, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { AuthContext } from '../contexts/AuthContext';
import db from '../../db/db';

type Utilisateur = {
  id: number;
  pseudo: string;
  email: string;
  bio: string;
  sports: string;
  niveau: string;
  objectifs?: string;
  role: string;
  verifie: number;
  photo_profil?: string;
};

type Publication = {
  id: number;
  utilisateur_id: number;
  texte: string;
  media?: string;
  date: string;
  likes_count: number;
  comments_count: number;
};

type Programme = {
  id: number;
  coach_id: number;
  titre: string;
  description: string;
  duree?: string;
  niveau?: string;
  objectifs?: string;
  exercices?: string;
  date_creation: string;
  categorie?: string;
};

type Defi = {
  id: number;
  titre: string;
  description: string;
  createur_id: number;
  date_debut: string;
  date_fin: string;
  recompense?: string;
};

type StatCoach = {
  id: number;
  coach_id: number;
  date: string;
  nouveaux_followers: number;
  vues_programmes: number;
  inscriptions_programmes: number;
  completions_seances: number;
};

export default function ProfileCoachScreen() {
  const { user, logout } = useContext(AuthContext);
  const router = useRouter();

  const [coach, setCoach] = useState<Utilisateur | null>(null);
  const [publications, setPublications] = useState<Publication[]>([]);
  const [programmes, setProgrammes] = useState<Programme[]>([]);
  const [defis, setDefis] = useState<Defi[]>([]);
  const [stats, setStats] = useState<StatCoach | null>(null);
  const [activeTab, setActiveTab] = useState<'posts' | 'programmes' | 'defis'>('posts');

  useEffect(() => {
    if (user) {
      loadCoachProfile(user.id);
      loadPublications(user.id);
      loadProgrammes(user.id);
      loadDefis(user.id);
      loadStats(user.id);
    }
  }, [user]);

  const loadCoachProfile = (coachId: number) => {
    try {
      const result = db.getAllSync(
        `SELECT *, 
          (SELECT COUNT(*) FROM abonnements WHERE abonne_id = u.id) as followers_count,
          (SELECT COUNT(*) FROM abonnements WHERE utilisateur_id = u.id) as following_count,
          (SELECT COUNT(*) FROM publications WHERE utilisateur_id = u.id) as posts_count
         FROM utilisateurs u 
         WHERE u.id = ? AND u.role = 'coach'`,
        [coachId]
      );
      if (result.length > 0) setCoach(result[0] as Utilisateur);
    } catch (error) {
      console.error('Erreur chargement profil coach:', error);
    }
  };

  const loadPublications = (coachId: number) => {
    try {
      const result = db.getAllSync<Publication>(
        `SELECT p.*, 
          (SELECT COUNT(*) FROM likes WHERE publication_id = p.id) as likes_count,
          (SELECT COUNT(*) FROM commentaires WHERE publication_id = p.id) as comments_count
         FROM publications p
         WHERE p.utilisateur_id = ?
         ORDER BY p.date DESC`,
        [coachId]
      );
      setPublications(result);
    } catch (error) {
      console.error('Erreur chargement publications:', error);
    }
  };

  const loadProgrammes = (coachId: number) => {
    try {
      const result = db.getAllSync<Programme>(
        `SELECT * FROM programmes WHERE coach_id = ? ORDER BY date_creation DESC`,
        [coachId]
      );
      setProgrammes(result);
    } catch (error) {
      console.error('Erreur chargement programmes:', error);
    }
  };

  const loadDefis = (coachId: number) => {
    try {
      const result = db.getAllSync<Defi>(
        `SELECT * FROM defis WHERE createur_id = ? ORDER BY date_debut DESC`,
        [coachId]
      );
      setDefis(result);
    } catch (error) {
      console.error('Erreur chargement défis:', error);
    }
  };

  const loadStats = (coachId: number) => {
    try {
      const result = db.getAllSync<StatCoach>(
        `SELECT * FROM stats_coach WHERE coach_id = ? ORDER BY date DESC LIMIT 1`,
        [coachId]
      );
      if (result.length > 0) setStats(result[0]);
    } catch (error) {
      console.error('Erreur chargement stats coach:', error);
    }
  };

  const handleSubscribe = () => {
    Alert.alert('S’abonner', 'Fonctionnalité à venir.');
  };

  const renderPost = ({ item }: { item: Publication }) => (
    <View>
      <Text>{item.texte}</Text>
      <Text>❤️ {item.likes_count} 💬 {item.comments_count}</Text>
    </View>
  );

  const renderProgramme = ({ item }: { item: Programme }) => (
    <View>
      <Text>{item.titre}</Text>
      <Text>{item.description}</Text>
    </View>
  );

  const renderDefi = ({ item }: { item: Defi }) => (
    <View>
      <Text>{item.titre}</Text>
      <Text>{item.description}</Text>
      <Text>Du {item.date_debut} au {item.date_fin}</Text>
    </View>
  );

  if (!coach) return <Text>Chargement...</Text>;

  return (
    <View style={{ flex: 1 }}>
      <View>
        <Text>{coach.pseudo} {coach.verifie === 1 && '✓ Coach vérifié'}</Text>
        <Text>{coach.bio}</Text>
        <Text>{coach.sports} | {coach.niveau}</Text>
        {coach.objectifs && <Text>🎯 Objectifs: {coach.objectifs}</Text>}
        <TouchableOpacity onPress={handleSubscribe}>
          <Text>S’abonner</Text>
        </TouchableOpacity>
        {stats && (
          <View>
            <Text>Followers: {stats.nouveaux_followers}</Text>
            <Text>Vues programmes: {stats.vues_programmes}</Text>
            <Text>Inscriptions programmes: {stats.inscriptions_programmes}</Text>
            <Text>Completions séances: {stats.completions_seances}</Text>
          </View>
        )}
      </View>

      <View>
        <TouchableOpacity onPress={() => setActiveTab('posts')}><Text>Posts</Text></TouchableOpacity>
        <TouchableOpacity onPress={() => setActiveTab('programmes')}><Text>Programmes</Text></TouchableOpacity>
        <TouchableOpacity onPress={() => setActiveTab('defis')}><Text>Défis</Text></TouchableOpacity>
      </View>

      <ScrollView>
        {activeTab === 'posts' && (
          <FlatList
            data={publications}
            renderItem={renderPost}
            keyExtractor={(item) => item.id.toString()}
          />
        )}
        {activeTab === 'programmes' && (
          <FlatList
            data={programmes}
            renderItem={renderProgramme}
            keyExtractor={(item) => item.id.toString()}
          />
        )}
        {activeTab === 'defis' && (
          <FlatList
            data={defis}
            renderItem={renderDefi}
            keyExtractor={(item) => item.id.toString()}
          />
        )}
      </ScrollView>
    </View>
  );
}
