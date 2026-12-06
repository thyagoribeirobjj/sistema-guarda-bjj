// Translates text for Sistema Guarda admins, for free, with Google Translate (LanguageApp).
// Lives in the site's own Google account (sistemaguarda@gmail.com) as an Apps Script web app
// (Execute as: me, Who has access: Anyone). The site finds it through the database: site/config.translatorUrl
// (readable by admins only in firestore.rules).
// Only admins can use it: their Firebase sign-in token must be able to read their own admins/<email> entry,
// which firestore.rules allows only for that person, and only if they are an admin.
const PROJECT = 'sistema-guarda-515619';
const LANGUAGES = ['pt', 'en'];
const JWT_SHAPE = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const EMAIL_SHAPE = /^[^/\s@]+@[^/\s@]+\.[^/\s@]+$/;

function doPost(event) {
  try {
    const raw = event && event.postData && event.postData.contents;
    if (!raw) return reply({ error: 'Not allowed' });
    const request = JSON.parse(raw);
    if (!isAdmin(request.idToken, request.email)) return reply({ error: 'Not allowed' });
    if (!LANGUAGES.includes(request.from) || !LANGUAGES.includes(request.to)) return reply({ error: 'Unknown language' });
    if (!Array.isArray(request.texts)) return reply({ error: 'Invalid texts' });
    const texts = request.texts.slice(0, 20)
      .map((text) => (text ? LanguageApp.translate(String(text).slice(0, 5000), request.from, request.to) : ''));
    return reply({ texts });
  } catch (error) {
    return reply({ error: 'Translation failed' });
  }
}

function isAdmin(idToken, email) {
  if (typeof idToken !== 'string' || typeof email !== 'string') return false;
  const cleanEmail = email.trim().toLowerCase();
  if (!JWT_SHAPE.test(idToken) || !EMAIL_SHAPE.test(cleanEmail) || cleanEmail.length > 254) return false;
  const url = 'https://firestore.googleapis.com/v1/projects/' + PROJECT +
    '/databases/(default)/documents/admins/' + encodeURIComponent(cleanEmail);
  const response = UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + idToken }, muteHttpExceptions: true });
  return response.getResponseCode() === 200;
}

function reply(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}
