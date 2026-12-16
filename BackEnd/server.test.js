import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";

let serverProcess;
const BASE_URL = "http://localhost:3000";

// Start the backend server once before all tests
test.before(async () => {
    serverProcess = spawn("node", ["server.js"], { stdio: "ignore" });

    // Wait until /health responds
    for (let i = 0; i < 20; i++) {
        try {
            const res = await fetch(`${BASE_URL}/health`);
            if (res.ok) return;
        } catch {
            await new Promise((r) => setTimeout(r, 150));
        }
    }
    throw new Error("Server did not start in time");
});

// Stop the server after all tests finish
test.after(() => {
    if (serverProcess) serverProcess.kill();
});

test("GET /health returns 200 and success: true", async () => {
    const res = await fetch(`${BASE_URL}/health`);
    const data = await res.json();

    assert.equal(res.status, 200);
    assert.equal(data.success, true);
    assert.equal(data.message, "yo");
});

test("POST /run rejects unsupported language with 400", async () => {
    const res = await fetch(`${BASE_URL}/run`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language: "brainfuck-99", code: "+++" }),
    });
    const data = await res.json();

    assert.equal(res.status, 400);
    assert.equal(data.isError, true);
    assert.match(data.output, /Execution not supported/);
});
