db.runSync(
        `INSERT INTO badges (nom, description)
         VALUES (?, ?)`,
        ['Champion', 'Attribué après 10 défis complétés']
      );

      // Statistiques d'exemple pour Alice
      const now = new Date();
      for (let i = 0; i < 7; i++) {
        const date = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
        db.runSync(
          `INSERT INTO statistiques (utilisateur_id, date, distance, duree, poids, repetitions)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [1, date.toISOString(), 5 + Math.random() * 5, 30 + Math.random() * 30, null, null]
        );
      }

      // Objectifs d'exemple
      const objectifDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
      db.runSync(
        `INSERT INTO objectifs (utilisateur_id, titre, cible, progression, date_limite)
         VALUES (?, ?, ?, ?, ?)`,
        [1, 'Courir 50 km ce mois', '50 km en 30 jours', 35, objectifDate.toISOString()]
      );

      db.runSync(
        `INSERT INTO objectifs (utilisateur_id, titre, cible, progression, date_limite)
         VALUES (?, ?, ?, ?, ?)`,
        [1, 'Perdre 3 kg', '3 kg avant la fin du mois', 66.7, objectifDate.toISOString()]
      );import db from './db';

export const initDb = () => {
  try {
    db.execSync(`
      CREATE TABLE IF NOT EXISTS utilisateurs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        pseudo TEXT,
        email TEXT,
        mot_de_passe TEXT,
        bio TEXT,
        sports TEXT,
        niveau TEXT,
        objectifs TEXT,
        role TEXT,
        verifie INTEGER,
        photo_profil TEXT
      );
    `);

    db.execSync(`
      CREATE TABLE IF NOT EXISTS publications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        utilisateur_id INTEGER,
        texte TEXT,
        media TEXT,
        date TEXT
      );
    `);

    db.execSync(`
      CREATE TABLE IF NOT EXISTS tags_publication (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        publication_id INTEGER,
        tag TEXT
      );
    `);

    db.execSync(`
      CREATE TABLE IF NOT EXISTS commentaires (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        publication_id INTEGER,
        utilisateur_id INTEGER,
        texte TEXT,
        date TEXT
      );
    `);

    db.execSync(`
      CREATE TABLE IF NOT EXISTS likes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        publication_id INTEGER,
        utilisateur_id INTEGER
      );
    `);

    db.execSync(`
      CREATE TABLE IF NOT EXISTS abonnements (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        utilisateur_id INTEGER,
        abonne_id INTEGER
      );
    `);

    db.execSync(`
      CREATE TABLE IF NOT EXISTS statistiques (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        utilisateur_id INTEGER,
        date TEXT,
        distance REAL,
        duree INTEGER,
        poids REAL,
        repetitions INTEGER
      );
    `);

    db.execSync(`
      CREATE TABLE IF NOT EXISTS objectifs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        utilisateur_id INTEGER,
        titre TEXT,
        cible TEXT,
        progression REAL,
        date_limite TEXT
      );
    `);

    db.execSync(`
      CREATE TABLE IF NOT EXISTS defis (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        titre TEXT,
        description TEXT,
        createur_id INTEGER,
        date_debut TEXT,
        date_fin TEXT
      );
    `);

    db.execSync(`
      CREATE TABLE IF NOT EXISTS participants_defis (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        defi_id INTEGER,
        utilisateur_id INTEGER,
        progression REAL
      );
    `);

    db.execSync(`
      CREATE TABLE IF NOT EXISTS badges (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nom TEXT,
        description TEXT
      );
    `);

    db.execSync(`
      CREATE TABLE IF NOT EXISTS utilisateur_badges (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        utilisateur_id INTEGER,
        badge_id INTEGER,
        date_attribue TEXT
      );
    `);

    db.execSync(`
      CREATE TABLE IF NOT EXISTS notifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        utilisateur_id INTEGER,
        type TEXT,
        message TEXT,
        date TEXT,
        lu INTEGER
      );
    `);

    db.execSync(`
      CREATE TABLE IF NOT EXISTS signalements (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        utilisateur_id INTEGER,
        publication_id INTEGER,
        raison TEXT,
        date TEXT
      );
    `);

    db.execSync(`
      CREATE TABLE IF NOT EXISTS conversations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        utilisateur1_id INTEGER,
        utilisateur2_id INTEGER,
        date_creation TEXT,
        derniere_activite TEXT
      );
    `);

    db.execSync(`
      CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        conversation_id INTEGER,
        expediteur_id INTEGER,
        destinataire_id INTEGER,
        contenu TEXT,
        date_envoi TEXT,
        lu INTEGER DEFAULT 0
      );
    `);

    // Vérifier si les données d'exemple existent déjà
    const users = db.getAllSync('SELECT * FROM utilisateurs');
    
    if (users.length === 0) {
      // Insérer des utilisateurs d'exemple
      db.runSync(
        `INSERT INTO utilisateurs (pseudo, email, mot_de_passe, bio, sports, niveau, objectifs, role, verifie)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ['Alice', 'alice@mail.com', '1234', 'Amoureuse de la course 🏃‍♀️', 'Course', 'Débutant', 'Courir 50 km en 1 mois', 'utilisateur', 0]
      );

      db.runSync(
        `INSERT INTO utilisateurs (pseudo, email, mot_de_passe, bio, sports, niveau, objectifs, role, verifie)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ['Bob', 'bob@mail.com', '1234', 'Coach certifié - Fan de musculation 💪', 'Musculation', 'Expert', 'Soulever 100 kg au squat', 'coach', 1]
      );

      db.runSync(
        `INSERT INTO utilisateurs (pseudo, email, mot_de_passe, bio, sports, niveau, objectifs, role, verifie)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ['Charlie', 'charlie@mail.com', '1234', 'Cycliste passionné 🚴', 'Cyclisme', 'Avancé', 'Parcourir 500 km ce mois', 'utilisateur', 0]
      );

      // Publications avec tags
      const date1 = new Date();
      const date2 = new Date(date1.getTime() - 2 * 60 * 60 * 1000); // 2h avant
      const date3 = new Date(date1.getTime() - 5 * 60 * 60 * 1000); // 5h avant

      // Publication 1
      db.runSync(
        `INSERT INTO publications (utilisateur_id, texte, media, date)
         VALUES (?, ?, ?, ?)`,
        [1, 'Premier 10km de la journée ! Je me sens en pleine forme 🔥', '', date1.toISOString()]
      );
      db.runSync(`INSERT INTO tags_publication (publication_id, tag) VALUES (1, 'course')`);
      db.runSync(`INSERT INTO tags_publication (publication_id, tag) VALUES (1, 'cardio')`);

      // Publication 2
      db.runSync(
        `INSERT INTO publications (utilisateur_id, texte, media, date)
         VALUES (?, ?, ?, ?)`,
        [2, 'Séance jambes intense aujourd\'hui. 5x5 squats à 90kg 💪 Qui veut rejoindre mon défi ?', 'image', date2.toISOString()]
      );
      db.runSync(`INSERT INTO tags_publication (publication_id, tag) VALUES (2, 'muscu')`);
      db.runSync(`INSERT INTO tags_publication (publication_id, tag) VALUES (2, 'jambes')`);
      db.runSync(`INSERT INTO tags_publication (publication_id, tag) VALUES (2, 'squat')`);

      // Publication 3
      db.runSync(
        `INSERT INTO publications (utilisateur_id, texte, media, date)
         VALUES (?, ?, ?, ?)`,
        [3, 'Balade de 40km ce matin. Les paysages étaient magnifiques ! 🌄', '', date3.toISOString()]
      );
      db.runSync(`INSERT INTO tags_publication (publication_id, tag) VALUES (3, 'velo')`);
      db.runSync(`INSERT INTO tags_publication (publication_id, tag) VALUES (3, 'nature')`);

      // Likes et commentaires d'exemple
      db.runSync(`INSERT INTO likes (publication_id, utilisateur_id) VALUES (2, 1)`);
      db.runSync(`INSERT INTO likes (publication_id, utilisateur_id) VALUES (2, 3)`);
      db.runSync(`INSERT INTO likes (publication_id, utilisateur_id) VALUES (1, 2)`);

      db.runSync(
        `INSERT INTO commentaires (publication_id, utilisateur_id, texte, date)
         VALUES (?, ?, ?, ?)`,
        [2, 1, 'Impressionnant ! Tu as des conseils pour progresser ?', new Date().toISOString()]
      );

      db.runSync(
        `INSERT INTO commentaires (publication_id, utilisateur_id, texte, date)
         VALUES (?, ?, ?, ?)`,
        [2, 3, 'Je veux bien rejoindre le défi !', new Date().toISOString()]
      );

      // Abonnements
      db.runSync(`INSERT INTO abonnements (utilisateur_id, abonne_id) VALUES (1, 2)`);
      db.runSync(`INSERT INTO abonnements (utilisateur_id, abonne_id) VALUES (3, 2)`);

      // Défis
      const dateDebut = new Date().toISOString();
      const dateFin = new Date(new Date().setDate(new Date().getDate() + 30)).toISOString();
      
      db.runSync(
        `INSERT INTO defis (titre, description, createur_id, date_debut, date_fin)
         VALUES (?, ?, ?, ?, ?)`,
        ['30 jours de course', 'Courir 3 fois par semaine pendant 30 jours', 2, dateDebut, dateFin]
      );

      // Badges
      db.runSync(
        `INSERT INTO badges (nom, description)
         VALUES (?, ?)`,
        ['Débutant', 'Attribué après la première publication']
      );

      db.runSync(
        `INSERT INTO badges (nom, description)
         VALUES (?, ?)`,
        ['Assidu', 'Attribué après 1 mois actif']
      );

      db.runSync(
        `INSERT INTO badges (nom, description)
         VALUES (?, ?)`,
        ['Champion', 'Attribué après 10 défis complétés']
      );
    }

    console.log('Base de données initialisée avec succès');
  } catch (error) {
    console.error('Erreur lors de l\'initialisation de la base de données:', error);
  }
};

export const addCoachTables = () => {
  try {
    // Table des programmes d'entraînement
    db.execSync(`
      CREATE TABLE IF NOT EXISTS programmes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        coach_id INTEGER,
        titre TEXT NOT NULL,
        description TEXT,
        duree TEXT,
        niveau TEXT,
        objectifs TEXT,
        exercices TEXT,
        date_creation TEXT,
        image TEXT,
        categorie TEXT,
        FOREIGN KEY (coach_id) REFERENCES utilisateurs(id)
      );
    `);

    // Table des participants aux programmes
    db.execSync(`
      CREATE TABLE IF NOT EXISTS participants_programmes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        programme_id INTEGER,
        utilisateur_id INTEGER,
        date_inscription TEXT,
        progression REAL DEFAULT 0,
        statut TEXT DEFAULT 'actif',
        FOREIGN KEY (programme_id) REFERENCES programmes(id),
        FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs(id)
      );
    `);

    // Ajouter colonne recompense aux défis
    db.execSync(`
      ALTER TABLE defis ADD COLUMN recompense TEXT;
    `);

    // Table des séances d'entraînement (workout sessions)
    db.execSync(`
      CREATE TABLE IF NOT EXISTS seances (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        programme_id INTEGER,
        titre TEXT,
        description TEXT,
        ordre INTEGER,
        duree_estimee INTEGER,
        FOREIGN KEY (programme_id) REFERENCES programmes(id)
      );
    `);

    // Table des exercices d'une séance
    db.execSync(`
      CREATE TABLE IF NOT EXISTS exercices_seance (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        seance_id INTEGER,
        nom TEXT,
        description TEXT,
        series INTEGER,
        repetitions TEXT,
        temps_repos INTEGER,
        ordre INTEGER,
        FOREIGN KEY (seance_id) REFERENCES seances(id)
      );
    `);

    // Table des séances complétées par les utilisateurs
    db.execSync(`
      CREATE TABLE IF NOT EXISTS seances_completees (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        seance_id INTEGER,
        utilisateur_id INTEGER,
        date_completion TEXT,
        duree_reelle INTEGER,
        notes TEXT,
        FOREIGN KEY (seance_id) REFERENCES seances(id),
        FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs(id)
      );
    `);

    // Table des avis sur les programmes
    db.execSync(`
      CREATE TABLE IF NOT EXISTS avis_programmes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        programme_id INTEGER,
        utilisateur_id INTEGER,
        note INTEGER,
        commentaire TEXT,
        date TEXT,
        FOREIGN KEY (programme_id) REFERENCES programmes(id),
        FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs(id)
      );
    `);

    // Table des tips/conseils des coachs
    db.execSync(`
      CREATE TABLE IF NOT EXISTS tips_coach (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        coach_id INTEGER,
        titre TEXT,
        contenu TEXT,
        categorie TEXT,
        date TEXT,
        likes INTEGER DEFAULT 0,
        FOREIGN KEY (coach_id) REFERENCES utilisateurs(id)
      );
    `);

    // Table des statistiques d'engagement coach
    db.execSync(`
      CREATE TABLE IF NOT EXISTS stats_coach (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        coach_id INTEGER,
        date TEXT,
        nouveaux_followers INTEGER DEFAULT 0,
        vues_programmes INTEGER DEFAULT 0,
        inscriptions_programmes INTEGER DEFAULT 0,
        completions_seances INTEGER DEFAULT 0,
        FOREIGN KEY (coach_id) REFERENCES utilisateurs(id)
      );
    `);

    console.log('Tables coach créées avec succès');
  } catch (error) {
    console.error('Erreur création tables coach:', error);
  }
};

// Fonction pour insérer des données de test
export const seedCoachData = () => {
  try {
    // Vérifier si Bob (coach) a déjà des programmes
    const existingPrograms = db.getAllSync('SELECT * FROM programmes WHERE coach_id = 2');
    
    if (existingPrograms.length === 0) {
      // Programme 1: Force
      db.runSync(
        `INSERT INTO programmes (coach_id, titre, description, duree, niveau, objectifs, exercices, date_creation, categorie)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          2, // Bob
          'Programme Force 8 semaines',
          'Un programme complet pour développer votre force sur les mouvements de base',
          '8 semaines',
          'Intermédiaire',
          'Augmenter votre force de 20% sur squat, bench et deadlift',
          'Squat, Bench Press, Deadlift, Overhead Press + exercices accessoires',
          new Date().toISOString(),
          'Musculation'
        ]
      );

      // Programme 2: Cardio
      db.runSync(
        `INSERT INTO programmes (coach_id, titre, description, duree, niveau, objectifs, exercices, date_creation, categorie)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          2,
          'Cardio & Endurance',
          'Améliorez votre endurance cardiovasculaire progressivement',
          '6 semaines',
          'Débutant',
          'Courir 5km sans s\'arrêter',
          'Course, intervalles, renforcement musculaire',
          new Date().toISOString(),
          'Course'
        ]
      );

      // Programme 3: Perte de poids
      db.runSync(
        `INSERT INTO programmes (coach_id, titre, description, duree, niveau, objectifs, exercices, date_creation, categorie)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          2,
          'Transformation 12 semaines',
          'Programme complet: musculation + cardio + nutrition',
          '12 semaines',
          'Tous niveaux',
          'Perdre de la masse grasse tout en maintenant la masse musculaire',
          'Mix musculation et cardio HIIT',
          new Date().toISOString(),
          'Transformation'
        ]
      );

      // Participants aux programmes
      db.runSync(
        `INSERT INTO participants_programmes (programme_id, utilisateur_id, date_inscription, progression)
         VALUES (?, ?, ?, ?)`,
        [1, 1, new Date().toISOString(), 35]
      );

      db.runSync(
        `INSERT INTO participants_programmes (programme_id, utilisateur_id, date_inscription, progression)
         VALUES (?, ?, ?, ?)`,
        [1, 3, new Date().toISOString(), 50]
      );

      db.runSync(
        `INSERT INTO participants_programmes (programme_id, utilisateur_id, date_inscription, progression)
         VALUES (?, ?, ?, ?)`,
        [2, 1, new Date().toISOString(), 67]
      );

      // Avis sur les programmes
      db.runSync(
        `INSERT INTO avis_programmes (programme_id, utilisateur_id, note, commentaire, date)
         VALUES (?, ?, ?, ?, ?)`,
        [
          1,
          1,
          5,
          'Programme excellent ! J\'ai gagné 15kg au squat en 6 semaines 💪',
          new Date().toISOString()
        ]
      );

      db.runSync(
        `INSERT INTO avis_programmes (programme_id, utilisateur_id, note, commentaire, date)
         VALUES (?, ?, ?, ?, ?)`,
        [
          2,
          3,
          4,
          'Très bon pour débuter la course. Progression bien dosée.',
          new Date().toISOString()
        ]
      );

      // Tips du coach
      db.runSync(
        `INSERT INTO tips_coach (coach_id, titre, contenu, categorie, date, likes)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          2,
          'L\'importance de l\'échauffement',
          'Ne négligez jamais votre échauffement ! 10 minutes d\'échauffement peuvent prévenir des semaines de blessure. Commencez par du cardio léger puis des mouvements dynamiques.',
          'Prévention',
          new Date().toISOString(),
          15
        ]
      );

      db.runSync(
        `INSERT INTO tips_coach (coach_id, titre, contenu, categorie, date, likes)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          2,
          'Nutrition post-entraînement',
          'Dans les 30 minutes après l\'entraînement, pensez à consommer protéines + glucides pour optimiser la récupération. Un shake protéiné avec une banane est parfait !',
          'Nutrition',
          new Date().toISOString(),
          23
        ]
      );

      console.log('Données coach insérées avec succès');
    }
  } catch (error) {
    console.error('Erreur insertion données coach:', error);
  }
};