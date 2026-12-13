---
title: आइलैंड्स आर्किटेक्चर
slug: आइलैंड्स-आर्किटेक्चर
category: user-interface
kind: pattern
summary: एक पृष्ठ को server पर स्थिर HTML के रूप में render करें और केवल छोटे interactive क्षेत्रों को hydrate करें, हर एक को एक स्वतंत्र island के रूप में, पूरे पृष्ठ के लिए एक JavaScript application boot करने के बजाय।
aliases:
  - आइलैंड्स आर्किटेक्चर
  - द्वीप वास्तुकला
  - कंपोनेंट आइलैंड्स
  - आंशिक हाइड्रेशन
  - Islands Architecture
  - Component Islands
  - Partial Hydration
tags:
  - rendering
  - hydration
  - web-performance
  - javascript
related:
  - सर्वर-साइड-रेंडरिंग
  - स्टैटिक-साइट-जनरेशन
  - प्रोग्रेसिव-एन्हांसमेंट
  - माइक्रो-फ़्रंटएंड
  - लेज़ी-लोड
  - ऐप-शेल
---
# आइलैंड्स आर्किटेक्चर

## सारांश

islands architecture एक web पृष्ठ को स्थिर, server-rendered HTML के एक समुद्र के रूप में मानता है जिसमें interactivity के कुछ islands हैं। हर island एक आत्मनिर्भर घटक है जो अपना JavaScript ship करता है और स्वयं, अपने schedule पर, hydrate होता है। पृष्ठ पर बाक़ी सब कुछ सादा HTML रहता है जिसे चलाने में browser को कुछ ख़र्च नहीं होता।

## अन्य नाम

कंपोनेंट आइलैंड्स (Component Islands), वह शब्द जो Etsy की Katie Sylor-Miller ने 2019 में गढ़ा। Partial Hydration और Selective Hydration मूल तकनीक का वर्णन करते हैं: पूरे के बजाय पृष्ठ के हिस्सों को hydrate करना।

## उद्देश्य

सामग्री-भारी पृष्ठों को स्थिर HTML की गति से दें जबकि जहाँ ज़रूरत हो वहाँ समृद्ध interactivity रखें, JavaScript लागत को पूरे पृष्ठ के बजाय पृष्ठ के interactive हिस्सों के अनुपात में बनाकर।

## समस्या

एक outdoor-gear store के लिए एक product पृष्ठ की कल्पना करें। इसमें एक header, breadcrumbs, एक लंबा विवरण, specifications, एक photo gallery, एक “Add to cart” बटन के साथ एक size picker, ग्राहक reviews, और एक footer है। शायद इसका 10 प्रतिशत उपयोगकर्ता इनपुट पर प्रतिक्रिया करता है।

टीम ने इसे एक घटक framework के लिए एक सामान्य [सर्वर-साइड रेंडरिंग](../सर्वर-साइड-रेंडरिंग/) setup के साथ बनाया। server पूरे पृष्ठ को HTML में render करता है, जो जल्दी आता है। फिर browser पृष्ठ पर हर घटक का JavaScript download करता है, विवरण और footer सहित, और पूरे tree को [hydrate](https://en.wikipedia.org/wiki/Hydration_(web_development)) करता है: यह event handlers जोड़ने और in-memory state फिर से बनाने के लिए हर घटक को फिर से चलाता है। एक मध्य-श्रेणी phone पर, इसमें कई सेकंड लगते हैं। उस दौरान “Add to cart” बटन दृश्य और मृत है, और taps खो जाते हैं या देर से होते हैं। Interaction to Next Paint, Core Web Vitals में से एक, भयानक दिखता है।

समस्या संरचनात्मक है। classic मॉडल में hydration सब-या-कुछ-नहीं है: एक root, एक bundle, एक pass। पृष्ठ के स्थिर हिस्से interactive वालों जितना ही JavaScript कर चुकाते हैं।

## संदर्भ और प्रभावी कारक

- **अधिकांश सामग्री स्थिर है।** लेख, product विवरण, docs, और marketing पृष्ठ अधिकतर पाठ और images हैं जो render के बाद कभी नहीं बदलते।
- **interactivity फिर भी आवश्यक है।** carts, search boxes, carousels, और comment forms को वास्तविक client-पक्ष कोड चाहिए।
- **JavaScript सबसे महँगा byte है।** इसे main thread पर download, parse, compile, और execute करना पड़ता है, और phones laptops से इसमें बहुत धीमे हैं।
- **developers घटक पसंद करते हैं।** टीमें हाथ से लिखी scripts पर जाने के बजाय पूरे पृष्ठ को एक घटक मॉडल में, साझा layouts और props के साथ, लिखना चाहती हैं।
- **हर island तत्काल नहीं।** एक cart बटन तुरंत मायने रखता है; fold के बहुत नीचे एक reviews carousel तब तक प्रतीक्षा कर सकता है जब तक यह view में scroll न हो।
- **islands अलग हैं।** अगर islands बहुत सारी client state साझा करते हैं, तो architecture आपसे लड़ता है।

## समाधान

पूरे पृष्ठ को server पर (अनुरोध समय या build समय पर) HTML में render करें। render करते समय, हर interactive घटक को एक island के रूप में चिह्नित करें: इसका server-rendered HTML एक placeholder के साथ उत्सर्जित करें जो दर्ज करता है कि यह कौन सा घटक है, इसके serialized props, और इसे कब hydrate होना चाहिए। एक छोटी loader script ship करें जो placeholders खोजती है और, हर एक के लिए, केवल उस घटक का कोड लोड करती है और केवल उस subtree को hydrate करती है।

प्रतिभागी हैं:

- **स्थिर shell।** पृष्ठ का server-rendered HTML, हर island के प्रारंभिक HTML सहित। यह अपना कोई JavaScript ship नहीं करता।
- **Island।** अपने entry module और serialized props के साथ एक interactive घटक। यह दूसरे islands से स्वतंत्र रूप से hydrate होता है।
- **Island marker।** HTML में एक element या attribute समूह जो घटक का नाम लेता है, इसके props वहन करता है, और hydration रणनीति घोषित करता है।
- **Island loader।** एक छोटी client script जो markers खोजती है और hydration का schedule बनाती है: तुरंत, जब browser निष्क्रिय हो, जब island दृश्य हो, या जब एक media query मेल खाए।
- **Renderer।** server-पक्ष कोड (अक्सर Astro या Fresh जैसा एक framework) जो घटकों को render करता है और markers उत्सर्जित करता है।

Jason Miller, जिन्होंने 2020 में यह शब्द लोकप्रिय बनाया, इसकी एक अकेले application के progressive hydration से तुलना करते हैं: islands अलग roots हैं, इसलिए एक धीमा या टूटा island दूसरे को नहीं रोक सकता, और स्थिर सामग्री कभी किसी JavaScript tree का हिस्सा नहीं बनती।

## संरचना

```mermaid
flowchart LR
    subgraph Server
        Page[Page template] --> Renderer
        Renderer --> HTML[HTML with island markers]
    end
    HTML --> Browser
    subgraph Browser
        Static[Static HTML: header, text, footer]
        I1[Island: AddToCart, hydrate on load]
        I2[Island: Reviews, hydrate when visible]
        Loader[Island loader]
    end
    Loader -->|"import('/islands/add-to-cart.js')"| I1
    Loader -->|"IntersectionObserver, then import"| I2
```

server पूर्ण HTML उत्पन्न करता है, इसलिए कोई script चलने से पहले पृष्ठ पठनीय है। loader markers के लिए scan करता है, और हर island के लिए यह घोषित रणनीति लागू करता है। “Add to cart” island तुरंत लोड होता है। reviews island एक [IntersectionObserver](https://developer.mozilla.org/en-US/docs/Web/API/Intersection_Observer_API) callback की प्रतीक्षा करता है, इसलिए अगर ख़रीदार scroll करने से पहले चला जाए तो इसका कोड कभी download नहीं होता। header, विवरण, और footer कभी hydrate नहीं होते।

## उदाहरण

Astro जैसे frameworks आपके लिए islands लागू करते हैं, लेकिन तंत्र सीधे दिखाने के लिए पर्याप्त छोटा है। पहले, एक server-पक्ष helper घटक के server HTML के चारों ओर एक island marker render करता है। props एक attribute में JSON के रूप में serialized और escaped होते हैं।

```typescript
// server/islands.ts
export type HydrationStrategy = "load" | "idle" | "visible";

const escapeAttribute = (value: string): string =>
  value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");

export function island<P extends object>(
  name: string,
  props: P,
  serverHtml: string,
  strategy: HydrationStrategy = "load",
): string {
  return `<div data-island="${name}" data-strategy="${strategy}" data-props="${escapeAttribute(
    JSON.stringify(props),
  )}">${serverHtml}</div>`;
}

// server/product-page.ts
import { island } from "./islands.js";
import { renderAddToCart } from "../islands/add-to-cart.js";
import { renderReviews } from "../islands/reviews.js";

interface Product {
  sku: string;
  name: string;
  descriptionHtml: string;
  sizes: string[];
  reviewCount: number;
}

export function renderProductPage(product: Product): string {
  const cartProps = { sku: product.sku, sizes: product.sizes };
  const reviewProps = { sku: product.sku, total: product.reviewCount };
  return `<!doctype html>
<html lang="en">
<head><title>${product.name}</title><script type="module" src="/islands/loader.js"></script></head>
<body>
  <h1>${product.name}</h1>
  <article>${product.descriptionHtml}</article>
  ${island("add-to-cart", cartProps, renderAddToCart(cartProps), "load")}
  ${island("reviews", reviewProps, renderReviews(reviewProps), "visible")}
</body>
</html>`;
}
```

हर island module एक server renderer export करता है जो सादा HTML उत्पन्न करता है, और एक `hydrate` फ़ंक्शन जो उसी HTML को browser में जीवंत करता है। server HTML तब भी उपयोगी है जब hydration कभी न हो: यहाँ, यह एक वास्तविक form है जो cart endpoint पर post करता है।

```typescript
// islands/add-to-cart.ts
export interface AddToCartProps { sku: string; sizes: string[] }

export function renderAddToCart({ sku, sizes }: AddToCartProps): string {
  const options = sizes.map((s) => `<option value="${s}">${s}</option>`).join("");
  return `<form method="post" action="/cart">
    <input type="hidden" name="sku" value="${sku}">
    <select name="size">${options}</select>
    <button type="submit">Add to cart</button>
    <output aria-live="polite"></output>
  </form>`;
}

export function hydrate(root: HTMLElement, props: AddToCartProps): void {
  const form = root.querySelector("form")!;
  const status = root.querySelector("output")!;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const size = new FormData(form).get("size");
    const response = await fetch("/api/cart/items", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sku: props.sku, size, quantity: 1 }),
    });
    status.textContent = response.ok ? "Added to your cart." : "Could not add the item. Please try again.";
  });
}
```

loader एकमात्र script है जिसे हर पृष्ठ शामिल करता है। यह island नामों को dynamically imported modules पर map करता है, इसलिए हर island का कोड एक अलग chunk है।

```typescript
// islands/loader.ts
type IslandModule = { hydrate: (root: HTMLElement, props: unknown) => void };

const registry: Record<string, () => Promise<IslandModule>> = {
  "add-to-cart": () => import("./add-to-cart.js") as Promise<IslandModule>,
  reviews: () => import("./reviews.js") as Promise<IslandModule>,
};

async function hydrateIsland(root: HTMLElement): Promise<void> {
  const name = root.dataset.island ?? "";
  const load = registry[name];
  if (!load) return console.warn(`Unknown island "${name}"`);
  try {
    const module = await load();
    module.hydrate(root, JSON.parse(root.dataset.props ?? "{}"));
  } catch (error) {
    console.error(`Island "${name}" failed to hydrate; server HTML stays in place`, error);
  }
}

function schedule(root: HTMLElement): void {
  switch (root.dataset.strategy) {
    case "idle":
      if ("requestIdleCallback" in window) requestIdleCallback(() => void hydrateIsland(root));
      else setTimeout(() => void hydrateIsland(root), 200);
      break;
    case "visible": {
      const observer = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer.disconnect();
          void hydrateIsland(root);
        }
      }, { rootMargin: "200px" });
      observer.observe(root);
      break;
    }
    default:
      void hydrateIsland(root);
  }
}

document.querySelectorAll<HTMLElement>("[data-island]").forEach(schedule);
```

इस पृष्ठ पर, browser loader और cart island को तुरंत download करता है, reviews island को केवल तब जब ख़रीदार इसके पास scroll करे, और heading और विवरण के लिए कुछ भी नहीं। एक island में विफलता server HTML को जगह पर छोड़ती है और दूसरे को प्रभावित नहीं करती।

## कब उपयोग करें

- सामग्री-भारी sites: प्रकाशन, दस्तावेज़ीकरण, marketing, e-commerce product और category पृष्ठ, blogs।
- ऐसे पृष्ठ जहाँ interactive क्षेत्र छोटे, कम, और अधिकतर एक-दूसरे से स्वतंत्र हैं।
- धीमे phones या networks पर दर्शक, जहाँ JavaScript execution समय प्रतिक्रियाशीलता पर हावी है।
- आप पूरे पृष्ठ के client-पक्ष rendering के लिए भुगतान किए बिना एक घटक लेखन मॉडल चाहते हैं।
- search engine दृश्यता और तेज़ पहला paint interactivity जितना ही मायने रखते हैं।

## कब उपयोग न करें

- अत्यधिक interactive applications जैसे editors, dashboards, chat, या design उपकरण, जहाँ screen का अधिकांश stateful है। एक [Single-page application](https://en.wikipedia.org/wiki/Single-page_application) या hydration के साथ पूर्ण SSR बेहतर फिट है।
- islands को बहुत सारी state साझा करनी है, जैसे एक filter panel जो हर keystroke पर एक results grid फिर से लिखता है। कई islands का समन्वय एक root से अधिक महँगा है।
- पृष्ठों के पार स्थायी state के साथ client-पक्ष navigation एक मुख्य आवश्यकता है (उदाहरण के लिए एक music player जो बजता रहता है)। islands पृष्ठ आमतौर पर बहु-पृष्ठ applications हैं।
- आपकी टीम एक ऐसे framework के प्रति प्रतिबद्ध है जिसका server renderer स्वतंत्र roots उत्सर्जित नहीं कर सकता, और बदलने की लागत performance लाभ से अधिक है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| JavaScript लागत interactivity के साथ बढ़ती है, पृष्ठ आकार के साथ नहीं | islands के बीच state साझा करने के लिए स्पष्ट plumbing चाहिए (events, stores, URLs) |
| मायने रखने वाले हिस्सों के लिए तेज़ पहला paint और जल्दी interactivity | default रूप से पूर्ण-पृष्ठ navigations; app-जैसे संक्रमणों में अतिरिक्त काम लगता है |
| स्थिर सामग्री JavaScript के बिना काम करती है और पूरी तरह indexable है | island सीमाएँ और रणनीतियाँ तय करना अपने आप में एक डिज़ाइन कार्य है |
| islands स्वतंत्र रूप से विफल होते हैं | हर island कुछ framework runtime दोहराता है जब तक bundler इसे साझा न करे |
| आलसी रणनीतियाँ उस कोड को लोड करने से बचती हैं जिसकी उपयोगकर्ता को कभी ज़रूरत नहीं | SPA frameworks से कम परिपक्व tooling और कम उदाहरण |

केंद्रीय तनाव पृष्ठ-स्तरीय performance और application-स्तरीय सुसंगति के बीच है। एक hydrated tree cross-component state, संक्रमणों, और routing को आसान बनाता है, और इसके लिए हर पृष्ठ view पर शुल्क लेता है। islands हर पृष्ठ को सस्ता बनाते हैं, और जब भी दो interactive हिस्सों को बात करनी हो समन्वय की लागत आप पर धकेलते हैं। islands चुनें जब पृष्ठ अधिकतर एक दस्तावेज़ हो; एक अकेला application चुनें जब पृष्ठ अधिकतर एक app हो।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **server HTML को सार्थक बनाएँ।** islands के अंदर वास्तविक forms और links render करें ताकि वे hydration से पहले काम करें। यह प्रति घटक लागू [प्रोग्रेसिव एन्हांसमेंट](../प्रोग्रेसिव-एन्हांसमेंट/) है।
- **serialized props को escape करें।** props HTML attributes या inline JSON से यात्रा करते हैं; उन्हें escape करें, और कभी secrets serialize न करें।
- **रणनीतियाँ जान-बूझकर चुनें।** fold के ऊपर के controls को load पर hydrate करें, fold के नीचे के widgets को दृश्यता पर, और analytics-जैसे अतिरिक्त को निष्क्रियता पर।
- **platform के ज़रिए state साझा करें।** custom DOM events, URL, या एक छोटा साझा signal store islands के पार काम करते हैं। अगर islands को निरंतर two-way synchronization चाहिए, तो उन्हें एक island में मिलाएँ।
- **hydration बेमेल पर नज़र रखें।** server और client को समान props के लिए समान markup render करना चाहिए; तिथियाँ, यादृच्छिक IDs, और locale स्वरूपण आम दोषी हैं।
- **server islands विचार को उलटते हैं।** कुछ frameworks एक अधिकतर स्थिर पृष्ठ को एक छोटे व्यक्तिगत क्षेत्र को एक बाद के server अनुरोध तक टालने भी देते हैं, जो islands को [स्टैटिक साइट जनरेशन](../स्टैटिक-साइट-जनरेशन/) और caching के साथ जोड़ता है।

## ज्ञात उपयोग

- एस्ट्रो default रूप से पृष्ठों को स्थिर HTML के रूप में बनाता है और `client:load`, `client:idle`, `client:visible`, या `client:media` directives से चिह्नित घटकों को hydrate करता है।
- फ़्रेश, एक Deno web framework, server पर render करता है और केवल अपनी islands directory में रखे घटकों के लिए JavaScript ship करता है।
- एट्सी का front-end architecture काम वह है जहाँ Katie Sylor-Miller ने पहली बार “component islands” शब्द उपयोग किया, जैसा Jason Miller द्वारा श्रेय दिया गया।
- इलेवेंटी स्थिर sites पर island-शैली hydration के लिए एक `is-land` web component देता है।

## संबंधित पैटर्न

- [सर्वर-साइड रेंडरिंग](../सर्वर-साइड-रेंडरिंग/): HTML उत्पन्न करता है; classic SSR इसका सब hydrate करता है, islands केवल हिस्से hydrate करते हैं।
- [स्टैटिक साइट जनरेशन](../स्टैटिक-साइट-जनरेशन/): islands build समय पर rendered पृष्ठों पर अच्छा काम करते हैं।
- [प्रोग्रेसिव एन्हांसमेंट](../प्रोग्रेसिव-एन्हांसमेंट/): वह सिद्धांत जिसे islands घटक granularity पर लागू करते हैं।
- [माइक्रो-फ़्रंटएंड](../माइक्रो-फ़्रंटएंड/): यह भी एक पृष्ठ के स्वतंत्र हिस्सों को रचता है, लेकिन JavaScript बचाने के बजाय टीमों को स्वायत्तता देने के लिए।
- [लेज़ी लोड](../लेज़ी-लोड/): visible और idle hydration रणनीतियों के पीछे का टालने का विचार।
- [ऐप शेल](../ऐप-शेल/): विपरीत ज़ोर, app-जैसे navigation के लिए एक JavaScript shell cache करना।

## संदर्भ और आगे पढ़ने के लिए

- Jason Miller, “Islands Architecture”, jasonformat.com, 2020। <https://jasonformat.com/islands-architecture/>
- Lydia Hallie और Addy Osmani, “Islands Architecture”, *Learning Patterns* में, patterns.dev।
- Jason Miller और Addy Osmani, “Rendering on the Web”, web.dev। <https://web.dev/articles/rendering-on-the-web>
- Astro दस्तावेज़ीकरण, “Islands architecture”। <https://docs.astro.build/en/concepts/islands/>
- Astro दस्तावेज़ीकरण, “Template directives reference”। <https://docs.astro.build/en/reference/directives-reference/>
- Fresh दस्तावेज़ीकरण। <https://fresh.deno.dev/>
- web.dev, “Interaction to Next Paint (INP)”। <https://web.dev/articles/inp>
- Wikipedia, “Hydration (web development)”। <https://en.wikipedia.org/wiki/Hydration_(web_development)>
