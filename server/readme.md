# Pantoum – Server

The API of Pantoum: [Laravel 13](https://laravel.com/docs/13.x) on PHP 8.3, with SQLite as the default database.

## Getting started

You need [PHP 8.3](https://www.php.net) or newer (with the `gd`, `intl`, `mbstring` and `pdo_sqlite` extensions) and
[Composer](https://getcomposer.org).

```bash
composer install
composer run setup
php artisan serve
```

`composer run setup` creates `.env`, an application key, a link to the uploaded pictures, and a database with sample posts.
It can be repeated to start over. All sample users log in with the password `secret`, for example `sandra@example.com`.

## Commands

| Command                | What it does                                     |
| ---------------------- | ------------------------------------------------ |
| `php artisan serve`    | Starts the API on http://localhost:8000          |
| `composer run test`    | Runs all tests, with a database in memory        |
| `composer run analyse` | Looks for mistakes with PHPStan, at level 9      |
| `composer run lint`    | Checks the code style (`vendor/bin/pint` fixes it) |

## The API

All addresses start with `/api/v1`. Everything is JSON.

| Request                      | What it does                                                            | Who              |
| ---------------------------- | ----------------------------------------------------------------------- | ---------------- |
| `GET /csrf-cookie`           | Hands out a token to browsers that do not send `Sec-Fetch-Site`         | everybody        |
| `GET /session`               | Tells who is logged in, and how many notifications are unread           | everybody        |
| `POST /session`              | Logs in with `email`, `password` and an optional `remember`             | everybody        |
| `DELETE /session`            | Logs out                                                                | everybody        |
| `POST /users`                | Creates an account with `name`, `email` and `password`                  | everybody        |
| `GET /posts`                 | Lists posts, ten at a time: `?before=`, `?search=`, `?tag=`, `?author=`. For logged-in users, there are also the latest ones by their friends, and `?from=friends` lists nothing else | everybody        |
| `GET /posts/{id}`            | A post with its text, first comments and neighbours                     | everybody        |
| `GET /posts/{id}/comments`   | More comments on a post: `?after=` continues where the last ones ended  | everybody        |
| `POST /posts/{id}/comments`  | Comments on a post with `body`                                          | logged-in users  |
| `DELETE /comments/{id}`      | Removes a comment                                                       | its author, and the author of the post |
| `POST /posts`                | Publishes a post with `title`, `body` (a document), `theme` and `tags`  | logged-in users  |
| `PUT /posts/{id}`            | Changes a post                                                          | its author       |
| `DELETE /posts/{id}`         | Deletes a post                                                          | its author       |
| `PUT /posts/{id}/like`       | Likes a post                                                            | logged-in users  |
| `DELETE /posts/{id}/like`    | Takes the like back                                                     | logged-in users  |
| `POST /pictures`             | Stores a `picture` (JPEG, PNG, WebP or GIF, 2 MB at most)               | logged-in users  |
| `GET /recordings/{source}`   | What a song or a video is called, such as `youtube/dQw4w9WgXcQ`         | logged-in users  |
| `GET /users/{handle}`        | The page of a user, with its boxes and the latest guestbook entries     | everybody        |
| `PATCH /profile`             | Changes `name`, `bio`, `avatar`, `theme`, `boxes` or `blast` (a status message) | logged-in users  |
| `GET /users/{handle}/guestbook` | More entries: `?before=` continues where the last ones ended         | everybody        |
| `POST /users/{handle}/guestbook` | Writes `body` into the guestbook, if the user has one               | logged-in users  |
| `DELETE /guestbook/{id}`     | Removes an entry                                                        | its author, and the owner of the guestbook |
| `GET /users/{handle}/friends` | More of the friends in the box on the page: `?before=` continues where the last ones ended | everybody, if the user shows them |
| `PUT /friends/{handle}`      | Adds a user as a friend                                                 | logged-in users  |
| `DELETE /friends/{handle}`   | Removes a friend                                                        | logged-in users  |
| `GET /notifications`         | The latest likes, comments, guestbook entries and new friends for the user | logged-in users  |
| `POST /notifications/read`   | Marks them as read, up to the one with the id in `until`                | logged-in users  |
| `GET /highlights`            | The most used tags, the most liked posts and the latest blasts          | everybody        |

The text of a post is a document: a tree of blocks and formatted text, as the editor of the client makes it.
`app/Support/Document.php` has the list of everything that can be in it, and refuses the rest. Songs and videos are in
there with a service and a name, such as `youtube/dQw4w9WgXcQ`, and never with an address. In the same way,
`app/Support/Boxes.php` knows what can be on the page of a user: a `side` and a `main` column with up to twelve boxes,
which are `stories`, a `guestbook`, `friends`, or any number of `note`, `list`, `photos` and `music`.

The names of songs and videos come from YouTube and Spotify (`app/Support/RecordingName.php`), so the server has to reach
both of them. Without them, authors write the names themselves. It never asks for the same one twice in a week, and it
only tells them which one it is, and not who wants to know.

Uploaded pictures are painted anew, as WebP in up to three sizes. So browsers can choose the one that they need, and
nothing that was hidden in a photo gets out, such as the place where it was taken. Animated GIFs stay as they are, with
a still picture for people who do not want to see things move. Pictures that no post and no page uses are deleted after
a month, if [the scheduler runs](https://laravel.com/docs/13.x/scheduling#running-the-scheduler).

## Putting it online

Install without the tools for development, and create the settings:

```bash
composer install --no-dev
cp .env.example .env
```

In `.env`, set `APP_ENV=production` and `APP_DEBUG=false`, and add `SESSION_SECURE_COOKIE=true`. Then create everything that
Laravel needs, without the sample posts:

```bash
touch database/database.sqlite
php artisan key:generate --force
php artisan storage:link
php artisan migrate --force
php artisan optimize
```

Serve `public/` with [PHP-FPM](https://laravel.com/docs/13.x/deployment) at an address that only the Node server of the
[client](../client/readme.md) can reach, and tell that one with `API_URL`. The Node server belongs behind something that
speaks HTTPS. After every update, run the last two commands again.

## Good to know

Users are recognised by Laravel's session cookie. Scripts cannot read it, and guests who only read do not get one.
