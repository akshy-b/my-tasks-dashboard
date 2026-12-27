"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { auth } from "@/lib/firebase";
import { browserLocalPersistence, browserSessionPersistence, createUserWithEmailAndPassword, setPersistence, signInWithEmailAndPassword, signOut, onAuthStateChanged, sendPasswordResetEmail, sendEmailVerification, updateProfile, reload, type User } from "firebase/auth";

const DEMO_SESSION = "taskflow-demo-session-v1";
export type AuthMode = "cloud" | "demo" | "signed-out";
type AuthContextType = {
  user: User | null; loading: boolean; mode: AuthMode;
  signup(name: string, email: string, password: string, remember: boolean): Promise<void>;
  login(email: string, password: string, remember: boolean): Promise<void>;
  resetPassword(email: string): Promise<void>;
  updateName(name: string): Promise<void>;
  sendVerification(): Promise<void>;
  refreshProfile(): Promise<boolean>;
  enterDemo(): void; logout(): Promise<void>;
};
const AuthContext = createContext<AuthContextType | undefined>(undefined);
function storageGet() { try { return localStorage.getItem(DEMO_SESSION); } catch { return null; } }
function storageSet(on: boolean) { try { if (on) localStorage.setItem(DEMO_SESSION, "1"); else localStorage.removeItem(DEMO_SESSION); } catch {} }
function requireUser() { if (!auth.currentUser) throw new Error("Sign in to manage your account."); return auth.currentUser; }
function validName(name: string) { const trimmed = name.trim(); if (!trimmed || trimmed.length > 60) throw new Error("Enter your name (1–60 characters)."); return trimmed; }
export function friendlyError(error: unknown): string {
  const code = typeof error === "object" && error && "code" in error ? String(error.code) : "";
  const authErrors: Record<string, string> = {
    "auth/invalid-credential": "Email or password is incorrect.", "auth/user-not-found": "Email or password is incorrect.",
    "auth/wrong-password": "Email or password is incorrect.", "auth/email-already-in-use": "An account with this email already exists.",
    "auth/weak-password": "Your password does not meet the account requirements.", "auth/invalid-email": "Enter a valid email address.",
    "auth/network-request-failed": "Network unavailable. Try again or explore demo mode.",
    "auth/too-many-requests": "Too many attempts. Please try again later.",
    "auth/operation-not-allowed": "Email sign-in is not enabled in Firebase Authentication. Contact the administrator.",
    "auth/user-disabled": "This account has been disabled.",
    "auth/requires-recent-login": "Please sign out and sign in again before changing account settings.",
    "permission-denied": "Access denied. Check your account and Firestore security rules.",
    "unavailable": "Service temporarily unavailable. Please try again.",
  };
  return authErrors[code] || (error instanceof Error && !code ? error.message : "Something went wrong. Please try again.");
}
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [demo, setDemo] = useState(false);
  const [, refresh] = useState(0);
  useEffect(() => onAuthStateChanged(auth, (nextUser) => {
    setUser(nextUser); setDemo(!nextUser && storageGet() === "1"); setLoading(false);
  }, () => { setUser(null); setDemo(storageGet() === "1"); setLoading(false); }), []);
  const setMode = (current: User) => { storageSet(false); setDemo(false); setUser(current); refresh(value => value + 1); };
  const login = async (email: string, password: string, remember: boolean) => {
    await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
    const credential = await signInWithEmailAndPassword(auth, email.trim(), password); setMode(credential.user);
  };
  const signup = async (name: string, email: string, password: string, remember: boolean) => {
    const displayName = validName(name);
    await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
    const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
    // Account creation is successful even if a profile update fails; settings can retry it.
    try { await updateProfile(credential.user, { displayName }); }
    finally { setMode(credential.user); }
  };
  const updateName = async (name: string) => { const current = requireUser(); await updateProfile(current, { displayName: validName(name) }); setMode(current); };
  const refreshProfile = async () => { const current = requireUser(); await reload(current); await current.getIdToken(true); setMode(current); return current.emailVerified; };
  const sendVerification = async () => { const current = requireUser(); if (!current.emailVerified) await sendEmailVerification(current); };
  const enterDemo = () => { storageSet(true); setDemo(true); setLoading(false); };
  const logout = async () => { if (user) await signOut(auth); storageSet(false); setDemo(false); setUser(null); };
  const mode: AuthMode = user ? "cloud" : demo ? "demo" : "signed-out";
  return <AuthContext.Provider value={{ user, loading, mode, login, signup, resetPassword: email => sendPasswordResetEmail(auth, email.trim()), updateName, sendVerification, refreshProfile, enterDemo, logout }}>{children}</AuthContext.Provider>;
}
export function useAuth() { const value = useContext(AuthContext); if (!value) throw new Error("AuthProvider required"); return value; }
