import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { migrateDatabase } from "./migrate.server.ts";

const databasePath = resolve(process.cwd(), process.env.DATABASE_PATH ?? "data/awardify.sqlite");
mkdirSync(dirname(databasePath), { recursive: true });

const database = new Database(databasePath, { timeout: 5000 });
database.pragma("journal_mode = WAL");
database.pragma("foreign_keys = ON");
migrateDatabase(database);

export default database;
