import { initializeApp } from "https://www.gstatic.com/firebasejs/10.11.0/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, onAuthStateChanged, signOut, updateProfile } from "https://www.gstatic.com/firebasejs/10.11.0/firebase-auth.js";
import { getFirestore, doc, setDoc, getDoc, updateDoc, arrayUnion } from "https://www.gstatic.com/firebasejs/10.11.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBvhvcR484H-ef5x4yvEgdETxK-SYadIZQ",
  authDomain: "mediai-747f0.firebaseapp.com",
  projectId: "mediai-747f0",
  storageBucket: "mediai-747f0.firebasestorage.app",
  messagingSenderId: "659161361664",
  appId: "1:659161361664:web:e1b332dce8e3edb81f17e5",
  measurementId: "G-JYGEPPWQ1C"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

window.firebaseAuth = auth;
window.firebaseDb = db;
window.firebaseDoc = doc;
window.firebaseGetDoc = getDoc;
window.firebaseUpdateDoc = updateDoc;
window.firebaseArrayUnion = arrayUnion;

// Auth State Observer
onAuthStateChanged(auth, (user) => {
    const authLinks = document.querySelectorAll('.auth-link');
    const guestLinks = document.querySelectorAll('.guest-link');
    
    if (user) {
        // User is signed in
        authLinks.forEach(el => el.style.display = 'block');
        guestLinks.forEach(el => el.style.display = 'none');
        
        // If on login/register, redirect to dashboard
        if (window.location.pathname.includes('login.html') || window.location.pathname.includes('register.html')) {
            window.location.href = 'dashboard.html';
        }
    } else {
        // User is signed out
        authLinks.forEach(el => el.style.display = 'none');
        guestLinks.forEach(el => el.style.display = 'block');
        
        // Protect dashboard
        if (window.location.pathname.includes('dashboard.html')) {
            window.location.href = 'login.html';
        }
    }
});

// Logout function globally available
window.logoutUser = () => {
    signOut(auth).then(() => {
        window.location.href = 'index.html';
    }).catch((error) => {
        console.error("Sign out error", error);
    });
};

export { auth, db, createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile, doc, setDoc, getDoc, updateDoc, arrayUnion };
