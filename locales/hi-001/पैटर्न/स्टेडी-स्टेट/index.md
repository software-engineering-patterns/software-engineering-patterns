---
title: स्टेडी स्टेट
slug: स्टेडी-स्टेट
category: resilience
kind: pattern
summary: हर उस तंत्र के लिए जो एक संसाधन जमा करता है, जैसे डेटा, logs, cache प्रविष्टियाँ, या फ़ाइलें, एक मिलान तंत्र बनाएँ जो उसे पुनर्चक्रित करे, ताकि सिस्टम बिना मानव सफ़ाई के अनिश्चित काल तक चल सके।
aliases:
  - स्थिर अवस्था
  - स्टेडी स्टेट
  - स्व-सफ़ाई सिस्टम
  - Steady State
  - Self-Cleaning System
tags:
  - stability
  - operations
  - data-retention
  - capacity
related:
  - स्टैटिक-स्टेबिलिटी
  - बल्कहेड
  - हेल्थ-एंडपॉइंट-मॉनिटरिंग
  - कैश-असाइड
  - लोड-शेडिंग
  - वॉचडॉग-टाइमर
  - आइडेम्पोटेंसी-की
---
# स्टेडी स्टेट

## सारांश

स्थिर अवस्था यह सुनिश्चित करने का अनुशासन है कि एक सिस्टम महीनों तक बिना किसी के login करके उसे साफ़ किए चल सके। समय के साथ बढ़ने वाले हर संसाधन, जैसे डेटाबेस rows, log फ़ाइलें, cache प्रविष्टियाँ, अस्थायी फ़ाइलें, कतारें, और sessions, को एक मिलान स्वचालित तंत्र मिलता है जो उसे उसी दर से हटाता या पुनर्चक्रित करता है जिस दर से वह जमा होता है। Michael Nygard ने *Release It!* में इस पैटर्न को नाम दिया, Circuit Breaker और Bulkhead के साथ, मुख्य स्थिरता पैटर्नों में से एक के रूप में।

## अन्य नाम

कोई व्यापक रूप से उपयोग वैकल्पिक नाम नहीं है। टीमें अक्सर इस प्रथा को उसके हिस्सों के शब्दों में वर्णित करती हैं: प्रतिधारण नीतियाँ, डेटा शुद्धिकरण, log घुमाव, सीमित caches, और जीवन काल (time to live, TTL)।

## उद्देश्य

संसाधन खपत को समय के साथ सपाट रखें, ताकि आज स्वस्थ एक सिस्टम एक वर्ष के uptime के बाद भी स्वस्थ रहे, और ताकि operators को उसे भरने से रोकने के लिए हाथ से हस्तक्षेप न करना पड़े।

## समस्या

एक ऑर्डर सर्विस आठ महीने से सुचारू रूप से चली है। एक शनिवार 03:12 पर यह ऑर्डर स्वीकार करना बंद कर देती है। डेटाबेस volume भरा है।

postmortem तीन धीमे रिसाव पाता है जिनकी किसी ने योजना नहीं बनाई थी। `idempotency_keys` table, जो हर request key रिकॉर्ड करती है ताकि client पुनःप्रयास सुरक्षित हों, में 410 मिलियन rows हैं, अंतिम दिन के अलावा सब बेकार। application हर request पर एक debug log पंक्ति स्थानीय disk पर लिखता है और कुछ भी फ़ाइलें कभी नहीं हटाता। और एक in-process map “गति के लिए” बिना आकार सीमा के ग्राहक profiles cache करता है, इसलिए प्रक्रिया की memory हर दिन थोड़ी बढ़ती है जब तक container मारा और restart न हो, जिसे सबने एक रहस्यमय प्लेटफ़ॉर्म समस्या मान लिया था।

इनमें से कोई भी सामान्य अर्थ में bugs नहीं थे। हर फ़ीचर डिज़ाइन के अनुसार काम करता था। जो ग़ायब था वह हर डिज़ाइन का दूसरा आधा था: वह हिस्सा जो पहले आधे के जोड़े को हटाता है। अब तक, अंतराल लोगों द्वारा ढका गया था। कोई हर कुछ हफ़्तों में SSH करके पुराने logs हटाता था, जब तक उसने टीम नहीं बदली।

Nygard यहाँ एक और बात कहते हैं: एक production सर्वर पर हर हाथ का हस्तक्षेप एक जोखिम है। सुबह 3 बजे ग़लत directory में `rm` चलाने वाला एक थका operator भी outages पैदा करता है। एक सिस्टम जिसे नियमित मानव सफ़ाई चाहिए दो गुना नाज़ुक है।

## संदर्भ और प्रभावी कारक

- **संचय पहले अदृश्य है।** एक table जो एक सप्ताह में 1 GB बढ़ती है हर टेस्ट और हर समीक्षा में ठीक दिखती है, और केवल महीनों बाद production में विफल होती है।
- **टेस्ट मिनटों चलते हैं, production महीनों।** load tests शायद ही धीमी वृद्धि उजागर करने के लिए पर्याप्त लंबे चलते हैं।
- **डेटा में अक्सर बिज़नेस मूल्य या क़ानूनी दायित्व होते हैं।** आप बस सब कुछ पुराना हटा नहीं सकते; कुछ records रखने होंगे, और कुछ क़ानून से हटाने होंगे।
- **सफ़ाई की अपनी लागत है।** 400 मिलियन rows एक साथ हटाना tables lock करता है और disks संतृप्त करता है, इसलिए शुद्धिकरण क्रमिक होना चाहिए।
- **असीमित caches मुफ़्त प्रदर्शन जैसे लगते हैं।** जब तक वे अच्छे इरादों वाला एक [memory leak](https://en.wikipedia.org/wiki/Memory_leak) न बन जाएँ।
- **लोग एक ख़राब पुनर्चक्रण तंत्र हैं।** हाथ की सफ़ाई भुला दी जाती है, असंगत है, और production सिस्टमों पर जोखिम भरी है।

## समाधान

सिस्टम द्वारा जमा हर संसाधन की सूची बनाएँ, और हर एक के लिए, तय करें कि वह कैसे और कब पुनर्चक्रित होता है। फिर उस पुनर्चक्रण को application या प्लेटफ़ॉर्म के हिस्से के रूप में लागू करें, स्वचालित और निरंतर चलते हुए, उसकी अपनी निगरानी के साथ।

सामान्य संचायक और उनके समकक्ष:

- **डेटाबेस records**: एक application-स्वामित्व वाले job, एक TTL index, या partitioning से आयु के अनुसार शुद्ध या संग्रहित करें जो आपको पूरी समय सीमाएँ एक साथ गिराने देता है।
- **Log फ़ाइलें**: आकार और आयु के अनुसार घुमाएँ, कुल disk उपयोग सीमित करें, और logs को host से बाहर एक केंद्रीय भंडार में भेजें जिसकी अपनी प्रतिधारण नीति हो। [log rotation](https://en.wikipedia.org/wiki/Log_rotation) देखें।
- **In-memory caches**: उन्हें प्रविष्टि गिनती या memory आकार से सीमित करें, और प्रविष्टियों को एक जीवन काल दें।
- **Sessions, tokens, locks, और leases**: हर एक को एक समाप्ति दें, ताकि छोड़े गए अपने आप ग़ायब हों।
- **अस्थायी फ़ाइलें और uploads**: उन्हें एक `finally` block में साफ़ करें और crashes से छूटी किसी भी चीज़ के लिए एक sweeper चलाएँ।
- **कतारें और dead-letter कतारें**: संदेश प्रतिधारण सेट करें, और आयु पर alert करें ताकि कुछ भी हमेशा प्रतीक्षा न करे।

प्रतिभागी हैं:

- **संचायक**: कोई भी फ़ीचर जो टिकाऊ या दीर्घजीवी स्टेट बनाता है।
- **पुनर्चक्रक**: वह job, नीति, या डेटा संरचना जो उस स्टेट को एक मिलान दर से हटाती है।
- **प्रतिधारण नीति**: हर प्रकार का डेटा कितनी देर रखा जाता है इसका एक लिखित नियम, बिज़नेस और क़ानूनी टीमों के साथ सहमत।
- **निगरानी**: metrics और alerts जो दिखाते हैं कि पुनर्चक्रक तालमेल रखता है या नहीं, जैसे table आकार, सबसे पुरानी row की आयु, disk उपयोग, और cache आकार।

मुख्य परीक्षण हर संसाधन के लिए एक सरल प्रश्न है: “अगर यह सिस्टम एक वर्ष तक बिना किसी के छुए चलता, तो क्या यह बढ़ता रहता?” अगर उत्तर हाँ है, तो डिज़ाइन पूरा नहीं है।

Nygard की सलाह में एक सांस्कृतिक नियम भी शामिल है: तदर्थ scripts के बजाय application लॉजिक से डेटा शुद्ध करें। application जानता है कि कौन सी rows हटाने में सुरक्षित हैं, किनका दूसरे records अभी भी संदर्भ देते हैं, और कौन से हटाव cascade होने चाहिए। एक DBA का एक बार का `DELETE` नहीं जानता।

## संरचना

```mermaid
flowchart LR
    subgraph App[Order service]
        W[Request handlers] -->|insert| T[(idempotency_keys)]
        W -->|append| L[Local log files]
        W -->|put| C[Profile cache]
        J[Janitor scheduler] -->|batched DELETE by age| T
        C -->|LRU + TTL eviction| C
    end
    L -->|rotate and ship| S[(Central log store with retention)]
    J -->|rows purged, oldest row age| M[Metrics and alerts]
    C -->|size, evictions| M
```

Request handlers rows, log पंक्तियाँ, और cache प्रविष्टियाँ जोड़ते हैं। उन प्रवाहों में से हर एक का एक समकक्ष है: एक सफ़ाईकर्मी job जो छोटे batches में समाप्त rows हटाता है, एक cache जो आकार और आयु के अनुसार निकालता है, और एक log pipeline जो स्थानीय फ़ाइलें घुमाती है और उन्हें अपने प्रतिधारण वाले एक भंडार में भेजती है। हर पुनर्चक्रक metrics को रिपोर्ट करता है, इसलिए एक पुनर्चक्रक जो चुपचाप काम करना बंद करता है वह एक outage बनने से पहले एक dashboard पर एक बढ़ती संख्या के रूप में दिखता है।

## उदाहरण

यह TypeScript उदाहरण ऑर्डर सर्विस के लिए दो पुनर्चक्रक दिखाता है: in-process डेटा के लिए TTL के साथ एक सीमित cache, और एक सफ़ाईकर्मी जो बिना ओवरलैप के batched शुद्धिकरण jobs चलाता है और रिपोर्ट करता है कि उसने क्या किया। log घुमाव प्लेटफ़ॉर्म पर छोड़ा गया है, जैसा कोड के बाद वर्णित है।

```typescript
export class BoundedTtlCache<K, V> {
  private readonly entries = new Map<K, { value: V; expiresAt: number }>();

  constructor(
    private readonly maxEntries: number,
    private readonly ttlMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  get(key: K): V | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= this.now()) {
      this.entries.delete(key);
      return undefined;
    }
    this.entries.delete(key); // re-insert to mark as most recently used
    this.entries.set(key, entry);
    return entry.value;
  }

  set(key: K, value: V): void {
    this.entries.delete(key);
    this.entries.set(key, { value, expiresAt: this.now() + this.ttlMs });
    while (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next();
      if (oldest.done) break;
      this.entries.delete(oldest.value);
    }
  }

  get size(): number {
    return this.entries.size;
  }
}

export interface Sweeper {
  name: string;
  intervalMs: number;
  sweep(signal: AbortSignal): Promise<number>; // returns items recycled
}

export class Janitor {
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly controller = new AbortController();

  constructor(
    private readonly sweepers: readonly Sweeper[],
    private readonly report: (name: string, recycled: number, error?: unknown) => void,
  ) {}

  start(): void {
    for (const sweeper of this.sweepers) this.schedule(sweeper, Math.random() * sweeper.intervalMs);
  }

  stop(): void {
    this.controller.abort();
    for (const timer of this.timers.values()) clearTimeout(timer);
  }

  private schedule(sweeper: Sweeper, delayMs: number): void {
    if (this.controller.signal.aborted) return;
    const timer = setTimeout(async () => {
      try {
        const recycled = await sweeper.sweep(this.controller.signal);
        this.report(sweeper.name, recycled);
      } catch (error) {
        this.report(sweeper.name, 0, error);
      } finally {
        this.schedule(sweeper, sweeper.intervalMs); // next run starts after this one ends
      }
    }, delayMs);
    this.timers.set(sweeper.name, timer);
  }
}
```

अब ऑर्डर सर्विस उन्हें जोड़ती है। शुद्धिकरण समाप्त idempotency keys को 5,000 के batches में batches के बीच एक विराम के साथ हटाता है, ताकि डेटाबेस कभी एक विशाल ट्रांज़ैक्शन न देखे, और सर्विस बंद होने पर यह जल्दी रुकता है।

```typescript
interface Db {
  query(sql: string, params?: unknown[]): Promise<{ rowCount: number }>;
}

interface CustomerProfile { customerId: string; tier: "standard" | "gold"; defaultAddressId: string }

declare const db: Db;
declare const metrics: { gauge(name: string, value: number): void; count(name: string, value: number): void };

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export const profileCache = new BoundedTtlCache<string, CustomerProfile>(50_000, 10 * 60_000);

const purgeIdempotencyKeys: Sweeper = {
  name: "idempotency-keys",
  intervalMs: 5 * 60_000,
  async sweep(signal) {
    const batchSize = 5_000;
    let total = 0;
    while (!signal.aborted) {
      const { rowCount } = await db.query(
        `DELETE FROM idempotency_keys
          WHERE id IN (
            SELECT id FROM idempotency_keys
            WHERE created_at < now() - interval '48 hours'
            ORDER BY created_at
            LIMIT $1)`,
        [batchSize],
      );
      total += rowCount;
      if (rowCount < batchSize) break;
      await sleep(250); // let replication and other queries catch up
    }
    return total;
  },
};

const abandonedCarts: Sweeper = {
  name: "abandoned-carts",
  intervalMs: 60 * 60_000,
  async sweep() {
    // Archive first, then delete: carts feed a marketing report kept for 90 days.
    await db.query(`INSERT INTO cart_archive SELECT * FROM carts WHERE updated_at < now() - interval '30 days' ON CONFLICT DO NOTHING`);
    const { rowCount } = await db.query(`DELETE FROM carts WHERE updated_at < now() - interval '30 days'`);
    return rowCount;
  },
};

const janitor = new Janitor([purgeIdempotencyKeys, abandonedCarts], (name, recycled, error) => {
  metrics.count(`janitor.${name}.recycled`, recycled);
  if (error) console.error(`janitor ${name} failed`, error);
});

janitor.start();
setInterval(() => metrics.gauge("profile_cache.size", profileCache.size), 30_000).unref();
process.once("SIGTERM", () => janitor.stop());
```

Logs कोड के बाहर संभाले जाते हैं। सर्विस मानक output पर लिखती है, और container runtime स्थानीय log फ़ाइलें सीमित करता है (उदाहरण के लिए, `max-size` और `max-file` विकल्पों के साथ Docker का `json-file` driver), जबकि एक log shipper उन्हें 30-दिन प्रतिधारण नीति वाले एक केंद्रीय भंडार में अग्रेषित करता है। एक पारंपरिक host पर, `logrotate` या systemd journal की आकार सीमाएँ वही भूमिका निभाती हैं। तंत्र जो भी हो, यह एक बार कॉन्फ़िगर होता है, वर्ज़न नियंत्रण के तहत कोड या कॉन्फ़िगरेशन में, किसी व्यक्ति द्वारा याद नहीं।

## कब उपयोग करें

- कोई भी लंबी चलने वाली सर्विस या डेटा भंडार। व्यवहार में, यह एक डिफ़ॉल्ट है, एक विकल्प नहीं।
- इतिहास रिकॉर्ड करने वाले फ़ीचर: audit trails, idempotency keys, इवेंट logs, सूचनाएँ, sessions।
- In-process caches और memoization tables, जिन्हें पहले दिन से आकार और आयु सीमाएँ चाहिए।
- स्थानीय रूप से फ़ाइलें लिखने वाले सिस्टम: logs, uploads, exports, अस्थायी कार्य फ़ाइलें।
- डेटा-संरक्षण नियमों का पालन करने वाले सिस्टम, जहाँ समय पर डेटा हटाना एक परिचालन के साथ-साथ एक क़ानूनी आवश्यकता है।

## कब उपयोग न करें

- अल्पकालिक प्रक्रियाएँ, जैसे एक batch job या एक serverless फ़ंक्शन invocation, जहाँ runtime अंत में सब कुछ त्याग देता है। उनके बाहरी outputs को फिर भी प्रतिधारण चाहिए।
- ऐसा डेटा जो डिज़ाइन से हमेशा रखा जाना चाहिए, जैसे एक अपरिवर्तनीय बही या एक event store जो रिकॉर्ड का सिस्टम है। हटाने के बजाय क्षमता वृद्धि और संग्रह स्तरों की योजना बनाएँ।
- जब एक प्रबंधित सर्विस पहले से आपके लिए प्रतिधारण लागू करती है (उदाहरण के लिए, एक कॉन्फ़िगर प्रतिधारण अवधि वाला एक message broker)। एक दूसरा, विरोधी शुद्धिकरण न बनाएँ; बस पहले की निगरानी करें।
- प्रारंभिक prototypes जो फेंक दिए जाएँगे। फिर भी संचायकों को लिख लें, ताकि prototype के बचने पर सूची मौजूद हो।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| सिस्टम बिना हाथ की सफ़ाई के अनिश्चित काल तक चल सकता है | शुद्धिकरण jobs भार जोड़ते हैं और lock विवाद से बचने के लिए समायोजन चाहते हैं |
| धीमी-जलन वाले outages (भरी disks, memory वृद्धि) का एक वर्ग हटाता है | डेटा हटाना अपरिवर्तनीय है; एक ग़लत नियम जानकारी खोता है |
| tables छोटी रखकर queries तेज़ रखता है | प्रतिधारण नियमों को बिज़नेस और क़ानूनी स्वामियों की सहमति चाहिए |
| production तक जोखिम भरी मानव पहुँच घटाता है | निगरानी, टेस्ट, और चलाते रहने को अधिक पृष्ठभूमि jobs |
| क्षमता योजना को पूर्वानुमेय बनाता है | सीमित caches की hit दरें असीमित वालों से कम होती हैं |

केंद्रीय तनाव डेटा रखने और सिस्टम को स्वस्थ रखने के बीच है। हर row, log पंक्ति, और cache प्रविष्टि इसलिए रखी गई क्योंकि किसी को उसकी ज़रूरत हो सकती है; हर एक हमेशा के लिए disk, memory, और query समय भी ख़र्च करती है। इसे प्रति डेटा प्रकार स्पष्ट प्रतिधारण नीतियों, जहाँ इतिहास मायने रखता है वहाँ सस्ते भंडारण में संग्रह, और ऐसे पुनर्चक्रकों से हल करें जिनकी निगरानी उतनी ही गंभीरता से हो जितनी डेटा बनाने वाले फ़ीचरों की।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **छोटे batches में शुद्ध करें।** एक विशाल `DELETE` एक table lock कर सकता है, ट्रांज़ैक्शन log फुला सकता है, और replicas पिछड़ा सकता है। एक बार में कुछ हज़ार rows हटाएँ, रुकें, और दोहराएँ।
- **समय-श्रृंखला डेटा के लिए partition गिराना पसंद करें।** दिन या महीने के अनुसार partitioning शुद्धिकरण को एक partition गिराने में बदलता है, जो लगभग तत्काल है। PostgreSQL की घोषणात्मक partitioning इसका सीधे समर्थन करती है।
- **जहाँ उपलब्ध हो अंतर्निहित समाप्ति उपयोग करें।** MongoDB TTL indexes, Redis `EXPIRE`, और object storage lifecycle नियम कस्टम jobs के बिना डेटा पुनर्चक्रित करते हैं।
- **केवल संसाधन नहीं, पुनर्चक्रक की निगरानी करें।** सबसे पुरानी row की आयु और प्रति run शुद्ध items की गिनती ट्रैक करें। एक सफ़ाईकर्मी जो चलना बंद करता है अन्यथा disk भरने तक अदृश्य है।
- **ओवरलैप करते runs से बचें।** पिछले के पूरा होने के बाद अगला run schedule करें, जैसा उदाहरण करता है, और अगर कई instances एक डेटाबेस साझा करते हैं तो एक वितरित lock या [लीडर चुनाव](../लीडर-चुनाव/) उपयोग करें।
- **हर in-memory संरचना सीमित करें।** caches के रूप में उपयोग maps, पुनःप्रयास कतारें, और प्रति-client buffers सबको सीमाएँ चाहिए। एक [बल्कहेड](../बल्कहेड/) समवर्तिता सीमित करता है; स्थिर अवस्था वृद्धि सीमित करती है।
- **समय यात्रा से टेस्ट करें।** caches में एक घड़ी inject करें और “पुरानी” rows से भरे एक डेटाबेस के विरुद्ध शुद्धिकरण jobs चलाएँ। त्वरित दरों पर लंबे soak tests भी वृद्धि उजागर करते हैं।
- **इसे स्थैतिक स्थिरता से अलग करें।** [स्टैटिक स्टेबिलिटी](../स्टैटिक-स्टेबिलिटी/) का मतलब है कि एक निर्भरता विफल होने पर एक सिस्टम बदलने की ज़रूरत के बिना काम करता रहता है; स्थिर अवस्था का मतलब है कि समय बीतने के साथ यह देखभाल की ज़रूरत के बिना काम करता रहता है। दोनों आश्चर्य घटाते हैं, अलग अक्षों पर।

## ज्ञात उपयोग

- माइकल Nygard की *Release It!* स्थिर अवस्था को एक स्थिरता पैटर्न के रूप में प्रस्तुत करती है, डेटा शुद्धिकरण, log घुमाव, और cache सीमाओं को उसके मुख्य उदाहरणों के रूप में।
- डेटाबेस उत्पाद प्रतिधारण तंत्र देते हैं: MongoDB TTL indexes, Redis key समाप्ति, Apache Cassandra का प्रति-row TTL, और PostgreSQL में partition गिराना।
- अमेज़न S3 जैसे object stores lifecycle नियम देते हैं जो आयु के अनुसार objects समाप्त या संग्रहित करते हैं।
- लिनक्स वितरण `logrotate` देते हैं, और systemd-journald journal पर आकार और आयु सीमाएँ लागू करता है।
- क्यूबरनेटीज़ nodes पर container logs घुमाता है और अप्रयुक्त images और समाप्त containers का garbage-collection करता है।

## संबंधित पैटर्न

- [स्टैटिक स्टेबिलिटी](../स्टैटिक-स्टेबिलिटी/): निर्भरता विफलता के तहत स्थिरता, जहाँ स्थिर अवस्था समय के साथ स्थिरता है।
- [बल्कहेड](../बल्कहेड/): समवर्ती संसाधन उपयोग सीमित करता है, स्थिर अवस्था की जमा संसाधनों पर सीमाओं का पूरक।
- [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/): पुनर्चक्रक स्वास्थ्य सामने ला सकता है, जैसे शुद्धिकरण विलंब या disk उपयोग।
- [कैश-असाइड](../कैश-असाइड/): इसके द्वारा लाए caches को स्थिर रहने के लिए आकार सीमाएँ और TTLs चाहिए।
- [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/): ऐसी keys संग्रहित करता है जिन्हें समाप्त होना चाहिए, असीमित वृद्धि का एक सामान्य स्रोत।
- [वॉचडॉग टाइमर](../वॉचडॉग-टाइमर/): प्रगति बंद करने वाली प्रक्रियाएँ पकड़ता है, एक अलग धीमी विफलता।
- [लोड शेडिंग](../लोड-शेडिंग/): आने वाला काम सीमित करता है, जहाँ स्थिर अवस्था रखी स्टेट सीमित करती है।

## संदर्भ और आगे पढ़ने के लिए

- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, दूसरा संस्करण, Pragmatic Bookshelf, 2018, अध्याय “Stability Patterns”, खंड “Steady State”। <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, पहला संस्करण, Pragmatic Bookshelf, 2007।
- Betsy Beyer, Chris Jones, Jennifer Petoff, और Niall Richard Murphy (संपादक), *Site Reliability Engineering*, O'Reilly, 2016, अध्याय 5, “Eliminating Toil”। <https://sre.google/sre-book/eliminating-toil/>
- Colm MacCárthaigh, “Reliability, constant work, and a good cup of coffee”, Amazon Builders' Library। <https://aws.amazon.com/builders-library/reliability-and-constant-work/>
- MongoDB दस्तावेज़ीकरण, “TTL Indexes”। <https://www.mongodb.com/docs/manual/core/index-ttl/>
- Redis दस्तावेज़ीकरण, `EXPIRE` command। <https://redis.io/docs/latest/commands/expire/>
- PostgreSQL दस्तावेज़ीकरण, “Table Partitioning”। <https://www.postgresql.org/docs/current/ddl-partitioning.html>
- Amazon S3 User Guide, “Managing the lifecycle of objects”। <https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lifecycle-mgmt.html>
- Wikipedia, “Log rotation”। <https://en.wikipedia.org/wiki/Log_rotation>
