import { aiJson, preflight } from "@/lib/annonse/ai/http";

export const dynamic = "force-dynamic";

/**
 * There is no OpenID provider here: an assistant that looks for one gets a plain
 * 404 and goes on to /.well-known/oauth-authorization-server. Before ORDER 1275
 * this address answered with the site's HTML page and status 200, which an
 * assistant could read as broken metadata.
 */
export function GET() {
  return aiJson({ error: "not_found" }, 404);
}
export const OPTIONS = preflight;
