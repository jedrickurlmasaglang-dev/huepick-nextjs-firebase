import { initializeApp, getApps } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyCVqz2nlCSKJg45CXf7A-tCEPYl2z6cqF4",
  authDomain: "huepick-c0a3d.firebaseapp.com",
  projectId: "huepick-c0a3d",
  storageBucket: "huepick-c0a3d.firebasestorage.app",
  messagingSenderId: "404044029844",
  appId: "1:404044029844:web:b52a1afa6f088d6fbfb981",
  measurementId: "G-GNP91KBRNJ",
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
export const auth = getAuth(app);
export const db = getFirestore(app);