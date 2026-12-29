import type Database from "better-sqlite3";

export const version = 3;
export const name = "nominee-media-table";

export function up(database: Database.Database): void {
	database.exec(`
		DROP INDEX videos_nominee_id_idx;
		ALTER TABLE videos RENAME TO nominee_media;
		CREATE INDEX nominee_media_nominee_id_idx ON nominee_media(nominee_id);
	`);
}
