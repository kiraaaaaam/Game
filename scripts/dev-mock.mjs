import { spawn } from "node:child_process";

const args = process.argv.slice(2);

function getArgValue(prefix) {
  const found = args.find((a) => a.startsWith(prefix));
  return found ? found.slice(prefix.length) : undefined;
}

const vitePort = getArgValue("--port=") ?? "5173";
const mockPort = getArgValue("--mock-port=") ?? process.env.MOCK_PORT ?? "3001";

const mockArgs = ["mock-server.mjs", `--port=${mockPort}`];
for (const arg of args) {
  if (
    arg.startsWith("--delay=") ||
    arg === "--error" ||
    arg === "--empty" ||
    arg === "--invalid"
  ) {
    mockArgs.push(arg);
  }
}

const mockProc = spawn(process.execPath, mockArgs, {
  stdio: "inherit",
  env: process.env,
});

const viteProc = spawn(
  process.execPath,
  ["node_modules/vite/bin/vite.js", "--host", "127.0.0.1", "--port", vitePort],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      VITE_API_URL: `http://127.0.0.1:${mockPort}/api/v2`,
    },
  }
);

function shutdown() {
  mockProc.kill();
  viteProc.kill();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

viteProc.on("exit", (code) => {
  mockProc.kill();
  process.exit(code ?? 0);
});

mockProc.on("exit", (code) => {
  if (code && code !== 0) {
    viteProc.kill();
    process.exit(code);
  }
});
