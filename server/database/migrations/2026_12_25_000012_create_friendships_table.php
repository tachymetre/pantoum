<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Somebody has added somebody else. The other direction would be a friendship of its own.
        Schema::create('friendships', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('friend_id')->constrained('users')->cascadeOnDelete();
            $table->timestamp('created_at')->useCurrent();

            $table->unique(['user_id', 'friend_id']);
            $table->index(['user_id', 'id']);
        });

        Schema::table('notifications', function (Blueprint $table): void {
            $table->foreignId('friendship_id')->nullable()->constrained()->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        DB::table('notifications')->whereNotNull('friendship_id')->delete();

        Schema::table('notifications', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('friendship_id');
        });
        Schema::dropIfExists('friendships');
    }
};
