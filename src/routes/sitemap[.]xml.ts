import { createFileRoute } from "@tanstack/react-router";
import { getSitemapXml } from "@/lib/sitemap.functions";

export const Route = createFileRoute("/sitemap.xml")({
  component: () => null,
});

export async function loader() {
  const xml = await getSitemapXml();
  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
