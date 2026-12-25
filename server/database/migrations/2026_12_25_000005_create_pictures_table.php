<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('pictures', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('folder', 26)->unique();
            $table->unsignedSmallInteger('width');
            $table->unsignedSmallInteger('height');
            $table->boolean('is_animated');
            $table->text('placeholder');
            $table->timestamp('created_at')->useCurrent();
        });

        Schema::create('picture_post', function (Blueprint $table): void {
            $table->foreignId('post_id')->constrained()->cascadeOnDelete();
            $table->foreignId('picture_id')->constrained()->cascadeOnDelete();

            $table->primary(['post_id', 'picture_id']);
            $table->index('picture_id');
        });

        Schema::table('posts', function (Blueprint $table): void {
            $table->foreignId('cover_id')->nullable()->constrained('pictures')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('posts', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('cover_id');
        });

        Schema::dropIfExists('picture_post');
        Schema::dropIfExists('pictures');
    }
};
