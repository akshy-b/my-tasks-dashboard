"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { auth } from "@/lib/firebase";
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged, sendPasswordResetEmail, type User } from "firebase/auth";

const DEMO_SESSION = "taskflow-demo-session-v1";
export type AuthMode = "cloud" | "demo" | "signed-out";
type AuthContextType = {
  user: User | null; loading: boolean; mode: AuthMode;
  signup(email: string, password: string): Promise<void>;
  login(email: string, password: string): Promise<void>;
  resetPassword(email: string): Promise<void>;
  enterDemo(): void; logout(): Promise<void>;
};
const AuthContext = createContext<AuthContextType | undefined>(undefined);
function storageGet() { try { return localStorage.getItem(DEMO_SESSION); } catch { return null; } }
function storageSet(on: boolean) { try { if (on) localStorage.setItem(DEMO_SESSION, "1"); else localStorage.removeItem(DEMO_SESSION); } catch {} }
export function friendlyError(error: unknown): string {
  const code = typeof error === "object" && error && "code" in error ? String(error.code) : "";
  const authErrors: Record<string, string> = {
    "auth/invalid-credential": "Email or password is incorrect.", "auth/user-not-found": "Email or password is incorrect.",
    "auth/wrong-password": "Email or password is incorrect.", "auth/email-already-in-use": "An account with this email already exists.",
    "auth/weak-password": "Use a password of at least six characters.", "auth/invalid-email": "Enter a valid email address.",
    "auth/network-request-failed": "Network unavailable. Try again or explore demo mode.",
    "auth/too-many-requests": "Too many attempts. Please try again later.",
    "permission-denied": "Access denied. Check your account and Firestore security rules.",
    "unavailable": "Service temporarily unavailable. Please try again.",
  };
  return authErrors[code] || (error instanceof Error && !code ? error.message : "Something went wrong. Please try again.");
}
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [demo, setDemo] = useState(false);
  useEffect(() => onAuthStateChanged(auth, (nextUser) => {
    setUser(nextUser); setDemo(!nextUser && storageGet() === "1"); setLoading(false);
  }, () => { setUser(null); setDemo(storageGet() === "1"); setLoading(false); }), []);
  const login = async (email: string, password: string) => { const credential = await signInWithEmailAndPassword(auth, email.trim(), password); storageSet(false); setDemo(false); setUser(credential.user); };
  const signup = async (email: string, password: string) => { const credential = await createUserWithEmailAndPassword(auth, email.trim(), password); storageSet(false); setDemo(false); setUser(credential.user); };
  const enterDemo = () => { storageSet(true); setDemo(true); setLoading(false); };
  const logout = async () => { if (user) await signOut(auth); storageSet(false); setDemo(false); setUser(null); };
  const mode: AuthMode = user ? "cloud" : demo ? "demo" : "signed-out";
  return <AuthContext.Provider value={{ user, loading, mode, login, signup, resetPassword: email => sendPasswordResetEmail(auth, email.trim()), enterDemo, logout }}>{children}</AuthContext.Provider>;
}
export function useAuth() { const value = useContext(AuthContext); if (!value) throw new Error("AuthProvider required"); return value; }
