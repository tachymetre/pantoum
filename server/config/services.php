<?php

// Where to ask for the names of songs and videos. The browser tests have a stand-in for both.
return [
    'youtube' => ['url' => env('YOUTUBE_URL', 'https://www.youtube.com')],
    'spotify' => ['url' => env('SPOTIFY_URL', 'https://open.spotify.com')],
];
