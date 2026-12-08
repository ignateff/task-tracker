import { defineConfig } from "orval";

export default defineConfig({
  tracker: {
    input: "../generated/openapi/openapi.yaml",
    output: { target: "../generated/sdk/client.ts", client: "fetch" },
  },
});
