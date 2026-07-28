import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { MongoClient } from "mongodb";

const uri = required("MONGODB_URI");
const databaseName = required("YABIL_BACKUP_DATABASE");
const outputFile = process.env.YABIL_BACKUP_FILE ?? path.resolve("backups", `${databaseName}-${timestamp()}.json`);
const client = new MongoClient(uri);

try {
  await client.connect();
  const database = client.db(databaseName);
  const collectionNames = (await database.listCollections({}, { nameOnly: true }).toArray())
    .map((collection) => collection.name)
    .sort();
  const collections = {};

  for (const collectionName of collectionNames) {
    collections[collectionName] = await database.collection(collectionName).find({}).toArray();
  }

  await mkdir(path.dirname(outputFile), { recursive: true });
  await writeFile(outputFile, JSON.stringify({ collections, databaseName, exportedAt: new Date().toISOString(), formatVersion: 1 }, null, 2));
  console.log(`Backup exported to ${outputFile}`);
} finally {
  await client.close();
}

function required(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} must be set.`);
  return value;
}

function timestamp() {
  return new Date().toISOString().replaceAll(":", "-").replace(/\.\d{3}Z$/, "Z");
}
