import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createServer } from "../src/server.js";

let client: Client;

beforeAll(async () => {
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await createServer().connect(serverTransport);
  client = new Client({ name: "test", version: "0.0.0" });
  await client.connect(clientTransport);
});

afterAll(() => client.close());

const callText = async (name: string, args: Record<string, unknown>) => {
  const result = await client.callTool({ name, arguments: args });
  const [first] = result.content as Array<{ type: string; text: string }>;
  return { text: first.text, isError: result.isError ?? false, result };
};

describe("server", () => {
  it("lists every tool with an input schema", async () => {
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name).sort()).toEqual([
      "base64",
      "convert_time",
      "decode_jwt",
      "generate_uuid",
      "hash_text",
    ]);
    for (const tool of tools) expect(tool.inputSchema.type).toBe("object");
  });

  it("hashes text with sha256 by default", async () => {
    const { text } = await callText("hash_text", { text: "hello" });
    expect(text).toBe("2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824");
  });

  it("round-trips Base64, including the URL-safe alphabet", async () => {
    const encoded = await callText("base64", { text: "Grüezi ?>", mode: "encode", urlSafe: true });
    expect(encoded.text).not.toMatch(/[+/=]/);
    const decoded = await callText("base64", { text: encoded.text, mode: "decode", urlSafe: true });
    expect(decoded.text).toBe("Grüezi ?>");
  });

  it("decodes a JWT without claiming it is verified", async () => {
    const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
    const token = `${part({ alg: "HS256", typ: "JWT" })}.${part({ sub: "42", exp: 1_000_000_000 })}.sig`;
    const { text } = await callText("decode_jwt", { token });
    const decoded = JSON.parse(text);
    expect(decoded.payload.sub).toBe("42");
    expect(decoded.dates.exp).toBe("2001-09-09T01:46:40.000Z");
    expect(decoded.expired).toBe(true);
    expect(decoded.signatureVerified).toBe(false);
  });

  it("returns a tool error, not a crash, for a malformed JWT", async () => {
    const { isError, text } = await callText("decode_jwt", { token: "not-a-jwt" });
    expect(isError).toBe(true);
    expect(text).toMatch(/three dot-separated parts/);
  });

  it("rejects arguments outside the schema", async () => {
    const { isError } = await callText("generate_uuid", { count: 1000 });
    expect(isError).toBe(true);
  });

  it("generates the requested number of UUIDs", async () => {
    const { text } = await callText("generate_uuid", { count: 3 });
    expect(text.split("\n")).toHaveLength(3);
  });

  it("converts time and returns structured content", async () => {
    const { result } = await callText("convert_time", { time: "1797584400", zones: ["Asia/Karachi", "Europe/Zurich"] });
    expect(result.structuredContent).toMatchObject({ utc: "2026-12-18T09:00:00.000Z", epochSeconds: 1797584400 });
    expect((result.structuredContent as { zones: Record<string, string> }).zones["Asia/Karachi"]).toContain("14:00:00");
  });

  it("serves the about resource and the commit_message prompt", async () => {
    const resource = await client.readResource({ uri: "about://server" });
    expect((resource.contents[0] as { text: string }).text).toContain("mcp-starter-ts");

    const prompt = await client.getPrompt({ name: "commit_message", arguments: { change: "Add retries to the S3 upload" } });
    expect((prompt.messages[0].content as { text: string }).text).toContain("Add retries to the S3 upload");
  });
});
