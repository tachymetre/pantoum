<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('guestbook_entries', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('author_id')->constrained('users')->cascadeOnDelete();
            $table->text('body');
            $table->timestamp('created_at')->useCurrent();

            $table->index(['user_id', 'id']);
        });

        // Until now, all news were about a post.
        Schema::table('notifications', function (Blueprint $table): void {
            $table->foreignId('post_id')->nullable()->change();
            $table->foreignId('guestbook_entry_id')->nullable()->constrained()->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        DB::table('notifications')->whereNull('post_id')->delete();

        Schema::table('notifications', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('guestbook_entry_id');
            $table->foreignId('post_id')->nullable(false)->change();
        });
        Schema::dropIfExists('guestbook_entries');
    }
};
