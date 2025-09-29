import 'dotenv/config'; 

import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.enableCors({
    origin: (process.env.CORS_ORIGIN ?? 'http://localhost:3000')
      .split(',')
      .map(s => s.trim()),
    credentials: false,
  });

  await app.listen(parseInt(process.env.PORT || '8080', 10));
}
bootstrap();
