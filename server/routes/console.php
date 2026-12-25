<?php

use Illuminate\Database\Console\PruneCommand;
use Illuminate\Support\Facades\Schedule;

// Deletes pictures that were uploaded, but never became part of a post.
Schedule::command(PruneCommand::class)->daily();
