// Cloudflare Pages route: https://hexdigitallabs.com/api/scout/*
// Lives at functions/api/scout/[[path]].js in the site repo.
import { handle } from "../../_lib/scout-core.js";

export async function onRequest(context) {
  return handle(context.request, context.env);
}
