---
title: बिज़ी वेटिंग
slug: बिज़ी-वेटिंग
category: anti-patterns
kind: anti-pattern
summary: कोड एक tight loop में एक शर्त को बार-बार जाँचकर उसकी प्रतीक्षा करता है, processor समय जलाते हुए और उस काम को भूखा रखते हुए जिसकी यह प्रतीक्षा कर रहा है।
aliases:
  - बिज़ी वेटिंग
  - व्यस्त प्रतीक्षा
  - बिज़ी-लूपिंग
  - स्पिनिंग
  - तंग पोलिंग
  - Busy Waiting
  - Busy-looping
  - Spinning
  - Tight polling
tags:
  - concurrency
  - performance
  - asynchronous-programming
  - resource-usage
related:
  - गार्डेड-सस्पेंशन
  - पोलिंग-कंज़्यूमर
  - इवेंट-ड्रिवन-कंज़्यूमर
  - ऑब्ज़र्वर
  - जिटर-के-साथ-एक्सपोनेंशियल-बैकऑफ़
  - मॉनिटर-ऑब्जेक्ट
  - इवेंट-लूप
  - रीट्राई-स्टॉर्म
---
# बिज़ी वेटिंग

## सारांश

busy waiting एक शर्त को एक loop में बार-बार जाँचना है, बिना yield किए, जब तक यह सत्य न हो जाए: “क्या file अभी वहाँ है? क्या lock मुक्त है? क्या job समाप्त हो गई?” प्रतीक्षारत कोड कुछ उपयोगी नहीं करता, फिर भी यह पूरे समय एक processor core, एक database connection, या एक API कोटा खपत करता है। JavaScript जैसे एक single-threaded runtime में यह और बुरा कर सकता है, उसी [event loop](https://en.wikipedia.org/wiki/Event_loop) को अवरुद्ध करते हुए जो शर्त को सत्य बनाता, इसलिए प्रतीक्षा कभी समाप्त नहीं होती।

## अन्य नाम

बिज़ी-लूपिंग (busy-looping), स्पिनिंग (spinning), या spin-waiting। [busy waiting](https://en.wikipedia.org/wiki/Busy_waiting) पर Wikipedia का लेख operating-systems दृष्टिकोण को कवर करता है। जब जाँच एक network पर जाती है (“status endpoint को जितना तेज़ हो सके poll करें”) तो लोग अक्सर इसे tight polling कहते हैं। एक [spinlock](https://en.wikipedia.org/wiki/Spinlock) busy waiting का एक जानबूझकर, सीमित रूप है, जिस पर “कब उपयोग करें” के अंतर्गत चर्चा की गई है।

## लक्षण

- **एक loop जिसका body केवल जाँचता और दोहराता है।** `while (!ready) {}`, `while (Date.now() < until) {}`, या `for (;;) { if (await isDone()) break; }` जिनके बीच कुछ नहीं।
- **“निष्क्रिय” होते हुए 100% पर pinned एक core।** process उन अवधियों के दौरान पूर्ण CPU (central processing unit) उपयोग दिखाता है जब इसे प्रतीक्षा करनी चाहिए।
- **एक जमा user interface या अनुत्तरदायी server।** एक browser या Node.js process में, एक synchronous spin rendering, timers, और आने वाले अनुरोधों को अवरुद्ध करता है।
- **आपकी अपनी निर्भरताओं के विरुद्ध अनुरोध बाढ़।** status endpoints, queue tables, या object stores कुछ प्रतीक्षारत clients से प्रति मिनट हज़ारों समान अनुरोध प्राप्त करते हैं।
- **प्रतीक्षाएँ जो भार में अधिक समय लेती हैं।** प्रतीक्षारत threads उन्हीं cores के लिए उन worker threads से प्रतिस्पर्धा करते हैं जिनकी वे प्रतीक्षा करते हैं, इसलिए जितने अधिक प्रतीक्षक, उतना धीमा काम।
- **हाथ से बनाई sleep।** एक “विराम” जो एक loop के रूप में लागू किया गया जो पर्याप्त समय बीतने तक घड़ी पढ़ता है।
- **throttled या rate-limited responses।** एक provider से HTTP 429 (Too Many Requests) त्रुटियाँ जिसके API का उपयोग आप केवल job स्थिति जाँचने के लिए करते हैं।

## कारण

- **कोई सूचना तंत्र नहीं, या यह न जानना कि एक मौजूद है।** अगर producer के पास “done” संकेत करने का कोई तरीका नहीं, तो polling एकमात्र विकल्प है, और सबसे सरल poll में कोई देरी नहीं।
- **“X तक प्रतीक्षा करें” का शाब्दिक अनुवाद।** एक loop जो X जाँचता है आवश्यकता का सबसे सीधा प्रतिलेखन है।
- **runtime को ग़लत समझना।** preemptive threads के आदी developers JavaScript में एक spin लिखते हैं और उम्मीद करते हैं कि एक अन्य thread flag बदलेगा; कोई अन्य thread नहीं है।
- **latency का डर।** एक देरी जोड़ना ऐसा लगता है कि यह सिस्टम को धीमा बनाता है, इसलिए देरी शून्य पर छोड़ दी जाती है।
- **परीक्षण जो एक developer मशीन पर पास होते हैं।** एक user और एक निष्क्रिय laptop के साथ, बर्बाद CPU अदृश्य है।
- **निम्न-स्तरीय कोड को उच्च-स्तरीय संदर्भों में कॉपी करना।** एक spin जो कुछ सौ nanoseconds के लिए एक kernel में अर्थपूर्ण है application कोड में कॉपी किया जाता है जो सेकंडों तक प्रतीक्षा करता है।

## परिणाम

- **बर्बाद क्षमता और लागत।** हर घूमता core एक core है जो वास्तविक काम नहीं कर रहा। cloud infrastructure पर आप इसके लिए सीधे भुगतान करते हैं; laptops और phones पर आप battery जीवन और गर्मी में भुगतान करते हैं।
- **भुखमरी और प्राथमिकता उलटाव।** एक कम-प्राथमिकता thread द्वारा पकड़े lock पर घूमता एक उच्च-प्राथमिकता thread धारक को चलने से रोक सकता है, इसलिए lock कभी जारी नहीं होता। यह क्लासिक [priority inversion](https://en.wikipedia.org/wiki/Priority_inversion) ख़तरा है।
- **single-threaded runtimes में deadlock।** JavaScript में एक synchronous spin कभी एक callback द्वारा किए बदलाव को नहीं देख सकता, क्योंकि callbacks केवल spin लौटने के बाद चलते हैं।
- **साझा सर्विसों पर स्व-प्रेरित भार।** tight polling कुछ प्रतीक्षारत clients को उस database या API के विरुद्ध एक सेवा-अस्वीकरण में बदल देता है जिसे वे poll करते हैं, और जब वह सर्विस धीमी होती है, polling एक [रीट्राई स्टॉर्म](../रीट्राई-स्टॉर्म/) में बदल जाता है।
- **ख़राब scalability।** प्रतीक्षक भार के साथ रैखिक रूप से बढ़ते हैं और संसाधनों का उपभोग करते हैं चाहे कुछ बदले या नहीं।
- **समय से छिपा coupling।** कोड जो “काम करता है” क्योंकि एक spin संयोग से पर्याप्त लंबा चलता है तेज़ या धीमे hardware पर टूटता है।

## उदाहरण

एक reporting सर्विस एक data warehouse से एक बड़ी report export करने को कहती है, फिर एक download link email करने से पहले export file के object storage में दिखने की प्रतीक्षा करती है।

```typescript
interface ObjectStore {
  exists(key: string): Promise<boolean>;
  signedUrl(key: string, ttlSeconds: number): Promise<string>;
}
interface Warehouse { startExport(reportId: string, targetKey: string): Promise<void> }
interface Mailer { send(to: string, subject: string, body: string): Promise<void> }

export class ReportExporter {
  constructor(
    private readonly warehouse: Warehouse,
    private readonly store: ObjectStore,
    private readonly mailer: Mailer,
  ) {}

  async exportAndNotify(reportId: string, recipient: string): Promise<void> {
    const key = `exports/${reportId}.csv.gz`;
    await this.warehouse.startExport(reportId, key);

    // Busy wait: thousands of storage requests per minute until the file lands.
    const deadline = Date.now() + 15 * 60_000;
    while (!(await this.store.exists(key))) {
      if (Date.now() > deadline) throw new Error(`export ${reportId} timed out`);
    }

    const url = await this.store.signedUrl(key, 24 * 3600);
    await this.mailer.send(recipient, "Your report is ready", url);
  }
}

// A "sleep" elsewhere in the same codebase, used between batch retries.
export function pause(ms: number): void {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    // Blocks the event loop: no requests, timers, or I/O run meanwhile.
  }
}
```

loop के अंदर `await` का मतलब है कि event loop पूरी तरह अवरुद्ध नहीं है, इसलिए bug समीक्षा में छूटना आसान है। लेकिन हर iteration पिछले के लौटते ही एक नया storage अनुरोध fire करता है। एक export जिसमें पाँच मिनट लगते हैं दसियों हज़ार `exists` calls उत्पन्न करता है, हर एक billable और हर एक storage provider की अनुरोध सीमाओं के विरुद्ध गिना जाता है। महीने के अंत के शिखर पर पचास exports चलाएँ और storage client throttling त्रुटियाँ प्राप्त करने लगता है, जो सिस्टम के हर अन्य भाग को धीमा करती हैं जो उसी bucket का उपयोग करता है।

`pause` function बदतर है: यह एक शुद्ध CPU spin है। जब यह चलता है, Node.js process एक health check की सेवा नहीं कर सकता, इसलिए orchestrator तय कर सकता है कि process मर गया है और एक batch के बीच में इसे restart कर सकता है।

## रीफ़ैक्टर किया गया समाधान

सबसे अच्छा सुधार पूछना बंद करना और बताया जाना शुरू करना है। जब वह असंभव हो, विनम्रता से पूछें: एक देरी, एक बढ़ते अंतराल, एक समय-सीमा, और रद्द करने के एक तरीके के साथ।

**एक सूचना पसंद करें।** कई object stores एक object बनने पर एक event प्रकाशित कर सकते हैं, और कई job सिस्टम एक job पूरी होने पर एक [वेबहुक](../वेबहुक/) call करते हैं या एक संदेश प्रकाशित करते हैं। प्रतीक्षारत कोड फिर polling के बजाय subscribe करता है, जो [इवेंट-ड्रिवन कंज़्यूमर](../इवेंट-ड्रिवन-कंज़्यूमर/) आकार है। एक process के अंदर, एक `EventEmitter` और `events.once` आपको वही देते हैं।

```typescript
import { EventEmitter, once } from "node:events";

// Fed by an object-created notification from storage (queue consumer not shown).
export const storageEvents = new EventEmitter();

export async function waitForObject(key: string, signal: AbortSignal): Promise<void> {
  for (;;) {
    const [createdKey] = (await once(storageEvents, "object-created", { signal })) as [string];
    if (createdKey === key) return;
  }
}
```

**जब आपको poll करना ही हो, backoff के साथ poll करें।** अगर producer कोई सूचना प्रदान नहीं करता, तो एक [पोलिंग कंज़्यूमर](../पोलिंग-कंज़्यूमर/) loop का उपयोग करें जो जाँचों के बीच सोता है, अंतराल बढ़ाता है, jitter जोड़ता है ताकि कई प्रतीक्षक sync न हों, और एक `AbortSignal` के ज़रिए एक समय-सीमा का सम्मान करता है।

```typescript
import { setTimeout as sleep } from "node:timers/promises";

interface PollOptions { initialDelayMs: number; maxDelayMs: number; signal: AbortSignal }

export async function pollUntil(check: () => Promise<boolean>, opts: PollOptions): Promise<void> {
  let delay = opts.initialDelayMs;
  while (!(await check())) {
    const jittered = delay / 2 + Math.random() * (delay / 2);
    await sleep(jittered, undefined, { signal: opts.signal }); // throws AbortError on timeout
    delay = Math.min(delay * 2, opts.maxDelayMs);
  }
}

export class ReportExporter {
  constructor(
    private readonly warehouse: Warehouse,
    private readonly store: ObjectStore,
    private readonly mailer: Mailer,
  ) {}

  async exportAndNotify(reportId: string, recipient: string): Promise<void> {
    const key = `exports/${reportId}.csv.gz`;
    await this.warehouse.startExport(reportId, key);

    await pollUntil(() => this.store.exists(key), {
      initialDelayMs: 2_000,
      maxDelayMs: 30_000,
      signal: AbortSignal.timeout(15 * 60_000),
    });

    const url = await this.store.signedUrl(key, 24 * 3600);
    await this.mailer.send(recipient, "Your report is ready", url);
  }
}

// Usage
// await new ReportExporter(warehouse, store, mailer).exportAndNotify("rpt-2026-11", "finance@example.com");
```

एक पाँच-मिनट का export अब दसियों हज़ार के बजाय लगभग बीस storage अनुरोधों की लागत लेता है, और event loop पूरे समय मुक्त रहता है। बढ़ता अंतराल retries के लिए [जिटर के साथ एक्सपोनेंशियल बैकऑफ़](../जिटर-के-साथ-एक्सपोनेंशियल-बैकऑफ़/) के समान तर्क का पालन करता है।

**spin sleeps को वास्तविक timers से बदलें।** `node:timers/promises` से `await sleep(ms)` event loop को yield करता है। memory साझा करने वाले worker threads में, `Atomics.wait` एक worker को कुशलता से अवरुद्ध करता है जब तक एक अन्य thread `Atomics.notify` call न करे, CPU जलाए बिना।

**threads के बीच, एक शर्त का उपयोग करें, एक flag का नहीं।** multithreaded भाषाओं में मानक उपकरण एक [monitor](https://en.wikipedia.org/wiki/Monitor_(synchronization)) के अंदर एक [condition variable](https://en.wikipedia.org/wiki/Condition_variable) है: प्रतीक्षारत thread तब तक सोता है जब तक एक अन्य thread संकेत न दे कि स्थिति बदल गई। यह [गार्डेड सस्पेंशन](../गार्डेड-सस्पेंशन/) pattern है, और [मॉनिटर ऑब्जेक्ट](../मॉनिटर-ऑब्जेक्ट/) इसे package करता है। blocking queues, semaphores, latches, और futures उसी विचार के उच्च-स्तरीय संस्करण हैं।

## कब उपयोग करें

spinning कुछ संकीर्ण स्थानों में एक वैध तकनीक है, जहाँ अपेक्षित प्रतीक्षा सोने और फिर से जागने की लागत से छोटी है:

- **कर्नेल और रनटाइम में स्पिनलॉक।** एक मल्टीप्रोसेसर पर, कुछ दर्जन निर्देशों के लिए पकड़े लॉक पर घूमना ब्लॉक करने से सस्ता है, क्योंकि एक संदर्भ स्विच प्रतीक्षा से अधिक लागत लेता है। ऑपरेटिंग सिस्टम कर्नेल और लॉक-मुक्त लाइब्रेरी जानबूझकर इसका उपयोग करती हैं।
- **अनुकूली लॉक जो संक्षेप में घूमते हैं, फिर ब्लॉक करते हैं।** कई रनटाइम म्यूटेक्स कार्यान्वयन थ्रेड को पार्क करने से पहले एक छोटे, सीमित समय के लिए घूमते हैं, दोनों का सर्वश्रेष्ठ पाते हुए।
- **हार्डवेयर और एम्बेडेड कोड।** जब कोई इंटरप्ट न हो तो एक डिवाइस रजिस्टर के लिए कुछ माइक्रोसेकंड प्रतीक्षा करना, या एक माइक्रोकंट्रोलर पर जिसके पास चलाने के लिए और कुछ नहीं, एक सामान्य तकनीक है।
- **समर्पित कोर वाले अति-निम्न-विलंबता सिस्टम।** कुछ ट्रेडिंग और पैकेट-प्रसंस्करण सिस्टम एक थ्रेड को एक कोर पर पिन करते हैं और एक कतार को लगातार पोल करते हैं, सबसे कम संभव प्रतिक्रिया समय के लिए एक पूरा कोर देते हुए। यह एक जानबूझकर क्षमता निर्णय है, एक दुर्घटना नहीं।

हर मामले में spin सीमित, मापा हुआ है, और वहाँ चलता है जहाँ किसी और को core की ज़रूरत नहीं।

## कब उपयोग न करें

- **JavaScript और अन्य single-threaded event-loop runtimes में।** एक synchronous spin एकमात्र thread को अवरुद्ध करता है, और एक asynchronous tight loop जो कुछ भी यह जाँचता है उसे बाढ़ देता है।
- **जब अपेक्षित प्रतीक्षा milliseconds या अधिक है।** I/O (input/output), एक network, या एक अन्य process से जुड़ी कोई भी चीज़ को block या subscribe करना चाहिए, spin नहीं।
- **जब जाँच एक साझा या metered सर्विस को call करती है।** बिना देरी के एक API या database को poll करना सबके लिए पैसा और क्षमता खर्च करता है।
- **जब producer आपको सूचित कर सकता है।** सूचना का उपयोग करें। polling fallback है, और busy polling कभी सही fallback नहीं है।
- **battery-संचालित या साझा hardware पर।** phones, laptops, और multi-tenant servers सभी बर्बाद cycles के लिए भुगतान करते हैं।
- **जब cores से अधिक प्रतीक्षक हैं।** घूमते threads उन threads से प्रतिस्पर्धा करते हैं जिनकी वे प्रतीक्षा कर रहे हैं।

## संबंधित पैटर्न

- [गार्डेड सस्पेंशन](../गार्डेड-सस्पेंशन/): एक शर्त की प्रतीक्षा करने का सही in-process तरीका, सूचित होने तक सोकर।
- [मॉनिटर ऑब्जेक्ट](../मॉनिटर-ऑब्जेक्ट/): एक lock और condition variables को bundle करता है ताकि प्रतीक्षा सुरक्षित और कुशल हो।
- [पोलिंग कंज़्यूमर](../पोलिंग-कंज़्यूमर/): ठीक से की गई polling, अंतरालों और सीमाओं के साथ; busy waiting अंतराल हटाई गई polling है।
- [इवेंट-ड्रिवन कंज़्यूमर](../इवेंट-ड्रिवन-कंज़्यूमर/) और [ऑब्ज़र्वर](../ऑब्ज़र्वर/): पूछने को बताए जाने से बदलते हैं।
- [जिटर के साथ एक्सपोनेंशियल बैकऑफ़](../जिटर-के-साथ-एक्सपोनेंशियल-बैकऑफ़/): retries पर लागू वही अंतराल-बढ़ाने वाली तकनीक।
- [इवेंट लूप](../इवेंट-लूप/): वह runtime model जिसे एक synchronous spin पूरी तरह अवरुद्ध करता है।
- [रीट्राई स्टॉर्म](../रीट्राई-स्टॉर्म/): सिस्टम स्तर पर एक निकट संबंधी, जहाँ कई clients बहुत तेज़ी से retry करते हैं और एक outage को बढ़ाते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Wikipedia, “Busy waiting”। <https://en.wikipedia.org/wiki/Busy_waiting>
- Wikipedia, “Spinlock”। <https://en.wikipedia.org/wiki/Spinlock>
- Maurice Herlihy और Nir Shavit, *The Art of Multiprocessor Programming*, Morgan Kaufmann, 2008। spin locks और contention पर अध्याय समझाते हैं कि spinning कब लाभ देती है और कब नहीं।
- Abraham Silberschatz, Peter Baer Galvin, और Greg Gagne, *Operating System Concepts*, Wiley। process synchronization अध्याय semaphores और spinlocks में busy waiting पर चर्चा करते हैं।
- Doug Lea, *Concurrent Programming in Java: Design Principles and Patterns*, दूसरा संस्करण, Addison-Wesley, 1999। spinning के विकल्प के रूप में guarded methods और wait/notify को कवर करता है।
- Douglas C. Schmidt, Michael Stal, Hans Rohnert, और Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000। Monitor Object और संबंधित synchronization patterns का वर्णन करता है।
- Node.js दस्तावेज़ीकरण, “Events: events.once”। <https://nodejs.org/api/events.html>
- MDN Web Docs, “Atomics.wait()”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Atomics/wait>
