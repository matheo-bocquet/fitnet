import * as SQLite from 'expo-sqlite';

const db = SQLite.openDatabaseSync('fitnet.db');

export default db;