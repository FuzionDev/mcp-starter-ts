# mcp-starter-ts

A small, tested template for building your own [Model Context Protocol](https://modelcontextprotocol.io) server in TypeScript. Fork it, swap the example tools for your own, and run it locally over stdio or deploy it over Streamable HTTP.

## What's inside

- **One place to define everything.** `src/server.ts` builds the server; the stdio entry, the HTTP entry and the tests all reuse it.
- **Example tools** that work offline: `hash_text`, `base64`, `decode_jwt`, `generate_uuid` and `convert_time` (which also returns structured output).
- **A resource** (`about://server`) and **a prompt** (`commit_message`) so you can see all three MCP building blocks.
- **Two transports.** stdio for Claude Desktop, Claude Code and other local clients; stateless Streamable HTTP with an optional bearer token for remote use.
- **Tests** that talk to the server through a real MCP client, in memory and over HTTP.
- **Dockerfile** and **CI** (type check, tests and build on Node 20 and 22, plus a Docker build).

## Quick start

```bash
npm install
npm run build
npm test
npm run inspect      # opens the MCP Inspector against the stdio server
```

## Use it from an MCP client

### Claude Code

```bash
claude mcp add starter -- node /absolute/path/to/mcp-starter-ts/dist/stdio.js
```

### Claude Desktop and other JSON-configured clients

```json
{
  "mcpServers": {
    "starter": {
      "command": "node",
      "args": ["/absolute/path/to/mcp-starter-ts/dist/stdio.js"]
    }
  }
}
```

## Run over HTTP

```bash
MCP_AUTH_TOKEN=change-me PORT=3000 npm run start:http
# or
docker build -t mcp-starter-ts . && docker run -p 3000:3000 -e MCP_AUTH_TOKEN=change-me mcp-starter-ts
```

The endpoint is `POST /mcp`; `GET /health` is open for load balancer checks. Clients send `Authorization: Bearer <token>`. If `MCP_AUTH_TOKEN` is unset, the server logs a warning and accepts every request, which is only fine on your own machine.

The HTTP server is stateless: every request gets a fresh server instance, so you can run several copies behind a load balancer without sticky sessions. If your tools need per-session state, switch to a `sessionIdGenerator` (see the SDK docs).

## Add your own tool

```ts
// src/tools/weather.ts
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

export function registerWeatherTools(server: McpServer) {
  server.registerTool(
    "get_forecast",
    {
      description: "Forecast for a city",
      inputSchema: { city: z.string() },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async ({ city }) => ({ content: [{ type: "text", text: `Sunny in ${city}` }] }),
  );
}
```

Then call `registerWeatherTools(server)` in `src/server.ts` and add a test in `test/server.test.ts`.

Tips that save debugging time:

- Write clear descriptions. The model picks tools from the name and description alone.
- Return `isError: true` with a readable message instead of throwing, so the model can recover.
- On stdio, never write to stdout. Use `console.error` for logs.

## Publish to npm

1. Change `name`, `version`, `description` and `repository` in `package.json`.
2. `npm login`, then `npm publish --access public`. `prepublishOnly` type checks, tests and builds first.
3. Users can then run it with `npx your-package-name` in their client config.

## Built by FuzionDev

[FuzionDev](https://github.com/FuzionDev) builds web platforms, cloud infrastructure and AI integrations, including custom MCP servers that connect agents to your own systems.

## Licence

MIT
