---
title: Static Content Hosting
slug: static-content-hosting
category: cloud
kind: pattern
summary: Serve files that do not change per request (scripts, stylesheets, images, downloads, whole static sites) straight from object storage and a content delivery network instead of from your application servers.
aliases:
  - Static Website Hosting
  - Static Asset Offloading
tags:
  - cloud
  - performance
  - cost
  - content-delivery
  - caching
related:
  - valet-key
  - gateway-offloading
  - cache-aside
  - backends-for-frontends
  - build-once-deploy-many
  - autoscaling
  - geode
---

# Static Content Hosting

## Summary

Static Content Hosting moves files that are the same for every user (JavaScript bundles, CSS, fonts, images, video, documents, or an entire prebuilt site) out of your application servers and into a storage service that serves them directly over HTTP, usually behind a content delivery network. Your compute then handles only the requests that need code to run. You pay less, pages load faster, and a traffic spike on a marketing image no longer competes with checkout for CPU.

## Also known as

Static Website Hosting (the Azure and Amazon S3 feature names), Static Asset Offloading. The broader "Jamstack" approach builds an entire site this way and calls APIs from the browser for anything dynamic.

## Intent

Deliver unchanging resources from infrastructure built for that job, close to the user, so that application servers spend their capacity only on work that needs application logic.

## Problem

Picture an online store whose Node.js servers render product pages and also serve `/assets/*`: a 900 KB JavaScript bundle, a few hundred product photos per category, web fonts, and a PDF size guide. Every page view triggers 40 to 60 asset requests. On a normal day the servers cope, but each asset request still holds a connection, reads a file from disk or memory, and pushes bytes out through the same network interface that carries API traffic.

Then a campaign goes out by email at 9:00 a.m. Traffic jumps tenfold within minutes. The [autoscaler](../autoscaling/) adds instances, but most of the new load is images and scripts, so you are paying for general-purpose compute to copy files. Users in Singapore wait for every asset to cross the Pacific from your single region. A deploy that replaces `app.js` on half the servers while the other half still has the old one produces a few minutes of broken pages, because the HTML from one server references a bundle that the next server does not have.

None of this work needs your code. It needs storage, bandwidth, and caches placed near the users.

## Context and forces

- **Most bytes are static.** On a typical web application, assets dominate transferred bytes and request counts, while dynamic responses are small.
- **Compute is expensive per byte.** Application instances cost far more per gigabyte served than object storage plus a [content delivery network](https://en.wikipedia.org/wiki/Content_delivery_network) (CDN).
- **Latency is distance.** A CDN serves from edge locations near the user; a single origin region cannot.
- **Deploys must be atomic from the user's view.** HTML and the assets it references must stay consistent across a release.
- **Caching cuts both ways.** Long cache lifetimes make delivery cheap and fast, but make mistakes linger in browsers and edge caches.
- **Some "static" content is private.** Invoices and paid downloads are unchanging files that still need authorization.
- **Two origins complicate the browser.** Separate domains bring cross-origin resource sharing (CORS), cookie scope, and Content Security Policy questions.

## Solution

Publish static files to a storage service that can answer HTTP requests itself, and put a CDN in front of it. Have the application emit URLs that point at the CDN rather than at itself. Give every built asset a content-hashed filename so it can be cached for a year and never invalidated, and keep the small set of entry documents (`index.html`, a manifest) on short cache lifetimes.

Participants:

- **Build pipeline**: produces the static artifacts and fingerprints their filenames with a hash of their contents.
- **Storage origin**: an object store or static website host (Azure Blob Storage static websites, Amazon S3, Google Cloud Storage) that holds the files.
- **CDN**: caches responses at edge locations, terminates TLS, compresses, and shields the origin.
- **Application**: serves only dynamic responses and generates asset URLs from a manifest that maps logical names to hashed names.
- **Client**: the browser or app, which fetches assets directly from the CDN.

## Structure

```mermaid
flowchart LR
    Build[Build pipeline] -->|upload hashed files| Store[(Object storage origin)]
    Build -->|publish manifest| App[Application servers]
    User[Browser] -->|HTML and API calls| App
    User -->|scripts, styles, images| CDN[CDN edge]
    CDN -->|cache miss| Store
    App -->|HTML with CDN URLs| User
```

The build uploads fingerprinted assets to storage first, then publishes the manifest the application uses to render URLs. The browser asks the application only for HTML and API data; every other request goes to the nearest CDN edge, which fetches from storage on a miss and then serves from cache. Because asset names change whenever content changes, old and new releases can coexist in storage, and a page never references a file that is not there.

## Example

The application side has two jobs: upload assets with the right metadata during the build, and render URLs that point at the CDN at runtime. This TypeScript build step walks the output directory, hashes each file, uploads it with an immutable cache policy, and writes a manifest last.

```typescript
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

export interface ObjectStore {
  put(key: string, body: Buffer, headers: { contentType: string; cacheControl: string }): Promise<void>;
  exists(key: string): Promise<boolean>;
}

const CONTENT_TYPES: Record<string, string> = {
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".pdf": "application/pdf",
  ".json": "application/json",
};

const IMMUTABLE = "public, max-age=31536000, immutable";
const SHORT = "public, max-age=60, must-revalidate";

async function* walk(dir: string): AsyncGenerator<string> {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else yield full;
  }
}

export async function publishAssets(distDir: string, store: ObjectStore, release: string): Promise<Record<string, string>> {
  const manifest: Record<string, string> = {};

  for await (const file of walk(distDir)) {
    const logical = path.relative(distDir, file).split(path.sep).join("/");
    const body = await readFile(file);
    const ext = path.extname(file).toLowerCase();
    const hash = createHash("sha256").update(body).digest("hex").slice(0, 12);
    const key = `assets/${logical.slice(0, logical.length - ext.length)}.${hash}${ext}`;

    // Content-addressed keys never change meaning, so skip files already uploaded.
    if (!(await store.exists(key))) {
      await store.put(key, body, {
        contentType: CONTENT_TYPES[ext] ?? "application/octet-stream",
        cacheControl: IMMUTABLE,
      });
    }
    manifest[logical] = key;
  }

  // The manifest goes last: nothing references new files until they all exist.
  const manifestBody = Buffer.from(JSON.stringify(manifest, null, 2));
  await store.put(`manifests/${release}.json`, manifestBody, { contentType: CONTENT_TYPES[".json"], cacheControl: SHORT });
  return manifest;
}
```

At runtime, the application loads the manifest for its release and turns logical names into CDN URLs. A missing entry fails loudly in development rather than producing a broken link in production.

```typescript
export class AssetUrls {
  constructor(
    private readonly cdnBaseUrl: string,
    private readonly manifest: Readonly<Record<string, string>>,
  ) {}

  static async load(cdnBaseUrl: string, release: string): Promise<AssetUrls> {
    const response = await fetch(new URL(`manifests/${release}.json`, cdnBaseUrl));
    if (!response.ok) throw new Error(`Asset manifest for ${release} not found: HTTP ${response.status}`);
    return new AssetUrls(cdnBaseUrl, (await response.json()) as Record<string, string>);
  }

  url(logicalPath: string): string {
    const key = this.manifest[logicalPath];
    if (!key) throw new Error(`Unknown asset "${logicalPath}"; was it included in the build?`);
    return new URL(key, this.cdnBaseUrl).toString();
  }
}

// Usage in a product page renderer
const assets = await AssetUrls.load("https://static.shop.example/", process.env.RELEASE_ID ?? "dev");

export function renderProductPage(product: { name: string; imagePath: string }): string {
  return `<!doctype html>
<html>
  <head>
    <link rel="stylesheet" href="${assets.url("styles/main.css")}">
    <script type="module" src="${assets.url("js/app.js")}"></script>
  </head>
  <body>
    <h1>${product.name}</h1>
    <img src="${assets.url(product.imagePath)}" alt="${product.name}">
  </body>
</html>`;
}
```

(A real renderer would HTML-escape `product.name`; it is omitted here to keep the focus on URLs.) On the infrastructure side, the storage account or bucket is configured as the CDN's origin, public reads are allowed only through the CDN, compression is enabled at the edge, and the HTML documents themselves are served by the application with `Cache-Control: no-cache` so that a new release takes effect on the next page load.

## When to use

- Your application serves meaningful volumes of scripts, styles, images, fonts, video, or downloads.
- You have a single-page application or a site generator whose output is plain files plus API calls.
- Users are spread across regions and asset latency shows up in page-load metrics.
- Traffic is spiky, and you want spikes absorbed by a CDN rather than by scaling compute.
- You want deploys where old and new asset versions coexist so that in-flight pages keep working.

## When to not use

- Content is personalized per user or per request and cannot be cached meaningfully; that is dynamic content, whatever its file extension.
- The application is an internal tool with a handful of users on one network, where a second origin adds setup and CORS work for no measurable gain.
- Regulations or contracts forbid putting the files on third-party edge infrastructure, or require them to stay in one jurisdiction the CDN cannot guarantee.
- Files need per-request authorization logic that a signed URL or token cannot express; serve them through the application or a [Gatekeeper](../gatekeeper/).
- Content changes many times per second (live scores, stock tickers); caching it statically adds staleness without saving work.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Large cost reduction: storage and CDN egress are far cheaper than compute | Two deployment targets that must be released in the right order |
| Lower latency from edge locations near users | Cache invalidation is slow and sometimes costly when you get naming wrong |
| Application servers keep capacity for dynamic work | Cross-origin concerns: CORS, cookie scope, Content Security Policy |
| CDN absorbs traffic spikes and some denial-of-service traffic | Less control over headers, logs, and error pages than your own server gives |
| Old and new asset versions coexist, so deploys are safer | Private content needs a separate mechanism such as signed URLs |

The central tension is between cacheability and freshness. The cheapest, fastest asset is one cached for a year at every edge and in every browser, and that is exactly the asset you cannot fix quickly if it is wrong. Content-hashed filenames resolve most of the tension: an asset's URL changes whenever its bytes change, so you never need to invalidate it, and only the small set of entry documents stays on short lifetimes. Where teams get hurt is in the middle ground, with unversioned names like `/logo.png` cached for a day, which behave unpredictably across users.

## Implementation notes

- **Upload before you switch.** Push assets, then the manifest, then deploy the application or HTML. Reverse the order on rollback only for the manifest. Keep old assets for several releases; cached HTML in browsers still references them.
- **Fingerprint everything you cache long.** Bundlers such as Vite, webpack, and esbuild emit hashed filenames. Pair them with `Cache-Control: public, max-age=31536000, immutable` (see [RFC 9111](https://www.rfc-editor.org/rfc/rfc9111) for the caching rules).
- **Set content types explicitly.** Object stores often guess wrong, and a stylesheet served as `application/octet-stream` with `X-Content-Type-Options: nosniff` will not load.
- **Lock the origin down.** Allow reads only from the CDN (origin access identities, private endpoints, or a shared secret header) so nobody bypasses caching and your egress bill.
- **Use a separate domain or path deliberately.** A cookieless asset domain avoids sending session cookies with every image request; a same-origin path behind [Gateway Routing](../gateway-routing/) avoids CORS entirely. Pick one consciously.
- **Protect integrity.** Use [Subresource Integrity](https://en.wikipedia.org/wiki/Subresource_Integrity) hashes for scripts loaded from another origin and a [Content Security Policy](https://en.wikipedia.org/wiki/Content_Security_Policy) that names the asset host.
- **Private files.** For invoices or paid downloads, keep the container private and hand out short-lived signed URLs with [Valet Key](../valet-key/).
- **Single-page application routing.** Configure the host to return `index.html` for unknown paths (a "fallback document") so deep links work.
- **Test the deployed shape.** Run an end-to-end check against the CDN hostname after each release, verifying that every URL in the manifest returns `200` with the expected content type.

## Known uses

- Azure Blob Storage static websites and Azure Static Web Apps, typically fronted by Azure Front Door or Azure CDN.
- Amazon S3 static website hosting behind Amazon CloudFront.
- Google Cloud Storage buckets behind Cloud CDN.
- Netlify, Vercel, Cloudflare Pages, and GitHub Pages, which are built around hosting static build output on a global edge.
- Static site generators such as Hugo, Jekyll, Eleventy, and Astro, whose output is designed for this kind of hosting.

## Related patterns

- [Valet Key](../valet-key/): grants time-limited access to private files in the same storage, for content that is static but not public.
- [Gateway Offloading](../gateway-offloading/): moves cross-cutting concerns such as TLS and compression to a gateway; a CDN does this for static traffic.
- [Gateway Routing](../gateway-routing/): lets one hostname route `/assets` to storage and everything else to the application.
- [Cache-Aside](../cache-aside/): caches data that the application computes; Static Content Hosting caches files that never needed computing in the first place.
- [Backends for Frontends](../backends-for-frontends/): commonly pairs with a statically hosted single-page application that calls a dedicated API.
- [Build Once, Deploy Many](../build-once-deploy-many/): the same immutable, fingerprinted artifacts move through every environment.
- [Autoscaling](../autoscaling/): needs to work less hard once static traffic no longer reaches compute.
- [Geode](../geode/): distributes dynamic backends globally, the counterpart to a CDN distributing static ones.

## References and further reading

- Microsoft, "Static Content Hosting pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/static-content-hosting>
- Microsoft, "Static website hosting in Azure Storage", Azure documentation. <https://learn.microsoft.com/en-us/azure/storage/blobs/storage-blob-static-website>
- Amazon Web Services, "Hosting a static website using Amazon S3", Amazon S3 User Guide. <https://docs.aws.amazon.com/AmazonS3/latest/userguide/WebsiteHosting.html>
- Alex Homer, John Sharp, Larry Brader, Masashi Narumoto, and Trent Swanson, *Cloud Design Patterns: Prescriptive Architecture Guidance for Cloud Applications*, Microsoft patterns & practices, 2014. The original catalog that described this pattern.
- R. Fielding, M. Nottingham, and J. Reschke (editors), RFC 9111, "HTTP Caching", IETF, 2022. <https://www.rfc-editor.org/rfc/rfc9111>
- MDN Web Docs, "Cache-Control". <https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control>
- Steve Souders, *High Performance Web Sites*, O'Reilly, 2007. Early, influential rules on CDNs, far-future expiry headers, and cookieless asset domains.
- Wikipedia, "Content delivery network". <https://en.wikipedia.org/wiki/Content_delivery_network>
