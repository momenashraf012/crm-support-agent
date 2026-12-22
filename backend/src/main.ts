import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();

  const port = Number(app.get(ConfigService).get('PORT') ?? 4000);
  // 127.0.0.1 = متاح من جهازك بس. للنشر محتاج HTTPS الأول.
  await app.listen(port, '127.0.0.1');
  new Logger('Bootstrap').log(`http://127.0.0.1:${port}`);
}
void bootstrap();
