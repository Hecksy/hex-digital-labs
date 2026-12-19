// Cloudflare Pages route: https://hexdigitallabs.com/api/scc-quotes
// Lives at functions/api/scc-quotes.js in the site repo.
import { handle } from "../_lib/scc-quotes-core.js";

export async function onRequest(context) {
  return handle(context.request, context.env);
}
