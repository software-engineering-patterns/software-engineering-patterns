---
title: ब्लू-ग्रीन डिप्लॉयमेंट
slug: ब्लू-ग्रीन-डिप्लॉयमेंट
category: devops
kind: pattern
summary: दो एक जैसे production वातावरण चलाएँ, नया संस्करण निष्क्रिय वाले में deploy करें, और सारा traffic एक साथ इस पर switch करें, पुराने को तत्काल rollback के लिए तैयार रखते हुए।
aliases:
  - ब्लू-ग्रीन डिप्लॉयमेंट
  - नीला-हरा परिनियोजन
  - रेड-ब्लैक डिप्लॉयमेंट
  - Blue-Green Deployment
  - Blue/Green Release
  - Red-Black Deployment
tags:
  - deployment
  - release-engineering
  - zero-downtime
  - rollback
related:
  - कैनरी-रिलीज़
  - रोलिंग-डिप्लॉयमेंट
  - फ़ीचर-टॉगल
  - कंटीन्यूअस-डिलीवरी
  - अपरिवर्तनीय-इन्फ्रास्ट्रक्चर
  - हेल्थ-एंडपॉइंट-मॉनिटरिंग
  - डार्क-लॉन्च
  - डिप्लॉयमेंट-पाइपलाइन
---
# ब्लू-ग्रीन डिप्लॉयमेंट

## सारांश

Blue-green deployment दो production वातावरण रखता है जो जितना आप बना सकें उतने एक जैसे हैं। एक (मान लें blue) सारा live traffic serve करता है जबकि दूसरा (green) नई release पाता है, जगह पर परखा जाता है, और फिर एक अकेले router switch में सारा traffic संभाल लेता है। अगर कुछ ग़लत होता है, तो आप वापस switch करते हैं, और पुराना संस्करण अभी भी वहाँ है, गर्म और अछूता।

## अन्य नाम

ब्लू/ग्रीन रिलीज़ (Blue/Green Release)। Netflix ने अपने Spinnaker tooling में इसी विचार के लिए “red/black” नाम लोकप्रिय बनाया; कुछ टीमें “A/B environments” भी कहती हैं, जिसे [A/B टेस्टिंग](../a-b-टेस्टिंग/) से भ्रमित करना आसान है और इससे बचना सबसे अच्छा है।

## उद्देश्य

release के क्षण को एक धीमे, जगह पर upgrade के बजाय एक सस्ता, तेज़, पलटने योग्य routing बदलाव बनाएँ, ताकि आपको लगभग शून्य [downtime](https://en.wikipedia.org/wiki/Downtime) और एक rollback मिले जो एक redeploy के बजाय सेकंड लेता है।

## समस्या

एक online किराना सर्विस की कल्पना करें जो मंगलवार रात को deploy करती है। deploy script हर server पर order सर्विस रोकती है, नई files copy करती है, एक [schema migration](https://en.wikipedia.org/wiki/Schema_migration) चलाती है, और सर्विस फिर से शुरू करती है। दस मिनट तक ग्राहक त्रुटियाँ देखते हैं। फिर एक मंगलवार नए build में checkout कुल में एक bug है जो केवल वास्तविक carts के साथ दिखता है। टीम rollback करने का निर्णय लेती है, जिसका मतलब है वही धीमी प्रक्रिया उल्टी चलाना: रोकें, पुरानी files copy करें, शुरू करें। rollback में और पंद्रह मिनट लगते हैं, जिस दौरान आधे servers एक संस्करण चलाते हैं और आधे दूसरा, और कोई ठीक से निश्चित नहीं कि कौन सा।

यहाँ दो चीज़ें चोट पहुँचाती हैं। release स्वयं एक outage पैदा करती है, और release को जल्दी पलटा नहीं जा सकता। दोनों एक ही जड़ से आती हैं: नया संस्करण पुराने के ऊपर install होता है, उस जगह जहाँ ग्राहकों को serve किया जा रहा है। ऐसा कोई क्षण कभी नहीं होता जहाँ ग्राहकों के इस पर निर्भर होने से पहले नया संस्करण पूरी तरह चल रहा और सत्यापित हो, और switch के बाद कभी ऐसा क्षण नहीं जहाँ पुराना संस्करण अभी भी अक्षुण्ण हो।

## संदर्भ और प्रभावी कारक

- **उपयोगकर्ता सर्विस के चालू रहने की अपेक्षा करते हैं।** रात 2 बजे की रखरखाव खिड़कियाँ वैश्विक products के लिए तेज़ी से अस्वीकार्य हैं।
- **rollback गति rollback सुंदरता से अधिक मायने रखती है।** जब checkout टूटा है, हर मिनट पैसा खर्च करता है। “पिछला संस्करण redeploy करें” बहुत धीमा है।
- **production ही एकमात्र वास्तविक test है।** staging कभी पूरी तरह production विन्यास, डेटा, या network से मेल नहीं खाता, इसलिए आप ग्राहकों के आने से पहले वास्तविक वातावरण में नया build परखना चाहते हैं।
- **infrastructure में पैसा लगता है।** दो पूर्ण production वातावरण एक release के दौरान compute बिल लगभग दोगुना करते हैं, या स्थायी रूप से अगर आप दोनों चलाते रहें।
- **state आसानी से दोहराई नहीं जाती।** stateless application servers clone करना आसान है। डेटाबेस, caches, queues, और उपयोगकर्ता sessions दोनों वातावरणों द्वारा साझा हैं और एक साथ दोनों संस्करणों के साथ काम करने चाहिए।
- **मिश्रित संस्करण भ्रामक हैं।** एक जगह पर upgrade एक अवधि छोड़ता है जहाँ कुछ servers पुराना कोड चलाते हैं और कुछ नया; कई टीमें एक अकेला, atomic cutover पसंद करती हैं।

## समाधान

सिस्टम के stateless हिस्से के लिए दो पूर्ण वातावरण provision करें: application servers, workers, और उनका विन्यास। उनके सामने एक router रखें: एक [load balancer](https://en.wikipedia.org/wiki/Load_balancing_(computing)), एक [reverse proxy](https://en.wikipedia.org/wiki/Reverse_proxy), एक DNS record, या एक service mesh route। किसी भी क्षण ठीक एक वातावरण live है।

एक release ऐसे चलती है:

1. नया संस्करण निष्क्रिय वातावरण (green) में deploy करें। कोई ग्राहक traffic इस तक नहीं पहुँचता।
2. इसे गर्म करें और सत्यापित करें: health checks, smoke tests, शायद एक header द्वारा इस पर भेजे गए आंतरिक उपयोगकर्ता।
3. router switch करें ताकि सारा नया traffic green पर जाए। blue नए अनुरोध पाना बंद करता है और उड़ान में वालों को समाप्त करता है।
4. metrics देखें। अगर कुछ ग़लत है, तो router को वापस blue पर switch करें।
5. एक बार आश्वस्त होने पर, blue निष्क्रिय वातावरण और अगली release का लक्ष्य बन जाता है।

प्रतिभागी हैं:

- **Two environments**: परस्पर बदलने योग्य stacks, उन्हीं images और विन्यास से बने, केवल संस्करण में भिन्न।
- **Router**: अकेला switch जो तय करता है कि कौन सा वातावरण live है।
- **Cutover controller**: automation (आमतौर पर एक [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/) चरण) जो निष्क्रिय वातावरण सत्यापित करता है और router पलटता है।
- **Shared state**: डेटाबेस और दूसरे stores जिन्हें दोनों वातावरण उपयोग करते हैं, दोनों संस्करणों के साथ संगत रखे।

एक [रोलिंग डिप्लॉयमेंट](../रोलिंग-डिप्लॉयमेंट/) से मुख्य अंतर यह है कि नया संस्करण किसी ग्राहक के देखने से पहले पूर्ण और सत्यापित है, और switch एक साथ है। एक [कैनरी रिलीज़](../कैनरी-रिलीज़/) से मुख्य अंतर यह है कि blue-green एक चरण में 100 प्रतिशत traffic ले जाता है; एक canary पहले एक छोटा टुकड़ा ले जाता है और देखता है। कई टीमें उन्हें जोड़ती हैं: green पर deploy करें, वहाँ 5 प्रतिशत भेजें, फिर बाक़ी पलटें।

## संरचना

```mermaid
flowchart LR
    Users[Users] --> Router{Router}
    Router -- live --> Blue[Blue environment v1]
    Router -. idle .-> Green[Green environment v2]
    Pipeline[Cutover controller] -- deploy and verify --> Green
    Pipeline -- flip --> Router
    Blue --> DB[(Shared database)]
    Green --> DB
```

उपयोगकर्ता हमेशा router से बात करते हैं। cutover controller v2 को green पर deploy करता है जबकि blue traffic serve करता है, green को सीधे सत्यापित करता है (router को bypass करते हुए या एक निजी route उपयोग करते हुए), फिर router पलटता है। दोनों वातावरण एक ही डेटाबेस पढ़ते और लिखते हैं, यही कारण है कि schema बदलाव दोनों संस्करणों के साथ संगत होने चाहिए। पलटने के बाद, blue निष्क्रिय है और rollback लक्ष्य और बाद में अगला release लक्ष्य बन जाता है।

## उदाहरण

application पक्ष को दो चीज़ें चाहिए: एक readiness endpoint जो अपना संस्करण रिपोर्ट करे और गर्म होने तक traffic अस्वीकार करे, और graceful shutdown ताकि router के हटने पर उड़ान में अनुरोध समाप्त हों। cutover controller एक छोटा TypeScript program है जिसे एक pipeline चलाती है।

```typescript
import { createServer } from "node:http";

const version = process.env.APP_VERSION ?? "unknown";
const color = process.env.ENV_COLOR ?? "unknown"; // "blue" or "green"
let ready = false;
let draining = false;

async function warmUp(): Promise<void> {
  await loadPriceCatalogIntoCache(); // avoid cold-cache latency right after cutover
  await openDatabasePool();
  ready = true;
}

const server = createServer((req, res) => {
  if (req.url === "/healthz/ready") {
    const ok = ready && !draining;
    res.writeHead(ok ? 200 : 503, { "content-type": "application/json" });
    res.end(JSON.stringify({ version, color, ready: ok }));
    return;
  }
  handleOrderRequest(req, res);
});

process.on("SIGTERM", () => {
  draining = true; // router health checks now fail, so no new requests arrive
  server.close(() => process.exit(0)); // in-flight requests finish first
  setTimeout(() => process.exit(1), 30_000).unref();
});

server.listen(8080, () => void warmUp());

declare function loadPriceCatalogIntoCache(): Promise<void>;
declare function openDatabasePool(): Promise<void>;
declare function handleOrderRequest(req: unknown, res: unknown): void;
```

controller निष्क्रिय वातावरण सत्यापित करता है, router पलटता है, कुछ मिनटों के लिए त्रुटि दर देखता है, और अगर यह चढ़ती है तो स्वचालित रूप से वापस पलटता है।

```typescript
type Color = "blue" | "green";

interface Router {
  liveColor(): Promise<Color>;
  pointTo(color: Color): Promise<void>; // for example, swap a load balancer target group
}

interface Metrics {
  errorRate(color: Color, windowSeconds: number): Promise<number>; // 0..1
}

interface CutoverOptions {
  expectedVersion: string;
  baseUrl: Record<Color, string>; // private URLs that bypass the router
  smokeTests: Array<(baseUrl: string) => Promise<void>>;
  maxErrorRate: number;
  watchMinutes: number;
}

const other = (c: Color): Color => (c === "blue" ? "green" : "blue");
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function blueGreenCutover(router: Router, metrics: Metrics, opts: CutoverOptions): Promise<Color> {
  const live = await router.liveColor();
  const idle = other(live);
  const idleUrl = opts.baseUrl[idle];

  const health = await fetch(`${idleUrl}/healthz/ready`, { signal: AbortSignal.timeout(5_000) });
  const body = (await health.json()) as { version: string; ready: boolean };
  if (!health.ok || !body.ready || body.version !== opts.expectedVersion) {
    throw new Error(`${idle} is not ready with ${opts.expectedVersion} (reports ${body.version})`);
  }
  for (const test of opts.smokeTests) await test(idleUrl);

  await router.pointTo(idle);
  console.info(`cutover: ${live} -> ${idle} (${opts.expectedVersion})`);

  for (let minute = 0; minute < opts.watchMinutes; minute++) {
    await sleep(60_000);
    const rate = await metrics.errorRate(idle, 60);
    if (rate > opts.maxErrorRate) {
      await router.pointTo(live); // the old version is still running, so this is instant
      throw new Error(`rolled back to ${live}: error rate ${(rate * 100).toFixed(2)}%`);
    }
  }
  return idle;
}

// Usage in a pipeline step
const smokeTests = [
  async (url: string) => {
    const res = await fetch(`${url}/api/catalog/items?limit=1`);
    if (!res.ok) throw new Error(`catalog smoke test failed: ${res.status}`);
  },
  async (url: string) => {
    const res = await fetch(`${url}/api/carts/quote`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-synthetic": "true" },
      body: JSON.stringify({ items: [{ sku: "APPLE-1KG", quantity: 2 }] }),
    });
    if (!res.ok) throw new Error(`quote smoke test failed: ${res.status}`);
  },
];

declare const loadBalancerRouter: Router;
declare const prometheusMetrics: Metrics;

await blueGreenCutover(loadBalancerRouter, prometheusMetrics, {
  expectedVersion: "2026.12.11-3",
  baseUrl: { blue: "http://orders-blue.internal", green: "http://orders-green.internal" },
  smokeTests,
  maxErrorRate: 0.01,
  watchMinutes: 10,
});
```

`Router` के पीछे का infrastructure भिन्न होता है। एक cloud load balancer पर यह आमतौर पर एक listener नियम है जो target groups की अदला-बदली करता है। Kubernetes में यह एक Service हो सकती है जिसका label selector `color: blue` से `color: green` में बदलता है। DNS के साथ यह एक record बदलाव है, जो सबसे धीमा विकल्प है क्योंकि clients और resolvers record के time to live के लिए उत्तर cache करते हैं।

## कब उपयोग करें

- आपको लगभग शून्य downtime और सेकंडों में मापे गए rollback वाली releases चाहिए।
- आपकी application परत stateless है, या इसकी state साझा stores में रहती है जो एक साथ दो संस्करणों को serve कर सकते हैं।
- आप ग्राहकों के आने से पहले वास्तविक production वातावरण के विरुद्ध smoke tests चलाना चाहते हैं।
- आप मिश्रित संस्करणों की एक अवधि के बजाय एक साथ switch पसंद करते हैं, उदाहरण के लिए क्योंकि दो संस्करण एक protocol विवरण पर असहमत हैं जिसे आप संगत नहीं बना सकते।
- आप application परत की एक दूसरी प्रति वहन (या अस्थायी रूप से किराए पर) कर सकते हैं।

## कब उपयोग न करें

- जब एक schema या डेटा बदलाव पीछे की ओर संगत नहीं बनाया जा सकता। दोनों वातावरण डेटाबेस साझा करते हैं, इसलिए पुराने संस्करण को migration के बाद काम करते रहना होगा, वरना rollback एक कल्पना है।
- जब सिस्टम ज़्यादातर stateful है: बड़ी in-memory state, चिपचिपे लंबे जीवित connections, या स्थानीय disks जिन्हें जल्दी clone नहीं किया जा सकता।
- जब क्षमता दोगुनी करना अवहनीय है और उधार लेने के लिए कोई लचीली क्षमता नहीं। एक [रोलिंग डिप्लॉयमेंट](../रोलिंग-डिप्लॉयमेंट/) थोड़ी अतिरिक्त क्षमता के साथ जगह पर upgrade करता है।
- जब आपको एक ख़राब release के विस्फोट दायरे को उपयोगकर्ताओं के एक छोटे हिस्से तक सीमित करना है। blue-green सबको एक साथ उजागर करता है; एक [कैनरी रिलीज़](../कैनरी-रिलीज़/) उपयोग करें।
- जब जोखिम एक सुविधा में है, binary में नहीं। एक सुविधा को चालू और बंद करना एक [फ़ीचर टॉगल](../फ़ीचर-टॉगल/) का काम है, बिना किसी वातावरण switch के।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| लगभग शून्य downtime cutover | releases के दौरान दोगुना तक infrastructure |
| rollback एक router पलट है, एक redeploy नहीं | डेटाबेस और दूसरी साझा state को दोनों संस्करणों का समर्थन करना चाहिए |
| उपयोगकर्ताओं के आने से पहले नया संस्करण production में सत्यापित होता है | अगर सत्यापन इसे चूकता है तो हर उपयोगकर्ता एक साथ एक ख़राब release से टकराता है |
| उपयोगकर्ताओं को serve करते मिश्रित संस्करणों की कोई अवधि नहीं | लंबे जीवित connections और sessions को drain या migrate करना होगा |
| सरल मानसिक मॉडल: एक switch, दो states | हर बार फिर से न बनाने पर निष्क्रिय वातावरण live से भटक सकता है |

केंद्रीय तनाव rollback की गति और उजागर होने के दायरे के बीच है। blue-green आपको सबसे तेज़ संभव undo देता है, लेकिन switch सभी उपयोगकर्ताओं को एक साथ नए संस्करण के सामने उजागर करता है, इसलिए smoke tests द्वारा चूका एक दोष किसी के ध्यान देने तक सबको प्रभावित करता है। उत्तर आमतौर पर ध्यान देने का समय घटाना है: पलटने के बाद स्वचालित metric निगरानी, जैसा उदाहरण में, और अधिक-जोखिम सिस्टमों में पूर्ण switch से पहले green पर एक संक्षिप्त canary चरण।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **डेटाबेस को अलग से संभालें।** expand-and-contract दृष्टिकोण उपयोग करें जिसे Danilo Sato [parallel change](https://martinfowler.com/bliki/ParallelChange.html) कहते हैं: पहले नए columns और tables जोड़ें, दोनों आकारों के साथ काम करने वाला कोड deploy करें, पलटें, और पुरानी संरचनाएँ केवल एक बाद की release में हटाएँ जब rollback की और ज़रूरत न हो।
- **connections drain करें।** पलटने के बाद, पुराने वातावरण को अपनी readiness जाँच विफल करनी चाहिए, नए connections स्वीकार करना बंद करना चाहिए, और उड़ान में काम समाप्त करना चाहिए। WebSockets और long polls को एक स्पष्ट reconnect रणनीति चाहिए।
- **निष्क्रिय वातावरण को सड़ने न दें।** हर release के लिए इसे उन्हीं images से फिर से बनाएँ ([अपरिवर्तनीय इन्फ्रास्ट्रक्चर](../अपरिवर्तनीय-इन्फ्रास्ट्रक्चर/) देखें)। manual बदलावों के साथ एक महीने निष्क्रिय बैठा वातावरण एक सुरक्षित rollback लक्ष्य नहीं।
- **sessions को वातावरणों के बाहर रखें।** sessions को एक साझा store या हस्ताक्षरित tokens में संग्रहीत करें; वरना पलट सबको log out कर देता है।
- **पृष्ठभूमि workers पर ध्यान दें।** दोनों वातावरणों में queue consumers ख़ुशी से एक ही queue process करेंगे। या तो पलटने तक निष्क्रिय वातावरण के workers रोकें, या सुनिश्चित करें कि दोनों संस्करण messages को एक ही तरह संभालते हैं।
- **जब कर सकें तो switch के लिए DNS से बचें।** time to live अनदेखा करने वाले clients मिनटों या घंटों तक पुराने वातावरण से टकराते रहते हैं।
- **rollback पथ परखें।** एक staging पूर्वाभ्यास में आगे-पीछे पलटें; एक rollback जिसका कभी अभ्यास नहीं हुआ ठीक तब विफल होता है जब आपको इसकी ज़रूरत होती है।

## ज्ञात उपयोग

- एडब्ल्यूएस blue/green deployments पर एक whitepaper प्रकाशित करता है, और AWS CodeDeploy और Elastic Beanstalk blue/green deployment प्रकारों का समर्थन करते हैं।
- एज़्योर ऐप सर्विस deployment slots आपको एक staging slot में deploy करने और इसे production के साथ swap करने देते हैं।
- स्पिनेकर की “red/black” deployment रणनीति cloud server groups के लिए पैटर्न लागू करती है।
- आर्गो रोलआउट्स preview और active Services के साथ Kubernetes के लिए एक blue-green रणनीति प्रदान करता है।
- क्लाउड फ़ाउंड्री दस्तावेज़ीकरण दो applications के बीच route mapping का उपयोग करते हुए blue-green deployment का वर्णन करता है।

## संबंधित पैटर्न

- [कैनरी रिलीज़](../कैनरी-रिलीज़/): एक साथ सब के बजाय पहले traffic का एक छोटा हिस्सा ले जाता है; अक्सर blue-green के साथ जोड़ा।
- [रोलिंग डिप्लॉयमेंट](../रोलिंग-डिप्लॉयमेंट/): instances को जगह पर, batch दर batch, कम अतिरिक्त क्षमता और धीमे rollback के साथ बदलता है।
- [फ़ीचर टॉगल](../फ़ीचर-टॉगल/): एक सुविधा release करने को कोड deploy करने से अलग करता है; blue-green कोड deploy करने को इसे उजागर करने से अलग करता है।
- [डार्क लॉन्च](../डार्क-लॉन्च/): उपयोगकर्ताओं के परिणाम देखे बिना production में नए कोड पथों का अभ्यास कराता है।
- [अपरिवर्तनीय इन्फ्रास्ट्रक्चर](../अपरिवर्तनीय-इन्फ्रास्ट्रक्चर/): हर वातावरण को एक ताज़ा, reproducible build बनाता है, जो blue और green को वास्तव में एक जैसा रखता है।
- [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/): वह readiness संकेत देता है जिस पर cutover निर्भर है।
- [कंटीन्यूअस डिलीवरी](../कंटीन्यूअस-डिलीवरी/): वह प्रथा जिसमें blue-green को एक मुख्य release तकनीक के रूप में वर्णित किया गया।
- [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/): cutover और rollback automation की मेज़बानी करती है।

## संदर्भ और आगे पढ़ने के लिए

- Jez Humble और David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010। applications को deploy और release करने की इसकी चर्चा ने पैटर्न को एक व्यापक दर्शक वर्ग से परिचित कराया। <https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Martin Fowler, “BlueGreenDeployment”, martinfowler.com, 2010। <https://martinfowler.com/bliki/BlueGreenDeployment.html>
- Danilo Sato, “ParallelChange”, martinfowler.com, 2014। <https://martinfowler.com/bliki/ParallelChange.html>
- Amazon Web Services, “Blue/Green Deployments on AWS”, AWS whitepaper। <https://docs.aws.amazon.com/whitepapers/latest/blue-green-deployments/welcome.html>
- Microsoft, “Set up staging environments in Azure App Service”। <https://learn.microsoft.com/en-us/azure/app-service/deploy-staging-slots>
- Argo Rollouts दस्तावेज़ीकरण। <https://argo-rollouts.readthedocs.io/en/stable/>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, दूसरा संस्करण, Pragmatic Bookshelf, 2018। शून्य-downtime deployment और schema संगतता पर चर्चा करती है। <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Wikipedia, “Blue–green deployment”। <https://en.wikipedia.org/wiki/Blue-green_deployment>
