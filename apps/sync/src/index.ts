import { LeveldbDocPersistence } from "./persistence/leveldb";
import { createSyncServer } from "./server";

const port = Number(process.env.PORT ?? 1234);
const dir = process.env.LEVELDB_DIR ?? "./leveldb-data";

const persistence = new LeveldbDocPersistence(dir);
const server = createSyncServer(persistence);

server.listen(port).then((actual) => {
  console.log(`sync server listening on :${actual} (leveldb: ${dir})`);
});

async function shutdown(): Promise<void> {
  await server.close();
  await persistence.destroy();
  process.exit(0);
}

process.on("SIGTERM", () => void shutdown());
process.on("SIGINT", () => void shutdown());
