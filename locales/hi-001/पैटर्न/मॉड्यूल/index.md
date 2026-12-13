---
title: मॉड्यूल
slug: मॉड्यूल
category: object-oriented-design
kind: pattern
summary: संबंधित स्टेट और फ़ंक्शन को एक नामित इकाई के पीछे समूहित करें जो एक छोटा पब्लिक API उजागर करती है और बाकी सब private रखती है।
aliases:
  - मॉड्यूल पैटर्न
  - रिवीलिंग मॉड्यूल
  - Module Pattern
  - Revealing Module
tags:
  - javascript
  - encapsulation
  - information-hiding
  - code-organization
related:
  - सूचना-छिपाना
  - सिंगलटन
  - फ़साड
  - डिपेंडेंसी-इंजेक्शन
  - हाई-कोहेज़न
  - लो-कपलिंग
  - मॉड्यूल-ddd
  - सेपरेटेड-इंटरफ़ेस
---
# मॉड्यूल

## सारांश

एक मॉड्यूल संबंधित स्टेट और व्यवहार को एक इकाई में बाँधता है, उस इकाई को एक नाम देता है, और स्पष्ट रूप से तय करता है कि प्रोग्राम का बाकी हिस्सा कौन-से भाग छू सकता है। जो कुछ एक्सपोर्ट नहीं होता वह private रहता है, इसलिए कॉलर कार्यान्वयन विवरणों के बजाय एक छोटी, सोची-समझी सतह पर निर्भर होते हैं। JavaScript में यह पैटर्न एक क्लोज़र तरकीब (एक तुरंत कॉल किया गया फ़ंक्शन जो एक ऑब्जेक्ट लौटाता है) के रूप में शुरू हुआ; आज ECMAScript मॉड्यूल आपको वही चीज़ एक भाषा फ़ीचर के रूप में देते हैं, और डिज़ाइन प्रश्न वही हैं।

## अन्य नाम

मॉड्यूल पैटर्न (Module Pattern); रिवीलिंग मॉड्यूल (Revealing Module, Christian Heilmann द्वारा लोकप्रिय एक रूप, जहाँ सभी फ़ंक्शन private रूप से परिभाषित होते हैं और लौटाया गया ऑब्जेक्ट केवल पब्लिक नामों को उनसे मैप करता है)।

## उद्देश्य

कार्यक्षमता के एक सुसंगत टुकड़े को उसके पब्लिक इंटरफ़ेस और उसके private कार्यान्वयन के बीच एक स्पष्ट सीमा के साथ एक अकेला, नामित घर देना, ताकि वह अपने कॉलर को तोड़े बिना और ग्लोबल स्कोप को प्रदूषित किए बिना आंतरिक रूप से बदल सके।

## समस्या

एक इन्वेंटरी डैशबोर्ड के फ़्रंट एंड की कल्पना करें जो आपकी टीम द्वारा कोई संरचना अपनाने से पहले लिखा गया था। `stock.js` नाम की एक फ़ाइल एक ग्लोबल `cache` ऑब्जेक्ट, एक ग्लोबल `lastSync` टाइमस्टैम्प और एक दर्जन फ़ंक्शन घोषित करती है: `loadStock`, `reserve`, `release`, `formatQuantity`, `syncWithWarehouse`। किसी और द्वारा लिखी एक दूसरी फ़ाइल भी प्रोडक्ट इमेज के लिए एक ग्लोबल `cache` घोषित करती है। स्क्रिप्ट क्रम के आधार पर, एक चुपचाप दूसरे को ओवरराइट कर देता है, और स्टॉक व्यू इमेज URL को मात्राओं के रूप में रेंडर करने लगता है।

नाम टकराव के बिना भी, रिपोर्टिंग पेज को एक प्रदर्शन गड़बड़ी को “ठीक” करने के लिए सीधे `cache["SKU-1"] = 0` लिखने से कुछ नहीं रोकता। अब कैश वेयरहाउस से असहमत है, आरक्षण कल्पना से गणना किए जाते हैं, और जब आप कैश को समाप्ति वाले एक `Map` में बदलने की कोशिश करते हैं, तो आप चार दूसरी फ़ाइलें खोजते हैं जो उसके आंतरिक हिस्सों में दख़ल देती हैं। हर फ़ंक्शन प्रभावी रूप से पब्लिक है, इसलिए हर फ़ंक्शन एक ऐसे निहित अनुबंध का हिस्सा है जिस पर आप कभी सहमत नहीं हुए।

आपको यह कहने का एक तरीका चाहिए कि “यह स्टॉक कंपोनेंट है, ये तीन फ़ंक्शन इसका उपयोग करने का तरीका हैं, और बाकी सब मेरा है”। वह सीमा ही [सूचना छिपाना](https://en.wikipedia.org/wiki/Information_hiding) है, और Module पैटर्न कोड में इसकी सबसे सीधी अभिव्यक्ति है।

## संदर्भ और प्रभावी कारक

- **साझा नेमस्पेस टकराते हैं।** एक अकेले ग्लोबल स्कोप (ब्राउज़र स्क्रिप्ट, एक बड़ी अकेली फ़ाइल, एक प्लगइन होस्ट) में, कोड के दो टुकड़े एक ही नाम चुन सकते हैं।
- **कॉलर जो कुछ भी पहुँच सकते हैं उससे चिपक जाते हैं।** अगर आंतरिक स्टेट पहुँच योग्य है, तो कोई उसे पढ़ेगा या लिखेगा, और आप उन्हें खोजे बिना उसे बदल नहीं सकते।
- **संबंधित चीज़ें साथ होनी चाहिए।** जो फ़ंक्शन स्टेट साझा करते हैं और एक ही कारणों से बदलते हैं, उन्हें साथ-साथ समझना आसान है, जो [हाई कोहेज़न](../हाई-कोहेज़न/) है।
- **छोटी पब्लिक सतहें स्थिर रखने में सस्ती हैं।** हर एक्सपोर्ट किया गया नाम एक वादा है; कम वादों का मतलब रीफ़ैक्टर करने की अधिक स्वतंत्रता है।
- **मॉड्यूल-स्तरीय स्टेट प्रभावी रूप से एक सिंगलटन है।** एक मॉड्यूल प्रति प्रोग्राम (प्रति realm) एक बार मूल्यांकित होता है, इसलिए वह जो भी स्टेट रखता है वह हर इम्पोर्टर द्वारा साझा होती है, जो सुविधाजनक है और छिपी कपलिंग और टेस्ट प्रदूषण का स्रोत भी।
- **टेस्ट को सीमाएँ चाहिए।** एक पूरी तरह बंद मॉड्यूल को अलग से टेस्ट करना कठिन है जब तक आप उसकी निर्भरताओं को पास किए जाने के लिए डिज़ाइन न करें।

## समाधान

एक ऐसा स्कोप बनाएँ जिसे केवल मॉड्यूल का अपना कोड देख सके, उसके भीतर मॉड्यूल की स्टेट और हेल्पर परिभाषित करें, और बाहरी दुनिया को एक अकेला ऑब्जेक्ट (या नामित एक्सपोर्ट का एक समूह) सौंपें जिसमें केवल वही हो जिसका उपयोग कॉलर के लिए है।

ऐतिहासिक रूप से, JavaScript में कोई मॉड्यूल स्कोप नहीं था, इसलिए पैटर्न एक [तुरंत कॉल किए गए फ़ंक्शन एक्सप्रेशन](https://en.wikipedia.org/wiki/Immediately_invoked_function_expression) (IIFE) के भीतर एक [क्लोज़र](https://en.wikipedia.org/wiki/Closure_(computer_programming)) का उपयोग करता था:

```typescript
const StockModule = (() => {
  const cache = new Map<string, number>(); // private
  function load(sku: string): number { return cache.get(sku) ?? 0; }
  return { load }; // public
})();
```

ES2015 से, हर फ़ाइल एक मॉड्यूल है: शीर्ष-स्तरीय घोषणाएँ एक्सपोर्ट न होने तक private हैं, और मॉड्यूल एक बार मूल्यांकित होता है चाहे कितनी भी फ़ाइलें उसे इम्पोर्ट करें। प्रतिभागी हैं:

- **मॉड्यूल**: स्वयं इकाई, एक नाम (एक वेरिएबल, एक फ़ाइल पाथ, या एक पैकेज नाम) और एक private स्कोप के साथ।
- **private सदस्य**: केवल मॉड्यूल के भीतर दिखने वाली स्टेट और हेल्पर फ़ंक्शन।
- **पब्लिक इंटरफ़ेस**: एक्सपोर्ट किए गए फ़ंक्शन, टाइप और वैल्यू; केवल वही चीज़ें जिनका कॉलर उपयोग कर सकते हैं।
- **क्लाइंट**: वह कोड जो मॉड्यूल को इम्पोर्ट या रेफ़र करता है और केवल उसके पब्लिक इंटरफ़ेस का उपयोग करता है।
- **निर्भरताएँ**: दूसरे मॉड्यूल जिन्हें मॉड्यूल इम्पोर्ट करता है, आदर्श रूप से कम और एक दिशा में इशारा करते हुए, जो [लो कपलिंग](../लो-कपलिंग/) बनाए रखता है।

एक अच्छा मॉड्यूल इस बात से परिभाषित होता है कि वह क्या छिपाता है, जैसा David Parnas ने 1972 में तर्क दिया: बदलने की संभावना वाले हर डिज़ाइन निर्णय (एक डेटा फ़ॉर्मेट, एक कैशिंग नीति, एक बाहरी API) को ठीक एक मॉड्यूल के भीतर रखें।

## संरचना

```mermaid
classDiagram
    class StockModule {
        <<module>>
        -cache: Map
        -inFlight: Map
        -lastSyncAt: number
        -fetchLevels(skus)
        -isStale(sku)
        +getAvailable(sku) Promise~number~
        +reserve(sku, qty) Promise~Reservation~
        +onLowStock(listener) Unsubscribe
    }
    class InventoryPage {
    }
    class CheckoutPage {
    }
    class WarehouseClient {
        <<module>>
        +fetchLevels(skus)
    }
    InventoryPage ..> StockModule : imports public API
    CheckoutPage ..> StockModule : imports public API
    StockModule ..> WarehouseClient : imports
```

दोनों पेज स्टॉक मॉड्यूल इम्पोर्ट करते हैं और केवल `getAvailable`, `reserve` और `onLowStock` देखते हैं। कैश, चल रही रिक्वेस्ट का मैप और बासीपन नियम private हैं, इसलिए मॉड्यूल किसी भी पेज के ध्यान दिए बिना पोलिंग से सर्वर-सेंट इवेंट पर, या एक `Map` से IndexedDB पर स्विच कर सकता है। बदले में मॉड्यूल एक वेयरहाउस क्लाइंट पर उस क्लाइंट के अपने पब्लिक इंटरफ़ेस के ज़रिए निर्भर है।

## उदाहरण

यह रहा एक आधुनिक TypeScript ES मॉड्यूल के रूप में स्टॉक मॉड्यूल। ध्यान दें कि क्या एक्सपोर्ट नहीं हुआ: कैश, समवर्ती रिक्वेस्ट का डी-डुप्लिकेशन, बासीपन नीति, और लिसनर सूची।

```typescript
// stock.ts
import { fetchStockLevels, postReservation } from "./warehouse-client.js";

export interface Reservation {
  id: string;
  sku: string;
  quantity: number;
  expiresAt: Date;
}

export type LowStockListener = (sku: string, available: number) => void;

const STALE_AFTER_MS = 30_000;
const LOW_STOCK_THRESHOLD = 5;

interface CacheEntry { available: number; fetchedAt: number }

const cache = new Map<string, CacheEntry>();
const inFlight = new Map<string, Promise<number>>();
const listeners = new Set<LowStockListener>();

function isStale(entry: CacheEntry | undefined): boolean {
  return !entry || Date.now() - entry.fetchedAt > STALE_AFTER_MS;
}

function store(sku: string, available: number): void {
  cache.set(sku, { available, fetchedAt: Date.now() });
  if (available <= LOW_STOCK_THRESHOLD) {
    for (const listener of listeners) listener(sku, available);
  }
}

async function refresh(sku: string): Promise<number> {
  const pending = inFlight.get(sku);
  if (pending) return pending; // collapse concurrent lookups into one request

  const request = fetchStockLevels([sku])
    .then((levels) => {
      const available = levels[sku] ?? 0;
      store(sku, available);
      return available;
    })
    .finally(() => inFlight.delete(sku));

  inFlight.set(sku, request);
  return request;
}

export async function getAvailable(sku: string): Promise<number> {
  const entry = cache.get(sku);
  return isStale(entry) ? refresh(sku) : entry!.available;
}

export async function reserve(sku: string, quantity: number): Promise<Reservation> {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new RangeError("quantity must be a positive integer");
  }
  const reservation = await postReservation({ sku, quantity });
  const current = cache.get(sku);
  if (current) store(sku, current.available - quantity);
  return { ...reservation, expiresAt: new Date(reservation.expiresAt) };
}

export function onLowStock(listener: LowStockListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
```

क्लाइंट केवल वही इम्पोर्ट करते हैं जो उन्हें चाहिए, और कंपाइलर आंतरिक हिस्सों तक पहुँचने के किसी भी प्रयास को अस्वीकार करता है:

```typescript
// checkout-page.ts
import { getAvailable, reserve, onLowStock } from "./stock.js";

const stopWatching = onLowStock((sku, available) => {
  showBanner(`${sku} is almost gone: only ${available} left`);
});

async function addToCart(sku: string, quantity: number): Promise<void> {
  const available = await getAvailable(sku);
  if (available < quantity) {
    showBanner(`Sorry, only ${available} in stock`);
    return;
  }
  const reservation = await reserve(sku, quantity);
  cart.add({ sku, quantity, reservationId: reservation.id });
}

// import { cache } from "./stock.js";
// error TS2459: Module '"./stock.js"' declares 'cache' locally, but it is not exported.

declare function showBanner(message: string): void;
declare const cart: { add(line: { sku: string; quantity: number; reservationId: string }): void };
```

मॉड्यूल-स्तरीय स्टेट हर इम्पोर्टर द्वारा साझा होती है, जो एक कैश के लिए ठीक सही है और उन टेस्ट के लिए ठीक गलत जिन्हें एक ताज़ा कैश चाहिए। जब आपको कई स्वतंत्र इंस्टेंस चाहिए, या आप वेयरहाउस क्लाइंट इंजेक्ट करना चाहते हैं, तो मॉड्यूल को एक फ़ैक्टरी में बदलें जो एक क्लोज़र से वही पब्लिक आकार लौटाती है:

```typescript
// stock-factory.ts
export interface WarehouseClient {
  fetchStockLevels(skus: string[]): Promise<Record<string, number>>;
}

export interface StockService {
  getAvailable(sku: string): Promise<number>;
}

export function createStockService(warehouse: WarehouseClient, staleAfterMs = 30_000): StockService {
  const cache = new Map<string, { available: number; fetchedAt: number }>();

  return {
    async getAvailable(sku) {
      const hit = cache.get(sku);
      if (hit && Date.now() - hit.fetchedAt <= staleAfterMs) return hit.available;
      const levels = await warehouse.fetchStockLevels([sku]);
      const available = levels[sku] ?? 0;
      cache.set(sku, { available, fetchedAt: Date.now() });
      return available;
    },
  };
}

// In a test: a fresh instance with a fake dependency, no network, no shared state.
const service = createStockService({ fetchStockLevels: async () => ({ "SKU-42": 7 }) });
console.log(await service.getAvailable("SKU-42")); // 7
```

फ़ैक्टरी रूप पास की गई निर्भरताओं वाला रिवीलिंग मॉड्यूल पैटर्न है, जो सादा [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/) है।

## कब उपयोग करें

- आपके पास फ़ंक्शन और स्टेट का एक समूह है जो साथ बदलते हैं और आप उन्हें कोड के बाकी हिस्से के सामने एक नामित चीज़ के रूप में प्रस्तुत करना चाहते हैं।
- आंतरिक विवरण (एक कैश, एक डेटा फ़ॉर्मेट, एक रीट्राई नीति, एक तीसरे पक्ष का क्लाइंट) बदलने की संभावना है और आप उन्हें बदलने के लिए ठीक एक जगह चाहते हैं।
- कोड एक ग्लोबल स्कोप साझा करता है (पारंपरिक ब्राउज़र स्क्रिप्ट, एम्बेडेड स्क्रिप्टिंग होस्ट, userscript) और आपको नाम टकराव से बचना है।
- आप चाहते हैं कि भाषा या बंडलर सीमाएँ लागू करे: बिना एक्सपोर्ट के नाम इम्पोर्ट नहीं किए जा सकते, और अप्रयुक्त एक्सपोर्ट tree-shake किए जा सकते हैं।
- आपको एक प्रति-प्रोग्राम सर्विस चाहिए, जैसे एक कॉन्फ़िगरेशन रीडर या एक मेट्रिक्स रजिस्ट्री, और एक मॉड्यूल का स्वाभाविक एकल मूल्यांकन एक [सिंगलटन](../सिंगलटन/) क्लास से सरल है।

## कब उपयोग न करें

- आपको अपनी स्टेट वाले कई स्वतंत्र इंस्टेंस चाहिए। मॉड्यूल-स्तरीय वेरिएबल के बजाय एक क्लास या एक फ़ैक्टरी फ़ंक्शन का उपयोग करें।
- मॉड्यूल परिवर्तनशील स्टेट रखेगा जिसे टेस्ट को मामलों के बीच रीसेट करना पड़ेगा। इंजेक्ट की गई निर्भरताओं वाली एक फ़ैक्टरी को प्राथमिकता दें, या मॉड्यूल को स्टेटलेस रखें।
- आप एक डोमेन मॉडल में सीमाएँ खींच रहे हैं। वह डोमेन-ड्रिवन डिज़ाइन [मॉड्यूल (DDD)](../मॉड्यूल-ddd/) है, डोमेन अवधारणाओं का एक वैचारिक समूह, जो कई कोड मॉड्यूल में फैल सकता है।
- “मॉड्यूल” असंबंधित हेल्पर की एक खिचड़ी (`utils.ts`) होगा। असंबंधित कोड के चारों ओर एक मॉड्यूल सीमा आपको एक नाम देती है और कोई संसक्ति नहीं।
- आप ऐसे कोड में एक IIFE की ओर बढ़ रहे हैं जो पहले से ES मॉड्यूल या CommonJS के रूप में चलता है। फ़ाइल पहले से एक मॉड्यूल है; रैपर नेस्टिंग जोड़ता है और कुछ नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| स्पष्ट पब्लिक सतह; आंतरिक हिस्से स्वतंत्र रूप से बदल सकते हैं | private सदस्यों को बाहर से पैच या विस्तारित नहीं किया जा सकता, तब भी जब आप चाहें |
| कोई ग्लोबल नाम टकराव नहीं | मॉड्यूल-स्तरीय स्टेट सभी इम्पोर्टर द्वारा साझा होती है, एक छिपे सिंगलटन की तरह |
| संसक्ति को प्रोत्साहित करता है: संबंधित कोड एक जगह रहता है | हार्ड-वायर्ड इम्पोर्ट टेस्ट में प्रतिस्थापन को फ़ैक्टरी या मॉड्यूल मॉकिंग के बिना अटपटा बनाते हैं |
| टूलिंग सीमाएँ लागू करती है और अप्रयुक्त एक्सपोर्ट हटाती है | बहुत अधिक छोटे मॉड्यूल एक विचार को कई फ़ाइलों में बिखेर देते हैं |
| मूल्यांकन एक बार होता है, जो साझा रिसोर्स रखने का एक सस्ता तरीका है | मॉड्यूल के बीच चक्रीय इम्पोर्ट आधे-इनिशियलाइज़ बाइंडिंग उजागर कर सकते हैं |

केंद्रीय तनाव एनकैप्सुलेशन और लचीलेपन के बीच है। एक मॉड्यूल जितना अधिक छिपाता है, आप उसे उतनी ही स्वतंत्रता से बदल सकते हैं, और उसके कॉलर उसे उन ज़रूरतों के अनुसार उतना ही कम ढाल सकते हैं जिनका आपने अनुमान नहीं लगाया। पब्लिक इंटरफ़ेस को छोटा और सोचा-समझा रखें, हर कॉलर या हर टेस्ट के अनुसार बदलने वाली स्टेट को एक फ़ैक्टरी के पीछे रखें, और हर एक्सपोर्ट को एक प्रतिबद्धता मानें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **IIFE के बजाय ES मॉड्यूल को प्राथमिकता दें।** TypeScript और आधुनिक JavaScript में, एक फ़ाइल एक मॉड्यूल है। IIFE रूप का उपयोग केवल उन वातावरणों में करें जो सादी स्क्रिप्ट चलाते हैं।
- **टाइप और फ़ंक्शन एक्सपोर्ट करें, परिवर्तनशील स्टेट नहीं।** ES मॉड्यूल एक्सपोर्ट लाइव बाइंडिंग हैं, लेकिन इम्पोर्टर उन्हें फिर से असाइन नहीं कर सकते। ऐसे फ़ंक्शन एक्सपोर्ट करें जो स्टेट पढ़ते और बदलते हैं, स्वयं स्टेट कभी नहीं।
- **चक्रीय इम्पोर्ट से सावधान रहें।** मॉड्यूल के बीच एक चक्र एक मॉड्यूल को दूसरे के अपनी बाइंडिंग इनिशियलाइज़ करने से पहले चलने दे सकता है, जिससे स्टार्टअप पर `ReferenceError` या `undefined` होता है। एक तीसरे मॉड्यूल या एक [सेपरेटेड इंटरफ़ेस](../सेपरेटेड-इंटरफ़ेस/) से चक्र तोड़ें।
- **बैरल फ़ाइल (`index.ts`) का जानबूझकर उपयोग करें।** एक पैकेज के पब्लिक API को एक फ़ाइल से फिर से एक्सपोर्ट करना सीमा को दृश्य बनाता है, लेकिन सब कुछ फिर से एक्सपोर्ट करने वाले बैरल उद्देश्य को विफल करते हैं और बंडलर को धीमा कर सकते हैं।
- **पैकेज स्तर पर सीमाएँ लागू करें।** `package.json` में `exports` फ़ील्ड सीमित करता है कि बाहरी लोग कौन-सी फ़ाइलें इम्पोर्ट कर सकते हैं, आंतरिक फ़ाइलों को वास्तव में private बनाते हुए।
- **साइड इफ़ेक्ट को मॉड्यूल मूल्यांकन से बाहर रखें।** इम्पोर्ट होते ही कनेक्शन खोलने या फ़ाइलें पढ़ने वाला मॉड्यूल टेस्ट करने में कठिन है और स्टार्टअप को धीमा करता है। इसके बजाय एक `init` फ़ंक्शन या एक फ़ैक्टरी एक्सपोर्ट करें।
- **पब्लिक API के ज़रिए टेस्ट करें।** अगर आपको कुछ “टेस्ट के लिए” एक्सपोर्ट करना पड़े, तो यह आमतौर पर एक संकेत है कि मॉड्यूल एक निर्भरता पास किए जाने की माँग करता है।

## ज्ञात उपयोग

- ECMAScript मॉड्यूल (`import` और `export`), ES2015 में मानकीकृत और ब्राउज़र और Node.js द्वारा मूल रूप से सपोर्ट किए गए।
- Node.js में CommonJS (`module.exports` और `require`), जहाँ लोडर हर फ़ाइल को एक फ़ंक्शन स्कोप में लपेटता है।
- jQuery और 2000 के दशक के अंत की कई लाइब्रेरी एक IIFE के रूप में आती थीं जो ग्लोबल ऑब्जेक्ट से एक नाम जोड़ता था।
- RequireJS जैसे Asynchronous Module Definition (AMD) लोडर ने मूल मॉड्यूल मौजूद होने से पहले ब्राउज़र के लिए पैटर्न को औपचारिक बनाया।
- Python मॉड्यूल, Go पैकेज और Rust मॉड्यूल भाषा स्तर पर वही पब्लिक-बनाम-private सीमा देते हैं।

## संबंधित पैटर्न

- [सूचना छिपाना](../सूचना-छिपाना/): वह सिद्धांत जिसे Module पैटर्न लागू करता है; एक मॉड्यूल एक डिज़ाइन निर्णय छिपाने के लिए मौजूद है।
- [सिंगलटन](../सिंगलटन/): स्टेट वाला एक मॉड्यूल वास्तव में एक सिंगलटन है, आमतौर पर स्टैटिक इंस्टेंस वाली क्लास से सरल।
- [फ़साड](../फ़साड/): एक मॉड्यूल का पब्लिक API अक्सर कई आंतरिक हेल्पर या सबमॉड्यूल पर एक फ़साड का काम करता है।
- [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/): एक मॉड्यूल का फ़ैक्टरी रूप अपनी निर्भरताएँ पैरामीटर के रूप में लेता है, जो उसे टेस्ट योग्य बनाता है।
- [हाई कोहेज़न](../हाई-कोहेज़न/) और [लो कपलिंग](../लो-कपलिंग/): वे गुण जो बताते हैं कि मॉड्यूल सीमाएँ कहाँ खींचनी हैं।
- [मॉड्यूल (DDD)](../मॉड्यूल-ddd/): सर्वव्यापी भाषा में नामित डोमेन अवधारणाओं का एक समूह; भावना में संबंधित, उद्देश्य में अलग।
- [सेपरेटेड इंटरफ़ेस](../सेपरेटेड-इंटरफ़ेस/): एक इंटरफ़ेस को एक मॉड्यूल में और उसके कार्यान्वयन को दूसरे में रखता है, निर्भरता चक्र तोड़ते हुए।

## संदर्भ और आगे पढ़ने के लिए

- Addy Osmani, *Learning JavaScript Design Patterns*, O'Reilly Media, 2012; दूसरा संस्करण, 2023। Module और Revealing Module पैटर्न और ES मॉड्यूल की ओर उनके बदलाव को कवर करती है।
- David L. Parnas, “On the Criteria To Be Used in Decomposing Systems into Modules”, *Communications of the ACM* 15(12), 1972। सूचना छिपाने की इकाइयों के रूप में मॉड्यूल का आधारभूत तर्क। <https://doi.org/10.1145/361598.361623>
- Douglas Crockford, *JavaScript: The Good Parts*, O'Reilly Media, 2008। JavaScript में private स्टेट पाने के तरीके के रूप में क्लोज़र को लोकप्रिय बनाया।
- MDN Web Docs, “JavaScript modules”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules>
- TypeScript हैंडबुक, “Modules”। <https://www.typescriptlang.org/docs/handbook/2/modules.html>
- Node.js दस्तावेज़, “Modules: Packages”, `exports` फ़ील्ड के लिए। <https://nodejs.org/api/packages.html>
- Wikipedia, “Module pattern”। <https://en.wikipedia.org/wiki/Module_pattern>
