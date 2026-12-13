---
title: सिमेंटिक कैशिंग
slug: सिमेंटिक-कैशिंग
category: ai-and-ml
kind: pattern
summary: "जब एक नया अनुरोध पहले वाले जैसा ही अर्थ रखता हो, तो एक संग्रहीत model प्रतिक्रिया का पुन: उपयोग करें, सटीक text के बजाय embedding समानता द्वारा आँका गया।"
aliases:
  - अर्थ-आधारित कैशिंग
  - सिमैंटिक कैशिंग
  - समानता कैश
  - एलएलएम प्रतिक्रिया कैश
  - Semantic Caching
  - Similarity Cache
  - LLM Response Cache
tags:
  - llm
  - caching
  - embeddings
  - cost-optimization
  - latency
related:
  - कैश-असाइड
  - मेमोइज़ेशन
  - एम्बेडिंग
  - रिट्रीवल-ऑगमेंटेड-जनरेशन
  - llm-रूटिंग
  - गार्डरेल
  - कॉन्टेक्स्ट-विंडो-प्रबंधन
---
# सिमेंटिक कैशिंग

## सारांश

एक semantic cache एक large language model के सामने बैठता है और हर उत्तर को उसे उत्पन्न करने वाले अनुरोध के एक embedding के साथ संग्रहीत करता है। जब एक नया अनुरोध आता है, cache एक संग्रहीत अनुरोध खोजता है जिसका embedding पर्याप्त निकट है, और अगर यह एक पाता है, तो model को call किए बिना संग्रहीत उत्तर लौटाता है। “मैं अपना password कैसे reset करूँ?” और “मैं अपना password भूल गया, अब क्या?” जैसी व्याख्याएँ cache hits बन जाती हैं, जो एक सटीक-मिलान cache कभी नहीं कर पाएगा।

## अन्य नाम

समानता कैश (Similarity Cache), एलएलएम प्रतिक्रिया कैश (LLM Response Cache)। कुछ विक्रेता इसे “semantic layer cache” या “prompt cache” कहते हैं, लेकिन बाद वाला नाम प्रदाता-पक्ष prefix caching के लिए बेहतर रखा जाता है, जो नीचे वर्णित एक अलग तंत्र है।

## उद्देश्य

उन workloads के लिए [large language model](https://en.wikipedia.org/wiki/Large_language_model) (LLM) calls की लागत और latency घटाएँ जहाँ कई अनुरोध अलग शब्दों में एक ही चीज़ पूछते हैं, जबकि cache से परोसे ग़लत उत्तरों की दर को स्वीकार्य होने लायक कम रखते हुए।

## समस्या

एक online store के लिए एक ग्राहक support सहायक की कल्पना करें। यह प्रति दिन लगभग 200,000 प्रश्नों का उत्तर देता है। हर उत्तर में दो से चार सेकंड लगते हैं और model शुल्क में एक cent का एक अंश खर्च होता है, जो उस मात्रा पर वास्तविक पैसे तक जुड़ता है। जब आप logs देखते हैं, traffic का एक बड़ा हिस्सा वही कुछ सौ प्रश्न हैं: मेरा order कहाँ है, मैं एक वस्तु कैसे लौटाऊँ, क्या आप Canada ship करते हैं, मैं अपना delivery पता कैसे बदलूँ।

आप अनुरोध text पर keyed एक सामान्य cache आज़माते हैं। hit दर शून्य के निकट है। users कभी एक ही वाक्य दो बार टाइप नहीं करते: “do u ship to canada”, “Do you deliver to Canada?”, और “Can I order from Toronto?” तीन अलग keys हैं। lowercase करना और विराम चिह्न हटाना थोड़ा मदद करता है, लेकिन यह नहीं पहचान सकता कि यहाँ “deliver” और “ship” का एक ही अर्थ है, या कि Toronto का अर्थ Canada है।

आप जो चाहते हैं वह एक cache है जिसकी key अनुरोध का *अर्थ* है। ठीक यही एक embedding आपको देता है: एक vector जहाँ समान अर्थ एक-दूसरे के निकट बैठते हैं। कठिनाई यह है कि “निकट” मात्रा का मामला है, इसलिए cache अब एक ऐसे तरीके से ग़लत हो सकता है जैसे एक सटीक-मिलान cache कभी नहीं होता। “मैं अपना order कैसे रद्द करूँ?” और “मैं अपना subscription कैसे रद्द करूँ?” embedding क्षेत्र में बहुत निकट हैं और उन्हें बहुत अलग उत्तर चाहिए।

## संदर्भ और प्रभावी कारक

- **model calls धीमी और मीटर की हुई हैं।** सेकंडों की latency और प्रति-token billing हर बचाई call को मूल्यवान बनाती है।
- **प्राकृतिक भाषा का कोई विहित रूप नहीं।** सटीक-मिलान keys लगभग कभी नहीं दोहराती, इसलिए पारंपरिक caches चूकते हैं।
- **समानता समतुल्यता नहीं है।** दो अनुरोध निकट पड़ोसी हो सकते हैं और फिर भी अलग उत्तर चाहते हैं, इसलिए हर hit ग़लत होने का कुछ जोखिम वहन करता है।
- **उत्तर छिपे context पर निर्भर हो सकते हैं।** दो users से, या system prompt के दो versions के तहत, एक ही प्रश्न को अलग उत्तर चाहिए हो सकते हैं। एक cache जो उस context की अनदेखी करता है data लीक करता है या बासी व्यवहार परोसता है।
- **उत्तर बासी हो जाते हैं।** कीमतें, नीतियाँ, और stock स्तर बदलते हैं; एक cached उत्तर एक snapshot है।
- **cache स्वयं कुछ खर्च करता है।** हर lookup को एक embedding call और एक vector search चाहिए, जो हर miss पर latency जोड़ता है।

## समाधान

cache को एक [nearest neighbor search](https://en.wikipedia.org/wiki/Nearest_neighbor_search) समस्या मानें। हर अनुरोध के लिए, एक embedding गणना करें, सबसे समान के लिए उसी दायरे में संग्रहीत प्रविष्टियाँ search करें, और इसका उत्तर केवल तब परोसें जब समानता एक सीमा पार करे। एक miss पर, model को call करें, फिर अगली बार के लिए अनुरोध embedding और उत्तर संग्रहीत करें।

प्रतिभागी हैं:

- **Client**: application कोड जो अन्यथा model को सीधे call करता।
- **Embedder**: अनुरोध text को एक vector में बदलता है ([एम्बेडिंग](../एम्बेडिंग/) देखें)। आमतौर पर एक छोटा, सस्ता embedding model, generation model नहीं।
- **Vector index**: प्रविष्टियाँ संग्रहीत करता है और एक समानता माप द्वारा निकटतम पड़ोसी लौटाता है, सबसे अधिक [cosine similarity](https://en.wikipedia.org/wiki/Cosine_similarity)। production में यह एक [vector database](https://en.wikipedia.org/wiki/Vector_database) या एक मौजूदा store का एक vector विस्तार है।
- **दायरा key**: वह context जो समानता पर विचार किए जाने से पहले ही ठीक मेल खाना चाहिए, जैसे tenant, locale, model version, और system prompt version।
- **समानता नीति**: सीमा, साथ ही कोई अतिरिक्त जाँचें (सटीक-मिलान तेज़ पथ, entity जाँचें, एक सत्यापक) जो तय करती हैं कि एक उम्मीदवार hit गिना जाता है या नहीं।
- **प्रवेश और निष्कासन नीति**: कौन से उत्तर cache में अनुमत हैं, और वे कब समाप्त होते हैं।
- **Model client**: वास्तविक LLM call, misses पर उपयोग की जाती है।

आकार [कैश-असाइड](../कैश-असाइड/) जैसा ही है: cache में देखें, स्रोत पर लौटें, cache भरें। अंतर lookup है। Cache-Aside पूछता है “क्या यह key मौजूद है?” और एक निश्चित उत्तर पाता है। एक semantic cache पूछता है “क्या कुछ पर्याप्त निकट है?” और एक संभाव्य उत्तर पाता है, इसलिए आपको इसे एक classifier की तरह tune और निगरानी करनी होगी।

## संरचना

```mermaid
flowchart TD
    A[Client request] --> B[Normalize text and build scope key]
    B --> C{Exact match in scope?}
    C -- yes --> H[Return cached answer]
    C -- no --> D[Embed request]
    D --> E[Search vector index within scope]
    E --> F{Best similarity >= threshold<br/>and not expired?}
    F -- yes --> H
    F -- no --> G[Call LLM]
    G --> I{Answer cacheable?}
    I -- yes --> J[Store embedding, answer, expiry]
    I -- no --> K[Return answer]
    J --> K
```

एक अनुरोध पहले एक दायरा key और एक सामान्यीकृत रूप पाता है। सामान्यीकृत text पर एक सटीक-मिलान lookup लगभग मुफ़्त है और शाब्दिक दोहरावों को पकड़ता है। अगर वह चूकता है, अनुरोध embed होता है और केवल उसी दायरे में प्रविष्टियों के विरुद्ध तुलना किया जाता है। सीमा से ऊपर एक उम्मीदवार जो समाप्त नहीं हुआ एक hit है। अन्यथा model उत्तर देता है, और एक प्रवेश जाँच तय करती है कि संग्रहीत होने से पहले उस उत्तर का अन्य लोगों के लिए पुन: उपयोग हो सकता है या नहीं।

## उदाहरण

नीचे का cache स्व-निहित रहने के लिए एक in-memory index उपयोग करता है; production में आप उसी interface के पीछे `InMemoryVectorIndex` को एक vector database से बदलेंगे।

```typescript
export interface Embedder {
  embed(text: string): Promise<Float32Array>;
}

export interface CacheEntry {
  id: string;
  scope: string;
  normalized: string;
  vector: Float32Array;
  answer: string;
  expiresAt: number;
}

export interface VectorIndex {
  findExact(scope: string, normalized: string): Promise<CacheEntry | undefined>;
  nearest(scope: string, vector: Float32Array): Promise<{ entry: CacheEntry; score: number } | undefined>;
  upsert(entry: CacheEntry): Promise<void>;
}

function cosine(a: Float32Array, b: Float32Array): number {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na === 0 || nb === 0 ? 0 : dot / Math.sqrt(na * nb);
}

export class InMemoryVectorIndex implements VectorIndex {
  private readonly entries = new Map<string, CacheEntry[]>();

  async findExact(scope: string, normalized: string) {
    return this.entries.get(scope)?.find((e) => e.normalized === normalized);
  }

  async nearest(scope: string, vector: Float32Array) {
    let best: { entry: CacheEntry; score: number } | undefined;
    for (const entry of this.entries.get(scope) ?? []) {
      const score = cosine(vector, entry.vector);
      if (!best || score > best.score) best = { entry, score };
    }
    return best;
  }

  async upsert(entry: CacheEntry) {
    const list = this.entries.get(entry.scope) ?? [];
    this.entries.set(entry.scope, [...list.filter((e) => e.id !== entry.id), entry]);
  }
}

export interface SemanticCacheOptions {
  threshold: number; // e.g. 0.92 for cosine similarity
  ttlMs: number;
  now?: () => number;
}

export type CacheOutcome = "exact-hit" | "semantic-hit" | "miss";

export class SemanticCache {
  private readonly now: () => number;

  constructor(
    private readonly embedder: Embedder,
    private readonly index: VectorIndex,
    private readonly options: SemanticCacheOptions,
  ) {
    this.now = options.now ?? Date.now;
  }

  static normalize(text: string): string {
    return text.toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{N}\s]/gu, "").replace(/\s+/g, " ").trim();
  }

  async getOrCompute(
    scope: string,
    question: string,
    compute: () => Promise<{ answer: string; cacheable: boolean }>,
  ): Promise<{ answer: string; outcome: CacheOutcome; score?: number }> {
    const normalized = SemanticCache.normalize(question);
    const fresh = (e: CacheEntry) => e.expiresAt > this.now();

    const exact = await this.index.findExact(scope, normalized);
    if (exact && fresh(exact)) return { answer: exact.answer, outcome: "exact-hit", score: 1 };

    const vector = await this.embedder.embed(normalized);
    const candidate = await this.index.nearest(scope, vector);
    if (candidate && candidate.score >= this.options.threshold && fresh(candidate.entry)) {
      return { answer: candidate.entry.answer, outcome: "semantic-hit", score: candidate.score };
    }

    const { answer, cacheable } = await compute();
    if (cacheable) {
      await this.index.upsert({
        id: crypto.randomUUID(),
        scope,
        normalized,
        vector,
        answer,
        expiresAt: this.now() + this.options.ttlMs,
      });
    }
    return { answer, outcome: "miss", score: candidate?.score };
  }
}
```

यहाँ एक support सहायक में cache है। दायरे में वह सब शामिल है जो सही उत्तर बदलता है: locale, model, और system prompt का version। user के अपने order का उल्लेख करने वाले उत्तर cache योग्य नहीं हैं, क्योंकि वे एक समान प्रश्न पूछने वाले अगले व्यक्ति को लीक होंगे।

```typescript
interface SupportRequest {
  locale: "en-US" | "fr-CA";
  question: string;
  customerId: string;
}

declare const embedder: Embedder;
declare function askModel(req: SupportRequest): Promise<{ text: string; usedCustomerData: boolean }>;
declare const metrics: { increment(name: string, tags: Record<string, string>): void };

const MODEL = "support-model-2026-10";
const PROMPT_VERSION = "support-prompt-v14";

const faqCache = new SemanticCache(embedder, new InMemoryVectorIndex(), {
  threshold: 0.93,
  ttlMs: 24 * 60 * 60 * 1000,
});

export async function answerSupportQuestion(req: SupportRequest): Promise<string> {
  const scope = [req.locale, MODEL, PROMPT_VERSION].join("|");

  const result = await faqCache.getOrCompute(scope, req.question, async () => {
    const reply = await askModel(req);
    return { answer: reply.text, cacheable: !reply.usedCustomerData };
  });

  metrics.increment("support.cache", { outcome: result.outcome });
  return result.answer;
}
```

तीन विकल्प अधिकांश सुरक्षा वहन करते हैं। सीमा ऊँची है, क्योंकि एक झूठा hit एक miss से बदतर है। दायरा string का मतलब है कि एक prompt बदलाव पुराने निर्देशों के तहत लिखे उत्तर परोसने के बजाय चुपचाप एक ताज़ा cache शुरू करता है। और प्रवेश जाँच व्यक्तिगत उत्तरों को पूरी तरह बाहर रखती है।

## कब उपयोग करें

- एक उच्च-मात्रा सहायक या search सुविधा जहाँ कुछ सौ इरादे अधिकांश traffic के लिए ज़िम्मेदार हैं (support FAQs, आंतरिक help desks, product प्रश्न)।
- उत्तर प्रश्न और साझा ज्ञान पर निर्भर हैं, इस पर नहीं कि कौन पूछ रहा है।
- एक थोड़ा अपूर्ण लेकिन समझदार उत्तर स्वीकार्य है, या एक hit को “समान प्रश्न” label के साथ दिखाया जा सकता है।
- model लागत या latency एक वास्तविक बाधा है, और आप hit दर और झूठी-hit दर माप सकते हैं।
- आप पहले से अन्य कारणों से embeddings गणना करते हैं, जैसे [रिट्रीवल-ऑगमेंटेड जनरेशन](../रिट्रीवल-ऑगमेंटेड-जनरेशन/), इसलिए अतिरिक्त lookup सस्ता है।

## कब उपयोग न करें

- उत्तर प्रति-user data, live स्थिति, या tool calls पर निर्भर हैं (order status, account शेष, inventory)। इसके बजाय retrieved तथ्यों को cache करें, या बिल्कुल नहीं।
- छोटे शब्द अंतर उत्तर बदलते हैं: क़ानूनी, चिकित्सा, या वित्तीय प्रश्न जहाँ “क्या मैं कर सकता हूँ” और “क्या मैं नहीं कर सकता” कभी नहीं टकराने चाहिए।
- traffic ज़्यादातर अद्वितीय है, जैसे खुले-अंत वाला रचनात्मक लेखन या लंबी बहु-turn बातचीत, इसलिए hits दुर्लभ होंगे और हर miss एक embedding के लिए भुगतान करता है।
- आपको हर अनुरोध के लिए नियतात्मक, audit योग्य व्यवहार चाहिए। इसके बजाय एक विहित input पर एक सटीक-मिलान cache या [मेमोइज़ेशन](../मेमोइज़ेशन/) उपयोग करें।
- आपका लक्ष्य एक लंबे, निश्चित prompt prefix का पुन: उपयोग है। प्रदाता-पक्ष prompt caching बिना सटीकता जोखिम के वह करती है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| दोहराव वाले traffic पर बड़ी लागत और latency बचत | एक hit आत्मविश्वास से ग़लत हो सकता है, जो एक सटीक cache कभी नहीं होता |
| व्याख्याएँ पकड़ता है जो सटीक keys चूकती हैं | सीमा tuning को labeled data और निरंतर निगरानी चाहिए |
| rate-सीमित model APIs पर भार घटाता है | हर miss अब एक embedding और एक vector search के लिए भुगतान करता है |
| एक ही इरादे को सुसंगत उत्तर देता है | अगर दायरा या प्रवेश ग़लत है तो एक user का उत्तर दूसरे को लीक होने का जोखिम |
| किसी भी model प्रदाता के साथ काम करता है | जब तथ्य, prompts, या models बदलते हैं तो cached उत्तर बासी हो जाते हैं |

केंद्रीय तनाव hit दर बनाम सटीकता है। सीमा घटाएँ और cache अधिक अनुरोध परोसता है, और उनमें से अधिक ग़लत। इसे बढ़ाएँ और cache सुरक्षित और लगभग बेकार हो जाता है। इसे data से तय करें: सीमा-निकट अनुरोधों के जोड़ों का नमूना लें, label करें कि cached उत्तर स्वीकार्य था या नहीं, और वह सीमा चुनें जो झूठी-hit दर को product स्वामी के साथ सहमत एक budget के नीचे रखे। फिर नमूना लेते रहें, क्योंकि traffic भटकता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **समानता से पहले दायरा।** index को उस सब द्वारा विभाजित करें जो सही उत्तर बदलता है: tenant, locale, model, system prompt version, और retrieval corpus version। उन्हें अलग करने के लिए कभी embedding पर निर्भर न रहें।
- **पहले सामान्यीकृत करें, फिर embed करें।** सामान्यीकृत text पर एक सस्ता सटीक-मिलान lookup एक embedding call के बिना शाब्दिक दोहरावों को पकड़ता है।
- **निषेध और entities का ध्यान रखें।** embeddings “cancel order” और “cancel subscription” को धुंधला करते हैं। कुछ टीमें समानता के ऊपर एक entity या keyword जाँच जोड़ती हैं, या hit परोसने से पहले एक छोटे model से पुष्टि करवाती हैं कि cached प्रश्न और नया वाला समतुल्य हैं।
- **सावधानी से प्रवेश दें।** personal data, tool परिणामों, या विफल [गार्डरेल](../गार्डरेल/) जाँचों से उत्पन्न उत्तरों को cache न करें। केवल वे उत्तर cache करें जो आप दायरे में किसी भी user को दिखाकर ख़ुश होंगे।
- **बदलाव पर समाप्त करें।** एक time-to-live उपयोग करें, और जब knowledge base या prompt बदले तब दायरा key में एक version भी बढ़ाएँ।
- **चार संख्याएँ मापें।** hit दर, झूठी-hit दर (नमूना लिए मानव या [LLM-ऐज़-ए-जज](../llm-ऐज़-ए-जज/) समीक्षा से), misses पर जोड़ी latency, और बचाया पैसा।
- **पैमाने पर index चयन मायने रखता है।** brute-force search हज़ारों प्रविष्टियों के लिए ठीक है; उससे आगे [Hierarchical Navigable Small World](https://en.wikipedia.org/wiki/Hierarchical_navigable_small_world) (HNSW) graphs जैसा एक अनुमानित index उपयोग करें।
- **prompt caching जैसा नहीं।** प्रदाता prompt caching एक समान prompt prefix के लिए model की आंतरिक स्थिति संग्रहीत करती है और फिर भी generation चलाती है। यह सटीक, सुरक्षित है, और input tokens पर बचत करती है। एक semantic cache model call को पूरी तरह छोड़ देता है और एक संग्रहीत output लौटाता है। वे अच्छी तरह जुड़ते हैं।
- **routing के साथ जोड़ें।** एक semantic cache अक्सर [LLM रूटिंग](../llm-रूटिंग/) से पहले पहला चरण है: पहले cached उत्तर, फिर एक छोटा model, अंत में एक बड़ा model।

## ज्ञात उपयोग

- जीपीटीकैश, ज़िलिज़ का एक ओपन-सोर्स अर्थ-आधारित कैश, फ़ू बैंग के 2023 पेपर में वर्णित, बदलने योग्य एम्बेडर, वेक्टर स्टोर, और समानता मूल्यांकक के साथ।
- एज़्योर Cosmos DB अपने vector search का उपयोग करके LLM applications के लिए एक semantic cache पैटर्न प्रलेखित करता है।
- रेडिसवीएल, Python के लिए Redis vector library, LLM प्रतिक्रियाओं के लिए एक semantic cache ship करती है।
- लैंगचेन Redis सहित कई vector stores द्वारा समर्थित semantic cache integrations प्रदान करता है।

## संबंधित पैटर्न

- [कैश-असाइड](../कैश-असाइड/): सटीक keys के साथ वही look-aside प्रवाह; एक semantic cache key lookup को एक समानता search से बदलता है।
- [मेमोइज़ेशन](../मेमोइज़ेशन/): सटीक arguments द्वारा शुद्ध function परिणामों को cache करता है; निर्माण द्वारा सही, एक semantic cache के विपरीत।
- [एम्बेडिंग](../एम्बेडिंग/): वे vectors प्रदान करते हैं जिनकी cache तुलना करता है।
- [रिट्रीवल-ऑगमेंटेड जनरेशन](../रिट्रीवल-ऑगमेंटेड-जनरेशन/): समाप्त उत्तरों के बजाय दस्तावेज़ खोजने के लिए वही embedding और vector search तंत्र उपयोग करता है।
- [LLM रूटिंग](../llm-रूटिंग/): तय करती है कि कौन सा model एक miss संभालता है; cache अक्सर सबसे सस्ता route है।
- [गार्डरेल](../गार्डरेल/): जाँचें जो एक उत्तर के cache में प्रवेश से पहले और एक hit परोसे जाने से पहले चलती हैं।
- [कॉन्टेक्स्ट विंडो प्रबंधन](../कॉन्टेक्स्ट-विंडो-प्रबंधन/): model तक पहुँचने वाली हर call की लागत घटाता है।

## संदर्भ और आगे पढ़ने के लिए

- Fu Bang, “GPTCache: An Open-Source Semantic Cache for LLM Applications Enabling Faster Answers and Cost Savings”, Proceedings of the 3rd Workshop for Natural Language Processing Open Source Software (NLP-OSS 2023), Association for Computational Linguistics, 2023। <https://aclanthology.org/2023.nlposs-1.24/>
- GPTCache project repository, Zilliz। <https://github.com/zilliztech/GPTCache>
- Microsoft, “Semantic cache for large language models”, Azure Cosmos DB दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/azure/cosmos-db/gen-ai/semantic-cache>
- Anthropic, “Prompt caching”, Claude developer दस्तावेज़ीकरण। <https://platform.claude.com/docs/en/build-with-claude/prompt-caching>
- Yu. A. Malkov और D. A. Yashunin, “Efficient and Robust Approximate Nearest Neighbor Search Using Hierarchical Navigable Small World Graphs”, IEEE Transactions on Pattern Analysis and Machine Intelligence, 2020। <https://arxiv.org/abs/1603.09320>
- Nils Reimers और Iryna Gurevych, “Sentence-BERT: Sentence Embeddings using Siamese BERT-Networks”, EMNLP-IJCNLP 2019। <https://arxiv.org/abs/1908.10084>
- Wikipedia, “Cache (computing)”। <https://en.wikipedia.org/wiki/Cache_(computing)>
- Wikipedia, “Vector database”। <https://en.wikipedia.org/wiki/Vector_database>
