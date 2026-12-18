// Cloudflare Pages route: https://hexdigitallabs.com/api/scc-sync/*
// Lives at functions/api/scc-sync/[[path]].js in the site repo.
import { handle } from "../../_lib/scc-sync-core.js";

export async function onRequest(context) {
  return handle(context.request, context.env);
}
