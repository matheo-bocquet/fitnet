import db from './db';

export const initDb = () => {
  try {
    console.log('📦 Création des tables de base...');
    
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

    console.log('✅ Tables de base créées');
    
    addCoachTables();
    
    seedInitialData();
    
    console.log('✅ Base de données initialisée avec succès');
  } catch (error) {
    console.error('❌ Erreur lors de l\'initialisation de la base de données:', error);
    throw error;
  }
};

const addCoachTables = () => {
  try {
    console.log('📦 Création des tables coach...');
    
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
        video TEXT,
        pdf TEXT,
        categorie TEXT,
        FOREIGN KEY (coach_id) REFERENCES utilisateurs(id)
      );
    `);

    // Migration : Ajouter les colonnes media si elles manquent
    ajouterColonnesMediaSiNecessaire();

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

    try {
      const tableInfo = db.getAllSync(`PRAGMA table_info(defis)`);
      const hasRecompenseColumn = tableInfo.some((col: any) => col.name === 'recompense');
      
      if (!hasRecompenseColumn) {
        db.execSync(`ALTER TABLE defis ADD COLUMN recompense TEXT;`);
        console.log('✅ Colonne recompense ajoutée');
      }
    } catch (error) {
      console.log('ℹ️  Colonne recompense existe déjà');
    }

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

    console.log('✅ Tables coach créées');
  } catch (error) {
    console.error('❌ Erreur création tables coach:', error);
    throw error;
  }
};

const ajouterColonnesMediaSiNecessaire = () => {
  try {
    console.log('🔧 Vérification colonnes media programmes...');
    
    const tableInfo = db.getAllSync(`PRAGMA table_info(programmes)`);
    const colonnes = tableInfo.map((col: any) => col.name);
    
    if (!colonnes.includes('image')) {
      db.execSync(`ALTER TABLE programmes ADD COLUMN image TEXT;`);
      console.log('✅ Colonne image ajoutée');
    }
    
    if (!colonnes.includes('video')) {
      db.execSync(`ALTER TABLE programmes ADD COLUMN video TEXT;`);
      console.log('✅ Colonne video ajoutée');
    }
    
    if (!colonnes.includes('pdf')) {
      db.execSync(`ALTER TABLE programmes ADD COLUMN pdf TEXT;`);
      console.log('✅ Colonne pdf ajoutée');
    }
    
  } catch (error) {
    console.error('❌ Erreur ajout colonnes media:', error);
  }
};

const seedInitialData = () => {
  try {
    const users = db.getAllSync('SELECT * FROM utilisateurs');
    
    if (users.length === 0) {
      console.log('📝 Insertion des données d\'exemple...');
      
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

      const date1 = new Date();
      const date2 = new Date(date1.getTime() - 2 * 60 * 60 * 1000);
      const date3 = new Date(date1.getTime() - 5 * 60 * 60 * 1000);

      db.runSync(
        `INSERT INTO publications (utilisateur_id, texte, media, date)
         VALUES (?, ?, ?, ?)`,
        [1, 'Premier 10km de la journée ! Je me sens en pleine forme 🔥', '', date1.toISOString()]
      );
      db.runSync(`INSERT INTO tags_publication (publication_id, tag) VALUES (1, 'course')`);

      db.runSync(
        `INSERT INTO publications (utilisateur_id, texte, media, date)
         VALUES (?, ?, ?, ?)`,
        [2, 'Séance jambes intense aujourd\'hui. 5x5 squats à 90kg 💪', 'image', date2.toISOString()]
      );
      db.runSync(`INSERT INTO tags_publication (publication_id, tag) VALUES (2, 'muscu')`);

      db.runSync(`INSERT INTO likes (publication_id, utilisateur_id) VALUES (2, 1)`);
      db.runSync(
        `INSERT INTO commentaires (publication_id, utilisateur_id, texte, date)
         VALUES (?, ?, ?, ?)`,
        [2, 1, 'Impressionnant ! Tu as des conseils pour progresser ?', new Date().toISOString()]
      );

      db.runSync(`INSERT INTO abonnements (utilisateur_id, abonne_id) VALUES (1, 2)`);

      const dateDebut = new Date().toISOString();
      const dateFin = new Date(new Date().setDate(new Date().getDate() + 30)).toISOString();
      
      db.runSync(
        `INSERT INTO defis (titre, description, createur_id, date_debut, date_fin, recompense)
         VALUES (?, ?, ?, ?, ?, ?)`,
        ['30 jours de course', 'Courir 3 fois par semaine pendant 30 jours', 2, dateDebut, dateFin, 'Badge Champion']
      );

      db.runSync(
        `INSERT INTO badges (nom, description)
         VALUES (?, ?)`,
        ['Débutant', 'Attribué après la première publication']
      );

      db.runSync(
        `INSERT INTO badges (nom, description)
         VALUES (?, ?)`,
        ['Champion', 'Attribué après 10 défis complétés']
      );

      const now = new Date();
      for (let i = 0; i < 7; i++) {
        const date = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
        db.runSync(
          `INSERT INTO statistiques (utilisateur_id, date, distance, duree, poids, repetitions)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [1, date.toISOString(), 5 + Math.random() * 5, 30 + Math.random() * 30, null, null]
        );
      }

      const objectifDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
      db.runSync(
        `INSERT INTO objectifs (utilisateur_id, titre, cible, progression, date_limite)
         VALUES (?, ?, ?, ?, ?)`,
        [1, 'Courir 50 km ce mois', '50 km en 30 jours', 35, objectifDate.toISOString()]
      );

      seedCoachData();
      
      console.log('✅ Données d\'exemple insérées');
    } else {
      console.log('ℹ️  Données déjà présentes, skip insertion');
      // Vérifier quand même les colonnes media pour migration
      ajouterColonnesMediaSiNecessaire();
    }
  } catch (error) {
    console.error('❌ Erreur insertion données:', error);
  }
};

const seedCoachData = () => {
  try {
    const existingPrograms = db.getAllSync('SELECT * FROM programmes WHERE coach_id = 2');
    
    if (existingPrograms.length === 0) {
      console.log('📝 Insertion des programmes coach...');
      
      // Utiliser NULL pour les colonnes media plutôt que de les omettre
      db.runSync(
        `INSERT INTO programmes (coach_id, titre, description, duree, niveau, objectifs, exercices, date_creation, categorie, image, video, pdf)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          2,
          'Programme Force 8 semaines',
          'Un programme complet pour développer votre force sur les mouvements de base',
          '8 semaines',
          'Intermédiaire',
          'Augmenter votre force de 20% sur squat, bench et deadlift',
          'Squat, Bench Press, Deadlift, Overhead Press + exercices accessoires',
          new Date().toISOString(),
          'Musculation',
          null,
          null,
          null
        ]
      );

      db.runSync(
        `INSERT INTO programmes (coach_id, titre, description, duree, niveau, objectifs, exercices, date_creation, categorie, image, video, pdf)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          2,
          'Cardio & Endurance',
          'Améliorez votre endurance cardiovasculaire progressivement',
          '6 semaines',
          'Débutant',
          'Courir 5km sans s\'arrêter',
          'Course, intervalles, renforcement musculaire',
          new Date().toISOString(),
          'Course',
          null,
          null,
          null
        ]
      );

      db.runSync(
        `INSERT INTO participants_programmes (programme_id, utilisateur_id, date_inscription, progression)
         VALUES (?, ?, ?, ?)`,
        [1, 1, new Date().toISOString(), 35]
      );

      db.runSync(
        `INSERT INTO participants_programmes (programme_id, utilisateur_id, date_inscription, progression)
         VALUES (?, ?, ?, ?)`,
        [2, 1, new Date().toISOString(), 67]
      );

      db.runSync(
        `INSERT INTO avis_programmes (programme_id, utilisateur_id, note, commentaire, date)
         VALUES (?, ?, ?, ?, ?)`,
        [1, 1, 5, 'Programme excellent ! J\'ai gagné 15kg au squat 💪', new Date().toISOString()]
      );

      db.runSync(
        `INSERT INTO tips_coach (coach_id, titre, contenu, categorie, date, likes)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          2,
          'L\'importance de l\'échauffement',
          'Ne négligez jamais votre échauffement ! 10 minutes peuvent prévenir des semaines de blessure.',
          'Prévention',
          new Date().toISOString(),
          15
        ]
      );

      db.runSync(
        `INSERT INTO stats_coach (coach_id, date, nouveaux_followers, vues_programmes, inscriptions_programmes)
         VALUES (?, ?, ?, ?, ?)`,
        [2, new Date().toISOString(), 5, 120, 3]
      );

      console.log('✅ Données coach insérées');
    }
  } catch (error) {
    console.error('❌ Erreur insertion données coach:', error);
  }
};