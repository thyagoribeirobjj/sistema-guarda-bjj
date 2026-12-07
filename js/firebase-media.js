// The database calls for each move's video, diagram and minimum belt (site/media, diagrams/{id}), and the translator.
// Part of js/firebase.js, which holds the connection; who may read or change what is in firestore.rules.
import { database, site, forget, read, write } from './firebase.js';

// ---- each move's video, diagram and minimum belt ----
// site/media holds { diagramsHidden?: true, techniques: { <id>: { video: <YouTube id>, diagram: true, diagramHidden?: true, minBelt: 'blue' } } }.
// minBelt is set only where an admin gave the move a minimum belt; without it the move is for everyone.
// diagramsHidden hides every diagram from students at once; diagramHidden hides one move while keeping its image.
// The diagram image itself sits in diagrams/<id> and is read only when someone opens that move.

export async function loadMediaState({ fresh = false, strict = false } = {}) {
  const readMedia = site('media', fresh);
  const doc = strict ? await readMedia : await readMedia.catch(() => null);
  return { techniques: doc?.techniques || {}, diagramsHidden: Boolean(doc?.diagramsHidden) };
}

export async function loadMedia({ fresh = false } = {}) {
  return (await loadMediaState({ fresh })).techniques;
}

async function saveMediaField(id, field, value) {
  const { db, fb } = database();
  const change = { [field]: value === null ? fb.deleteField() : value };
  // Explicitly clear any legacy updatedBy email from the public site/media document.
  await fb.setDoc(fb.doc(db, 'site/media'),
    { techniques: { [id]: change }, updatedBy: fb.deleteField(), updatedAt: fb.serverTimestamp() },
    { merge: true });
  forget('media');
}

export function saveVideo(id, videoId) {
  return saveMediaField(id, 'video', videoId);
}

// '' clears the minimum belt: the technique is for everyone.
export function saveMinBelt(id, belt) {
  return saveMediaField(id, 'minBelt', belt || null);
}

export async function loadDiagram(id) {
  const doc = await read(`diagrams/${id}`);
  if (!doc) return null;
  if (Array.isArray(doc.steps) && doc.steps.length) return { steps: doc.steps };
  if (doc.image) return { image: doc.image };
  return null;
}

export async function saveDiagram(id, image) {
  await write(`diagrams/${id}`, { image });
  await saveMediaField(id, 'diagram', true);
}

export async function saveDiagramSteps(id, steps) {
  await write(`diagrams/${id}`, { steps });
  await saveMediaField(id, 'diagram', true);
}

export function saveDiagramHidden(id, hidden) {
  return saveMediaField(id, 'diagramHidden', hidden ? true : null);
}

export async function saveAllDiagramsHidden(hidden) {
  const { db, fb } = database();
  await fb.setDoc(fb.doc(db, 'site/media'),
    { diagramsHidden: hidden ? true : fb.deleteField(), updatedBy: fb.deleteField(), updatedAt: fb.serverTimestamp() },
    { merge: true });
  forget('media');
}

export async function removeDiagram(id) {
  const { db, fb } = database();
  await fb.deleteDoc(fb.doc(db, `diagrams/${id}`));
  await fb.setDoc(fb.doc(db, 'site/media'),
    { techniques: { [id]: { diagram: fb.deleteField(), diagramHidden: fb.deleteField() } }, updatedBy: fb.deleteField(), updatedAt: fb.serverTimestamp() },
    { merge: true });
  forget('media');
}

// ---- translation ----
// A small Google Apps Script (docs/translator.gs) translates for admins only. Its address is in site/config.

export async function translate(texts, from, to) {
  const config = await read('site/config');
  if (!config?.translatorUrl) throw new Error('No translator configured (site/config.translatorUrl).');
  const user = database().auth.currentUser;
  const response = await fetch(config.translatorUrl, {
    method: 'POST',
    body: JSON.stringify({ idToken: await user.getIdToken(), email: user.email, texts, from, to }),
  });
  const result = await response.json();
  if (!result.texts) throw new Error(result.error || 'Translation failed.');
  return result.texts;
}
