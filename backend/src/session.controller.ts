import { Controller, Post, Get, Delete, Param, Body, Sse, MessageEvent } from '@nestjs/common';
import { Observable, map } from 'rxjs';
import { SessionService } from './session.service';
import { StartSessionDto } from './types';
import { Storage } from './storage';

@Controller('session')
export class SessionController {
  constructor(private readonly svc: SessionService) {}

  @Post('start')
  start(@Body() dto: StartSessionDto) {
    return this.svc.startSession(dto.prompt, dto.models);
  }

  @Get(':id')
  getOne(@Param('id') id: string) {
    const s = this.svc.getSession(id);
    return s ?? { error: 'not_found' };
  }

  @Get()
  list() {
    return this.svc.listSessions();
  }

  // delete one session
  @Delete(':id')
  remove(@Param('id') id: string) {
    const ok = Storage.deleteSession(id);
    return { ok };
  }

  // clear all sessions
  @Delete()
  clearAll() {
    Storage.clearAll();
    return { ok: true };
  }

  @Sse(':id/stream')
  stream(@Param('id') id: string): Observable<MessageEvent> {
    const subj = this.svc.getStream(id);
    if (!subj) {
      return new Observable<MessageEvent>(observer => {
        observer.next({ data: { type: 'error', model: 'system', error: 'no_stream' } });
        observer.complete();
      });
    }
    return subj.pipe(map((data) => ({ data })));
  }
}
