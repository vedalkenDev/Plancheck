import assert from "node:assert/strict";
import { copyFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { CallToolResultSchema } from "@modelcontextprotocol/sdk/types.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { SANS_RULES } from "../lib/sans/rules";
import { checkIds } from "./explain";

test("standalone bundle serves only the three read-only tools over stdio", async t => {
  const cwd = await mkdtemp(join(tmpdir(), "plancheck-"));
  const client = new Client({ name: "stdio-test", version: "1" });
  t.after(async () => {
    await client.close();
    await rm(cwd, { recursive: true, force: true });
  });
  await copyFile("build/plancheck-mcp.cjs", join(cwd, "server.cjs"));
  const errors: Error[] = [];
  client.onerror = error => errors.push(error);
  await client.connect(new StdioClientTransport({ command: process.execPath, args: ["server.cjs"], cwd }));
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map(tool => tool.name).sort(), ["check_glazing", "check_stairs", "explain_check"]);
  assert.ok(tools.every(tool => tool.annotations?.readOnlyHint));
  assert.deepEqual([...checkIds].sort(), SANS_RULES.map(rule => rule.id).sort());
  assert.match(JSON.stringify(tools), /xa-fenestration/);
  async function call(name: string, args: Record<string, unknown>) {
    const response = CallToolResultSchema.parse(await client.callTool({ name, arguments: args }));
    assert.ok(!response.isError, JSON.stringify(response.content));
    assert.ok(response.structuredContent);
    assert.match(JSON.stringify(response.content), /Pre-submission/);
    return response.structuredContent;
  }
  for (const id of checkIds) {
    const data = await call("explain_check", { id, detail: "example" });
    assert.ok(data.check && data.why && data.adjustment && data.how && data.clause && data.notChecked);
    if (["coverage", "parking"].includes(id)) assert.doesNotMatch(JSON.stringify(data), /SANS/);
  }
  const bad = await client.callTool({ name: "explain_check", arguments: { id: "unknown" } });
  assert.ok(bad.isError);
  assert.match(JSON.stringify(bad.content), /part-m/);
  const stairs = (...flights: object[]) => call("check_stairs", { flights });
  const ok = { label: "A", riserMm: 200, goingMm: 250 };
  assert.equal((await stairs(ok)).status, "pass");
  assert.equal((await stairs(ok, { label: "B" })).status, "review");
  assert.equal((await stairs(ok, { ...ok, label: "B", riserMm: 200.4 })).status, "fail");
  // As in the drawing audit, a known failure is never hidden by an unresolved flight.
  assert.equal((await stairs({ ...ok, riserMm: 220 }, { label: "B" })).status, "fail");
  assert.equal((await stairs(ok, ok)).status, "review");
  for (const riserMm of [null, 0, -2, 0.2, 20000, Infinity, NaN]) {
    assert.equal((await stairs({ ...ok, riserMm })).status, "review");
  }
  const glazing = (...storeys: object[]) => call("check_glazing", { storeys });
  const floor = { label: "Ground", nettFloorM2: 100 };
  const window = { type: "W1", widthMm: 2000, heightMm: 1500, quantity: 5 };
  assert.equal((await glazing({ ...floor, windows: [window] })).status, "pass");
  const wide = await glazing({ ...floor, windows: [{ type: "W1", widthMm: 9402, heightMm: 2985, quantity: 1 }] });
  assert.equal(wide.status, "fail");
  const mixed = await glazing({ ...floor, glazedM2: 15 },
    { ...floor, label: "First", windows: [{ ...window, quantity: 6 }] });
  assert.equal(mixed.status, "fail");
  assert.match(JSON.stringify(mixed.rows), /"status":"pass".*"status":"fail".*"cutM2":3/);
  const over = await glazing({ ...floor, glazedM2: 15.004 });
  assert.equal(over.status, "fail");
  assert.match(JSON.stringify(over.rows), /15\.004%.*0\.004 m².*SANS 204/);
  for (const extra of [{}, { nettFloorM2: 0, glazedM2: 10 }, { glazedM2: 0 }, { glazedM2: -5 }, { glazedM2: 10, windows: [window] },
    { windows: [{ ...window, widthMm: 2 }] }, { windows: [{ ...window, quantity: 0.2 }] },
    { windows: [window, window] }, { windows: [{ type: "W1" }] }]) {
    assert.equal((await glazing({ ...floor, ...extra })).status, "review");
  }
  assert.equal((await glazing({ ...floor, windows: [window] },
    { ...floor, label: "First", windows: [{ ...window, widthMm: 1000 }] })).status, "review");
  assert.ok((await client.callTool({ name: "check_stairs", arguments: { flights: [] } })).isError);
  assert.deepEqual(errors, []);
});
