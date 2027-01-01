import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createApp } from './create-app.js';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  try {
    const app = await createApp();
    const config = app.get(ConfigService);
    const port = config.get<number>('PORT', 3001);
    await app.listen(port);
    logger.log(`Application running on http://localhost:${port}/${config.get<string>('API_PREFIX', 'api/v1')}`);
    logger.log(`Environment: ${config.get<string>('NODE_ENV') === 'production' ? 'production' : 'development'}`);
  } catch (error: any) {
    Logger.flush();
    logger.error(`FATAL: ${error.message}. Startup aborted.`, error.stack);
    process.exit(1);
  }
}

void bootstrap();
