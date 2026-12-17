const express = require('express');
const { randomBytes, timingSafeEqual } = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
const { mkdirSync } = require('node:fs');
const path = require('node:path');
const { normalizeUrl, hashPassword, matchesPassword } = require('./helpers');

const SESSION_MS = 24 * 60 * 60 * 1000;
const COOKIE = 'tiny_session';
const token = () => randomBytes(24).toString('base64url');

function createApp(databasePath) {
  const db = new DatabaseSync(databasePath);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000');
  if (databasePath !== ':memory:') db.exec('PRAGMA journal_mode = WAL');
  db.exec(
    'CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, password TEXT NOT NULL);' +
    'CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, csrf TEXT NOT NULL, expires INTEGER NOT NULL, user_id INTEGER REFERENCES users(id));' +
    'CREATE TABLE IF NOT EXISTS links (code TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), destination TEXT NOT NULL, visits INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);' +
    'CREATE INDEX IF NOT EXISTS links_user_created_idx ON links (user_id, created_at DESC, code);' +
    'CREATE INDEX IF NOT EXISTS sessions_expires_idx ON sessions (expires);'
  );
  const sessionLookup = db.prepare('SELECT sessions.*, users.email FROM sessions LEFT JOIN users ON users.id = sessions.user_id WHERE sessions.id = ? AND expires > ?');
  const sessionInsert = db.prepare('INSERT INTO sessions VALUES (?, ?, ?, ?)');
  const sessionDelete = db.prepare('DELETE FROM sessions WHERE id = ?');
  const expiredSessions = db.prepare('DELETE FROM sessions WHERE expires <= ?');
  const listLinks = db.prepare('SELECT * FROM links WHERE user_id = ? ORDER BY created_at DESC, code');
  const visitLink = db.prepare('UPDATE links SET visits = visits + 1 WHERE code = ? RETURNING destination');
  const app = express();
  app.disable('x-powered-by');
  app.set('views', path.join(__dirname, 'views'));
  app.set('view engine', 'ejs');
  app.use((req, res, next) => {
    res.set('Content-Security-Policy', "default-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
    res.set('Referrer-Policy', 'no-referrer');
    res.set('X-Content-Type-Options', 'nosniff');
    next();
  });
  app.use(express.static(path.join(__dirname, 'public')));
  app.get('/u/:code', (req, res) => {
    const link = visitLink.get(req.params.code);
    if (!link) return res.status(404).render('error', { title: 'Short link not found', email: null });
    res.set('Cache-Control', 'no-store').redirect(302, link.destination);
  });
  app.use(express.urlencoded({ extended: false, limit: '12kb' }));

  function startSession(req, res, userId = null) {
    const id = token();
    const csrf = token();
    expiredSessions.run(Date.now());
    sessionInsert.run(id, csrf, Date.now() + SESSION_MS, userId);
    res.cookie(COOKIE, id, { httpOnly: true, sameSite: 'lax', secure: req.secure, maxAge: SESSION_MS, path: '/' });
    return { id, csrf, user_id: userId };
  }

  app.use((req, res, next) => {
    const match = (req.headers.cookie || '').match(/(?:^|;\s*)tiny_session=([A-Za-z0-9_-]{32})(?:;|$)/);
    req.session = (match && sessionLookup.get(match[1], Date.now())) || startSession(req, res);
    res.set('Cache-Control', 'no-store');
    res.locals.csrf = req.session.csrf;
    res.locals.email = req.session.email;
    if (req.method === 'POST') {
      const provided = req.body?.csrf;
      if (typeof provided !== 'string' || !/^[A-Za-z0-9_-]{32}$/.test(provided) ||
          !timingSafeEqual(Buffer.from(provided), Buffer.from(req.session.csrf))) {
        return res.status(403).render('error', { title: 'Refresh the page and try again' });
      }
    }
    next();
  });

  const requiresUser = (req, res, next) => req.session.user_id ? next() : res.redirect('/login');
  app.get('/', (req, res) => res.redirect(req.session.user_id ? '/urls' : '/login'));

  for (const mode of ['login', 'register']) {
    app.get('/' + mode, (req, res) => {
      if (req.session.user_id) return res.redirect('/urls');
      res.render('account', { mode, error: '', address: '' });
    });
    app.post('/' + mode, async (req, res) => {
      const address = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const password = typeof req.body.password === 'string' ? req.body.password : '';
      const fail = (status, error) => res.status(status).render('account', { mode, error, address });
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) || address.length > 254 || password.length < 8 || password.length > 128) {
        return fail(422, 'Enter a valid email and a password of 8 to 128 characters.');
      }
      let user = db.prepare('SELECT * FROM users WHERE email = ?').get(address);
      if (mode === 'register') {
        user = db.prepare('INSERT INTO users (email, password) VALUES (?, ?) ON CONFLICT(email) DO NOTHING RETURNING id')
          .get(address, await hashPassword(password));
        if (!user) return fail(409, 'That email already has an account.');
      } else if (!await matchesPassword(password, user?.password)) {
        return fail(401, 'Email or password did not match.');
      }
      sessionDelete.run(req.session.id);
      startSession(req, res, user.id);
      res.redirect(303, '/urls');
    });
  }

  app.post('/logout', (req, res) => {
    sessionDelete.run(req.session.id);
    res.clearCookie(COOKIE, { path: '/' });
    res.redirect(303, '/login');
  });

  app.get('/urls', requiresUser, (req, res) => {
    const links = listLinks.all(req.session.user_id);
    res.render('links', { links });
  });
  app.get('/urls/new', requiresUser, (req, res) => res.render('link', { link: null, error: '' }));
  app.post('/urls', requiresUser, (req, res) => {
    const destination = normalizeUrl(req.body.destination);
    if (!destination) return res.status(422).render('link', { link: { destination: req.body.destination }, error: 'Enter a complete HTTP or HTTPS URL.' });
    const insert = db.prepare('INSERT INTO links (code, user_id, destination, created_at) VALUES (?, ?, ?, ?) ON CONFLICT(code) DO NOTHING');
    let code;
    do { code = randomBytes(6).toString('base64url'); }
    while (insert.run(code, req.session.user_id, destination, Date.now()).changes === 0);
    res.redirect(303, '/urls/' + code);
  });
  app.use('/urls/:code', requiresUser, (req, res, next) => {
    req.link = db.prepare('SELECT * FROM links WHERE code = ? AND user_id = ?').get(req.params.code, req.session.user_id);
    if (!req.link) return res.status(404).render('error', { title: 'Link not found' });
    next();
  });
  app.get('/urls/:code', (req, res) => res.render('link', { link: req.link, error: '' }));
  app.post('/urls/:code', (req, res) => {
    const destination = normalizeUrl(req.body.destination);
    if (!destination) return res.status(422).render('link', { link: { ...req.link, destination: req.body.destination }, error: 'Enter a complete HTTP or HTTPS URL.' });
    db.prepare('UPDATE links SET destination = ? WHERE code = ? AND user_id = ?').run(destination, req.link.code, req.session.user_id);
    res.redirect(303, '/urls');
  });
  app.post('/urls/:code/delete', (req, res) => {
    db.prepare('DELETE FROM links WHERE code = ? AND user_id = ?').run(req.link.code, req.session.user_id);
    res.redirect(303, '/urls');
  });
  app.use((req, res) => res.status(404).render('error', { title: 'Page not found' }));
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const status = error.status >= 400 && error.status < 500 ? error.status : 500;
    res.status(status).render('error', { email: null, title: status === 500 ? 'TinyApp could not complete that request' : 'The request could not be accepted' });
  });
  return { app, db };
}

if (require.main === module) {
  const data = path.join(__dirname, 'data');
  mkdirSync(data, { recursive: true });
  const port = Number(process.env.PORT || 3003);
  createApp(path.join(data, 'tinyapp.sqlite')).app.listen(port, '127.0.0.1', () => console.log('TinyApp http://127.0.0.1:' + port));
}

module.exports = { createApp };
