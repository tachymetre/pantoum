# Pantoum – Client

The web app of Pantoum: [Angular 22](https://angular.dev) with signals and without zone.js, in strict TypeScript.

[Getting started](../readme.md#getting-started) tells how to run everything together. These commands are for this folder:

| Command           | What it does                                                      |
| ----------------- | ----------------------------------------------------------------- |
| `npm start`       | Starts the development server on http://localhost:4200            |
| `npm run build`   | Builds the app into `dist/`, with compressed copies of every file |
| `npm run preview` | Serves what was built on http://localhost:4000                    |
| `npm test`        | Runs the tests with Vitest                                        |

Two environment variables change where things are: `PORT` is where the server listens, and `API_URL` is where it finds
Laravel (`http://127.0.0.1:8000`).

## How it works

```
browser  ──►  Node server  ──►  Laravel
              pages, files      /api, /storage
```

Browsers only talk to one server, so there is no CORS, and the session cookie just works. The Node server

- renders every page, with the data of the visitor who asks for it, and hands over the data together with the page. So the
  browser does not have to ask again.
- serves the files of the build from memory, compressed with Brotli.
- passes everything below `/api` and `/storage` on to Laravel.
- sends a content security policy that lets no other scripts run than ours.

## Where things are

| Folder             | What is in it                                                             |
| ------------------ | ------------------------------------------------------------------------- |
| `src/server/`      | The Node server                                                           |
| `src/app/api/`     | What the API sends and accepts, and how to talk to it                     |
| `src/app/session/` | Who is logged in                                                          |
| `src/app/shell/`   | The header, the sidebar, and the page that says that something went wrong |
| `src/app/feed/`    | The home page                                                             |
| `src/app/post/`    | The page of a story, and the parts of it that the home page shows as well |
| `src/app/write/`   | The page to write and edit a story                                        |
| `src/app/account/` | Logging in and signing up                                                 |
| `src/app/ui/`      | Small things that all pages use                                           |
| `src/testing/`     | Helpers for tests                                                         |

The icons are from [Lucide](https://lucide.dev) ([license](licenses/lucide.txt)).
