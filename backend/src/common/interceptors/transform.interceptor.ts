import {
  Injectable,
  StreamableFile,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  timestamp: string;
  path: string;
}

@Injectable()
export class TransformInterceptor<T>
  implements NestInterceptor<T, ApiResponse<T> | StreamableFile>
{
  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<ApiResponse<T> | StreamableFile> {
    const request = context.switchToHttp().getRequest();

    return next.handle().pipe(
      map((data) =>
        // File downloads must stay raw bytes, not a JSON envelope.
        data instanceof StreamableFile
          ? data
          : { success: true, data, timestamp: new Date().toISOString(), path: request.url },
      ),
    );
  }
}