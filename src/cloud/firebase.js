import {initializeApp} from 'firebase/app';
import {getAuth,createUserWithEmailAndPassword,signInWithEmailAndPassword,signInWithPopup,
  GoogleAuthProvider,sendEmailVerification,sendPasswordResetEmail,signOut,reload,onAuthStateChanged} from 'firebase/auth';
import {firebaseConfig} from './config.js';

const auth=getAuth(initializeApp(firebaseConfig,'Shortfuse'));
auth.languageCode='vi';
export const watch=callback=>onAuthStateChanged(auth,callback);
export async function current(){
  await auth.authStateReady();
  return auth.currentUser;
}
export async function login(email,password){
  return (await signInWithEmailAndPassword(auth,email,password)).user;
}
export async function register(email,password){
  const {user}=await createUserWithEmailAndPassword(auth,email,password);
  await sendEmailVerification(user);
  return user;
}
export async function google(){
  const provider=new GoogleAuthProvider();
  provider.setCustomParameters({prompt:'select_account'});
  return (await signInWithPopup(auth,provider)).user;
}
export const reset=email=>sendPasswordResetEmail(auth,email);
export const resend=()=>sendEmailVerification(auth.currentUser);
export const logout=()=>signOut(auth);
export async function recheck(){
  const user=await current();
  if(!user)throw Error('auth');
  await reload(user);
  await user.getIdToken(true);
  return user;
}
