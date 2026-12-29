# Pantoum

Pantoum is a blogging service where every story looks the way its author wants: with pictures, music, emoji and stickers,
with nine fonts and ten looks, and with falling snow, if that is what the story needs. Every author has a page to
arrange like a room, too, from notes, photos, music and a guestbook. It is inspired by [Yahoo!
360°](https://en.wikipedia.org/wiki/Yahoo_360%C2%B0), where a blog was a place of one's own, and not one more form to
fill in.

As one might suggest, writing is the closest form to time-travel we have for human-beings.

![The home page: friends come first, and every card already looks like its story](docs/home.webp)

## What you can do

![Writing a story: a smiley becomes an emoji, a photo becomes a polaroid next to the text, it starts to snow, a snowman is stuck on the photo, and a song is put on a cassette](docs/editor.webp)

- **Format your text** in nine colors, with five kinds of highlights, and with effects such as a rainbow or a glow. A `:)`
  turns into a 🙂, as it should.
- **Add pictures** by choosing, dragging or pasting them. Turn them into a polaroid or a stamp, tilt them, make them
  smaller, and let the text flow around them.
- **Play music and videos** on a television, a cassette or a record player, in the color of your story. Paste an address
  from YouTube or Spotify, and there it is. Nothing is loaded from there before a reader presses play.
- **Put stickers** wherever you like: every emoji can be one.
- **Move everything around**, with a mouse, a finger or a keyboard.
- **Choose a look**, or make your own from colors, patterns, paper, fonts and weather. Whatever you pick, everything can be
  read: colors that are too close to each other are nudged apart.
- **Hear from your readers**: they like and comment on your stories, and a bell tells you.
- **Add friends** with one click. From then on, your home page begins with what they have written.
- **Find something to read** by topic, by author, or by searching while you type.

![A television, a cassette and a record player, each in the color of its story](docs/players.webp)

![Six stories, and six looks: stars, a notebook, bubblegum, a terminal, winter and the nineties](docs/looks.webp)

### A page of your own

Your page is made of boxes. Drag them around until everything is where you want it, and see at once what your visitors
are going to see:

![Arranging a page: the record player moves to the other column, a new note is written, and the page turns into a night sky](docs/page.webp)

- **Sticky notes** for whatever comes to your mind, and **lists** of the best films or the worst jokes.
- **Photos** on a wall that open large.
- **Music** on a record player, the same one as in your stories.
- **A guestbook**, as in the old days, and **your friends**, if you want to show them.
- **A blast**, a short message that everybody hears on the home page.

Boxes move with a mouse, a finger, the arrow keys or a menu, and every step can be taken back.

### For everybody

Readers do not need any of that, not even JavaScript. Pantoum works with the keyboard and with screen readers, it is dark
when the system is, and nothing moves for people who do not want it to. And it fits into a pocket:

![The home page, a recipe and the page of an author on a phone](docs/phones.webp)

## Getting started

You need

- [Node.js](https://nodejs.org) 22.22, 24.15, 26 or newer
- [PHP](https://www.php.net) 8.3 or newer, with the `gd`, `intl`, `mbstring` and `pdo_sqlite` extensions
- [Composer](https://getcomposer.org)

```bash
git clone https://github.com/tachymetre/pantoum.git
cd pantoum
npm install
npm run setup
npm start
```

Then open http://localhost:4200. `npm run setup` creates a SQLite database with sample stories, so there is nothing else to
install. You can log in as `sandra@example.com`, `jonas@example.com` or `kate@example.com`. Their password is `secret`.

To see Pantoum as fast as its readers would, run `npm run preview`, and open http://localhost:4000.

## Commands

| Command            | What it does                                                                         |
| ------------------ | ------------------------------------------------------------------------------------ |
| `npm start`        | Starts the API and the development server, which reloads the page when you save      |
| `npm run preview`  | Builds the app for production, and starts it together with the API                   |
| `npm test`         | Runs the unit, component and integration tests of the client, and those of the API   |
| `npm run e2e`      | Builds the app, and tests it in a real browser with the real API                     |
| `npm run e2e:show` | Shows one of these tests in a window, slow enough to watch every click and every key |
| `npm run lint`     | Checks the code with ESLint, Prettier, Pint and PHPStan                              |
| `npm run setup`    | Starts over: installs the packages of the API, and fills the database anew           |

The browser tests need a browser: `npx playwright install chromium` downloads one. On GitHub, all of these checks run for
every pull request.

`npm run e2e:show` is how two people spend an evening on Pantoum. It takes two minutes, and leaves a video in
`test-results`. The other tests can be watched, too: `npm run e2e:show -- --grep=comments` shows those about comments.

## How fast it is

Pantoum began in 2016, with AngularJS 1.5 and Laravel 5.2. These are that version and this one on the same computer, one
after the other: the list of stories on an emulated slow phone (a quarter of the computer's speed, 1.6 Mbit/s, 150 ms
delay), with an empty cache, as the median of five visits.

|                                                             | 2016           | Now                   |
| ----------------------------------------------------------- | -------------- | --------------------- |
| Something appears                                           | 3.1 s          | **0.5 s**             |
| The stories can be read                                     | 3.6 s          | **0.5 s**             |
| Downloads                                                   | 601 kB         | **337 kB**            |
| … of which scripts                                          | 364 kB         | **128 kB**            |
| Layout shifts (CLS)                                         | 0.085          | **0.021**             |
| Time for which the page is too busy to react                | **0.1 s**      | 0.3 s                 |
| Lighthouse: performance, accessibility, best practices, SEO | 64, 80, 96, 82 | **96, 100, 100, 100** |

One number is worse: ten designed cards are more work for a phone than ten white ones. The work is split, so that the
page can react in between, and nothing that somebody clicks in the first moments is lost. Lighthouse brings its own
emulated phone; a story gets 100 for performance there, the pages of authors get 99, and the home page gets 100 on a
desktop computer.

What makes the difference:

- The server sends finished pages, together with their data. Guests get them from memory: about 800 home pages per second,
  instead of 35 when each of them is made anew.
- The text of a story is never built a second time in the browser.
- Fonts, pictures, televisions and the editor are only loaded by those who need them, and pictures in the size in which
  they are shown.
- A page only names fonts that are there. Before, browsers spent most of the first layout on searching the device for the
  others.
- Budgets for scripts, requests and layout shifts are part of the build and of the browser tests, so it stays that way.

## How it is built

- [`client/`](client/readme.md) – the web app: Angular 22 in strict TypeScript, rendered on the server
- [`server/`](server/readme.md) – the API: Laravel 13 with SQLite
- `e2e/` – the browser tests: Playwright and axe

## License

Pantoum is written and maintained by [Minh Pham](https://github.com/tachymetre), and is licensed under [MIT](license.md).
