<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->json('boxes')->nullable();
        });

        // The pictures on a page, so that nobody takes them for forgotten ones.
        Schema::create('page_picture', function (Blueprint $table): void {
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('picture_id')->index()->constrained()->cascadeOnDelete();
            $table->primary(['user_id', 'picture_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('page_picture');
        Schema::dropColumns('users', 'boxes');
    }
};
