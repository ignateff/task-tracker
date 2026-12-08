import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { OpenAPIBackend } from "openapi-backend";
import { createServer } from "vite";
import { expect, test } from "vitest";
import { parse } from "yaml";
import { getGetHealthUrl } from "../../../generated/sdk/client.ts";

test("the static health resource matches its HTTP contract", async () => {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const definition = parse(
    readFileSync(new URL("../../../generated/openapi/openapi.yaml", import.meta.url), "utf8"),
  );
  const api = new OpenAPIBackend({ definition, quick: true });
  await api.init();

  const server = await createServer({
    root,
    configFile: false,
    server: { host: "127.0.0.1", port: 0, watch: null },
  });
  try {
    await server.listen(0);
    const address = server.httpServer?.address();
    if (!address || typeof address === "string") throw new Error("Missing test server address");

    const response = await fetch(`http://127.0.0.1:${address.port}${getGetHealthUrl()}`);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");
    const body: unknown = await response.json();
    expect(api.validateResponse(body, "getHealth", 200).valid).toBe(true);
  } finally {
    await server.close();
  }
});
