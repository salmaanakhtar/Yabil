import { readFile } from "node:fs/promises";

import { MongoClient } from "mongodb";

const uri = required("MONGODB_URI");
const databaseName = required("YABIL_RESTORE_DATABASE");
const backupFile = required("YABIL_BACKUP_FILE");
const confirmation = `RESTORE_${databaseName}`;

if (process.env.YABIL_RESTORE_CONFIRM !== confirmation) {
  throw new Error(`This replaces every collection in ${databaseName}. Set YABIL_RESTORE_CONFIRM=${confirmation} after verifying the target.`);
}

const backup = JSON.parse(await readFile(backupFile, "utf8"));
if (backup.formatVersion !== 1 || backup.databaseName !== databaseName || !backup.collections || typeof backup.collections !== "object") {
  throw new Error("The backup file is invalid or belongs to a different database.");
}

const client = new MongoClient(uri);
try {
  await client.connect();
  const database = client.db(databaseName);
  await database.dropDatabase();
  for (const [collectionName, documents] of Object.entries(backup.collections)) {
    if (!Array.isArray(documents)) throw new Error(`Backup collection ${collectionName} is invalid.`);
    if (documents.length > 0) await database.collection(collectionName).insertMany(documents);
    else await database.createCollection(collectionName);
  }
  console.log(`Backup restored into ${databaseName}. Application indexes will be recreated on the next warm API instance.`);
} finally {
  await client.close();
}

function required(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} must be set.`);
  return value;
}
