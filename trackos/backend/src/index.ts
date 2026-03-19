import 'dotenv/config';
import http from 'http';
import app from './app';
import { initSocket } from './gateway/socket';
import { connectDB } from './config/database';
import { connectRedis } from './config/redis';
import { logger } from './config/logger';

const PORT = process.env.PORT || 4000;

async function bootstrap() {
  // Connect to databases
  await connectDB();
  await connectRedis();

  // Create HTTP server
  const server = http.createServer(app);

  // Initialize Socket.IO gateway
  initSocket(server);

  server.listen(PORT, () => {
    logger.info(`🚀 TrackOS backend running on port ${PORT}`);
    logger.info(`📡 WebSocket gateway active`);
    logger.info(`🌍 Environment: ${process.env.NODE_ENV}`);
  });

  // Graceful shutdown
  process.on('SIGTERM', () => {
    logger.info('SIGTERM received — shutting down gracefully');
    server.close(() => process.exit(0));
  });
}

bootstrap().catch((err) => {
  logger.error('Failed to start server:', err);
  process.exit(1);
});
