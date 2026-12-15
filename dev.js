import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { createServer } from "vite";

const python =
  process.platform === "win32"
    ? ".venv/Scripts/python.exe"
    : ".venv/bin/python";
if (!existsSync(python)) {
  console.error("Установите зависимости в .venv по инструкции README.md");
  process.exit(1);
}
const api = spawn(
  python,
  [
    "-m",
    "uvicorn",
    "backend.main:app",
    "--host",
    "127.0.0.1",
    "--port",
    "8000",
  ],
  { stdio: "inherit", env: { ...process.env, PYTHONUTF8: "1" } },
);
process.on("exit", () => api.kill());
api.on("exit", (code) => process.exit(code ?? 1));
const server = await createServer();
await server.listen();
server.printUrls();
