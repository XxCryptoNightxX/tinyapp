# TinyApp

This fork of the Lighthouse Labs TinyApp exercise is a local URL manager. Create an account, add a destination, and share its short link on the same host. Sign in to edit or delete your own links and see visit counts. Accounts, sessions, and short links persist in SQLite.

Install dependencies with npm ci, check the account and URL workflows with npm test, and run npm start. On the NUC open http://127.0.0.1:3003/. Node 22.16 or later is required. The application binds to loopback and stores its database in the ignored data directory.
