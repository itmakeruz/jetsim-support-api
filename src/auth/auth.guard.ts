import { CanActivate, ExecutionContext, Injectable, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class AtGuard extends AuthGuard('jwt') {
  constructor(private reflector: Reflector) {
    super();
  }

  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride('isPublic', [context.getHandler(), context.getClass()]);

    if (isPublic) return true;

    return super.canActivate(context);
  }

  handleRequest(err: any, user: any, info: any, context: ExecutionContext) {
    const principal = super.handleRequest(err, user, info, context) as any;
    const path = context.switchToHttp().getRequest().path.replace(/^\/chat(?=\/)/, '');
    if (path.startsWith('/operator') || path.startsWith('/dashboard') || path.startsWith('/reports') || path.startsWith('/auth/me') || path.startsWith('/auth/signup')) {
      if (principal.type !== 'operator') throw new ForbiddenException();
      if ((path.startsWith('/dashboard') || path.startsWith('/reports') || path.startsWith('/auth/signup')) && principal.role !== 'SUPER_ADMIN') throw new ForbiddenException();
    } else if (path.startsWith('/client') && path !== '/client/upload' && principal.type !== 'client') throw new ForbiddenException();
    return principal;
  }
}
