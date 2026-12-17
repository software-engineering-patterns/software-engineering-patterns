---
title: المفاعل
slug: المفاعل
category: concurrency
kind: pattern
summary: انتظر مصادر أحداث كثيرة بمفكك تعدد تزامني واحد، ووزّع كل حدث جاهز على المعالج المسجل له، كل ذلك على خيط واحد.
aliases:
  - المفاعل
  - الموزِّع
  - المُبلِّغ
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
  - المبادر
  - المستقبِل-والموصِّل
  - حلقة-الأحداث
  - نصف-متزامن-نصف-غير-متزامن
  - القائد-الأتباع
  - المراقب
  - الأمر
---
# المفاعل

## ملخص

يتيح المفاعل لخيط واحد خدمة اتصالات كثيرة. تسجّل شيفرة التطبيق معالج أحداث لكل مصدر تهتم به (مقبس استماع، أو اتصال عميل، أو مؤقت). وينتظر المفاعل أن يصبح أيٌّ منها جاهزًا باستدعاء نظام تشغيل واحد، ثم يستدعي المعالج المطابق، الذي يؤدي قدرًا صغيرًا من العمل غير الحاجب ويعود. وتتكرر الحلقة، فيُخدم عملاء كثيرون بالتزامن دون خيط لكل عميل.

## أسماء أخرى

الموزِّع (Dispatcher) والمُبلِّغ (Notifier)، وكلاهما مدرج في POSA2. وفي الكلام اليومي، كثيرًا ما يقول الناس «حلقة الأحداث» فحسب، مع أن [حلقة الأحداث](https://en.wikipedia.org/wiki/Event_loop) هي الآلية الأوسع والمفاعل طريقة محددة لهيكلتها.

## الغرض

السماح لتطبيق موجه بالأحداث بفك تعدد طلبات الخدمة المسلّمة إليه من عميل أو أكثر وتوزيعها، بانتظار الجاهزية على مقابض كثيرة دفعة واحدة واستدعاء المعالج المسجل لكل مقبض جاهز.

## المشكلة

يشغّل مستودع بضع مئات من الماسحات المحمولة. يبقي كلٌّ منها اتصال TCP مفتوحًا بخدمة البحث عن المخزون ويرسل أوامر نصية قصيرة: `STOCK SKU-1042`، و`LOC SKU-1042`، و`PING`. ومعظم الوقت يكون الاتصال خاملًا؛ إذ يمسح المنتقي صنفًا كل بضع ثوانٍ.

أنشأ الإصدار الأول خيطًا لكل اتصال، وحُجب كل خيط على `read`. ومع ثلاثمئة ماسح كان ذلك يعني ثلاثمئة خيط، لكلٍّ منها مكدسه، ونائمة في الغالب، ومجدولًا يبدّل بينها باستمرار. والأسوأ أن جدول البحث كان مشتركًا، فكل بحث أخذ قفلًا. وحين أضاف المستودع وردية ثانية وأجهزة أكثر، ارتفع استخدام الذاكرة وتنافس الأقفال مع عدد الاتصالات مع أن العمل الفعلي بقي ضئيلًا.

العمل لكل طلب ميكروثوانٍ من المعالج؛ والجزء المكلف هو الانتظار. تريد شيئًا يستطيع انتظار الاتصالات الثلاثمئة كلها دفعة واحدة، وملاحظة أيها لديه بيانات، وتشغيل شيفرة ذلك الاتصال فقط، دون تخصيص خيط لكلٍّ منها.

## السياق والقوى المؤثرة

- **اتصالات كثيرة، وعمل قليل لكلٍّ منها.** معظم الاتصالات خاملة معظم الوقت، فالخيط المحجوب لكل اتصال ذاكرة مهدرة في الغالب.
- **يستطيع نظام التشغيل انتظار مقابض كثيرة دفعة واحدة.** تبلّغ استدعاءات مثل [select](https://en.wikipedia.org/wiki/Select_(Unix)) و[epoll](https://en.wikipedia.org/wiki/Epoll) و[kqueue](https://en.wikipedia.org/wiki/Kqueue) أيًّا من الواصفات الكثيرة جاهز.
- **ينبغي ألا تعتمد شيفرة التطبيق على تلك الواجهة البرمجية منخفضة المستوى.** ينبغي أن تُكتب الخدمات معالجاتٍ لـ«وصل سطر» أو «اتصل عميل»، وأن يسهل إضافتها وإزالتها.
- **الشيفرة أحادية الخيط أسهل في الإتقان.** إن عملت كل المعالجات على خيط واحد، لا تحتاج الحالة المشتركة أقفالًا.
- **معالج بطيء واحد يحجب الجميع.** كل ما يعمل على خيط المفاعل يجب أن يكون قصيرًا ويجب ألا يُحجب أبدًا.

## الحل

افصل آلية الانتظار والتوزيع العامة عن معالجة أحداث التطبيق.

المشاركون:

- **المقابض**: موارد نظام التشغيل التي تستطيع إنتاج الأحداث، مثل المقابس، والأنابيب، والمؤقتات.
- **مفكك التعدد التزامني للأحداث**: استدعاء نظام التشغيل الذي يُحجب حتى يجهز مقبض أو أكثر (`select`، و`poll`، و`epoll_wait`، و`kevent`). ويبلّغ الجاهزية، أي «القراءة لن تُحجب الآن»، لا العمل المكتمل.
- **واجهة معالج الأحداث**: عقد بطريقة خطاف مثل `handleInput` يستدعيها المفاعل حين يجهز مقبض المعالج.
- **معالجات الأحداث الملموسة**: خدمات التطبيق. يقبل معالج القبول الاتصالات الجديدة ويسجّل معالجًا لكلٍّ منها؛ ويقرأ معالج الاتصال أمرًا ويكتب ردًا.
- **المفاعل** (المسمى موزّع البدء في بحث Schmidt الأصلي): يحتفظ بجدول المعالجات المسجلة، ويشغّل حلقة الأحداث، ويستدعي مفكك التعدد، ويوزع كل مقبض جاهز على معالجه.

هذا [عكس التحكم](https://en.wikipedia.org/wiki/Inversion_of_control) مطبقًا على الإدخال والإخراج: لا يستدعي التطبيق `read` وينتظر؛ بل يستدعي المفاعلُ التطبيقَ حين لن تنتظر القراءة.

## البنية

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

يسجّل البرنامج الرئيسي معالج القبول ويبدأ الحلقة. ويسأل المفاعل مفكك التعدد أي المقابض جاهزة. وحين يجهز مقبس الاستماع، يقبل معالج القبول العميل ويسجّل له معالج اتصال. وحين يجهز مقبس عميل، يقرأ معالجه المتاح، ويعالج الأوامر المكتملة، ويكتب الردود، ويعود. ويحدث كل شيء على خيط واحد، معالج واحد في كل مرة.

## مثال

Node.js مفاعل أصلًا: يشغّل libuv مفكك التعدد، وكل مستمع `'data'` أو `'connection'` معالج أحداث ملموس. ولإظهار المشاركين صراحةً، يبني هذا المثال مفاعلًا على مستوى التطبيق فوق إشعارات الجاهزية في Node. يجمع مفكك التعدد إشارات «جاهز» من المقابس في وضع الإيقاف المؤقت، ويوزعها المفاعل، ولا تقرأ المعالجات إلا ما هو مخزّن مؤقتًا أصلًا، فلا ينتظر أيٌّ منها أبدًا.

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

والآن المعالجات الملموسة. يحوّل معالج القبول الاتصالات الجديدة إلى معالجات اتصال مسجلة. ويحلل معالج الاتصال الأوامر المحددة بسطر جديد من أي بايتات مخزنة مؤقتًا، ويحتفظ بالأسطر الجزئية للمرة التالية.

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

ربط الأجزاء:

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

لاحظ أن خريطة المخزون مشتركة بين كل الاتصالات بلا قفل، لأن كل معالج يعمل على خيط المفاعل، واحدًا في كل مرة. ولاحظ أيضًا ما يجب ألا تفعله المعالجات: قراءة ملف تزامنية، أو تعبير نمطي بطيء، أو حلقة انشغال داخل `handleInput` ستجمّد كل ماسح في المستودع.

## متى تستخدمه

- حين يعالج خادم اتصالات كثيرة خاملة معظم الوقت، والعمل لكل حدث قصير.
- حين تريد تجنب كلفة الذاكرة والجدولة لخيط لكل اتصال، بروح [مشكلة C10k](https://en.wikipedia.org/wiki/C10k_problem).
- حين تريد أن تتشارك المعالجات الحالة بلا أقفال بتشغيلها كلها على خيط واحد.
- حين يقدم نظام التشغيل واجهة جاهزية برمجية فعالة (`epoll`، و`kqueue`) ومقابس غير حاجبة.
- حين تحتاج إضافة الخدمات وإزالتها واستبدالها وقت التشغيل بتسجيل المعالجات وإزالتها.

## متى لا تستخدمه

- حين يجب أن تؤدي المعالجات حسابات طويلة أو تستدعي مكتبات حاجبة. انقل ذلك العمل خارج خيط المفاعل بـ[نصف متزامن/نصف غير متزامن](../نصف-متزامن-نصف-غير-متزامن/)، وإلا يتعطل الخادم كله.
- حين يقدم نظام التشغيل إدخالًا وإخراجًا فعالًا قائمًا على الإتمام، كما يفعل Windows بمنافذ إتمام الإدخال والإخراج. فـ[المبادر](../المبادر/) يلائم ذلك النموذج مباشرة بدلًا من محاكاة الجاهزية.
- حين تحتاج استخدام كل نواة لمعالجة الطلبات. فالمفاعل الواحد يستخدم واحدة؛ شغّل مفاعلًا لكل نواة، أو دع عدة خيوط تتشارك واحدًا بـ[القائد/الأتباع](../القائد-الأتباع/).
- حين يكون عدد الاتصالات صغيرًا ويؤدي كلٌّ منها عملًا ثقيلًا تسلسليًا. فالخيط لكل اتصال أبسط كتابةً وتصحيحًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يخدم خيط واحد آلاف الاتصالات الخاملة في الغالب | أي معالج بطيء أو حاجب يعطّل كل اتصال |
| لا أقفال لازمة للحالة المشتركة بين المعالجات | يستخدم نواة واحدة ما لم تشغّل عدة مفاعلات |
| فصل نظيف بين التوزيع العام وخدمات التطبيق | يجب كتابة المعالجات آلات حالة غير حاجبة تحتفظ بالمدخلات الجزئية |
| يمكن تسجيل المعالجات وإزالتها وقت التشغيل | تدفق التحكم معكوس وأصعب تتبعًا في المصحح |
| عبء منخفض متوقع لكل حدث | تعتمد العدالة على أداء المعالجات قدرًا محدودًا من العمل لكل استدعاء |

التوتر المحوري بين قابلية التوسع والانضباط الذي تتطلبه. يتوسع المفاعل لأنه لا ينتظر أي عميل بمفرده أبدًا، ولا يبقى صحيحًا إلا ما دام لا معالج ينتظر أبدًا أيضًا. ويجب فحص كل استدعاء مكتبة داخل معالج بحثًا عن حجب مخفي. وحين يكون ذلك الانضباط مكلفًا جدًا لبعض العمل، ادفع ذلك العمل إلى طبقة منفصلة بدلًا من تخفيف القاعدة.

## ملاحظات التنفيذ

- **اقرأ حتى يوشك المقبس على الحجب، ثم عُد.** مع مفككات التعدد المُطلَقة بالحافة (`EPOLLET`)، التوقف مبكرًا يعني أنك قد لا تُبلَّغ مجددًا. ويستنزف المثال `socket.read()` حتى تُرجع `null`.
- **احتفظ بالمدخلات الجزئية لكل اتصال.** تصل البايتات قطعًا عشوائية؛ وقد ينقسم أمر عبر حدثين.
- **قيّد العمل لكل توزيع.** ينبغي ألا يجوّع عميل يرسل دفقة ضخمة الآخرين. عالج عددًا محدودًا من الأوامر، ثم تخلَّ للحلقة.
- **عالج الكتابات أيضًا.** يتجاهل المثال الضغط العكسي على `socket.write` للإيجاز. ويراقب المعالج الإنتاجي جاهزية الكتابة (في Node، حدث `'drain'`) ويتوقف عن القراءة حين يمتلئ المخزن المؤقت للمخرجات.
- **أزل المعالجات بعناية.** قد يُزال معالج بينما لا تزال أحداثه في الدفعة الحالية؛ ويجب أن يتخطاها المفاعل، كما يفعل `run`.
- **المؤقتات مكانها المفاعل.** تدير المفاعلات الحقيقية المهل أيضًا، حاسبةً وقت انتظار مفكك التعدد من أقرب مؤقت.
- **اختبر المعالجات بلا مقابس.** غذِّ `handleInput` من مقبس زائف يُرجع قطعًا مكتوبة مسبقًا، بما فيها الأسطر المنقسمة والمدمجة.

## استخدامات معروفة

- Node.js وlibuv، حيث تستطلع حلقة الأحداث بـ`epoll` أو `kqueue` أو منافذ الأحداث وتشغّل استدعاءات JavaScript الراجعة معالجاتٍ.
- Nginx، الذي يشغّل عددًا صغيرًا من عمليات العمال، لكلٍّ منها حلقة أحداثها.
- Redis، الذي يخدم العملاء من حلقة أحداث أحادية الخيط مبنية على مكتبة أحداثه الصغيرة.
- Netty و`Selector` في Java NIO، حيث توزع مجموعة حلقات أحداث من خيوط المفاعل على معالجات القنوات.
- `asyncio` في Python وإطار Twisted، الذي يُسمى كائن حلقته المركزي حرفيًا reactor في Twisted.
- إطار C++ المسمى ACE، الذي يُعد `ACE_Reactor` فيه التنفيذ المرجعي من أعمال Schmidt.

## أنماط ذات صلة

- [المبادر](../المبادر/): النظير القائم على الإتمام؛ يؤدي نظام التشغيل الإدخال والإخراج ويبلّغ حين ينتهي، بدلًا من التبليغ حين يمكن البدء.
- [المستقبِل والموصِّل](../المستقبِل-والموصِّل/): يفصل إنشاء الاتصالات عن خدمتها؛ ومعالج القبول أعلاه نسخة بسيطة منه.
- [حلقة الأحداث](../حلقة-الأحداث/): آلية بيئة التشغيل التي يُبنى حولها المفاعل.
- [نصف متزامن/نصف غير متزامن](../نصف-متزامن-نصف-غير-متزامن/): يستخدم مفاعلًا طبقته اللاتزامنية ويسلّم العمل الثقيل إلى الخيوط.
- [القائد/الأتباع](../القائد-الأتباع/): يتيح لعدة خيوط التناوب على تشغيل مفكك تعدد مفاعل واحد.
- [المراقب](../المراقب/): تشترك المعالجات في الأحداث، مع أن المفاعل يوزع كل حدث على معالج واحد بالضبط ويملك الانتظار.
- [الأمر](../الأمر/): كل معالج مسجل هو، في الواقع، أمر مربوط بمقبض.

## المراجع وقراءات إضافية

- Douglas C. Schmidt وMichael Stal وHans Rohnert وFrank Buschmann، *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*، Wiley، 2000. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/> يغطي الفصل 3 المفاعل.
- Douglas C. Schmidt، «Reactor: An Object Behavioral Pattern for Demultiplexing and Dispatching Handles for Synchronous Events»، في *Pattern Languages of Program Design*، تحرير James Coplien وDouglas C. Schmidt، Addison-Wesley، 1995. <https://www.dre.vanderbilt.edu/~schmidt/PDF/reactor-siemens.pdf>
- Douglas C. Schmidt وStephen D. Huston، *C++ Network Programming, Volume 2: Systematic Reuse with ACE and Frameworks*، Addison-Wesley، 2002.
- Dan Kegel، «The C10K problem». <http://www.kegel.com/c10k.html>
- توثيق libuv، «Design overview». <https://docs.libuv.org/en/v1.x/design.html>
- Oracle، Java SE 21 API، «Selector». <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/nio/channels/Selector.html>
- Node.js، «The Node.js Event Loop». <https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick>
- ويكيبيديا، «Reactor pattern». <https://en.wikipedia.org/wiki/Reactor_pattern>
