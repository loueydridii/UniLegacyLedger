import '../gateway/config.js';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT || 3000);
const app = createApp();

const server = app.listen(PORT, () => {
  console.log(`UniLegacyLedger API listening on http://localhost:${PORT}`);
});

function shutdown(signal) {
  console.log(`Received ${signal}, shutting down UniLegacyLedger API...`);
  server.close(() => process.exit(0));
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
