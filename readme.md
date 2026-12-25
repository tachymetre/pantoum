# Pantoum

Pantoum is a blogging service: people write stories, and everybody can read them. As one might suggest, writing is the
closest form to time-travel we have for human-beings.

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

| Command           | What it does                                                                       |
| ----------------- | ---------------------------------------------------------------------------------- |
| `npm start`       | Starts the API and the development server, which reloads the page when you save    |
| `npm run preview` | Builds the app for production, and starts it together with the API                 |
| `npm test`        | Runs the unit, component and integration tests of the client, and those of the API |
| `npm run e2e`     | Builds the app, and tests it in a real browser with the real API                   |
| `npm run lint`    | Checks the code with ESLint, Prettier, Pint and PHPStan                            |

The browser tests need a browser: `npx playwright install chromium` downloads one.

## How it is built

- [`client/`](client/readme.md) – the web app: Angular 22 in strict TypeScript, rendered on the server
- [`server/`](server/readme.md) – the API: Laravel 13 with SQLite
- `e2e/` – the browser tests: Playwright and axe

## License

Pantoum is written and maintained by [Minh Pham](https://github.com/tachymetre), and is licensed under [MIT](license.md).
