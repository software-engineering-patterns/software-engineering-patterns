---
title: फ़ोर्क-जॉइन
slug: फ़ोर्क-जॉइन
category: concurrency
kind: pattern
summary: एक task को स्वतंत्र subtasks में बाँटें, उन्हें समानांतर में चलाएँ, उन सबके पूरा होने की प्रतीक्षा करें, और उनके परिणाम संयोजित करें, recursively जब तक टुकड़े सीधे हल करने लायक छोटे न हो जाएँ।
aliases:
  - फ़ोर्क-जॉइन
  - विभाजन-संयोजन
  - फ़ोर्क/जॉइन
  - विभाजित करो और जीतो समानांतरता
  - स्पॉन-सिंक
  - Fork-Join
  - Fork/Join
  - Divide and conquer parallelism
  - Spawn-sync
tags:
  - parallelism
  - divide-and-conquer
  - multicore
  - data-parallelism
related:
  - वर्क-स्टीलिंग
  - थ्रेड-पूल
  - mapreduce
  - स्कैटर-गैदर
  - बैरियर
  - स्ट्रक्चर्ड-कॉनकरेंसी
  - फ़्यूचर-और-प्रॉमिस
  - मोनॉइड
---
# फ़ोर्क-जॉइन

## सारांश

विभाजन-संयोजन एक गणना को subtasks में बाँटकर (fork), उन्हें समवर्ती रूप से चलाकर, उनमें से हर एक की प्रतीक्षा करके (join), और उनके परिणाम मिलाकर समानांतर बनाता है। recursively लागू करने पर, यह एक [divide-and-conquer algorithm](https://en.wikipedia.org/wiki/Divide-and-conquer_algorithm) को एक समानांतर में बदलता है: बड़ी समस्याएँ तब तक बँटती हैं जब तक टुकड़े एक सीमा से नीचे न आ जाएँ, छोटे टुकड़े क्रमिक रूप से हल होते हैं, और परिणाम पेड़ में ऊपर वापस मिलते हैं। यह एक बड़े CPU-बद्ध job के लिए एक मशीन के हर core का उपयोग करने का मानक तरीक़ा है।

## अन्य नाम

फ़ोर्क/जॉइन (Fork/Join; Java का framework), विभाजित करो और जीतो समानांतरता (divide-and-conquer parallelism), और स्पॉन-सिंक (spawn-sync; fork और join के लिए Cilk के keywords)।

## उद्देश्य

एक बड़ी, विभाज्य गणना के बीते समय को उसके स्वतंत्र हिस्सों को समानांतर में चलाकर घटाएँ, जबकि program की संरचना को क्रमिक divide-and-conquer version जितना सरल रखते हुए।

## समस्या

हर रात, एक भुगतान कंपनी पिछले दिन के बहीखाते का मिलान करती है: 40,000 merchants में charges, refunds, और fees की लगभग 2 करोड़ प्रविष्टियाँ। job प्रति merchant सकल मात्रा, refunds, और fees की गणना करता है और उनकी तुलना बैंक की settlement फ़ाइल से करता है। एक अकेले लूप के रूप में लिखा गया यह एक core पर 40 मिनट लेता है, जबकि batch मशीन पर बाक़ी 15 cores निष्क्रिय बैठे हैं। settlement खिड़की 30 मिनट है।

स्पष्ट सुधार बहीखाते को 16 बराबर टुकड़ों में काटना है, प्रति core एक। यह मदद करता है, लेकिन अपेक्षा से कम: टुकड़े समान रूप से महँगे नहीं हैं (कुछ में मुद्रा रूपांतरण हैं, कुछ merchants के छोटे refunds की असामान्य संख्याएँ हैं), इसलिए कुछ टुकड़े देर से पूरे होते हैं और बाक़ी मशीन उनकी प्रतीक्षा करती है। इस बीच, कोई threads के बीच योगों का एक वैश्विक `Map` साझा करने का सुझाव देता है, जो कंपनी के सबसे पैसा-संवेदनशील कोड में locks, विवाद, और एक [race condition](https://en.wikipedia.org/wiki/Race_condition) का जोखिम लाता है।

job को जो चाहिए वह काम को संतुलित करने लायक छोटे टुकड़ों में बाँटने का एक तरीक़ा है, हर टुकड़े को बिना साझा writes के अपना आंशिक परिणाम उत्पन्न करने देना, और आंशिक परिणामों को एक ऐसे तरीक़े से संयोजित करना जो क्रमिक लूप जैसा ही उत्तर दे।

## संदर्भ और प्रभावी कारक

- **काम विभाज्य है।** इनपुट को ऐसे हिस्सों में बाँटा जा सकता है जिन्हें स्वतंत्र रूप से संसाधित किया जा सके।
- **आंशिक परिणामों को संयोजित होना चाहिए।** merge ऑपरेशन को [associative](https://en.wikipedia.org/wiki/Associative_property) होना होगा ताकि विभाजन का समूहन उत्तर न बदले; योग, गिनतियाँ, न्यूनतम, और क्रमबद्ध runs योग्य हैं।
- **बारीकी मायने रखती है।** हर task का बनाने, schedule करने, और (कुछ runtimes में) डेटा कॉपी करने का ओवरहेड है। बहुत बारीक tasks ओवरहेड पर समय बर्बाद करते हैं; बहुत मोटे tasks cores को निष्क्रिय छोड़ते हैं। [granularity](https://en.wikipedia.org/wiki/Granularity_(parallel_computing)) देखें।
- **भार असमान है।** डेटा के समान-आकार टुकड़े शायद ही कभी काम के समान-लागत टुकड़े होते हैं।
- **क्रमिक हिस्से गति-वृद्धि को सीमित करते हैं।** बाँटना, मिलाना, और इनपुट load करना अक्सर क्रमिक होते हैं, और [Amdahl's law](https://en.wikipedia.org/wiki/Amdahl%27s_law) तदनुसार लाभ को सीमित करता है।
- **साझा writes लाभ नष्ट करते हैं।** समानांतर हिस्से के अंदर locks या विवादित atomics समानांतर कोड को अतिरिक्त चरणों के साथ वापस serial कोड में बदलते हैं।

## समाधान

गणना को एक क्रमिक आधार मामले वाले एक recursive फ़ंक्शन के रूप में लिखें:

1. अगर समस्या एक सीमा से छोटी है, तो उसे साधारण क्रमिक कोड से सीधे हल करें।
2. अन्यथा, उसे दो या अधिक स्वतंत्र उप-समस्याओं में बाँटें।
3. Fork: उप-समस्याओं को समवर्ती रूप से हल करना शुरू करें। एक सामान्य परिष्करण एक को छोड़कर सबको fork करना और अंतिम को वर्तमान thread में हल करना है, जो एक task बचाता है।
4. Join: हर उप-समस्या के पूरा होने की प्रतीक्षा करें।
5. आंशिक परिणामों को संयोजित करें और लौटें।

मेल्विन कॉनवे ने 1963 में fork और join को multiprocessor सिस्टमों के लिए primitives के रूप में वर्णित किया। डग ली के 2000 के शोध-पत्र “A Java Fork/Join Framework” ने recursive रूप को एक व्यावहारिक library में बदला, और वही डिज़ाइन Java के `ForkJoinPool`, parallel streams, और कई दूसरे runtimes के नीचे है।

प्रतिभागी हैं:

- **Task**: एक उप-समस्या का विवरण, अक्सर बस साझा, read-only इनपुट पर एक index range।
- **सीमा**: वह आकार जिसके नीचे एक task क्रमिक रूप से चलता है।
- **विभाजक**: एक task को subtasks में बाँटता है।
- **हलकर्ता**: छोटे tasks के लिए क्रमिक algorithm।
- **संयोजक**: आंशिक परिणाम मिलाता है; आदर्श रूप से एक पहचान मान के साथ associative, जो इसे एक [मोनॉइड](../मोनॉइड/) बनाता है।
- **Executor**: worker threads का एक pool जो fork किए tasks चलाता है, आमतौर पर [वर्क स्टीलिंग](../वर्क-स्टीलिंग/) से schedule किया जाता है ताकि असमान tasks स्वयं संतुलित हों।

विभाजन-संयोजन गणना के *आकार* का वर्णन करता है। कार्य चोरी बताती है कि एक runtime अपने बनाए tasks को *कैसे schedule* करता है। वे अलग विचार हैं जो लगभग हमेशा एक साथ उपयोग होते हैं।

## संरचना

```mermaid
flowchart TB
    R["reconcile(0..20M)"] -->|fork| A["reconcile(0..10M)"]
    R -->|fork| B["reconcile(10M..20M)"]
    A -->|fork| A1["solve 0..5M"]
    A -->|fork| A2["solve 5M..10M"]
    B -->|fork| B1["solve 10M..15M"]
    B -->|fork| B2["solve 15M..20M"]
    A1 -->|join| MA[merge]
    A2 -->|join| MA
    B1 -->|join| MB[merge]
    B2 -->|join| MB
    MA -->|join| M[merge: totals per merchant]
    MB -->|join| M
```

पेड़ तब तक नीचे की ओर बँटकर बढ़ता है जब तक हर पत्ता सीमा से नीचे न हो (एक वास्तविक run में बनाए गए से कहीं अधिक स्तर और पत्ते होते हैं)। पत्ते worker pool पर समानांतर में चलते हैं। परिणाम ऊपर वापस बहते हैं: हर आंतरिक node अपने children को जोड़ता है और उनके परिणाम मिलाता है, और root का merge अंतिम उत्तर है। क्योंकि merge associative है, परिणाम इस पर निर्भर नहीं करता कि पत्ते किस क्रम में पूरे होते हैं।

## उदाहरण

Node.js प्रति isolate एक thread पर JavaScript चलाता है, इसलिए CPU समानांतरता का मतलब [worker threads](https://nodejs.org/api/worker_threads.html) है। recursion और merging मुख्य thread पर चलते हैं; पत्ते एक छोटे worker pool में चलते हैं। वही फ़ाइल मुख्य program और worker script दोनों के रूप में काम करती है।

```typescript
import { Worker, isMainThread, parentPort } from "node:worker_threads";
import { availableParallelism } from "node:os";

interface LedgerEntry {
  merchantId: string;
  kind: "charge" | "refund" | "fee";
  amountCents: number;
}

interface MerchantTotal { grossCents: number; refundsCents: number; feesCents: number }
type MerchantTotals = Record<string, MerchantTotal>;

// Sequential solver: runs inside a worker on one leaf.
function summarize(entries: readonly LedgerEntry[]): MerchantTotals {
  const totals: MerchantTotals = {};
  for (const entry of entries) {
    const total = (totals[entry.merchantId] ??= { grossCents: 0, refundsCents: 0, feesCents: 0 });
    if (entry.kind === "charge") total.grossCents += entry.amountCents;
    else if (entry.kind === "refund") total.refundsCents += entry.amountCents;
    else total.feesCents += entry.amountCents;
  }
  return totals;
}

// Combiner: associative, with {} as the identity.
function mergeTotals(left: MerchantTotals, right: MerchantTotals): MerchantTotals {
  const merged: MerchantTotals = { ...left };
  for (const [merchantId, r] of Object.entries(right)) {
    const l = merged[merchantId];
    merged[merchantId] = l
      ? { grossCents: l.grossCents + r.grossCents, refundsCents: l.refundsCents + r.refundsCents, feesCents: l.feesCents + r.feesCents }
      : r;
  }
  return merged;
}
```

एक न्यूनतम pool हर पत्ते को एक निष्क्रिय worker को सौंपता है और बाक़ी को कतार में डालता है। एक production pool crashed workers को भी बदलेगा; [थ्रेड पूल](../थ्रेड-पूल/) देखें।

```typescript
interface QueuedJob<In, Out> { input: In; resolve: (output: Out) => void; reject: (error: unknown) => void }

class WorkerPool<In, Out> {
  private readonly idle: Worker[] = [];
  private readonly queue: QueuedJob<In, Out>[] = [];

  constructor(script: URL, size: number) {
    for (let i = 0; i < size; i++) this.idle.push(new Worker(script));
  }

  run(input: In): Promise<Out> {
    return new Promise((resolve, reject) => {
      this.queue.push({ input, resolve, reject });
      this.dispatch();
    });
  }

  private dispatch(): void {
    while (this.idle.length > 0 && this.queue.length > 0) {
      const worker = this.idle.pop() as Worker;
      const job = this.queue.shift() as QueuedJob<In, Out>;
      const onMessage = (output: Out) => {
        cleanup();
        this.idle.push(worker);
        job.resolve(output);
        this.dispatch();
      };
      const onError = (error: unknown) => {
        cleanup();
        job.reject(error);
      };
      const cleanup = () => {
        worker.off("message", onMessage);
        worker.off("error", onError);
      };
      worker.on("message", onMessage);
      worker.on("error", onError);
      worker.postMessage(job.input);
    }
  }

  async close(): Promise<void> {
    await Promise.all(this.idle.map((worker) => worker.terminate()));
  }
}
```

विभाजन-संयोजन फ़ंक्शन स्वयं छोटा है। दोनों आधे fork होते हैं, `Promise.all` join है, और merge ऊपर वापस जाते समय होता है।

```typescript
const LEAF_SIZE = 250_000; // tuned by measurement: large enough to amortize copying to a worker

async function reconcile(
  entries: readonly LedgerEntry[],
  from: number,
  to: number,
  pool: WorkerPool<readonly LedgerEntry[], MerchantTotals>,
): Promise<MerchantTotals> {
  if (to - from <= LEAF_SIZE) return pool.run(entries.slice(from, to));
  const middle = from + Math.floor((to - from) / 2);
  const [left, right] = await Promise.all([
    reconcile(entries, from, middle, pool),
    reconcile(entries, middle, to, pool),
  ]);
  return mergeTotals(left, right);
}

declare function loadLedger(day: string): Promise<LedgerEntry[]>;
declare function compareWithSettlement(day: string, totals: MerchantTotals): Promise<void>;

if (isMainThread) {
  const day = "2026-12-10";
  const entries = await loadLedger(day);
  const pool = new WorkerPool<readonly LedgerEntry[], MerchantTotals>(new URL(import.meta.url), availableParallelism());
  try {
    const totals = await reconcile(entries, 0, entries.length, pool);
    await compareWithSettlement(day, totals);
  } finally {
    await pool.close();
  }
} else {
  parentPort?.on("message", (chunk: LedgerEntry[]) => parentPort?.postMessage(summarize(chunk)));
}
```

पत्ते workers से अधिक हैं (2 करोड़ प्रविष्टियों को तब तक आधा करना जब तक हर टुकड़ा अधिकतम 250,000 न हो 16 workers के लिए 128 पत्ते देता है), जो जान-बूझकर है: जब एक पत्ता अप्रत्याशित रूप से महँगा हो, तो दूसरे workers प्रतीक्षा करने के बजाय शेष पत्ते खींचते रहते हैं, इसलिए असमान-टुकड़ा समस्या अधिकतर ग़ायब हो जाती है। और क्योंकि `mergeTotals` associative है, उत्तर पूरे बहीखाते पर `summarize` चलाने के समान है, जो समानांतर version को क्रमिक के विरुद्ध टेस्ट करना आसान बनाता है।

## कब उपयोग करें

- एक बड़े dataset पर एक CPU-बद्ध job को स्वतंत्र हिस्सों में बाँटा जा सकता है: एकत्रीकरण, क्रमबद्ध करना, खोजना, image या video प्रसंस्करण, स्वतंत्र परीक्षणों वाले simulations।
- algorithm स्वाभाविक रूप से recursive है (merge sort, quicksort, tree traversal, उप-विभाजन से संख्यात्मक integration)।
- आंशिक परिणाम एक associative ऑपरेशन से संयोजित होते हैं।
- आपके पास कई cores हैं और job का बीता समय मायने रखता है।
- एक request के अंदर, आपको कई स्वतंत्र गणनाएँ चाहिए जिनके परिणाम उत्तर देने से पहले संयोजित होते हैं।

## कब उपयोग न करें

- डेटा क्रमिक काम के कुछ milliseconds में फ़िट होता है। task ओवरहेड लाभ से अधिक होगा।
- subtasks गणना के दौरान एक-दूसरे के मध्यवर्ती परिणामों पर निर्भर करते हैं। इसके बजाय चरणों के बीच एक [बैरियर](../बैरियर/) या एक pipeline उपयोग करें।
- काम अधिकतर I/O पर प्रतीक्षा है। futures के साथ सादी समवर्तिता पर्याप्त है; आपको समानांतर CPUs की ज़रूरत नहीं।
- dataset एक मशीन से बड़ा है। [MapReduce](../mapreduce/) या एक वितरित engine उपयोग करें, जो दोष सहनशीलता के साथ एक cluster में वही बाँटो-और-संयोजित-करो विचार लागू करते हैं।
- merge associative या सस्ता नहीं है। पत्तों जितना महँगा एक merge root को एक क्रमिक bottleneck बनाता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| एक job के लिए हर core उपयोग करता है, अक्सर लगभग-रैखिक गति-वृद्धि के साथ | task निर्माण, scheduling, और डेटा कॉपी ओवरहेड जोड़ते हैं |
| क्रमिक algorithm की संरचना और पठनीयता रखता है | सीमा tuning कार्यभार- और hardware-विशिष्ट है |
| आंशिक परिणाम साझा writes और locks से बचते हैं | सही, नियतात्मक परिणामों के लिए associativity आवश्यक है |
| कई छोटे tasks असमान काम को स्वचालित रूप से संतुलित करते हैं | क्रमिक बाँटना, मिलाना, और I/O गति-वृद्धि को सीमित करते हैं (Amdahl's law) |
| नियतात्मक परिणाम क्रमिक version के विरुद्ध testing को आसान बनाते हैं | कई subtasks में exceptions और रद्दीकरण को सावधानी चाहिए |

केंद्रीय तनाव बारीकी है। बारीक tasks भार को अच्छी तरह संतुलित करते हैं और हर core को व्यस्त रखते हैं, और मोटे tasks ओवरहेड कम रखते हैं। सीमा के साथ recursive रूप दोनों को संभालता है: पेड़ cores से कहीं अधिक tasks उत्पन्न करने लायक गहरा है, और पत्ते अपनी लागत को परिशोधित करने लायक बड़े हैं। मोटे तौर पर एक millisecond या अधिक काम लेने वाले पत्ते से शुरू करें, मापें, और समायोजित करें; साझा memory वाले एक JVM के लिए सही उत्तर Node.js से बहुत अलग है, जहाँ हर पत्ते का इनपुट दूसरे thread पर कॉपी होता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **Node.js में कॉपी करने से बचें।** objects के arrays की structured cloning महँगी है। वास्तविक कार्यभारों के लिए, बहीखाते को एक `SharedArrayBuffer` पर columnar typed arrays में संग्रहीत करें और workers को केवल index ranges भेजें, ताकि fork की लागत लगभग कुछ न हो।
- **एक आधा स्वयं गणना करें।** thread-आधारित runtimes में, क्लासिक मुहावरा बाएँ आधे को fork करना, दाएँ आधे को वर्तमान thread में गणना करना, फिर बाएँ को जोड़ना है। यह tasks की संख्या आधी करता है।
- **join करते समय एक pool thread को न रोकें** जब तक runtime इसका समर्थन न करे। Java का `ForkJoinPool` एक जुड़ने वाले thread को प्रतीक्षा करते समय दूसरे tasks चलाने देता है; एक सादा निश्चित thread pool तब deadlock कर सकता है जब हर thread अभी भी कतार में बैठे tasks की प्रतीक्षा करे।
- **विफलता प्रसारित करें और भाइयों को रद्द करें।** जब एक पत्ता विफल होता है, तो आमतौर पर दूसरों को पूरा करने का कोई मतलब नहीं। [स्ट्रक्चर्ड कॉनकरेंसी](../स्ट्रक्चर्ड-कॉनकरेंसी/) से दायरा-आधारित APIs भाइयों को स्वचालित रूप से रद्द करते हैं।
- **floating-point merges का ध्यान रखें।** floating-point जोड़ ठीक associative नहीं है, इसलिए समानांतर योग अंतिम अंकों में क्रमिक वालों से भिन्न हो सकते हैं। जब सटीक पुनरुत्पादकता मायने रखे तो integers (cents, जैसा ऊपर) या compensated summation उपयोग करें।
- **क्रमिक version के विरुद्ध benchmark करें** कई इनपुट आकारों पर। किसी आकार के नीचे, समानांतर version धीमा होगा, और भेजने वाले कोड को क्रमिक पर वापस जाना चाहिए।

## ज्ञात उपयोग

- जावा का `ForkJoinPool` और `RecursiveTask` (Java 7), जो parallel streams को भी शक्ति देते हैं।
- डॉटनेट की Task Parallel Library: `Parallel.Invoke`, `Parallel.For`, और PLINQ।
- सिल्क और ओपनसिल्क, जिनके `cilk_spawn` और `cilk_sync` keywords fork और join को सीधे व्यक्त करते हैं।
- ओपनएमपी parallel regions और C, C++, और Fortran में `taskwait` के साथ tasks।
- रस्ट की रेयॉन library, जिसका `join` फ़ंक्शन उसके parallel iterators का निर्माण खंड है।
- इंटेल oneTBB का `parallel_invoke`, `task_group`, और `parallel_reduce`।

## संबंधित पैटर्न

- [वर्क स्टीलिंग](../वर्क-स्टीलिंग/): वह scheduling algorithm जो निष्क्रिय workers को व्यस्त वालों से tasks लेने देकर विभाजन-संयोजन को कुशल बनाता है।
- [थ्रेड पूल](../थ्रेड-पूल/): वे worker threads जो fork किए tasks निष्पादित करते हैं।
- [MapReduce](../mapreduce/): cores के बजाय एक cluster में बाँटें, संसाधित करें, और संयोजित करें।
- [स्कैटर-गैदर](../स्कैटर-गैदर/): messaging संबंधी, जो एक request को कई प्राप्तकर्ताओं में फैलाता है और उनके उत्तर एकत्र करता है।
- [बैरियर](../बैरियर/): एक गणना के चरणों के बीच समानांतर workers को समकालित करता है, जहाँ एक join अंत में एक बार प्रतीक्षा करता है।
- [स्ट्रक्चर्ड कॉनकरेंसी](../स्ट्रक्चर्ड-कॉनकरेंसी/): fork और join को शाब्दिक दायरे बनाता है, स्वचालित रद्दीकरण और त्रुटि प्रसार के साथ।
- [फ़्यूचर और प्रॉमिस](../फ़्यूचर-और-प्रॉमिस/): fork किए subtasks आमतौर पर futures लौटाते हैं, और join करना उनकी प्रतीक्षा करना है।
- [मोनॉइड](../मोनॉइड/): वह बीजगणितीय आकार (associative merge और पहचान) जो आंशिक परिणामों को संयोजित करना सही बनाता है।

## संदर्भ और आगे पढ़ने के लिए

- Doug Lea, “A Java Fork/Join Framework”, Proceedings of the ACM 2000 Conference on Java Grande, 2000। <https://doi.org/10.1145/337449.337465>
- Doug Lea, *Concurrent Programming in Java: Design Principles and Patterns*, दूसरा संस्करण, Addison-Wesley, 1999।
- Melvin E. Conway, “A Multiprocessor System Design”, AFIPS Fall Joint Computer Conference, 1963।
- Timothy G. Mattson, Beverly A. Sanders, और Berna L. Massingill, *Patterns for Parallel Programming*, Addison-Wesley, 2004।
- Michael McCool, Arch D. Robison, और James Reinders, *Structured Parallel Programming: Patterns for Efficient Computation*, Morgan Kaufmann, 2012।
- Oracle, Java SE 21 API दस्तावेज़ीकरण, “ForkJoinPool”। <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/ForkJoinPool.html>
- Microsoft, “Task Parallel Library (TPL)”। <https://learn.microsoft.com/en-us/dotnet/standard/parallel-programming/task-parallel-library-tpl>
- Wikipedia, “Fork–join model”। <https://en.wikipedia.org/wiki/Fork%E2%80%93join_model>
