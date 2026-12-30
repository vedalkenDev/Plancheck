import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes, createHash } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:net";
import { resolve } from "node:path";
import test from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { Validator } from "@seriousme/openapi-schema-validator";
import { sealGate } from "../src/lib/auth/gate";

const secret = () => randomBytes(32).toString("base64url");
const hash = (key: string) => createHash("sha256").update(key).digest("hex");
const email = "tester@example.invalid";
process.env.PLANCHECK_GATE_SECRET = secret();
const cookie = `pc_gate=${encodeURIComponent(sealGate(email))}`;
const tester = secret();
const removed = secret();
const auth = { authorization: `Bearer ${tester}` };
const active = `architect:${hash(tester)}`;
const endpoints = ["/api/mcp", "/api/v1/check-stairs", "/api/v1/check-glazing", "/api/v1/explain-check"];

async function withProductionServer(hashes: string, run: (url: string) => Promise<void>) {
  const probe = createServer().listen(0, "127.0.0.1");
  await once(probe, "listening");
  const address = probe.address();
  assert.ok(address && typeof address !== "string");
  const port = String(address.port);
  const url = "http://127.0.0.1:" + port;
  probe.close();
  await once(probe, "close");
  const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", port], {
    env: { ...process.env, PLANCHECK_ALLOWED_EMAILS: email, PLANCHECK_API_KEY_HASHES: hashes,
      PLANCHECK_API_ORIGIN: url, NEXT_TELEMETRY_DISABLED: "1", SUPABASE_SERVICE_ROLE_KEY: "", NEXT_PUBLIC_SUPABASE_URL: "" },
    stdio: ["ignore", "ignore", "inherit"],
  });
  try {
    for (let attempt = 0; attempt < 100; attempt++) {
      if (child.exitCode !== null) throw new Error("Production server exited. Run npm run build first.");
      if (await fetch(url + "/api/v1/openapi.json").catch(() => null)) return await run(url);
      await delay(100);
    }
    throw new Error("Production server did not start.");
  } finally {
    if (child.exitCode === null) {
      const closed = once(child, "exit");
      child.kill();
      await closed;
    }
  }
}

test("production HTTP MCP, REST and stdio return identical results", async () => {
  await withProductionServer(`${active},second:${hash(removed)}`, async url => {
    const doc = await (await fetch(url + "/api/v1/openapi.json")).json();
    const validation = await new Validator().validate(doc);
    assert.ok(validation.valid, JSON.stringify(validation.errors));
    assert.deepEqual(Object.keys(doc.paths).sort(), endpoints.slice(1).sort());
    assert.deepEqual(doc.security, [{ testerKey: [] }]);
    const rest = (path: string, body: string, headers: Record<string, string> = auth) =>
      fetch(url + path, { method: "POST", headers: { "content-type": "application/json", ...headers }, body });
    assert.equal((await rest(endpoints[3], '{"id":"parking"}', { authorization: `Bearer ${removed}` })).status, 200);
    const local = new Client({ name: "local-test", version: "1" });
    const remote = new Client({ name: "remote-test", version: "1" });
    try {
      await local.connect(new StdioClientTransport({ command: process.execPath, args: [resolve("build/plancheck-mcp.cjs")] }));
      await remote.connect(new StreamableHTTPClientTransport(new URL("/api/mcp", url), { requestInit: { headers: auth } }));
      const { tools } = await remote.listTools();
      assert.deepEqual(tools, (await local.listTools()).tools);
      assert.equal(tools.length, 3);
      for (const tool of tools) {
        const path = "/api/v1/" + tool.name.replaceAll("_", "-");
        const operation = doc.paths[path].post;
        assert.equal(operation.operationId, tool.name);
        const schema = operation.requestBody.content["application/json"].schema;
        assert.deepEqual(schema.properties, tool.inputSchema.properties);
        const args = tool.name === "check_stairs" ? { flights: [{ label: "A", riserMm: 200.4, goingMm: 240 }] }
          : tool.name === "check_glazing" ? { storeys: [{ label: "Ground", nettFloorM2: 100,
            windows: [{ type: "W1", widthMm: 2000, heightMm: 1500, quantity: 6 }] }] }
          : { id: "part-m", detail: "Riser over limit" };
        const call = { name: tool.name, arguments: args };
        const fromMcp = await remote.callTool(call);
        assert.ok(!fromMcp.isError);
        assert.deepEqual(fromMcp, await local.callTool(call));
        const fromRest = await rest(path, JSON.stringify(args), { ...auth, origin: url });
        assert.equal(fromRest.status, 200);
        const { data, text } = await fromRest.json();
        assert.deepEqual(data, fromMcp.structuredContent);
        assert.deepEqual([{ type: "text", text }], fromMcp.content);
      }
    } finally {
      await Promise.all([remote.close(), local.close()]);
    }
    const get = (path: string, headers: Record<string, string>) => fetch(url + path, { headers, redirect: "manual" });
    assert.equal((await get("/plancheck", auth)).status, 307);
    assert.equal((await get("/plancheck", { cookie })).status, 200);
    for (const path of ["/api/sans/pdf", "/api/v1/other", "/api/mcp/extra"]) {
      const response = await get(path, auth);
      assert.equal(response.status, 401);
      assert.equal(response.headers.get("www-authenticate"), null);
    }
    for (const path of endpoints) {
      const denied: Record<string, string>[] = [{}, { cookie }, { authorization: "Bearer wrong" }];
      for (const headers of denied) {
        const response = await rest(path, "{}", headers);
        assert.equal(response.status, 401);
        assert.match(response.headers.get("www-authenticate") ?? "", /^Bearer/);
      }
      assert.equal((await rest(path, "{}", { ...auth, origin: "https://untrusted.invalid" })).status, 403);
      assert.equal((await rest(path, " ".repeat(65537))).status, 413);
      assert.equal((await rest(path, "{")).status, 400);
      assert.equal((await rest(path, "{}", { ...auth, "content-type": "text/plain" })).status, 415);
    }
    const chunked = await fetch(url + endpoints[1], {
      method: "POST", headers: { ...auth, "content-type": "application/json" },
      body: new ReadableStream({
        start(controller) {
          controller.enqueue(new Uint8Array(65536));
          controller.enqueue(new Uint8Array(1));
          controller.close();
        },
      }),
      duplex: "half",
    } as RequestInit);
    assert.equal(chunked.status, 413);
    const invalid = await rest(endpoints[3], '{"id":"unknown"}');
    assert.equal(invalid.status, 400);
    assert.match(await invalid.text(), /part-m/);
    assert.equal((await get("/api/mcp", auth)).status, 405);
  });
});

test("revoking one tester leaves the other active", async () => {
  await withProductionServer(active, async url => {
    for (const path of endpoints) {
      const response = await fetch(url + path, { method: "POST", headers: { authorization: `Bearer ${removed}` } });
      assert.equal(response.status, 401);
    }
    assert.equal((await fetch(url + "/api/mcp", { headers: auth })).status, 405);
  });
});

test("missing key configuration fails closed", async () => {
  await withProductionServer("", async url => {
    for (const path of endpoints) {
      assert.equal((await fetch(url + path, { method: "POST", headers: auth })).status, 503);
    }
  });
});
