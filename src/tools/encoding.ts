import { createHash, randomUUID } from "node:crypto";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

const text = (value: string) => ({ content: [{ type: "text" as const, text: value }] });

/** Small, offline developer utilities. Replace or extend these with your own tools. */
export function registerEncodingTools(server: McpServer) {
  server.registerTool(
    "hash_text",
    {
      title: "Hash text",
      description: "Return the hex digest of a string (sha256, sha1 or md5).",
      inputSchema: {
        text: z.string().describe("The text to hash, as UTF-8"),
        algorithm: z.enum(["sha256", "sha1", "md5"]).default("sha256"),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ text: input, algorithm }) => text(createHash(algorithm).update(input, "utf8").digest("hex")),
  );

  server.registerTool(
    "base64",
    {
      title: "Base64 encode or decode",
      description: "Encode UTF-8 text to Base64, or decode Base64 (standard or URL-safe) back to text.",
      inputSchema: {
        text: z.string(),
        mode: z.enum(["encode", "decode"]),
        urlSafe: z.boolean().default(false).describe("Use the URL-safe alphabet without padding"),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ text: input, mode, urlSafe }) => {
      const encoding = urlSafe ? "base64url" : "base64";
      return text(
        mode === "encode"
          ? Buffer.from(input, "utf8").toString(encoding)
          : Buffer.from(input, encoding).toString("utf8"),
      );
    },
  );

  server.registerTool(
    "decode_jwt",
    {
      title: "Decode a JWT",
      description:
        "Show the header and payload of a JSON Web Token, with exp/iat/nbf as ISO dates. " +
        "Does NOT verify the signature, so never use it to decide whether to trust a token.",
      inputSchema: { token: z.string().describe("The compact JWT, header.payload.signature") },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ token }) => {
      const parts = token.trim().split(".");
      if (parts.length !== 3) {
        return { ...text("Not a JWT: expected three dot-separated parts."), isError: true };
      }
      try {
        const [header, payload] = parts.slice(0, 2).map((part) => JSON.parse(Buffer.from(part, "base64url").toString("utf8")));
        const dates: Record<string, string> = {};
        for (const claim of ["exp", "iat", "nbf"]) {
          if (typeof payload[claim] === "number") dates[claim] = new Date(payload[claim] * 1000).toISOString();
        }
        const expired = typeof payload.exp === "number" ? payload.exp * 1000 < Date.now() : undefined;
        return text(JSON.stringify({ header, payload, dates, expired, signatureVerified: false }, null, 2));
      } catch {
        return { ...text("Could not decode: the header or payload is not Base64url-encoded JSON."), isError: true };
      }
    },
  );

  server.registerTool(
    "generate_uuid",
    {
      title: "Generate UUIDs",
      description: "Generate one or more random (v4) UUIDs.",
      inputSchema: { count: z.number().int().min(1).max(100).default(1) },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ count }) => text(Array.from({ length: count }, () => randomUUID()).join("\n")),
  );
}
