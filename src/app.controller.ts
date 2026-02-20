import { Controller, Get, Post, Body } from '@nestjs/common';
import { AppService } from './app.service';
import { GenaiService } from './genai.service';

@Controller('genai')
export class AppController {

  constructor(
    private readonly appService: AppService,
    private readonly genaiService: GenaiService,
  ) {}


  @Post('generate')
  async generate(@Body() body: { prompt: string }) {
    const { prompt } = body;

    console.log('Received generate prompt:', prompt);

    if (!prompt) {
      return { error: 'Prompt is required' };
    }


    const url = await this.genaiService.generateImage(prompt);

    return {
      imageUrl: url,
    };
    
  }


}
