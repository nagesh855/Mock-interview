import { createContext, useContext, useState, useCallback } from 'react';
import { clearStoredAuth, getStoredToken, getStoredUser } from '../services/auth';

const AuthContext = createContext(null);

const STORAGE_KEY = 'mock_auth_user';

function loadUser() {
  try {
    const storedUser = getStoredUser();
    if (storedUser) {
      return {
        ...storedUser,
        name: storedUser.full_name || storedUser.name,
        token: getStoredToken()
      };
    }
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(loadUser);

  // Keep the dashboard's name field while retaining the backend profile shape.
  const login = useCallback((userData) => {
    setUser({
      ...userData,
      name: userData.full_name || userData.name
    });
  }, []);

  const logout = useCallback(() => {
    clearStoredAuth();
    localStorage.removeItem(STORAGE_KEY);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, login, logout, isAdmin: user?.role === 'admin' }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}
