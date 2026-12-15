# TinyApp

<!-- modernized-demo:start -->
## Try the modernized live demo

[**Open TinyApp →**](https://xxcryptonightxx.github.io/XxCryptoNightxX/tinyapp/) · [All eight demos](https://xxcryptonightxx.github.io/XxCryptoNightxX/) · [Demo source branch](https://github.com/XxCryptoNightxX/tinyapp/tree/master)

A small link workspace with clearer creation controls, searchable saved links, and mobile-friendly editing.

- Create a short link, edit its destination, and copy the link.
- Search saved links by title, short link, or destination address.
- Follow a short link and see its visit count change.

**Try it:** Create a link to https://example.com/, follow it, and return to inspect the visit count.

The browser edition needs no account. Its short links resolve only in the browser and site origin that created them; they are not a public shortening service.

The live edition includes the portfolio’s responsive styling and project switcher, plus collection search. These additions are applied by the [portfolio build](https://github.com/XxCryptoNightxX/XxCryptoNightxX/tree/main/demos); a source-only local checkout may look different. The existing setup guide below covers the source application.
<!-- modernized-screenshots:start -->
### Modernized demo screenshots

Captured from the live portfolio demo in December 2026 using sample/demo data. Click an image to open the app.

<a href="https://xxcryptonightxx.github.io/XxCryptoNightxX/tinyapp/"><img src="docs/modernized-demo-desktop.jpg" width="960" alt="TinyApp desktop link creation and saved-link search workspace"></a>

<details>
<summary>See the mobile layout</summary>

<a href="https://xxcryptonightxx.github.io/XxCryptoNightxX/tinyapp/"><img src="docs/modernized-demo-mobile.jpg" width="320" alt="TinyApp mobile link creation, search, and saved-link cards"></a>

</details>
<!-- modernized-screenshots:end -->

<!-- modernized-demo:end -->

![JavaScript](https://img.shields.io/badge/JavaScript-725900?style=flat-square&logo=javascript&logoColor=white) ![Node.js](https://img.shields.io/badge/Node.js-316A32?style=flat-square&logo=nodedotjs&logoColor=white) ![Express](https://img.shields.io/badge/Express-414141?style=flat-square&logo=express&logoColor=white) ![EJS](https://img.shields.io/badge/EJS-6B6400?style=flat-square&logo=ejs&logoColor=white) ![CSS](https://img.shields.io/badge/CSS-2653A2?style=flat-square&logo=css&logoColor=white) ![SQLite](https://img.shields.io/badge/SQLite-165A77?style=flat-square&logo=sqlite&logoColor=white)

Turn a long URL into a short link, see how often people visit it, and edit the destination without changing the link.

![TinyApp dashboard with two example links and a recorded visit](https://raw.githubusercontent.com/XxCryptoNightxX/tinyapp/03c4abe30f560d2471b910eaee3e1fa763f6002b/docs/project-preview.jpg)

[Quick start](#quick-start) · [Build it step by step](#build-it-step-by-step) · [Test your work](#test-your-work)

## Case study

[![Open the live TinyApp demo. Shorten a URL, follow the redirect, and see the visit count update.](docs/tinyapp-walkthrough.gif)](https://xxcryptonightxx.github.io/XxCryptoNightxX/tinyapp/)

I built an Express URL shortener that generates short codes, tracks visits, and lets account holders edit their links. The browser edition keeps the same create, redirect, and visit-count flow with local storage. Visitors can try it immediately and see the counter change after following a link.

## Quick start

The completed app is on [`finish/tinyapp`](https://github.com/XxCryptoNightxX/tinyapp/tree/finish/tinyapp). Use Node.js 22.16 or newer.

```sh
git clone --branch finish/tinyapp https://github.com/XxCryptoNightxX/tinyapp.git
cd tinyapp
npm ci
npm start
```

Open [TinyApp on port 3003](http://127.0.0.1:3003/). The app binds to loopback and stores its database in the ignored `data/` directory. Set `PORT` in your shell to use a different port.

## Build it step by step

### 1. Wire Express routes to EJS forms

Set EJS as the view engine in [`express_server.js`](https://github.com/XxCryptoNightxX/tinyapp/blob/finish/tinyapp/express_server.js), serve the stylesheet, and use [the account template](https://github.com/XxCryptoNightxX/tinyapp/blob/finish/tinyapp/views/account.ejs) for both registration and sign-in. Render form errors with the submitted email so the user can correct it.

**Checkpoint.** Open `/register`, inspect the request in the browser’s network panel, then create an account and confirm you land on **My links**.

### 2. Store users, sessions, and links

Create tables for users, sessions, and short links. Hash passwords with [the account helpers](https://github.com/XxCryptoNightxX/tinyapp/blob/finish/tinyapp/helpers.js) and store only the hash. Use an expiring session cookie, check the session on private routes, and include a form token in requests that change data.

**Checkpoint.** Sign out and visit `/urls`. Sign back in and check that your dashboard opens again.

### 3. Generate short codes

Validate destinations with the `URL` API and accept HTTP and HTTPS addresses. Generate a unique code on the server and save it with the destination and account ID. Display the shareable link in [the dashboard](https://github.com/XxCryptoNightxX/tinyapp/blob/finish/tinyapp/views/links.ejs).

**Checkpoint.** Shorten `https://example.org/course-notes`. Copy the displayed `/u/…` link.

### 4. Resolve public redirects and count visits

On `GET /u/:code`, look up the code, increment its visit count, and respond with an HTTP 302 redirect. Show a 404 page for unknown codes. Keep this route public so recipients can use a shared link without an account.

**Checkpoint.** Open the link in a private window, then reload **My links** to see the extra visit.

> [!TIP]
> Run `curl -i http://127.0.0.1:3003/u/YOUR_CODE` and inspect the `Location` header to see the redirect directly.

### 5. Let owners edit and delete links

Build [the manage form](https://github.com/XxCryptoNightxX/tinyapp/blob/finish/tinyapp/views/link.ejs). Scope each lookup to the signed-in owner. To change a destination, update the same link record and keep its code. Use an explicit confirmation before deleting it.

**Checkpoint.** Change a destination and visit the same short link. Create a second account and confirm it can follow the link but cannot open the first account’s manage page.

```mermaid
flowchart LR
    Create["Submit a destination"] --> Save["Save a unique code"]
    Visit["Open the short URL"] --> Count["Find code and increment visits"]
    Save --> Count
    Count --> Redirect["Return a 302 redirect"]
```

## Test your work

Run `npm test` in the completed branch. The [integration test](https://github.com/XxCryptoNightxX/tinyapp/blob/finish/tinyapp/test/links.test.js) covers account creation, redirects, visits, edits, and ownership. The guide follows the [Lighthouse Labs TinyApp starter](https://github.com/lighthouse-labs/tinyapp).
