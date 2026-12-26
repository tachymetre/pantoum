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
- keeps the pages of guests, who all see the same. They are made anew after ten seconds, or as soon as anything changes:
  every change comes through this server.
- serves the files of the build from memory, compressed with Brotli.
- passes everything below `/api` and `/storage` on to Laravel.
- sends a content security policy that lets no other scripts run than ours. Only the players of YouTube and Spotify can
  be on a page, in a frame of their own, and only after somebody has pressed the button to play a song.

## Where things are

| Folder               | What is in it                                                                    |
| -------------------- | -------------------------------------------------------------------------------- |
| `src/server/`        | The Node server                                                                  |
| `src/app/api/`       | What the API sends and accepts, and how to talk to it                            |
| `src/app/session/`   | Who is logged in                                                                 |
| `src/app/shell/`     | The header, the sidebar, and the page that says that something went wrong        |
| `src/app/feed/`      | The home page, and the list of stories                                           |
| `src/app/post/`      | The page of a story, and the parts of it that the home page shows as well        |
| `src/app/document/`  | What a story is made of, and how it is shown                                     |
| `src/app/composer/`  | The editor: [ProseMirror](https://prosemirror.net), a toolbar, and moving blocks |
| `src/app/look/`      | What makes a story look like itself: colors, patterns, fonts and weather         |
| `src/app/write/`     | The page to write and edit a story                                               |
| `src/app/friends/`   | Adding authors as friends, and remembering who they are                          |
| `src/app/profile/`   | The page of an author, and the page to change it                                 |
| `src/app/boxes/`     | What can be on the page of an author, such as notes, photos and a guestbook      |
| `src/app/workbench/` | Where authors arrange their page: moving boxes, changing them, and undoing that  |
| `src/app/account/`   | Logging in and signing up                                                        |
| `src/app/ui/`        | Small things that all pages use                                                  |
| `src/testing/`       | Helpers for tests                                                                |
| `tools/`             | Scripts for the build, the fonts and the list of emoji                           |

The fonts are from [Fontsource](https://fontsource.org) ([license](licenses/fonts.txt)): `node tools/fonts.mjs` copies
them. The icons are from [Lucide](https://lucide.dev) ([license](licenses/lucide.txt)). The names of the emoji are from
[Emojibase](https://emojibase.dev): `node tools/emoji.mjs` makes the list.

## Stories are data

A story is not HTML, but a tree of blocks and formatted text, in JSON. The server only accepts what is on its list
(`server/app/Support/Document.php`), and the client builds elements from it, never HTML from strings. So nothing that an
author writes can become a script. Both sides are tested with the same file, `server/tests/fixtures/everything.json`.

The same is true for its look. An author chooses colors, patterns, fonts and weather from lists, and
`src/app/look/styles.ts` turns the choice into a few CSS variables. Whatever colors somebody picks, the paper and the
accent are nudged until everything can be read. Tests check that with random colors.

Music and videos are no exception. A story does not keep an address, but only a service and what the song is called
there, such as `youtube/dQw4w9WgXcQ`, so it cannot lead anywhere else. `src/app/document/player.ts` gets from one to the
other. The television, the record player and the cassette are the same few elements with different styles. All that they
need is in the player kit (`player-kit.ts`), which is only loaded for stories and pages with music. When an author adds a
song, the API finds out what it is called.

The page of an author is data as well: two columns of boxes (`server/app/Support/Boxes.php`). The rules for moving them
are plain functions in `src/app/workbench/arrangement.ts`. Tests try them with random pages, to make sure that no box
ever gets lost.

`src/app/document/renderer.ts` shows a story to readers. The editor gives its elements the same names and styles, and a
test makes sure of that. The editor is only loaded by those who write.
