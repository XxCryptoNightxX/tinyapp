# TinyApp

Turn a long address into a short link you can share, edit, and count. This [Lighthouse Labs TinyApp exercise](https://github.com/lighthouse-labs/tinyapp) teaches Express routes, EJS templates, and account-based access. This fork stores users, sessions, and links in SQLite.

![TinyApp dashboard with two short links and one recorded visit](docs/project-preview.jpg)

## Run locally

Install Node.js 22.16 or newer. From the project directory:

```sh
npm ci
npm test
npm start
```

Open [TinyApp on port 3003](http://127.0.0.1:3003/). The SQLite file lives under the ignored `data/` directory. Set `PORT` in your shell to use a different port.

## Build it step by step

| Step | Build | Check it in the browser |
| --- | --- | --- |
| 1. Route and render | Start with [Express](express_server.js) and render [the account form](views/account.ejs) with EJS. | Open `/register`, submit an invalid email, and check the form feedback. |
| 2. Store accounts and sessions | Add the SQLite tables, hash passwords with [the helpers](helpers.js), and issue an expiring session cookie. | Register, sign out, and sign back in. |
| 3. Create short links | Validate the destination and store it under a random unique code and the current account ID. Render it in [My links](views/links.ejs). | Shorten `https://example.org/course-notes` and copy the `/u/…` address. |
| 4. Make the share route public | Look up the code, count the visit, and send a 302 redirect. Handle unknown codes with a 404. | Open the short address in a private window, then reload your dashboard to see the visit count. |
| 5. Manage a link | Use [the manage form](views/link.ejs) to update the destination or delete the link. Check ownership and form tokens on the server. | Change the destination and follow the same short code. Then sign into another account and try opening the manage page. |

```mermaid
flowchart LR
    Create["Create a link"] --> Store["Save code and destination"]
    Visit["Visit the short URL"] --> Find["Find code and count visit"]
    Store --> Find
    Find --> Redirect["Redirect to the destination"]
```

> [!TIP]
> To inspect the redirect without opening the destination, use `curl -i http://127.0.0.1:3003/u/YOUR_CODE`. Check the status and `Location` header.

Run [the tests](test/links.test.js) again after each route change. This guide follows the TinyApp starter workflow and documents the completed fork’s storage and session implementation.
