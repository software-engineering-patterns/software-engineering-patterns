---
title: शफ़ल शार्डिंग
slug: शफ़ल-शार्डिंग
category: resilience
kind: pattern
summary: हर ग्राहक को एक साझा pool से workers का अपना छोटा, छद्म-यादृच्छिक रूप से चुना संयोजन दें, ताकि एक ग्राहक द्वारा पैदा हुई समस्या केवल उन थोड़े दूसरों को प्रभावित करे जिनके संयोजन उससे पूरी तरह ओवरलैप करते हैं।
aliases:
  - शफ़ल शार्डिंग
  - फेंटी हुई शार्डिंग
  - Shuffle Sharding
  - Shuffle Shards
tags:
  - fault-isolation
  - multi-tenancy
  - availability
  - cloud
related:
  - शार्डिंग
  - बल्कहेड
  - सेल-आधारित-आर्किटेक्चर
  - कंसिस्टेंट-हैशिंग
  - थ्रॉटलिंग
  - रेट-लिमिटिंग
  - रीट्राई
  - क्वारंटीन
---
# शफ़ल शार्डिंग

## सारांश

शफ़ल शार्डिंग हर ग्राहक (tenant, domain, खाता) को एक साझा बेड़े में workers के एक छोटे उपसमूह को सौंपता है, ऐसे चुना कि अलग ग्राहकों को अलग संयोजन मिलें। जब एक ग्राहक ऐसा ट्रैफ़िक भेजता है जो उसके workers को crash या अभिभूत करता है, तो केवल वे ग्राहक सर्विस खोते हैं जिनका उपसमूह ख़राब वाले से पूरी तरह ओवरलैप करता है, और पर्याप्त workers के साथ वह एक छोटा अंश है। clients अपने उपसमूह के workers में पुनःप्रयास करते हैं, इसलिए आंशिक ओवरलैप की लागत कम है।

## अन्य नाम

शफ़ल shards (shuffle shards)। इस तकनीक को Amazon Web Services के इंजीनियरों ने सार्वजनिक रूप से वर्णित किया, विशेष रूप से Colm MacCárthaigh, जिन्होंने इसे Amazon Route 53 में उपयोग किया।

## उद्देश्य

एक बहु-tenant बेड़े में एक अकेले ग्राहक द्वारा पैदा हुई विफलता के विस्फोट दायरे को सादी sharding से प्राप्त होने वाले से कहीं नीचे सिकोड़ें, हर ग्राहक को समर्पित hardware दिए बिना।

## समस्या

एक software-as-a-service प्लेटफ़ॉर्म एक load balancer के पीछे आठ समान सर्वरों के बेड़े पर कुछ हज़ार व्यापारियों के लिए एक ऑर्डर-ग्रहण API चलाता है। एक व्यापारी का एकीकरण एक विकृत थोक request भेजना शुरू करता है जो एक parser bug ट्रिगर करता है और उसे प्राप्त करने वाले सर्वर को crash करता है। client, बेशक, पुनःप्रयास करता है। एक मिनट के भीतर request हर सर्वर पर जा चुका है, सभी आठ crash-loop में हैं, और हर व्यापारी बंद है। एक ग्राहक का ख़राब input सबका outage बन गया, क्योंकि एक पूरी तरह साझा बेड़े में हर ग्राहक हर दूसरे के साथ भाग्य साझा करता है।

क्लासिक सुधार [शार्डिंग](../शार्डिंग/) है: बेड़े को दो-दो सर्वरों के चार shards में बाँटें और हर व्यापारी को एक shard सौंपें। अब ज़हरीला request केवल एक shard गिराता है, और विस्फोट दायरा व्यापारियों के 100 प्रतिशत से 25 प्रतिशत तक गिरता है। यह बेहतर है, और यह फिर भी आपके ग्राहकों का एक चौथाई है। इसे कम करने के लिए आपको अधिक, छोटे shards चाहिए, जिसका मतलब प्रति व्यापारी कम अतिरेक है, या अधिक सर्वर, जो पैसा ख़र्च करता है। शफ़ल शार्डिंग उन्हीं आठ सर्वरों से कहीं छोटा विस्फोट दायरा पाता है।

## संदर्भ और प्रभावी कारक

- **बहु-tenancy कुशल है।** कई ग्राहकों के बीच एक बेड़ा साझा करना उपयोग ऊँचा और लागत कम रखता है। प्रति ग्राहक समर्पित क्षमता आमतौर पर अवहनीय है।
- **कुछ विफलताएँ ग्राहक का अनुसरण करती हैं।** ज़हरीले requests, अपमानजनक ट्रैफ़िक, एक domain पर लक्षित एक [denial-of-service attack](https://en.wikipedia.org/wiki/Denial-of-service_attack), या एक tenant की विकृत query: ये वहाँ जाती हैं जहाँ उस ग्राहक का ट्रैफ़िक जाता है, पुनःप्रयास पर भी।
- **पुनःप्रयास क्षति फैलाते हैं।** दूसरे सर्वर पर पुनःप्रयास करने वाला एक client यादृच्छिक दोषों के लिए अच्छी बात है और ग्राहक-विशिष्ट वालों के लिए बुरी।
- **प्रति ग्राहक अतिरेक अभी भी मायने रखता है।** हर ग्राहक को एक से अधिक worker चाहिए ताकि साधारण एकल-सर्वर विफलताएँ उसे प्रभावित न करें।
- **बेड़े का आकार लागत से तय है।** आप अधिक सर्वर ख़रीदे बिना बेहतर अलगाव चाहते हैं।
- **routing सस्ती और सुसंगत होनी चाहिए।** हर router, client, या DNS response को गर्म पथ पर एक lookup के बिना हर ग्राहक के workers पर सहमत होना चाहिए।

## समाधान

बेड़े को कुछ असंयुक्त shards में काटने के बजाय, हर ग्राहक को एक *शफ़ल shard* दें: बेड़े के n में से चुने k workers का एक संयोजन। अलग ग्राहकों को अलग संयोजन मिलते हैं। चूँकि संभव संयोजनों की संख्या [binomial coefficient](https://en.wikipedia.org/wiki/Binomial_coefficient) “n में से k” है, एक छोटा बेड़ा भी कई अलग shards देता है। n = 8 और k = 2 के साथ, चार असंयुक्त shards के बजाय 28 संयोजन हैं।

अब ज़हरीले request को फिर से trace करें। यह व्यापारी A के शफ़ल shard के दो workers गिराता है। एक और व्यापारी अपने *सभी* workers केवल तभी खोता है जब उसका संयोजन वही जोड़ी हो, जो एक यादृच्छिक असाइनमेंट के लिए 28 में 1 की संभावना (लगभग 3.6 प्रतिशत) से होता है, सादी sharding के 25 प्रतिशत की तुलना में। लगभग आधे व्यापारी दो में से एक worker साझा करते हैं, लेकिन उनके पास फिर भी एक स्वस्थ दूसरा worker है, और अपने shard के भीतर पुनःप्रयास करने वाला एक client काम करता रहता है। अंकगणित पैमाने के साथ तेज़ी से सुधरता है: Route 53 हर hosted zone को 2,048 virtual name servers में से चार name servers सौंपता है, जो लगभग 730 अरब संयोजन देता है।

प्रतिभागी हैं:

- **Worker pool**: n विनिमेय workers (सर्वर, कतारें, partitions, name servers)।
- **Shard असाइनमेंट**: ग्राहक पहचान से k workers तक एक नियतात्मक फ़ंक्शन, आमतौर पर hash-आधारित ताकि हर router बिना समन्वय के वही उत्तर गणना करे, या एक संग्रहित असाइनमेंट जो किन्हीं दो ग्राहकों के बीच एक अधिकतम ओवरलैप की गारंटी देता है।
- **Shard-सचेत router या client**: हर ग्राहक के requests केवल उसके k workers को भेजता है, और उनमें पुनःप्रयास करता है।
- **दोष-सहिष्णु client व्यवहार**: विफलता पर, उसी shard में एक और worker आज़माएँ; कभी उसके बाहर के workers पर न फैलें, वरना अलगाव चला गया।

शफ़ल शार्डिंग अपने रिश्तेदारों से इस बात में भिन्न है कि यह क्या अलग करता है। [शार्डिंग](../शार्डिंग/) *डेटा* को विभाजित करता है ताकि हर item एक स्थान पर रहे; शफ़ल शार्डिंग stateless या प्रतिकृत क्षमता पर *ग्राहकों के भाग्य* को अलग करने के बारे में है। एक [बल्कहेड](../बल्कहेड/) संसाधनों को निश्चित डिब्बों में काटता है; शफ़ल शार्डिंग ओवरलैप करते डिब्बे बनाता है, भौतिक संसाधनों की अनुमति से कहीं अधिक। [सेल-आधारित आर्किटेक्चर](../सेल-आधारित-आर्किटेक्चर/) एक stack की पूरी, असंयुक्त कॉपियाँ बनाता है; शफ़ल शार्डिंग अक्सर एक cell के *अंदर*, या उसके hosts में चलता है। [कंसिस्टेंट हैशिंग](../कंसिस्टेंट-हैशिंग/) nodes बदलने पर न्यूनतम गति के साथ keys रखता है; इसका एक निकट रिश्तेदार एक शफ़ल shard असाइनमेंट लागू कर सकता है, जैसा नीचे का उदाहरण करता है।

## संरचना

```mermaid
flowchart LR
    A[Merchant A] --> W1
    A --> W4
    B[Merchant B] --> W1
    B --> W6
    C[Merchant C] --> W3
    C --> W4
    D[Merchant D] --> W2
    D --> W7
    subgraph Pool[Worker pool, n = 8, k = 2]
        W1[w1]
        W2[w2]
        W3[w3]
        W4[w4]
        W5[w5]
        W6[w6]
        W7[w7]
        W8[w8]
    end
```

अगर व्यापारी A का ज़हरीला request w1 और w4 को मारता है, तो व्यापारी B के पास अभी भी w6 है, व्यापारी C के पास अभी भी w3 है, और व्यापारी D अछूता है। केवल ठीक {w1, w4} सौंपा गया एक व्यापारी पूरी तरह बंद होगा। हर व्यापारी का client अपने दो workers जानता है और उनके बीच पुनःप्रयास करता है।

## उदाहरण

असाइनमेंट [rendezvous hashing](https://en.wikipedia.org/wiki/Rendezvous_hashing) उपयोग करता है: हर worker को व्यापारी ID के साथ hash करके अंक दें, और k उच्चतम अंक लें। हर router साझा स्टेट के बिना वही shard गणना करता है, और जब एक worker जोड़ा या हटाया जाता है, तो केवल वे व्यापारी बदलते हैं जिनके शीर्ष-k समूह में वह शामिल था।

```typescript
import { createHash } from "node:crypto";

function score(customerId: string, workerId: string): bigint {
  return createHash("sha256").update(`${customerId}|${workerId}`).digest().readBigUInt64BE(0);
}

/** Deterministically picks shardSize workers for a customer (top-k rendezvous hashing). */
export function shuffleShard(customerId: string, workerIds: readonly string[], shardSize: number): string[] {
  if (shardSize < 1 || shardSize > workerIds.length) {
    throw new RangeError(`shard size ${shardSize} invalid for ${workerIds.length} workers`);
  }
  return workerIds
    .map((id) => ({ id, score: score(customerId, id) }))
    .sort((a, b) => (a.score === b.score ? 0 : a.score > b.score ? -1 : 1))
    .slice(0, shardSize)
    .map((entry) => entry.id);
}

function choose(n: number, k: number): number {
  let result = 1;
  for (let i = 1; i <= k; i++) result = (result * (n - k + i)) / i;
  return Math.round(result);
}

/** Odds that a random other customer shares all, or at least one, of a shard's workers. */
export function overlapOdds(workers: number, shardSize: number) {
  const shards = choose(workers, shardSize);
  return {
    distinctShards: shards,
    fullOverlap: 1 / shards,
    anyOverlap: 1 - choose(workers - shardSize, shardSize) / shards,
  };
}

console.log(overlapOdds(8, 2));   // { distinctShards: 28, fullOverlap: ~0.036, anyOverlap: ~0.46 }
console.log(overlapOdds(100, 5)); // 75,287,520 shards; full overlap about 1 in 75 million
```

router हर व्यापारी के requests केवल उसके shard को भेजता है। यह भार फैलाने के लिए shard के भीतर एक यादृच्छिक worker से शुरू करता है, और एक विफलता पर उसी shard में अगला worker आज़माता है। यह कभी shard से बाहर नहीं निकलता, क्योंकि बाहर निकलना ठीक वही है जिसने एक ज़हरीले request को पूरा बेड़ा गिराने दिया।

```typescript
export interface OrderBatch {
  merchantId: string;
  orders: { externalId: string; totalCents: number }[];
}

export interface IngestionWorker {
  readonly id: string;
  ingest(batch: OrderBatch, signal: AbortSignal): Promise<{ accepted: number }>;
}

export class ShardExhaustedError extends Error {
  constructor(merchantId: string, public readonly causes: unknown[]) {
    super(`all workers in the shard for merchant ${merchantId} failed`);
    this.name = "ShardExhaustedError";
  }
}

export class ShuffleShardRouter {
  private readonly workers: Map<string, IngestionWorker>;

  constructor(workers: IngestionWorker[], private readonly shardSize: number, private readonly timeoutMs = 2_000) {
    this.workers = new Map(workers.map((worker) => [worker.id, worker]));
  }

  shardFor(merchantId: string): string[] {
    return shuffleShard(merchantId, [...this.workers.keys()], this.shardSize);
  }

  async ingest(batch: OrderBatch): Promise<{ accepted: number; workerId: string }> {
    const shard = this.shardFor(batch.merchantId);
    const start = Math.floor(Math.random() * shard.length);
    const causes: unknown[] = [];

    for (let attempt = 0; attempt < shard.length; attempt++) {
      const workerId = shard[(start + attempt) % shard.length]!;
      const worker = this.workers.get(workerId)!;
      try {
        const result = await worker.ingest(batch, AbortSignal.timeout(this.timeoutMs));
        return { ...result, workerId };
      } catch (error) {
        causes.push(error); // try the next worker in this shard, never outside it
      }
    }
    throw new ShardExhaustedError(batch.merchantId, causes);
  }
}
```

उपयोग सामान्य है। ध्यान दें कि shard आकार एक product निर्णय है: k = 2 प्रति व्यापारी एक साधारण worker विफलता सहता है; k = 3 दो सहता है, हर worker साझा करने वाले अधिक व्यापारियों की क़ीमत पर।

```typescript
declare function connectWorker(id: string): IngestionWorker;

const fleet = ["w1", "w2", "w3", "w4", "w5", "w6", "w7", "w8"].map(connectWorker);
const router = new ShuffleShardRouter(fleet, 2);

console.log(router.shardFor("merchant-acme")); // for example [ 'w3', 'w7' ]

const receipt = await router.ingest({
  merchantId: "merchant-acme",
  orders: [{ externalId: "A-1001", totalCents: 4_599 }],
});
console.log(`accepted ${receipt.accepted} orders on ${receipt.workerId}`);
```

## कब उपयोग करें

- विनिमेय workers का एक बहु-tenant बेड़ा जहाँ कुछ विफलताएँ एक विशिष्ट ग्राहक द्वारा ट्रिगर होती हैं और उसका अनुसरण करती हैं: ज़हरीले requests, अपमानजनक भार, लक्षित हमले।
- आप पहले से shard करते हैं, और एक shard का विस्फोट दायरा अभी भी बहुत बड़ा है।
- समर्पित प्रति-ग्राहक क्षमता बहुत महँगी है, लेकिन आप उसका अधिकांश अलगाव चाहते हैं।
- clients या routers को shard-सचेत बनाया जा सकता है और वे workers के एक निश्चित समूह में पुनःप्रयास कर सकते हैं (DNS name server समूह, client libraries, एक routing परत)।
- बेड़ा इतना बड़ा है कि n में से k बड़ा है; n बढ़ने के साथ अलगाव नाटकीय रूप से सुधरता है।

## कब उपयोग न करें

- विफलताएँ ग्राहक-सहसंबद्ध नहीं, जैसे एक साझा डेटाबेस outage या हर worker पर एक ख़राब तैनाती। शफ़ल शार्डिंग उनके लिए कुछ नहीं करता; [सेल-आधारित आर्किटेक्चर](../सेल-आधारित-आर्किटेक्चर/) और चरणबद्ध तैनातियाँ उपयोग करें।
- workers stateful हैं और हर ग्राहक का डेटा एक स्थान पर रहना चाहिए। डेटा के लिए साधारण [शार्डिंग](../शार्डिंग/) उपयोग करें, और शफ़ल शार्डिंग पर केवल सामने की stateless परत के लिए विचार करें।
- बेड़ा बहुत छोटा है (तीन या चार workers)। मायने रखने के लिए बहुत कम संयोजन हैं।
- आप routing या client पुनःप्रयास व्यवहार नियंत्रित नहीं कर सकते, इसलिए requests वैसे भी किसी भी worker पर फैलेंगे।
- कुछ ग्राहक इतने बड़े हैं कि उन्हें बेड़े का अधिकांश चाहिए। इसके बजाय उन्हें समर्पित क्षमता दें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| एक ग्राहक-ट्रिगर विफलता का विस्फोट दायरा 1/shards से लगभग 1/(n में से k) तक गिरता है | हर ग्राहक को केवल k workers मिलते हैं, जो उसका चरम throughput सीमित करता है |
| सादी sharding जैसा ही hardware उपयोग करता है | routing और clients को shard-सचेत होना चाहिए और सही ढंग से पुनःप्रयास करना चाहिए |
| असाइनमेंट एक lookup सर्विस के बिना नियतात्मक रूप से गणना हो सकता है | बेड़े के बदलाव कुछ ग्राहकों को workers के बीच ले जाते हैं; caches और connections reset होते हैं |
| shard-भीतर पुनःप्रयासों से आंशिक ओवरलैप झेलने योग्य है | यादृच्छिक असाइनमेंट फिर भी दो ग्राहकों को समान shards दे सकता है जब तक आप जाँचें नहीं |
| cells, throttling, और संगरोध के साथ अच्छी तरह जुड़ता है | “ग्राहक X shard 3 पर है” से समझाना और debug करना कठिन |

केंद्रीय तनाव प्रति-ग्राहक क्षमता और अलगाव के बीच है। एक बड़ा k हर ग्राहक को अधिक अतिरेक और अधिक throughput देता है, लेकिन अधिक ग्राहक हर worker साझा करते हैं। एक छोटा k बेहतर अलग करता है लेकिन हर ग्राहक को कम workers के साथ छोड़ता है। हर ग्राहक को चाहिए अतिरेक से k चुनें (आमतौर पर दो से चार), फिर अलगाव ख़रीदने के लिए n बढ़ाएँ। शफ़ल शार्डिंग एक विफलता को रोकने के बजाय सीमित भी करता है, इसलिए ट्रिगर करने वाली घटना को दुर्लभ बनाने के लिए इसे प्रति-ग्राहक [थ्रॉटलिंग](../थ्रॉटलिंग/) या [रेट लिमिटिंग](../रेट-लिमिटिंग/) के साथ जोड़ें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **केवल shard के भीतर पुनःप्रयास करें।** सबसे सामान्य एकल ग़लती एक client या load balancer है जो “किसी भी स्वस्थ worker” पर पीछे हटता है। यह हर ग्राहक के भाग्य को फिर से जोड़ देता है।
- **समान shards की जाँच करें।** hash-आधारित असाइनमेंट, दुर्लभ रूप से, दो बड़े ग्राहकों को एक ही संयोजन दे सकता है। AWS की open-source Infima library में एक stateful shuffle sharder शामिल है जो पहले से सौंपे गए shards से बहुत अधिक ओवरलैप करने वाले shards देने से बचता है; आप असाइनमेंट संग्रहित भी कर सकते हैं और मौजूदा बड़े tenants से बहुत अधिक ओवरलैप करने वाले एक नए को अस्वीकार कर सकते हैं।
- **असाइनमेंट स्थिर रखें।** rendezvous या consistent hashing बेड़ा बदलने पर फिर से फेंटना सीमित करता है। एक सूची पर एक सादा seeded shuffle सूची बदलने पर सबको फिर से फेंटता है।
- **संगरोध के साथ जोड़ें।** एक बार जब आप जान लें कि कौन सा ग्राहक विफलता ट्रिगर कर रहा है, तो उसे एक अलग pool ([क्वारंटीन](../क्वारंटीन/)) में ले जाएँ या ज़हरीले request को अवरुद्ध करें, ताकि उसके workers उबर सकें।
- **हर परत पर shard करें।** अलगाव केवल सबसे कम-sharded परत जितना अच्छा है। अगर हर ग्राहक अभी भी एक कतार या एक डेटाबेस connection pool साझा करता है, तो वही विस्फोट दायरा है।
- **प्रति-worker गर्म स्थानों पर नज़र रखें।** छोटे n के साथ, यादृच्छिक असाइनमेंट कई भारी ग्राहकों को एक worker पर रख सकता है। प्रति-worker भार की निगरानी करें और अपवादों के लिए असाइनमेंट समायोजित करें।
- **अनुकरण करें।** rollout से पहले, अपनी वास्तविक ग्राहक सूची पर ओवरलैप आँकड़े गणना करें, और एक ग्राहक के लिए एक ज़हरीला request inject करके और मापकर टेस्ट करें कि कितने दूसरे सर्विस खोते हैं।

## ज्ञात उपयोग

- अमेज़न Route 53 हर hosted zone को एक बड़े pool से निकाले चार name servers का एक समूह सौंपता है, ताकि एक domain पर एक denial-of-service हमला दूसरे domains के लिए DNS न गिराए।
- एडब्ल्यूएस Amazon Builders' Library में कई सर्विसों में शफ़ल शार्डिंग को एक कार्यभार अलगाव तकनीक के रूप में वर्णित करता है।
- एडब्ल्यूएस Labs की open-source Infima library (Java) सरल और stateful shuffle sharders और zone-सचेत sharding के लिए उपयोगिताएँ देती है।
- ग्राफ़ाना Mimir और Grafana Loki शोरगुल वाले tenants को अलग करने के लिए ingesters और दूसरे components में tenants की शफ़ल शार्डिंग का समर्थन करते हैं।

## संबंधित पैटर्न

- [शार्डिंग](../शार्डिंग/): डेटा को असंयुक्त shards में विभाजित करता है; शफ़ल शार्डिंग हर ग्राहक को workers का एक ओवरलैप करता संयोजन देता है।
- [बल्कहेड](../बल्कहेड/): संसाधनों के निश्चित डिब्बे; शफ़ल shards कई ओवरलैप करते डिब्बे हैं।
- [सेल-आधारित आर्किटेक्चर](../सेल-आधारित-आर्किटेक्चर/): पूरे stacks अलग करता है; शफ़ल शार्डिंग अक्सर एक cell के अंदर चलता है।
- [कंसिस्टेंट हैशिंग](../कंसिस्टेंट-हैशिंग/): worker समूह बदलने पर स्थिर असाइनमेंट गणना करने का एक तरीक़ा।
- [थ्रॉटलिंग](../थ्रॉटलिंग/) और [रेट लिमिटिंग](../रेट-लिमिटिंग/): एक ग्राहक के अपने shard को अधिभारित करने की संभावना घटाते हैं।
- [रीट्राई](../रीट्राई/): अलगाव बनाए रखने के लिए shard तक सीमित होना चाहिए।
- [क्वारंटीन](../क्वारंटीन/): एक पहचाने अपराधी को साझा pool से बाहर ले जाता है।

## संदर्भ और आगे पढ़ने के लिए

- Colm MacCárthaigh, “Workload isolation using shuffle-sharding”, Amazon Builders' Library। <https://aws.amazon.com/builders-library/workload-isolation-using-shuffle-sharding/>
- Colm MacCárthaigh, “Shuffle Sharding: Massive and Magical Fault Isolation”, AWS Architecture Blog, 2014। <https://aws.amazon.com/blogs/architecture/shuffle-sharding-massive-and-magical-fault-isolation/>
- AWS Labs, Route 53 Infima library। <https://github.com/awslabs/route53-infima>
- Amazon Web Services, *AWS Fault Isolation Boundaries* whitepaper।
- David G. Thaler और Chinya V. Ravishankar, “Using name-based mappings to increase hit rates”, *IEEE/ACM Transactions on Networking*, 1998। rendezvous hashing का मूल विवरण।
- Wikipedia, “Rendezvous hashing”। <https://en.wikipedia.org/wiki/Rendezvous_hashing>
- Microsoft, “Sharding pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/sharding>
