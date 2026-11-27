import { ArgumentsHost, Catch, ExceptionFilter, HttpException } from '@nestjs/common';
import { randomUUID } from 'crypto';
@Catch()
export class AllExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse();
    const requestId = randomUUID();
    const status = exception instanceof HttpException ? exception.getStatus() : 500;
    const message = status >= 500 ? 'Internal server error' : (exception as HttpException).message;
    response.setHeader('X-Request-Id', requestId);
    response.status(status).json({ message, statusCode: status, request_id: requestId });
  }
}
