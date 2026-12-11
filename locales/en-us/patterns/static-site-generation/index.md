---
title: Static Site Generation
slug: static-site-generation
category: user-interface
kind: pattern
summary: Render every page to plain HTML files at build time, then serve those files from a CDN or file server with no per-request rendering.
aliases:
  - SSG
  - Static Rendering
  - Prerendering
tags:
  - rendering
  - build-time
  - web-performance
  - jamstack
related:
  - server-side-rendering
  - islands-architecture
  - progressive-enhancement
  - cache-aside
  - read-through-cache
  - app-shell
---

# Static Site Generation

## Summary

Static site generation (SSG) moves rendering from request time to build time. A build step fetches content, runs your templates or components, and writes a complete HTML file for every URL. In production, a CDN or plain web server hands those files out, so a page view costs no application code and no database query.

## Also known as

SSG, static rendering, prerendering. The tools are called [static site generators](https://en.wikipedia.org/wiki/Static_site_generator). The broader architecture of prebuilt pages plus APIs and client JavaScript has been marketed as Jamstack.

## Intent

Serve pages as fast, cheaply, and reliably as the web allows, by doing all rendering work once per change instead of once per visit.

## Problem

An outdoor-gear retailer runs a "guides" section: 3,000 articles on choosing tents, layering for cold weather, and maintaining stoves. Each guide changes a few times a year. Today the section runs on the same server-rendered application as checkout. Every page view queries the content database, renders templates, and returns HTML, even though the answer for a given URL is identical for every visitor for months at a time.

When a popular outdoors newsletter links a guide, traffic jumps fiftyfold. The application servers spike, the shared database slows down, and checkout gets slow along with it. The team adds a page cache, then fights cache invalidation bugs. Meanwhile, the site's hosting bill grows with traffic for content that never changes.

The waste is plain: the system computes the same HTML millions of times when it could compute it once.

## Context and forces

- **Most pages change far less often than they are read.** Documentation, blogs, marketing pages, and catalogs are read-heavy by orders of magnitude.
- **Files are the cheapest thing to serve.** A [content delivery network](https://en.wikipedia.org/wiki/Content_delivery_network) serves static files from edge locations near users with almost unlimited scale.
- **Fewer moving parts mean fewer outages.** Without a runtime server or database in the request path, there is little left to fail or attack.
- **Freshness still matters.** Editors want changes live within minutes, and some data (prices, stock) changes constantly.
- **Builds take time.** Rendering 100,000 pages on every edit is slow and wasteful.
- **Some content is personal.** A logged-in greeting or a cart count cannot be baked into a shared file.

## Solution

Separate rendering from serving. At build time, a generator enumerates every route, loads the data each one needs, renders HTML, and writes it to an output directory along with assets. A deployment step uploads that directory to static hosting and invalidates or versions changed files. Content changes trigger a new build, either fully or for affected pages only.

The participants are:

- **Content sources.** Markdown files, a headless CMS, a product API, or a database, read only during the build.
- **Route enumerator.** Produces the complete list of URLs to render, for example one per guide slug.
- **Renderer.** Templates or components that turn data into HTML, the same code you would use for [Server-Side Rendering](../server-side-rendering/).
- **Output directory.** HTML, CSS, JavaScript, images, a sitemap, and redirects, ready to upload.
- **Static host or CDN.** Serves files directly, with long cache lifetimes for hashed assets and short ones for HTML.
- **Rebuild trigger.** A CMS webhook, a git push, or a schedule that starts a full or incremental build.

Anything that must be personal or live is layered on top in the browser: a small script fetches the cart count, or an island hydrates a stock indicator. The page itself stays the same for everyone.

## Structure

```mermaid
flowchart LR
    CMS[(Content sources)] --> Build
    subgraph Build[Build step]
        Routes[Enumerate routes] --> Render[Render HTML per route]
        Render --> Out[dist/ folder]
    end
    Out -->|upload| CDN[CDN edge locations]
    CMS -. webhook on publish .-> Build
    User[Browser] -->|GET /guides/tents| CDN
    User -. optional fetch for live data .-> API[Live API]
```

The build reads from content sources and writes files. Requests never reach the build or the content store; they stop at the CDN. When an editor publishes, a webhook starts a rebuild of the affected routes, and the deployment swaps in new files. Live or personal data, if any, comes from a separate API called by the browser.

## Example

This TypeScript build script generates the guides section. It renders each guide, skips files whose content has not changed (so the CDN keeps its caches and deploys stay small), and writes a sitemap. It uses only Node built-ins.

```typescript
// build-guides.ts
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

interface Guide {
  slug: string;
  title: string;
  summary: string;
  bodyHtml: string;   // already sanitized by the CMS
  updatedAt: string;  // ISO 8601
}

const OUT_DIR = "dist";
const SITE = "https://www.outdoor-supply.example";

const escapeHtml = (s: string): string =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

function renderGuide(guide: Guide): string {
  const updated = new Date(guide.updatedAt).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" });
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(guide.title)} | Outdoor Supply Co.</title>
  <meta name="description" content="${escapeHtml(guide.summary)}">
  <link rel="canonical" href="${SITE}/guides/${guide.slug}/">
  <link rel="stylesheet" href="/assets/site.4f9c2a.css">
</head>
<body>
  <main>
    <h1>${escapeHtml(guide.title)}</h1>
    <p><time datetime="${guide.updatedAt}">Updated ${updated}</time></p>
    <article>${guide.bodyHtml}</article>
  </main>
  <script type="module" src="/assets/cart-badge.js"></script>
</body>
</html>`;
}

async function fetchGuides(): Promise<Guide[]> {
  const response = await fetch("https://cms.internal/api/guides?status=published", {
    headers: { authorization: `Bearer ${process.env.CMS_TOKEN ?? ""}` },
  });
  if (!response.ok) throw new Error(`CMS returned ${response.status}`);
  return (await response.json()) as Guide[];
}

async function writeIfChanged(file: string, content: string): Promise<boolean> {
  const existing = await readFile(file, "utf8").catch(() => undefined);
  if (existing === content) return false;
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, content, "utf8");
  return true;
}

export async function buildGuides(onlySlugs?: Set<string>): Promise<string[]> {
  const guides = await fetchGuides();
  const changed: string[] = [];

  for (const guide of guides) {
    if (onlySlugs && !onlySlugs.has(guide.slug)) continue;
    const file = path.join(OUT_DIR, "guides", guide.slug, "index.html");
    if (await writeIfChanged(file, renderGuide(guide))) changed.push(`/guides/${guide.slug}/`);
  }

  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${guides.map((g) => `  <url><loc>${SITE}/guides/${g.slug}/</loc><lastmod>${g.updatedAt}</lastmod></url>`).join("\n")}
</urlset>`;
  if (await writeIfChanged(path.join(OUT_DIR, "sitemap.xml"), sitemap)) changed.push("/sitemap.xml");

  return changed;
}
```

A full build runs in CI on every merge. For editorial changes, a small webhook handler rebuilds only the published guide and purges just those URLs from the CDN. The `purgeCdnPaths` and `uploadToCdn` functions stand in for your hosting provider's API.

```typescript
// on-publish.ts, runs as a serverless function or a CI job
import { buildGuides } from "./build-guides.js";

interface PublishEvent { type: "guide.published" | "guide.unpublished"; slug: string }

declare function uploadToCdn(paths: string[]): Promise<void>;
declare function purgeCdnPaths(paths: string[]): Promise<void>;

export async function handlePublish(event: PublishEvent): Promise<{ rebuilt: string[] }> {
  if (event.type === "guide.unpublished") {
    // Removing pages safely needs a full build so links and the sitemap stay consistent.
    const rebuilt = await buildGuides();
    await uploadToCdn(rebuilt);
    await purgeCdnPaths([...rebuilt, `/guides/${event.slug}/`]);
    return { rebuilt };
  }

  const rebuilt = await buildGuides(new Set([event.slug]));
  if (rebuilt.length > 0) {
    await uploadToCdn(rebuilt);
    await purgeCdnPaths(rebuilt);
  }
  return { rebuilt };
}
```

The only JavaScript the guide page ships is `cart-badge.js`, which fetches the visitor's cart count from an API after load. Everything else is a file that any CDN can serve in milliseconds, and that keeps working if the CMS, the build system, or the cart API is down.

## When to use

- Content is the same for every visitor and changes much less often than it is read: documentation, blogs, marketing sites, help centers, guides, changelogs.
- You need to survive traffic spikes without scaling servers, or want hosting costs that barely move with traffic.
- You want a minimal attack surface and very high availability, with no application server in the request path.
- The number of pages is bounded and can be enumerated at build time.
- Editors can accept changes going live after a build, typically seconds to minutes.

## When to not use

- Pages are personalized, permission-dependent, or built from query parameters with unbounded combinations (search results, account pages). Use [Server-Side Rendering](../server-side-rendering/).
- Data must be fresh to the second, such as stock levels, auction bids, or live scores, and is the main content of the page.
- The site has millions of pages that change constantly, so even incremental builds cannot keep up. Consider on-demand rendering with caching instead.
- Your content team needs instant preview of unpublished drafts and you have no separate preview environment.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Fastest possible response: files from a nearby edge cache | Content is stale between a change and the next build |
| Scales with traffic at almost no cost | Build time grows with page count; large sites need incremental builds |
| Very few runtime failure points and little to attack | Personal or live data needs separate client-side or edge logic |
| Simple hosting, easy rollback by redeploying an older build | Every possible URL must be known at build time |
| Pages work without JavaScript and are trivially crawlable | Deleting or renaming pages needs care with redirects and caches |

The central tension is between freshness and cost. Rendering at build time makes every request nearly free, and it means every page is a snapshot of the data at build time. Incremental builds, on-demand revalidation, and small client-side fetches for live fragments let you trade a little complexity for a lot of freshness. When most of a page needs to be fresh, you are fighting the pattern and should render per request.

## Implementation notes

- **Version assets, not HTML.** Give CSS and JavaScript content-hashed file names with year-long cache lifetimes; give HTML short lifetimes or purge it on deploy.
- **Make builds incremental.** Track which content each page depends on, rebuild only affected pages, and skip writing unchanged output as the example does.
- **Consider on-demand regeneration.** Incremental Static Regeneration in Next.js and similar features render a page on first request, cache it, and regenerate it in the background after a time or on demand. This blends SSG with [Read-Through Cache](../read-through-cache/) behavior.
- **Keep deploys atomic.** Upload a whole build under a new prefix and switch traffic at once, so visitors never see a mix of old and new pages.
- **Plan for deletions.** Generate redirects for renamed pages and a 404 page; purge removed URLs from the CDN.
- **Add interactivity sparingly.** Hydrate only the parts that need it, using [Islands Architecture](../islands-architecture/) or plain [Progressive Enhancement](../progressive-enhancement/).
- **Fail the build loudly.** A content API error should stop the deploy, not publish half a site.

## Known uses

- Jekyll (the engine behind GitHub Pages), Hugo, and Eleventy are widely used static site generators.
- Astro, Gatsby, and Next.js (with static export or Incremental Static Regeneration) generate static pages from components.
- Docusaurus and many other documentation tools publish product documentation as static sites.
- GitHub Pages, Netlify, Cloudflare Pages, and Amazon S3 with CloudFront are common hosts for generated sites.

## Related patterns

- [Server-Side Rendering](../server-side-rendering/): the same rendering done per request; use it when pages differ per visitor or must be fresh.
- [Islands Architecture](../islands-architecture/): adds interactive regions to static pages without hydrating the whole page.
- [Progressive Enhancement](../progressive-enhancement/): static HTML is the baseline that scripts enhance.
- [Read-Through Cache](../read-through-cache/): the run-time analog of on-demand static regeneration.
- [Cache-Aside](../cache-aside/): another way to avoid repeated rendering work, at request time instead of build time.
- [App Shell](../app-shell/): a static, cached frame for client-rendered applications, rather than prebuilt content pages.

## References and further reading

- Jason Miller and Addy Osmani, "Rendering on the Web", web.dev. <https://web.dev/articles/rendering-on-the-web>
- Lydia Hallie and Addy Osmani, "Static Rendering", in *Learning Patterns*, patterns.dev.
- Mathias Biilmann and Phil Hawksworth, *Modern Web Development on the JAMstack*, O'Reilly Media, 2019.
- Next.js documentation, "Incremental Static Regeneration (ISR)". <https://nextjs.org/docs/app/guides/incremental-static-regeneration>
- Jamstack community site. <https://jamstack.org/>
- Eleventy documentation. <https://www.11ty.dev/>
- Hugo documentation. <https://gohugo.io/>
- Wikipedia, "Static site generator". <https://en.wikipedia.org/wiki/Static_site_generator>
- Wikipedia, "Static web page". <https://en.wikipedia.org/wiki/Static_web_page>
