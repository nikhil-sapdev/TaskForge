"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { auth, db, firebaseConfigured } from "@/lib/firebase";
import type { UserProfile } from "@/lib/types";

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  configured: boolean;
  signUp: (email: string, password: string, name: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOutUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function authErrorMessage(error: unknown): string {
  const code = (error as { code?: string })?.code ?? "";
  const map: Record<string, string> = {
    "auth/invalid-email": "That email address is not valid.",
    "auth/user-not-found": "No account exists for that email.",
    "auth/wrong-password": "The password is not correct.",
    "auth/invalid-credential": "The email or password is not correct.",
    "auth/email-already-in-use": "An account with that email already exists.",
    "auth/weak-password": "The password must be at least 6 characters.",
    "auth/too-many-requests": "Too many attempts. Wait a moment and try again.",
    "auth/network-request-failed": "Network error. Check your connection and try again.",
  };
  if (code && map[code]) return map[code];
  if (error instanceof Error && error.message) return error.message;
  return "Something went wrong. Please try again.";
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(firebaseConfigured);

  useEffect(() => {
    if (!firebaseConfigured || !auth) {
      setLoading(false);
      return;
    }
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        setProfile({
          uid: nextUser.uid,
          name: nextUser.displayName || nextUser.email?.split("@")[0] || "User",
          email: nextUser.email?.toLowerCase() ?? "",
          photoURL: nextUser.photoURL ?? null,
        });
        // Load the profile doc; create it if it is missing (for older accounts).
        try {
          const snap = await getDoc(doc(db!, "users", nextUser.uid));
          if (snap.exists()) {
            const data = snap.data();
            setProfile({
              uid: nextUser.uid,
              name: data.name || nextUser.displayName || "User",
              email: data.email || nextUser.email?.toLowerCase() || "",
              photoURL: data.photoURL ?? null,
            });
          } else {
            const name = nextUser.displayName || nextUser.email?.split("@")[0] || "User";
            await setDoc(doc(db!, "users", nextUser.uid), {
              name,
              email: nextUser.email?.toLowerCase() ?? "",
              photoURL: nextUser.photoURL ?? null,
              createdAt: serverTimestamp(),
            });
          }
        } catch (error) {
          console.error("Failed to load user profile", error);
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });
    return unsub;
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      loading,
      configured: firebaseConfigured,
      async signUp(email, password, name) {
        const cred = await createUserWithEmailAndPassword(auth!, email.trim(), password);
        const displayName = name.trim() || email.split("@")[0];
        await updateProfile(cred.user, { displayName });
        await setDoc(doc(db!, "users", cred.user.uid), {
          name: displayName,
          email: email.trim().toLowerCase(),
          photoURL: null,
          createdAt: serverTimestamp(),
        });
        setProfile({
          uid: cred.user.uid,
          name: displayName,
          email: email.trim().toLowerCase(),
          photoURL: null,
        });
      },
      async signIn(email, password) {
        await signInWithEmailAndPassword(auth!, email.trim(), password);
      },
      async signOutUser() {
        await signOut(auth!);
      },
    }),
    [user, profile, loading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
