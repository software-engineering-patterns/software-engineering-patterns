---
title: रिंग बफ़र
slug: रिंग-बफ़र
category: concurrency
kind: pattern
summary: एक सीमित कतार को एक निश्चित, पूर्व-आवंटित array में संग्रहीत करें जिसकी read और write स्थितियाँ चक्कर लगाती हैं, ताकि डेटा बिना आवंटन या locks के उत्पादकों और उपभोक्ताओं के बीच बहे।
aliases:
  - रिंग बफ़र
  - वृत्ताकार बफ़र
  - वृत्ताकार कतार
  - चक्रीय बफ़र
  - Ring Buffer
  - Circular buffer
  - Circular queue
  - Cyclic buffer
tags:
  - concurrency
  - data-structures
  - low-latency
  - lock-free
related:
  - प्रोड्यूसर-कंज़्यूमर
  - बैकप्रेशर
  - ऑब्जेक्ट-पूल
  - क्यू-आधारित-लोड-लेवलिंग
  - लोड-शेडिंग
  - सेगमेंटेड-लॉग
  - इवेंट-लूप
---
# रिंग बफ़र

## सारांश

एक वृत्ताकार बफ़र एक कतार के रूप में उपयोग किया जाने वाला एक निश्चित-आकार का array है। एक write स्थिति और एक read स्थिति array के चारों ओर एक-दूसरे का पीछा करती हैं, अंत तक पहुँचने पर शुरू में वापस लिपटती हुई। क्योंकि memory एक बार आवंटित होती है और हर स्थिति का एक अकेला स्वामी है, एक वृत्ताकार बफ़र एक उत्पादक और एक उपभोक्ता के बीच डेटा बिना आवंटन, बिना garbage, और, एकल-उत्पादक, एकल-उपभोक्ता मामले में, बिना locks के पास करता है।

## अन्य नाम

वृत्ताकार बफ़र (circular buffer), वृत्ताकार कतार (circular queue), चक्रीय बफ़र (cyclic buffer), और, LMAX Disruptor में, बस “the ring”।

## उद्देश्य

स्थिर-समय ऑपरेशनों, पूर्वानुमेय memory उपयोग, और लिखने वाले पक्ष और पढ़ने वाले पक्ष के बीच न्यूनतम समन्वय के साथ एक सीमित first-in, first-out (FIFO) channel दें।

## समस्या

एक trading gateway एक exchange feed से बाज़ार मूल्य अपडेट प्राप्त करता है, प्रति सेकंड कई लाख तक, और उन्हें दूसरे thread पर चलते एक risk engine को सौंपता है। पहला कार्यान्वयन एक mutex द्वारा सुरक्षित एक linked-list कतार उपयोग करता है। भार के तहत, तीन चीज़ें ग़लत होती हैं।

हर अपडेट एक list node आवंटित करता है, इसलिए garbage collector लगातार चलता है और दसियों milliseconds के ठहराव कराता है, trading में एक युग। mutex पर हर एक अपडेट पर विवाद होता है, इसलिए उत्पादक और उपभोक्ता काम करने से अधिक समय lock सौंपने में बिताते हैं। और कतार असीमित है: जब risk engine एक उछाल के दौरान पीछे रह जाता है, तो कतार तब तक बढ़ती है जब तक प्रक्रिया की memory ख़त्म न हो, उसमें के डेटा के उपयोगी न रहने के बहुत बाद।

वही आकार छोटी स्थितियों में दिखता है। एक metrics घटक एक percentile गणना के लिए “पिछली 1,000 request latencies” चाहता है। `push` से बढ़ने और `shift` से कटने वाला एक array हर कटाई पर तत्व कॉपी करता है, और एक असीमित सूची लीक करती है।

## संदर्भ और प्रभावी कारक

- **throughput और latency तंग हैं।** प्रति-item लागतें, आवंटन और lock सौंपना सहित, उच्च दरों पर हावी होती हैं।
- **memory सीमित होनी चाहिए।** एक कतार जो बिना सीमा के बढ़ सकती है एक धीमे उपभोक्ता को एक outage में बदलती है।
- **दरें उछालों में भिन्न होती हैं।** उत्पादक और उपभोक्ता मोटे तौर पर एक ही औसत दर पर चलते हैं लेकिन एक ही क्षण में नहीं, इसलिए कुछ buffering की ज़रूरत है।
- **विवाद महँगा है।** साझा counters और locks processor cores के बीच cache lines उछालते हैं, और परिणामी [cache coherence](https://en.wikipedia.org/wiki/Cache_coherence) traffic दोनों पक्षों को धीमा करता है।
- **अतिप्रवाह को एक नीति चाहिए।** जब बफ़र भरा हो, तो किसी को तय करना होगा कि प्रतीक्षा करें, सबसे नया item गिराएँ, या सबसे पुराना अधिलेखित करें।
- **hardware क्रमिक पहुँच को पुरस्कृत करता है।** एक सन्निहित array पर चलना list pointers का पीछा करने की तुलना में caches और prefetchers के लिए कहीं अधिक अनुकूल है।

## समाधान

निश्चित क्षमता का एक array एक बार आवंटित करें। दो counters रखें: `head`, अब तक लिखे items की संख्या, और `tail`, अब तक पढ़े items की संख्या। एक counter मान के लिए slot `counter mod capacity` है। जब क्षमता एक [power of two](https://en.wikipedia.org/wiki/Power_of_two) हो, तो वह `capacity - 1` के साथ एक अकेला bitwise AND है।

- **ख़ाली** जब `head === tail`।
- **भरा** जब `head - tail === capacity`।
- **Write**: अगर भरा नहीं, तो slot `head & mask` में संग्रहीत करें, फिर `head` आगे बढ़ाएँ।
- **Read**: अगर ख़ाली नहीं, तो slot `tail & mask` से load करें, फिर `tail` आगे बढ़ाएँ।

लिपटने वाले indexes के बजाय लगातार बढ़ते counters उपयोग करना क्लासिक अस्पष्टता से बचता है जहाँ `head === tail` का मतलब या तो ख़ाली या भरा हो सकता है, और कोई slot बर्बाद नहीं करता।

प्रतिभागी हैं:

- **भंडारण**: slots का पूर्व-आवंटित array, आदर्श रूप से ताज़ा आवंटित objects के बजाय मान या पुनः उपयोग योग्य records रखता हुआ।
- **उत्पादक**: `head` का एकमात्र लेखक (एकल-उत्पादक मामले में)।
- **उपभोक्ता**: `tail` का एकमात्र लेखक (एकल-उपभोक्ता मामले में)।
- **अतिप्रवाह नीति**: रोकें, अस्वीकार करें, या सबसे पुरानी प्रविष्टि अधिलेखित करें।

एकल-उत्पादक, एकल-उपभोक्ता (SPSC) मामले में, हर counter का ठीक एक लेखक है, इसलिए किसी lock की ज़रूरत नहीं। उत्पादक पहले slot लिखता है और फिर एक release store के साथ नया `head` प्रकाशित करता है; उपभोक्ता slot पढ़ने से पहले एक acquire load के साथ `head` पढ़ता है। कई उत्पादकों या उपभोक्ताओं को एक परमाणु दावा चरण चाहिए, जैसे counter पर compare-and-swap, जो LMAX Disruptor का multi-producer sequencer करता है।

एक वृत्ताकार बफ़र एक डेटा संरचना है जो एक सीमित कतार लागू करती है। यह एक प्रक्रिया में [प्रोड्यूसर-कंज़्यूमर](../प्रोड्यूसर-कंज़्यूमर/) डिज़ाइनों के अंदर सबसे सामान्य engine है, जबकि [क्यू-आधारित लोड लेवलिंग](../क्यू-आधारित-लोड-लेवलिंग/) एक टिकाऊ message broker के साथ सर्विसों के बीच वही buffering विचार लागू करता है।

## संरचना

```mermaid
flowchart LR
    S0[slot 0] --> S1[slot 1] --> S2[slot 2] --> S3[slot 3]
    S3 --> S4[slot 4] --> S5[slot 5] --> S6[slot 6] --> S7[slot 7]
    S7 -- wraps --> S0
    Consumer([consumer reads at tail]) -.-> S2
    Producer([producer writes at head]) -.-> S6
```

आठ slots एक लूप बनाते हैं। slots 2 से 5 अपठित items रखते हैं: उपभोक्ता अगला slot 2 पढ़ेगा, और उत्पादक अगला slot 6 लिखेगा। दोनों दक्षिणावर्त चलते हैं। जब उत्पादक पीछे से उपभोक्ता को पकड़ लेता है, तो बफ़र भरा है और अतिप्रवाह नीति लागू होती है; जब उपभोक्ता उत्पादक को पकड़ लेता है, तो बफ़र ख़ाली है।

## उदाहरण

पहला उदाहरण अतिप्रवाह नीति के विकल्प के साथ एक सामान्य-उद्देश्य वृत्ताकार बफ़र है। यहाँ यह percentile रिपोर्टिंग के लिए हाल की checkout latencies की एक खिसकती खिड़की रखता है, भरा होने पर सबसे पुराना नमूना अधिलेखित करते हुए।

```typescript
type OverflowPolicy = "reject" | "overwrite-oldest";

export class RingBuffer<T> {
  private readonly slots: (T | undefined)[];
  private readonly mask: number;
  private head = 0; // total writes
  private tail = 0; // total reads

  constructor(capacity: number, private readonly policy: OverflowPolicy = "reject") {
    if (!Number.isInteger(capacity) || capacity < 1 || (capacity & (capacity - 1)) !== 0) {
      throw new RangeError("capacity must be a positive power of two");
    }
    this.slots = new Array<T | undefined>(capacity);
    this.mask = capacity - 1;
  }

  get size(): number { return this.head - this.tail; }
  get capacity(): number { return this.mask + 1; }

  push(item: T): boolean {
    if (this.size === this.capacity) {
      if (this.policy === "reject") return false;
      this.tail++; // drop the oldest to make room
    }
    this.slots[this.head & this.mask] = item;
    this.head++;
    return true;
  }

  shift(): T | undefined {
    if (this.size === 0) return undefined;
    const index = this.tail & this.mask;
    const item = this.slots[index];
    this.slots[index] = undefined; // let the garbage collector reclaim it
    this.tail++;
    return item;
  }

  *[Symbol.iterator](): IterableIterator<T> {
    for (let i = this.tail; i < this.head; i++) yield this.slots[i & this.mask] as T;
  }
}

const checkoutLatencyMs = new RingBuffer<number>(1024, "overwrite-oldest");

export function recordCheckoutLatency(ms: number): void {
  checkoutLatencyMs.push(ms);
}

export function latencyPercentile(p: number): number | undefined {
  const sorted = [...checkoutLatencyMs].sort((a, b) => a - b);
  return sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))] : undefined;
}
```

JavaScript संख्याएँ 2^53 तक सटीक integers हैं, इसलिए यहाँ के सादे counters व्यवहार में अतिप्रवाहित नहीं होंगे।

दूसरा उदाहरण trading मामला है: एक `SharedArrayBuffer` में एक lock-मुक्त SPSC ring, exchange feed पढ़ने वाले मुख्य thread और risk checks चलाने वाले एक worker thread के बीच साझा। हर slot चार संख्याओं का एक निश्चित record है, इसलिए प्रति tick कुछ भी आवंटित नहीं होता। counters 32-bit हैं और लिपटते हैं, जो सुरक्षित है क्योंकि अंतर `head - tail` 32-bit अंकगणित से गणना होता है और क्षमता 2^31 से बहुत नीचे है।

```typescript
// tick-ring.ts
const HEAD = 0;
const TAIL = 1;
const FIELDS = 4; // instrumentId, price, quantity, timestampMs

export interface Tick { instrumentId: number; price: number; quantity: number; timestampMs: number }

export class TickRing {
  private readonly indices: Int32Array;
  private readonly data: Float64Array;
  private readonly mask: number;

  static allocate(capacity: number): SharedArrayBuffer {
    if ((capacity & (capacity - 1)) !== 0) throw new RangeError("capacity must be a power of two");
    // 8 bytes of counters, padded to 64 so the data starts on its own cache line.
    return new SharedArrayBuffer(64 + capacity * FIELDS * Float64Array.BYTES_PER_ELEMENT);
  }

  constructor(buffer: SharedArrayBuffer) {
    this.indices = new Int32Array(buffer, 0, 2);
    this.data = new Float64Array(buffer, 64);
    this.mask = this.data.length / FIELDS - 1;
  }

  /** Producer side only. Returns false when full, so the caller chooses the overflow policy. */
  tryPush(tick: Tick): boolean {
    const head = Atomics.load(this.indices, HEAD);
    const tail = Atomics.load(this.indices, TAIL);
    if (((head - tail) | 0) > this.mask) return false;
    const base = (head & this.mask) * FIELDS;
    this.data[base] = tick.instrumentId;
    this.data[base + 1] = tick.price;
    this.data[base + 2] = tick.quantity;
    this.data[base + 3] = tick.timestampMs;
    Atomics.store(this.indices, HEAD, (head + 1) | 0); // publish only after the slot is written
    Atomics.notify(this.indices, HEAD);
    return true;
  }

  /** Consumer side only. Fills `out` to avoid allocating. */
  tryPop(out: Tick): boolean {
    const tail = Atomics.load(this.indices, TAIL);
    if (Atomics.load(this.indices, HEAD) === tail) return false;
    const base = (tail & this.mask) * FIELDS;
    out.instrumentId = this.data[base]!;
    out.price = this.data[base + 1]!;
    out.quantity = this.data[base + 2]!;
    out.timestampMs = this.data[base + 3]!;
    Atomics.store(this.indices, TAIL, (tail + 1) | 0); // hand the slot back to the producer
    return true;
  }

  /** Consumer side, worker threads only: sleep until the producer publishes. */
  waitForData(timeoutMs: number): void {
    Atomics.wait(this.indices, HEAD, Atomics.load(this.indices, TAIL), timeoutMs);
  }
}
```

```typescript
// main.ts: the producer
import { Worker } from "node:worker_threads";
import { TickRing, type Tick } from "./tick-ring.js";

const buffer = TickRing.allocate(65_536);
const ring = new TickRing(buffer);
const risk = new Worker(new URL("./risk-worker.js", import.meta.url), { workerData: buffer });
let dropped = 0;

export function onExchangeTick(tick: Tick): void {
  if (!ring.tryPush(tick)) dropped++; // shed load; stale prices are worthless anyway
}

risk.on("error", (error) => console.error("risk worker failed", error, { dropped }));
```

```typescript
// risk-worker.ts: the consumer
import { workerData } from "node:worker_threads";
import { TickRing, type Tick } from "./tick-ring.js";

const ring = new TickRing(workerData as SharedArrayBuffer);
const tick: Tick = { instrumentId: 0, price: 0, quantity: 0, timestampMs: 0 };

for (;;) {
  while (ring.tryPop(tick)) checkExposure(tick);
  ring.waitForData(50);
}

declare function checkExposure(tick: Tick): void;
```

भरे-बफ़र नीति एक व्यावसायिक निर्णय है। बाज़ार डेटा के लिए, एक tick गिराना और उसे गिनना feed पाठक को रोकने से बेहतर है। ऑर्डरों के लिए, आप इसके बजाय रोकेंगे या भेजने वाले पर [बैकप्रेशर](../बैकप्रेशर/) लागू करेंगे।

## कब उपयोग करें

- एक उत्पादक और एक उपभोक्ता के बीच एक सीमित FIFO, विशेष रूप से threads के पार, जहाँ आवंटन और locking लागतें मायने रखती हैं।
- हाल के डेटा की खिसकती खिड़कियाँ: पिछली N log पंक्तियाँ, metric नमूने, या undo चरण।
- streaming I/O, जैसे audio नमूने, नेटवर्क packets, और serial port bytes, जहाँ एक device और एक program अलग गतियों पर चलते हैं।
- कम-latency सिस्टम जिन्हें पूर्व-आवंटित slots का पुनः उपयोग करके garbage collection ठहरावों से बचना होगा।
- साझा memory के ज़रिए एक kernel और user space, या hardware और एक driver के बीच संचार।

## कब उपयोग न करें

- कतार असीमित होनी चाहिए या उसका आकार अप्रत्याशित है और हर item रखना होगा। एक वृत्ताकार बफ़र एक भरे-बफ़र निर्णय के लिए मजबूर करता है।
- items को एक crash से बचना होगा या अलग मशीनों पर प्रक्रियाओं के बीच साझा होना होगा। एक टिकाऊ log या message broker उपयोग करें; [सेगमेंटेड लॉग](../सेगमेंटेड-लॉग/) और [क्यू-आधारित लोड लेवलिंग](../क्यू-आधारित-लोड-लेवलिंग/) देखें।
- items को प्राथमिकता क्रम या यादृच्छिक हटाने की ज़रूरत है। एक वृत्ताकार बफ़र सख़्ती से FIFO है।
- throughput मामूली है और एक मानक library समवर्ती कतार पहले से आपकी ज़रूरतें पूरी करती है। एक हाथ से बना lock-मुक्त ring स्वामित्व रखने के लिए सूक्ष्म कोड है।
- कई उत्पादक और कई उपभोक्ता एक ही ring पर विवाद करते हैं। एक सावधान sequencer डिज़ाइन के बिना, दावा चरण bottleneck बनता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| setup के बाद बिना आवंटन के O(1) push और pop | निश्चित क्षमता पहले से चुननी होगी |
| सीमित memory अधिभार को एक स्पष्ट निर्णय में बदलती है | भरा बफ़र रोकने, गिराने, या अधिलेखित करने के लिए मजबूर करता है |
| SPSC मामले में lock-मुक्त | multi-producer या multi-consumer versions को सही करना बहुत कठिन है |
| cache-अनुकूल क्रमिक पहुँच | memory क्रम bugs सूक्ष्म और platform-निर्भर हैं |
| सरल, अच्छी तरह समझी गई डेटा संरचना | अधिक आकार memory बर्बाद करता है और धीमे उपभोक्ताओं को छिपाता है; कम आकार डेटा गिराता है |

केंद्रीय तनाव क्षमता और ईमानदारी के बीच है। एक बड़ा ring लंबे उछाल सोखता है लेकिन उस क्षण को टालता है जब एक धीमा उपभोक्ता दृश्यमान होता है, और उसमें प्रतीक्षा करते हर item के लिए latency जोड़ता है। एक छोटा ring latency कम रखता है और अधिभार को जल्दी उजागर करता है, अधिक बार-बार अतिप्रवाह निर्णयों की क़ीमत पर। ring को उस उछाल के लिए आकार दें जिसकी आप अपेक्षा करते हैं, न कि सबसे बुरे के लिए जिसकी आप कल्पना कर सकते हैं, और एक भरे बफ़र को छिपाने लायक एक त्रुटि के बजाय [लोड शेडिंग](../लोड-शेडिंग/) या backpressure लागू करने के संकेत के रूप में मानें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **दो की घातें उपयोग करें।** masking भाग को बदलता है, और counters स्वाभाविक रूप से लिपट सकते हैं।
- **लिखने के बाद प्रकाशित करें।** उत्पादक को release क्रम के साथ `head` आगे बढ़ाने से पहले slot लिखना होगा; उपभोक्ता को slot पढ़ने से पहले acquire क्रम के साथ `head` पढ़ना होगा। JavaScript में, `Atomics.load` और `Atomics.store` यह देते हैं।
- **false sharing से बचें।** layout नियंत्रित करने वाली भाषाओं में `head` और `tail` को अलग cache lines पर रखें, ताकि उत्पादक और उपभोक्ता एक-दूसरे के cache को अमान्य न करें। Disruptor इसी कारण से अपने sequence counters को pad करता है; [false sharing](https://en.wikipedia.org/wiki/False_sharing) देखें।
- **दूसरे पक्ष का counter cache करें।** एक उत्पादक अपने देखे अंतिम `tail` को याद रख सकता है और उसे केवल तब फिर से load कर सकता है जब ring भरा दिखे, cross-core traffic बचाते हुए।
- **पुनः उपयोग योग्य records को प्राथमिकता दें।** slots में पूर्व-आवंटित records संग्रहीत करना, जैसा Disruptor करता है, प्रति item एक नया object बनाने से बचता है।
- **एक प्रतीक्षा रणनीति चुनें।** busy-spinning सबसे कम latency देता है और एक core जलाता है; सोना या रोकना बिजली बचाता है और जागने की देरी जोड़ता है।
- **लिपटना टेस्ट करें।** wraparound का अभ्यास करने के लिए tests में counters को उनके अधिकतम के पास शुरू करें, और sequence संख्याएँ जाँचने वाले लंबे उत्पादक-उपभोक्ता stress tests चलाएँ।

## ज्ञात उपयोग

- एलमैक्स डिसरप्टर, LMAX Exchange की एक Java library, padded sequence counters के साथ पूर्व-आवंटित इवेंट्स का एक वृत्ताकार बफ़र उपयोग करती है; Apache Log4j 2 इसे asynchronous loggers के लिए उपयोग करता है।
- लिनक्स `io_uring` साझा submission और completion rings के ज़रिए applications और kernel के बीच संचार करता है।
- लिनक्स kernel `kfifo` देता है और drivers के लिए वृत्ताकार बफ़र परिपाटियाँ दस्तावेज़ित करता है।
- नेटवर्क इंटरफ़ेस cards transmit और receive कतारों के लिए descriptor rings उपयोग करते हैं।
- ऑडियो सिस्टम audio callback और application के बीच वृत्ताकार बफ़रों के ज़रिए नमूना डेटा पास करते हैं।

## संबंधित पैटर्न

- [प्रोड्यूसर-कंज़्यूमर](../प्रोड्यूसर-कंज़्यूमर/): समन्वय पैटर्न; एक वृत्ताकार बफ़र इसे लागू करने के लिए एक सामान्य सीमित कतार है।
- [बैकप्रेशर](../बैकप्रेशर/): वह जो एक भरे ring को आमतौर पर उस डेटा के लिए ट्रिगर करना चाहिए जिसे खोया नहीं जाना चाहिए।
- [लोड शेडिंग](../लोड-शेडिंग/): वैकल्पिक अतिप्रवाह नीति जब बासी डेटा बेकार हो।
- [ऑब्जेक्ट पूल](../ऑब्जेक्ट-पूल/): प्रति item आवंटन के बजाय memory को पूर्व-आवंटित और पुनः उपयोग करने का विचार साझा करता है।
- [क्यू-आधारित लोड लेवलिंग](../क्यू-आधारित-लोड-लेवलिंग/): सर्विसों के बीच वही buffering विचार, टिकाऊ कतारें उपयोग करते हुए।
- [सेगमेंटेड लॉग](../सेगमेंटेड-लॉग/): एक टिकाऊ, केवल-जोड़ने वाला विकल्प जब items को रखना और फिर से चलाना हो।
- [इवेंट लूप](../इवेंट-लूप/): अक्सर एक ring का उपभोक्ता पक्ष, दूसरे काम के बीच उसे batches में ख़ाली करता हुआ।

## संदर्भ और आगे पढ़ने के लिए

- Martin Thompson, Dave Farley, Michael Barker, Patricia Gee, और Andrew Stewart, “Disruptor: High performance alternative to bounded queues for exchanging data between concurrent threads”, LMAX, 2011। <https://lmax-exchange.github.io/disruptor/disruptor.html>
- LMAX Disruptor project site। <https://lmax-exchange.github.io/disruptor/>
- Martin Fowler, “The LMAX Architecture”, martinfowler.com, 2011। <https://martinfowler.com/articles/lmax.html>
- Linux kernel दस्तावेज़ीकरण, “Circular Buffers”। <https://www.kernel.org/doc/html/latest/core-api/circular-buffers.html>
- Leslie Lamport, “Specifying Concurrent Program Modules”, *ACM Transactions on Programming Languages and Systems*, 5(2), 1983। क्लासिक एकल-उत्पादक, एकल-उपभोक्ता वृत्ताकार कतार शामिल है।
- Maurice Herlihy और Nir Shavit, *The Art of Multiprocessor Programming*, Morgan Kaufmann, 2008। सीमित और lock-मुक्त कतारों को शामिल करती है।
- MDN Web Docs, “Atomics”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Atomics>
- Wikipedia, “Circular buffer”। <https://en.wikipedia.org/wiki/Circular_buffer>
