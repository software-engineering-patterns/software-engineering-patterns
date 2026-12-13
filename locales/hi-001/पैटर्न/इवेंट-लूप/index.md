---
title: इवेंट लूप
slug: इवेंट-लूप
category: concurrency
kind: pattern
summary: बार-बार अगले इवेंट की प्रतीक्षा करके और उसके handler को पूरा होने तक चलाकर एक thread पर कई समवर्ती गतिविधियाँ चलाएँ।
aliases:
  - इवेंट लूप
  - घटना लूप
  - संदेश लूप
  - रन लूप
  - मुख्य लूप
  - Event Loop
  - Message loop
  - Run loop
  - Main loop
tags:
  - concurrency
  - asynchronous-io
  - single-threaded
  - nodejs
related:
  - रिएक्टर
  - प्रोएक्टर
  - हाफ़-सिंक-हाफ़-एसिंक
  - थ्रेड-पूल
  - फ़्यूचर-और-प्रॉमिस
  - एक्टर-मॉडल
  - बैकप्रेशर
  - एक्टिव-ऑब्जेक्ट
---
# इवेंट लूप

## सारांश

एक इवेंट लूप एक अकेला thread है जो बार-बार कुछ होने की प्रतीक्षा करता है (एक socket पठनीय होता है, एक timer चलता है, एक उपयोगकर्ता click करता है), उस इवेंट के लिए पंजीकृत callback चुनता है, और अगला लेने से पहले उसे पूरा होने तक चलाता है। क्योंकि एक समय में केवल एक callback चलता है, handlers कभी साझा memory के लिए एक-दूसरे से race नहीं करते, और हज़ारों धीमे ऑपरेशन हज़ारों threads के बिना in flight हो सकते हैं।

## अन्य नाम

संदेश लूप या संदेश पंप (विंडोज़ जीयूआई प्रोग्रामिंग में), रन लूप (ऐपल प्लेटफ़ॉर्म पर), मुख्य लूप (जीलिब और गेम इंजनों में), और इवेंट डिस्पैचर।

## उद्देश्य

हर गतिविधि को छोटे, non-blocking चरणों के एक क्रम में बदलकर, जो उनका इनपुट तैयार होने पर schedule होते हैं, एक thread पर बड़ी संख्या में समवर्ती, अधिकतर प्रतीक्षा करती गतिविधियों को संभालें।

## समस्या

मान लीजिए आप एक ऑनलाइन स्टोर के लिए एक API gateway चलाते हैं। हर request back-end सर्विसों को तीन कॉल करता है और अपने जीवन का 95 प्रतिशत नेटवर्क पर प्रतीक्षा में बिताता है। प्रति request एक ऑपरेटिंग सिस्टम thread के साथ, 10,000 समवर्ती ख़रीदारों का मतलब 10,000 threads है, हर एक का अपना stack (अक्सर डिफ़ॉल्ट रूप से 1 MB आरक्षित), हर एक को kernel द्वारा schedule किए जाने की ज़रूरत। memory ख़त्म होती है, context switching CPU खा जाता है, और साझा स्थिति के हर टुकड़े, जैसे एक cache या एक connection pool, को locks चाहिए। यह “C10K समस्या” है जिसे डैन केगल ने 1999 में वर्णित किया।

threads ज़्यादातर समय कुछ नहीं कर रहे। वे केवल यह याद रखने के लिए मौजूद हैं कि प्रतीक्षा शुरू करते समय हर request कहाँ था। अगर आप उस “मैं कहाँ था” को एक पूरे thread stack के बजाय एक छोटे object में संग्रहीत कर सकें, और एक thread को तब प्रतिक्रिया करने दें जब 10,000 प्रतीक्षाओं में से कोई भी पूरी हो, तो आपको कहीं कम memory और कोई lock नहीं चाहिए होगा।

## संदर्भ और प्रभावी कारक

- **अधिकांश काम प्रतीक्षा है।** नेटवर्क सर्विसें, उपयोगकर्ता इंटरफ़ेस, और file servers गणना की तुलना में इनपुट और आउटपुट (I/O) पर प्रतीक्षा में कहीं अधिक समय बिताते हैं।
- **threads महँगे हैं।** हर एक की लागत stack memory, kernel लेखा-जोखा, और context switches है, और आप जितने बना सकते हैं उनकी संख्या सीमित है।
- **साझा स्थिति की रक्षा कठिन है।** preemptive threads कहीं भी interleave कर सकते हैं, इसलिए हर साझा चर को समकालन चाहिए और हर lock [deadlock](https://en.wikipedia.org/wiki/Deadlock) को आमंत्रित करता है।
- **ऑपरेटिंग सिस्टम तत्परता सूचना देते हैं।** `epoll`, `kqueue`, और I/O completion ports जैसे कॉल एक thread को एक साथ हज़ारों स्रोतों पर प्रतीक्षा करने देते हैं।
- **latency सबके लिए कम रहनी चाहिए।** एक धीमा handler thread साझा करने वाली हर दूसरी गतिविधि को देर कराता है।
- **कोड पठनीय रहना चाहिए।** लॉजिक को callbacks में बाँटना उसे बिखेरता है; promises और `async`/`await` उसे वापस एक साथ रखने के लिए मौजूद हैं।

## समाधान

एक thread को निम्नलिखित चरणों वाले एक लूप को समर्पित करें:

1. पहले से तैयार कोई भी tasks चलाएँ, एक बार में एक, हर एक को पूरा होने तक।
2. अगर कुछ तैयार नहीं है, तो गणना करें कि अगला timer कितनी देर में देय है।
3. event demultiplexer (उदाहरण के लिए `epoll_wait`) में अधिकतम उतनी देर रुकें, I/O तत्परता या पूर्णता की प्रतीक्षा करते हुए।
4. आए हर इवेंट को उसके लिए पंजीकृत callback खोजकर एक तैयार task में बदलें।
5. तब तक दोहराएँ जब तक कोई लंबित timers, कोई खुले I/O स्रोत, और कोई पंक्तिबद्ध tasks न हों।

प्रतिभागी हैं:

- **इवेंट स्रोत**: sockets, files, timers, signals, उपयोगकर्ता इनपुट, और दूसरे threads से भेजे संदेश।
- **इवेंट demultiplexer**: वह ऑपरेटिंग सिस्टम सुविधा जो एक साथ कई स्रोतों पर प्रतीक्षा करती है और बताती है कि कौन से तैयार हैं।
- **Task कतारें**: चलने के लिए तैयार callbacks की क्रमबद्ध सूचियाँ। वास्तविक loops में अक्सर प्राथमिकताओं के साथ कई होती हैं। JavaScript हर task के बाद, अगला लेने से पहले, सभी पंक्तिबद्ध microtasks (promise continuations) चलाता है।
- **Timer भंडार**: आमतौर पर देय समय से क्रमबद्ध एक min-heap।
- **Handlers**: छोटे, non-blocking callbacks। एक handler जिसे प्रतीक्षा करनी है एक नया callback पंजीकृत करता है (या `await` करता है, जो वही करता है) और लौटता है।

स्वर्णिम नियम सीधे निकलता है: लूप को कभी न रोकें। एक handler जो 200 milliseconds तक गणना करता है, या एक synchronous file read करता है, उतनी देर तक हर दूसरी गतिविधि को रोकता है।

इवेंट लूप कई catalog पैटर्नों के नीचे का scheduling केंद्र है। [रिएक्टर](../रिएक्टर/) पैटर्न वर्णन करता है कि एक लूप तत्परता इवेंट्स को कैसे demultiplex करता है और उन्हें पंजीकृत handlers को भेजता है; [प्रोएक्टर](../प्रोएक्टर/) पैटर्न उस variant का वर्णन करता है जहाँ ऑपरेटिंग सिस्टम I/O करता है और लूप पूर्णता इवेंट्स भेजता है। इवेंट लूप स्वयं व्यापक विचार है: एक thread, एक कतार, पूरा-होने-तक-चलाएँ, इवेंट स्रोत चाहे जो हों।

## संरचना

```mermaid
flowchart TD
    Start([loop start]) --> Ready{tasks ready?}
    Ready -- yes --> Run[run next task to completion]
    Run --> Micro[drain microtask queue]
    Micro --> Ready
    Ready -- no --> Alive{timers, I/O, or tasks pending?}
    Alive -- no --> Exit([exit])
    Alive -- yes --> Wait[block in demultiplexer until next timer or I/O event]
    Wait --> Enqueue[expired timers and I/O callbacks become ready tasks]
    Enqueue --> Ready
```

लूप दो मोड के बीच बारी-बारी से चलता है। जब काम तैयार है, तो यह tasks एक के बाद एक चलाता है, हर एक के बाद microtask कतार ख़ाली करते हुए। जब कुछ तैयार नहीं है, तो यह demultiplexer के अंदर सोता है, या तो इसलिए जागता है कि I/O आया या इसलिए कि सबसे जल्दी timer देय है। हर जागना इवेंट्स को तैयार tasks में बदलता है, और चक्र जारी रहता है। लूप केवल तब बाहर निकलता है जब कुछ भी कभी दूसरा इवेंट उत्पन्न नहीं कर सकता।

## उदाहरण

पहला उदाहरण आभासी समय के साथ एक छोटा, नियतात्मक इवेंट लूप है। इसमें कोई वास्तविक I/O नहीं है, जो इसे scheduling लॉजिक के tests में उपयोगी बनाता है, और यह हर चलता हिस्सा दिखाता है: एक तैयार कतार, एक timer heap, पूरा-होने-तक-चलाएँ, और “अगले timer तक सोएँ” चरण।

```typescript
type Task = () => void;

interface Timer {
  dueAt: number;
  task: Task;
  canceled: boolean;
}

export class VirtualEventLoop {
  private readonly ready: Task[] = [];
  private readonly timers: Timer[] = []; // kept sorted; fine for tests, use a heap in production
  private clock = 0;

  now(): number {
    return this.clock;
  }

  post(task: Task): void {
    this.ready.push(task);
  }

  setTimeout(task: Task, delayMs: number): () => void {
    const timer: Timer = { dueAt: this.clock + Math.max(0, delayMs), task, canceled: false };
    // Insert after timers with the same due time, so equal timers fire in FIFO order.
    const index = this.timers.findIndex((t) => t.dueAt > timer.dueAt);
    this.timers.splice(index === -1 ? this.timers.length : index, 0, timer);
    return () => { timer.canceled = true; };
  }

  run(): void {
    for (;;) {
      while (this.ready.length > 0) {
        const task = this.ready.shift()!;
        try {
          task(); // run to completion; nothing else interleaves
        } catch (error) {
          console.error("unhandled error in task", error);
        }
      }
      const next = this.timers.shift();
      if (!next) return; // nothing can produce more work
      if (next.canceled) continue;
      this.clock = next.dueAt; // "sleep" until the earliest timer
      this.ready.push(next.task);
    }
  }
}

// Usage: a reservation hold that expires unless payment arrives first.
const loop = new VirtualEventLoop();
const holds = new Map<string, () => void>();

function holdSeat(seatId: string): void {
  const cancel = loop.setTimeout(() => {
    holds.delete(seatId);
    console.log(`${loop.now()} ms: hold on ${seatId} expired`);
  }, 15 * 60_000);
  holds.set(seatId, cancel);
}

function paymentReceived(seatId: string): void {
  holds.get(seatId)?.();
  holds.delete(seatId);
  console.log(`${loop.now()} ms: ${seatId} paid`);
}

loop.post(() => holdSeat("12A"));
loop.post(() => holdSeat("12B"));
loop.setTimeout(() => paymentReceived("12A"), 4 * 60_000);
loop.run();
// 240000 ms: 12A paid
// 900000 ms: hold on 12B expired
```

ध्यान दें कि `holds` बिना locks के एक सादा `Map` है। हर task अकेला चलता है, इसलिए `paymentReceived` में पढ़ें-फिर-हटाएँ बाधित नहीं हो सकता।

दूसरा उदाहरण रोज़मर्रा का Node.js कोड है जो लूप का सम्मान करता है। एक बड़े catalog का मूल्य निर्धारण CPU काम है, इसलिए फ़ंक्शन टुकड़ों के बीच लूप को नियंत्रण वापस सौंपता है, health checks और दूसरे requests को गुज़रने देते हुए। एक देरी histogram बताता है कि tasks ने लूप के लिए कितनी देर प्रतीक्षा की, यह कि नियम तोड़ा जा रहा है या नहीं इसका सबसे अच्छा एकल माप।

```typescript
import { setImmediate as yieldToLoop } from "node:timers/promises";
import { monitorEventLoopDelay } from "node:perf_hooks";

interface Product { sku: string; baseCents: number; category: string }
interface PriceRule { category: string; multiplier: number }

export async function repriceCatalog(
  products: readonly Product[],
  rules: readonly PriceRule[],
  signal?: AbortSignal,
): Promise<Map<string, number>> {
  const bySku = new Map<string, number>();
  const multiplier = new Map(rules.map((r) => [r.category, r.multiplier]));
  const chunkSize = 5_000;

  for (let start = 0; start < products.length; start += chunkSize) {
    signal?.throwIfAborted();
    for (const p of products.slice(start, start + chunkSize)) {
      bySku.set(p.sku, Math.round(p.baseCents * (multiplier.get(p.category) ?? 1)));
    }
    await yieldToLoop(); // let queued I/O callbacks run before the next chunk
  }
  return bySku;
}

const lag = monitorEventLoopDelay({ resolution: 20 });
lag.enable();
setInterval(() => {
  const p99Ms = lag.percentile(99) / 1e6;
  if (p99Ms > 100) console.warn(`event loop p99 delay ${p99Ms.toFixed(1)} ms`);
  lag.reset();
}, 10_000).unref();
```

## कब उपयोग करें

- servers जिनके requests अधिकतर नेटवर्क, डेटाबेसों, या दूसरी सर्विसों पर प्रतीक्षा करते हैं: API gateways, proxies, chat और सूचना servers।
- उपयोगकर्ता इंटरफ़ेस, जहाँ एक thread को widgets का स्वामी होना और इनपुट, timers, और repaint requests पर प्रतिक्रिया करनी होगी।
- programs जिन्हें कई समवर्ती timers, connections, या subscriptions चाहिए लेकिन कम समानांतर गणना।
- कोड जो सरल साझा स्थिति से लाभ लेता है: बिना locks के caches, in-memory session tables, और counters।
- embedded और संसाधन-सीमित सिस्टम जहाँ threads दुर्लभ या अनुपलब्ध हैं।

## कब उपयोग न करें

- image प्रसंस्करण, संपीड़न, या बड़ी रिपोर्ट निर्माण जैसा CPU-भारी काम। इसे एक [थ्रेड पूल](../थ्रेड-पूल/) या worker प्रक्रियाओं में ले जाएँ, और लूप को केवल समन्वय करने दें।
- codebases जो blocking libraries पर निर्भर करते हैं, जैसे एक synchronous डेटाबेस driver। एक blocking कॉल पूरे लूप को जमा देता है। [हाफ़-सिंक/हाफ़-एसिंक](../हाफ़-सिंक-हाफ़-एसिंक/) पैटर्न दोनों दुनियाओं को जोड़ता है।
- कार्यभार जिन्हें एक प्रक्रिया में कई cores चाहिए और बहुत स्थिति साझा करते हैं। एक अकेला लूप एक core उपयोग करता है; scale out का मतलब कई प्रक्रियाएँ या loops है, हर एक की अपनी स्थिति के साथ।
- प्रति task कठोर latency गारंटियाँ। एक पूरा-होने-तक-चलाएँ scheduler एक लंबे handler को preempt नहीं कर सकता।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कम memory के साथ दसियों हज़ार समवर्ती प्रतीक्षाएँ संभालता है | एक blocking या धीमा handler सब कुछ रोकता है |
| एक ही लूप पर handlers के बीच कोई data races नहीं | प्रति लूप एक core उपयोग करता है; समानांतरता को अधिक प्रक्रियाएँ या workers चाहिए |
| एक लूप के भीतर पूर्वानुमेय क्रम तर्क और testing आसान बनाता है | लॉजिक हर प्रतीक्षा बिंदु पर बँटता है, `async`/`await` के साथ भी |
| कोई locks नहीं, इसलिए कोई lock-जनित deadlocks नहीं | invariants अभी भी `await` बिंदुओं के पार टूट सकते हैं |
| एक नई समवर्ती गतिविधि बनाना बहुत सस्ता | असीमित कतारें memory ख़त्म होने तक अधिभार छिपाती हैं |

केंद्रीय तनाव सरलता और अलगाव के बीच है। एक इवेंट लूप आपको threads के बिना समवर्तिता देता है, जो bugs के एक पूरे वर्ग को हटाता है, लेकिन हर गतिविधि एक भाग्य साझा करती है: सबसे धीमा handler सबके लिए latency तय करता है। आप लाभ केवल अनुशासन से रखते हैं: छोटे handlers, हर जगह non-blocking APIs, CPU काम अलग भेजा गया, और production में लूप देरी मापी गई। यह भी याद रखें कि “single-threaded” का मतलब “awaits के पार परमाणु” नहीं है। एक शेष जाँच, एक `await`, और फिर एक debit अभी भी दूसरे request के debit के साथ interleave कर सकते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **लूप देरी मापें।** Node का `monitorEventLoopDelay` और browser long-task observers बताते हैं कि handlers कब बहुत लंबे चलते हैं। औसतों पर नहीं, उच्च percentiles पर alert करें।
- **अपने microtasks जानें।** JavaScript में, promise callbacks अगले timer या I/O callback से पहले चलते हैं। resolved promises की एक recursive श्रृंखला I/O को वैसे ही भूखा रख सकती है जैसे एक व्यस्त लूप।
- **कतारों को सीमित करें।** एक इवेंट लूप काम को उससे तेज़ स्वीकार करता है जितना वह पूरा कर सकता है अगर कुछ पीछे न धकेले। [बैकप्रेशर](../बैकप्रेशर/) लागू करें, उदाहरण के लिए एक socket से reads को तब तक रोककर जब तक writable पक्ष ख़ाली न हो।
- **अलग भेजें, फिर फिर से जुड़ें।** CPU काम को worker threads पर भेजें और परिणाम को एक इवेंट के रूप में वापस भेजें। यह लूप की सीमा पर [एक्टिव ऑब्जेक्ट](../एक्टिव-ऑब्जेक्ट/) विचार है।
- **प्रति core एक लूप।** एक load balancer के पीछे प्रति core एक प्रक्रिया चलाएँ, या एक runtime उपयोग करें जो कई loops चलाता है, हर एक अपनी स्थिति का स्वामी।
- **आभासी समय के साथ टेस्ट करें।** पहले उदाहरण जैसा एक नियतात्मक लूप, या आपके test runner में नकली timers, timeout लॉजिक को सोए बिना परीक्षण योग्य बनाते हैं।

## ज्ञात उपयोग

- नोड.जेएस libuv द्वारा दिए गए एक इवेंट लूप पर JavaScript चलाता है, जो `epoll`, `kqueue`, और I/O completion ports को लपेटता है।
- वेब browsers हर पृष्ठ के JavaScript को HTML Living Standard द्वारा परिभाषित एक इवेंट लूप पर चलाते हैं, task और microtask कतारों के साथ।
- पाइथन का `asyncio`, Rust का Tokio runtime, और Java में Netty अपना asynchronous I/O इवेंट loops पर बनाते हैं।
- एनजिंक्स और रेडिस प्रति worker single-threaded इवेंट loops से कई clients को सेवा देते हैं।
- डेस्कटॉप toolkits run loops उपयोग करते हैं: Win32 message loop, Cocoa का `NSRunLoop`, और GTK द्वारा उपयोग किया जाने वाला GLib main loop।

## संबंधित पैटर्न

- [रिएक्टर](../रिएक्टर/): तत्परता इवेंट्स को demultiplex करने और उन्हें handlers को भेजने का विशिष्ट डिज़ाइन; एक इवेंट लूप के अंदर सामान्य engine।
- [प्रोएक्टर](../प्रोएक्टर/): उन ऑपरेशनों के लिए पूर्णता इवेंट्स भेजता है जो ऑपरेटिंग सिस्टम ने asynchronously किए।
- [हाफ़-सिंक/हाफ़-एसिंक](../हाफ़-सिंक-हाफ़-एसिंक/): एक इवेंट लूप को blocking workers के एक pool के साथ जोड़ता है।
- [थ्रेड पूल](../थ्रेड-पूल/): जहाँ CPU-भारी या blocking काम जाता है ताकि लूप उत्तरदायी रहे।
- [फ़्यूचर और प्रॉमिस](../फ़्यूचर-और-प्रॉमिस/): वह abstraction जो लूप-चालित कोड को पठनीय बनाता है।
- [एक्टर मॉडल](../एक्टर-मॉडल/): हर actor अपना mailbox एक बार में एक संदेश संसाधित करता है, जो प्रति actor एक छोटा इवेंट लूप है।
- [बैकप्रेशर](../बैकप्रेशर/): भार के तहत लूप की कतारों को सीमित रखता है।

## संदर्भ और आगे पढ़ने के लिए

- Wikipedia, “Event loop”। <https://en.wikipedia.org/wiki/Event_loop>
- Node.js दस्तावेज़ीकरण, “The Node.js Event Loop”। <https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick>
- libuv दस्तावेज़ीकरण, “Design overview”। <https://docs.libuv.org/en/v1.x/design.html>
- WHATWG, HTML Living Standard, “Web application APIs” में “Event loops”। <https://html.spec.whatwg.org/multipage/webappapis.html>
- MDN Web Docs, “JavaScript execution model”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Execution_model>
- Dan Kegel, “The C10K problem”। <http://www.kegel.com/c10k.html>
- Douglas C. Schmidt, Michael Stal, Hans Rohnert, और Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000। Reactor, Proactor, और Half-Sync/Half-Async को शामिल करती है।
- John Ousterhout, “Why Threads Are A Bad Idea (for most purposes)”, आमंत्रित व्याख्यान, USENIX Annual Technical Conference, 1996।
