import { createInMemoryStockRepositoryBundle } from "./adapters/in-memory-stock-repositories.js";
import { buildServer } from "./app.js";

const server = buildServer({
  repositories: createInMemoryStockRepositoryBundle()
});

async function start() {
  try {
    await server.listen({
      host: "0.0.0.0",
      port: Number(process.env.PORT ?? 3000)
    });
  } catch (error) {
    server.log.error(error);
    process.exit(1);
  }
}

void start();
