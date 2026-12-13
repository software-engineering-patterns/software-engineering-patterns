---
title: सर्वर-साइड रेंडरिंग
slug: सर्वर-साइड-रेंडरिंग
category: user-interface
kind: pattern
summary: हर अनुरोध के लिए server पर एक पृष्ठ का HTML उत्पन्न करें, ताकि browser application JavaScript चलाने से पहले, या उसके बिना, सार्थक सामग्री प्रदर्शित कर सके।
aliases:
  - सर्वर-साइड रेंडरिंग
  - सर्वर-पक्ष रेंडरिंग
  - एसएसआर
  - यूनिवर्सल रेंडरिंग
  - आइसोमॉर्फ़िक रेंडरिंग
  - Server-Side Rendering
  - SSR
  - Universal Rendering
  - Isomorphic Rendering
tags:
  - rendering
  - hydration
  - web-performance
  - seo
related:
  - स्टैटिक-साइट-जनरेशन
  - आइलैंड्स-आर्किटेक्चर
  - प्रोग्रेसिव-एन्हांसमेंट
  - ऐप-शेल
  - स्केलेटन-स्क्रीन
  - बैकएंड्स-फ़ॉर-फ़्रंटएंड्स
  - कैश-असाइड
  - माइक्रो-फ़्रंटएंड
---
# सर्वर-साइड रेंडरिंग

## सारांश

server-side rendering (SSR) के साथ, server हर अनुरोध के लिए आपका view कोड चलाता है और पृष्ठ के लिए पूर्ण HTML के साथ उत्तर देता है, पहले से डेटा से भरा। browser HTML आते ही सामग्री paint कर सकता है। अगर पृष्ठ को interactivity चाहिए, तो client JavaScript फिर शुरू से पृष्ठ बनाने के बजाय उस HTML को “hydrate” करता है।

## अन्य नाम

एसएसआर (SSR)। यूनिवर्सल रेंडरिंग (Universal rendering) और isomorphic rendering उस आधुनिक रूपांतर का वर्णन करते हैं जहाँ वही घटक server पर और browser में चलते हैं। पारंपरिक server-पक्ष templating (PHP, JSP, Rails views) client-पक्ष hydration के बिना वही विचार है।

## उद्देश्य

उपयोगकर्ता के वास्तविक सामग्री देखने तक का समय घटाएँ, हर पृष्ठ को JavaScript execute किए बिना indexable और साझा करने योग्य बनाएँ, और data fetching को डेटा के क़रीब ले जाएँ, जबकि फिर भी load के बाद एक समृद्ध client अनुभव की अनुमति दें।

## समस्या

एक retailer के लिए एक order-tracking पृष्ठ पर विचार करें, एक client-rendered [single-page application](https://en.wikipedia.org/wiki/Single-page_application) के रूप में बना। एक ग्राहक कमज़ोर signal वाले phone पर एक shipping email में एक link tap करता है। server एक `<div id="root"></div>` और एक 400 KB script के साथ लगभग ख़ाली HTML दस्तावेज़ लौटाता है। phone script download करता है, इसे parse करता और चलाता है, app boot होता है, route खोजता है, orders API बुलाता है, response की प्रतीक्षा करता है, और अंततः order status render करता है। यह ग्राहक के एक भी शब्द देखने से पहले तीन क्रमिक network round trips और भारी main-thread काम है। पृष्ठ चार या पाँच सेकंड तक एक spinner दिखाता है।

वही पृष्ठ अन्यत्र भी बुरा करता है। chat apps में link previews एक ख़ाली card दिखाते हैं, क्योंकि उनके crawlers JavaScript नहीं चलाते। कुछ search crawlers पृष्ठ को देर से या आंशिक रूप से index करते हैं। script अवरुद्ध वाले ग्राहक, या एक flaky CDN से लोड होने में विफल script वाले, कुछ भी नहीं देखते।

अंतर्निहित मुद्दा यह है कि browser तब तक कुछ नहीं दिखा सकता जब तक application चल न जाए, और application तब तक नहीं चल सकता जब तक यह download न हो जाए।

## संदर्भ और प्रभावी कारक

- **अनुभूत गति व्यवहार चलाती है।** पहली सार्थक सामग्री तक का समय, उदाहरण के लिए Largest Contentful Paint के रूप में मापा, bounce और conversion को दृढ़ता से प्रभावित करता है।
- **servers डेटा के क़रीब हैं।** डेटाबेस के समान region में एक server milliseconds में वह fetch करता है जिसके लिए एक phone को सैकड़ों milliseconds चाहिए।
- **crawlers और previews HTML चाहते हैं।** [Search engine optimization](https://en.wikipedia.org/wiki/Search_engine_optimization) और social previews प्रारंभिक response में सामग्री के साथ सबसे अच्छा काम करते हैं।
- **rendering server CPU लेता है।** हर अनुरोध अब view कोड चलाता है, जिसे क्षमता चाहिए और जो [time to first byte](https://en.wikipedia.org/wiki/Time_to_first_byte) में जोड़ता है।
- **interactivity को फिर भी JavaScript चाहिए।** rendered HTML तैयार होने से पहले तैयार दिखता है, और hydration इसे कुछ समय के लिए अनुत्तरदायी बना सकता है।
- **व्यक्तिगत डेटा caching का विरोध करता है।** प्रति उपयोगकर्ता भिन्न पृष्ठों को स्थिर files जितनी आसानी से एक साझा cache से serve नहीं किया जा सकता।

## समाधान

हर अनुरोध पर, server route हल करता है, पृष्ठ की ज़रूरत का डेटा fetch करता है, view को एक HTML string या stream में render करता है, और इसे embedded डेटा के साथ भेजता है। universal रूपांतर में, browser फिर वही घटक download करता है और hydrate करता है: यह मौजूदा DOM से event handlers जोड़ता है और embedded डेटा को प्रारंभिक state के रूप में अपनाता है, फिर से fetch किए बिना।

प्रतिभागी हैं:

- **Request handler।** URL को एक पृष्ठ पर map करता है और status codes, redirects, और caching headers का स्वामी है।
- **Data loader।** server पर पृष्ठ की ज़रूरत fetch करता है, अक्सर समानांतर में, सर्विसों के क़रीब।
- **Renderer।** घटकों या templates और डेटा को HTML में बदलता है। streaming renderers धीमे डेटा के तैयार होने से पहले head और शुरुआती markup flush करते हैं।
- **Serialized state।** rendering के लिए उपयोग किया डेटा, HTML में सुरक्षित रूप से embedded ताकि client इसे फिर से fetch न करे।
- **Hydration script (वैकल्पिक)।** client कोड जो server-rendered DOM से व्यवहार जोड़ता है।

SSR एक प्रश्न का उत्तर देता है: HTML कहाँ और कब उत्पन्न होता है। यह उत्तर देता है “server पर, प्रति अनुरोध”। [स्टैटिक साइट जनरेशन](../स्टैटिक-साइट-जनरेशन/) उत्तर देता है “server पर, build समय पर”। [आइलैंड्स आर्किटेक्चर](../आइलैंड्स-आर्किटेक्चर/) SSR का HTML रखता है और बदलता है कि इसका कितना hydrate होता है।

## संरचना

```mermaid
sequenceDiagram
    participant B as Browser
    participant S as Web server
    participant API as Orders service
    B->>S: GET /orders/A1001
    S->>API: fetch order A1001
    S-->>B: stream head and page header
    API-->>S: order data
    S-->>B: stream order HTML and serialized state
    B->>B: paint content (no JavaScript needed)
    B->>S: GET /assets/order-page.js
    B->>B: hydrate: attach handlers, adopt state
```

server order डेटा आने से पहले उत्तर देना शुरू करता है, इसलिए browser stylesheets fetch करना और frame paint करना शुरू कर सकता है। जब डेटा आता है, server बाक़ी render और flush करता है। उस बिंदु पर पृष्ठ पठनीय है। client script फिर hydrate करती है, order को फिर से माँगे बिना “Cancel order” जैसे बटनों को interactive बनाती है।

## उदाहरण

यह उदाहरण Node का अंतर्निहित HTTP server और सादे template फ़ंक्शन उपयोग करता है ताकि आप हर चलता हिस्सा देख सकें; Next.js, Nuxt, SvelteKit, और Remix जैसे frameworks वही चरण स्वचालित करते हैं। server पृष्ठ को दो flushes में stream करता है और state को सुरक्षित रूप से embed करता है।

```typescript
// server.ts
import { createServer, type ServerResponse } from "node:http";

interface Order {
  id: string;
  status: "processing" | "shipped" | "delivered" | "canceled";
  items: { name: string; quantity: number }[];
  cancellable: boolean;
}

const escapeHtml = (s: string): string =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

// JSON inside <script> must not contain "</script>", so escape every "<".
const serializeState = (value: unknown): string =>
  JSON.stringify(value).replaceAll("<", "\\u003c");

function renderOrder(order: Order): string {
  const items = order.items
    .map((i) => `<li>${escapeHtml(i.name)} &times; ${i.quantity}</li>`)
    .join("");
  const cancel = order.cancellable
    ? `<form method="post" action="/orders/${escapeHtml(order.id)}/cancel">
         <button type="submit">Cancel order</button>
       </form>`
    : "";
  return `<h1>Order ${escapeHtml(order.id)}</h1>
    <p class="status" data-status>${order.status}</p>
    <ul>${items}</ul>${cancel}`;
}

async function fetchOrder(id: string): Promise<Order | undefined> {
  const response = await fetch(`http://orders.internal/v1/orders/${encodeURIComponent(id)}`, {
    signal: AbortSignal.timeout(1_500),
  });
  if (response.status === 404) return undefined;
  if (!response.ok) throw new Error(`orders service returned ${response.status}`);
  return (await response.json()) as Order;
}

async function handleOrderPage(id: string, res: ServerResponse): Promise<void> {
  const orderPromise = fetchOrder(id); // start fetching before writing anything
  orderPromise.catch(() => {}); // handled below; avoid an unhandled rejection while we write the head

  res.writeHead(200, {
    "content-type": "text/html; charset=utf-8",
    "cache-control": "private, no-store", // personalized page
  });
  res.write(`<!doctype html><html lang="en"><head>
    <meta charset="utf-8"><title>Your order</title>
    <link rel="stylesheet" href="/assets/site.css">
    <script type="module" src="/assets/order-page.js"></script>
    </head><body><header>Outdoor Supply Co.</header><main id="order">`);

  try {
    const order = await orderPromise;
    if (!order) {
      res.end(`<p>We could not find that order.</p></main></body></html>`);
      return;
    }
    res.end(`${renderOrder(order)}</main>
      <script type="application/json" id="initial-state">${serializeState(order)}</script>
      </body></html>`);
  } catch (error) {
    console.error("order page render failed", error);
    res.end(`<p>Order details are temporarily unavailable. Please refresh in a moment.</p></main></body></html>`);
  }
}

createServer((req, res) => {
  const match = /^\/orders\/([\w-]+)$/.exec(req.url ?? "");
  if (req.method === "GET" && match) {
    void handleOrderPage(match[1], res);
    return;
  }
  res.writeHead(404).end("Not found");
}).listen(3000);
```

क्योंकि body के streaming शुरू होने पर status पंक्ति पहले ही भेजी जा चुकी है, एक अनुपस्थित order को status 200 के साथ एक मित्रवत संदेश मिलता है। अगर उस मामले के लिए सही status codes मायने रखते हैं, तो `writeHead` बुलाने से पहले डेटा की प्रतीक्षा करें और इसके बाद केवल धीमे हिस्सों को stream करें। जल्दी streaming और पहले status जानने के बीच का वह चुनाव SSR में वास्तविक डिज़ाइन निर्णयों में से एक है।

client script पृष्ठ को hydrate करती है। module scripts deferred होती हैं, इसलिए यह दस्तावेज़ parse होने के बाद चलती है। यह API को फिर से बुलाने के बजाय embedded state पढ़ती है, और cancel form को एक in-place action में upgrade करती है। script के बिना, form अभी भी एक सामान्य POST के रूप में काम करता है।

```typescript
// order-page.ts (browser)
interface Order { id: string; status: string; cancellable: boolean }

const stateElement = document.getElementById("initial-state");
if (stateElement?.textContent) {
  const order = JSON.parse(stateElement.textContent) as Order;
  const statusElement = document.querySelector<HTMLElement>("[data-status]")!;
  const form = document.querySelector<HTMLFormElement>("#order form");

  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = form.querySelector("button")!;
    button.disabled = true;
    const response = await fetch(`/api/orders/${encodeURIComponent(order.id)}/cancel`, { method: "POST" });
    if (response.ok) {
      statusElement.textContent = "canceled";
      form.remove();
    } else {
      button.disabled = false;
      statusElement.textContent = `${order.status} (cancellation failed, please try again)`;
    }
  });
}
```

## कब उपयोग करें

- पहले load पर सामग्री जल्दी दिखनी चाहिए, विशेष रूप से mobile networks और कम-श्रेणी devices पर।
- पृष्ठ व्यक्तिगत हैं या पहले से बनाने के लिए बहुत बार बदलते हैं, जैसे खाता पृष्ठ, search परिणाम, या inventory-निर्भर listings।
- search ranking, link previews, या JavaScript के बिना clients के लिए पहुँच मायने रखती है।
- एक पृष्ठ को जिस डेटा की ज़रूरत है वह आपके servers के पास रहता है, और इसे browser से fetch करने में कई round trips लगेंगे।
- आप server और client दोनों के लिए एक घटक मॉडल चाहते हैं, ताकि वही view प्रारंभिक HTML और बाद के अद्यतन render करे।

## कब उपयोग न करें

- सामग्री हर आगंतुक के लिए समान है और शायद ही कभी बदलती है। [स्टैटिक साइट जनरेशन](../स्टैटिक-साइट-जनरेशन/) इसे एक CDN से तेज़ और सस्ते में serve करता है।
- application एक login के पीछे रहता है, एक बार में घंटों उपयोग होता है, और पहले-load की गति कम मायने रखती है (आंतरिक dashboards, editors)। एक [ऐप शेल](../ऐप-शेल/) के साथ एक client-rendered app सरल है।
- आपके servers शिखर पर rendering load नहीं सोख सकते, और आपके पास rendered output के लिए कोई caching कहानी नहीं।
- पृष्ठ का अधिकांश interactive है, इसलिए hydration की लागत लगभग client rendering जितनी है और SSR मुख्य रूप से एक तेज़ लेकिन अनुत्तरदायी पहला paint जोड़ता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| तेज़ पहला contentful paint, scripts लोड होने के दौरान कोई ख़ाली पृष्ठ नहीं | प्रति अनुरोध server CPU और memory; क्षमता योजना चाहिए |
| सामग्री JavaScript के बिना indexable और preview करने योग्य है | जब तक आप stream न करें, time to first byte सबसे धीमी डेटा निर्भरता के साथ बढ़ता है |
| data fetching सर्विसों के क़रीब, समानांतर में होती है | hydration एक पृष्ठ को दृश्य फिर भी अनुत्तरदायी छोड़ सकता है |
| progressive enhancement के साथ काम करता है: forms और links scripts से पहले काम करते हैं | कोड को दो वातावरणों में चलना चाहिए; केवल-browser APIs को रक्षकों की ज़रूरत है |
| प्रति-अनुरोध rendering वैयक्तिकरण को स्वाभाविक रूप से संभालता है | व्यक्तिगत HTML को edge पर cache करना कठिन है |

केंद्रीय तनाव देखने की गति और करने की गति के बीच है। SSR पृष्ठ को जल्दी दृश्य बनाता है, और अपने universal रूप में यह फिर browser से इसे interactive बनाने के लिए वही घटक download और execute करने को कहता है। अगर hydration भारी है, तो आपने प्रतीक्षा को हटाने के बजाय स्थानांतरित किया है, और उपयोगकर्ता ऐसे बटन tap कर सकते हैं जो अभी उत्तर नहीं देते। streaming, selective hydration, और islands सभी उस अंतर को कम करने के लिए मौजूद हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **जब डेटा धीमा हो तो stream करें।** head को जल्दी flush करें ताकि browser CSS और fonts लोड करना शुरू करे जबकि server डेटा की प्रतीक्षा करता है। React का `renderToPipeableStream` और समान APIs suspense boundaries के साथ यह करते हैं।
- **hydration बेमेल से बचें।** server और client को समान markup उत्पन्न करना चाहिए। timestamps, यादृच्छिक IDs, locale और time zone स्वरूपण, और render कोड में `window` जाँचें बार-बार के कारण हैं।
- **state को सुरक्षित रूप से serialize करें।** script injection रोकने के लिए embedded JSON में `<` को escape करें, और कभी वह डेटा embed न करें जो उपयोगकर्ता को नहीं देखना चाहिए।
- **जो कर सकें cache करें।** [कैश-असाइड](../कैश-असाइड/) के साथ डेटा cache करें, छोटे जीवनकाल के साथ एक CDN पर अनाम पृष्ठ cache करें, और व्यक्तिगत responses को `private` चिह्नित करें।
- **data fetching पर बजट सेट करें।** हर upstream कॉल पर timeouts उपयोग करें ताकि एक धीमी सर्विस पूरे response को रोक न सके।
- **पहले बिना JavaScript के लिए डिज़ाइन करें।** server HTML में वास्तविक links और forms hydration को एक आवश्यकता के बजाय एक संवर्धन बनाते हैं; [प्रोग्रेसिव एन्हांसमेंट](../प्रोग्रेसिव-एन्हांसमेंट/) देखें।
- **वास्तविक devices पर मापें।** Largest Contentful Paint और Interaction to Next Paint को अलग से ट्रैक करें; SSR आमतौर पर पहले को सुधारता है और दूसरे को बिगाड़ सकता है।

## ज्ञात उपयोग

- नेक्स्ट.जेएस, Nuxt, SvelteKit, Remix, और Angular का server rendering समर्थन अपने-अपने frameworks के लिए hydration के साथ universal SSR प्रदान करते हैं।
- रिएक्ट streaming server rendering के लिए `renderToPipeableStream` और client hydration के लिए `hydrateRoot` प्रदान करता है।
- रूबी ऑन रेल्स, जैंगो, लारावेल, और एएसपी.नेट एमवीसी जैसे पारंपरिक सर्वर-रेंडर्ड फ़्रेमवर्क टेम्पलेट के साथ प्रति अनुरोध HTML रेंडर करते हैं।
- हॉटवायर (Turbo) और htmx JSON के बजाय server-rendered HTML टुकड़े fetch करके interactivity बनाते हैं।

## संबंधित पैटर्न

- [स्टैटिक साइट जनरेशन](../स्टैटिक-साइट-जनरेशन/): प्रति अनुरोध के बजाय build समय पर render करता है; सभी आगंतुकों द्वारा साझा सामग्री के लिए बेहतर चुनाव।
- [आइलैंड्स आर्किटेक्चर](../आइलैंड्स-आर्किटेक्चर/): server-rendered HTML रखता है और केवल interactive क्षेत्रों को hydrate करता है।
- [प्रोग्रेसिव एन्हांसमेंट](../प्रोग्रेसिव-एन्हांसमेंट/): वह डिज़ाइन सिद्धांत जो server HTML को scripts लोड होने से पहले उपयोगी बनाता है।
- [ऐप शेल](../ऐप-शेल/): client-rendered विकल्प जो एक UI frame cache करता है और बाद में सामग्री fetch करता है।
- [स्केलेटन स्क्रीन](../स्केलेटन-स्क्रीन/): एक placeholder जिसे streaming SSR डेटा लंबित रहने के दौरान flush कर सकता है।
- [बैकएंड्स फ़ॉर फ़्रंटएंड्स](../बैकएंड्स-फ़ॉर-फ़्रंटएंड्स/): एक SSR server अक्सर अपने पृष्ठों के लिए BFF के रूप में कार्य करता है।
- [कैश-असाइड](../कैश-असाइड/): upstream डेटा cache करके प्रति-अनुरोध rendering को तेज़ रखता है।
- [माइक्रो-फ़्रंटएंड](../माइक्रो-फ़्रंटएंड/): server पर रचे जा सकते हैं, हर टीम का टुकड़ा SSR द्वारा rendered।

## संदर्भ और आगे पढ़ने के लिए

- Jason Miller और Addy Osmani, “Rendering on the Web”, web.dev। <https://web.dev/articles/rendering-on-the-web>
- Lydia Hallie और Addy Osmani, “Server-side Rendering”, *Learning Patterns* में, patterns.dev।
- React दस्तावेज़ीकरण, “renderToPipeableStream”। <https://react.dev/reference/react-dom/server/renderToPipeableStream>
- React दस्तावेज़ीकरण, “hydrateRoot”। <https://react.dev/reference/react-dom/client/hydrateRoot>
- web.dev, “Largest Contentful Paint (LCP)”। <https://web.dev/articles/lcp>
- web.dev, “Interaction to Next Paint (INP)”। <https://web.dev/articles/inp>
- Wikipedia, “Hydration (web development)”। <https://en.wikipedia.org/wiki/Hydration_(web_development)>
- Wikipedia, “Server-side scripting”। <https://en.wikipedia.org/wiki/Server-side_scripting>
