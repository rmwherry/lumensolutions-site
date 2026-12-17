# lumensolutions.co

The website of Lumen Solutions LLC: AI, automation and analytics help for small businesses and nonprofits in Southwest Ohio.

## How it is built

- Plain HTML, CSS and JavaScript. There is no build step and nothing to install.
- Hosted on Netlify. Every push to `main` goes live; every pull request gets its own preview address.
- The pages are written by a generator script that is kept outside this repository. Change the generator and run it again; do not edit the `.html` files by hand, because the next run overwrites them.

## What is where

| Path | What it is |
| --- | --- |
| `*.html` | The pages |
| `css/lumen.css` | The one stylesheet for the site |
| `js/site.js` | Menu, light and dark mode, the contact dock and the demos |
| `js/chat.js` | The chatbot page |
| `js/prism.js`, `css/prism.css` | Prism, the small game at `/play` |
| `netlify/functions/chat.mjs` | The chatbot, served at `/api/chat` |
| `netlify/functions/handbook.mjs` | The "Ask the handbook" demo, served at `/api/handbook` |
| `netlify.toml` | Redirects, security headers and function settings |
| `.well-known/security.txt` | Where to report a security problem |

## Publishing

Work on a branch, open a pull request, check the preview, then merge to `main`.

The two functions need an API key, which is set as an environment variable in Netlify and never stored here. They only answer requests that come from the site itself.

## Sample data

Maple Row Family Services and Larkfield Community Services, the organizations in the demos, are invented.
