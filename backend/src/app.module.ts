import { Module } from '@nestjs/common';
import { SessionController } from './session.controller';
import { SessionService } from './session.service';
import { HealthController } from './health.controller';

@Module({
  imports: [],
  controllers: [SessionController, HealthController],
  providers: [SessionService],
})
export class AppModule {}
