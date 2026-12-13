---
title: स्टैटिक कंटेंट होस्टिंग
slug: स्टैटिक-कंटेंट-होस्टिंग
category: cloud
kind: pattern
summary: प्रति request न बदलने वाली फ़ाइलों (scripts, stylesheets, images, downloads, पूरी स्थैतिक sites) को अपने application सर्वरों के बजाय सीधे object storage और एक content delivery network से सेवा दें।
aliases:
  - स्थैतिक सामग्री होस्टिंग
  - स्टैटिक कंटेंट होस्टिंग
  - स्थैतिक वेबसाइट होस्टिंग
  - Static Content Hosting
  - Static Website Hosting
  - Static Asset Offloading
tags:
  - cloud
  - performance
  - cost
  - content-delivery
  - caching
related:
  - वैले-की
  - गेटवे-ऑफ़लोडिंग
  - कैश-असाइड
  - बैकएंड्स-फ़ॉर-फ़्रंटएंड्स
  - एक-बार-बिल्ड-कई-बार-डिप्लॉय
  - ऑटोस्केलिंग
  - जियोड
---
# स्टैटिक कंटेंट होस्टिंग

## सारांश

स्थैतिक सामग्री होस्टिंग उन फ़ाइलों को जो हर उपयोगकर्ता के लिए एक जैसी हैं (JavaScript bundles, CSS, fonts, images, video, documents, या एक पूरी पहले से बनी site) आपके application सर्वरों से निकालकर एक storage सर्विस में ले जाती है जो उन्हें सीधे HTTP पर सेवा देती है, आमतौर पर एक content delivery network के पीछे। तब आपका compute केवल उन requests को संभालता है जिन्हें कोड चलाने की ज़रूरत है। आप कम भुगतान करते हैं, pages तेज़ी से load होते हैं, और एक marketing image पर ट्रैफ़िक उछाल अब CPU के लिए checkout से प्रतिस्पर्धा नहीं करता।

## अन्य नाम

स्थैतिक वेबसाइट होस्टिंग (Static Website Hosting, एज़्योर और अमेज़न S3 फ़ीचर नाम), स्थैतिक संपत्ति भार-हस्तांतरण (Static Asset Offloading)। व्यापक “Jamstack” दृष्टिकोण एक पूरी site इसी तरह बनाता है और कुछ भी गतिशील के लिए browser से APIs कॉल करता है।

## उद्देश्य

न बदलने वाले संसाधनों को उस काम के लिए बने infrastructure से, उपयोगकर्ता के पास, दें, ताकि application सर्वर अपनी क्षमता केवल उस काम पर ख़र्च करें जिसे application लॉजिक चाहिए।

## समस्या

एक online दुकान की कल्पना करें जिसके Node.js सर्वर product pages render करते हैं और `/assets/*` भी सेवा देते हैं: एक 900 KB JavaScript bundle, प्रति श्रेणी कुछ सौ product फ़ोटो, web fonts, और एक PDF आकार मार्गदर्शिका। हर page दृश्य 40 से 60 asset requests शुरू करता है। एक सामान्य दिन सर्वर संभाल लेते हैं, लेकिन हर asset request फिर भी एक connection रखता है, disk या memory से एक फ़ाइल पढ़ता है, और bytes को उसी नेटवर्क interface से बाहर धकेलता है जो API ट्रैफ़िक ढोता है।

फिर सुबह 9:00 बजे email से एक अभियान जाता है। ट्रैफ़िक मिनटों में दस गुना उछलता है। [ऑटोस्केलिंग](../ऑटोस्केलिंग/) instances जोड़ता है, लेकिन अधिकांश नया भार images और scripts है, इसलिए आप फ़ाइलें कॉपी करने के लिए सामान्य-उद्देश्य compute का भुगतान कर रहे हैं। Singapore में उपयोगकर्ता हर asset के आपके अकेले region से Pacific पार करने की प्रतीक्षा करते हैं। एक तैनाती जो आधे सर्वरों पर `app.js` बदलती है जबकि दूसरे आधे में अभी पुराना है कुछ मिनट टूटे pages पैदा करती है, क्योंकि एक सर्वर का HTML एक ऐसे bundle का संदर्भ देता है जो अगले सर्वर के पास नहीं।

इस काम में से किसी को आपके कोड की ज़रूरत नहीं। इसे storage, bandwidth, और उपयोगकर्ताओं के पास रखे caches चाहिए।

## संदर्भ और प्रभावी कारक

- **अधिकांश bytes स्थैतिक हैं।** एक सामान्य web application पर, assets हस्तांतरित bytes और request गणनाओं पर हावी हैं, जबकि गतिशील responses छोटे हैं।
- **compute प्रति byte महँगा है।** application instances की लागत प्रति gigabyte सेवा में object storage और एक [content delivery network](https://en.wikipedia.org/wiki/Content_delivery_network) (CDN) से कहीं अधिक है।
- **latency दूरी है।** एक CDN उपयोगकर्ता के पास के edge स्थानों से सेवा देता है; एक अकेला origin region नहीं दे सकता।
- **तैनातियाँ उपयोगकर्ता की दृष्टि से atomic होनी चाहिए।** HTML और उसके संदर्भित assets को एक release में सुसंगत रहना चाहिए।
- **caching दोनों तरफ़ काटती है।** लंबे cache जीवनकाल वितरण को सस्ता और तेज़ बनाते हैं, लेकिन ग़लतियों को browsers और edge caches में टिकाए रखते हैं।
- **कुछ “स्थैतिक” सामग्री निजी है।** invoices और भुगतान downloads न बदलने वाली फ़ाइलें हैं जिन्हें फिर भी प्राधिकरण चाहिए।
- **दो origins browser को जटिल बनाते हैं।** अलग domains cross-origin resource sharing (CORS), cookie दायरा, और Content Security Policy के प्रश्न लाते हैं।

## समाधान

स्थैतिक फ़ाइलों को एक ऐसी storage सर्विस पर प्रकाशित करें जो स्वयं HTTP requests का उत्तर दे सके, और उसके सामने एक CDN रखें। application से ऐसे URLs जारी करवाएँ जो स्वयं के बजाय CDN की ओर इशारा करें। हर बनी asset को एक content-hashed फ़ाइल नाम दें ताकि उसे एक साल cache किया जा सके और कभी अमान्य न किया जाए, और entry documents (`index.html`, एक manifest) के छोटे समूह को छोटे cache जीवनकाल पर रखें।

प्रतिभागी:

- **Build pipeline**: स्थैतिक कलाकृतियाँ बनाता है और उनके फ़ाइल नामों को उनकी सामग्री के hash से fingerprint करता है।
- **भंडारण मूल (storage origin)**: एक ऑब्जेक्ट भंडार या स्थैतिक वेबसाइट होस्ट (जैसे एज़्योर ब्लॉब स्टोरेज स्थैतिक वेबसाइटें, अमेज़न एस3, गूगल क्लाउड स्टोरेज) जो फ़ाइलें रखता है।
- **CDN**: edge स्थानों पर responses cache करता है, TLS समाप्त करता है, संपीड़ित करता है, और origin की रक्षा करता है।
- **Application**: केवल गतिशील responses सेवा देता है और एक manifest से asset URLs बनाता है जो तार्किक नामों को hashed नामों पर map करता है।
- **Client**: browser या app, जो सीधे CDN से assets लाता है।

## संरचना

```mermaid
flowchart LR
    Build[Build pipeline] -->|upload hashed files| Store[(Object storage origin)]
    Build -->|publish manifest| App[Application servers]
    User[Browser] -->|HTML and API calls| App
    User -->|scripts, styles, images| CDN[CDN edge]
    CDN -->|cache miss| Store
    App -->|HTML with CDN URLs| User
```

build पहले fingerprinted assets को storage पर upload करता है, फिर वह manifest प्रकाशित करता है जिसे application URLs render करने के लिए उपयोग करता है। browser application से केवल HTML और API डेटा माँगता है; हर दूसरा request निकटतम CDN edge पर जाता है, जो miss पर storage से लाता है और फिर cache से सेवा देता है। क्योंकि सामग्री बदलने पर asset नाम बदलते हैं, पुराने और नए releases storage में सह-अस्तित्व में रह सकते हैं, और एक page कभी ऐसी फ़ाइल का संदर्भ नहीं देता जो वहाँ न हो।

## उदाहरण

application पक्ष के दो काम हैं: build के दौरान सही metadata के साथ assets upload करना, और runtime पर CDN की ओर इशारा करने वाले URLs render करना। यह TypeScript build चरण output directory में चलता है, हर फ़ाइल को hash करता है, उसे एक अपरिवर्तनीय cache नीति के साथ upload करता है, और अंत में एक manifest लिखता है।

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

runtime पर, application अपने release का manifest load करता है और तार्किक नामों को CDN URLs में बदलता है। एक लापता प्रविष्टि production में एक टूटा link पैदा करने के बजाय development में ज़ोर से विफल होती है।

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

(एक वास्तविक renderer `product.name` को HTML-escape करेगा; URLs पर ध्यान रखने के लिए इसे यहाँ छोड़ा गया है।) infrastructure पक्ष पर, storage खाता या bucket CDN के origin के रूप में कॉन्फ़िगर है, सार्वजनिक reads केवल CDN के ज़रिए अनुमत हैं, edge पर संपीड़न सक्षम है, और HTML documents स्वयं application द्वारा `Cache-Control: no-cache` के साथ सेवा दिए जाते हैं ताकि एक नया release अगले page load पर प्रभावी हो।

## कब उपयोग करें

- आपका application scripts, styles, images, fonts, video, या downloads की अर्थपूर्ण मात्राएँ सेवा देता है।
- आपके पास एक single-page application या एक site generator है जिसका output सादी फ़ाइलें और API कॉलें हैं।
- उपयोगकर्ता regions में फैले हैं और asset latency page-load metrics में दिखती है।
- ट्रैफ़िक उछाल भरा है, और आप चाहते हैं कि उछाल compute scale करने के बजाय एक CDN सोखे।
- आप ऐसी तैनातियाँ चाहते हैं जहाँ पुराने और नए asset वर्ज़न सह-अस्तित्व में रहें ताकि प्रगतिरत pages काम करते रहें।

## कब उपयोग न करें

- सामग्री प्रति उपयोगकर्ता या प्रति request व्यक्तिगत है और अर्थपूर्ण रूप से cache नहीं हो सकती; वह गतिशील सामग्री है, उसका फ़ाइल extension जो भी हो।
- application एक नेटवर्क पर मुट्ठी भर उपयोगकर्ताओं वाला एक आंतरिक tool है, जहाँ एक दूसरा origin बिना मापने योग्य लाभ के setup और CORS काम जोड़ता है।
- नियम या अनुबंध फ़ाइलों को तृतीय-पक्ष edge infrastructure पर रखना मना करते हैं, या उन्हें एक ऐसे क्षेत्राधिकार में रखना आवश्यक करते हैं जिसकी CDN गारंटी नहीं दे सकता।
- फ़ाइलों को प्रति-request प्राधिकरण लॉजिक चाहिए जिसे एक हस्ताक्षरित URL या token व्यक्त नहीं कर सकता; उन्हें application या एक [गेटकीपर](../गेटकीपर/) के ज़रिए सेवा दें।
- सामग्री प्रति सेकंड कई बार बदलती है (live scores, stock tickers); उसे स्थैतिक रूप से cache करना काम बचाए बिना बासीपन जोड़ता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| बड़ी लागत कटौती: storage और CDN egress compute से कहीं सस्ते हैं | दो तैनाती लक्ष्य जिन्हें सही क्रम में release करना होगा |
| उपयोगकर्ताओं के पास edge स्थानों से कम latency | नामकरण ग़लत होने पर cache अमान्यकरण धीमा और कभी-कभी महँगा है |
| application सर्वर गतिशील काम के लिए क्षमता रखते हैं | cross-origin चिंताएँ: CORS, cookie दायरा, Content Security Policy |
| CDN ट्रैफ़िक उछाल और कुछ denial-of-service ट्रैफ़िक सोखता है | headers, logs, और त्रुटि pages पर आपके अपने सर्वर से कम नियंत्रण |
| पुराने और नए asset वर्ज़न सह-अस्तित्व में रहते हैं, इसलिए तैनातियाँ सुरक्षित हैं | निजी सामग्री को हस्ताक्षरित URLs जैसा एक अलग तंत्र चाहिए |

केंद्रीय तनाव cache योग्यता और ताज़गी के बीच है। सबसे सस्ती, सबसे तेज़ asset वह है जो हर edge पर और हर browser में एक साल cached है, और ठीक वही asset है जिसे ग़लत होने पर आप जल्दी ठीक नहीं कर सकते। content-hashed फ़ाइल नाम अधिकांश तनाव हल करते हैं: एक asset का URL तब बदलता है जब उसके bytes बदलते हैं, इसलिए आपको उसे कभी अमान्य नहीं करना पड़ता, और केवल entry documents का छोटा समूह छोटे जीवनकाल पर रहता है। टीमें बीच के क्षेत्र में चोट खाती हैं, `/logo.png` जैसे unversioned नामों के साथ जो एक दिन cached हैं, जो उपयोगकर्ताओं में अप्रत्याशित व्यवहार करते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **बदलने से पहले upload करें।** assets धकेलें, फिर manifest, फिर application या HTML तैनात करें। rollback पर क्रम केवल manifest के लिए उल्टा करें। कई releases तक पुराने assets रखें; browsers में cached HTML अभी भी उनका संदर्भ देता है।
- **जो कुछ भी लंबे समय cache करते हैं उसे fingerprint करें।** Vite, webpack, और esbuild जैसे bundlers hashed फ़ाइल नाम जारी करते हैं। उन्हें `Cache-Control: public, max-age=31536000, immutable` के साथ जोड़ें (caching नियमों के लिए [RFC 9111](https://www.rfc-editor.org/rfc/rfc9111) देखें)।
- **content types स्पष्ट रूप से सेट करें।** object stores अक्सर ग़लत अनुमान लगाते हैं, और `X-Content-Type-Options: nosniff` के साथ `application/octet-stream` के रूप में सेवा दी गई एक stylesheet load नहीं होगी।
- **origin को बंद करें।** केवल CDN से reads की अनुमति दें (origin access identities, निजी endpoints, या एक साझा secret header) ताकि कोई caching और आपके egress bill को बायपास न करे।
- **एक अलग domain या path जानबूझकर उपयोग करें।** एक cookieless asset domain हर image request के साथ session cookies भेजने से बचाता है; [गेटवे रूटिंग](../गेटवे-रूटिंग/) के पीछे एक same-origin path CORS से पूरी तरह बचता है। सचेत रूप से एक चुनें।
- **अखंडता की रक्षा करें।** दूसरे origin से loaded scripts के लिए [Subresource Integrity](https://en.wikipedia.org/wiki/Subresource_Integrity) hashes और asset host का नाम लेने वाली एक [Content Security Policy](https://en.wikipedia.org/wiki/Content_Security_Policy) उपयोग करें।
- **निजी फ़ाइलें।** invoices या भुगतान downloads के लिए, container को निजी रखें और [वैले की](../वैले-की/) के साथ अल्पकालिक हस्ताक्षरित URLs दें।
- **single-page application routing।** host को अज्ञात paths के लिए `index.html` लौटाने के लिए कॉन्फ़िगर करें (एक “fallback document”) ताकि deep links काम करें।
- **तैनात आकार टेस्ट करें।** हर release के बाद CDN hostname के विरुद्ध एक शुरू-से-अंत जाँच चलाएँ, सत्यापित करते हुए कि manifest में हर URL अपेक्षित content type के साथ `200` लौटाता है।

## ज्ञात उपयोग

- एज़्योर ब्लॉब स्टोरेज की स्थैतिक वेबसाइटें और एज़्योर स्टैटिक वेब ऐप्स, आमतौर पर एज़्योर फ़्रंट डोर या एज़्योर सीडीएन के पीछे।
- अमेज़न S3 static website hosting, Amazon CloudFront के पीछे।
- गूगल Cloud Storage buckets, Cloud CDN के पीछे।
- नेटलिफ़ाई, Vercel, Cloudflare Pages, और GitHub Pages, जो एक वैश्विक edge पर स्थैतिक build output होस्ट करने के इर्द-गिर्द बने हैं।
- स्थैतिक site generators जैसे Hugo, Jekyll, Eleventy, और Astro, जिनका output इस प्रकार की hosting के लिए डिज़ाइन है।

## संबंधित पैटर्न

- [वैले की](../वैले-की/): उसी storage में निजी फ़ाइलों तक समय-सीमित पहुँच देता है, उस सामग्री के लिए जो स्थैतिक है लेकिन सार्वजनिक नहीं।
- [गेटवे ऑफ़लोडिंग](../गेटवे-ऑफ़लोडिंग/): TLS और संपीड़न जैसी cross-cutting चिंताओं को एक gateway पर ले जाता है; एक CDN स्थैतिक ट्रैफ़िक के लिए यही करता है।
- [गेटवे रूटिंग](../गेटवे-रूटिंग/): एक hostname को `/assets` को storage पर और बाक़ी सब application पर route करने देता है।
- [कैश-असाइड](../कैश-असाइड/): वह डेटा cache करता है जिसकी application गणना करता है; स्थैतिक सामग्री होस्टिंग उन फ़ाइलों को cache करती है जिन्हें पहले स्थान पर कभी गणना की ज़रूरत नहीं थी।
- [बैकएंड्स फ़ॉर फ़्रंटएंड्स](../बैकएंड्स-फ़ॉर-फ़्रंटएंड्स/): आमतौर पर एक स्थैतिक रूप से होस्ट single-page application के साथ जुड़ता है जो एक समर्पित API कॉल करता है।
- [एक बार बिल्ड, कई बार डिप्लॉय](../एक-बार-बिल्ड-कई-बार-डिप्लॉय/): वही अपरिवर्तनीय, fingerprinted कलाकृतियाँ हर परिवेश से गुज़रती हैं।
- [ऑटोस्केलिंग](../ऑटोस्केलिंग/): स्थैतिक ट्रैफ़िक के compute तक न पहुँचने पर कम मेहनत करनी पड़ती है।
- [जियोड](../जियोड/): गतिशील backends को वैश्विक रूप से वितरित करता है, स्थैतिक वालों को वितरित करने वाले CDN का समकक्ष।

## संदर्भ और आगे पढ़ने के लिए

- Microsoft, “Static Content Hosting pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/static-content-hosting>
- Microsoft, “Static website hosting in Azure Storage”, Azure दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/azure/storage/blobs/storage-blob-static-website>
- Amazon Web Services, “Hosting a static website using Amazon S3”, Amazon S3 User Guide। <https://docs.aws.amazon.com/AmazonS3/latest/userguide/WebsiteHosting.html>
- Alex Homer, John Sharp, Larry Brader, Masashi Narumoto, और Trent Swanson, *Cloud Design Patterns: Prescriptive Architecture Guidance for Cloud Applications*, Microsoft patterns & practices, 2014। मूल सूची जिसने इस पैटर्न का वर्णन किया।
- R. Fielding, M. Nottingham, और J. Reschke (संपादक), RFC 9111, “HTTP Caching”, IETF, 2022। <https://www.rfc-editor.org/rfc/rfc9111>
- MDN Web Docs, “Cache-Control”। <https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control>
- Steve Souders, *High Performance Web Sites*, O'Reilly, 2007। CDNs, दूर-भविष्य समाप्ति headers, और cookieless asset domains पर प्रारंभिक, प्रभावशाली नियम।
- Wikipedia, “Content delivery network”। <https://en.wikipedia.org/wiki/Content_delivery_network>
