import { createHash, timingSafeEqual } from "node:crypto";
import { ZodError } from "zod";
import { tools } from "./tools";

const maxBytes = 64 * 1024;
const noStore = { "Cache-Control": "no-store" };

function error(status: number, message: string, headers?: Record<string, string>) {
  return Response.json({ error: message }, { status, headers: { ...noStore, ...headers } });
}

export function authorize(request: Request) {
  const origin = request.headers.get("origin");
  if (origin !== null && (!origin || origin === "null" || origin !== process.env.PLANCHECK_API_ORIGIN)) {
    return error(403, "Untrusted Origin.");
  }
  const entries = (process.env.PLANCHECK_API_KEY_HASHES ?? "").split(",").map(item => item.trim());
  const hashes = new Map<string, Buffer>();
  for (const entry of entries) {
    const match = /^([a-z0-9_-]+):([a-f0-9]{64})$/i.exec(entry);
    if (!match || hashes.has(match[1])) return error(503, "Private API keys are not configured correctly.");
    hashes.set(match[1], Buffer.from(match[2], "hex"));
  }
  const key = /^Bearer ([a-zA-Z0-9._~+/-]+=*)$/i.exec(request.headers.get("authorization") ?? "")?.[1];
  const digest = createHash("sha256").update(key ?? "").digest();
  let accepted = false;
  for (const hash of hashes.values()) accepted = timingSafeEqual(digest, hash) || accepted;
  if (!key || !accepted) {
    return error(401, "Supply a valid tester bearer key.", { "WWW-Authenticate": 'Bearer realm="PlanCheck"' });
  }
}

// Bound the stream itself. Chunked requests need not declare a Content-Length.
export async function jsonPost(request: Request, handle: (body: unknown) => Response | Promise<Response>) {
  const denied = authorize(request);
  if (denied) return denied;
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return error(415, "Use application/json.");
  }
  if (Number(request.headers.get("content-length")) > maxBytes) return error(413, "Body exceeds 64 KiB.");
  const reader = request.body?.getReader();
  if (!reader) return error(400, "Supply a JSON body.");
  let body: unknown;
  try {
    const chunks = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        return error(413, "Body exceeds 64 KiB.");
      }
      chunks.push(value);
    }
    body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return error(400, "Invalid JSON body.");
  }
  try {
    const response = await handle(body);
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (cause) {
    if (cause instanceof ZodError) {
      const issues = cause.issues.slice(0, 5).map(({ path, message }) => ({ path, message }));
      return Response.json({ error: "Invalid input.", issues }, { status: 400, headers: noStore });
    }
    return error(500, "Could not complete the check.");
  }
}

export function restHandler(name: string) {
  const tool = tools.find(tool => tool.name === name);
  if (!tool) throw new Error("Unknown PlanCheck route.");
  return (request: Request) => jsonPost(request, body => Response.json(tool.execute(body)));
}
