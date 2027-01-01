import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { ensureUserProfile } from '../lib/firestoreService';
import type { ThemeMode, UserProfile } from '../types/cadence';

interface AuthThemeContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  authError: string | null;
  signingIn: boolean;
  theme: ThemeMode;
  setTheme: (next: ThemeMode) => void;
  toggleTheme: () => void;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthThemeContext = createContext<AuthThemeContextValue | null>(null);

function readInitialTheme(): ThemeMode {
  return 'dark';
}

export function AuthThemeProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [theme, setThemeState] = useState<ThemeMode>(readInitialTheme);

  const applyThemeDom = useCallback(() => {
    document.documentElement.classList.add('dark');
    try {
      window.localStorage.setItem('cadence_theme', 'dark');
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    applyThemeDom();
  }, [applyThemeDom]);

  const setTheme = useCallback(() => {
    setThemeState('dark');
    applyThemeDom();
  }, [applyThemeDom]);

  const toggleTheme = useCallback(() => {
    setThemeState('dark');
    applyThemeDom();
  }, [applyThemeDom]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthError(null);
      if (firebaseUser) {
        try {
          const ref = doc(db, 'users', firebaseUser.uid);
          const snap = await getDoc(ref);
          if (!snap.exists()) {
            await ensureUserProfile(
              firebaseUser.uid,
              firebaseUser.displayName || 'Cadence Member',
              firebaseUser.email || '',
              firebaseUser.photoURL || '',
              readInitialTheme()
            );
          }
        } catch (err) {
          console.error('Failed to ensure profile:', err);
          setAuthError('Could not initialize your workspace profile.');
        }
      } else {
        setProfile(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid) return;
    const path = `users/${uid}`;
    const unsub = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as UserProfile;
          setProfile(data);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, path);
      }
    );
    return unsub;
  }, [authReady, uid]);

  const signInWithGoogle = useCallback(async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in was cancelled.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('Could not complete Google sign-in. Please allow popups and try again.');
      }
    } finally {
      setSigningIn(false);
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await signOut(auth);
      setProfile(null);
    } catch (err) {
      console.error('Sign out error:', err);
    }
  }, []);

  return (
    <AuthThemeContext.Provider
      value={{
        user,
        profile,
        authReady,
        authError,
        signingIn,
        theme,
        setTheme,
        toggleTheme,
        signInWithGoogle,
        logout,
      }}
    >
      {children}
    </AuthThemeContext.Provider>
  );
}

export function useAuthTheme() {
  const ctx = useContext(AuthThemeContext);
  if (!ctx) throw new Error('useAuthTheme must be used inside AuthThemeProvider');
  return ctx;
}
