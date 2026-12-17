import { createHttpApp } from "./http.js";

const port = Number(process.env.PORT ?? 3000);
const token = process.env.MCP_AUTH_TOKEN;
if (!token) console.warn("MCP_AUTH_TOKEN is not set, so /mcp accepts unauthenticated requests.");

createHttpApp({ token }).listen(port, () => console.log(`mcp-starter-ts listening on http://localhost:${port}/mcp`));
