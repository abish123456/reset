import { planLadder } from "@reset/core";
import type { NextRequest } from "next/server";

/**
 * Example of the server using shared rules: GET /api/reminders/ladder?max=2&escalation=true
 * Mobile and desktop call planLadder() locally (the app is offline-first); this exists so web/server code uses the same logic.
 */
export function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const max = Math.min(3, Math.max(1, Number(q.get("max") ?? 3))) as 1 | 2 | 3;
  const escalation = q.get("escalation") !== "false";
  return Response.json({ steps: planLadder({ escalation, maxPerActivity: max }) });
}
