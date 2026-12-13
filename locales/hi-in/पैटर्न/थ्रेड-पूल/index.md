---
title: थ्रेड पूल
slug: थ्रेड-पूल
category: concurrency
kind: pattern
summary: लंबे समय तक जीवित worker threads का एक निश्चित समूह रखें जो एक साझा कतार से tasks लेते हैं, ताकि काम प्रति task एक thread बनाने का भुगतान किए बिना या thread गिनती को असीमित बढ़ने दिए बिना समवर्ती रूप से चले।
aliases:
  - थ्रेड पूल
  - वर्कर पूल
  - वर्कर थ्रेड
  - प्रतिकृत कार्यकर्ता
  - एक्ज़ीक्यूटर
  - Thread Pool
  - Worker Pool
  - Worker Thread
  - Replicated Workers
  - Executor
tags:
  - concurrency
  - scheduling
  - resource-management
  - throughput
related:
  - प्रोड्यूसर-कंज़्यूमर
  - ऑब्जेक्ट-पूल
  - बल्कहेड
  - फ़ोर्क-जॉइन
  - वर्क-स्टीलिंग
  - लीडर-फ़ॉलोअर
  - हाफ़-सिंक-हाफ़-एसिंक
  - एक्टिव-ऑब्जेक्ट
---
# थ्रेड पूल

## सारांश

एक थ्रेड पूल worker threads का एक छोटा, निश्चित (या सीमित) समूह और tasks की एक कतार है। जिस कोड के पास करने को काम है वह एक task जमा करता है और उसके परिणाम का एक handle वापस पाता है; जो भी worker मुक्त है वह कतार से अगला task लेकर उसे चलाता है। threads एक बार बनाए जाते हैं और पुनः उपयोग होते हैं, एक साथ चलने वालों की संख्या सीमित है, और कतार उछाल सोखती है। यह वह तरीक़ा है जिससे लगभग हर सर्वर, runtime, और batch सिस्टम समवर्ती काम चलाता है।

## अन्य नाम

वर्कर पूल (Worker Pool), वर्कर थ्रेड (Worker Thread), प्रतिकृत कार्यकर्ता (Replicated Workers), एक्ज़ीक्यूटर (Executor; उस abstraction का Java नाम जो एक pool को tasks जमा करता है)। [thread pool](https://en.wikipedia.org/wiki/Thread_pool) पर Wikipedia लेख देखें।

## उद्देश्य

एक task जमा करने को उसे चलाने वाले thread से अलग करें, निर्माण लागतों से बचने के लिए कई tasks में threads का पुनः उपयोग करें, और समवर्ती रूप से चलने वाले tasks की संख्या को सीमित करें ताकि सिस्टम भार के तहत अनुमानित रूप से घटे।

## समस्या

महीने के अंत में, एक billing सर्विस 20,000 ग्राहकों के लिए PDF invoices बनाती है, और ग्राहक माँग पर कोई भी invoice download भी कर सकते हैं। एक PDF render करना (तालिकाएँ लेआउट करना, fonts embed करना, images संपीड़ित करना) लगभग 150 milliseconds का शुद्ध CPU समय लेता है।

सर्विस Node.js पर चलती है। पहले version में, rendering मुख्य thread पर होती है। महीने के अंत के run के दौरान, हर दूसरा request (logins, download endpoint, स्वास्थ्य जाँचें) जो भी invoice render हो रहा है उसके पीछे प्रतीक्षा करता है। [इवेंट लूप](../इवेंट-लूप/) रुका है, latency 20 milliseconds से कई सेकंड तक उछलती है, और orchestrator batch के बीच में “अस्वस्थ” instance को restart करता है।

दूसरा version हर invoice के लिए एक नया worker thread शुरू करता है। हर thread की लागत एक ताज़ा JavaScript engine instance, कई megabytes memory, और शुरू होने में दसियों milliseconds है। उनमें से 20,000 एक साथ शुरू करना CPU के व्यस्त होने से बहुत पहले memory ख़त्म कर देता है। एक साथ कुछ सौ भी मशीन को render करने के बजाय threads के बीच context-switching करता छोड़ते हैं।

आप चाहते हैं कि CPU-भारी काम मुख्य thread से हटकर, जितने cores आपके पास हैं उन पर चले, इस पर एक दृढ़ सीमा के साथ कि कितने threads मौजूद हैं और इसका एक परिभाषित उत्तर कि जब काम cores की क्षमता से तेज़ आए तो क्या होता है।

## संदर्भ और प्रभावी कारक

- **threads बनाना महँगा है** और वे अपने stacks के लिए (या, JavaScript में, एक पूरे अलग engine instance के लिए) memory उपभोग करते हैं।
- **cores से अधिक threads का मतलब अधिक throughput नहीं** CPU-बद्ध काम के लिए; एक बिंदु के बाद इसका मतलब अधिक context switching और cache misses है।
- **I/O-बद्ध काम को cores से अधिक threads चाहिए**, क्योंकि threads अपना अधिकांश समय प्रतीक्षा में बिताते हैं।
- **भार उछाल वाला है।** एक कतार एक उछाल सोखती है; एक असीमित कतार एक लंबे उछाल को एक out-of-memory crash या असीमित latency में बदल देती है।
- **कॉलर परिणाम चाहते हैं**, केवल भेजो-और-भूलो नहीं, और विफलताओं को कॉलर तक पहुँचना होगा।
- **tasks विफल होते हैं।** एक crashed worker को pool को नीचे नहीं ले जाना चाहिए या जिस task को वह चला रहा था उसका ट्रैक नहीं खोना चाहिए।

## समाधान

workers पहले से बनाएँ और उन्हें एक कतार से भरें:

1. **जमा करें**: कॉलर pool को एक task सौंपता है और उसके परिणाम के लिए एक [फ़्यूचर और प्रॉमिस](../फ़्यूचर-और-प्रॉमिस/) प्राप्त करता है।
2. **कतार**: अगर सभी workers व्यस्त हैं, तो task एक सीमित कतार में प्रतीक्षा करता है। जब कतार भरी हो, तो एक **अस्वीकृति नीति** तय करती है कि क्या होता है: एक त्रुटि से अस्वीकार करें, task को कॉलर के thread में चलाएँ, सबसे पुराना गिराएँ, या कॉलर को रोकें।
3. **निष्पादित करें**: एक निष्क्रिय worker अगला task लेता है, उसे चलाता है, और कॉलर के future को परिणाम या त्रुटि के साथ पूरा करता है।
4. **पुनः उपयोग**: worker वापस tasks लेने लगता है। अगर वह crash होता है, तो pool उसे बदलता है।
5. **बंद करें**: tasks स्वीकार करना बंद करें, पंक्तिबद्ध और चलते tasks को पूरा होने दें (या उन्हें रद्द करें), फिर workers रोकें।

प्रतिभागी हैं:

- **Client**: tasks जमा करता है और परिणामों की प्रतीक्षा करता है।
- **Task**: अपने इनपुट के साथ काम की एक स्व-निहित इकाई।
- **Task कतार**: clients और workers के बीच एक सीमित [प्रोड्यूसर-कंज़्यूमर](../प्रोड्यूसर-कंज़्यूमर/) buffer।
- **Workers**: लंबे समय तक जीवित threads जो “एक task लें, उसे चलाएँ” लूप करते हैं।
- **Pool प्रबंधक**: workers बनाता और बदलता है, अस्वीकृति नीति लागू करता है, और बंद करना संभालता है।

pool को काम के अनुसार आकार दें। CPU-बद्ध tasks के लिए, प्रति core एक worker से शुरू करें (एक कम अगर मुख्य thread को भी एक core चाहिए)। मिश्रित काम के लिए, *Java Concurrency in Practice* एक प्रसिद्ध अंगूठा नियम देती है: threads = cores × लक्ष्य CPU उपयोग × (1 + प्रतीक्षा समय / गणना समय)। फिर मापें।

## संरचना

```mermaid
flowchart LR
    C1[Download endpoint] -->|submit| Q[(Bounded task queue)]
    C2[Month-end batch] -->|submit| Q
    Q -->|full| X[Rejection policy: 503 or wait]
    Q --> W1[Worker 1]
    Q --> W2[Worker 2]
    Q --> W3[Worker 3]
    W1 -->|result or error| F[Caller's promise]
    W2 --> F
    W3 --> F
```

clients कभी workers से सीधे बात नहीं करते। वे कतार में जमा करते हैं और एक promise प्राप्त करते हैं। हर worker एक समय में एक task लेता है और संबंधित promise पूरा करता है। जब कतार भरी हो, तो अस्वीकृति नीति client को तुरंत उत्तर देती है, इसलिए अधिभार असीमित memory वृद्धि के बजाय एक तेज़, स्पष्ट “अभी नहीं” बन जाता है। workers की संख्या, requests की संख्या नहीं, तय करती है कि काम कितना CPU उपभोग कर सकता है।

## उदाहरण

Node.js JavaScript को एक thread पर चलाता है, लेकिन `worker_threads` आपको वास्तविक समानांतर threads देता है। यह pool उनका एक निश्चित समूह रखता है, एक सीमा तक tasks कतार में डालता है, उससे आगे अस्वीकार करता है, crashed workers बदलता है, और सुंदरता से बंद होता है।

```typescript
// worker-pool.ts
import { Worker } from "node:worker_threads";

export class PoolSaturatedError extends Error {
  constructor(public readonly queued: number) {
    super(`worker pool saturated: ${queued} tasks queued`);
    this.name = "PoolSaturatedError";
  }
}

type Reply<O> = { ok: true; value: O } | { ok: false; error: string };
interface Task<I, O> { input: I; resolve: (value: O) => void; reject: (error: Error) => void }

export class WorkerPool<I, O> {
  private readonly idle: Worker[] = [];
  private readonly running = new Map<Worker, Task<I, O>>();
  private readonly queue: Task<I, O>[] = [];
  private accepting = true;
  private onDrained: (() => void) | undefined;

  constructor(
    private readonly script: URL,
    private readonly options: { size: number; maxQueue: number },
  ) {
    for (let i = 0; i < options.size; i++) this.idle.push(this.spawn());
  }

  run(input: I): Promise<O> {
    if (!this.accepting) return Promise.reject(new Error("worker pool is shutting down"));
    if (this.queue.length >= this.options.maxQueue) {
      return Promise.reject(new PoolSaturatedError(this.queue.length)); // rejection policy
    }
    return new Promise<O>((resolve, reject) => {
      this.queue.push({ input, resolve, reject });
      this.dispatch();
    });
  }

  get stats() {
    return { idle: this.idle.length, busy: this.running.size, queued: this.queue.length };
  }

  async shutdown(): Promise<void> {
    this.accepting = false;
    if (this.queue.length > 0 || this.running.size > 0) {
      await new Promise<void>((resolve) => (this.onDrained = resolve));
    }
    await Promise.all(this.idle.splice(0).map((worker) => worker.terminate()));
  }

  private dispatch(): void {
    while (this.idle.length > 0 && this.queue.length > 0) {
      const worker = this.idle.pop()!;
      const task = this.queue.shift()!;
      this.running.set(worker, task);
      worker.postMessage(task.input);
    }
    if (this.queue.length === 0 && this.running.size === 0) this.onDrained?.();
  }

  private spawn(): Worker {
    const worker = new Worker(this.script);
    worker.on("message", (reply: Reply<O>) => {
      const task = this.running.get(worker);
      this.running.delete(worker);
      if (reply.ok) task?.resolve(reply.value);
      else task?.reject(new Error(reply.error));
      this.idle.push(worker);
      this.dispatch();
    });
    worker.on("error", (error: Error) => {
      this.running.get(worker)?.reject(error); // uncaught error: worker is about to exit
      this.running.delete(worker);
    });
    worker.on("exit", () => {
      const task = this.running.get(worker);
      this.running.delete(worker);
      task?.reject(new Error("worker exited while running a task"));
      const index = this.idle.indexOf(worker);
      if (index >= 0) this.idle.splice(index, 1);
      if (this.accepting || this.queue.length > 0) this.idle.push(this.spawn()); // replace it
      this.dispatch();
    });
    return worker;
  }
}
```

worker script हर thread के अंदर चलती है। यह task त्रुटियों को स्वयं पकड़ती है और उन्हें डेटा के रूप में रिपोर्ट करती है, ताकि एक साधारण rendering विफलता की क़ीमत एक thread न हो।

```typescript
// invoice-worker.ts
import { parentPort } from "node:worker_threads";
import { renderInvoicePdf, type InvoiceData } from "./invoice-renderer.js";

parentPort?.on("message", async (invoice: InvoiceData) => {
  try {
    const pdf = await renderInvoicePdf(invoice); // CPU-heavy, runs off the main thread
    parentPort?.postMessage({ ok: true, value: pdf });
  } catch (error) {
    parentPort?.postMessage({ ok: false, error: error instanceof Error ? error.message : String(error) });
  }
});
```

application download endpoint और महीने के अंत के batch के बीच एक pool साझा करता है। endpoint संतृप्ति को एक `Retry-After` header के साथ एक `503 Service Unavailable` में बदलता है; batch अपने जमाओं को सीमित करता है ताकि वह कभी अस्वीकृति नीति को ट्रिगर न करे।

```typescript
// invoices.ts
import { availableParallelism } from "node:os";
import { WorkerPool, PoolSaturatedError } from "./worker-pool.js";
import type { InvoiceData } from "./invoice-renderer.js";

const pdfPool = new WorkerPool<InvoiceData, Uint8Array>(
  new URL("./invoice-worker.js", import.meta.url),
  { size: Math.max(1, availableParallelism() - 1), maxQueue: 200 },
);

export async function handleInvoiceDownload(invoiceId: string) {
  const invoice = await loadInvoice(invoiceId);
  try {
    const pdf = await pdfPool.run(invoice);
    return { status: 200, headers: { "content-type": "application/pdf" }, body: pdf };
  } catch (error) {
    if (error instanceof PoolSaturatedError) {
      return { status: 503, headers: { "retry-after": "5" }, body: "Busy generating invoices, try again shortly." };
    }
    throw error;
  }
}

export async function runMonthEndBilling(customerIds: string[]): Promise<string[]> {
  const failed: string[] = [];
  const inFlight = new Set<Promise<void>>();
  for (const customerId of customerIds) {
    const job: Promise<void> = (async () => {
      const invoice = await createInvoice(customerId);
      const pdf = await pdfPool.run(invoice);
      await storeAndEmail(invoice, pdf);
    })()
      .catch(() => void failed.push(customerId)) // retried in the next run
      .finally(() => inFlight.delete(job));
    inFlight.add(job);
    if (inFlight.size >= 50) await Promise.race(inFlight); // leave queue room for downloads
  }
  await Promise.all(inFlight);
  return failed;
}

process.once("SIGTERM", () => void pdfPool.shutdown());

declare function loadInvoice(id: string): Promise<InvoiceData>;
declare function createInvoice(customerId: string): Promise<InvoiceData>;
declare function storeAndEmail(invoice: InvoiceData, pdf: Uint8Array): Promise<void>;
```

मुख्य thread अब केवल समन्वय करता है। एक आठ-core मशीन पर, सात workers समानांतर में render करते हैं, run के दौरान login और स्वास्थ्य-जाँच latency सपाट रहती है, और memory सात engine instances और अधिकतम 200 पंक्तिबद्ध invoices से सीमित है।

## कब उपयोग करें

- आपके पास कई स्वतंत्र, छोटे-से-मध्यम tasks हैं और प्रति task एक thread बनाना बहुत धीमा है या बहुत अधिक memory उपयोग करता है।
- CPU-भारी काम अन्यथा एक event loop या एक request thread को रोकेगा।
- आपको CPU, memory, या एक downstream संसाधन की रक्षा के लिए समवर्तिता पर एक कठोर सीमा चाहिए।
- एक सर्वर requests को संसाधित करने की तुलना में तेज़ स्वीकार करता है और उसे एक परिभाषित अधिभार व्यवहार चाहिए।
- आप समवर्तिता का अवलोकन और tune करने के लिए एक स्थान चाहते हैं: कतार गहराई, व्यस्त workers, अस्वीकृति गिनतियाँ।

## कब उपयोग न करें

- काम I/O-बद्ध है और आपका runtime पहले से asynchronous है। Node.js में, नेटवर्क और डेटाबेस कॉलों को worker threads की ज़रूरत नहीं; event loop उनमें से हज़ारों संभालता है।
- tasks लंबे समय तक जीवित हैं (घंटे, या प्रभावी रूप से हमेशा, जैसे एक connection listener)। pool workers को स्थायी रूप से घेरने के बजाय उन्हें समर्पित threads दें।
- tasks उसी pool में दूसरे tasks की प्रतीक्षा में रुकते हैं। एक सीमित pool के साथ, यह thread-भुखमरी deadlock उत्पन्न करता है; अलग pools या [फ़ोर्क-जॉइन](../फ़ोर्क-जॉइन/) उपयोग करें, जिसका [वर्क स्टीलिंग](../वर्क-स्टीलिंग/) scheduler recursive subtasks के लिए डिज़ाइन किया गया है।
- आप tasks चलाने के बजाय महँगे objects (connections, parsers) का पुनः उपयोग करना चाहते हैं। वह [ऑब्जेक्ट पूल](../ऑब्जेक्ट-पूल/) है; एक थ्रेड पूल काम निष्पादित करता है, एक object pool संसाधन उधार देता है।
- tasks को जमाओं के पार क्रम गारंटियाँ चाहिए। कई workers किसी भी क्रम में पूरा करते हैं; एक एकल-worker executor या एक [सिंगुलर अपडेट क्यू](../सिंगुलर-अपडेट-क्यू/) उपयोग करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| threads का पुनः उपयोग करता है, प्रति-task निर्माण लागत हटाते हुए | pool आकार और कतार आकार को tuning चाहिए, और सही मान कार्यभार के साथ बदलते हैं |
| समवर्तिता सीमित करता है, अनुमानित संसाधन उपयोग देते हुए | एक-दूसरे पर रुकने वाले tasks एक सीमित pool को deadlock कर सकते हैं |
| कतार उछाल सोखती है; अस्वीकृति अधिभार को स्पष्ट बनाती है | पंक्तिबद्ध tasks latency जोड़ते हैं जिसे कॉलर तब तक नहीं देखते जब तक वह बड़ी न हो |
| task जमा करने को निष्पादन नीति से अलग करता है | thread-स्थानीय स्थिति एक worker साझा करने वाले tasks के बीच रिसती है |
| metrics, नामकरण, और त्रुटि संचालन के लिए केंद्रीय स्थान | एक साझा pool एक शोरगुल वाले कार्यभार को दूसरे को भूखा रखने देता है |

केंद्रीय तनाव throughput और अलगाव के बीच है। एक अकेला बड़ा साझा pool hardware को कुशलता से उपयोग करता है, लेकिन एक धीमा या बाढ़ लाने वाला कार्यभार हर worker को घेर सकता है और बाक़ी सबको भूखा रख सकता है। प्रति कार्यभार अलग pools ([बल्कहेड](../बल्कहेड/) पैटर्न) हर एक में निष्क्रिय क्षमता की क़ीमत पर नुक़सान को सीमित करते हैं। कतार का तनाव का अपना version है: एक लंबी कतार काम अस्वीकार करने से बचती है लेकिन अधिभार को latency में बदलती है, अक्सर एक ईमानदार अस्वीकृति से बदतर। कतारें इतनी छोटी रखें कि एक पंक्तिबद्ध task अभी भी कॉलर के धैर्य के भीतर पूरा हो।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **कतार को सीमित करें और एक अस्वीकृति नीति चुनें।** Java का `Executors.newFixedThreadPool` एक असीमित कतार उपयोग करता है; निरंतर अधिभार के तहत यह memory ख़त्म होने तक बढ़ती है। एक सीमित कतार और एक स्पष्ट `RejectedExecutionHandler` के साथ एक `ThreadPoolExecutor` बनाएँ।
- **माप से आकार दें।** CPU-बद्ध: प्रति core लगभग एक worker। एक blocking runtime में I/O-बद्ध: cores-उपयोग-प्रतीक्षा सूत्र उपयोग करें और भार tests से सत्यापित करें। [Little's law](https://en.wikipedia.org/wiki/Little%27s_law) कतार लंबाई, throughput, और latency को जोड़ता है।
- **कार्यभारों को अलग करें।** महत्वपूर्ण और थोक काम को अलग pools, या एक प्राथमिकता कतार दें, ताकि एक batch job interactive requests को भूखा न रख सके। उदाहरण का batch इसी कारण से अपनी in-flight गिनती सीमित करता है।
- **worker की मृत्यु संभालें।** crashed workers बदलें और जिस task को वे चला रहे थे उसे विफल करें, जैसा उदाहरण का `exit` handler करता है।
- **नेस्टेड प्रतीक्षाओं से बचें।** एक task जो उसी pool को एक subtask जमा करके उसकी प्रतीक्षा करता है deadlock कर सकता है जब सभी workers एक साथ ऐसा करें।
- **thread-स्थानीय स्थिति साफ़ करें।** एक task thread-स्थानीय भंडारण में जो कुछ भी संग्रहीत करता है वह उस worker पर अगले task में बचा रहता है।
- **Node.js में threads के बीच बड़े buffers को कॉपी नहीं, स्थानांतरित करें** `postMessage` को एक transfer list देकर, जब buffer किसी और चीज़ के साथ साझा न हो।
- **termination संकेतों पर सुंदरता से बंद करें**: स्वीकार करना बंद करें, ख़ाली करें, फिर समाप्त करें।
- **threads का नाम रखें और metrics निर्यात करें**: pool आकार, व्यस्त गिनती, कतार गहराई, अस्वीकृतियाँ, और प्रतीक्षा और run समय में बँटी task latency।

## ज्ञात उपयोग

- जावा का `ExecutorService` और `ThreadPoolExecutor`, और parallel streams के पीछे का `ForkJoinPool`।
- डॉटनेट managed thread pool, जिसे `Task.Run` और अधिकांश async infrastructure उपयोग करते हैं।
- लिबयूवी, Node.js के नीचे की library, file system ऑपरेशन, DNS lookups, और कुछ crypto एक thread pool पर चलाती है जिसका आकार डिफ़ॉल्ट रूप से 4 है और `UV_THREADPOOL_SIZE` से बदला जा सकता है।
- पाइथन का `concurrent.futures.ThreadPoolExecutor` और `ProcessPoolExecutor`।
- अपाचे टॉमकैट जैसे servlet containers हर request को `maxThreads` से कॉन्फ़िगर किए गए एक सीमित pool के एक worker पर चलाते हैं।
- पिसीना, Node.js के लिए एक व्यापक रूप से उपयोग की जाने वाली worker-thread pool library।

## संबंधित पैटर्न

- [प्रोड्यूसर-कंज़्यूमर](../प्रोड्यूसर-कंज़्यूमर/): हर थ्रेड पूल के केंद्र में task कतार।
- [ऑब्जेक्ट पूल](../ऑब्जेक्ट-पूल/): पुनः उपयोग योग्य objects का pool जिन्हें कॉलर उधार लेते हैं; एक थ्रेड पूल आपके लिए tasks चलाता है।
- [बल्कहेड](../बल्कहेड/): विफलताओं और अधिभार को सीमित करने के लिए प्रति निर्भरता या कार्यभार अलग pools।
- [फ़ोर्क-जॉइन](../फ़ोर्क-जॉइन/): एक बड़े task को recursion के लिए डिज़ाइन किए गए एक pool पर subtasks में बाँटता है।
- [वर्क स्टीलिंग](../वर्क-स्टीलिंग/): एक scheduling रणनीति जहाँ निष्क्रिय workers व्यस्त workers की कतारों से tasks लेते हैं।
- [लीडर/फ़ॉलोअर](../लीडर-फ़ॉलोअर/): एक pool प्रकार जहाँ threads बारी-बारी से इवेंट की प्रतीक्षा करते हैं, एक सौंपने वाली कतार से बचते हुए।
- [हाफ़-सिंक/हाफ़-एसिंक](../हाफ़-सिंक-हाफ़-एसिंक/): एक आर्किटेक्चर जहाँ एक asynchronous परत एक synchronous pool के लिए काम कतार में डालती है।
- [एक्टिव ऑब्जेक्ट](../एक्टिव-ऑब्जेक्ट/): method कॉलों को अपने thread या pool पर निष्पादन के लिए कतार में डालता है और futures लौटाता है।

## संदर्भ और आगे पढ़ने के लिए

- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes, और Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006, अध्याय 6, “Task Execution”, और अध्याय 8, “Applying Thread Pools”। <https://jcip.net/>
- Douglas Schmidt, Michael Stal, Hans Rohnert, और Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000। Leader/Followers और Half-Sync/Half-Async, pool-आधारित सर्वर आर्किटेक्चरों को कवर करती है।
- Oracle, “ThreadPoolExecutor”, Java SE 21 API दस्तावेज़ीकरण। <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/ThreadPoolExecutor.html>
- Microsoft, “The managed thread pool”, .NET दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/dotnet/standard/threading/the-managed-thread-pool>
- Node.js दस्तावेज़ीकरण, “Worker threads”। <https://nodejs.org/api/worker_threads.html>
- libuv दस्तावेज़ीकरण, “Thread pool work scheduling”। <https://docs.libuv.org/en/v1.x/threadpool.html>
- Python दस्तावेज़ीकरण, “concurrent.futures: Launching parallel tasks”। <https://docs.python.org/3/library/concurrent.futures.html>
- Wikipedia, “Thread pool”। <https://en.wikipedia.org/wiki/Thread_pool>
