import { firebaseConfig } from '/firebase-config.js';
import { passwordChecks, strongPassword } from '/password-policy.mjs';

const el = id => document.getElementById(id);
const status = message => { el('status').textContent = message; };
const homeStatus = message => { el('home-status').textContent = message; };
const messages = {
  'auth/operation-not-allowed': 'Enable Email/Password in Firebase Authentication → Sign-in method.',
  'auth/configuration-not-found': 'Open Authentication in the Firebase console and enable Email/Password.',
  'auth/unauthorized-domain': 'Add localhost in Firebase Authentication → Settings → Authorized domains.',
  'auth/invalid-api-key': 'Check the Firebase web configuration in public/firebase-config.js.',
  'auth/api-key-not-valid.-please-pass-a-valid-api-key.': 'Check the Firebase web configuration in public/firebase-config.js.',
  'auth/email-already-in-use': 'This email already has an account. Use Sign in instead.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/invalid-credential': 'Sign-in failed. Check your email and password.',
  'auth/weak-password': 'Choose a stronger password that meets the rules below.',
  'auth/password-does-not-meet-requirements': 'Choose a password that meets the rules below.',
  'auth/too-many-requests': 'Firebase is limiting requests. Wait before trying again.',
  'auth/network-request-failed': 'Could not reach Firebase. Check your connection.',
};

let mode = 'login';
function setMode(next) {
  mode = next;
  const register = mode === 'register';
  el('login-tab').setAttribute('aria-pressed', String(!register));
  el('register-tab').setAttribute('aria-pressed', String(register));
  el('title').textContent = register ? 'Pull up a chair.' : 'Good to see you.';
  el('subtitle').textContent = register
    ? 'Create an account with any email address. We will verify it is yours.'
    : 'Sign in and make yourself at home.';
  el('submit').firstChild.textContent = register ? 'Create account ' : 'Sign in ';
  el('password').autocomplete = register ? 'new-password' : 'current-password';
  el('password').placeholder = register ? 'Create a strong password' : 'Enter your password';
  el('password-guide').hidden = !register;
  updateGuide();
}
function updateGuide() {
  const checks = passwordChecks(el('password').value);
  for (const item of el('password-guide').querySelectorAll('li[data-rule]')) {
    const met = Boolean(checks[item.dataset.rule]);
    item.classList.toggle('pass', met);
    item.setAttribute('aria-label', `${item.textContent}: ${met ? 'met' : 'not met'}`);
  }
}
function showView(view, email = '') {
  el('auth-view').hidden = view === 'home';
  el('home-view').hidden = view !== 'home';
  el('form').hidden = view === 'verify';
  el('verify-panel').hidden = view !== 'verify';
  el('account-email').textContent = email;
  if (view === 'verify') {
    el('verify-copy').textContent = `We sent a verification link to ${email}. Open it, then come back and continue.`;
  }
  const path = view === 'home' ? '/home' : '/';
  if (location.pathname !== path) history.replaceState(null, '', path);
}

try {
  const [{ initializeApp }, sdk] = await Promise.all([
    import('https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js'),
  ]);
  const auth = sdk.getAuth(initializeApp(firebaseConfig));
  await sdk.setPersistence(auth, sdk.browserSessionPersistence);
  let busy = false;

  function render() {
    el('controls').disabled = busy;
    for (const id of ['check', 'resend', 'switch-account', 'signout']) el(id).disabled = busy;
  }
  async function action(fn, report = status) {
    if (busy) return;
    busy = true; render();
    try { await fn(); }
    catch (error) { report(messages[error.code] || error.message || 'The action failed. Try again.'); }
    finally { busy = false; render(); }
  }
  function credentials() {
    const email = el('email').value.trim().toLowerCase();
    // Any domain is accepted; Firebase email verification proves ownership.
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid email address.');
    return { email, password: el('password').value };
  }
  // Asks the C5 gateway, not just the browser, whether this account may act.
  async function enterIfAllowed() {
    const user = auth.currentUser;
    if (!user) throw new Error('Sign in first.');
    await sdk.reload(user);
    if (!user.emailVerified) { showView('verify', user.email); status('Your email is not verified yet.'); return; }
    const token = await user.getIdToken(true);
    const response = await fetch('/api/auth/check', { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(`${response.status}: ${result.error || 'Access check failed.'}`);
    showView('home', result.email);
    homeStatus(result.message || 'Your verified account is ready.');
  }

  el('login-tab').addEventListener('click', () => setMode('login'));
  el('register-tab').addEventListener('click', () => setMode('register'));
  el('password').addEventListener('input', updateGuide);
  el('toggle-password').addEventListener('click', () => {
    const show = el('password').type === 'password';
    el('password').type = show ? 'text' : 'password';
    el('toggle-password').textContent = show ? 'Hide' : 'Show';
    el('toggle-password').setAttribute('aria-pressed', String(show));
  });
  el('form').addEventListener('submit', event => {
    event.preventDefault();
    action(async () => {
      const { email, password } = credentials();
      if (mode === 'register') {
        if (!strongPassword(password)) throw new Error('Your password does not meet every rule below.');
        const result = await sdk.createUserWithEmailAndPassword(auth, email, password);
        el('password').value = ''; updateGuide();
        await sdk.sendEmailVerification(result.user);
        showView('verify', result.user.email);
        status('Account created. Verification email sent; check your spam folder too.');
        return;
      }
      await sdk.signInWithEmailAndPassword(auth, email, password);
      el('password').value = '';
      await enterIfAllowed();
    });
  });
  el('check').addEventListener('click', () => action(enterIfAllowed));
  el('resend').addEventListener('click', () => action(async () => {
    if (!auth.currentUser) throw new Error('Sign in first.');
    await sdk.reload(auth.currentUser);
    if (auth.currentUser.emailVerified) { await enterIfAllowed(); return; }
    await sdk.sendEmailVerification(auth.currentUser);
    status('Verification email sent again. Check your inbox and spam folder.');
  }));
  const signOut = report => action(async () => {
    await sdk.signOut(auth);
    showView('auth'); setMode('login');
    status('Signed out.');
  }, report);
  el('switch-account').addEventListener('click', () => signOut(status));
  el('signout').addEventListener('click', () => signOut(homeStatus));

  setMode('login');
  await auth.authStateReady();
  if (auth.currentUser) await action(enterIfAllowed);
  else { showView('auth'); status('Ready. Sign in, or create an account with any email address.'); }
  render();
} catch (error) {
  status(messages[error.code] || 'Firebase could not load. Check your internet connection and refresh.');
}
