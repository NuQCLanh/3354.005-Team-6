// C1 sign-in state for the menu and dish pages (Part 3).
// Shows the signed-in email and a Sign out button in place of "Sign in",
// and exposes window.cometAuth.getToken() so pages can call protected APIs
// with   Authorization: Bearer <token>.
import { firebaseConfig } from '/firebase-config.js';

const link = document.querySelector('.btn-signin');

window.cometAuth = { getToken: async () => null, email: null };

try {
  const [{ initializeApp }, sdk] = await Promise.all([
    import('https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js'),
  ]);
  const auth = sdk.getAuth(initializeApp(firebaseConfig));
  await sdk.setPersistence(auth, sdk.browserSessionPersistence);
  await auth.authStateReady();
  const user = auth.currentUser;

  if (user && user.emailVerified && link) {
    window.cometAuth = { getToken: () => user.getIdToken(), email: user.email };
    const who = document.createElement('span');
    who.className = 'signed-in-email';
    who.textContent = user.email;
    link.textContent = 'Sign out';
    link.href = '#';
    link.addEventListener('click', async (event) => {
      event.preventDefault();
      await sdk.signOut(auth);
      location.reload();
    });
    link.before(who);
  }
} catch (error) {
  // Firebase could not load: leave the "Sign in" link as it is.
  console.warn('Sign-in state unavailable:', error.message);
}
