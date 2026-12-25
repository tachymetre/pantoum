<?php

return [

    // Only what is different from the defaults of Laravel.
    'disks' => [

        'pictures' => [
            'driver' => 'local',
            'root' => storage_path('app/public/pictures'),
            // Relative, because browsers only talk to the server of the web app, which passes this on.
            'url' => '/storage/pictures',
            'visibility' => 'public',
            'throw' => true,
        ],

    ],

];
