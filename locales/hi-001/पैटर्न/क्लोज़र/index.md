---
title: क्लोज़र
slug: क्लोज़र
category: functional
kind: pattern
summary: एक फ़ंक्शन जो उस दायरे के चरों के साथ बंधा है जहाँ वह बनाया गया था, ताकि वह उस दायरे के लौटने के बाद भी उनका उपयोग करता रह सके।
aliases:
  - क्लोज़र
  - संवृति
  - शाब्दिक क्लोज़र
  - फ़ंक्शन क्लोज़र
  - Closure
  - Lexical closure
  - Function closure
tags:
  - functional-programming
  - lexical-scope
  - encapsulation
  - state
related:
  - हायर-ऑर्डर-फ़ंक्शन
  - पार्शियल-एप्लिकेशन
  - करीइंग
  - मॉड्यूल
  - प्राइवेट-क्लास-डेटा
  - मेमोइज़ेशन
  - साझा-परिवर्तनशील-स्टेट
  - लेज़ी-इनिशियलाइज़ेशन
---
# क्लोज़र

## सारांश

एक क्लोज़र एक फ़ंक्शन है जो उन चरों के साथ है जिन्हें उसने बनाए जाने के क्षण आसपास के दायरे से पकड़ा। फ़ंक्शन बाहरी फ़ंक्शन के लौटने के बहुत बाद तक उन चरों को पढ़ सकता है और, अगर भाषा अनुमति दे, अपडेट कर सकता है। क्लोज़र वह तरीक़ा हैं जिससे फ़ंक्शन कॉन्फ़िगरेशन याद रखते हैं, जिससे JavaScript modules ने classes में private fields आने से पहले डेटा निजी रखा, और करीइंग, आंशिक अनुप्रयोग, और आपके लिखे लगभग हर callback के पीछे का तंत्र।

## अन्य नाम

शाब्दिक क्लोज़र (lexical closure), फ़ंक्शन क्लोज़र (function closure)। यह शब्द पीटर लैंडिन ने 1964 में एक ऐसे फ़ंक्शन के लिए पेश किया जो उसका मूल्यांकन करने के लिए आवश्यक environment के साथ जुड़ा हो।

## उद्देश्य

एक फ़ंक्शन को अपना संदर्भ (कॉन्फ़िगरेशन, निर्भरताएँ, या निजी परिवर्तनशील स्थिति) ले जाने दें, उस संदर्भ को हर कॉल पर पास किए बिना और उसे किसी और के सामने उजागर किए बिना।

## समस्या

एक ticketing साइट ग्राहक के checkout करते समय कुछ मिनटों के लिए एक shopping cart में seats रोके रखती है। पहले version ने holds को module-स्तरीय चरों में रखा:

```typescript
const holds = new Map<string, { seat: string; expiresAt: number }>();
let holdMinutes = 10;

export function holdSeat(cartId: string, seat: string) { /* reads and writes holds and holdMinutes */ }
export function releaseSeat(cartId: string) { /* ... */ }
```

यह तब तक काम करता है जब तक नहीं करता। test suite एक `holds` map साझा करता है, इसलिए tests एक-दूसरे में दख़ल देते हैं और उन्हें एक निश्चित क्रम में चलना होगा। 5-मिनट नीति वाले एक दूसरे venue को अपने holds चाहिए, लेकिन केवल एक map और एक `holdMinutes` है, इसलिए कोई हर फ़ंक्शन में एक `venueId` parameter और maps का एक map जोड़ता है। एक debugging script `holdMinutes = 0` “अस्थायी रूप से” सेट करती है और ship हो जाती है। module में कुछ भी map तक पहुँच सकता है और उसे सीधे संशोधित कर सकता है, इसलिए “एक seat पर अधिकतम एक hold” जैसे invariants केवल उतने ही मज़बूत हैं जितनी file की सबसे लापरवाह पंक्ति।

स्थिति global बन गई क्योंकि किसी ने उसे एक छोटा घर नहीं दिया। classes एक ऐसा घर हैं। क्लोज़र दूसरा हैं, और JavaScript में वे पहले आए।

## संदर्भ और प्रभावी कारक

- **कुछ फ़ंक्शनों को निजी संदर्भ चाहिए।** कॉन्फ़िगरेशन, निर्भरताएँ, caches, और counters एक विशिष्ट फ़ंक्शन या एक विशिष्ट instance से संबंधित हैं, पूरे module से नहीं।
- **globals सबके द्वारा साझा होते हैं।** module-स्तरीय परिवर्तनशील स्थिति छिपा युग्मन बनाती है, test अलगाव तोड़ती है, और उसके दो instances नहीं हो सकते ([ग्लोबल डेटा](../ग्लोबल-डेटा/) देखें)।
- **हर कॉल पर संदर्भ पास करना शोरभरा है।** हर कॉल से एक कॉन्फ़िगरेशन object गुज़ारना ईमानदार लेकिन दोहरावपूर्ण है।
- **encapsulation को लागू होना चाहिए।** एक underscore prefix जैसी नामकरण परिपाटी किसी को डेटा छूने से नहीं रोकती।
- **पकड़ी गई स्थिति फ़ंक्शन जितना जीती है।** एक क्लोज़र जो कुछ भी पकड़े रहता है वह तब तक garbage-collect नहीं हो सकता जब तक क्लोज़र पहुँच योग्य है।
- **परिवर्तनशील पकड़ी गई स्थिति अभी भी साझा स्थिति है।** एक ही चर पर दो क्लोज़र एक-दूसरे के writes देखते हैं, जो शक्तिशाली है और ग़लत करना आसान।

## समाधान

संदर्भ को एक फ़ंक्शन (एक factory) के अंदर बनाएँ और एक या अधिक आंतरिक फ़ंक्शन लौटाएँ जो उसका उपयोग करते हैं। क्योंकि JavaScript और TypeScript [lexical scope](https://en.wikipedia.org/wiki/Scope_(computer_science)) उपयोग करते हैं, हर आंतरिक फ़ंक्शन घेरने वाले फ़ंक्शन के चरों को संदर्भित कर सकता है, और runtime उन चरों को तब तक जीवित रखता है जब तक उन्हें संदर्भित करने वाला कोई भी आंतरिक फ़ंक्शन पहुँच योग्य है। factory का हर कॉल चरों का एक ताज़ा समूह बनाता है, इसलिए लौटाए फ़ंक्शनों के हर समूह की अपनी निजी स्थिति है।

प्रतिभागी हैं:

- **Factory (घेरने वाला फ़ंक्शन)**: पकड़े गए चर घोषित करता है और आंतरिक फ़ंक्शन लौटाता है।
- **पकड़ा गया environment**: factory के दायरे के वे चर जिन्हें आंतरिक फ़ंक्शन संदर्भित करते हैं, तकनीकी रूप से उसके [free variables](https://en.wikipedia.org/wiki/Free_variables_and_bound_variables)।
- **आंतरिक फ़ंक्शन (क्लोज़र)**: कॉलरों के सामने उजागर ऑपरेशन; एकमात्र कोड जो पकड़े गए environment तक पहुँच सकता है।
- **कॉलर**: लौटाए फ़ंक्शनों का उपयोग करता है और environment तक उसकी कोई सीधी पहुँच नहीं।

क्लोज़र और objects एक ही विचार के दो दृश्य हैं: डेटा उन ऑपरेशनों के साथ बंधा जो उसे छू सकते हैं। private fields वाली एक class और क्लोज़र लौटाने वाली एक factory एक ही डिज़ाइन व्यक्त कर सकती हैं। क्लोज़र बिना किसी keyword के सच्ची निजता देते हैं और मानों के रूप में फ़ंक्शनों के साथ स्वाभाविक रूप से काम करते हैं; classes एक नामित type, `instanceof`, वंशानुक्रम, और बेहतर debugger प्रदर्शन देती हैं। TypeScript के `#private` fields और [प्राइवेट क्लास डेटा](../प्राइवेट-क्लास-डेटा/) पैटर्न class-पक्ष के समकक्ष हैं।

क्लोज़र कई दूसरी प्रविष्टियों का भी आधार हैं। [पार्शियल एप्लिकेशन](../पार्शियल-एप्लिकेशन/) और [करीइंग](../करीइंग/) इसलिए काम करते हैं क्योंकि लौटाया फ़ंक्शन पहले से दिए arguments पर close करता है। फ़ंक्शन लौटाने वाले [हायर-ऑर्डर फ़ंक्शन](../हायर-ऑर्डर-फ़ंक्शन/), जैसे `withRetry` या `debounce`, अपना कॉन्फ़िगरेशन याद रखने के लिए क्लोज़र उपयोग करते हैं। [मेमोइज़ेशन](../मेमोइज़ेशन/) आमतौर पर अपना cache एक क्लोज़र में रखता है।

## संरचना

```mermaid
flowchart TB
    F["createSeatHolds(options)"] -- "creates" --> Env[("Captured environment: holds Map, options, clock")]
    F -- "returns" --> API["{ hold, release, isHeld }"]
    API --> H["hold(cart, seat)"]
    API --> R["release(cart)"]
    API --> I["isHeld(seat)"]
    H -. "reads and writes" .-> Env
    R -. "reads and writes" .-> Env
    I -. "reads" .-> Env
    Caller -- "calls" --> API
```

factory प्रति instance एक बार चलती है और environment बनाती है। तीन लौटाए फ़ंक्शन वह environment साझा करते हैं, और कुछ और उस तक नहीं पहुँच सकता: कॉलर फ़ंक्शन रखता है, map नहीं। factory का एक दूसरा कॉल एक दूसरा, स्वतंत्र environment बनाता है।

## उदाहरण

seat-hold store एक factory बनता है। कॉन्फ़िगरेशन और घड़ी एक बार पकड़े जाते हैं; `holds` map निजी स्थिति है जिसे केवल लौटाए फ़ंक्शन छू सकते हैं।

```typescript
interface SeatHoldOptions {
  holdMinutes: number;
  maxSeatsPerCart: number;
  now?: () => number; // injectable clock for tests
}

interface SeatHolds {
  hold(cartId: string, seatId: string): { ok: true; expiresAt: Date } | { ok: false; reason: string };
  release(cartId: string): number;
  isHeld(seatId: string): boolean;
}

export function createSeatHolds({ holdMinutes, maxSeatsPerCart, now = Date.now }: SeatHoldOptions): SeatHolds {
  const holds = new Map<string, { cartId: string; expiresAt: number }>(); // seatId -> hold

  function isActive(seatId: string): boolean {
    const existing = holds.get(seatId);
    if (existing && existing.expiresAt <= now()) holds.delete(seatId); // lazy expiry
    return holds.has(seatId);
  }

  function seatsHeldBy(cartId: string): number {
    let count = 0;
    for (const [seatId, h] of holds) if (h.cartId === cartId && isActive(seatId)) count++;
    return count;
  }

  return {
    hold(cartId, seatId) {
      if (isActive(seatId) && holds.get(seatId)!.cartId !== cartId) {
        return { ok: false, reason: `seat ${seatId} is held by another cart` };
      }
      if (!holds.has(seatId) && seatsHeldBy(cartId) >= maxSeatsPerCart) {
        return { ok: false, reason: `limit of ${maxSeatsPerCart} seats per cart reached` };
      }
      const expiresAt = now() + holdMinutes * 60_000;
      holds.set(seatId, { cartId, expiresAt });
      return { ok: true, expiresAt: new Date(expiresAt) };
    },
    release(cartId) {
      let released = 0;
      for (const [seatId, h] of holds) {
        if (h.cartId === cartId) {
          holds.delete(seatId);
          released++;
        }
      }
      return released;
    },
    isHeld: isActive,
  };
}
```

हर venue को अपनी नीति के साथ अपना instance मिलता है, और tests एक module-स्तरीय map साझा करने के बजाय एक नक़ली घड़ी के साथ एक ताज़ा instance बनाते हैं:

```typescript
const arena = createSeatHolds({ holdMinutes: 10, maxSeatsPerCart: 8 });
const jazzClub = createSeatHolds({ holdMinutes: 5, maxSeatsPerCart: 4 });

arena.hold("cart-1", "A-12");
jazzClub.hold("cart-9", "A-12"); // different venue, independent state

// Test with a controllable clock captured by the closure.
let fakeNow = Date.parse("2026-12-11T19:00:00Z");
const holds = createSeatHolds({ holdMinutes: 5, maxSeatsPerCart: 2, now: () => fakeNow });

console.log(holds.hold("cart-a", "B-1"));       // { ok: true, expiresAt: 2026-12-11T19:05:00.000Z }
console.log(holds.hold("cart-b", "B-1"));       // { ok: false, reason: "seat B-1 is held by another cart" }
fakeNow += 5 * 60_000;
console.log(holds.hold("cart-b", "B-1").ok);    // true: the first hold expired
```

टेस्ट की घड़ी पर ध्यान दें: `() => fakeNow` स्वयं एक `let` चर पर एक क्लोज़र है, इसलिए `fakeNow` आगे बढ़ाना store जो देखता है उसे बदलता है, बिना timers और बिना सोए।

दो छोटे क्लोज़र लगभग हर codebase में दिखते हैं। `once` गारंटी देता है कि एक initializer एक ही बार चले, जो [लेज़ी इनिशियलाइज़ेशन](../लेज़ी-इनिशियलाइज़ेशन/) का एक संक्षिप्त रूप है, और एक debounced handler अपना लंबित timer याद रखता है:

```typescript
export function once<T>(init: () => T): () => T {
  let cell: { value: T } | undefined; // undefined until the first call
  return () => (cell ??= { value: init() }).value;
}

export function debounce<Args extends unknown[]>(fn: (...args: Args) => void, waitMs: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return (...args: Args): void => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), waitMs);
  };
}

const getPricingClient = once(() => new PricingClient(process.env.PRICING_URL ?? "http://localhost:8080"));
const saveSeatFilter = debounce((query: string) => void fetch(`/api/filters?q=${encodeURIComponent(query)}`), 300);

declare class PricingClient { constructor(baseUrl: string) }
```

## कब उपयोग करें

- एक फ़ंक्शन को एक बार तय और हर कॉल पर उपयोग किए कॉन्फ़िगरेशन या निर्भरताओं की ज़रूरत है: handlers, validators, formatters, और API clients के लिए factories।
- आपको सच्चे encapsulation के साथ निजी स्थिति चाहिए, module के बजाय एक instance तक सीमित: caches, counters, rate limiters, connection handles, लंबित timers।
- [हायर-ऑर्डर फ़ंक्शन](../हायर-ऑर्डर-फ़ंक्शन/) से फ़ंक्शन लौटाना: `withRetry`, `debounce`, `throttle`, और `once` जैसे wrappers।
- callbacks और इवेंट handlers जिन्हें उन्हें पंजीकृत करने वाले कोड से मान चाहिए।
- साझा निजी डेटा पर संबंधित ऑपरेशनों का एक छोटा module बनाना, जैसे क्लासिक JavaScript [मॉड्यूल](../मॉड्यूल/) पैटर्न में, जब एक class कुछ नहीं जोड़ेगी।

## कब उपयोग न करें

- पकड़ी गई स्थिति बड़ी है और क्लोज़र लंबे समय तक जीता है (एक global इवेंट listener, एक cache प्रविष्टि)। दुर्घटनावश एक बड़ा object पकड़ना उसे memory में रखता है; केवल वे fields पकड़ें जिनकी आपको ज़रूरत है।
- कोड के कई टुकड़ों को परिवर्तनशील पकड़े गए चरों के चारों ओर समन्वय करना होगा। वह एक कम दृश्यमान जगह में [साझा परिवर्तनशील स्टेट](../साझा-परिवर्तनशील-स्टेट/) है, और एक object के fields से जाँचना कठिन है।
- आपको एक नामित type, `instanceof` जाँच, वंशानुक्रम, serialization, या पठनीय debugger आउटपुट चाहिए। `#private` fields वाली एक class उन ज़रूरतों को बेहतर पूरा करती है।
- एक गर्म पथ में कई instances बनाए जाते हैं। हर factory कॉल नए फ़ंक्शन objects आवंटित करता है; class methods prototype पर एक बार रहते हैं और साझा होते हैं।
- “संदर्भ” वास्तव में एक parameter है जो प्रति कॉल भिन्न होता है। उसे पकड़ना फ़ंक्शन से उसके इनपुट के बारे में झूठ बुलवाता है; उसे स्पष्ट रूप से पास करें और फ़ंक्शन को एक [प्योर फ़ंक्शन](../प्योर-फ़ंक्शन/) रखें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| वास्तविक निजता: पकड़े गए चर बाहर से पहुँच योग्य नहीं | पकड़ी गई स्थिति signatures में अदृश्य है और एक debugger में जाँचना कठिन |
| हर factory कॉल स्वतंत्र स्थिति बनाता है; कोई globals नहीं | आकस्मिक पकड़ लंबे समय तक जीवित handlers में memory leaks कराती है |
| कॉन्फ़िगरेशन एक बार तय होता है, इसलिए कॉल स्थल छोटे रहते हैं | हर instance अपने फ़ंक्शन objects आवंटित करता है |
| callbacks, wrappers, और मानों के रूप में फ़ंक्शनों के लिए स्वाभाविक फ़िट | परिवर्तनशील पकड़ें बासी हो सकती हैं या race कर सकती हैं, विशेष रूप से UI frameworks में |
| करीइंग, आंशिक अनुप्रयोग, और memoization सक्षम करता है | कोई नामित type या `instanceof` नहीं; structural typing को अनुबंध ले जाना होगा |

केंद्रीय तनाव encapsulation और दृश्यता के बीच है। एक क्लोज़र अपना environment पूरी तरह छिपाता है, जो invariants की रक्षा करता है और globals हटाता है। वही छिपाना environment को देखना कठिन बनाता है जब कुछ ग़लत हो: आप बाहर से `holds` log नहीं कर सकते, और एक debugger उसे केवल एक दायरा प्रविष्टि के रूप में दिखाता है। क्लोज़र छोटे रखें, जितना कम हो सके पकड़ें, परिवर्तनशील पकड़ों पर अपरिवर्तनीय पकड़ों (कॉन्फ़िगरेशन, निर्भरताएँ) को प्राथमिकता दें, और जब छिपी स्थिति इतनी बड़ी हो जाए कि आपको उसे देखने की ज़रूरत पड़े तो एक class पर जाएँ।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **क्लोज़र चर पकड़ते हैं, मान नहीं।** एक क्लोज़र चलते समय एक पकड़े गए चर का वर्तमान मान देखता है, निर्माण समय का मान नहीं। यही नक़ली घड़ी को काम कराता है, और यही बासी-मान bugs को संभव बनाता है।
- **क्लासिक लूप bug।** `var` के साथ, एक लूप में बने सभी callbacks एक चर साझा करते हैं और उसका अंतिम मान देखते हैं। `let` और `const` प्रति पुनरावृत्ति एक ताज़ा binding बनाते हैं, इसलिए आधुनिक कोड डिफ़ॉल्ट रूप से bug से बचता है।
- **UI frameworks में बासी क्लोज़र।** एक React effect या callback उस render के props और state पकड़ता है जिसने उसे बनाया। अगर वह उस render से अधिक जीता है (एक interval, एक subscription), तो वह पुराने मान पढ़ता रहता है। dependency arrays, फ़ंक्शनल state अपडेट, और refs इसे प्रबंधित करने के लिए मौजूद हैं।
- **देखें कि आप क्या पकड़ते हैं।** एक फ़ंक्शन के अंदर परिभाषित एक handler जो एक 50 MB buffer भी रखता है उस buffer को जीवित रख सकता है। engines आमतौर पर केवल वे चर रखते हैं जिन्हें क्लोज़र संदर्भित करता है, लेकिन एक ही दायरे में बने क्लोज़र एक environment साझा कर सकते हैं, इसलिए उनमें से किसी के द्वारा संदर्भित एक बड़ा चर तब तक रखा जा सकता है जब तक कोई भी जीवित है।
- **listeners हटाएँ।** इवेंट listeners और timers लंबे समय तक जीवित objects के साथ पंजीकृत क्लोज़र हैं। leaks से बचने के लिए teardown पर सदस्यता रद्द करें।
- **एक typed इंटरफ़ेस लौटाएँ।** factory का return type (ऊपर `SeatHolds`) घोषित करें ताकि कॉलर उस पर निर्भर करें जो factory ने संयोग से लौटाया उसके बजाय एक अनुबंध पर।
- **लौटाए फ़ंक्शनों के ज़रिए टेस्ट करें।** घड़ियाँ, यादृच्छिक स्रोत, और I/O को factory arguments के रूप में inject करें ताकि tests पकड़े गए environment को नियंत्रित कर सकें।

## ज्ञात उपयोग

- स्कीम, 1975 में जेराल्ड सुसमैन और गाय स्टील द्वारा डिज़ाइन की गई, lexical scoping और क्लोज़र को एक मुख्य सुविधा के रूप में रखने वाली पहली व्यापक रूप से ज्ञात Lisp थी।
- जावास्क्रिप्ट के module पैटर्न और immediately invoked function expressions ने ES modules और private class fields के अस्तित्व से पहले निजी स्थिति बनाने के लिए क्लोज़र उपयोग किए।
- रिएक्ट hooks: `useEffect` या `useCallback` को पास किया हर फ़ंक्शन एक विशेष render के props और state पर एक क्लोज़र है।
- लोडैश के `debounce`, `throttle`, `once`, और `memoize` अपने timers और caches क्लोज़र में रखते हैं।
- जावा lambdas और anonymous inner classes, C# lambdas, Python के nested फ़ंक्शन, और Rust क्लोज़र सभी अपने घेरने वाले दायरे से चर पकड़ते हैं, परिवर्तनशीलता के बारे में भाषा-विशिष्ट नियमों के साथ।

## संबंधित पैटर्न

- [हायर-ऑर्डर फ़ंक्शन](../हायर-ऑर्डर-फ़ंक्शन/): फ़ंक्शन लौटाने वाले फ़ंक्शन अपने arguments याद रखने के लिए क्लोज़र पर निर्भर करते हैं।
- [पार्शियल एप्लिकेशन](../पार्शियल-एप्लिकेशन/): एक आंशिक रूप से लागू फ़ंक्शन तय arguments पर एक क्लोज़र है।
- [करीइंग](../करीइंग/): एक curried फ़ंक्शन का हर चरण उससे पहले दिए arguments पर close करता है।
- [मॉड्यूल](../मॉड्यूल/): क्लासिक JavaScript module पैटर्न एक क्लोज़र है जो एक सार्वजनिक इंटरफ़ेस लौटाता है।
- [प्राइवेट क्लास डेटा](../प्राइवेट-क्लास-डेटा/): वही encapsulation पाने का class-आधारित तरीक़ा।
- [मेमोइज़ेशन](../मेमोइज़ेशन/): आमतौर पर अपना cache memoized फ़ंक्शन के चारों ओर एक क्लोज़र में संग्रहीत करता है।
- [लेज़ी इनिशियलाइज़ेशन](../लेज़ी-इनिशियलाइज़ेशन/): `once` एक क्लोज़र के साथ लागू lazy initialization है।
- [साझा परिवर्तनशील स्टेट](../साझा-परिवर्तनशील-स्टेट/): परिवर्तनशील चरों पर क्लोज़र वह बनते हैं जब कई पक्ष उनमें लिखते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Wikipedia, “Closure (computer programming)”। <https://en.wikipedia.org/wiki/Closure_(computer_programming)>
- Peter J. Landin, “The Mechanical Evaluation of Expressions”, *The Computer Journal* 6(4), 1964। “closure” शब्द पेश करता है। <https://doi.org/10.1093/comjnl/6.4.308>
- Gerald Jay Sussman और Guy L. Steele Jr., “Scheme: An Interpreter for Extended Lambda Calculus”, MIT AI Memo 349, 1975।
- Harold Abelson और Gerald Jay Sussman, Julie Sussman के साथ, *Structure and Interpretation of Computer Programs*, दूसरा संस्करण, MIT Press, 1996। खंड 3.1, “Assignment and Local State”, स्थानीय स्थिति वाली procedures से bank accounts बनाता है। <https://en.wikipedia.org/wiki/Structure_and_Interpretation_of_Computer_Programs>
- MDN Web Docs, “Closures”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Closures>
- Kyle Simpson, *You Don't Know JS: Scope & Closures*, O'Reilly Media, 2014। <https://github.com/getify/You-Dont-Know-JS>
- Douglas Crockford, *JavaScript: The Good Parts*, O'Reilly Media, 2008। अध्याय 4 क्लोज़र और module पैटर्न को शामिल करता है।
- Wikipedia, “Funarg problem”, इस पर कि फ़ंक्शन लौटाने के लिए उनके environment को जीवित रखना क्यों आवश्यक है। <https://en.wikipedia.org/wiki/Funarg_problem>
- Wikipedia, “Immediately invoked function expression”। <https://en.wikipedia.org/wiki/Immediately_invoked_function_expression>
