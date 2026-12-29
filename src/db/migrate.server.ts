import type Database from "better-sqlite3";
import * as initialSchema from "./migrations/001_initial_schema.ts";
import * as nomineeImages from "./migrations/002_nominee_images.ts";
import * as nomineeMediaTable from "./migrations/003_nominee_media_table.ts";

const migrations = [initialSchema, nomineeImages, nomineeMediaTable].sort((left, right) => left.version - right.version);

export function migrateDatabase(database: Database.Database): void {
	database.exec(`
		CREATE TABLE IF NOT EXISTS schema_migrations (
			version INTEGER PRIMARY KEY,
			name TEXT NOT NULL,
			applied_at INTEGER NOT NULL
		) STRICT;
	`);

	const appliedMigrations = database.prepare("SELECT version FROM schema_migrations ORDER BY version").all() as { version: number }[];
	if (appliedMigrations.length === 0) {
		const existingApplicationSchema = database.prepare(`
			SELECT 1 FROM sqlite_master
			WHERE type = 'table' AND name = 'users'
		`).get();

		if (existingApplicationSchema)
			database.prepare("INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)").run(initialSchema.version, initialSchema.name, Date.now());
	}

	const currentVersionRow = database.prepare("SELECT MAX(version) AS version FROM schema_migrations").get() as { version: number | null };
	let currentVersion = currentVersionRow.version ?? 0;
	const latestVersion = migrations.at(-1)?.version ?? 0;
	if (currentVersion > latestVersion)
		throw new Error(`Database schema version ${currentVersion} is newer than this application supports (${latestVersion}).`);

	for (const migration of migrations) {
		if (migration.version <= currentVersion)
			continue;
		if (migration.version !== currentVersion + 1)
			throw new Error(`Missing database migration ${currentVersion + 1}.`);

		const applyMigration = database.transaction(() => {
			migration.up(database);
			database.prepare("INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)").run(migration.version, migration.name, Date.now());
		});
		applyMigration.immediate();
		currentVersion++;
	}
}
