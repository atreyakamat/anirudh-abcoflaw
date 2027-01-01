import { CanActivate, ExecutionContext, ForbiddenException, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Extra, ExtrasService } from './extras.service.js';

const EXTRA_KEY = 'extra';
export const NeedsExtra = (extra: Extra) => SetMetadata(EXTRA_KEY, extra);

/** Closes an extra's endpoints while the practice is not using it. */
@Injectable()
export class ExtraGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly extras: ExtrasService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const extra = this.reflector.getAllAndOverride<Extra>(EXTRA_KEY, [context.getHandler(), context.getClass()]);
    if (extra && !(await this.extras.list())[extra]) throw new ForbiddenException('This part is switched off');
    return true;
  }
}
