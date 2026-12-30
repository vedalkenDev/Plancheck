import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createServer } from "./tools";

createServer().connect(new StdioServerTransport()).catch(() => {
  console.error("PlanCheck could not start the stdio server.");
  process.exitCode = 1;
});
