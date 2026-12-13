---
title: हाफ़-सिंक/हाफ़-एसिंक
slug: हाफ़-सिंक-हाफ़-एसिंक
category: concurrency
kind: pattern
summary: एक समवर्ती सिस्टम को एक asynchronous परत में बाँटें जो I/O इवेंट को कुशलता से संभालती है और एक synchronous परत में जहाँ सरल blocking कोड वास्तविक काम करता है, एक कतार से जुड़ी।
aliases:
  - हाफ़-सिंक/हाफ़-एसिंक
  - आधा-समकालिक/आधा-असमकालिक
  - Half-Sync/Half-Async
tags:
  - concurrency
  - architecture
  - posa2
  - queues
  - worker-threads
related:
  - रिएक्टर
  - प्रोएक्टर
  - एक्टिव-ऑब्जेक्ट
  - प्रोड्यूसर-कंज़्यूमर
  - थ्रेड-पूल
  - लीडर-फ़ॉलोअर
  - इवेंट-लूप
  - क्यू-आधारित-लोड-लेवलिंग
---
# हाफ़-सिंक/हाफ़-एसिंक

## सारांश

आधा-समकालिक/आधा-असमकालिक एक आर्किटेक्चरल पैटर्न है जो एक समवर्ती सिस्टम को दो परतों में बाँटता है जो हर एक वह programming मॉडल उपयोग करती है जिसमें वह अच्छी है। एक asynchronous परत बिना रुके I/O इवेंट पर प्रतिक्रिया करती है, एक synchronous परत अपने threads पर सीधा, blocking-शैली कोड चलाती है, और उनके बीच एक कतार परत requests को एक से दूसरी तक सौंपती है। आपको इवेंट-चालित I/O की दक्षता और क्रमिक कोड की सरलता मिलती है, एक कतार और एक thread hop की क़ीमत पर।

## उद्देश्य

एक समवर्ती सिस्टम में asynchronous और synchronous सर्विस प्रसंस्करण को अलग करें, ताकि हर एक को एक-दूसरे को घटाए बिना उसकी स्वाभाविक शैली में program किया जा सके, और उन्हें एक अच्छी तरह से परिभाषित कतार परत के ज़रिए संवाद करने दें।

## समस्या

एक भुगतान प्लेटफ़ॉर्म card नेटवर्कों से settlement फ़ाइलें webhooks के रूप में प्राप्त करता है। हर webhook कुछ हज़ार ट्रांज़ैक्शनों का एक batch देता है। सर्विस को webhook को जल्दी स्वीकार करना होगा (नेटवर्क कुछ सेकंड बाद पुनःप्रयास करता है), फिर batch parse करना, हर ट्रांज़ैक्शन को एक ऑर्डर से मिलाना, शुल्क और मुद्रा रूपांतरणों की गणना करना, और एक reconciliation रिपोर्ट उत्पन्न करनी होगी।

टीम ने इसे Node.js पर बनाया क्योंकि HTTP पक्ष को सैकड़ों धीमे connections सस्ते में संभालने हैं, जो एक [event loop](https://en.wikipedia.org/wiki/Event_loop) अच्छा करता है। फिर reconciliation कोड उसी thread पर आ गया। एक बड़े batch के लिए मिलान और शुल्क गणना में कुछ सौ milliseconds का शुद्ध CPU लगता है। जब एक batch चलता है, तो event loop connections स्वीकार नहीं कर सकता, स्वास्थ्य जाँचों का उत्तर नहीं दे सकता, या दूसरे webhooks स्वीकार नहीं कर सकता, इसलिए नेटवर्क timeout होकर फिर से भेजते हैं, जो backlog को बदतर बनाता है।

reconciliation को छोटे asynchronous चरणों की एक श्रृंखला के रूप में फिर से लिखना जो event loop को रास्ता देते हैं latency ठीक करेगा लेकिन पठनीय बिज़नेस लॉजिक को callbacks और chunking की भूलभुलैया में बदल देगा। सब कुछ blocking threads पर ले जाना reconciliation को आसान बनाएगा लेकिन हर निष्क्रिय connection पर एक thread बर्बाद करेगा। कोई भी शैली पूरे सिस्टम के अनुकूल नहीं। आप समस्या का हर आधा हिस्सा उस शैली में चाहते हैं जो उसमें फ़िट हो।

## संदर्भ और प्रभावी कारक

- **I/O स्वभाव से asynchronous है।** नेटवर्क cards, disks, और operating systems इवेंट तब देते हैं जब वे होते हैं, और इवेंट-चालित कोड कम threads के साथ कई connections संभालता है।
- **बिज़नेस लॉजिक synchronously लिखना आसान है।** स्थानीय variables, loops, और exceptions वाला क्रमिक कोड state machines या callback श्रृंखलाओं की तुलना में लिखना, समीक्षा करना, और debug करना आसान है।
- **लंबी गणनाएँ event loops को रोकती हैं।** asynchronous पक्ष पर कोई भी CPU-भारी या blocking चरण हर दूसरे इवेंट को रोकता है।
- **threads मुफ़्त नहीं हैं।** जब connections कई और अधिकतर निष्क्रिय हों तो प्रति connection एक thread memory और [context switches](https://en.wikipedia.org/wiki/Context_switch) की लागत है।
- **दोनों पक्ष अलग गतियों पर चलते हैं,** इसलिए किसी चीज़ को उनके बीच उछाल सोखने होंगे और धीमे पक्ष के पीछे गिरने पर वापस धकेलना होगा।

## समाधान

सिस्टम को तीन परतों में बाँटें।

- **Asynchronous सर्विस परत**: बिना रुके निम्न-स्तरीय I/O इवेंट संभालती है। एक operating system में यह interrupt handlers है; एक application में यह एक [रिएक्टर](../रिएक्टर/) या [प्रोएक्टर](../प्रोएक्टर/) event loop है। यह न्यूनतम करती है: bytes पढ़ें, लिफ़ाफ़ा मान्य करें, एक संदेश कतार में डालें, स्वीकार करें।
- **कतार परत**: दोनों आधों के बीच एक buffer। यह asynchronous इवेंट को ऐसे संदेशों में बदलती है जिनका synchronous सर्विसें उपभोग कर सकती हैं, synchronous पक्ष के पीछे होने पर प्रवाह नियंत्रण देती है, और एकमात्र स्थान है जहाँ दोनों परतें छूती हैं।
- **Synchronous सर्विस परत**: एक या अधिक threads (या प्रक्रियाएँ) जो एक blocking, क्रमिक शैली में उच्च-स्तरीय सर्विसें चलाते हैं। हर एक कतार से एक संदेश लेता है, उसे शुरू से अंत तक संसाधित करता है, और किसी और को नुक़सान पहुँचाए बिना एक डेटाबेस या एक फ़ाइल पर रुक सकता है।
- **बाहरी इवेंट स्रोत**: नेटवर्क, devices, या timers जो वे इवेंट उत्पन्न करते हैं जिन्हें asynchronous परत संभालती है।

संचार दोनों दिशाओं में बह सकता है। synchronous पक्ष से परिणाम asynchronous पक्ष के लिखने के लिए एक दूसरी कतार (या एक पूर्णता संदेश) के ज़रिए वापस जाते हैं।

## संरचना

```mermaid
flowchart TB
    subgraph Sync["Synchronous service layer"]
        W1["Worker thread 1"]
        W2["Worker thread 2"]
        W3["Worker thread 3"]
    end
    subgraph Queue["Queueing layer"]
        Q[("Bounded job queue")]
    end
    subgraph Async["Asynchronous service layer"]
        L["Event loop: HTTP server"]
    end
    N["Card network webhooks"] --> L
    L -- "enqueue batch" --> Q
    Q -- "dequeue" --> W1
    Q -- "dequeue" --> W2
    Q -- "dequeue" --> W3
    W1 -. "result message" .-> L
```

webhooks event loop पर आते हैं, जो request parse करता है, batch कतार में डालता है, और milliseconds के भीतर स्वीकार करता है। synchronous परत में worker threads कतार से batches खींचते हैं और reconciliation को सादे क्रमिक कोड के रूप में चलाते हैं। जब एक worker पूरा करता है, तो वह एक परिणाम संदेश भेजता है, जिसे event loop बस एक और इवेंट के रूप में उठाता है।

## उदाहरण

Node.js में asynchronous परत मुख्य thread का event loop है, synchronous परत `worker_threads` का एक pool है, और कतार परत मुख्य thread में एक सीमित कतार है जो `postMessage` के ज़रिए निष्क्रिय workers को भरती है। पहले, synchronous आधा। यह साधारण blocking कोड है, और इसे जितना समय चाहिए ले सकता है।

```typescript
// reconcile-worker.ts: the synchronous service layer
import { parentPort } from "node:worker_threads";

export interface SettlementLine { txId: string; orderId: string; amountMinor: number; currency: string }
export interface SettlementBatch { batchId: string; network: string; lines: SettlementLine[] }
export interface ReconciliationReport { batchId: string; matched: number; unmatched: string[]; feesMinor: number }

const FEE_BASIS_POINTS: Record<string, number> = { visa: 14, mastercard: 15, amex: 25 };

function reconcile(batch: SettlementBatch): ReconciliationReport {
  const unmatched: string[] = [];
  let matched = 0;
  let feesMinor = 0;
  const rate = FEE_BASIS_POINTS[batch.network] ?? 20;
  for (const line of batch.lines) {
    if (!/^ORD-\d+$/.test(line.orderId)) {
      unmatched.push(line.txId);
      continue;
    }
    matched++;
    feesMinor += Math.round((line.amountMinor * rate) / 10_000);
  }
  return { batchId: batch.batchId, matched, unmatched, feesMinor };
}

parentPort!.on("message", (batch: SettlementBatch) => {
  parentPort!.postMessage({ ok: true, report: reconcile(batch) });
});
```

अगला, कतार परत। यह सीमित है ताकि webhooks की बाढ़ असीमित memory वृद्धि के बजाय तेज़ अस्वीकृतियों में बदले।

```typescript
// reconcile-pool.ts: the queueing layer
import { Worker } from "node:worker_threads";
import type { SettlementBatch, ReconciliationReport } from "./reconcile-worker.js";

interface Job {
  batch: SettlementBatch;
  resolve: (report: ReconciliationReport) => void;
  reject: (error: unknown) => void;
}

export class QueueFullError extends Error {}

export class ReconcilePool {
  private readonly idle: Worker[] = [];
  private readonly queue: Job[] = [];
  private readonly busy = new Map<Worker, Job>();

  constructor(size: number, private readonly maxQueued: number) {
    for (let i = 0; i < size; i++) this.idle.push(this.spawn());
  }

  // Throws synchronously when full, so the caller can push back before acknowledging.
  submit(batch: SettlementBatch): Promise<ReconciliationReport> {
    if (this.queue.length >= this.maxQueued) {
      throw new QueueFullError(`queue full (${this.maxQueued})`);
    }
    return new Promise((resolve, reject) => {
      this.queue.push({ batch, resolve, reject });
      this.dispatch();
    });
  }

  get depth(): number {
    return this.queue.length;
  }

  private dispatch(): void {
    while (this.idle.length > 0 && this.queue.length > 0) {
      const worker = this.idle.pop()!;
      const job = this.queue.shift()!;
      this.busy.set(worker, job);
      worker.postMessage(job.batch);
    }
  }

  private spawn(): Worker {
    const worker = new Worker(new URL("./reconcile-worker.js", import.meta.url));
    worker.on("message", (msg: { ok: true; report: ReconciliationReport }) => {
      const job = this.busy.get(worker);
      this.busy.delete(worker);
      this.idle.push(worker);
      job?.resolve(msg.report);
      this.dispatch();
    });
    worker.on("error", (error) => {
      this.busy.get(worker)?.reject(error);
      this.busy.delete(worker);
      this.idle.push(this.spawn()); // replace the crashed worker
      this.dispatch();
    });
    return worker;
  }
}
```

अंत में, asynchronous परत: एक HTTP सर्वर जो स्वयं कभी भारी काम नहीं करता।

```typescript
// server.ts: the asynchronous service layer
import { createServer } from "node:http";
import { availableParallelism } from "node:os";
import { ReconcilePool, QueueFullError } from "./reconcile-pool.js";
import type { SettlementBatch } from "./reconcile-worker.js";

const pool = new ReconcilePool(Math.max(1, availableParallelism() - 1), 200);

declare function saveReport(report: unknown): Promise<void>;

createServer(async (req, res) => {
  if (req.method !== "POST" || req.url !== "/webhooks/settlements") {
    res.writeHead(404).end();
    return;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const batch = JSON.parse(Buffer.concat(chunks).toString("utf8")) as SettlementBatch;

  let work: Promise<unknown>;
  try {
    work = pool.submit(batch);
  } catch (error) {
    if (!(error instanceof QueueFullError)) throw error;
    res.writeHead(503, { "retry-after": "30" }).end(); // tell the network to retry later
    return;
  }

  work
    .then(saveReport)
    .catch((error) => console.error(`batch ${batch.batchId} failed`, error));

  res.writeHead(202, { "content-type": "application/json" });
  res.end(JSON.stringify({ accepted: batch.batchId, queued: pool.depth }));
}).listen(8080);
```

handler batch कतार में डालते ही `202 Accepted` से स्वीकार करता है। अगर कतार भरी है, तो `submit` तुरंत विफल होता है और handler एक `Retry-After` header के साथ `503` उत्तर देता है, जो HTTP में व्यक्त प्रवाह नियंत्रण है। worker में reconciliation कोड कभी एक socket नहीं देखता, और सर्वर कोड कभी एक शुल्क तालिका नहीं देखता।

## कब उपयोग करें

- आपके सिस्टम को कई समवर्ती I/O स्रोतों को कुशलता से संभालना है और प्रति request पर्याप्त प्रसंस्करण भी चलाना है।
- प्रसंस्करण CPU-भारी है या blocking libraries (image processing, PDF rendering, legacy डेटाबेस drivers, संपीड़न) को कॉल करता है जो एक event loop को रोकेंगी।
- आप चाहते हैं कि application developers नीचे के इवेंट-चालित framework को सीखे बिना क्रमिक कोड लिखें।
- इनपुट उछालों में आता है जिसे प्रसंस्करण पक्ष पूरी गति से नहीं सोख सकता, इसलिए आपको एक buffer और एक back-pressure बिंदु चाहिए।

## कब उपयोग न करें

- हर request को केवल थोड़ा CPU चाहिए और I/O libraries पहले से non-blocking हैं। एक सादा [इवेंट लूप](../इवेंट-लूप/) सरल और तेज़ है।
- प्रति-संदेश काम कतार hop और threads के बीच डेटा कॉपी करने की लागत की तुलना में बहुत छोटा है। तब पैटर्न बिना किसी लाभ के latency जोड़ता है।
- latency महत्वपूर्ण है और अतिरिक्त सौंपना, cache misses, और context switch मायने रखते हैं। [लीडर/फ़ॉलोअर](../लीडर-फ़ॉलोअर/) एक इवेंट का पता लगाने वाले thread को उसे संसाधित भी करने देकर कतार से बचता है।
- काम को एक प्रक्रिया restart से बचना होगा। एक in-memory कतार crash पर सब कुछ खोती है; इसके बजाय [क्यू-आधारित लोड लेवलिंग](../क्यू-आधारित-लोड-लेवलिंग/) के साथ एक स्थायी broker उपयोग करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| हर परत वह programming मॉडल उपयोग करती है जो उसके अनुकूल है | हर request पर एक कतार hop latency और कॉपी जोड़ता है |
| लंबा या blocking काम अब I/O को नहीं रोकता | सीमा पार करने वाले डेटा को serialize या सावधानी से साझा करना होगा |
| क्रमिक बिज़नेस लॉजिक लिखना और टेस्ट करना आसान है | अधिक गतिशील हिस्से: pool आकार, कतार सीमाएँ, worker crash संचालन |
| कतार एक स्वाभाविक back-pressure और अवलोकनीयता बिंदु देती है | परतों के बीच context switches और खोई CPU cache निकटता |
| परतों को स्वतंत्र रूप से scale और tune किया जा सकता है | debugging threads में फैलती है; stack traces कतार पर रुकते हैं |

केंद्रीय तनाव दक्षता और सरलता के बीच है। एक विशुद्ध asynchronous सिस्टम दुबला है लेकिन program करना कठिन; एक विशुद्ध synchronous सिस्टम program करना आसान है लेकिन निष्क्रिय connections के साथ ख़राब scale होता है। आधा-समकालिक/आधा-असमकालिक दोनों को ख़रीदने के लिए प्रति request एक निश्चित लागत (सौंपना) चुकाता है। वह लागत तब उचित है जब प्रति request काम उसे बौना कर दे, और फ़िज़ूल जब नहीं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **कतार को सीमित करें और उसकी गहराई उजागर करें।** कतार गहराई अकेला सबसे अच्छा संकेतक है कि synchronous परत छोटी है। उस पर alert करें।
- **worker pool को काम के अनुसार आकार दें।** CPU-बद्ध काम के लिए, मोटे तौर पर प्रति core एक worker, event loop के लिए एक छोड़ते हुए। blocking I/O के लिए, अधिक workers, जितना downstream सिस्टम सहन करे उससे सीमित।
- **asynchronous परत को पतला रखें।** अगर एक parsing चरण भारी हो जाए (मान लें, एक बहुत बड़े body का `JSON.parse`), तो उसे भी सीमा के पार ले जाएँ।
- **कॉपी बनाम साझा।** `postMessage` structured cloning उपयोग करता है; बड़े binary payloads के लिए, कॉपी करने के बजाय एक `ArrayBuffer` स्थानांतरित करें।
- **worker crashes संभालें।** in-flight job अस्वीकार करें, worker बदलें, और भेजते रहें, जैसा `spawn` `error` पर करता है।
- **प्रकार।** कतार परत एक [एक्टिव ऑब्जेक्ट](../एक्टिव-ऑब्जेक्ट/) हो सकती है जब synchronous पक्ष एक अकेली क्रमबद्ध सर्विस हो, या एक [थ्रेड पूल](../थ्रेड-पूल/) जब jobs स्वतंत्र हों। asynchronous पक्ष एक Reactor (तैयार इवेंट) या एक Proactor (पूर्ण ऑपरेशन) हो सकता है।

## ज्ञात उपयोग

- ऑपरेटिंग सिस्टम kernels, POSA2 में मूल उदाहरण: interrupt handlers asynchronous परत बनाते हैं, blocking system calls करने वाली उपयोगकर्ता प्रक्रियाएँ synchronous परत बनाती हैं, और socket कतारों जैसे kernel buffers उनके बीच बैठते हैं।
- नोड डॉट जेएस JavaScript को एक event loop पर चलाता है जबकि libuv blocking file system, DNS, और crypto ऑपरेशनों को एक अलग thread pool पर निष्पादित करता है।
- जावा servlet containers, जैसे टॉमकैट, NIO selectors से connections स्वीकार करते हैं, फिर हर request को एक worker thread पर भेजते हैं जो एक blocking servlet चलाता है।
- मैट वेल्श और सहयोगियों के SEDA (staged event-driven architecture) शोध ने विचार को कतारों से जुड़े इवेंट-चालित चरणों की श्रृंखलाओं में सामान्यीकृत किया।

## संबंधित पैटर्न

- [रिएक्टर](../रिएक्टर/): asynchronous परत का एक सामान्य कार्यान्वयन, तत्परता इवेंट से चालित।
- [प्रोएक्टर](../प्रोएक्टर/): पूर्णता इवेंट से चालित एक वैकल्पिक asynchronous परत।
- [एक्टिव ऑब्जेक्ट](../एक्टिव-ऑब्जेक्ट/): एक अकेले synchronous उपभोक्ता के साथ कतार परत के रूप में काम कर सकता है।
- [थ्रेड पूल](../थ्रेड-पूल/): synchronous परत का सामान्य आकार।
- [प्रोड्यूसर-कंज़्यूमर](../प्रोड्यूसर-कंज़्यूमर/): कतार परत एक producer-consumer buffer है।
- [लीडर/फ़ॉलोअर](../लीडर-फ़ॉलोअर/): एक कम-latency विकल्प जो इवेंट का पता लगाने और संसाधित करने के बीच कतार हटाता है।
- [इवेंट लूप](../इवेंट-लूप/): asynchronous परत के नीचे का runtime तंत्र।
- [क्यू-आधारित लोड लेवलिंग](../क्यू-आधारित-लोड-लेवलिंग/): वितरित सर्विसों के पैमाने पर वही विचार, कतार के रूप में एक स्थायी broker के साथ।

## संदर्भ और आगे पढ़ने के लिए

- Douglas C. Schmidt, Michael Stal, Hans Rohnert, और Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000। <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/> अध्याय 5 Half-Sync/Half-Async को कवर करता है।
- Douglas C. Schmidt और Charles D. Cranor, “Half-Sync/Half-Async: An Architectural Pattern for Efficient and Well-structured Concurrent I/O”, *Pattern Languages of Program Design 2* में, John Vlissides, James Coplien, और Norman Kerth द्वारा संपादित, Addison-Wesley, 1996।
- Douglas C. Schmidt, “Half Sync/Half Async”, POSA2 अध्याय मसौदा। <https://www.dre.vanderbilt.edu/~schmidt/PDF/HS-HA.pdf>
- Matt Welsh, David Culler, और Eric Brewer, “SEDA: An Architecture for Well-Conditioned, Scalable Internet Services”, *Proceedings of the 18th ACM Symposium on Operating Systems Principles* (SOSP), 2001।
- libuv दस्तावेज़ीकरण, “Design overview”। <https://docs.libuv.org/en/v1.x/design.html>
- Node.js दस्तावेज़ीकरण, “Worker threads”। <https://nodejs.org/api/worker_threads.html>
- Node.js, “The Node.js Event Loop”। <https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick>
- Wikipedia, “Staged event-driven architecture”। <https://en.wikipedia.org/wiki/Staged_event-driven_architecture>
