import { createParamDecorator, ExecutionContext } from "@nestjs/common";
import type { AuthUser } from "./jwt.strategy.js";

/**
 * Reads the user that JwtStrategy put on the request.
 * Use it in a controller as: @CurrentUser() user: AuthUser
 */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthUser => {
    const request = context.switchToHttp().getRequest<{ user: AuthUser }>();
    return request.user;
  },
);
