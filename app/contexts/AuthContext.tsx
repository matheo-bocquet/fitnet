// app/contexts/AuthContext.tsx
import React, { createContext, useState, ReactNode, useEffect } from 'react';
import db from '../../db/db';

interface User {
  id: number;
  pseudo: string;
  email: string;
  role?: string;
  verifie?: number;
}

interface AuthContextType {
  user: User | null;
  login: (email: string, password: string) => boolean;
  logout: () => void;
  isLoading: boolean;
}

export const AuthContext = createContext<AuthContextType>({
  user: null,
  login: () => false,
  logout: () => {},
  isLoading: true,
});

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Initialisation - vérifier s'il y a une session active
    // Pour l'instant, on met juste isLoading à false
    setIsLoading(false);
  }, []);

  const login = (email: string, password: string) => {
    // Normaliser les valeurs (déjà fait dans LoginScreen, mais par sécurité)
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedPassword = password.trim();

    console.log('=== Tentative de connexion ===');
    console.log('Email:', normalizedEmail);
    console.log('Longueur password:', normalizedPassword.length);

    try {
      // D'abord, vérifier tous les utilisateurs en base pour debug
      const allUsers = db.getAllSync(`SELECT id, pseudo, email FROM utilisateurs`);
      console.log('Tous les utilisateurs en base:', allUsers);

      // Ensuite, chercher l'utilisateur avec email et password
      const result = db.getAllSync<User>(
        `SELECT id, pseudo, email, role, verifie FROM utilisateurs WHERE email = ? AND mot_de_passe = ?`,
        [normalizedEmail, normalizedPassword]
      );

      console.log('Résultat de la requête login:', result);

      if (result.length > 0) {
        setUser(result[0]);
        console.log('✅ Connexion réussie pour:', result[0].pseudo);
        return true;
      } else {
        // Debug : vérifier si l'email existe
        const emailCheck = db.getAllSync(
          `SELECT id, email FROM utilisateurs WHERE email = ?`,
          [normalizedEmail]
        );
        
        if (emailCheck.length > 0) {
          console.log('❌ Email trouvé mais mot de passe incorrect');
          
          // Debug supplémentaire : vérifier le mot de passe stocké
          const passwordCheck = db.getAllSync(
            `SELECT mot_de_passe, LENGTH(mot_de_passe) as pwd_length FROM utilisateurs WHERE email = ?`,
            [normalizedEmail]
          );
          console.log('Info mot de passe en base:', passwordCheck);
        } else {
          console.log('❌ Email non trouvé dans la base');
        }
        
        return false;
      }
    } catch (error) {
      console.error('❌ Erreur lors de la connexion:', error);
      return false;
    }
  };

  const logout = () => {
    console.log('Déconnexion de:', user?.pseudo);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
};