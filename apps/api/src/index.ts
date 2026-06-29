import { createApiAppRuntime } from "./runtime.js";

async function start() {
  const runtime = await createApiAppRuntime();
  const { config, server } = runtime;

  try {
    await server.listen({
      host: "0.0.0.0",
      port: config.port
    });
    server.log.info(
      {
        companyId: config.defaultCompanyId,
        driver: runtime.driver
      },
      "Yabil API started"
    );

    for (const signal of ["SIGINT", "SIGTERM"] as const) {
      process.on(signal, async () => {
        await server.close();
        await runtime.close();
        process.exit(0);
      });
    }
  } catch (error) {
    server.log.error(error);
    await runtime.close();
    process.exit(1);
  }
}

void start();
