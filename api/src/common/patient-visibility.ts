import type { AuthUser } from "../auth/jwt.strategy.js";

/**
 * Prisma filter for the patients a user may see.
 * Admins see everyone. A nurse sees only the patients assigned to them.
 */
export function patientVisibility(user: AuthUser) {
  return user.role === "ADMIN" ? {} : { nurses: { some: { id: user.userId } } };
}
