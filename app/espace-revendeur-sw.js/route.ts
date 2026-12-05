import { swResponse } from "../../lib/espace-sw";

/** Service worker versionné de « NeoDrive Pro » (voir lib/espace-sw.ts). */
export const dynamic = "force-dynamic";
export function GET() { return swResponse("pro"); }
