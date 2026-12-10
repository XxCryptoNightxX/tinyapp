const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { createApp } = require('../express_server');

test('accounts can create, visit, edit, and delete their own short links', async t => {
  const { app, db } = createApp(':memory:');
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    db.close();
  });
  const base = 'http://127.0.0.1:' + server.address().port;
  function client() {
    let cookie = '';
    return async (path, fields, form = path) => {
      if (fields) {
        const page = await fetch(base + form, { headers: { cookie }, redirect: 'manual' });
        cookie = page.headers.get('set-cookie')?.split(';')[0] || cookie;
        const csrf = (await page.text()).match(/name="csrf" value="([^"]+)"/)?.[1];
        assert.ok(csrf, 'form provides a CSRF token');
        fields = new URLSearchParams({ ...fields, csrf });
      }
      const response = await fetch(base + path, { headers: { cookie }, method: fields ? 'POST' : 'GET', body: fields, redirect: 'manual' });
      cookie = response.headers.get('set-cookie')?.split(';')[0] || cookie;
      return response;
    };
  }
  const owner = client();
  const other = client();
  assert.equal((await owner('/register', { email: 'owner@example.test', password: 'preview-password-1' })).status, 303);
  assert.equal((await other('/register', { email: 'other@example.test', password: 'preview-password-2' })).status, 303);
  assert.equal((await owner('/urls', { destination: 'ftp://example.com' }, '/urls/new')).status, 422);
  const created = await owner('/urls', { destination: 'https://example.com/first' }, '/urls/new');
  assert.equal(created.status, 303);
  const path = created.headers.get('location');
  const shortPath = path.replace('/urls/', '/u/');
  assert.equal((await other(path)).status, 404);
  const firstVisit = await fetch(base + shortPath, { redirect: 'manual' });
  assert.equal(firstVisit.headers.get('location'), 'https://example.com/first');
  assert.match(await (await owner(path)).text(), /1 visits/);
  assert.equal((await owner(path, { destination: 'https://example.org/second' })).status, 303);
  assert.equal((await fetch(base + shortPath, { redirect: 'manual' })).headers.get('location'), 'https://example.org/second');
  assert.equal((await owner(path + '/delete', {}, path)).status, 303);
  assert.equal((await fetch(base + shortPath, { redirect: 'manual' })).status, 404);
});
