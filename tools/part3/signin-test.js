import { firebaseConfig } from '/firebase-config.js';
const el = id => document.getElementById(id);
const status = message => { el('status').textContent = message; };
const messages = {
  'auth/operation-not-allowed': 'Enable Email/Password in Firebase Authentication → Sign-in method.',
  'auth/configuration-not-found': 'Open Authentication in the Firebase console and enable Email/Password.',
  'auth/unauthorized-domain': 'Add localhost in Firebase Authentication → Settings → Authorized domains.',
  'auth/invalid-api-key': 'Check the Firebase web configuration in public/firebase-config.js.',
  'auth/email-already-in-use': 'This email already has an account. Use Sign in instead.',
  'auth/invalid-credential': 'Sign-in failed. Check your email and password.',
  'auth/weak-password': 'Choose a stronger password that meets the Firebase password policy.',
  'auth/password-does-not-meet-requirements': 'Choose a password that meets the Firebase password policy.',
  'auth/too-many-requests': 'Firebase is limiting requests. Wait before trying again.',
  'auth/network-request-failed': 'Could not reach Firebase. Check your connection.',
};
try {
  const [{ initializeApp }, sdk] = await Promise.all([
    import('https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js'),
  ]);
  const auth = sdk.getAuth(initializeApp(firebaseConfig));
  await sdk.setPersistence(auth, sdk.browserSessionPersistence);
  let busy = false;
  function render() {
    const user = auth.currentUser;
    el('controls').disabled = busy;
    el('identity').textContent = user ? `${user.email} — ${user.emailVerified ? 'email verified' : 'email not yet verified'}` : 'Not signed in.';
    for (const id of ['check', 'resend', 'signout']) el(id).disabled = busy || !user;
  }
  async function action(fn) {
    if (busy) return;
    busy = true; render();
    try { await fn(); }
    catch (error) { status(messages[error.code] || error.message || 'The action failed. Try again.'); }
    finally { busy = false; render(); }
  }
  function credentials() {
    const email = el('email').value.trim().toLowerCase();
    if (!/^[^\s@]+@utdallas\.edu$/.test(email)) throw new Error('Use your @utdallas.edu email.');
    return { email, password: el('password').value };
  }
  async function checkAccess() {
    if (!auth.currentUser) throw new Error('Sign in first.');
    await sdk.reload(auth.currentUser);
    const token = await auth.currentUser.getIdToken(true);
    const response = await fetch('/api/auth/check', {
      method: 'POST', headers: { Authorization: `Bearer ${token}` },
    });
    const result = await response.json();
    status(response.ok ? `Success: ${result.message}` : `${response.status}: ${result.error}`);
  }
  el('form').addEventListener('submit', event => {
    event.preventDefault();
    action(async () => {
      const { email, password } = credentials();
      await sdk.signInWithEmailAndPassword(auth, email, password);
      el('password').value = '';
      await checkAccess();
    });
  });
  el('register').addEventListener('click', () => {
    if (!el('form').reportValidity()) return;
    action(async () => {
      const { email, password } = credentials();
      const result = await sdk.createUserWithEmailAndPassword(auth, email, password);
      el('password').value = '';
      status('Account created. Sending the verification email…');
      await sdk.sendEmailVerification(result.user);
      status('Verification email sent. Open the link in your UTD inbox, then return and click Refresh verification and check access.');
    });
  });
  el('check').addEventListener('click', () => action(checkAccess));
  el('resend').addEventListener('click', () => action(async () => {
    if (!auth.currentUser) throw new Error('Sign in first.');
    await sdk.reload(auth.currentUser);
    if (auth.currentUser.emailVerified) { status('Email is already verified. Click Refresh verification and check access.'); return; }
    await sdk.sendEmailVerification(auth.currentUser);
    status('Verification email sent. Check your inbox and spam folder.');
  }));
  el('signout').addEventListener('click', () => action(async () => {
    await sdk.signOut(auth); status('Signed out.');
  }));
  sdk.onAuthStateChanged(auth, render);
  render(); status('Ready. Register a UTD account or sign in with one you already created.');
} catch (error) {
  status(messages[error.code] || 'Firebase could not load. Check your internet connection and refresh.');
}
