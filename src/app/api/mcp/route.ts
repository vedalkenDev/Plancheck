import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { authorize, jsonPost } from "@/mcp/http";
import { createServer } from "@/mcp/tools";

export function POST(request: Request) {
  return jsonPost(request, async parsedBody => {
    const server = createServer();
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    try {
      await server.connect(transport);
      return await transport.handleRequest(request, { parsedBody });
    } finally {
      await server.close();
    }
  });
}

// Stateless JSON responses have no server-initiated stream or session to delete.
export function GET(request: Request) {
  return authorize(request) ?? Response.json({ error: "Use POST." }, { status: 405, headers: { Allow: "POST" } });
}
export const DELETE = GET;
