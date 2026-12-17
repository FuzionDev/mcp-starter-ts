import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

/** Format one instant in several IANA time zones. */
export function convertTime(isoOrEpoch: string, zones: string[]) {
  const asNumber = Number(isoOrEpoch);
  const date = Number.isFinite(asNumber)
    ? new Date(asNumber < 1e12 ? asNumber * 1000 : asNumber) // seconds or milliseconds
    : new Date(isoOrEpoch);
  if (Number.isNaN(date.getTime())) throw new Error(`Cannot parse "${isoOrEpoch}" as a date.`);

  return {
    utc: date.toISOString(),
    epochSeconds: Math.floor(date.getTime() / 1000),
    zones: Object.fromEntries(
      zones.map((zone) => [
        zone,
        new Intl.DateTimeFormat("en-GB", {
          timeZone: zone,
          dateStyle: "medium",
          timeStyle: "long",
        }).format(date),
      ]),
    ),
  };
}

export function registerTimeTools(server: McpServer) {
  server.registerTool(
    "convert_time",
    {
      title: "Convert a time between zones",
      description:
        "Convert an ISO 8601 date or a Unix timestamp (seconds or milliseconds) into UTC and the given IANA time zones.",
      inputSchema: {
        time: z.string().describe('For example "2026-12-18T09:00:00+05:00" or "1797584400"'),
        zones: z.array(z.string()).min(1).max(10).default(["UTC"]).describe('IANA zones such as "Europe/Zurich"'),
      },
      outputSchema: {
        utc: z.string(),
        epochSeconds: z.number(),
        zones: z.record(z.string(), z.string()),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ time, zones }) => {
      try {
        const result = convertTime(time, zones);
        return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }], structuredContent: result };
      } catch (error) {
        return { content: [{ type: "text", text: (error as Error).message }], isError: true };
      }
    },
  );
}
