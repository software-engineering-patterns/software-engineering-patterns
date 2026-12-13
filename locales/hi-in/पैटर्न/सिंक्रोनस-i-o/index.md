---
title: सिंक्रोनस I/O
slug: सिंक्रोनस-i-o
category: anti-patterns
kind: anti-pattern
summary: एक I/O operation पूरा होने तक calling thread या event loop को अवरुद्ध करना, ताकि process इस बीच अन्य काम न कर सके।
aliases:
  - सिंक्रोनस आई/ओ
  - समकालिक आई/ओ
  - अवरोधक आई/ओ
  - सिंक-ओवर-एसिंक
  - Synchronous I/O
  - Blocking I/O
  - Sync-over-Async
tags:
  - performance
  - concurrency
  - asynchronous-programming
  - scalability
related:
  - इवेंट-लूप
  - बिज़ी-वेटिंग
  - कॉलबैक-हेल
  - थ्रेड-पूल
  - फ़्यूचर-और-प्रॉमिस
  - एसिंक्रोनस-रिक्वेस्ट-रिप्लाई
  - चैटी-i-o
  - रिएक्टर
---
# सिंक्रोनस I/O

## सारांश

Synchronous I/O का मतलब है कि एक thread, या Node.js में अकेला [event loop](https://en.wikipedia.org/wiki/Event_loop), एक disk read, एक network call, या एक database query के समाप्त होने की प्रतीक्षा करते हुए निष्क्रिय बैठा है। जब यह प्रतीक्षा करता है, यह किसी और की सेवा नहीं कर सकता। एक thread-per-request server में, यह pool समाप्त होने तक threads और memory बर्बाद करता है। एक event-loop runtime में, एक blocking call process में हर अनुरोध को जमा देती है। सुधार उन [asynchronous I/O](https://en.wikipedia.org/wiki/Asynchronous_I/O) interfaces का उपयोग करना है जो आपका platform पहले से प्रदान करता है, अंत से अंत तक।

## अन्य नाम

Microsoft का Azure प्रदर्शन antipatterns catalog इसे Synchronous I/O कहता है। developers “अवरोधक आई/ओ” (blocking I/O) भी कहते हैं, और .NET हलकों में “sync-over-async” उस रूपांतर का वर्णन करता है जहाँ कोड एक asynchronous operation के परिणाम पर अवरुद्ध होता है (उदाहरण के लिए `.Result` या `.Wait()`)। Node.js में, सबसे सामान्य रूप एक अनुरोध handler से `readFileSync` जैसे `*Sync` functions को call करना है।

## लक्षण

- **कम CPU, उच्च latency, कम throughput।** server ज़्यादातर निष्क्रिय है, फिर भी अनुरोध कतार में लगते हैं। बाधा प्रतीक्षा है, गणना नहीं।
- **thread pool भुखमरी।** thread-आधारित runtimes में, व्यस्त threads की संख्या pool सीमा तक चढ़ती है, नए अनुरोध एक thread की प्रतीक्षा करते हैं, और runtime धीरे-धीरे अधिक threads डालता है, stacks के लिए memory का उपयोग करते हुए।
- **event-loop lag।** Node.js में, event-loop देरी metrics spike करते हैं, health checks time out होते हैं, और असंबंधित अनुरोध धीमे हो जाते हैं जब भी एक अनुरोध एक बड़ी file या एक धीमे संसाधन को छूता है।
- **सबके लिए सबसे धीमी निर्भरता के अनुपात में latency।** एक अकेली धीमी call उन अनुरोधों को रोकती है जो उस निर्भरता का उपयोग भी नहीं करते।
- **code smells।** handlers में `readFileSync`, `execSync`, `pbkdf2Sync`, `zlib.gzipSync`; server कोड में `.Result`, `.Wait()`, या `Thread.sleep`; async methods के अंदर synchronous HTTP client calls।

## कारण

- **synchronous APIs लिखने में सरल हैं।** एक blocking call ऊपर से नीचे पढ़ती है; callbacks के साथ प्रारंभिक asynchronous कोड का अनुसरण करना कठिन था। आधुनिक `async`/`await` उस बहाने का अधिकांश हटा देता है।
- **scripts के लिए लिखा कोड servers में ले जाया गया।** `readFileSync` एक command-line tool में या startup पर ठीक है, और फिर एक अनुरोध handler में पुन: उपयोग हो जाता है।
- **asynchronous interfaces के बिना पुरानी libraries।** पुराने drivers या SDKs केवल blocking calls प्रदान करते हैं।
- **आंशिक migration।** एक asynchronous controller एक synchronous repository को call करता है, या एक synchronous method एक asynchronous वाले पर अवरुद्ध होता है, इसलिए लाभ खो जाता है।
- **छिपा blocking।** एक logging library जो disk पर synchronously लिखती है, एक configuration reader जो प्रति call एक file फिर से पढ़ता है, या एक CPU-भारी hashing function जो I/O जितना ही अवरुद्ध करता है।

## परिणाम

- **ख़राब scalability।** concurrency वास्तविक संसाधन क्षमता के बजाय threads द्वारा (thread-per-request servers में) या एक thread द्वारा (event-loop servers में) सीमित है। यह [C10k problem](https://en.wikipedia.org/wiki/C10k_problem) का मर्म है।
- **बर्बाद memory।** हर अवरुद्ध thread एक stack रखता है, अक्सर डिफ़ॉल्ट रूप से लगभग एक megabyte, कुछ नहीं करते हुए।
- **head-of-line blocking।** एक event loop में, एक धीमा synchronous operation process में हर अन्य अनुरोध, timer, और health check में देरी करता है।
- **व्यापक धीमापन।** callers time out और retry करते हैं, भार जोड़ते हुए, जो एक [रीट्राई स्टॉर्म](../रीट्राई-स्टॉर्म/) में झुक सकता है।
- **कुछ runtimes में deadlocks।** एक synchronization context पकड़े हुए एक asynchronous परिणाम पर अवरुद्ध होना deadlock कर सकता है, एक प्रसिद्ध .NET विफलता।

## उदाहरण

Node.js में एक दस्तावेज़ सर्विस invoice PDFs लौटाती है। यह disk से एक template पढ़ती है, render करती है, compress करती है, एक audit पंक्ति लिखती है, और एक password-शैली hash के साथ एक download token सत्यापित करती है। हर चरण synchronous API का उपयोग करता है।

```typescript
import { createServer } from "node:http";
import { readFileSync, appendFileSync } from "node:fs";
import { pbkdf2Sync, timingSafeEqual } from "node:crypto";
import { gzipSync } from "node:zlib";

declare function renderInvoice(template: Buffer, invoiceId: string): Buffer;
declare function lookupTokenRecord(invoiceId: string): { salt: string; hash: Buffer };

createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  const invoiceId = url.searchParams.get("id") ?? "";
  const token = url.searchParams.get("token") ?? "";

  // CPU-heavy, blocks the event loop for tens of milliseconds.
  const record = lookupTokenRecord(invoiceId);
  const derived = pbkdf2Sync(token, record.salt, 210_000, 32, "sha256");
  if (!timingSafeEqual(derived, record.hash)) {
    res.writeHead(403).end();
    return;
  }

  const template = readFileSync("/srv/templates/invoice.tmpl");    // disk I/O, blocks
  const pdf = renderInvoice(template, invoiceId);
  const body = gzipSync(pdf);                                       // CPU work, blocks
  appendFileSync("/var/log/invoice-downloads.log", `${new Date().toISOString()} ${invoiceId}\n`); // blocks

  res.writeHead(200, { "content-type": "application/pdf", "content-encoding": "gzip" });
  res.end(body);
}).listen(8080);
```

हल्के भार में यह तेज़ लगता है। 200 समवर्ती downloads के साथ, हर अनुरोध key derivation, disk reads, compression, और log write के लिए अकेले event loop को एक के बाद एक अवरुद्ध करता है। अनुरोध सख़्ती से क्रम में serve किए जाते हैं। p99 latency सेकंडों में चढ़ती है, readiness probe time out होता है, और orchestrator एक पूरी तरह स्वस्थ process को restart करता है।

## रीफ़ैक्टर किया गया समाधान

I/O के लिए asynchronous APIs का उपयोग करें, CPU-भारी काम को runtime के worker pool पर धकेलें, बड़े bodies को buffer करने के बजाय stream करें, और जो नहीं बदलता उसे cache करें। handler ऊपर से नीचे तक `async` है, इसलिए event loop चरणों के बीच मुक्त रहता है।

```typescript
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createWriteStream } from "node:fs";
import { pbkdf2, timingSafeEqual } from "node:crypto";
import { createGzip } from "node:zlib";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { promisify } from "node:util";

const pbkdf2Async = promisify(pbkdf2); // runs on libuv's thread pool, not the event loop

declare function renderInvoice(template: Buffer, invoiceId: string): Promise<Buffer>;
declare function lookupTokenRecord(invoiceId: string): Promise<{ salt: string; hash: Buffer }>;

// Read the template once and reuse it; it changes only on deploy.
let templatePromise: Promise<Buffer> | undefined;
const loadTemplate = () => (templatePromise ??= readFile("/srv/templates/invoice.tmpl"));

// One append stream for the process; writes are buffered and asynchronous.
const auditLog = createWriteStream("/var/log/invoice-downloads.log", { flags: "a" });

async function isTokenValid(invoiceId: string, token: string): Promise<boolean> {
  const record = await lookupTokenRecord(invoiceId);
  const derived = await pbkdf2Async(token, record.salt, 210_000, 32, "sha256");
  return timingSafeEqual(derived, record.hash);
}

createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", "http://localhost");
    const invoiceId = url.searchParams.get("id") ?? "";
    const token = url.searchParams.get("token") ?? "";

    if (!(await isTokenValid(invoiceId, token))) {
      res.writeHead(403).end();
      return;
    }

    const pdf = await renderInvoice(await loadTemplate(), invoiceId);
    auditLog.write(`${new Date().toISOString()} ${invoiceId}\n`);

    res.writeHead(200, { "content-type": "application/pdf", "content-encoding": "gzip" });
    await pipeline(Readable.from([pdf]), createGzip(), res); // compress in chunks with backpressure
  } catch (error) {
    if (!res.headersSent) res.writeHead(500).end();
    else res.destroy(error as Error);
  }
}).listen(8080);
```

मुख्य बदलाव:

- **asynchronous file और crypto APIs।** `readFile` और `pbkdf2` का callback रूप काम को libuv के thread pool को सौंपते हैं और पूरा होने पर handler को फिर से शुरू करते हैं। इस बीच event loop अन्य अनुरोधों की सेवा करता है।
- **streaming compression।** `pipeline` टुकड़ों में compress करता है और एक धीमे client से [बैकप्रेशर](../बैकप्रेशर/) का सम्मान करता है, एक synchronous call में पूरा compressed buffer बनाने के बजाय।
- **स्थिर data के प्रति-अनुरोध reads नहीं।** template एक बार load होता है, जो I/O को पूरी तरह हटा देता है ([कैशिंग का अभाव](../कैशिंग-का-अभाव/) देखें)।
- **asynchronous logging।** एक अकेली append stream background में writes को batch करती है।

क्लासिक Java servlets या ASP.NET जैसे thread-per-request runtimes में, वही सिद्धांत अलग यांत्रिकी के साथ लागू होता है: asynchronous database drivers और HTTP clients का उपयोग करें, controllers से `Task` या `CompletableFuture` लौटाएँ, और कभी एक asynchronous परिणाम पर अवरुद्ध न हों। Java के virtual threads कई workloads के लिए blocking calls को फिर से सस्ता बनाते हैं, जो समझौते को बदलता है, लेकिन synchronized खंडों या native calls के अंदर blocking अभी भी carrier threads को pin कर सकता है।

और मार्गदर्शन:

- **event-loop देरी मापें।** Node.js `perf_hooks.monitorEventLoopDelay()` उजागर करता है। जब p99 देरी कुछ दसियों milliseconds से अधिक हो तो alert करें।
- **CPU-bound काम अलग करें।** asynchronous I/O event loop पर लंबी गणनाओं में मदद नहीं करता। भारी rendering, image प्रसंस्करण, या बड़े JSON parsing के लिए worker threads या एक अलग सर्विस का उपयोग करें।
- **इसे पूरी तरह नीचे तक asynchronous बनाएँ।** एक asynchronous श्रृंखला के बीच में एक अकेली blocking call thread को बिल्कुल वैसे ही अवरुद्ध करती है।
- **polling के साथ अति-सुधार न करें।** एक blocking प्रतीक्षा को एक loop से बदलना जो एक flag जाँचता है [बिज़ी वेटिंग](../बिज़ी-वेटिंग/) है, जो threads के बजाय CPU बर्बाद करता है।
- **लंबे operations एक अलग अंतःक्रिया के हक़दार हैं।** अगर एक अनुरोध वैध रूप से मिनट लेता है, तो [एसिंक्रोनस रिक्वेस्ट-रिप्लाई](../एसिंक्रोनस-रिक्वेस्ट-रिप्लाई/) का उपयोग करें ताकि client poll करे या एक callback प्राप्त करे, एक connection खुला रखने के बजाय।

## कब उपयोग करें

इन स्थितियों में synchronous I/O सही, जानबूझकर चुनाव है:

- **स्टार्टअप और शटडाउन।** सर्वर के सुनना शुरू करने से पहले कॉन्फ़िगरेशन या प्रमाणपत्र सिंक्रोनस रूप से पढ़ना सरल और हानिरहित है।
- **कमांड-लाइन टूल और स्क्रिप्ट।** एक एकल-उपयोगकर्ता प्रोग्राम जो एक समय में एक काम करता है एसिंक्रोनस जटिलता से कुछ नहीं पाता।
- **बहुत तेज़ स्थानीय संचालन जहाँ एसिंक्रोनस ओवरहेड हावी है।** एक बैच जॉब के गर्म लूप में एक मेमोरी-समर्थित फ़ाइल सिस्टम से एक छोटी फ़ाइल पढ़ना सिंक्रोनस रूप से तेज़ हो सकता है।
- **सस्ते ब्लॉकिंग के लिए डिज़ाइन किए रनटाइम।** हल्के थ्रेड वाली भाषाएँ, जैसे गो के गोरूटीन या जावा के वर्चुअल थ्रेड, आपको ब्लॉकिंग-शैली कोड लिखने देती हैं जबकि रनटाइम पर्दे के पीछे आई/ओ को मल्टीप्लेक्स करता है।

## कब उपयोग न करें

- **event-loop servers के अनुरोध handlers में।** एक blocking call process में हर अनुरोध को रोक देती है।
- **उच्च concurrency के अंतर्गत thread-per-request servers में।** अवरुद्ध threads CPU व्यस्त होने से बहुत पहले pool को समाप्त कर देते हैं।
- **दूरस्थ सर्विसों को call करते समय।** network latency अप्रत्याशित है; इसके लिए कभी एक thread या loop को न पकड़ें।
- **एक asynchronous परिणाम पर अवरुद्ध होते समय।** sync-over-async दोनों models की लागतों को मिलाता है और deadlock कर सकता है।
- **दूसरों द्वारा उपयोग की libraries में।** library कोड caller के concurrency model को नहीं जान सकता, इसलिए इसे asynchronous interfaces उजागर करने चाहिए।

## संबंधित पैटर्न

- [इवेंट लूप](../इवेंट-लूप/): वह concurrency model जिसे synchronous I/O सबसे दृश्य रूप से तोड़ता है।
- [रिएक्टर](../रिएक्टर/): event-driven, non-blocking servers के पीछे का pattern।
- [थ्रेड पूल](../थ्रेड-पूल/): वह संसाधन जिसे blocking calls thread-आधारित servers में समाप्त करती हैं।
- [फ़्यूचर और प्रॉमिस](../फ़्यूचर-और-प्रॉमिस/): वह अमूर्तन जो `async`/`await` के साथ asynchronous कोड को पठनीय बनाता है।
- [कॉलबैक हेल](../कॉलबैक-हेल/): वह पठनीयता समस्या जिसने कभी टीमों को synchronous कोड की ओर धकेला।
- [बिज़ी वेटिंग](../बिज़ी-वेटिंग/): CPU-जलाने वाला चचेरा भाई; दोनों प्रतीक्षा करते समय संसाधन बर्बाद करते हैं।
- [एसिंक्रोनस रिक्वेस्ट-रिप्लाई](../एसिंक्रोनस-रिक्वेस्ट-रिप्लाई/): लंबे operations को अनुरोध जीवनकाल से अलग करता है।
- [चैटी I/O](../चैटी-i-o/): कई छोटी I/O calls; synchronous I/O के साथ मिलकर, हर एक अवरुद्ध करती है।

## संदर्भ और आगे पढ़ने के लिए

- Microsoft, “Synchronous I/O antipattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/synchronous-io/>
- Microsoft, “Performance antipatterns for cloud applications”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/>
- Node.js, “Overview of Blocking vs Non-Blocking”। <https://nodejs.org/en/learn/asynchronous-work/overview-of-blocking-vs-non-blocking>
- Node.js, “Don't Block the Event Loop (or the Worker Pool)”। <https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop>
- Douglas C. Schmidt, Michael Stal, Hans Rohnert, और Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000। non-blocking servers के लिए Reactor, Proactor, और संबंधित patterns का वर्णन करता है।
- Dan Kegel, “The C10K problem”, 1999 और बाद के संशोधन। <http://www.kegel.com/c10k.html>
- Wikipedia, “Asynchronous I/O”। <https://en.wikipedia.org/wiki/Asynchronous_I/O>
- Wikipedia, “Event loop”। <https://en.wikipedia.org/wiki/Event_loop>
