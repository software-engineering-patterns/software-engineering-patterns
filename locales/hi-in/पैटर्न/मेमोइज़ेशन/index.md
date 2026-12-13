---
title: मेमोइज़ेशन
slug: मेमोइज़ेशन
category: functional
kind: pattern
summary: हर अलग इनपुट के लिए एक शुद्ध फ़ंक्शन का परिणाम याद रखें, ताकि एक ही arguments के साथ बार-बार कॉल फिर से गणना करने के बजाय संग्रहीत उत्तर लौटाएँ।
aliases:
  - मेमोइज़ेशन
  - स्मरणीकरण
  - मेमो फ़ंक्शन
  - फ़ंक्शन परिणाम कैशिंग
  - Memoization
  - Memo function
  - Function result caching
tags:
  - performance
  - caching
  - pure-functions
  - dynamic-programming
related:
  - प्योर-फ़ंक्शन
  - लेज़ी-इवैल्यूएशन
  - रिक्वेस्ट-कोअलेसिंग
  - कैश-असाइड
  - रीड-थ्रू-कैश
  - हायर-ऑर्डर-फ़ंक्शन
  - क्लोज़र
  - प्रॉक्सी
---
# मेमोइज़ेशन

## सारांश

[Memoization](https://en.wikipedia.org/wiki/Memoization) एक फ़ंक्शन को arguments से परिणामों तक एक निजी तालिका से लपेटता है। एक दिए गए इनपुट के साथ पहला कॉल उत्तर की गणना करता और संग्रहीत करता है; उसी इनपुट के साथ बाद के कॉल उसे सीधे तालिका से लौटाते हैं। यह दोहराए काम को एक lookup में बदलता है, और यह exponential recursive algorithms को polynomial में बदल सकता है। डोनाल्ड मिशी ने 1968 में “memo function” शब्द गढ़ा।

## अन्य नाम

मेमो फ़ंक्शन (memo function), फ़ंक्शन परिणाम कैशिंग (function result caching), टेबलिंग (tabling; logic programming में)।

## उद्देश्य

एक नियतात्मक फ़ंक्शन को अपने उत्तर याद रखवाकर समय के लिए memory का सौदा करें, उसके इंटरफ़ेस या उसके कॉलरों को बदले बिना।

## समस्या

एक ऑनलाइन hardware स्टोर screws केवल packs में बेचता है: 5 $0.90 में, 12 $1.80 में, 50 $6.50 में, और 100 $11.00 में। एक ग्राहक type करता है “मुझे 237 screws चाहिए”। cart को packs का सबसे सस्ता संयोजन सुझाना चाहिए जो कम से कम 237 दे।

स्वाभाविक समाधान recursive है: `n` screws पाने का सबसे सस्ता तरीक़ा, हर pack आकार पर, उस pack को ख़रीदने और शेष `n - size` पाने के सबसे सस्ते तरीक़े का सबसे सस्ता है। वह कोड पाँच पंक्तियाँ है और स्पष्ट रूप से सही। यह निराशाजनक भी है। वही उप-समस्याएँ (120 के लिए सबसे सस्ता, 115 के लिए सबसे सस्ता, 108 के लिए सबसे सस्ता) अलग शाखाओं पर बार-बार हल होती हैं, और कॉल गिनती `n` के साथ exponentially बढ़ती है। 237 screws के लिए request timeout हो जाता है।

एक दूसरी समस्या उसके बगल में बैठती है। हर cart पंक्ति को एक दूरस्थ rating सर्विस से उसके गंतव्य postal code के लिए एक carrier दर भी चाहिए। एक व्यस्त पृष्ठ पर वही postal code प्रति मिनट दर्जनों बार खोजा जाता है, हर बार एक ऐसे उत्तर के लिए 150 milliseconds की नेटवर्क latency चुकाते हुए जो दिन में एक बार बदलता है।

दोनों समस्याएँ एक आकार साझा करती हैं: एक फ़ंक्शन जो एक ही इनपुट के लिए हमेशा एक ही आउटपुट लौटाता है उसे एक ही इनपुट के साथ बार-बार कॉल किया जा रहा है।

## संदर्भ और प्रभावी कारक

- **दोहराई उप-समस्याएँ।** ओवरलैप करती उप-समस्याओं पर recursive algorithms ([dynamic programming](https://en.wikipedia.org/wiki/Dynamic_programming)) वही मान कई बार फिर से गणना करते हैं।
- **शुद्धता आवश्यक है।** caching केवल तब सुरक्षित है जब परिणाम arguments के सिवाय किसी चीज़ पर निर्भर न करे, जो एक [pure function](https://en.wikipedia.org/wiki/Pure_function) की परिभाषा है, या जब आप कुछ बासीपन स्वीकार करें।
- **memory सीमित है।** एक लंबे समय तक चलने वाले server पर एक असीमित तालिका एक अच्छे नाम वाला memory leak है।
- **keys को पहचान पकड़नी होगी।** दो argument सूचियाँ जिन्हें एक ही प्रविष्टि पर पहुँचना चाहिए उन्हें एक ही key उत्पन्न करनी होगी, और दो जो भिन्न हैं उन्हें नहीं।
- **कॉलरों को ध्यान नहीं देना चाहिए।** memoized फ़ंक्शन का signature मूल जैसा ही होना चाहिए।
- **async काम के अतिरिक्त विफलता मोड हैं।** समवर्ती कॉलर, rejected promises, और बासी डेटा सभी को एक नीति चाहिए।

## समाधान

एक [higher-order function](https://en.wikipedia.org/wiki/Higher-order_function) लिखें जो एक फ़ंक्शन लेता है और उसी signature वाला एक नया फ़ंक्शन लौटाता है। लौटाया फ़ंक्शन keys से परिणामों तक एक map पर close करता है। हर कॉल पर यह arguments से एक key निकालता है, मौजूद होने पर संग्रहीत परिणाम लौटाता है, और अन्यथा मूल को कॉल करता है, परिणाम संग्रहीत करता है, और उसे लौटाता है।

प्रतिभागी हैं:

- **लक्ष्य फ़ंक्शन**: एक शुद्ध (या जान-बूझकर शुद्ध-माना गया) गणना।
- **Key फ़ंक्शन**: arguments को एक स्थिर, तुलनीय key में बदलता है।
- **Memo तालिका**: keys से परिणामों तक एक map, एक [closure](https://en.wikipedia.org/wiki/Closure_(computer_programming)) में रखा गया।
- **निष्कासन नीति**: आकार या आयु पर वैकल्पिक सीमा, अक्सर least recently used (LRU)।
- **Memoized wrapper**: वह drop-in प्रतिस्थापन जिसका कॉलर उपयोग करते हैं।

recursive फ़ंक्शनों के लिए, recursive कॉलों को memoized wrapper से होकर जाना होगा, अन्यथा केवल सबसे बाहरी कॉल लाभान्वित होता है।

## संरचना

```mermaid
sequenceDiagram
    participant Caller
    participant Memo as Memoized wrapper
    participant Table as Memo table
    participant Fn as Target function
    Caller->>Memo: cheapest(237)
    Memo->>Table: lookup key "237"
    Table-->>Memo: miss
    Memo->>Fn: compute(237)
    Fn->>Memo: cheapest(232), cheapest(225), ...
    Note over Memo,Fn: each subproblem is computed once, then served from the table
    Fn-->>Memo: result
    Memo->>Table: store "237"
    Memo-->>Caller: result
```

कॉलर एक साधारण फ़ंक्शन देखता है। अंदर, हर अलग key का पहला मूल्यांकन लक्ष्य पर जाता है; हर दोहराव, कई recursive दोहरावों सहित, एक तालिका hit है।

## उदाहरण

एक key फ़ंक्शन और एक LRU सीमा के साथ एक सामान्य memoizer, `Map` के प्रविष्टि क्रम पर बना:

```typescript
interface MemoOptions<Args extends unknown[]> {
  key: (...args: Args) => string;
  maxEntries?: number;
}

type Memoized<Args extends unknown[], R> = ((...args: Args) => R) & { clear(): void; readonly size: number };

function memoize<Args extends unknown[], R>(
  fn: (...args: Args) => R,
  { key, maxEntries = 10_000 }: MemoOptions<Args>,
): Memoized<Args, R> {
  const table = new Map<string, R>();

  const memoized = (...args: Args): R => {
    const k = key(...args);
    if (table.has(k)) {
      const hit = table.get(k) as R;
      table.delete(k); // move to most recently used
      table.set(k, hit);
      return hit;
    }
    const result = fn(...args);
    table.set(k, result);
    if (table.size > maxEntries) {
      const oldest = table.keys().next().value;
      if (oldest !== undefined) table.delete(oldest);
    }
    return result;
  };

  return Object.defineProperties(memoized, {
    clear: { value: () => table.clear() },
    size: { get: () => table.size },
  }) as Memoized<Args, R>;
}
```

pack-मूल्य निर्धारण समस्या, recursively लिखी गई, recursion memoized फ़ंक्शन से होकर जाती हुई:

```typescript
interface Pack { size: number; priceCents: number }
interface Plan { costCents: number; packs: Record<number, number> }

function makePackPlanner(packs: readonly Pack[]) {
  const cheapest: Memoized<[number], Plan> = memoize(
    (needed: number): Plan => {
      if (needed <= 0) return { costCents: 0, packs: {} };
      let best: Plan | undefined;
      for (const pack of packs) {
        const rest = cheapest(needed - pack.size); // recursive call hits the memo
        const cost = rest.costCents + pack.priceCents;
        if (!best || cost < best.costCents) {
          best = { costCents: cost, packs: { ...rest.packs, [pack.size]: (rest.packs[pack.size] ?? 0) + 1 } };
        }
      }
      if (!best) throw new Error("no packs configured");
      return best;
    },
    { key: (needed) => String(Math.max(0, needed)) },
  );
  return cheapest;
}

const screwPacks: Pack[] = [
  { size: 5, priceCents: 90 },
  { size: 12, priceCents: 180 },
  { size: 50, priceCents: 650 },
  { size: 100, priceCents: 1100 },
];

const planScrews = makePackPlanner(screwPacks);
console.log(planScrews(237)); // { costCents: 2830, packs: { '5': 5, '12': 1, '100': 2 } }
console.log(planScrews.size); // 216: one entry per subproblem, each computed once
```

carrier-दर lookup asynchronous है। resolved मान के बजाय promise को memoize करने का मतलब है कि समवर्ती कॉलर एक request साझा करते हैं, और rejected promises हटाने का मतलब है कि एक विफलता हमेशा के लिए याद नहीं रखी जाती। एक time-to-live दैनिक दर को बासी होने से रोकता है:

```typescript
interface Rate { carrier: string; cents: number }

function memoizeAsync<K, V>(fn: (key: K) => Promise<V>, keyOf: (key: K) => string, ttlMs: number) {
  const table = new Map<string, { promise: Promise<V>; expiresAt: number }>();
  return (arg: K): Promise<V> => {
    const k = keyOf(arg);
    const now = Date.now();
    const entry = table.get(k);
    if (entry && entry.expiresAt > now) return entry.promise;
    const promise = fn(arg).catch((error: unknown) => {
      table.delete(k); // do not cache failures
      throw error;
    });
    table.set(k, { promise, expiresAt: now + ttlMs });
    return promise;
  };
}

const fetchRate = async (dest: { country: string; postalCode: string }): Promise<Rate> => {
  const res = await fetch(`https://rates.example.com/v1/quote?country=${dest.country}&zip=${dest.postalCode}`);
  if (!res.ok) throw new Error(`rate lookup failed: ${res.status}`);
  return (await res.json()) as Rate;
};

const rateFor = memoizeAsync(fetchRate, (d) => `${d.country}:${d.postalCode}`, 24 * 60 * 60 * 1000);

// Twenty cart lines to the same destination make one network call.
const destination = { country: "US", postalCode: "94107" };
const rates = await Promise.all(Array.from({ length: 20 }, () => rateFor(destination)));
```

## कब उपयोग करें

- एक शुद्ध फ़ंक्शन को बार-बार एक ही arguments के साथ कॉल किया जाता है, और उसकी गणना एक map lookup से स्पष्ट रूप से अधिक लागत रखती है।
- ओवरलैप करती उप-समस्याओं वाले recursive algorithms: इष्टतम packing, edit distance, parsing, path गिनती, मूल्य निर्धारण पेड़।
- उपयोगकर्ता इंटरफ़ेस में व्युत्पन्न मान, जैसे शायद ही बदलने वाले इनपुट से हर render पर फिर से गणना की गई छानी और क्रमबद्ध सूचियाँ (React का `useMemo`, reselect selectors)।
- महँगे lookups जिनके परिणाम एक ज्ञात अवधि के लिए स्थिर हैं, जहाँ आप अनुबंध के हिस्से के रूप में एक time-to-live स्वीकार करते हैं।
- packrat parsing और दूसरे algorithms जिनकी जटिलता गारंटी memoization पर निर्भर करती है।

## कब उपयोग न करें

- फ़ंक्शन के दुष्प्रभाव हैं या वह छिपी स्थिति (घड़ी, एक डेटाबेस, एक feature flag) पर निर्भर करता है। इसे memoize करना बासी उत्तर लौटाता है और दुष्प्रभाव छोड़ देता है।
- arguments शायद ही दोहराते हैं। आप keys और memory के लिए भुगतान करते हैं और कोई hits नहीं पाते।
- गणना key बनाने से सस्ती है। कुछ जोड़ बचाने के लिए एक बड़े object को एक string में serialize करना एक शुद्ध हानि है।
- परिणाम बड़े हैं और इनपुट स्थान असीमित है, और आप एक समझदार निष्कासन नीति नहीं चुन सकते।
- आपको writes द्वारा संचालित अमान्यकरण के साथ प्रक्रियाओं में एक साझा cache चाहिए। वह [कैश-असाइड](../कैश-असाइड/) या [रीड-थ्रू कैश](../रीड-थ्रू-कैश/) जैसा एक डेटा cache है, memoization नहीं।
- परिणाम परिवर्तनशील objects हैं जिन्हें कॉलर संशोधित करते हैं। हर कॉलर फिर एक ही instance साझा और दूषित करता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| exponential recursion को polynomial समय में बदल सकता है। | जब तक सीमित न हो, memory अलग इनपुट की संख्या के साथ बढ़ती है। |
| कॉलरों के लिए पारदर्शी: वही signature, वही परिणाम। | सहीपन शुद्धता पर निर्भर करता है, जिसे type system शायद ही लागू करता है। |
| जोड़ना और हटाना आसान; एक एक-पंक्ति wrapper। | key निकालना सूक्ष्म है: object पहचान, argument क्रम, और floating-point मान सभी काटते हैं। |
| promise memoization समवर्ती async कॉलों को deduplicate करता है। | बासी परिणाम अगर “शुद्ध” फ़ंक्शन वास्तव में बदलते डेटा पर निर्भर करता है। |
| recursive कोड को उसके स्पष्ट, स्वाभाविक रूप में रखता है। | एक फ़ंक्शन के अंदर छिपी स्थिति testing और memory के बारे में तर्क को जटिल बनाती है। |

केंद्रीय तनाव गति और सत्यता के बीच है। memoization केवल वास्तव में शुद्ध फ़ंक्शनों के लिए मुफ़्त प्रदर्शन है; जिस क्षण परिणाम arguments के बाहर किसी चीज़ पर निर्भर करता है, आप एक cache चला रहे हैं, और caches को अमान्यकरण, समाप्ति, और संगति के लिए एक कहानी चाहिए। तय करें कि आप इनमें से कौन सा बना रहे हैं और उसके लिए key और निष्कासन नीति डिज़ाइन करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **Key डिज़ाइन।** एक अकेले आदिम argument के लिए, उसे सीधे उपयोग करें। कई के लिए, उन्हें एक ऐसे delimiter से जोड़ें जो मानों में नहीं आ सकता, या nested maps उपयोग करें। `JSON.stringify` सादे डेटा के लिए काम करता है लेकिन property क्रम के प्रति संवेदनशील है। अपरिवर्तनीय object arguments के लिए, पहचान पर keyed एक `WeakMap` serialization और leaks दोनों से बचता है।
- **recursion को memo तक पहुँचना होगा।** एक सामान्य bug बाहरी फ़ंक्शन को memoize करना है जबकि recursive कॉल अभी भी मूल पर जाते हैं। recursive फ़ंक्शन को memoized नाम के संदर्भ में परिभाषित करें, जैसा ऊपर `cheapest` करता है।
- **नीचे से ऊपर विकल्प।** dynamic programming सबसे छोटी उप-समस्या से ऊपर तक एक तालिका क्रमिक रूप से भी भर सकती है। वह गहरे recursion (और stack overflow) से बचता है उन उप-समस्याओं की गणना की क़ीमत पर जिनकी शायद आपको ज़रूरत न हो।
- **सीमित caches।** एक निश्चित आकार के साथ LRU servers पर सुरक्षित डिफ़ॉल्ट है। एक time-to-live तब सही है जब परिणाम खिसकते हैं।
- **async विशिष्टताएँ।** समवर्ती कॉलों को मिलाने के लिए मान नहीं, promise संग्रहीत करें; rejection पर निष्कासित करें। यह [रिक्वेस्ट कोअलेसिंग](../रिक्वेस्ट-कोअलेसिंग/) जैसा ही विचार है, केवल एक request के in flight रहने के बजाय cache प्रविष्टि के जीवनकाल के लिए लागू।
- **Testing।** एक spy के साथ लक्ष्य फ़ंक्शन के कॉल गिनें और assert करें कि दोहराए इनपुट उसे फिर से कॉल नहीं करते। `maxEntries` पार करके निष्कासन टेस्ट करें।
- **Library समर्थन।** Python का `functools.lru_cache` और `functools.cache`, lodash का `memoize`, React का `useMemo` और `memo`, और reselect के selectors production-स्तरीय memoizers हैं।

## ज्ञात उपयोग

- पाइथन की मानक library फ़ंक्शनों को memoize करने के लिए एक decorator के रूप में `functools.lru_cache` देती है।
- रिएक्ट इनपुट अपरिवर्तित होने पर पुनः गणना और पुनः rendering छोड़ने के लिए `useMemo` और `React.memo` उजागर करता है।
- रीसिलेक्ट Redux स्थिति के लिए memoized selectors बनाता है, व्युत्पन्न डेटा को केवल तब फिर से गणना करता है जब उसके इनपुट बदलते हैं।
- पैकरैट parsers parsing expression grammars की रैखिक-समय parsing की गारंटी के लिए प्रति स्थिति parse परिणाम memoize करते हैं।
- एक्सएसबी जैसे Prolog सिस्टम tabling लागू करते हैं, जो logic queries का memoization है।

## संबंधित पैटर्न

- [प्योर फ़ंक्शन](../प्योर-फ़ंक्शन/): वह पूर्व शर्त जो memoization को सुरक्षित बनाती है।
- [लेज़ी इवैल्यूएशन](../लेज़ी-इवैल्यूएशन/): call-by-need एक अकेले टाले गए मान का memoization है; memoization इसे कई इनपुट पर एक फ़ंक्शन तक विस्तारित करता है।
- [रिक्वेस्ट कोअलेसिंग](../रिक्वेस्ट-कोअलेसिंग/): समवर्ती कॉलरों के बीच एक in-flight request साझा करता है; promise memoization वही करता है और फिर उत्तर रखता है।
- [कैश-असाइड](../कैश-असाइड/): बदलने वाले डेटा के लिए, स्पष्ट अमान्यकरण के साथ एक application-प्रबंधित डेटा cache।
- [रीड-थ्रू कैश](../रीड-थ्रू-कैश/): एक data-store इंटरफ़ेस के पीछे चूक पर load करने वाला एक cache, आमतौर पर प्रक्रियाओं में साझा।
- [हायर-ऑर्डर फ़ंक्शन](../हायर-ऑर्डर-फ़ंक्शन/): `memoize` एक फ़ंक्शन लेता है और एक लौटाता है।
- [क्लोज़र](../क्लोज़र/): memo तालिका wrapper के closure में रहती है।
- [प्रॉक्सी](../प्रॉक्सी/): object-oriented समकक्ष, एक महँगे सर्विस object के सामने एक caching proxy।

## संदर्भ और आगे पढ़ने के लिए

- Donald Michie, “'Memo' Functions and Machine Learning”, *Nature* 218, 1968, पृष्ठ 19 से 22। वह शोध-पत्र जिसने शब्द गढ़ा। <https://doi.org/10.1038/218019a0>
- Peter Norvig, “Techniques for Automatic Memoization with Applications to Context-Free Parsing”, *Computational Linguistics* 17(1), 1991।
- Thomas H. Cormen, Charles E. Leiserson, Ronald L. Rivest, और Clifford Stein, *Introduction to Algorithms*, MIT Press। dynamic programming अध्याय memoized ऊपर-से-नीचे समाधानों को शामिल करता है।
- Harold Abelson और Gerald Jay Sussman, Julie Sussman के साथ, *Structure and Interpretation of Computer Programs*, दूसरा संस्करण, MIT Press, 1996। अभ्यास 3.27 तालिकाओं के साथ memoization पेश करता है।
- Python दस्तावेज़ीकरण, “functools: Higher-order functions and operations on callable objects”। <https://docs.python.org/3/library/functools.html>
- React दस्तावेज़ीकरण, “useMemo”। <https://react.dev/reference/react/useMemo>
- Reselect दस्तावेज़ीकरण। <https://reselect.js.org/>
- Wikipedia, “Memoization”। <https://en.wikipedia.org/wiki/Memoization>
