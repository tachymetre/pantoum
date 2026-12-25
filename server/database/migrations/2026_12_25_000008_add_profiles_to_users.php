<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->string('bio', 300)->nullable();
            $table->json('theme')->nullable();
            // A short message to the world, as on Yahoo! 360°.
            $table->string('blast', 140)->nullable();
            $table->timestamp('blast_at')->nullable()->index();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->dropIndex(['blast_at']);
            $table->dropColumn(['bio', 'theme', 'blast', 'blast_at']);
        });
    }
};
