import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { registerEncodingTools } from "./tools/encoding.js";
import { registerTimeTools } from "./tools/time.js";

export const SERVER_NAME = "mcp-starter-ts";
export const SERVER_VERSION = "0.1.0";

/**
 * Build the MCP server. Every transport (stdio, HTTP, tests) calls this, so
 * tools, resources and prompts are defined in exactly one place.
 */
export function createServer() {
  const server = new McpServer({ name: SERVER_NAME, version: SERVER_VERSION });

  registerEncodingTools(server);
  registerTimeTools(server);

  server.registerResource(
    "about",
    "about://server",
    { title: "About this server", description: "What this server offers", mimeType: "text/markdown" },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: "text/markdown",
          text: `# ${SERVER_NAME} ${SERVER_VERSION}\n\nOffline developer utilities: hashing, Base64, JWT decoding, UUIDs and time zone conversion.`,
        },
      ],
    }),
  );

  server.registerPrompt(
    "commit_message",
    {
      title: "Write a commit message",
      description: "Turn a description of a change into a Conventional Commits message.",
      argsSchema: { change: z.string().describe("What changed and why") },
    },
    ({ change }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text:
              "Write a Conventional Commits message for this change. Use a short imperative subject " +
              "(type(scope): summary, at most 72 characters), a blank line, then a body that explains why.\n\n" +
              change,
          },
        },
      ],
    }),
  );

  return server;
}
