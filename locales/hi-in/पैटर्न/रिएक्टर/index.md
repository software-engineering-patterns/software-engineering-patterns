---
title: रिएक्टर
slug: रिएक्टर
category: concurrency
kind: pattern
summary: एक synchronous demultiplexer से कई इवेंट स्रोतों की प्रतीक्षा करें, और हर तैयार इवेंट को उसके लिए पंजीकृत handler पर भेजें, सब एक अकेले thread पर।
aliases:
  - रिएक्टर
  - प्रतिक्रियाकर्ता
  - डिस्पैचर
  - नोटिफ़ायर
  - Reactor
  - Dispatcher
  - Notifier
tags:
  - concurrency
  - event-driven
  - posa2
  - networking
  - io
related:
  - प्रोएक्टर
  - एक्सेप्टर-कनेक्टर
  - इवेंट-लूप
  - हाफ़-सिंक-हाफ़-एसिंक
  - लीडर-फ़ॉलोअर
  - ऑब्ज़र्वर
  - कमांड
---
# रिएक्टर

## सारांश

एक रिएक्टर एक thread को कई connections की सेवा करने देता है। application कोड हर उस स्रोत के लिए एक इवेंट handler पंजीकृत करता है जिसकी उसे परवाह है (एक सुनने वाला socket, एक client connection, एक timer)। रिएक्टर एक अकेली operating system कॉल का उपयोग करके उनमें से किसी के भी तैयार होने की प्रतीक्षा करता है, फिर मेल खाने वाले handler को कॉल करता है, जो थोड़ा non-blocking काम करके लौटता है। लूप दोहराता है, इसलिए प्रति client एक thread के बिना कई clients की समवर्ती रूप से सेवा होती है।

## अन्य नाम

डिस्पैचर (Dispatcher) और नोटिफ़ायर (Notifier), दोनों POSA2 में सूचीबद्ध। रोज़मर्रा की बोलचाल में, लोग अक्सर बस “event loop” कहते हैं, हालाँकि एक [event loop](https://en.wikipedia.org/wiki/Event_loop) व्यापक तंत्र है और रिएक्टर उसे संरचित करने का एक विशिष्ट तरीक़ा है।

## उद्देश्य

एक इवेंट-चालित application को एक या अधिक clients से उसे दिए गए सर्विस requests को demultiplex और dispatch करने दें, कई handles पर एक साथ तत्परता की प्रतीक्षा करके और हर तैयार handle के लिए पंजीकृत handler को invoke करके।

## समस्या

एक warehouse कुछ सौ handheld scanners चलाता है। हर एक एक stock-lookup सर्विस से एक TCP connection खुला रखता है और छोटे text commands भेजता है: `STOCK SKU-1042`, `LOC SKU-1042`, `PING`। अधिकांश समय एक connection निष्क्रिय होता है; एक picker हर कुछ सेकंड में एक item scan करता है।

पहले version ने प्रति connection एक thread बनाया, और हर thread `read` पर रुका। तीन सौ scanners के साथ इसका मतलब तीन सौ threads था, हर एक का अपना stack, अधिकतर सोए हुए, और एक scheduler लगातार उनके बीच बदलता। इससे भी बुरा, lookup तालिका साझा थी, इसलिए हर lookup एक lock लेता था। जब warehouse ने एक दूसरी पाली और अधिक devices जोड़े, तो memory उपयोग और lock विवाद connection गिनती के साथ चढ़े भले ही वास्तविक काम छोटा रहा।

प्रति request काम CPU के microseconds है; महँगा हिस्सा प्रतीक्षा है। आप कुछ ऐसा चाहते हैं जो सभी तीन सौ connections की एक साथ प्रतीक्षा कर सके, देखे कि किसके पास डेटा है, और केवल उसका कोड चलाए, हर एक को एक thread समर्पित किए बिना।

## संदर्भ और प्रभावी कारक

- **कई connections, हर एक पर थोड़ा काम।** अधिकांश connections अधिकांश समय निष्क्रिय होते हैं, इसलिए प्रति connection एक रुका thread अधिकतर बर्बाद memory है।
- **operating system एक साथ कई handles पर प्रतीक्षा कर सकता है।** [select](https://en.wikipedia.org/wiki/Select_(Unix)), [epoll](https://en.wikipedia.org/wiki/Epoll), और [kqueue](https://en.wikipedia.org/wiki/Kqueue) जैसी कॉलें रिपोर्ट करती हैं कि कई descriptors में से कौन से तैयार हैं।
- **application कोड को उस निम्न-स्तरीय API पर निर्भर नहीं होना चाहिए।** सर्विसों को “एक पंक्ति आई” या “एक client जुड़ा” के handlers के रूप में लिखा जाना चाहिए, और जोड़ना और हटाना आसान होना चाहिए।
- **single-threaded कोड को सही करना आसान है।** अगर सभी handlers एक thread पर चलते हैं, तो साझा स्थिति को locks की ज़रूरत नहीं।
- **एक धीमा handler सबको रोकता है।** रिएक्टर thread पर जो कुछ भी चलता है उसे छोटा होना चाहिए और कभी रुकना नहीं चाहिए।

## समाधान

सामान्य प्रतीक्षा और भेजने वाले तंत्र को application के इवेंट संचालन से अलग करें।

प्रतिभागी हैं:

- **Handles**: operating system संसाधन जो इवेंट उत्पन्न कर सकते हैं, जैसे sockets, pipes, और timers।
- **Synchronous इवेंट demultiplexer**: वह OS कॉल जो एक या अधिक handles के तैयार होने तक रुकती है (`select`, `poll`, `epoll_wait`, `kevent`)। यह तत्परता रिपोर्ट करती है, जिसका अर्थ है “एक read अब नहीं रुकेगा”, पूरा काम नहीं।
- **इवेंट handler interface**: `handleInput` जैसे एक hook method वाला एक अनुबंध जिसे रिएक्टर तब कॉल करता है जब handler का handle तैयार हो।
- **ठोस इवेंट handlers**: application सर्विसें। एक acceptor handler नए connections स्वीकार करता है और हर एक के लिए एक handler पंजीकृत करता है; एक connection handler एक command पढ़ता है और एक उत्तर लिखता है।
- **रिएक्टर** (श्मिट के मूल शोध-पत्र में initiation dispatcher कहा गया): पंजीकृत handlers की तालिका रखता है, event loop चलाता है, demultiplexer को कॉल करता है, और हर तैयार handle को उसके handler पर भेजता है।

यह I/O पर लागू [inversion of control](https://en.wikipedia.org/wiki/Inversion_of_control) है: application `read` कॉल करके प्रतीक्षा नहीं करता; रिएक्टर application को तब कॉल करता है जब पढ़ना प्रतीक्षा नहीं करेगा।

## संरचना

```mermaid
sequenceDiagram
    participant App as Main program
    participant R as Reactor
    participant D as Demultiplexer (epoll)
    participant A as Acceptor handler
    participant H as Connection handler
    App->>R: register(acceptor, listening socket)
    App->>R: run()
    loop event loop
        R->>D: wait for ready handles
        D-->>R: listening socket ready
        R->>A: handleInput()
        A->>R: register(new connection handler)
        R->>D: wait for ready handles
        D-->>R: client socket ready
        R->>H: handleInput()
        H-->>R: return quickly
    end
```

मुख्य program acceptor पंजीकृत करता है और लूप शुरू करता है। रिएक्टर demultiplexer से पूछता है कि कौन से handles तैयार हैं। जब सुनने वाला socket तैयार होता है, तो acceptor client स्वीकार करता है और उसके लिए एक connection handler पंजीकृत करता है। जब एक client socket तैयार होता है, तो उसका handler जो उपलब्ध है पढ़ता है, पूरे commands संसाधित करता है, उत्तर लिखता है, और लौटता है। सब कुछ एक thread पर होता है, एक समय में एक handler।

## उदाहरण

Node.js पहले से एक रिएक्टर है: libuv demultiplexer चलाता है, और हर `'data'` या `'connection'` listener एक ठोस इवेंट handler है। प्रतिभागियों को स्पष्ट रूप से दिखाने के लिए, यह उदाहरण Node की तत्परता सूचनाओं के ऊपर एक application-स्तरीय रिएक्टर बनाता है। demultiplexer paused mode में sockets से “तैयार” संकेत एकत्र करता है, रिएक्टर उन्हें भेजता है, और handlers केवल वही पढ़ते हैं जो पहले से buffered है, इसलिए उनमें से कोई कभी प्रतीक्षा नहीं करता।

```typescript
import { createServer, type Server, type Socket } from "node:net";

type Handle = number;

interface EventHandler {
  readonly handle: Handle;
  handleInput(): void;
  handleClose(): void;
}

type Readiness = { handle: Handle; kind: "input" | "close" };

// The synchronous event demultiplexer: blocks (asynchronously) until something is ready.
class SocketDemultiplexer {
  private ready: Readiness[] = [];
  private wake: (() => void) | undefined;

  watchSocket(handle: Handle, socket: Socket): void {
    socket.pause();
    socket.on("readable", () => this.signal({ handle, kind: "input" }));
    socket.on("close", () => this.signal({ handle, kind: "close" }));
  }

  watchListener(handle: Handle, server: Server, pending: Socket[]): void {
    server.on("connection", (socket) => {
      pending.push(socket);
      this.signal({ handle, kind: "input" });
    });
  }

  async waitForEvents(): Promise<Readiness[]> {
    if (this.ready.length === 0) await new Promise<void>((resolve) => (this.wake = resolve));
    return this.ready.splice(0);
  }

  private signal(event: Readiness): void {
    this.ready.push(event);
    this.wake?.();
    this.wake = undefined;
  }
}

export class Reactor {
  private readonly handlers = new Map<Handle, EventHandler>();
  private nextHandle = 1;
  private running = false;

  constructor(readonly demux = new SocketDemultiplexer()) {}

  allocateHandle(): Handle {
    return this.nextHandle++;
  }

  register(handler: EventHandler): void {
    this.handlers.set(handler.handle, handler);
  }

  remove(handle: Handle): void {
    this.handlers.delete(handle);
  }

  async run(): Promise<void> {
    this.running = true;
    while (this.running) {
      for (const { handle, kind } of await this.demux.waitForEvents()) {
        const handler = this.handlers.get(handle);
        if (!handler) continue; // removed earlier in this batch
        try {
          if (kind === "input") handler.handleInput();
          else handler.handleClose();
        } catch (error) {
          console.error(`handler ${handle} failed`, error);
          this.remove(handle);
        }
      }
    }
  }

  stop(): void {
    this.running = false;
  }
}
```

अब ठोस handlers। acceptor नए connections को पंजीकृत connection handlers में बदलता है। connection handler जो भी bytes buffered हैं उनसे newline-सीमांकित commands parse करता है, और अधूरी पंक्तियाँ अगली बार के लिए रखता है।

```typescript
class StockLookupHandler implements EventHandler {
  private partial = "";

  constructor(
    readonly handle: Handle,
    private readonly socket: Socket,
    private readonly reactor: Reactor,
    private readonly stock: ReadonlyMap<string, { onHand: number; bin: string }>,
  ) {}

  handleInput(): void {
    let chunk: Buffer | null;
    while ((chunk = this.socket.read() as Buffer | null) !== null) {
      this.partial += chunk.toString("utf8");
    }
    const lines = this.partial.split("\n");
    this.partial = lines.pop() ?? "";
    for (const line of lines) this.socket.write(this.reply(line.trim()) + "\n");
  }

  handleClose(): void {
    this.reactor.remove(this.handle);
  }

  private reply(command: string): string {
    const [verb, sku] = command.split(/\s+/);
    if (verb === "PING") return "PONG";
    const item = sku ? this.stock.get(sku) : undefined;
    if (!item) return `ERR unknown sku ${sku ?? ""}`.trim();
    if (verb === "STOCK") return `OK ${sku} ${item.onHand}`;
    if (verb === "LOC") return `OK ${sku} ${item.bin}`;
    return `ERR unknown command ${verb}`;
  }
}

class Acceptor implements EventHandler {
  private readonly pending: Socket[] = [];

  constructor(
    readonly handle: Handle,
    server: Server,
    private readonly reactor: Reactor,
    private readonly stock: ReadonlyMap<string, { onHand: number; bin: string }>,
  ) {
    reactor.demux.watchListener(handle, server, this.pending);
  }

  handleInput(): void {
    for (const socket of this.pending.splice(0)) {
      const handle = this.reactor.allocateHandle();
      this.reactor.demux.watchSocket(handle, socket);
      this.reactor.register(new StockLookupHandler(handle, socket, this.reactor, this.stock));
    }
  }

  handleClose(): void {
    this.reactor.remove(this.handle);
  }
}
```

इसे जोड़ना:

```typescript
const stock = new Map([
  ["SKU-1042", { onHand: 37, bin: "A-03-2" }],
  ["SKU-2210", { onHand: 0, bin: "C-11-4" }],
]);

const reactor = new Reactor();
const server = createServer({ pauseOnConnect: true }).listen(7070);
reactor.register(new Acceptor(reactor.allocateHandle(), server, reactor, stock));

process.on("SIGTERM", () => {
  reactor.stop();
  server.close();
});

await reactor.run();
```

ध्यान दें कि stock map हर connection द्वारा बिना lock के साझा है, क्योंकि हर handler रिएक्टर के thread पर चलता है, एक समय में एक। यह भी ध्यान दें कि handlers को क्या नहीं करना चाहिए: `handleInput` के अंदर एक synchronous फ़ाइल read, एक धीमा regular expression, या एक व्यस्त लूप warehouse के हर scanner को जमा देगा।

## कब उपयोग करें

- एक सर्वर कई connections संभालता है जो अधिकांश समय निष्क्रिय होते हैं, और प्रति इवेंट काम छोटा है।
- आप प्रति connection एक thread की memory और scheduling लागत से बचना चाहते हैं, [C10k समस्या](https://en.wikipedia.org/wiki/C10k_problem) की भावना में।
- आप चाहते हैं कि handlers सबको एक thread पर चलाकर बिना locks के स्थिति साझा करें।
- operating system एक कुशल तत्परता API (`epoll`, `kqueue`) और non-blocking sockets देता है।
- आपको handlers पंजीकृत करके और हटाकर runtime पर सर्विसें जोड़नी, हटानी, और बदलनी हैं।

## कब उपयोग न करें

- handlers को लंबी गणनाएँ करनी हैं या blocking libraries को कॉल करना है। उस काम को [हाफ़-सिंक/हाफ़-एसिंक](../हाफ़-सिंक-हाफ़-एसिंक/) से रिएक्टर thread से हटाएँ, वरना पूरा सर्वर रुक जाता है।
- operating system कुशल पूर्णता-आधारित I/O देता है, जैसा Windows I/O completion ports के साथ करता है। एक [प्रोएक्टर](../प्रोएक्टर/) तत्परता की नकल करने के बजाय सीधे उस मॉडल में फ़िट होता है।
- आपको request प्रसंस्करण के लिए हर core उपयोग करना है। एक अकेला रिएक्टर एक उपयोग करता है; प्रति core एक रिएक्टर चलाएँ, या [लीडर/फ़ॉलोअर](../लीडर-फ़ॉलोअर/) से कई threads को एक साझा करने दें।
- connections की संख्या छोटी है और हर एक भारी, क्रमिक काम करता है। प्रति connection एक thread लिखना और debug करना सरल है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| एक thread हज़ारों अधिकतर निष्क्रिय connections की सेवा करता है | कोई भी धीमा या blocking handler हर connection को रोकता है |
| handlers के बीच साझा स्थिति के लिए कोई locks आवश्यक नहीं | एक core उपयोग करता है जब तक आप कई रिएक्टर न चलाएँ |
| सामान्य भेजने और application सर्विसों के बीच साफ़ अलगाव | handlers को non-blocking state machines के रूप में लिखा जाना चाहिए जो अधूरा इनपुट रखें |
| handlers runtime पर पंजीकृत और हटाए जा सकते हैं | नियंत्रण प्रवाह उलटा है और एक debugger में पालन करना कठिन है |
| अनुमानित, कम प्रति-इवेंट ओवरहेड | निष्पक्षता handlers के प्रति कॉल सीमित काम करने पर निर्भर करती है |

केंद्रीय तनाव scalability और उसके द्वारा माँगे अनुशासन के बीच है। रिएक्टर scale करता है क्योंकि वह कभी किसी एक client पर प्रतीक्षा नहीं करता, और यह तभी तक सही रहता है जब तक कोई handler भी कभी प्रतीक्षा न करे। एक handler के अंदर हर library कॉल को छिपे blocking के लिए जाँचना होगा। जब वह अनुशासन कुछ काम के लिए बहुत महँगा हो, तो नियम ढीला करने के बजाय उस काम को एक अलग परत पर धकेलें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **socket के रुकने तक पढ़ें, फिर लौटें।** edge-triggered demultiplexers (`EPOLLET`) के साथ, जल्दी रुकने का मतलब है कि आपको फिर से सूचित नहीं किया जा सकता। उदाहरण `socket.read()` को तब तक ख़ाली करता है जब तक वह `null` न लौटाए।
- **प्रति connection अधूरा इनपुट रखें।** bytes मनमाने टुकड़ों में आते हैं; एक command दो इवेंट में बँट सकता है।
- **प्रति dispatch काम को सीमित करें।** एक बड़ा उछाल भेजने वाले client को दूसरों को भूखा नहीं रखना चाहिए। सीमित संख्या में commands संसाधित करें, फिर लूप को वापस सौंपें।
- **writes भी संभालें।** उदाहरण संक्षिप्तता के लिए `socket.write` पर back-pressure की अनदेखी करता है। एक production handler write तत्परता देखता है (Node में, `'drain'` इवेंट) और output buffer भरा होने पर पढ़ना बंद करता है।
- **handlers सावधानी से हटाएँ।** एक handler तब हटाया जा सकता है जब उसके इवेंट अभी वर्तमान batch में हों; रिएक्टर को उन्हें छोड़ना होगा, जैसा `run` करता है।
- **timers रिएक्टर में संबंधित हैं।** वास्तविक रिएक्टर timeouts भी प्रबंधित करते हैं, निकटतम timer से demultiplexer का प्रतीक्षा समय गणना करते हुए।
- **sockets के बिना handlers टेस्ट करें।** `handleInput` को एक नक़ली socket से भरें जो लिखित टुकड़े लौटाता है, बँटी और मिली पंक्तियों सहित।

## ज्ञात उपयोग

- नोड डॉट जेएस और libuv, जहाँ event loop `epoll`, `kqueue`, या event ports से poll करता है और JavaScript callbacks को handlers के रूप में चलाता है।
- एनजिंक्स, जो worker प्रक्रियाओं की एक छोटी संख्या चलाता है, हर एक अपने event loop के साथ।
- रेडिस, जो अपनी छोटी event library पर बने एक single-threaded event loop से clients की सेवा करता है।
- नेटी और जावा NIO का `Selector`, जहाँ रिएक्टर threads का एक event loop समूह channel handlers पर भेजता है।
- पाइथन का `asyncio` और ट्विस्टेड framework, जिसका केंद्रीय लूप object ट्विस्टेड में शाब्दिक रूप से reactor नामित है।
- एसीई C++ framework, जिसका `ACE_Reactor` श्मिट के काम से संदर्भ कार्यान्वयन है।

## संबंधित पैटर्न

- [प्रोएक्टर](../प्रोएक्टर/): पूर्णता-आधारित समकक्ष; OS I/O करता है और तब सूचित करता है जब वह हो चुका हो, न कि जब वह शुरू हो सके।
- [एक्सेप्टर-कनेक्टर](../एक्सेप्टर-कनेक्टर/): connections स्थापित करने को उनकी सेवा से अलग करता है; ऊपर का acceptor एक सरल उदाहरण है।
- [इवेंट लूप](../इवेंट-लूप/): वह runtime तंत्र जिसके चारों ओर एक रिएक्टर बना है।
- [हाफ़-सिंक/हाफ़-एसिंक](../हाफ़-सिंक-हाफ़-एसिंक/): अपनी asynchronous परत के रूप में एक रिएक्टर उपयोग करता है और भारी काम threads को सौंपता है।
- [लीडर/फ़ॉलोअर](../लीडर-फ़ॉलोअर/): कई threads को बारी-बारी से एक रिएक्टर का demultiplexer चलाने देता है।
- [ऑब्ज़र्वर](../ऑब्ज़र्वर/): handlers इवेंट की सदस्यता लेते हैं, हालाँकि एक रिएक्टर हर इवेंट को ठीक एक handler पर भेजता है और प्रतीक्षा का स्वामी है।
- [कमांड](../कमांड/): हर पंजीकृत handler, वास्तव में, एक handle से बँधा एक command है।

## संदर्भ और आगे पढ़ने के लिए

- Douglas C. Schmidt, Michael Stal, Hans Rohnert, और Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000। <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/> अध्याय 3 Reactor को कवर करता है।
- Douglas C. Schmidt, “Reactor: An Object Behavioral Pattern for Demultiplexing and Dispatching Handles for Synchronous Events”, *Pattern Languages of Program Design* में, James Coplien और Douglas C. Schmidt द्वारा संपादित, Addison-Wesley, 1995। <https://www.dre.vanderbilt.edu/~schmidt/PDF/reactor-siemens.pdf>
- Douglas C. Schmidt और Stephen D. Huston, *C++ Network Programming, Volume 2: Systematic Reuse with ACE and Frameworks*, Addison-Wesley, 2002।
- Dan Kegel, “The C10K problem”। <http://www.kegel.com/c10k.html>
- libuv दस्तावेज़ीकरण, “Design overview”। <https://docs.libuv.org/en/v1.x/design.html>
- Oracle, Java SE 21 API, “Selector”। <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/nio/channels/Selector.html>
- Node.js, “The Node.js Event Loop”। <https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick>
- Wikipedia, “Reactor pattern”। <https://en.wikipedia.org/wiki/Reactor_pattern>
