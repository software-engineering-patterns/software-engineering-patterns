---
title: स्टैटिक साइट जनरेशन
slug: स्टैटिक-साइट-जनरेशन
category: user-interface
kind: pattern
summary: हर पृष्ठ को build समय पर सादी HTML files में render करें, फिर उन files को बिना प्रति-अनुरोध rendering के एक CDN या file server से serve करें।
aliases:
  - स्टैटिक साइट जनरेशन
  - स्थिर साइट निर्माण
  - एसएसजी
  - स्टैटिक रेंडरिंग
  - प्रीरेंडरिंग
  - Static Site Generation
  - SSG
  - Static Rendering
  - Prerendering
tags:
  - rendering
  - build-time
  - web-performance
  - jamstack
related:
  - सर्वर-साइड-रेंडरिंग
  - आइलैंड्स-आर्किटेक्चर
  - प्रोग्रेसिव-एन्हांसमेंट
  - कैश-असाइड
  - रीड-थ्रू-कैश
  - ऐप-शेल
---
# स्टैटिक साइट जनरेशन

## सारांश

static site generation (SSG) rendering को अनुरोध समय से build समय पर ले जाता है। एक build चरण सामग्री fetch करता है, आपके templates या घटक चलाता है, और हर URL के लिए एक पूर्ण HTML file लिखता है। production में, एक CDN या सादा web server उन files को बाँटता है, इसलिए एक पृष्ठ view में कोई application कोड और कोई डेटाबेस query नहीं लगती।

## अन्य नाम

एसएसजी (SSG), static rendering, prerendering। उपकरणों को [static site generators](https://en.wikipedia.org/wiki/Static_site_generator) कहा जाता है। पहले से बने पृष्ठों और APIs और client JavaScript की व्यापक architecture को Jamstack के रूप में बेचा गया है।

## उद्देश्य

पृष्ठों को उतना तेज़, सस्ता, और विश्वसनीय serve करें जितना web अनुमति देता है, सारा rendering काम प्रति visit एक बार के बजाय प्रति बदलाव एक बार करके।

## समस्या

एक outdoor-gear retailer एक “guides” खंड चलाता है: tents चुनने, ठंडे मौसम के लिए layering, और stoves के रखरखाव पर 3,000 लेख। हर guide साल में कुछ बार बदलता है। आज खंड checkout जैसे ही server-rendered application पर चलता है। हर पृष्ठ view सामग्री डेटाबेस को query करता है, templates render करता है, और HTML लौटाता है, भले ही एक दिए URL का उत्तर महीनों तक हर आगंतुक के लिए समान है।

जब एक लोकप्रिय outdoors newsletter एक guide को link करता है, traffic पचास गुना कूदता है। application servers उछलते हैं, साझा डेटाबेस धीमा होता है, और checkout इसके साथ धीमा हो जाता है। टीम एक पृष्ठ cache जोड़ती है, फिर cache invalidation bugs से लड़ती है। इस बीच, site का hosting बिल कभी न बदलने वाली सामग्री के लिए traffic के साथ बढ़ता है।

बर्बादी स्पष्ट है: सिस्टम एक ही HTML की लाखों बार गणना करता है जबकि यह एक बार गणना कर सकता था।

## संदर्भ और प्रभावी कारक

- **अधिकांश पृष्ठ पढ़े जाने से कहीं कम बार बदलते हैं।** दस्तावेज़ीकरण, blogs, marketing पृष्ठ, और catalogs परिमाण के क्रमों से पढ़ने-भारी हैं।
- **files serve करने की सबसे सस्ती चीज़ हैं।** एक [content delivery network](https://en.wikipedia.org/wiki/Content_delivery_network) उपयोगकर्ताओं के पास के edge स्थानों से लगभग असीमित पैमाने के साथ स्थिर files serve करता है।
- **कम चलते हिस्सों का मतलब कम outages।** अनुरोध पथ में एक runtime server या डेटाबेस के बिना, विफल होने या हमला करने के लिए कम बचता है।
- **ताज़गी फिर भी मायने रखती है।** editors चाहते हैं कि बदलाव मिनटों के भीतर live हों, और कुछ डेटा (मूल्य, stock) लगातार बदलता है।
- **builds में समय लगता है।** हर संपादन पर 100,000 पृष्ठ render करना धीमा और बर्बादी है।
- **कुछ सामग्री व्यक्तिगत है।** एक logged-in अभिवादन या एक cart गिनती को एक साझा file में पकाया नहीं जा सकता।

## समाधान

rendering को serving से अलग करें। build समय पर, एक generator हर route की गणना करता है, हर एक की ज़रूरत का डेटा लोड करता है, HTML render करता है, और इसे assets के साथ एक output directory में लिखता है। एक deployment चरण उस directory को स्थिर hosting पर upload करता है और बदली files को invalidate या version करता है। सामग्री बदलाव एक नया build ट्रिगर करते हैं, या तो पूर्ण या केवल प्रभावित पृष्ठों के लिए।

प्रतिभागी हैं:

- **सामग्री स्रोत।** Markdown files, एक headless CMS, एक product API, या एक डेटाबेस, केवल build के दौरान पढ़े जाते हैं।
- **Route enumerator।** render करने के लिए URLs की पूर्ण सूची उत्पन्न करता है, उदाहरण के लिए प्रति guide slug एक।
- **Renderer।** templates या घटक जो डेटा को HTML में बदलते हैं, वही कोड जो आप [सर्वर-साइड रेंडरिंग](../सर्वर-साइड-रेंडरिंग/) के लिए उपयोग करेंगे।
- **Output directory।** HTML, CSS, JavaScript, images, एक sitemap, और redirects, upload के लिए तैयार।
- **स्थिर host या CDN।** files सीधे serve करता है, hashed assets के लिए लंबे cache जीवनकाल और HTML के लिए छोटे के साथ।
- **Rebuild trigger।** एक CMS webhook, एक git push, या एक schedule जो एक पूर्ण या incremental build शुरू करता है।

कुछ भी जो व्यक्तिगत या live होना चाहिए browser में ऊपर परतबद्ध होता है: एक छोटी script cart गिनती fetch करती है, या एक island एक stock संकेतक को hydrate करता है। पृष्ठ स्वयं सबके लिए समान रहता है।

## संरचना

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

build सामग्री स्रोतों से पढ़ता है और files लिखता है। अनुरोध कभी build या सामग्री store तक नहीं पहुँचते; वे CDN पर रुकते हैं। जब एक editor प्रकाशित करता है, एक webhook प्रभावित routes का एक rebuild शुरू करता है, और deployment नई files बदलता है। live या व्यक्तिगत डेटा, अगर कोई हो, browser द्वारा बुलाए एक अलग API से आता है।

## उदाहरण

यह TypeScript build script guides खंड उत्पन्न करती है। यह हर guide render करती है, उन files को छोड़ती है जिनकी सामग्री नहीं बदली (ताकि CDN अपने caches रखे और deploys छोटे रहें), और एक sitemap लिखती है। यह केवल Node built-ins उपयोग करती है।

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

एक पूर्ण build हर merge पर CI में चलता है। संपादकीय बदलावों के लिए, एक छोटा webhook handler केवल प्रकाशित guide को फिर से बनाता है और CDN से केवल उन URLs को purge करता है। `purgeCdnPaths` और `uploadToCdn` फ़ंक्शन आपके hosting प्रदाता के API का स्थान लेते हैं।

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

guide पृष्ठ जो एकमात्र JavaScript ship करता है वह `cart-badge.js` है, जो load के बाद एक API से आगंतुक की cart गिनती fetch करता है। बाक़ी सब एक file है जिसे कोई भी CDN milliseconds में serve कर सकता है, और जो CMS, build सिस्टम, या cart API बंद होने पर भी काम करती रहती है।

## कब उपयोग करें

- सामग्री हर आगंतुक के लिए समान है और पढ़े जाने से बहुत कम बार बदलती है: दस्तावेज़ीकरण, blogs, marketing sites, help centers, guides, changelogs।
- आपको servers scale किए बिना traffic उछालों से बचना है, या ऐसी hosting लागतें चाहते हैं जो traffic के साथ मुश्किल से हिलें।
- आप एक न्यूनतम हमला सतह और बहुत ऊँची उपलब्धता चाहते हैं, अनुरोध पथ में कोई application server नहीं।
- पृष्ठों की संख्या सीमित है और build समय पर गिनी जा सकती है।
- editors एक build के बाद बदलावों के live होने को स्वीकार कर सकते हैं, आमतौर पर सेकंड से मिनट।

## कब उपयोग न करें

- पृष्ठ व्यक्तिगत, अनुमति-निर्भर, या असीमित संयोजनों वाले query parameters से बने हैं (search परिणाम, खाता पृष्ठ)। [सर्वर-साइड रेंडरिंग](../सर्वर-साइड-रेंडरिंग/) उपयोग करें।
- डेटा सेकंड तक ताज़ा होना चाहिए, जैसे stock स्तर, नीलामी बोलियाँ, या live scores, और यह पृष्ठ की मुख्य सामग्री है।
- site में लाखों पृष्ठ हैं जो लगातार बदलते हैं, इसलिए incremental builds भी साथ नहीं रख सकते। इसके बजाय caching के साथ माँग पर rendering पर विचार करें।
- आपकी सामग्री टीम को अप्रकाशित drafts का तत्काल preview चाहिए और आपके पास कोई अलग preview वातावरण नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| सबसे तेज़ संभव response: पास के edge cache से files | एक बदलाव और अगले build के बीच सामग्री पुरानी है |
| लगभग बिना लागत के traffic के साथ scale करता है | build समय पृष्ठ गिनती के साथ बढ़ता है; बड़ी sites को incremental builds चाहिए |
| बहुत कम runtime विफलता बिंदु और हमला करने को कम | व्यक्तिगत या live डेटा को अलग client-पक्ष या edge तर्क चाहिए |
| सरल hosting, पुराने build को फिर से deploy करके आसान rollback | हर संभव URL build समय पर ज्ञात होना चाहिए |
| पृष्ठ JavaScript के बिना काम करते हैं और आसानी से crawl होते हैं | पृष्ठ हटाने या नाम बदलने में redirects और caches के साथ सावधानी चाहिए |

केंद्रीय तनाव ताज़गी और लागत के बीच है। build समय पर rendering हर अनुरोध को लगभग मुफ़्त बनाता है, और इसका मतलब है कि हर पृष्ठ build समय पर डेटा का एक snapshot है। incremental builds, माँग पर revalidation, और live टुकड़ों के लिए छोटे client-पक्ष fetches आपको बहुत ताज़गी के लिए थोड़ी जटिलता का व्यापार करने देते हैं। जब एक पृष्ठ के अधिकांश को ताज़ा होना चाहिए, तो आप पैटर्न से लड़ रहे हैं और आपको प्रति अनुरोध render करना चाहिए।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **assets को version करें, HTML को नहीं।** CSS और JavaScript को वर्ष-लंबे cache जीवनकाल के साथ content-hashed file नाम दें; HTML को छोटे जीवनकाल दें या deploy पर इसे purge करें।
- **builds को incremental बनाएँ।** ट्रैक करें कि हर पृष्ठ किस सामग्री पर निर्भर है, केवल प्रभावित पृष्ठ फिर से बनाएँ, और अपरिवर्तित output लिखना छोड़ें जैसा उदाहरण करता है।
- **माँग पर regeneration पर विचार करें।** Next.js में Incremental Static Regeneration और समान सुविधाएँ एक पृष्ठ को पहले अनुरोध पर render करती हैं, इसे cache करती हैं, और एक समय के बाद या माँग पर पृष्ठभूमि में इसे फिर से उत्पन्न करती हैं। यह SSG को [रीड-थ्रू कैश](../रीड-थ्रू-कैश/) व्यवहार के साथ मिलाता है।
- **deploys को परमाणु रखें।** एक पूरे build को एक नए prefix के तहत upload करें और traffic को एक साथ बदलें, ताकि आगंतुक कभी पुराने और नए पृष्ठों का मिश्रण न देखें।
- **हटाने की योजना बनाएँ।** नाम बदले पृष्ठों के लिए redirects और एक 404 पृष्ठ उत्पन्न करें; हटाए URLs को CDN से purge करें।
- **interactivity संयम से जोड़ें।** केवल उन हिस्सों को hydrate करें जिन्हें इसकी ज़रूरत है, [आइलैंड्स आर्किटेक्चर](../आइलैंड्स-आर्किटेक्चर/) या सादा [प्रोग्रेसिव एन्हांसमेंट](../प्रोग्रेसिव-एन्हांसमेंट/) उपयोग करके।
- **build को ज़ोर से विफल करें।** एक सामग्री API त्रुटि को deploy रोकना चाहिए, आधी site प्रकाशित नहीं करनी चाहिए।

## ज्ञात उपयोग

- जेकिल (GitHub Pages के पीछे का engine), Hugo, और Eleventy व्यापक रूप से उपयोग किए जाने वाले static site generators हैं।
- एस्ट्रो, Gatsby, और Next.js (static export या Incremental Static Regeneration के साथ) घटकों से स्थिर पृष्ठ उत्पन्न करते हैं।
- डॉक्यूसॉरस और कई दूसरे दस्तावेज़ीकरण उपकरण product दस्तावेज़ीकरण को स्थिर sites के रूप में प्रकाशित करते हैं।
- गिटहब Pages, Netlify, Cloudflare Pages, और CloudFront के साथ Amazon S3 उत्पन्न sites के लिए आम hosts हैं।

## संबंधित पैटर्न

- [सर्वर-साइड रेंडरिंग](../सर्वर-साइड-रेंडरिंग/): वही rendering प्रति अनुरोध किया गया; इसे तब उपयोग करें जब पृष्ठ प्रति आगंतुक भिन्न हों या ताज़ा होने चाहिए।
- [आइलैंड्स आर्किटेक्चर](../आइलैंड्स-आर्किटेक्चर/): पूरे पृष्ठ को hydrate किए बिना स्थिर पृष्ठों में interactive क्षेत्र जोड़ता है।
- [प्रोग्रेसिव एन्हांसमेंट](../प्रोग्रेसिव-एन्हांसमेंट/): स्थिर HTML वह आधार-रेखा है जिसे scripts संवर्धित करती हैं।
- [रीड-थ्रू कैश](../रीड-थ्रू-कैश/): माँग पर static regeneration का run-time समकक्ष।
- [कैश-असाइड](../कैश-असाइड/): दोहराए rendering काम से बचने का एक और तरीक़ा, build समय के बजाय अनुरोध समय पर।
- [ऐप शेल](../ऐप-शेल/): पहले से बने सामग्री पृष्ठों के बजाय client-rendered applications के लिए एक स्थिर, cached frame।

## संदर्भ और आगे पढ़ने के लिए

- Jason Miller और Addy Osmani, “Rendering on the Web”, web.dev। <https://web.dev/articles/rendering-on-the-web>
- Lydia Hallie और Addy Osmani, “Static Rendering”, *Learning Patterns* में, patterns.dev।
- Mathias Biilmann और Phil Hawksworth, *Modern Web Development on the JAMstack*, O'Reilly Media, 2019।
- Next.js दस्तावेज़ीकरण, “Incremental Static Regeneration (ISR)”। <https://nextjs.org/docs/app/guides/incremental-static-regeneration>
- Jamstack समुदाय site। <https://jamstack.org/>
- Eleventy दस्तावेज़ीकरण। <https://www.11ty.dev/>
- Hugo दस्तावेज़ीकरण। <https://gohugo.io/>
- Wikipedia, “Static site generator”। <https://en.wikipedia.org/wiki/Static_site_generator>
- Wikipedia, “Static web page”। <https://en.wikipedia.org/wiki/Static_web_page>
