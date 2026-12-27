import { getApp, getApps, initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "AIzaSyCCRG8MOc450t1zroDrE8fmOCPTBtHXYGA",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "mytasksdashboard-89948.firebaseapp.com",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "mytasksdashboard-89948",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "mytasksdashboard-89948.firebasestorage.app",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "1002855011002",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "1:1002855011002:web:84c76ef9939848f03fa883",
  measurementId: "G-04Q30LRDHM"
};

// The emulator option is development-only and always uses a disposable demo project.
const useEmulators = process.env.NODE_ENV === "development" && process.env.NEXT_PUBLIC_FIREBASE_EMULATORS === "true";
const config = useEmulators ? { apiKey: "demo-key", projectId: "demo-taskflow", authDomain: "demo-taskflow.firebaseapp.com", appId: "1:123456789:web:demo" } : firebaseConfig;
const app = getApps().length ? getApp() : initializeApp(config);
export const auth = getAuth(app);
export const db = getFirestore(app);

if (useEmulators && typeof window !== "undefined" && !auth.emulatorConfig) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
}
