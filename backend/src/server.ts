import { createServer } from "node:http";
import { handleApiRequest } from "./meteocielProxy.js";

const PORT = Number(process.env.PORT || 3001);
const HOST = process.env.HOST || "127.0.0.1";

const server = createServer((req, res) => {
  handleApiRequest(req, res);
});

server.listen(PORT, HOST, () => {
  console.log(`[oracle-backend] Listening on http://${HOST}:${PORT}`);
});

function shutdown(signal: string): void {
  console.log(`[oracle-backend] Received ${signal}, shutting down...`);
  server.close(() => process.exit(0));
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
