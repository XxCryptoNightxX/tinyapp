const key = 'portfolio:tinyapp:links';
const demoBase = new URL('../', location.href);
const samples = [
  ['story', 'Live Storybook', new URL('storybook/?path=/story/web-development-projects--catalog', demoBase).href],
  ['notes', 'Lighthouse Labs bootcamp notes', 'https://github.com/XxCryptoNightxX/lighthouse-web-notes'],
  ['course', 'Original Lighthouse Labs curriculum (PDF)', new URL('resources/lighthouse-labs-web-development-curriculum.pdf', demoBase).href],
  ['demos', 'Web development demo catalog', demoBase.href],
];
const sampleLinks = () => Object.fromEntries(samples.map(([code, title, url]) => [code, { title, url, visits: 0 }]));
const saved = localStorage.getItem(key);
const links = saved === null ? sampleLinks() : JSON.parse(saved);
const feedback = document.querySelector('#feedback');
const list = document.querySelector('#links');
const save = () => localStorage.setItem(key, JSON.stringify(links));
const create = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });

function destination(value) {
  const url = new URL(value);
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) {
    throw new Error('Enter an HTTP or HTTPS address without login details.');
  }
  return url.href;
}

function render() {
  list.replaceChildren();
  for (const [code, link] of Object.entries(links).reverse()) {
    const item = create('li', '');
    item.className = 'panel';
    const short = new URL('./', location.href);
    short.searchParams.set('u', code);
    const anchor = create('a', short.href);
    anchor.href = short.href;
    const copy = create('button', 'Copy short link');
    copy.type = 'button';
    copy.onclick = async () => {
      try { await navigator.clipboard.writeText(short.href); feedback.textContent = 'Copied.'; }
      catch { feedback.textContent = 'Select the short link to copy it manually.'; }
    };
    const remove = create('button', 'Delete');
    remove.type = 'button';
    remove.onclick = () => { delete links[code]; save(); render(); feedback.textContent = 'Link deleted.'; };
    const form = create('form', '');
    form.className = 'bar';
    const label = create('label', 'Destination');
    const address = document.createElement('input');
    Object.assign(address, { type: 'url', required: true, value: link.url });
    label.append(address);
    form.append(label, create('button', 'Save changes'), copy, remove);
    form.onsubmit = event => {
      event.preventDefault();
      try { link.url = destination(address.value); save(); render(); feedback.textContent = 'Link updated.'; }
      catch { feedback.textContent = 'Enter a valid HTTP or HTTPS address.'; }
    };
    if (link.title) item.append(create('h3', link.title));
    item.append(anchor, create('p', link.visits + (link.visits === 1 ? ' visit' : ' visits')), form);
    list.append(item);
  }
}

const requested = new URLSearchParams(location.search).get('u');
if (requested) {
  if (Object.hasOwn(links, requested)) {
    try {
      const link = links[requested];
      const url = destination(link.url);
      link.visits += 1;
      save();
      location.replace(url);
    } catch { feedback.textContent = 'This destination is unavailable.'; }
  } else feedback.textContent = 'This short link was not created in this browser.';
}

document.querySelector('#create-link').onsubmit = event => {
  event.preventDefault();
  try {
    const url = destination(new FormData(event.currentTarget).get('destination'));
    let code;
    do { code = crypto.randomUUID().slice(0, 8); } while (Object.hasOwn(links, code));
    links[code] = { url, visits: 0 };
    save();
    event.currentTarget.reset();
    render();
    feedback.textContent = 'Short link created.';
  } catch { feedback.textContent = 'Enter a valid HTTP or HTTPS address and enable browser storage.'; }
};

document.querySelector('#add-sample-links').onclick = () => {
  const destinations = new Set(Object.values(links).map(link => link.url));
  const additions = Object.entries(sampleLinks()).filter(([code, link]) =>
    !Object.hasOwn(links, code) && !destinations.has(link.url)
  );
  if (!additions.length) {
    feedback.textContent = 'The sample links are already in your collection.';
    return;
  }
  Object.assign(links, Object.fromEntries(additions));
  save();
  render();
  feedback.textContent = 'Sample links added.';
};

render();
