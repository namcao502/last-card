// Everything the auth context needs from Firebase, in one module so it can be loaded after the first paint.
export { onAuthStateChanged, signInWithPopup, signInWithCredential, signOut, GoogleAuthProvider } from 'firebase/auth';
export { auth } from './auth';
