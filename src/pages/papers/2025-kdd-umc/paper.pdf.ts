import { readFile } from "node:fs/promises";
import type { APIRoute } from "astro";

export const GET: APIRoute = async () => {
  const pdf = await readFile("public/papers/kdd2025_inets.pdf");
  return new Response(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf" },
  });
};
