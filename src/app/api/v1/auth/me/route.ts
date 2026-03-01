import { withErrorHandling } from "@/lib/http";
import { getRequestContext } from "@/modules/auth/context";

export const GET = withErrorHandling(async (req) => {
  const ctx = await getRequestContext(req);

  return {
    userId: ctx.userId,
    globalRole: ctx.globalRole,
    membership: ctx.membership,
  };
});
