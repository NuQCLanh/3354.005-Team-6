// Part 6: reviews for the dish page (bottom half of dish.html, inside <section id="reviews">).
// Uses the signed-in state from auth.js (window.cometAuth) and the review routes from Part 4.
// All text goes on the page with textContent (never innerHTML): review text is typed by students.
import './auth.js'; // same module dish.html already loads; importing it waits until sign-in state is ready

const MAX_TEXT = 280;
const root = document.getElementById('reviews');
const dishId = new URLSearchParams(window.location.search).get('id');

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function formatDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function stars(count) {
  const wrap = el('span', 'star-icon');
  wrap.append(el('span', null, '★'.repeat(count) + '☆'.repeat(5 - count)));
  wrap.firstChild.setAttribute('aria-hidden', 'true');
  wrap.append(el('span', 'sr-only', `${count} out of 5 stars`));
  return wrap;
}

// ---- layout -------------------------------------------------------------------------------

const heading = el('h2', 'reviews-heading', 'Student Reviews');
const formArea = el('div');
const formStatus = el('p', 'form-status');
formStatus.setAttribute('role', 'status');
const listStatus = el('p', 'form-status');
listStatus.setAttribute('role', 'status');
const list = el('div', 'review-list');

function setStatus(node, message, isError) {
  node.textContent = message;
  node.classList.toggle('form-status-error', Boolean(isError));
}

// ---- average rating at the top of the page (kept in step with dish.js) --------------------

async function refreshSummary() {
  const target = document.getElementById('dish-rating-summary');
  if (!target) return;
  try {
    const res = await fetch(`/api/dishes/${encodeURIComponent(dishId)}`);
    if (!res.ok) return;
    const dish = await res.json();
    target.replaceChildren();
    if (dish.avgStars !== null && dish.ratingCount > 0) {
      const star = el('span', 'star-icon', '★');
      star.setAttribute('aria-hidden', 'true');
      target.append(star, el('span', null,
        `${dish.avgStars} (${dish.ratingCount} ${dish.ratingCount === 1 ? 'rating' : 'ratings'})`));
    } else {
      target.textContent = 'No ratings yet';
    }
  } catch {
    // the review list is already up to date; leave the old summary
  }
}

// ---- review list ---------------------------------------------------------------------------

function reviewCard(review) {
  const card = el('article', 'review-card');

  const top = el('div', 'review-top');
  top.append(stars(review.stars));
  top.append(el('span', 'review-author', review.author));
  top.append(el('span', 'review-date', formatDate(review.date)));
  card.append(top);

  if (review.text) card.append(el('p', 'review-text', review.text));

  const report = el('button', 'btn-secondary', 'Report');
  report.type = 'button';
  report.setAttribute('aria-label', `Report ${review.author}'s review`);
  report.addEventListener('click', () => reportReview(review, card, report));
  card.append(report);
  return card;
}

function showEmptyMessage() {
  if (!list.children.length) {
    list.append(el('p', 'message-box', 'No reviews yet. Be the first to review this dish.'));
  }
}

async function loadReviews() {
  try {
    const res = await fetch(`/api/dishes/${encodeURIComponent(dishId)}/reviews`);
    if (!res.ok) throw new Error('failed');
    const reviews = await res.json();
    list.replaceChildren(...reviews.map(reviewCard));
    showEmptyMessage();
    setStatus(listStatus, '');
  } catch {
    list.replaceChildren();
    setStatus(listStatus, "Can't reach CometEats right now. Try again.", true);
  }
}

async function reportReview(review, card, button) {
  setStatus(listStatus, '');
  button.disabled = true;
  try {
    const token = await window.cometAuth.getToken();
    if (!token) {
      setStatus(listStatus, 'Sign in with a verified UTD email to report a review.', true);
      return;
    }
    const res = await fetch(`/api/reviews/${review.id}/report`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 201) {
      const result = await res.json();
      if (result.hidden) {
        card.remove();
        showEmptyMessage();
        refreshSummary();
      }
      setStatus(listStatus, 'Reported. Thanks.');
    } else if (res.status === 409) {
      setStatus(listStatus, 'You already reported this review.', true);
    } else if (res.status === 401 || res.status === 403) {
      setStatus(listStatus, 'Please sign in with a verified UTD email.', true);
    } else {
      setStatus(listStatus, 'Could not report this review. Try again.', true);
    }
  } catch {
    setStatus(listStatus, "Can't reach CometEats right now. Try again.", true);
  } finally {
    button.disabled = false;
  }
}

// ---- review form ---------------------------------------------------------------------------

function buildForm() {
  const form = el('form', 'review-form');
  form.setAttribute('novalidate', '');

  form.append(el('h3', null, 'Write a review'));
  if (window.cometAuth.email) {
    form.append(el('p', 'review-hint', `Posting as ${window.cometAuth.email.split('@')[0]}`));
  }

  const fieldset = el('fieldset', 'star-picker');
  fieldset.append(el('legend', null, 'Your rating'));
  const choices = el('div', 'star-choices');
  for (let n = 1; n <= 5; n += 1) {
    const label = el('label', 'star-choice');
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'stars';
    input.value = String(n);
    label.append(input, el('span', null, n === 1 ? '1 star' : `${n} stars`));
    choices.append(label);
  }
  fieldset.append(choices);
  form.append(fieldset);

  const field = el('div', 'field');
  const label = el('label', null, 'Review (optional)');
  label.htmlFor = 'review-text';
  const textarea = document.createElement('textarea');
  textarea.id = 'review-text';
  textarea.rows = 4;
  textarea.maxLength = MAX_TEXT;
  textarea.setAttribute('aria-describedby', 'review-counter');
  const counter = el('span', 'review-counter', `0 / ${MAX_TEXT}`);
  counter.id = 'review-counter';
  textarea.addEventListener('input', () => {
    counter.textContent = `${textarea.value.length} / ${MAX_TEXT}`;
  });
  field.append(label, textarea, counter);
  form.append(field);

  const submit = el('button', 'btn-primary', 'Submit review');
  submit.type = 'submit';
  form.append(submit);

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const chosen = form.querySelector('input[name="stars"]:checked');
    if (!chosen) {
      setStatus(formStatus, 'Choose a star rating first.', true);
      return;
    }
    submit.disabled = true;
    setStatus(formStatus, '');
    try {
      const token = await window.cometAuth.getToken();
      const res = await fetch(`/api/dishes/${encodeURIComponent(dishId)}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ stars: Number(chosen.value), text: textarea.value }),
      });
      if (res.status === 201) {
        form.reset();
        counter.textContent = `0 / ${MAX_TEXT}`;
        setStatus(formStatus, 'Thanks! Your review was posted.');
        await Promise.all([loadReviews(), refreshSummary()]);
      } else if (res.status === 409) {
        setStatus(formStatus, 'You already reviewed this dish today.', true);
      } else if (res.status === 400) {
        const body = await res.json().catch(() => ({}));
        setStatus(formStatus, body.error || 'Check your review and try again.', true);
      } else if (res.status === 401 || res.status === 403) {
        setStatus(formStatus, 'Please sign in with a verified UTD email.', true);
      } else {
        setStatus(formStatus, 'Could not post your review. Try again.', true);
      }
    } catch {
      setStatus(formStatus, "Can't reach CometEats right now. Try again.", true);
    } finally {
      submit.disabled = false;
    }
  });
  return form;
}

function buildSignInPrompt() {
  const box = el('p', 'message-box');
  const link = el('a', null, 'Sign in to review');
  link.href = 'signin.html';
  box.append(link, document.createTextNode(' with your verified UTD email.'));
  return box;
}

// ---- start ---------------------------------------------------------------------------------

if (root && dishId && /^\d+$/.test(dishId)) {
  formArea.append(window.cometAuth.email ? buildForm() : buildSignInPrompt());
  root.append(heading, formArea, formStatus, listStatus, list);
  loadReviews();
}
