import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

// The service is private: no sitemap is published.
export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => new Response("Not found", { status: 404 }),
    },
  },
});
