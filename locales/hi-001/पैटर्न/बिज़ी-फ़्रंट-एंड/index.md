---
title: बिज़ी फ़्रंट एंड
slug: बिज़ी-फ़्रंट-एंड
category: anti-patterns
kind: anti-pattern
summary: वह tier जो user अनुरोध स्वीकार करता है लंबे समय तक चलने वाला या संसाधन-गहन काम भी करता है, इसलिए धीमे jobs सामान्य अनुरोधों को भूखा रखते हैं और पूरे front end को सबसे भारी कार्य के लिए scale करना पड़ता है।
aliases:
  - बिज़ी फ़्रंट एंड
  - व्यस्त फ़्रंट एंड
  - अतिभारित वेब टियर
  - इवेंट लूप को अवरुद्ध करना
  - Busy Front End
  - Overloaded web tier
  - Blocking the event loop
tags:
  - performance
  - scalability
  - cloud
  - background-processing
related:
  - क्यू-आधारित-लोड-लेवलिंग
  - एसिंक्रोनस-रिक्वेस्ट-रिप्लाई
  - प्रतिस्पर्धी-कंज़्यूमर
  - बिज़ी-डेटाबेस
  - सिंक्रोनस-i-o
  - बल्कहेड
  - लंबे-समय-तक-चलने-वाला-ऑपरेशन
  - प्रायोरिटी-क्यू
---
# बिज़ी फ़्रंट एंड

## सारांश

एक busy front end एक web application या API है जो भारी काम करता है, जैसे reports बनाना, images का आकार बदलना, exports को compress करना, या लंबी श्रृंखलाओं में धीमे downstream सिस्टमों को call करना, उन्हीं processes और threads पर जो interactive अनुरोधों का उत्तर देते हैं। क्योंकि वे संसाधन साझा हैं, कुछ महँगे अनुरोध हर अन्य अनुरोध को धीमा कर सकते हैं, health checks और logins सहित। सुधार भारी काम को अलग back-end workers पर ले जाना है, आमतौर पर एक queue के ज़रिए, और front end को छोटा, तेज़, और प्रतिक्रियाशील रहने देना।

## अन्य नाम

नाम Azure Architecture Center में cloud applications के लिए Microsoft के प्रदर्शन antipatterns से आता है। Node.js हलकों में सबसे दृश्य रूप “event loop को अवरुद्ध करना” (blocking the event loop) है। operations टीमें कभी-कभी बस कहती हैं “web tier batch काम कर रहा है”। ध्यान दें कि यहाँ “front end” का मतलब server-side tier है जो अनुरोध प्राप्त करता है, browser कोड नहीं, हालाँकि वही सिद्धांत एक browser के main thread पर लागू होता है, जहाँ भारी काम एक [web worker](https://en.wikipedia.org/wiki/Web_worker) में होना चाहिए।

## लक्षण

- **असंबंधित endpoints में latency spikes।** जब कोई एक बड़े export का अनुरोध करता है, product page और login endpoint भी धीमे हो जाते हैं।
- **विशिष्ट operations के दौरान web instances पर उच्च CPU या memory।** profiling दिखाता है कि अधिकांश समय compression, image प्रसंस्करण, PDF rendering, या data परिवर्तन में बिताया जाता है, अनुरोध handling में नहीं।
- **लंबे अनुरोधों पर timeouts।** exports या uploads load balancer के idle timeout (अक्सर 30 से 120 सेकंड) पर विफल होते हैं, और users retry करते हैं, अधिक भार जोड़ते हुए।
- **भार में विफल health checks।** orchestrator स्वस्थ instances को अस्वस्थ चिह्नित करता है क्योंकि event loop या thread pool उत्तर देने के लिए बहुत व्यस्त था, फिर उन्हें restart करता है, जो प्रगति में काम को मार देता है।
- **autoscaling जो कभी नहीं पकड़ता।** front end CPU के कारण बाहर scale होता है, लेकिन हर नया instance भी भारी jobs स्वीकार करता है, इसलिए latency ठीक किए बिना लागत बढ़ती है।
- **event loop lag या thread pool भुखमरी metrics।** Node.js में, `perf_hooks.monitorEventLoopDelay` सैकड़ों milliseconds की देरी की रिपोर्ट करता है। thread-pool servers में, कतारबद्ध अनुरोध बढ़ते हैं जबकि सभी threads व्यस्त हैं।

## कारण

- **इसे रखने का सबसे सरल स्थान यही था।** अनुरोध के पास सभी inputs हैं, इसलिए handler काम करता है और परिणाम लौटाता है। छोटे inputs के लिए यह ठीक है, और यह तेज़ी से ship होता है।
- **inputs बढ़े।** launch पर 500 पंक्तियाँ संसाधित करने वाला export दो साल बाद 500,000 पंक्तियाँ संसाधित करता है। किसी ने डिज़ाइन पर फिर से विचार नहीं किया।
- **user interface से synchronous अपेक्षाएँ।** screen एक spinner दिखाती है और एक download link की प्रतीक्षा करती है, इसलिए back end अनुरोध के भीतर file उत्पन्न करने के लिए बनाया जाता है।
- **कोई background प्रसंस्करण infrastructure नहीं।** एक queue और worker के बिना, एक जोड़ना एक project जैसा लगता है, इसलिए काम web tier में रहता है।
- **async को ग़लत समझना।** टीमें मानती हैं कि `async` functions या अतिरिक्त background threads काम को मुफ़्त बनाते हैं। Node.js में, एक async function में CPU-bound काम अभी भी अकेले main thread पर चलता है। thread-pool servers में, web process से कई background threads launch करना उन्हीं cores और memory के लिए प्रतिस्पर्धा करता है।

## परिणाम

- **head-of-line blocking।** एक [event loop](https://en.wikipedia.org/wiki/Event_loop) runtime में, एक 2-सेकंड synchronous गणना उस process पर हर अन्य अनुरोध को 2 सेकंड से देरी करती है।
- **coupled scaling।** आपको हर front-end instance को सबसे भारी job के लिए आकार देना होगा, और पूरे tier को scale करना होगा जब केवल jobs को क्षमता चाहिए।
- **खोया काम।** deployments, restarts, और health-check विफलताएँ प्रगति में jobs को मार देती हैं, क्योंकि job का जीवनकाल एक HTTP connection से बँधा है।
- **retry प्रवर्धन।** users और clients time out हुए अनुरोधों को retry करते हैं, इसलिए वही भारी job कई बार समवर्ती रूप से चलता है, एक [रीट्राई स्टॉर्म](../रीट्राई-स्टॉर्म/) का एक स्थानीय संस्करण।
- **ख़राब लचीलापन।** एक bug जो एक job को धीमा या memory-भूखा बनाता है interactive site को गिरा देता है, क्योंकि उनके बीच कोई [बल्कहेड](../बल्कहेड/) नहीं।

## उदाहरण

एक e-commerce admin API एक sales export प्रदान करता है। handler एक महीने के orders load करता है, प्रति-product आँकड़ों की गणना करता है, CSV render करता है, और इसे compress करता है, सब अनुरोध के भीतर। यह मानक Fetch API `Request` और `Response` objects का उपयोग करता है, जैसा Node.js 18 और बाद के और अन्य आधुनिक runtimes द्वारा समर्थित है।

```typescript
import { gzipSync } from "node:zlib";

interface OrderLine { orderId: string; sku: string; quantity: number; unitPriceCents: number; placedAt: Date }
interface SalesRepository { linesBetween(from: Date, to: Date): Promise<OrderLine[]> }

export function makeExportHandler(sales: SalesRepository) {
  return async function handleExport(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const from = new Date(url.searchParams.get("from") ?? "");
    const to = new Date(url.searchParams.get("to") ?? "");
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      return new Response("from and to are required ISO dates", { status: 400 });
    }

    const lines = await sales.linesBetween(from, to); // can be hundreds of thousands of rows

    // CPU-bound work on the request path
    const bySku = new Map<string, { units: number; revenueCents: number; orders: Set<string> }>();
    for (const l of lines) {
      const s = bySku.get(l.sku) ?? { units: 0, revenueCents: 0, orders: new Set<string>() };
      s.units += l.quantity;
      s.revenueCents += l.quantity * l.unitPriceCents;
      s.orders.add(l.orderId);
      bySku.set(l.sku, s);
    }
    const csv = ["sku,units,revenue,orders"]
      .concat([...bySku].map(([sku, s]) => `${sku},${s.units},${(s.revenueCents / 100).toFixed(2)},${s.orders.size}`))
      .join("\n");
    const body = gzipSync(csv); // blocks the event loop for the whole compression

    return new Response(body, {
      headers: {
        "Content-Type": "text/csv",
        "Content-Encoding": "gzip",
        "Content-Disposition": 'attachment; filename="sales.csv"',
      },
    });
  };
}
```

एक छोटी तिथि range के साथ यह 200 ms में लौटता है और कोई ध्यान नहीं देता। जब एक finance user एक साल export करता है, database call 20 सेकंड लेती है और aggregation और `gzipSync` कई और सेकंड के लिए main thread पकड़ते हैं। उन सेकंडों के दौरान, वही Node.js process कोई अन्य अनुरोध स्वीकार या उत्तर नहीं दे सकता। health checks विफल होते हैं, orchestrator instance restart करता है, export मर जाता है, और user फिर से button click करता है।

## रीफ़ैक्टर किया गया समाधान

अनुरोध स्वीकार करने को काम करने से अलग करें। front end अनुरोध validate करता है, एक job दर्ज करता है, एक queue पर एक संदेश रखता है, और एक status URL के साथ `202 Accepted` लौटाता है, जो [एसिंक्रोनस रिक्वेस्ट-रिप्लाई](../एसिंक्रोनस-रिक्वेस्ट-रिप्लाई/) pattern है। workers का एक अलग pool queue का उपभोग करता है ([प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/)), परिणाम को blob storage पर लिखता है, और job को done चिह्नित करता है। queue bursts को सोखती है, जैसा [क्यू-आधारित लोड लेवलिंग](../क्यू-आधारित-लोड-लेवलिंग/) में, और workers web tier से स्वतंत्र रूप से queue गहराई पर scale होते हैं।

```typescript
import { gzip } from "node:zlib";
import { promisify } from "node:util";

// Shared contracts
export interface ExportJob { id: string; requestedBy: string; from: string; to: string }
export type JobStatus =
  | { state: "queued" | "running" }
  | { state: "done"; downloadUrl: string }
  | { state: "failed"; reason: string };

interface JobQueue { send(job: ExportJob): Promise<void>; receive(handler: (job: ExportJob) => Promise<void>): void }
interface JobStore { set(id: string, status: JobStatus): Promise<void>; get(id: string): Promise<JobStatus | undefined> }
interface BlobStore { put(key: string, body: Uint8Array, contentType: string): Promise<void>; signedUrl(key: string, ttlSeconds: number): Promise<string> }

// Front end: quick, bounded work only.
export function makeExportApi(queue: JobQueue, jobs: JobStore) {
  return {
    async start(req: Request, userId: string): Promise<Response> {
      const { from, to } = (await req.json()) as { from?: string; to?: string };
      if (!from || !to || Number.isNaN(Date.parse(from)) || Number.isNaN(Date.parse(to))) {
        return Response.json({ error: "from and to are required ISO dates" }, { status: 400 });
      }
      const job: ExportJob = { id: crypto.randomUUID(), requestedBy: userId, from, to };
      await jobs.set(job.id, { state: "queued" });
      await queue.send(job);
      return Response.json({ id: job.id }, { status: 202, headers: { Location: `/exports/${job.id}` } });
    },

    async status(jobId: string): Promise<Response> {
      const status = await jobs.get(jobId);
      return status ? Response.json(status) : new Response(null, { status: 404 });
    },
  };
}

// Back-end worker: a separate deployment that scales on queue length.
const gzipAsync = promisify(gzip); // runs on libuv's thread pool, not the main thread

export function startExportWorker(queue: JobQueue, jobs: JobStore, blobs: BlobStore, sales: SalesRepository): void {
  queue.receive(async (job) => {
    await jobs.set(job.id, { state: "running" });
    try {
      const lines = await sales.linesBetween(new Date(job.from), new Date(job.to));
      const csv = buildSalesCsv(lines);
      const key = `exports/${job.id}.csv.gz`;
      await blobs.put(key, await gzipAsync(csv), "application/gzip");
      await jobs.set(job.id, { state: "done", downloadUrl: await blobs.signedUrl(key, 3600) });
    } catch (err) {
      await jobs.set(job.id, { state: "failed", reason: err instanceof Error ? err.message : String(err) });
      throw err; // let the queue redeliver or dead-letter according to its policy
    }
  });
}

function buildSalesCsv(lines: OrderLine[]): string {
  const bySku = new Map<string, { units: number; revenueCents: number; orders: Set<string> }>();
  for (const l of lines) {
    const s = bySku.get(l.sku) ?? { units: 0, revenueCents: 0, orders: new Set<string>() };
    s.units += l.quantity;
    s.revenueCents += l.quantity * l.unitPriceCents;
    s.orders.add(l.orderId);
    bySku.set(l.sku, s);
  }
  return ["sku,units,revenue,orders"]
    .concat([...bySku].map(([sku, s]) => `${sku},${s.units},${(s.revenueCents / 100).toFixed(2)},${s.orders.size}`))
    .join("\n");
}
```

client `/exports` पर post करता है, कुछ milliseconds में एक `Location` header के साथ `202` पाता है, और status URL को poll करता है (या एक [वेबहुक](../वेबहुक/) या push notification प्राप्त करता है) जब तक यह `done` न देखे। web tier कभी भारी data को नहीं छूता। अगर एक worker crash होता है, queue संदेश को फिर से वितरित करती है, इसलिए job को idempotent बनाएँ: job ID से व्युत्पन्न एक key पर लिखने का मतलब है कि एक दूसरा run उसी file को overwrite करता है।

infrastructure की तरफ़, worker अपना deployment, container app, या queue द्वारा trigger किया serverless function है, अपने scaling नियम के साथ (उदाहरण के लिए, प्रति 20 कतारबद्ध संदेशों पर एक instance, एक अधिकतम तक)। इसे web tier से अधिक memory और लंबे timeouts दें। urgent jobs को एक [प्रायोरिटी क्यू](../प्रायोरिटी-क्यू/) के ज़रिए route करें अगर कुछ exports को बड़े वालों के पीछे प्रतीक्षा नहीं करनी चाहिए।

अगर काम CPU-bound लेकिन छोटा है (दसियों milliseconds), तो एक पूर्ण queue आपकी ज़रूरत से अधिक हो सकती है। Node.js में, `worker_threads` या एक worker pool गणना को उसी process के भीतर main thread से हटाता है। यह अनुरोध latency की रक्षा करता है लेकिन फिर भी instance के CPU और memory को साझा करता है, इसलिए यह एक आंशिक सुधार है।

समस्या और सुधार की पुष्टि करने के लिए, अनुमान लगाने के बजाय front end को मापें। event loop देरी (Node.js इसे `perf_hooks.monitorEventLoopDelay` के ज़रिए उजागर करता है) या thread pool queue लंबाई track करें, एक health check जैसे एक सस्ते endpoint की 99वीं percentile latency के साथ। बदलाव से पहले, उस सस्ते endpoint की tail latency हर बार बढ़ती है जब कोई एक export चलाता है। इसके बाद, सस्ता endpoint सपाट रहता है जबकि queue गहराई और worker CPU भार को सोखते हैं। एक load test जो कुछ भारी अनुरोधों को कई हल्के वालों के साथ मिलाता है अंतर को उस एक से कहीं बेहतर दिखाता है जो केवल एक अकेले endpoint पर हथौड़ा चलाता है।

## कब उपयोग करें

front end में काम करना स्वीकार्य है जब:

- **काम छोटा और सीमित है।** एक पेज रेंडर करना, इनपुट सत्यापित करना, और कुछ सौ पंक्तियों को बदलना सामान्य फ़्रंट-एंड कर्तव्य हैं। स्पष्ट सीमाएँ (अधिकतम पंक्तियाँ, अधिकतम फ़ाइल आकार) सेट करें ताकि यह सच रहे।
- **उपयोगकर्ता को तुरंत परिणाम चाहिए और यह तेज़ है।** एक कर गणना या एक छोटी खोज जो 100 मिलीसेकंड से कम में पूरी होती है सिंक्रोनस रहनी चाहिए।
- **ट्रैफ़िक कम और अलग है।** प्रति दिन कुछ उपयोगकर्ताओं वाला एक आंतरिक टूल, ग्राहक-सामने सेवाओं से अलग डिप्लॉय किया, को एक कतार की ज़रूरत नहीं।
- **आप प्रोटोटाइप बना रहे हैं।** जॉब का आकार जानने के लिए पहले सिंक्रोनस संस्करण बनाएँ, फिर वास्तविक आकार ज्ञात होने पर इसे हटाएँ।

## कब उपयोग न करें

- **काम जिसकी लागत user data के साथ बढ़ती है।** exports, imports, reports, और bulk operations अंततः अनुरोध समय सीमाओं से अधिक होंगे।
- **event-loop runtimes में CPU-bound काम।** Node.js, Deno, और browser main threads अवधि के लिए पूरी तरह रुक जाते हैं।
- **jobs जिन्हें restarts से बचना होगा।** कुछ भी जिसे समाप्त होना चाहिए भले ही instance फिर से deploy हो एक टिकाऊ queue चाहिए।
- **साझा, ग्राहक-सामने front ends।** कुछ users के भारी jobs को बाक़ी सबके अनुभव को ख़राब नहीं करना चाहिए।
- **calls जो धीमे downstream सिस्टमों तक फैलती हैं।** downstream calls की लंबी श्रृंखलाएँ connections और threads को बाँधती हैं; [सिंक्रोनस I/O](../सिंक्रोनस-i-o/) सुधारों के साथ मिलाएँ और orchestration को एक worker पर ले जाएँ।

## संबंधित पैटर्न

- [क्यू-आधारित लोड लेवलिंग](../क्यू-आधारित-लोड-लेवलिंग/): मुख्य इलाज; front end और workers के बीच एक queue bursts को सुचारू करती है।
- [एसिंक्रोनस रिक्वेस्ट-रिप्लाई](../एसिंक्रोनस-रिक्वेस्ट-रिप्लाई/): `202 Accepted` और एक status URL लौटाने का protocol।
- [लंबे समय तक चलने वाला ऑपरेशन](../लंबे-समय-तक-चलने-वाला-ऑपरेशन/): उन jobs को clients के लिए उजागर करने का API डिज़ाइन।
- [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/): कई workers को queue साझा करने और बाहर scale करने देता है।
- [बल्कहेड](../बल्कहेड/): भारी काम को अलग करता है ताकि यह साझा संसाधनों को समाप्त न कर सके।
- [बिज़ी डेटाबेस](../बिज़ी-डेटाबेस/): data tier में वही अतिभार समस्या; database से काम हटाना इसे अनुरोध पथ में नहीं धकेलना चाहिए।
- [सिंक्रोनस I/O](../सिंक्रोनस-i-o/): I/O पर threads को अवरुद्ध करना front end को भूखा रखने का एक संबंधित तरीका है।

## संदर्भ और आगे पढ़ने के लिए

- Microsoft, “Busy Front End antipattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/busy-front-end/>
- Microsoft, “Background jobs”, Azure Architecture Center सर्वोत्तम अभ्यास। <https://learn.microsoft.com/en-us/azure/architecture/best-practices/background-jobs>
- Microsoft, “Queue-Based Load Leveling pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling>
- Microsoft, “Asynchronous Request-Reply pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/asynchronous-request-reply>
- Node.js, “Don't Block the Event Loop (or the Worker Pool)”। <https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop>
- Node.js दस्तावेज़ीकरण, “Worker threads”। <https://nodejs.org/api/worker_threads.html>
- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003। messaging, channels, और competing consumers के लिए आधारभूत patterns।
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, दूसरा संस्करण, Pragmatic Bookshelf, 2018। bulkheads और timeouts जैसे स्थिरता patterns जो धीमे काम को एक सिस्टम को गिराने से रोकते हैं। <https://pragprog.com/titles/mnee2/release-it-second-edition/>
