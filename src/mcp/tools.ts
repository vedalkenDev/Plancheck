import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { z } from "zod";
import { checkGlazing, checkStairs, glazingInput, stairsInput } from "./checks";
import { checkIds, explainCheck, explainInput } from "./explain";

function tool<Schema extends z.ZodObject>(
  name: string, description: string, inputSchema: Schema,
  run: (input: z.infer<Schema>) => { text: string; data: Record<string, unknown> },
) {
  return {
    name, description, inputSchema,
    execute(input: unknown) {
      return run(inputSchema.parse(input));
    },
  };
}

const ask = "Ask the user for missing measurements. Never guess.";
export const tools = [
  tool("check_stairs", `Check labelled flights for riser and going in mm only. ${ask}`, stairsInput, checkStairs),
  tool("check_glazing", `Check the XA deemed-to-satisfy path for each labelled storey. Give nett floor m² and either total glazed m² or window types, sizes in mm and quantities. ${ask}`, glazingInput, checkGlazing),
  tool("explain_check", `Explain a PlanCheck result and its limits without making a new judgement. IDs include ${checkIds.join(", ")}. ${ask}`, explainInput, explainCheck),
];

export function createServer() {
  const server = new McpServer({ name: "plancheck", version: "0.1.0" });
  for (const { name, description, inputSchema, execute } of tools) {
    server.registerTool(name, {
      description, inputSchema,
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    }, (input: unknown) => {
      const { data, text } = execute(input);
      return { content: [{ type: "text" as const, text }], structuredContent: data };
    });
  }
  return server;
}
