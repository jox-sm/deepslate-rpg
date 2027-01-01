import { NextResponse } from "next/server";
import { getWorkersStatus, wakeWorkers } from "@/lib/workers";
import { tryApiRoute } from "@/utilities/apiErrorHandler";

/** Status of the on-demand worker pool (idle when nothing requested it). */
export async function GET() {
  return tryApiRoute(async () => {
    return NextResponse.json({ success: true, ...getWorkersStatus() });
  }, "workers");
}

/** Wake the pool for 20s; every busy tick pushes the deadline out again. */
export async function POST() {
  return tryApiRoute(async () => {
    return NextResponse.json({ success: true, ...wakeWorkers() });
  }, "workers.wake");
}
