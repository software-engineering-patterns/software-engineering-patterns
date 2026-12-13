---
title: राइट-बिहाइंड कैश
slug: राइट-बिहाइंड-कैश
category: data
kind: pattern
summary: जैसे ही cache writes को रखे उन्हें स्वीकार करें, और बाद में उन्हें मिलाए गए batches में system of record में persist करें।
aliases:
  - राइट-बिहाइंड कैश
  - राइट-बैक कैश
  - आलसी लेखन
  - Write-Behind Cache
  - Write-back cache
  - Lazy write
tags:
  - caching
  - performance
  - write-optimization
  - durability
related:
  - राइट-थ्रू-कैश
  - रीड-थ्रू-कैश
  - कैश-असाइड
  - क्यू-आधारित-लोड-लेवलिंग
  - बैकप्रेशर
  - राइट-अहेड-लॉग
  - बिज़ी-डेटाबेस
---
# राइट-बिहाइंड कैश

## सारांश

एक write-behind cache एक write स्वीकार करता है, अपनी in-memory प्रति अपडेट करता है, प्रविष्टि को dirty चिह्नित करता है, और तुरंत लौटता है। एक पृष्ठभूमि flusher बाद में dirty प्रविष्टियों को system of record में लिखता है, आमतौर पर batches में, और एक ही key के कई अपडेट एक डेटाबेस write में सिमट जाते हैं। आपको बहुत तेज़ writes और बहुत कम डेटाबेस भार मिलता है, और आप स्वीकार करते हैं कि एक crash उन writes को खो सकता है जो अभी flush नहीं हुए।

## अन्य नाम

राइट-बैक कैश (write-back cache; hardware शब्द), आलसी लेखन (lazy write)। ऑपरेटिंग सिस्टम उसी तंत्र को delayed write या dirty pages का writeback कहते हैं।

## उद्देश्य

application writes की latency और मात्रा को backing भंडार की क्षमता से अलग करें, writes को memory में सोखकर और उन्हें asynchronously, मिलाकर और batch करके, persist करके, जबकि reads cache से नवीनतम मान देखते रहें।

## समस्या

एक video streaming सर्विस दर्शकों को वहीं से फिर शुरू करने देती है जहाँ उन्होंने छोड़ा था। हर player हर 10 सेकंड वर्तमान playback स्थिति भेजता है। 400,000 समवर्ती दर्शकों के साथ, वह एक `playback_positions` table पर प्रति सेकंड 40,000 अपडेट है, लगभग सभी 10 सेकंड पहले लिखी गई एक पंक्ति को अधिलेखित करते हुए।

हर अपडेट को सीधे डेटाबेस में लिखना testing में काम करता है और एक शुक्रवार रात गिर जाता है। primary डेटाबेस अपना समय छोटे एकल-पंक्ति upserts पर बिताता है, write-ahead log तेज़ी से बढ़ता है, replicas पीछे रह जाते हैं, और वास्तव में मायने रखने वाली queries (sign-ups, भुगतान) धीमी हो जाती हैं। यह reads के बजाय write मात्रा से उत्पन्न [बिज़ी डेटाबेस](../बिज़ी-डेटाबेस/) anti-pattern है।

हालाँकि, देखें कि व्यवसाय को क्या चाहिए। अगर सर्विस crash होती है और एक दर्शक जहाँ रुका था उससे 20 सेकंड पहले से फिर शुरू करता है, तो कोई ticket दर्ज नहीं करता। जो मायने रखता है वह यह है कि नवीनतम स्थिति दूसरे device पर उसी दर्शक को तुरंत दिखे, और यह अंततः टिकाऊ भंडारण में पहुँचे। उसे पाने के लिए प्रति सेकंड 40,000 पंक्तियाँ लिखना बेकार है: उनमें से अधिकांश writes किसी के पढ़ने से पहले अधिलेखित हो जाते हैं।

## संदर्भ और प्रभावी कारक

- **writes बार-बार और दोहराव वाले हैं।** एक छोटी खिड़की में वही keys कई बार अपडेट होती हैं, इसलिए अधिकांश मध्यवर्ती मान बेकार हैं।
- **write latency कॉलर के लिए मायने रखती है।** clients को हर छोटे अपडेट के लिए एक डेटाबेस round-trip की प्रतीक्षा नहीं करनी चाहिए।
- **भंडार की सीमित write क्षमता है।** batched writes प्रति पंक्ति व्यक्तिगत वालों से कहीं सस्ते हैं।
- **कुछ डेटा हानि स्वीकार्य है, और सीमित।** एक crash के बाद अपडेट के अंतिम कुछ सेकंड खोना इस डेटा के लिए सहनीय है।
- **reads को नवीनतम write देखना होगा।** writes लंबित रहने के दौरान डेटाबेस नहीं, cache सबसे ताज़ा प्रति है।
- **भंडार में विफलताओं को लेखकों को नीचे नहीं ले जाना चाहिए।** एक छोटा डेटाबेस outage सीमाओं के भीतर सोखा जाना चाहिए।

## समाधान

cache को वह पहली जगह बनाएँ जहाँ एक write उतरता है। `set` पर, cached मान अपडेट करें और key को एक dirty समूह में दर्ज करें, एक hardware cache के [dirty bit](https://en.wikipedia.org/wiki/Dirty_bit) का सॉफ़्टवेयर version। एक flusher एक अंतराल पर चलता है, या जब dirty समूह बड़ा हो जाए, dirty प्रविष्टियों का एक batch लेता है, और उन्हें एक ऑपरेशन में system of record में लिखता है। क्योंकि dirty समूह keyed है, flushes के बीच एक key के कई अपडेट अंतिम वाले में सिमट जाते हैं।

प्रतिभागी हैं:

- **Client**: वह कोड जो key द्वारा मान पढ़ता और लिखता है।
- **Write-behind cache**: वर्तमान मान और dirty समूह रखता है, writes स्वीकार करता है, और reads परोसता है।
- **Flusher**: एक पृष्ठभूमि कार्य जो dirty प्रविष्टियों को batches में ख़ाली करता है, विफलताओं को पुनः प्रयास करता है, और backlog बढ़ने पर [बैकप्रेशर](../बैकप्रेशर/) लागू करता है।
- **Batch लेखक**: वह adapter जो एक batch को system of record में idempotently persist करता है।
- **System of record**: टिकाऊ भंडार, जो cache से एक flush अंतराल और किसी भी पुनः प्रयास देरी तक पीछे रहता है।

write-behind [राइट-थ्रू कैश](../राइट-थ्रू-कैश/) का asynchronous भाई है। write-through डेटाबेस commit के बाद स्वीकार करता है, इसलिए यह टिकाऊ और धीमा है। write-behind cache अपडेट के बाद स्वीकार करता है, इसलिए यह तेज़ है और flush तक केवल cache जितना टिकाऊ। यह [क्यू-आधारित लोड लेवलिंग](../क्यू-आधारित-लोड-लेवलिंग/) से भी भिन्न है, जो हर request को एक टिकाऊ queue में buffer करता है: एक queue हर संदेश रखती है, जबकि write-behind जान-बूझकर मध्यवर्ती मानों को त्यागता है और प्रति key केवल नवीनतम स्थिति रखता है।

## संरचना

```mermaid
sequenceDiagram
    participant C as Client
    participant WB as Write-behind cache
    participant F as Flusher
    participant DB as System of record
    C->>WB: set(k1, v1)
    WB-->>C: ok (in memory, k1 dirty)
    C->>WB: set(k1, v2)
    WB-->>C: ok (k1 still dirty, now v2)
    C->>WB: get(k1)
    WB-->>C: v2
    Note over F: flush interval elapses
    F->>WB: take dirty batch
    WB-->>F: [k1 = v2, k7 = ...]
    F->>DB: batched upsert
    DB-->>F: ok
```

writes जैसे ही cache अपडेट होता है लौट आते हैं। reads cached मान लौटाते हैं, जो key के dirty रहने के दौरान डेटाबेस से नया है। flusher `k1` के लिए केवल `v2` भेजता है; `v1` कभी डेटाबेस तक नहीं पहुँचता। अगर batched write विफल होता है, तो flusher प्रविष्टियों को वापस dirty के रूप में रखता है, जब तक इस बीच उसी key के लिए एक नया write न आ गया हो।

## उदाहरण

यह cache प्रति key writes मिलाता है, सीमित batches में flush करता है, भंडार विफलताओं पर पीछे हटता है, backlog बहुत बड़ा होने पर लेखकों पर वापस धकेलता है, और shutdown पर flush करता है।

```typescript
export interface BatchWriter<V> {
  writeBatch(entries: ReadonlyArray<{ key: string; value: V }>): Promise<void>;
}

export interface WriteBehindOptions {
  flushIntervalMs: number;
  maxBatchSize: number;
  maxDirtyEntries: number; // backlog limit before writers are pushed back
  maxRetryDelayMs: number;
  onFlushError?: (error: unknown, consecutiveFailures: number) => void;
}

export class WriteBehindBacklogFullError extends Error {
  constructor(readonly dirtyEntries: number) {
    super(`Write-behind backlog full (${dirtyEntries} unflushed entries)`);
    this.name = "WriteBehindBacklogFullError";
  }
}

export class WriteBehindCache<V> {
  private readonly values = new Map<string, V>();
  private readonly dirty = new Map<string, V>();
  private flushing: Promise<void> | undefined;
  private timer: ReturnType<typeof setInterval> | undefined;
  private consecutiveFailures = 0;
  private nextAttemptAt = 0;

  constructor(
    private readonly writer: BatchWriter<V>,
    private readonly options: WriteBehindOptions,
  ) {}

  start(): void {
    this.timer = setInterval(() => {
      if (Date.now() >= this.nextAttemptAt) void this.flush();
    }, this.options.flushIntervalMs);
  }

  get(key: string): V | undefined {
    return this.values.get(key);
  }

  async set(key: string, value: V): Promise<void> {
    if (!this.dirty.has(key) && this.dirty.size >= this.options.maxDirtyEntries) {
      await this.flush();
      if (this.dirty.size >= this.options.maxDirtyEntries) {
        throw new WriteBehindBacklogFullError(this.dirty.size);
      }
    }
    this.values.set(key, value);
    this.dirty.set(key, value); // coalesces: only the latest value per key is kept
  }

  get pendingWrites(): number {
    return this.dirty.size;
  }

  flush(): Promise<void> {
    this.flushing ??= this.drain().finally(() => {
      this.flushing = undefined;
    });
    return this.flushing;
  }

  async close(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    this.nextAttemptAt = 0;
    await this.flush();
    if (this.dirty.size > 0) {
      throw new Error(`${this.dirty.size} writes were not persisted before shutdown`);
    }
  }

  private async drain(): Promise<void> {
    while (this.dirty.size > 0) {
      const batch: { key: string; value: V }[] = [];
      for (const [key, value] of this.dirty) {
        batch.push({ key, value });
        this.dirty.delete(key);
        if (batch.length >= this.options.maxBatchSize) break;
      }
      try {
        await this.writer.writeBatch(batch);
        this.consecutiveFailures = 0;
      } catch (error) {
        this.consecutiveFailures++;
        for (const { key, value } of batch) {
          if (!this.dirty.has(key)) this.dirty.set(key, value); // a newer write wins
        }
        const delay = Math.min(
          this.options.maxRetryDelayMs,
          this.options.flushIntervalMs * 2 ** this.consecutiveFailures,
        );
        this.nextAttemptAt = Date.now() + delay;
        this.options.onFlushError?.(error, this.consecutiveFailures);
        return;
      }
    }
  }
}
```

batch लेखक एक batch को एक upsert में बदलता है। `WHERE` clause एक batch को फिर से चलाना या batches को क्रम से बाहर प्राप्त करना सुरक्षित बनाता है, क्योंकि एक पुरानी स्थिति कभी एक नई को अधिलेखित नहीं करती।

```typescript
interface PlaybackPosition {
  profileId: string;
  titleId: string;
  positionSeconds: number;
  recordedAt: Date;
}

interface Sql {
  execute(text: string, params: unknown[]): Promise<void>;
}

class PlaybackPositionWriter implements BatchWriter<PlaybackPosition> {
  constructor(private readonly sql: Sql) {}

  async writeBatch(entries: ReadonlyArray<{ key: string; value: PlaybackPosition }>): Promise<void> {
    const rows = entries.map((e) => e.value);
    await this.sql.execute(
      `INSERT INTO playback_positions (profile_id, title_id, position_seconds, recorded_at)
       SELECT * FROM UNNEST($1::text[], $2::text[], $3::int[], $4::timestamptz[])
       ON CONFLICT (profile_id, title_id) DO UPDATE
         SET position_seconds = EXCLUDED.position_seconds, recorded_at = EXCLUDED.recorded_at
       WHERE playback_positions.recorded_at < EXCLUDED.recorded_at`,
      [
        rows.map((r) => r.profileId),
        rows.map((r) => r.titleId),
        rows.map((r) => r.positionSeconds),
        rows.map((r) => r.recordedAt),
      ],
    );
  }
}

declare const sql: Sql;

const positions = new WriteBehindCache<PlaybackPosition>(new PlaybackPositionWriter(sql), {
  flushIntervalMs: 2_000,
  maxBatchSize: 5_000,
  maxDirtyEntries: 200_000,
  maxRetryDelayMs: 30_000,
  onFlushError: (error, failures) => console.error(`playback flush failed (${failures}x)`, error),
});
positions.start();

export async function recordHeartbeat(profileId: string, titleId: string, positionSeconds: number) {
  await positions.set(`${profileId}:${titleId}`, {
    profileId,
    titleId,
    positionSeconds,
    recordedAt: new Date(),
  });
}

export function resumePosition(profileId: string, titleId: string): number | undefined {
  return positions.get(`${profileId}:${titleId}`)?.positionSeconds;
}

export async function shutdown() {
  await positions.close(); // call from the SIGTERM handler before exiting
}
```

एक 2-सेकंड flush अंतराल और हर 10 सेकंड heartbeats के साथ, डेटाबेस प्रति सेकंड हज़ारों एकल-पंक्ति writes के बजाय प्रति instance हर 2 सेकंड लगभग एक batched कथन देखता है। यहाँ in-memory `values` map संक्षिप्तता के लिए असीमित है; production में आप इसे सीमित करेंगे और misses के लिए डेटाबेस पर लौटेंगे, जैसा एक [रीड-थ्रू कैश](../रीड-थ्रू-कैश/) करता है।

## कब उपयोग करें

- writes उच्च मात्रा में हैं और बार-बार वही keys छूते हैं: counters, स्थितियाँ, उपस्थिति, session स्थिति, game स्थिति, sensor readings जहाँ केवल नवीनतम मायने रखता है।
- एक crash के बाद हाल के writes की एक सीमित खिड़की खोना व्यवसाय के लिए स्वीकार्य है, और आप बता सकते हैं कि वह खिड़की कितनी बड़ी है।
- backing भंडार अड़चन है, और batching उसका भार काफ़ी घटाएगी।
- write latency उपयोगकर्ताओं को या एक तंग upstream लूप को दिखती है, और प्रति write एक डेटाबेस round-trip बहुत धीमा है।
- आप एक key के सभी writes को एक cache स्वामी तक भेज सकते हैं, ताकि प्रति key एक आधिकारिक लंबित मान हो।

## कब उपयोग न करें

- डेटा वित्तीय, क़ानूनी, या अन्यथा ऐसा है जो एक बार स्वीकार किए जाने पर कभी नहीं खोना चाहिए। [राइट-थ्रू कैश](../राइट-थ्रू-कैश/) उपयोग करें या सीधे डेटाबेस में लिखें।
- हर मध्यवर्ती मान मायने रखता है (audit trails, इवेंट इतिहास, ऑर्डर)। मिलाना उन्हें फेंक देगा; एक टिकाऊ queue या एक append-only log उपयोग करें।
- कई स्वतंत्र प्रक्रियाएँ बिना समन्वय के वही keys लिखती हैं। हर एक अपनी dirty प्रति रखेगी, और अंतिम flush मनमाने ढंग से जीतेगा।
- दूसरे सिस्टम डेटाबेस सीधे पढ़ते हैं और उन्हें वर्तमान डेटा चाहिए। वे ऐसे मान देखेंगे जो एक flush अंतराल या अधिक पीछे हैं।
- write मात्रा मामूली है। आप थोड़े लाभ के लिए डेटा-हानि जोखिम और परिचालन जटिलता जोड़ेंगे।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| writes memory गति पर पूरे होते हैं | स्वीकृत writes खो सकते हैं अगर प्रक्रिया या cache node flushing से पहले मर जाए |
| मिलाना अनावश्यक writes को पूरी तरह हटाता है | डेटाबेस cache से पीछे रहता है, इसलिए सीधे डेटाबेस पाठक बासी डेटा देखते हैं |
| batching भंडार पर प्रति-पंक्ति लागत को नाटकीय रूप से घटाती है | विफलता प्रबंधन, पुनः प्रयास, क्रम, और shutdown flushing ग़लत करना आसान है |
| लेखकों को विफल किए बिना छोटे भंडार outages सोखता है | एक लंबा outage backlog बढ़ाता है जब तक backpressure को writes अस्वीकार न करने पड़ें |
| झोंकेदार write भार को स्थिर batches में समतल करता है | तर्क करना कठिन: “सहेजा” का अब मतलब “टिकाऊ” नहीं |

केंद्रीय तनाव टिकाऊपन बनाम throughput है। flushing से पहले आप जो हर सेकंड प्रतीक्षा करते हैं वह अधिक मिलाना और बड़े batches देता है, और उन writes की खिड़की चौड़ी करता है जिन्हें आप खो सकते हैं। उस खिड़की को डेटा के स्वामियों के साथ सहमत एक स्पष्ट, दस्तावेज़ित संख्या बनाएँ, उससे flush अंतराल चुनें, और production में सबसे पुरानी dirty प्रविष्टि की आयु के ज़रिए इसे मापें। अगर कोई एक स्वीकार्य हानि खिड़की पर सहमत नहीं हो सकता, तो आप write-behind नहीं चाहते।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **flushes को idempotent और क्रम-सुरक्षित बनाएँ।** पुनः प्रयास batches फिर से चलाते हैं, और एक failover से batches देर से आ सकते हैं। एक timestamp या version पर सशर्त upserts दोनों को संभालते हैं।
- **backlog सीमित करें।** एक सीमा के बिना, एक डेटाबेस outage एक out-of-memory crash में बदलता है, जो सब कुछ खो देता है। इसके बजाय लेखकों पर वापस धकेलें या भार गिराएँ।
- **shutdown पर flush करें।** `close` को अपने समाप्ति signal handler में जोड़ें, और orchestrator को एक सबसे ख़राब-मामले flush से लंबी grace अवधि दें।
- **हर key का एक जगह स्वामित्व रखें।** [कंसिस्टेंट हैशिंग](../कंसिस्टेंट-हैशिंग/) या sticky routing के साथ instances में keys बाँटें, या एक वितरित cache उत्पाद उपयोग करें जो replicated dirty प्रविष्टियों के साथ write-behind देता है।
- **जब मायने रखे तो हानि खिड़की घटाएँ।** dirty प्रविष्टियों को एक दूसरे node पर replicate करना, या स्वीकार करने से पहले उन्हें एक स्थानीय [राइट-अहेड लॉग](../राइट-अहेड-लॉग/) में जोड़ना, टिकाऊपन के लिए कुछ latency वापस सौंपता है।
- **lag की निगरानी करें।** dirty गिनती, सबसे पुरानी dirty प्रविष्टि की आयु, batch latency, और लगातार विफलताएँ export करें। केवल त्रुटियों पर नहीं, आयु पर alert करें।
- **crash मामले को टेस्ट करें।** एक टेस्ट वातावरण में writes और flushes के बीच प्रक्रिया को मारें और पुष्टि करें कि हानि आपके वादे से मेल खाती है।

## ज्ञात उपयोग

- ऑपरेटिंग सिस्टम page caches: Linux संशोधित file pages को memory में dirty रखता है और बाद में उन्हें disk पर वापस लिखता है, जब तक एक application `fsync` के साथ एक flush को बाध्य न करे।
- सीपीयू caches आमतौर पर write-back नीतियाँ उपयोग करते हैं, एक संशोधित line को केवल निष्कासन पर मुख्य memory में लिखते हुए।
- ईएचकैश एक `CacheLoaderWriter` के ऊपर कॉन्फ़िगर करने योग्य batching और writes के मिलान के साथ write-behind देता है।
- हेज़लकास्ट `MapStore` एक कॉन्फ़िगर करने योग्य write देरी, batch आकार, और मिलान के साथ write-behind मोड का समर्थन करता है।
- डिस्क controllers और battery-समर्थित write caches वाले storage arrays writes के platters तक पहुँचने से पहले उन्हें स्वीकार करते हैं।

## संबंधित पैटर्न

- [राइट-थ्रू कैश](../राइट-थ्रू-कैश/): synchronous विकल्प; स्वीकृति पर टिकाऊ, प्रति write धीमा।
- [रीड-थ्रू कैश](../रीड-थ्रू-कैश/): read-पक्ष साथी जो भंडार से misses load करता है।
- [कैश-असाइड](../कैश-असाइड/): application-प्रबंधित caching जो सीधे डेटाबेस में लिखता है और cache को पीछे चलने देता है।
- [क्यू-आधारित लोड लेवलिंग](../क्यू-आधारित-लोड-लेवलिंग/): प्रति key स्थिति मिलाने के बजाय हर request को टिकाऊ रूप से buffer करता है।
- [बैकप्रेशर](../बैकप्रेशर/): वह जो cache को लागू करना होगा जब backlog भंडार की क्षमता से बड़ा हो जाए।
- [राइट-अहेड लॉग](../राइट-अहेड-लॉग/): writes को स्वीकार करने से पहले टिकाऊ रूप से log करके हानि खिड़की सिकोड़ने का एक तरीक़ा।
- [बिज़ी डेटाबेस](../बिज़ी-डेटाबेस/): वह anti-pattern जिससे write-behind अक्सर राहत देता है।

## संदर्भ और आगे पढ़ने के लिए

- Wikipedia, “Cache (computing)”, writing नीतियों (write-through और write-back) पर खंड। <https://en.wikipedia.org/wiki/Cache_(computing)>
- Ehcache 3.10 दस्तावेज़ीकरण, “Cache Loaders and Writers”, write-behind कॉन्फ़िगरेशन सहित। <https://www.ehcache.org/documentation/3.10/writers.html>
- Hazelcast दस्तावेज़ीकरण, “Working with External Data” (MapStore read-through, write-through, और write-behind)। <https://docs.hazelcast.com/hazelcast/latest/mapstore/working-with-external-data>
- Microsoft, “Caching guidance”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/best-practices/caching>
- Amazon Web Services, “Caching Best Practices”। <https://aws.amazon.com/caching/best-practices/>
- John L. Hennessy और David A. Patterson, *Computer Architecture: A Quantitative Approach*, Morgan Kaufmann। write-back caches और dirty bits को कवर करती है।
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017। <https://dataintensive.net/>
- Wikipedia, “Page cache”। <https://en.wikipedia.org/wiki/Page_cache>
- Wikipedia, “Dirty bit”। <https://en.wikipedia.org/wiki/Dirty_bit>
