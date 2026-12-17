import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import type { User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { BOOTSTRAP_ADMIN_EMAIL, COLLECTIONS } from '../config/schema';
import {
  auth,
  db,
  formatUserFriendlyError,
  googleProvider,
  isFirebasePlaceholder,
} from '../lib/firebase';
import { verifyServerSession } from '../lib/api';
import type { UserProfile, UserRole } from '../types';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  role: UserRole;
  isAdmin: boolean;
  isEditorOrAdmin: boolean;
  isActiveStaff: boolean;
  serverVerified: boolean;
  authError: string | null;
  signingIn: boolean;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [serverVerified, setServerVerified] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const syncUserProfile = useCallback(async (firebaseUser: User) => {
    const email = (firebaseUser.email || '').toLowerCase();
    const isBootstrap =
      Boolean(firebaseUser.emailVerified) && email === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();

    const userRef = doc(db, COLLECTIONS.users, firebaseUser.uid);
    const snap = await getDoc(userRef);

    let resolved: UserProfile;
    if (!snap.exists()) {
      const initialRole: UserRole = isBootstrap ? 'admin' : 'viewer';
      const initialStatus = isBootstrap ? 'active' : 'pending';
      const payload = {
        uid: firebaseUser.uid,
        displayName: (firebaseUser.displayName || email.split('@')[0] || 'User').slice(0, 120),
        email,
        phone: '',
        role: initialRole,
        status: initialStatus,
        avatarUrl: (firebaseUser.photoURL || '').slice(0, 600),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(userRef, payload);

      if (isBootstrap) {
        const adminRef = doc(db, COLLECTIONS.admins, firebaseUser.uid);
        const adminSnap = await getDoc(adminRef);
        if (!adminSnap.exists()) {
          await setDoc(adminRef, {
            uid: firebaseUser.uid,
            email,
            displayName: payload.displayName,
            addedBy: firebaseUser.uid,
            createdAt: serverTimestamp(),
          });
        }
      }
      resolved = {
        id: firebaseUser.uid,
        uid: firebaseUser.uid,
        displayName: payload.displayName,
        email,
        phone: '',
        role: initialRole,
        status: initialStatus,
        avatarUrl: payload.avatarUrl,
      };
    } else {
      const data = snap.data() as Omit<UserProfile, 'id'>;
      resolved = {
        id: snap.id,
        ...data,
        role: isBootstrap ? 'admin' : data.role,
        status: isBootstrap ? 'active' : data.status,
      };
    }

    setProfile(resolved);

    try {
      const session = await verifyServerSession();
      setServerVerified(true);
      if (session.role !== resolved.role || session.status !== resolved.status) {
        setProfile((prev) =>
          prev ? { ...prev, role: session.role, status: session.status } : prev
        );
      }
    } catch {
      setServerVerified(false);
    }
  }, []);

  useEffect(() => {
    if (isFirebasePlaceholder) {
      setAuthReady(true);
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setAuthError(null);
      if (!firebaseUser) {
        setUser(null);
        setProfile(null);
        setServerVerified(false);
        setAuthReady(true);
        return;
      }
      setUser(firebaseUser);
      try {
        await syncUserProfile(firebaseUser);
      } catch (err) {
        setAuthError(formatUserFriendlyError(err));
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, [syncUserProfile]);

  const signInWithGoogle = useCallback(async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(formatUserFriendlyError(err));
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
    setServerVerified(false);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (auth.currentUser) {
      await syncUserProfile(auth.currentUser);
    }
  }, [syncUserProfile]);

  const role: UserRole = profile?.role || 'viewer';
  const isAdmin = role === 'admin' && profile?.status === 'active';
  const isEditorOrAdmin = (role === 'admin' || role === 'editor') && profile?.status === 'active';
  const isActiveStaff =
    (role === 'admin' || role === 'editor' || role === 'reporter') &&
    profile?.status === 'active';

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        role,
        isAdmin,
        isEditorOrAdmin,
        isActiveStaff,
        serverVerified,
        authError,
        signingIn,
        signInWithGoogle,
        signOutUser,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
