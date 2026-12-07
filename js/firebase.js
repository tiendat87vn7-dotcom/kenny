
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";

import {
    getAuth,
    signInWithEmailAndPassword,
    signOut,
    onAuthStateChanged,
    setPersistence,
    browserLocalPersistence,
    createUserWithEmailAndPassword,
    deleteUser,
    EmailAuthProvider,
    reauthenticateWithCredential,
    updateEmail,
    updatePassword
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
    getFirestore,
    doc,
    getDoc,
    collection,
    getDocs,
    query,
    where,
    setDoc,
    deleteDoc,
    onSnapshot
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyDn2iQHTrcaCS5YtC6IR4R8TxZhnPsaYFE",
    authDomain: "kenny-family.firebaseapp.com",
    projectId: "kenny-family",
    storageBucket: "kenny-family.firebasestorage.app",
    messagingSenderId: "840603096863",
    appId: "1:840603096863:web:3a6d5948db27d18a08c22a"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);

// Dùng một Firebase Auth instance riêng để Admin tạo tài khoản thành viên
// mà không làm đăng xuất tài khoản Admin đang sử dụng.
const accountCreatorApp = initializeApp(
    firebaseConfig,
    "kenny-member-account-creator"
);
export const accountCreatorAuth = getAuth(accountCreatorApp);

export {
    signInWithEmailAndPassword,
    signOut,
    onAuthStateChanged,
    setPersistence,
    browserLocalPersistence,
    createUserWithEmailAndPassword,
    deleteUser,
    EmailAuthProvider,
    reauthenticateWithCredential,
    updateEmail,
    updatePassword,
    doc,
    getDoc,
    collection,
    getDocs,
    query,
    where,
    setDoc,
    deleteDoc,
    onSnapshot
};
