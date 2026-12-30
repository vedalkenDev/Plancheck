import { z } from "zod";
import { tools } from "@/mcp/tools";
import { notice } from "@/mcp/checks";

export function GET(request: Request) {
  const paths = Object.fromEntries(tools.map(({ name, description, inputSchema }) => {
    const schema = z.toJSONSchema(inputSchema, { io: "input" });
    const post = {
      operationId: name, description,
      requestBody: { required: true, content: { "application/json": { schema } } },
      responses: {
        200: {
          description: "Plain text and the same structured result as MCP.",
          content: { "application/json": { schema: {
            type: "object", required: ["text", "data"],
            properties: { text: { type: "string" }, data: { type: "object" } },
          } } },
        },
        400: { description: "Invalid input" },
        401: { description: "Missing or invalid tester key" },
        403: { description: "Untrusted origin" },
        413: { description: "Body exceeds 64 KiB" },
        415: { description: "Expected JSON" },
        503: { description: "Private API keys unavailable" },
      },
    };
    return [`/api/v1/${name.replaceAll("_", "-")}`, { post }];
  }));
  return Response.json({
    openapi: "3.1.0",
    info: { title: "PlanCheck", version: "1.0.0", description: notice },
    servers: [{ url: process.env.PLANCHECK_API_ORIGIN || new URL(request.url).origin }],
    components: { securitySchemes: { testerKey: { type: "http", scheme: "bearer" } } },
    security: [{ testerKey: [] }],
    paths,
  });
}
