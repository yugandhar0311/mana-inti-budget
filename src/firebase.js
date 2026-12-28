import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  setDoc,
  onSnapshot,
} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyDbf_5-p5qCCt5syrMXukQscwmZ_CQ5bjI',
  authDomain: 'mana-inti-budget-4c167.firebaseapp.com',
  projectId: 'mana-inti-budget-4c167',
  storageBucket: 'mana-inti-budget-4c167.firebasestorage.app',
  messagingSenderId: '19938684623',
  appId: '1:19938684623:web:84687eeb92a4f2406551ba',
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();

export const loginWithGoogle = () => signInWithPopup(auth, googleProvider);
export const logoutUser = () => signOut(auth);
export const watchAuthState = (callback) => onAuthStateChanged(auth, callback);

export const saveCloudData = async (userId, data) => {
  if (!userId) return;
  const userDocRef = doc(db, 'users', userId, 'budgetData', 'main');
  await setDoc(userDocRef, { ...data, updatedAt: Date.now() }, { merge: true });
};

export const listenCloudData = (userId, callback) => {
  if (!userId) return () => {};
  const userDocRef = doc(db, 'users', userId, 'budgetData', 'main');
  return onSnapshot(userDocRef, (snapshot) => {
    if (snapshot.exists()) {
      callback(snapshot.data());
    }
  });
};
