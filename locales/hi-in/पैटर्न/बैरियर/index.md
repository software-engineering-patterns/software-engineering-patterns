---
title: बैरियर
slug: बैरियर
category: concurrency
kind: pattern
summary: समानांतर workers के एक निश्चित समूह को एक समकालन बिंदु पर तब तक प्रतीक्षा कराएँ जब तक वे सब न पहुँच जाएँ, फिर उन्हें एक साथ अगले चरण में छोड़ें।
aliases:
  - बैरियर
  - अवरोध
  - चक्रीय बैरियर
  - मिलन बिंदु
  - समकालन बैरियर
  - Barrier
  - Cyclic barrier
  - Rendezvous
  - Synchronization barrier
tags:
  - synchronization
  - parallelism
  - phases
  - bulk-synchronous
related:
  - फ़ोर्क-जॉइन
  - वर्क-स्टीलिंग
  - थ्रेड-पूल
  - गार्डेड-सस्पेंशन
  - मॉनिटर-ऑब्जेक्ट
  - स्ट्रक्चर्ड-कॉनकरेंसी
  - mapreduce
---
# बैरियर

## सारांश

एक अवरोध पक्षों की एक ज्ञात संख्या के लिए एक समकालन बिंदु है। अवरोध तक पहुँचने वाला हर पक्ष रुकता है और प्रतीक्षा करता है; जब अंतिम आता है, तो वे सब एक साथ छोड़े जाते हैं और अगले चरण में जारी रहते हैं। एक चक्रीय अवरोध फिर स्वयं को रीसेट करता है, ताकि वही समूह चक्र दोहरा सके: एक चरण गणना करें, अवरोध पर मिलें, अगला चरण गणना करें। यह simulations, पुनरावृत्त solvers, और stencil गणनाओं जैसे चरणबद्ध समानांतर algorithms की रीढ़ है।

## अन्य नाम

चक्रीय बैरियर (Cyclic barrier; Java का `CyclicBarrier`), मिलन बिंदु (rendezvous), और समकालन बैरियर (synchronization barrier)। एक GPU thread block पर एक अवरोध को अक्सर बस “syncthreads” कहा जाता है, CUDA के `__syncthreads()` के नाम पर।

## उद्देश्य

एक समानांतर गणना को चरणों में अलग करें ताकि कोई worker चरण *n + 1* तब तक शुरू न करे जब तक हर worker चरण *n* पूरा न कर ले, जबकि workers, उनके threads, और उनकी स्थानीय स्थिति को चरणों के पार जीवित रखते हुए।

## समस्या

एक retailer छुट्टियों का stock कहाँ रखना है यह तय करने के लिए अगले 90 दिनों के लिए 400 क्षेत्रीय warehouses में inventory का अनुकरण करता है। हर अनुकरणीय दिन के दो चरण हैं। पहले, हर warehouse अपने माँग पूर्वानुमान के अनुसार बेचता है। दूसरे, warehouses पुनर्संतुलन करते हैं: हर एक stock अंतर का एक अंश अपने पड़ोसियों की ओर ले जाता है, एक पार्श्व transshipment मॉडल जो एक क्लासिक [stencil computation](https://en.wikipedia.org/wiki/Stencil_code) है। चार worker threads warehouses बाँटते हैं, हर एक 100, और stock स्तरों को साझा memory में साझा करते हैं।

पहला समानांतर version बस हर worker को अपने दिनों पर लूप करने देता है। परिणाम run से run बदलते हैं। कारण चरणों के पार एक data race है: worker 2 दिन 14 के पुनर्संतुलन चरण पर पहुँचता है और worker 3 के स्वामित्व वाले एक पड़ोसी का stock पढ़ता है, जो अभी भी दिन 14 की बिक्री लागू कर रहा है, या पहले ही दिन 15 में आगे दौड़ चुका है। पुनर्संतुलन कल, आज, और कल के मिश्रण को पढ़ता है।

दूसरा version हर दिन के हर चरण के लिए ताज़ा workers spawn करता है और उन्हें जोड़ता है, प्रति चरण एक [फ़ोर्क-जॉइन](../फ़ोर्क-जॉइन/)। परिणाम अब सही हैं, लेकिन workers शुरू करने, कॉन्फ़िगरेशन कॉपी करने, और caches गर्म करने के 180 दौर स्वयं अनुकरण से अधिक लागत रखते हैं। अनुकरण को चार workers को चलते रखना और उन्हें हर चरण के अंत में मिलाना चाहिए।

## संदर्भ और प्रभावी कारक

- **चरण विश्व स्तर पर एक-दूसरे पर निर्भर करते हैं।** चरण दो वह डेटा पढ़ता है जिसे हर worker ने चरण एक में लिखा।
- **workers लंबे समय तक जीवित हैं।** प्रति चरण threads बनाना, डेटा load करना, और caches गर्म करना बहुत महँगा है।
- **पक्षों की संख्या ज्ञात है।** workers का वही निश्चित समूह हर चरण में भाग लेता है।
- **सबसे धीमा worker गति तय करता है।** हर कोई अंतिम आगमन की प्रतीक्षा करता है, इसलिए असंतुलन सीधे निष्क्रिय समय में बदलता है।
- **दृश्यता गारंटीकृत होनी चाहिए।** अवरोध से पहले किए writes को उसके बाद हर पक्ष के लिए दृश्यमान होना चाहिए, जिसके लिए वास्तविक hardware पर एक प्रतीक्षा के साथ एक [memory barrier](https://en.wikipedia.org/wiki/Memory_barrier) भी आवश्यक है।
- **एक ग़ायब पक्ष सबको अटकाता है।** अगर एक worker crash होता है, तो दूसरे हमेशा प्रतीक्षा करते हैं जब तक अवरोध तोड़ा न जा सके।

## समाधान

समूह को एक साझा अवरोध object दें जो जानता है कि कितने पक्षों की अपेक्षा करनी है। एक सामान्य कार्यान्वयन स्थिति के तीन टुकड़े रखता है:

- वर्तमान चरण के लिए एक **आगमन गिनती**,
- एक **पीढ़ी** (या चरण संख्या) जो हर बार अवरोध ट्रिगर होने पर बढ़ती है, और
- एक **टूटा** flag जो तब सेट होता है जब कोई पक्ष हार मान ले।

जब एक पक्ष आता है, तो वह वर्तमान पीढ़ी दर्ज करता है और गिनती बढ़ाता है। अगर वह अंतिम नहीं है, तो वह पीढ़ी बदलने तक प्रतीक्षा करता है। अंतिम आगमन गिनती को शून्य पर रीसेट करता है, पीढ़ी बढ़ाता है, और सबको जगाता है। गिनती के बजाय पीढ़ी पर प्रतीक्षा करना वह है जो अवरोध को सुरक्षित रूप से पुनः उपयोग योग्य बनाता है: एक तेज़ पक्ष जो अगले चरण में दौड़कर फिर से आता है उसे एक धीमे पक्ष से भ्रमित नहीं किया जा सकता जिसने अभी पिछला नहीं छोड़ा। क्लासिक algorithms “sense reversal” से वही हासिल करते हैं।

कई अवरोध एक **अवरोध क्रिया** भी देते हैं, किसी के छोड़े जाने से पहले अंतिम आगमन द्वारा प्रति चरण ठीक एक बार चलाया गया कोड, जो buffers बदलने, अभिसरण जाँचने, या प्रगति log करने के लिए उपयोगी है। Java का `CyclicBarrier` एक स्वीकार करता है; उदाहरण अंतिम आगमन को `true` लौटाता है ताकि कॉलर वही कर सके।

प्रतिभागी हैं:

- **पक्ष**: वे workers जो गणना करते हैं और फिर आते हैं।
- **अवरोध**: साझा गिनती, पीढ़ी, और टूटा flag, साथ में प्रतीक्षा और जगाने का तंत्र।
- **साझा चरण डेटा**: जो हर पक्ष एक चरण में लिखता है और दूसरे अगले में पढ़ते हैं।
- **अवरोध क्रिया** (वैकल्पिक): प्रति-चरण काम एक बार किया जाता है, जबकि हर कोई रुका है।

एक अवरोध को उसके पड़ोसियों से भ्रमित न करें। एक **join** एक बार प्रतीक्षा करता है, उन tasks के लिए जो फिर समाप्त होते हैं। एक **latch** (Java का `CountDownLatch`, C++ का `std::latch`) एक-बार है और आगमन को प्रतीक्षा से अलग करता है: कुछ पक्ष गिनती घटाते हैं और दूसरे प्रतीक्षा करते हैं। एक **phaser** अवरोध को उन पक्षों तक सामान्यीकृत करता है जो गतिशील रूप से पंजीकृत और अपंजीकृत होते हैं। लेस्ली वैलिएंट का [bulk synchronous parallel](https://en.wikipedia.org/wiki/Bulk_synchronous_parallel) मॉडल अवरोध को supersteps के एक पूरे programming मॉडल में बदलता है।

## संरचना

```mermaid
sequenceDiagram
    participant W1 as Worker 1
    participant W2 as Worker 2
    participant W3 as Worker 3
    participant B as Barrier (parties = 3)
    W1->>B: arrive (count 1), wait
    W3->>B: arrive (count 2), wait
    Note over W2: still computing phase n
    W2->>B: arrive (count 3): last
    B->>B: count = 0, generation++
    B-->>W1: release
    B-->>W2: release
    B-->>W3: release
    Note over W1,W3: all start phase n + 1
```

workers 1 और 3 चरण जल्दी पूरा करके प्रतीक्षा करते हैं। worker 2, पिछड़ने वाला, अंतिम आता है; उसका आगमन गिनती रीसेट करता है, पीढ़ी आगे बढ़ाता है, और सबको छोड़ता है। तीनों यह जानते हुए अगला चरण शुरू करते हैं कि पिछले चरण का हर write पूरा और दृश्यमान है।

## उदाहरण

अनुकरण Node.js worker threads पर चलता है, जो एक `SharedArrayBuffer` के ज़रिए memory साझा करते हैं। अवरोध स्वयं उस साझा memory में रहता है और गिनती, प्रतीक्षा, और जगाने के लिए `Atomics` उपयोग करता है। `Atomics.wait` कॉल करने वाले thread को रोकता है, जो ठीक वह है जिसकी एक अवरोध को ज़रूरत है और यही कारण है कि यह मुख्य event loop के बजाय workers के अंदर चलता है।

```typescript
// shared-barrier.ts
const COUNT = 0;
const GENERATION = 1;
const BROKEN = 2;

export class BrokenBarrierError extends Error {
  constructor(reason: string) {
    super(`barrier broken: ${reason}`);
    this.name = "BrokenBarrierError";
  }
}

export class SharedBarrier {
  private readonly state: Int32Array;

  static createBuffer(): SharedArrayBuffer {
    return new SharedArrayBuffer(3 * Int32Array.BYTES_PER_ELEMENT);
  }

  constructor(buffer: SharedArrayBuffer, private readonly parties: number) {
    this.state = new Int32Array(buffer);
  }

  /** Blocks until all parties arrive. Returns true for exactly one party per phase (the last to arrive). */
  arriveAndWait(timeoutMs = 30_000): boolean {
    if (Atomics.load(this.state, BROKEN) === 1) throw new BrokenBarrierError("another party failed");
    const generation = Atomics.load(this.state, GENERATION);
    const arrived = Atomics.add(this.state, COUNT, 1) + 1;

    if (arrived === this.parties) {
      Atomics.store(this.state, COUNT, 0);
      Atomics.add(this.state, GENERATION, 1);
      Atomics.notify(this.state, GENERATION);
      return true;
    }

    const deadline = Date.now() + timeoutMs;
    while (Atomics.load(this.state, GENERATION) === generation) {
      if (Atomics.load(this.state, BROKEN) === 1) throw new BrokenBarrierError("another party failed");
      const remaining = deadline - Date.now();
      if (remaining <= 0) {
        this.break();
        throw new BrokenBarrierError(`timed out after ${timeoutMs} ms`);
      }
      Atomics.wait(this.state, GENERATION, generation, remaining);
    }
    return false;
  }

  /** Releases every waiting party with an error; call it when a party cannot continue. */
  break(): void {
    Atomics.store(this.state, BROKEN, 1);
    Atomics.notify(this.state, GENERATION);
  }
}
```

हर worker दिनों के माध्यम से warehouses का अपना हिस्सा चलाता है। stock दो साझा buffers में रहता है: पुनर्संतुलन चरण `current` पढ़ता है (बिक्री के दौरान सबके द्वारा लिखा) और `next` लिखता है (केवल अपने warehouses), और buffers दिन के अंत में बदलते हैं। प्रति दिन दो अवरोध चरणों को अलग रखते हैं।

```typescript
// simulation-worker.ts
import { parentPort, workerData } from "node:worker_threads";
import { SharedBarrier } from "./shared-barrier.js";

interface SimulationInput {
  barrierBuffer: SharedArrayBuffer;
  parties: number;
  stockA: SharedArrayBuffer;
  stockB: SharedArrayBuffer;
  neighbors: number[][]; // neighbors[i] lists warehouses adjacent to warehouse i
  owned: number[];       // warehouses this worker simulates
  days: number;
  transferRate: number;  // share of each stock difference moved per day
}

const input = workerData as SimulationInput;
const barrier = new SharedBarrier(input.barrierBuffer, input.parties);
let current = new Float64Array(input.stockA);
let next = new Float64Array(input.stockB);

const forecastDemand = (warehouse: number, day: number): number =>
  20 + ((warehouse * 7 + day * 13) % 11) + (day % 7 >= 5 ? 15 : 0); // weekend peak

try {
  for (let day = 0; day < input.days; day++) {
    for (const w of input.owned) current[w] = Math.max(0, current[w] - forecastDemand(w, day));

    barrier.arriveAndWait(); // every warehouse has sold before anyone reads a neighbor

    for (const w of input.owned) {
      let flow = 0;
      for (const n of input.neighbors[w]) flow += current[n] - current[w];
      next[w] = current[w] + input.transferRate * flow;
    }

    barrier.arriveAndWait(); // every next[w] is written before anyone reuses current
    [current, next] = [next, current];
  }
  parentPort?.postMessage({ ok: true });
} catch (error) {
  barrier.break(); // do not leave the other workers waiting forever
  throw error;
}
```

दूसरा अवरोध भूलना आसान है और पहले जितना ही आवश्यक है। इसके बिना, एक तेज़ worker buffers बदलकर अगले दिन का पुनर्संतुलन शुरू करेगा, उस array में लिखते हुए जिसे एक धीमा worker अभी भी पढ़ रहा है।

मुख्य thread साझा memory आवंटित करता है, warehouses का विभाजन करता है, workers शुरू करता है, और परिणाम पढ़ता है:

```typescript
// run-simulation.ts
import { Worker } from "node:worker_threads";
import { SharedBarrier } from "./shared-barrier.js";

const WAREHOUSES = 400;
const WORKERS = 4;
const DAYS = 90;
const perWorker = WAREHOUSES / WORKERS;

const stockA = new SharedArrayBuffer(WAREHOUSES * Float64Array.BYTES_PER_ELEMENT);
const stockB = new SharedArrayBuffer(WAREHOUSES * Float64Array.BYTES_PER_ELEMENT);
new Float64Array(stockA).fill(2_500); // opening stock per warehouse

// Regional hubs on a ring: each trades with the hub on either side.
const neighbors = Array.from({ length: WAREHOUSES }, (_, i) => [(i + WAREHOUSES - 1) % WAREHOUSES, (i + 1) % WAREHOUSES]);
const barrierBuffer = SharedBarrier.createBuffer();

const workers = Array.from({ length: WORKERS }, (_, w) =>
  new Worker(new URL("./simulation-worker.js", import.meta.url), {
    workerData: {
      barrierBuffer,
      parties: WORKERS,
      stockA,
      stockB,
      neighbors,
      owned: Array.from({ length: perWorker }, (_, k) => w * perWorker + k),
      days: DAYS,
      transferRate: 0.2,
    },
  }),
);

await Promise.all(
  workers.map((worker) => new Promise((resolve, reject) => {
    worker.once("message", resolve);
    worker.once("error", reject);
  })),
);

const finalStock = new Float64Array(DAYS % 2 === 0 ? stockA : stockB);
const shortages = finalStock.filter((units) => units < 100).length;
console.log(`warehouses below safety stock after ${DAYS} days: ${shortages}`);
```

अनुकरण अब हर run में एक ही उत्तर देता है, और चार workers सभी 90 दिनों के लिए जीवित रहते हैं। सादे `Float64Array` writes अवरोध के बाद पढ़ने के लिए सुरक्षित हैं क्योंकि `Atomics` ऑपरेशन क्रमिक रूप से सुसंगत हैं: एक worker ने अपने `Atomics.add` से पहले जो कुछ लिखा वह नई पीढ़ी देखने वाले हर worker को दृश्यमान है।

## कब उपयोग करें

- एक पुनरावृत्त algorithm lockstep चरणों में चलता है, और हर चरण पिछले में सभी workers द्वारा उत्पन्न परिणाम पढ़ता है: भौतिक और व्यावसायिक अनुकरण, stencil गणनाएँ, पुनरावृत्त solvers, supersteps में graph algorithms।
- workers बनाना महँगा है या वे मूल्यवान स्थानीय स्थिति (caches, डेटा के विभाजन) रखते हैं, इसलिए आप उन्हें चरणों के पार रखना चाहते हैं।
- प्रतिभागियों की संख्या run के लिए निश्चित है।
- आपको समानांतर कोड से एक नियतात्मक परिणाम चाहिए जो अन्यथा चरणों के पार race करेगा।
- load testing या benchmarking के लिए कई threads या clients को एक ही क्षण में एक ऑपरेशन शुरू करना है।

## कब उपयोग न करें

- गणना का एक अकेला चरण है। [फ़ोर्क-जॉइन](../फ़ोर्क-जॉइन/) उपयोग करें और अंत में एक बार जोड़ें।
- workers को केवल एक-दूसरे को items सौंपने हैं। चरणों के बीच एक कतार या channel ([प्रोड्यूसर-कंज़्यूमर](../प्रोड्यूसर-कंज़्यूमर/)) तेज़ चरणों को प्रतीक्षा करने के बजाय आगे दौड़ने देता है।
- tasks अनियमित और गतिशील रूप से बने हैं। अवरोध सबको सबसे धीमे की प्रतीक्षा कराते हैं; [वर्क स्टीलिंग](../वर्क-स्टीलिंग/) इसके बजाय ऐसे भारों को संतुलित करती है।
- एक-बार “आरंभ पूरा होने तक प्रतीक्षा करें” संकेत। एक latch या एक [फ़्यूचर और प्रॉमिस](../फ़्यूचर-और-प्रॉमिस/) सही उपकरण है।
- प्रतिभागी अविश्वसनीय नेटवर्कों वाली मशीनों में वितरित हैं। एक वितरित अवरोध को इस पैटर्न से कहीं आगे समन्वय सर्विसें और विफलता संचालन चाहिए।
- प्रतिभागियों का समूह चरण से चरण बदलता है। गतिशील पंजीकरण के साथ एक phaser-शैली primitive उपयोग करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| सरल मानसिक मॉडल: चरण कभी ओवरलैप नहीं होते | सबसे धीमा worker हर चरण के लिए गति तय करता है |
| चरणबद्ध समानांतर algorithms को नियतात्मक बनाता है | एक विफल या धीमा पक्ष बाक़ी सबको रोकता है जब तक अवरोध टूट या timeout न हो सके |
| workers और उनकी स्थिति को चरणों के पार जीवित रखता है | रोकने वाली प्रतीक्षाएँ threads बाँधती हैं, जो event loops पर एक समस्या है |
| चरणों के बीच memory दृश्यता देता है | प्रति चरण समकालन लागत सीमित करती है कि चरण कितने बारीक हो सकते हैं |
| साफ़ read और write अलगाव के लिए दोहरे buffering के साथ संयोजित होता है | चक्रीय अवरोधों के लिए पक्षों की संख्या निश्चित है |

केंद्रीय तनाव सरलता और निष्क्रिय समय के बीच है। एक अवरोध तर्क करना आसान बनाता है, क्योंकि हर चरण पिछले के पूरे परिणाम देखता है, और इसके लिए हर worker के सबसे धीमे की प्रतीक्षा करने से भुगतान करता है। प्रति चरण काम को संतुलित करके, चरणों को अवरोध की लागत के सापेक्ष बड़ा बनाकर, और उन अवरोधों को हटाकर जिनकी ज़रूरत नहीं, उस लागत को कम रखें। कुछ algorithms एक वैश्विक अवरोध को पड़ोसियों के बीच बिंदु-से-बिंदु समकालन से बदल सकते हैं, जो दूर के workers को सुरक्षित रूप से अलग होने देता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **केवल आगमन नहीं, पीढ़ियाँ गिनें।** एक पुनः उपयोग योग्य अवरोध को लगातार चरणों में अंतर करना होगा; पीढ़ी counter (या sense reversal) वह है जो एक तेज़ पक्ष को अगले चरण के अवरोध से फिसलने से रोकता है।
- **हमेशा विफलता संभालें।** प्रतीक्षाओं को एक timeout दें और जब एक पक्ष विफल हो तो अवरोध तोड़ें, जैसा उदाहरण करता है। Java का `CyclicBarrier` इसी कारण से हर प्रतीक्षक को `BrokenBarrierException` फेंकता है।
- **algorithm को core गिनती के साथ scale करें।** एक अकेला साझा counter बड़ी मशीनों पर एक hot spot बनता है। मेलर-क्रमी और स्कॉट द्वारा वर्णित combining-tree और dissemination अवरोध traffic फैलाते हैं।
- **एक event loop को न रोकें।** JavaScript में, `Atomics.wait` केवल workers में उपयोग करें। एक thread पर async tasks के लिए, promises से बना एक async अवरोध (हर आगमन एक साझा promise की प्रतीक्षा करता है जिसे अंतिम आगमन resolve करता है) बिना रोके वही चरण अर्थ देता है।
- **अंतिम आगमन का उपयोग करें।** `true` return (या एक अवरोध क्रिया) प्रति-चरण एक-बार काम जैसे एक अभिसरण जाँच या प्रगति रिपोर्टिंग का स्थान है।
- **तिरछे समय के साथ टेस्ट करें।** tests में कुछ workers में यादृच्छिक देरी जोड़ें; चरण bugs आमतौर पर केवल तब दिखते हैं जब एक worker बहुत आगे दौड़ता है।

## ज्ञात उपयोग

- जावा का `java.util.concurrent` में `CyclicBarrier` और `Phaser`।
- डॉटनेट का `System.Threading.Barrier`, जो एक चरण-पश्चात क्रिया और गतिशील प्रतिभागी गिनतियों का समर्थन करता है।
- सी++20 का `std::barrier` (एक पूर्णता फ़ंक्शन के साथ) और एक-बार `std::latch`।
- पॉज़िक्स threads का `pthread_barrier_wait`।
- ओपनएमपी का `#pragma omp barrier` और एक parallel लूप के अंत में अंतर्निहित अवरोध।
- एमपीआई का वितरित-memory programs के लिए `MPI_Barrier`।
- क्यूडा का `__syncthreads()`, जो एक GPU thread block में सभी threads को समकालित करता है।
- गूगल का प्रीगेल और उस पर आधारित सिस्टम (Apache Giraph) वैश्विक अवरोधों से अलग supersteps में graph algorithms चलाते हैं।

## संबंधित पैटर्न

- [फ़ोर्क-जॉइन](../फ़ोर्क-जॉइन/): इसका join अंत में एक-बार प्रतीक्षा है; एक अवरोध लंबे समय तक जीवित workers के बीच चरणों के बीच एक आवर्ती प्रतीक्षा है।
- [वर्क स्टीलिंग](../वर्क-स्टीलिंग/): अनियमित काम को गतिशील रूप से संतुलित करती है, सबको सबसे धीमे की प्रतीक्षा कराने की विपरीत रणनीति।
- [थ्रेड पूल](../थ्रेड-पूल/): workers देता है; सावधान रहें कि अवरोध पक्षों को पक्ष गिनती से छोटे pool पर न चलाएँ, वरना अवरोध कभी ट्रिगर नहीं होता।
- [गार्डेड सस्पेंशन](../गार्डेड-सस्पेंशन/): सामान्य “शर्त सत्य होने तक प्रतीक्षा करें” पैटर्न जिसे एक अवरोध विशेषीकृत करता है।
- [मॉनिटर ऑब्जेक्ट](../मॉनिटर-ऑब्जेक्ट/): एक lock और एक condition variable के साथ एक अवरोध लागू करने का एक सामान्य तरीक़ा।
- [स्ट्रक्चर्ड कॉनकरेंसी](../स्ट्रक्चर्ड-कॉनकरेंसी/): एक join के साथ समाप्त होने वाले दायरे वाले task समूह, एक अवरोध का एक-बार चचेरा भाई।
- [MapReduce](../mapreduce/): map और reduce के बीच shuffle एक cluster में एक वैश्विक अवरोध के रूप में कार्य करता है।

## संदर्भ और आगे पढ़ने के लिए

- John M. Mellor-Crummey और Michael L. Scott, “Algorithms for Scalable Synchronization on Shared-Memory Multiprocessors”, *ACM Transactions on Computer Systems*, 9(1), 1991। <https://doi.org/10.1145/103727.103729>
- Leslie G. Valiant, “A Bridging Model for Parallel Computation”, *Communications of the ACM*, 33(8), 1990। <https://doi.org/10.1145/79173.79181>
- Maurice Herlihy, Nir Shavit, Victor Luchangco, और Michael Spear, *The Art of Multiprocessor Programming*, दूसरा संस्करण, Morgan Kaufmann, 2020।
- Allen B. Downey, *The Little Book of Semaphores*, Green Tea Press। <https://greenteapress.com/wp/semaphores/>
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes, और Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006।
- Oracle, Java SE 21 API दस्तावेज़ीकरण, “CyclicBarrier”। <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/CyclicBarrier.html>
- Microsoft, “.NET API reference: Barrier class”। <https://learn.microsoft.com/en-us/dotnet/api/system.threading.barrier>
- cppreference.com, “std::barrier”। <https://en.cppreference.com/w/cpp/thread/barrier>
- Wikipedia, “Barrier (computer science)”। <https://en.wikipedia.org/wiki/Barrier_(computer_science)>
