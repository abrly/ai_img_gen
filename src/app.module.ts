import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { GenaiService } from './genai.service';

@Module({
  imports: [],
  controllers: [AppController],
  providers: [AppService,GenaiService],
})
export class AppModule {}
