import type Database from "better-sqlite3";

export const version = 2;
export const name = "nominee-images";

export function up(database: Database.Database): void {
	database.exec(`
		DROP INDEX videos_nominee_id_idx;
		ALTER TABLE videos RENAME TO videos_before_images;
		CREATE TABLE videos (
			id TEXT PRIMARY KEY,
			nominee_id TEXT NOT NULL REFERENCES nominees(id) ON DELETE CASCADE,
			mime_type TEXT NOT NULL CHECK (mime_type IN ('video/mp4', 'video/webm', 'image/png', 'image/jpeg', 'image/webp', 'image/avif')),
			size_bytes INTEGER NOT NULL,
			created_at INTEGER NOT NULL
		) STRICT;
		INSERT INTO videos (id, nominee_id, mime_type, size_bytes, created_at)
		SELECT id, nominee_id, mime_type, size_bytes, created_at FROM videos_before_images;
		DROP TABLE videos_before_images;
		CREATE INDEX videos_nominee_id_idx ON videos(nominee_id);
	`);
}
