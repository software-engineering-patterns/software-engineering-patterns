---
title: المستقبِل والموصِّل
slug: المستقبِل-والموصِّل
category: concurrency
kind: pattern
summary: افصل إنشاء الاتصالات الشبكية وتهيئتها عن العمل المؤدى عبرها، باستخدام مستقبِل للاتصالات السلبية، وموصِّل للنشطة، ومعالجات الخدمة نفسها لكليهما.
aliases:
  - المستقبِل والموصِّل
  - Acceptor-Connector
tags:
  - posa2
  - networking
  - connection-management
  - event-handling
related:
  - المفاعل
  - المبادر
  - نصف-متزامن-نصف-غير-متزامن
  - مُهيِّئ-المكوّنات
  - طريقة-المصنع
  - إعادة-المحاولة
  - التراجع-الأسي-مع-الارتعاش
  - المصافحة
---
# المستقبِل والموصِّل

## ملخص

يقسّم المستقبِل والموصِّل الشيفرة الشبكية إلى نوعين من الكائنات: التي تُعدّ الاتصالات والتي تستخدمها. ينتظر *المستقبِل* سلبيًا أن يتصل النظراء، ويتصل *الموصِّل* نشطًا بالنظراء، ويسلّم كلاهما كل اتصال جديد إلى *معالج خدمة* مُنشأ حديثًا يشغّل بروتوكول التطبيق. ولا يعرف معالج الخدمة أبدًا، ولا يهتم، أي جانب فتح الاتصال.

## الغرض

فصل الدورين النشط والسلبي لإنشاء الاتصال وتهيئة الخدمة عن المعالجة التي تؤديها الخدمات حين يوجد اتصال. يتيح لك هذا تغيير كيفية إجراء الاتصالات (الاتجاه، والنقل، والمهل، وسياسة إعادة المحاولة، والتشفير) دون لمس شيفرة البروتوكول، وإضافة خدمات جديدة دون إعادة كتابة شيفرة الاتصال.

## المشكلة

تأمل مركز مخزون إقليميًا لسلسلة متاجر أدوات. تتصل محطات نقاط البيع في كل متجر *بالمركز* عبر [TCP](https://en.wikipedia.org/wiki/Transmission_Control_Protocol) وتبث تغييرات المخزون أثناء بيع الأصناف. ويتصل المركز أيضًا *خارجًا* بمستودعَي مورّدَين، تقع أنظمتهما خلف جدران حماية لا تسمح إلا بالحركة الصادرة من المركز. وحين يتصل النوعان، يتحدثان البروتوكول الموجه بالأسطر نفسه تمامًا: رسالة ترحيب، ثم تحديثات المخزون، كلٌّ منها مُقرّ به.

نما التنفيذ الأول عضويًا. يهيئ الاستدعاء الراجع للخادم الذي يقبل اتصالات المتاجر المقبس، ويرسل الترحيب، ويحلل الأسطر الواردة، ويحدّث المخزون، ويسجّل الانقطاعات. وكُتب عميل المورّد لاحقًا بيد شخص آخر، نسخ شيفرة التحليل إلى الاستدعاء الراجع لـ`connect`، وعدّلها، وأضاف منطق إعادة المحاولة في وسطها. والآن توجد نسختان من البروتوكول انجرفتا أصلًا: جانب المورّد لا يعالج الأسطر المنقسمة بشكل صحيح، وجانب المتجر وحده يتحقق من الرسائل. وإضافة TLS تعني تحرير الاثنين. وكتابة اختبار وحدة للمحلل تعني فتح مقبس حقيقي.

الالتباس الكامن أن ثلاثة اهتمامات غير ذات صلة تعيش في الدوال نفسها: *من يبادر بالاتصال*، و*كيف يُعدّ الاتصال* (خيارات المقبس، والمصافحة، والتشفير)، و*ما يقوله النظيران لبعضهما* حين يجهز. يتغير الأولان لأسباب تشغيلية؛ ويتغير الثالث لأسباب تجارية.

## السياق والقوى المؤثرة

- **أدوار الاتصال غير متماثلة، والخدمات ليست كذلك.** يستمع جانب ويطلب جانب، لكن بعد المصافحة كلاهما نظيران يتبادلان الرسائل.
- **لإعداد الاتصال تعقيده الخاص.** الربط، والاستماع، والمهل، وإعادة المحاولة مع التراجع، وإبقاء الاتصال حيًا، ومصافحات TLS تستحق موطنًا واحدًا مختبرًا جيدًا.
- **تتغير الخدمات لأسباب مختلفة عن منطق الاتصال.** تصل أنواع رسائل جديدة شهريًا؛ وتتغير قواعد جدران الحماية ووسائل النقل سنويًا.
- **تتغير طوبولوجيا النشر.** خدمة قبلت الاتصالات أمس قد تحتاج الاتصال خارجًا غدًا حين ينتقل نظير خلف جدار حماية أو NAT.
- **تُنشأ اتصالات كثيرة دفعة واحدة.** قد يحتاج مركز الاتصال بمئات النظراء بالتوازي عند البدء، دون الحجب على كل مصافحة.
- **للطبقات الإضافية كلفة.** كل تجريد يضيف مواربة إلى شيفرة صعبة التصحيح أصلًا.

## الحل

أدخل ثلاثة أدوار وأبقها منفصلة بصرامة:

- **معالج الخدمة**: ينفذ طرفًا واحدًا من بروتوكول التطبيق فوق اتصال مُنشأ ومهيأ أصلًا. له خطاف `open` يُستدعى حين يجهز الاتصال، ثم يقرأ، ويكتب، ويغلق في النهاية.
- **المستقبِل**: مصنع يستمع سلبيًا على نقطة نهاية، ويقبل كل اتصال وارد، ويُعدّه، وينشئ معالج خدمة، وينشّطه باستدعاء `open`. ثم يعود إلى الاستماع.
- **الموصِّل**: مصنع يتصل نشطًا بنقطة نهاية بعيدة، تزامنيًا أو لاتزامنيًا، وينتظر اكتمال الاتصال (بمهلة)، ويُعدّه، وينشئ معالج خدمة، وينشّطه. وتُبلّغ المحاولات الفاشلة أو يُعاد محاولتها هنا، لا في المعالج أبدًا.
- **الموزع**: [المفاعل](../المفاعل/) أو [المبادر](../المبادر/) الذي يبلّغ المستقبِل بالاتصالات الواردة والموصِّل بالاتصالات المكتملة. وفي بيئات تشغيل كثيرة هذه حلقة الأحداث تحت مكتبة الشبكات.
- **نقطة نهاية النقل**: المقبس أو مقبض مشابه ينشئه المستقبِل والموصِّل ويمررانه إلى المعالج.

يأخذ المصنعان كلاهما مصنع معالجات، وهو [طريقة المصنع](../طريقة-المصنع/) في صورة دالة، فيستطيع المستقبِل والموصِّل أنفسهما إنشاء أي نوع خدمة. وتنتهي تهيئة الاتصال تمامًا قبل أن يراه المعالج، فيستطيع المعالج افتراض أن المقبس متصل، ومهيأ، ومشفر إن لزم.

## البنية

```mermaid
classDiagram
    class ServiceHandler {
        <<interface>>
        +open(socket)
    }
    class Acceptor {
        -makeHandler: HandlerFactory
        +listen(port)
        -activate(socket)
    }
    class Connector {
        -makeHandler: HandlerFactory
        +connect(peer) Promise~ServiceHandler~
    }
    class StockSyncHandler {
        +open(socket)
    }
    class Dispatcher {
        <<event loop>>
    }
    Acceptor ..> ServiceHandler : creates and opens
    Connector ..> ServiceHandler : creates and opens
    ServiceHandler <|.. StockSyncHandler
    Acceptor --> Dispatcher : notified of new connections
    Connector --> Dispatcher : notified of completed connects
```

يعتمد المستقبِل والموصِّل على الموزع للأحداث وعلى واجهة المعالج للتنشيط، لكن لا يعتمدان أبدًا على بروتوكول ملموس. ولا يعتمد `StockSyncHandler` على أيٍّ من المصنعين. وفي المركز، ينشئ المستقبِل معالجات لمحطات المتاجر وينشئ الموصِّل معالجات لمستودعات المورّدين، وينتهي الاثنان كائنات `StockSyncHandler` متطابقة تتحدث عبر مقبس جاهز.

## مثال

يستخدم المثال وحدة `net` في Node.js. ينفذ معالج الخدمة بروتوكول المخزون ولا شيء غيره:

```typescript
import net from "node:net";

export interface PeerAddress {
  host: string;
  port: number;
}

export interface ServiceHandler {
  open(socket: net.Socket): void;
}

export type HandlerFactory = (peer: PeerAddress) => ServiceHandler;

interface StockUpdate {
  type: "stock";
  seq: number;
  warehouse: string;
  sku: string;
  onHand: number;
}

function isStockUpdate(value: unknown): value is StockUpdate {
  const m = value as Partial<StockUpdate> | null;
  return (
    m?.type === "stock" && Number.isInteger(m.seq) && typeof m.warehouse === "string" &&
    typeof m.sku === "string" && Number.isInteger(m.onHand)
  );
}

export class StockLedger {
  private readonly levels = new Map<string, number>();
  constructor(readonly nodeId: string) {}

  apply(update: StockUpdate): void {
    this.levels.set(`${update.warehouse}:${update.sku}`, update.onHand);
  }

  level(warehouse: string, sku: string): number | undefined {
    return this.levels.get(`${warehouse}:${sku}`);
  }
}

// One end of the protocol. Knows nothing about who dialed whom.
export class StockSyncHandler implements ServiceHandler {
  private pending = "";

  constructor(private readonly peer: PeerAddress, private readonly ledger: StockLedger) {}

  open(socket: net.Socket): void {
    socket.setEncoding("utf8");
    socket.on("data", (chunk: string) => this.receive(socket, chunk));
    socket.on("error", (error) => console.warn(`${this.label()}: ${error.message}`));
    socket.on("close", () => console.info(`${this.label()}: disconnected`));
    this.send(socket, { type: "hello", node: this.ledger.nodeId });
  }

  private receive(socket: net.Socket, chunk: string): void {
    this.pending += chunk;
    let newline = this.pending.indexOf("\n");
    while (newline >= 0) {
      const line = this.pending.slice(0, newline).trim();
      this.pending = this.pending.slice(newline + 1);
      if (line) this.handleLine(socket, line);
      newline = this.pending.indexOf("\n");
    }
  }

  private handleLine(socket: net.Socket, line: string): void {
    let message: unknown;
    try {
      message = JSON.parse(line);
    } catch {
      socket.destroy(new Error("malformed frame"));
      return;
    }
    if (isStockUpdate(message)) {
      this.ledger.apply(message);
      this.send(socket, { type: "ack", seq: message.seq });
    }
  }

  private send(socket: net.Socket, message: object): void {
    socket.write(JSON.stringify(message) + "\n");
  }

  private label(): string {
    return `peer ${this.peer.host}:${this.peer.port}`;
  }
}
```

يملك المستقبِل والموصِّل كل تفاصيل إعداد الاتصال: خيارات المقبس، والمهل، ولحظة التنشيط.

```typescript
function prepare(socket: net.Socket): void {
  socket.setNoDelay(true);
  socket.setKeepAlive(true, 30_000);
}

export class Acceptor {
  private server: net.Server | null = null;

  constructor(private readonly makeHandler: HandlerFactory) {}

  listen(port: number, host = "0.0.0.0"): Promise<void> {
    return new Promise((resolve, reject) => {
      const server = net.createServer((socket) => this.activate(socket));
      server.once("error", reject);
      server.listen(port, host, () => {
        server.off("error", reject);
        server.on("error", (error) => console.error(`acceptor on ${port}: ${error.message}`));
        this.server = server;
        resolve();
      });
    });
  }

  private activate(socket: net.Socket): void {
    prepare(socket);
    const peer = { host: socket.remoteAddress ?? "unknown", port: socket.remotePort ?? 0 };
    this.makeHandler(peer).open(socket);
  }

  close(): Promise<void> {
    return new Promise((resolve) => (this.server ? this.server.close(() => resolve()) : resolve()));
  }
}

export class Connector {
  constructor(
    private readonly makeHandler: HandlerFactory,
    private readonly timeoutMs = 5_000,
  ) {}

  connect(peer: PeerAddress): Promise<ServiceHandler> {
    return new Promise((resolve, reject) => {
      const socket = net.connect({ host: peer.host, port: peer.port });
      const timer = setTimeout(
        () => socket.destroy(new Error(`connect to ${peer.host}:${peer.port} timed out`)),
        this.timeoutMs,
      );
      const onError = (error: Error) => {
        clearTimeout(timer);
        reject(error);
      };
      socket.once("error", onError);
      socket.once("connect", () => {
        clearTimeout(timer);
        socket.off("error", onError);
        prepare(socket);
        const handler = this.makeHandler(peer);
        handler.open(socket);
        resolve(handler);
      });
    });
  }

  async connectWithRetry(peer: PeerAddress, attempts = 5, baseDelayMs = 500): Promise<ServiceHandler> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.connect(peer);
      } catch (error) {
        if (attempt >= attempts) throw error;
        const delay = Math.random() * baseDelayMs * 2 ** attempt; // full jitter
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }
}
```

يأخذ ربط المركز بضعة أسطر. ويخدم مصنع معالجات واحد الاتجاهين:

```typescript
const ledger = new StockLedger("hub-midwest-1");
const stockSync: HandlerFactory = (peer) => new StockSyncHandler(peer, ledger);

const acceptor = new Acceptor(stockSync);
await acceptor.listen(7400); // store terminals dial in

const connector = new Connector(stockSync, 3_000);
const suppliers: PeerAddress[] = [
  { host: "wh-columbus.supplier.example", port: 7400 },
  { host: "wh-memphis.supplier.example", port: 7400 },
];

// Connect to all suppliers in parallel; one slow handshake does not delay the others.
const outcomes = await Promise.allSettled(suppliers.map((peer) => connector.connectWithRetry(peer)));
outcomes.forEach((outcome, i) => {
  if (outcome.status === "rejected") console.error(`supplier ${suppliers[i]?.host} unreachable`, outcome.reason);
});
```

تأمل الآن التغييرات التي كانت مؤلمة. تشفير روابط المورّدين يعني `TlsConnector` يستدعي `tls.connect` وينشّط المعالج عند `secureConnect`؛ ولأن `tls.TLSSocket` يمدد `net.Socket`، يبقى `StockSyncHandler` دون مساس. والمورّد الذي ينتقل خارج جدار الحماية ويبدأ الاتصال داخلًا لا يحتاج أي تغيير في الشيفرة إطلاقًا، فقط إزالة مدخل من `suppliers`. ويمكن اختبار البروتوكول وحدويًا باستدعاء `open` بطرف واحد من تيار ثنائي الاتجاه في الذاكرة.

## متى تستخدمه

- حين يجب أن تقبل خدمة الاتصالات من بعض النظراء وتبادر بالاتصال بآخرين، بالبروتوكول نفسه في الاتجاهين.
- حين يكون إعداد الاتصال غير تافه: المهل، وإعادة المحاولة، والتراجع، وخيارات المقبس، وTLS، ومصافحات المصادقة، أو اجتياز الوكيل.
- حين تحتاج إنشاء اتصالات صادرة كثيرة بالتزامن، مثلًا بوابة تتصل بمئات النظراء عند البدء.
- حين قد تنقلب أدوار العميل والخادم مع تغير طوبولوجيا النشر، أو جدران الحماية، أو قواعد NAT.
- حين تريد أن تكون معالجات البروتوكول قابلة للاختبار دون مقابس حقيقية وقابلة لإعادة الاستخدام عبر وسائل النقل.
- حين تبني إطارًا أو طبقة وسيطة تُركّب فيها التطبيقات الخدمات ويدير الإطار الاتصالات.

## متى لا تستخدمه

- عميل بسيط يجري اتصالًا واحدًا بخادم واحد. فاستدعاء `connect` مباشر ودالة أوضح.
- خدمات HTTP بالطلب والاستجابة حيث يملك إطار خادم ناضج أصلًا قبول الاتصالات؛ تعمل شيفرتك على مستوى الطلبات، لا الاتصالات.
- البروتوكولات عديمة الاتصال مثل UDP، حيث لا اتصال لإنشائه وتهيئته.
- السكربتات والأدوات قصيرة العمر، حيث يكون ثلاثي المستقبِل والموصِّل والمعالج المنفصل مراسم بلا عائد.
- حين يكون تجميع الاتصالات هو المشكلة الحقيقية. فـ[مجمّع الكائنات](../مجمّع-الكائنات/) للاتصالات يعيد استخدام الروابط المنشأة؛ والمستقبِل والموصِّل ينشئها ويهيئها.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تُكتب شيفرة البروتوكول مرة وتعمل أيًّا كان الجانب المبادر | فئات ومواربة أكثر من استدعاء راجع عادي للخادم |
| تعيش سياسات الاتصال (المهل، وإعادة المحاولة، وTLS) في مكان واحد مختبر | دورة حياة المعالج مقسمة الآن عبر كائنين، ما يعقّد التصحيح |
| يمكن إنشاء اتصالات صادرة كثيرة بالتزامن | يعبر الإبلاغ عن الأخطاء حدًا: يخفق الموصِّل، ولا يوجد المعالج أبدًا |
| يسهل اختبار المعالجات وحدويًا بتيارات في الذاكرة | للبرامج أحادية الاتصال، البنية هندسة زائدة |
| تُركّب الخدمات الجديدة في المستقبِلات والموصِّلات القائمة عبر مصنع | منطق الاتصال اللاتزامني دقيق (المهل، والإتمامات المتأخرة، والتنظيف) |

التوتر المحوري بين الفصل والمباشرة. إبقاء إعداد الاتصال خارج معالجات الخدمة يؤتي ثماره فور وجود اتجاهين، أو وسيلتي نقل، أو فريقين. وحتى ذلك الحين، إنه قفزة إضافية للتتبع عند قراءة الشيفرة. وإشارة حاجتك إلى النمط هي التكرار: تحليل البروتوكول نفسه عائشًا بجوار استدعاء `listen` واستدعاء `connect` كليهما، أو منطق إعادة المحاولة متشابكًا داخل معالجة الرسائل.

## ملاحظات التنفيذ

- **أنهِ التهيئة قبل التنشيط.** لا تستدعِ `open` للمعالج إلا حين يكون الاتصال منشأً ومهيأً بالكامل. فالمعالج الذي يتلقى مقبسًا نصف مفتوح أو غير مشفر بعد يُبطل الغرض.
- **عالج الإتمامات المتأخرة.** قد يكتمل اتصال لاتزامني بعد انطلاق مهلته. دمّر المقبس عند المهلة، كما يفعل المثال، حتى لا ينشّط حدث `connect` متأخر معالجًا أبدًا.
- **أعد المحاولة في الموصِّل، مع التراجع.** استخدم [إعادة المحاولة](../إعادة-المحاولة/) مع [التراجع الأسي مع الارتعاش](../التراجع-الأسي-مع-الارتعاش/) حتى لا يضرب مركز يعيد التشغيل كل مورّد في خطوة واحدة. وأعد الاتصال بعد اتصال منقطع عبر الموصِّل نفسه.
- **اجعل المصافحة جزءًا من البروتوكول أو النقل، عن قصد.** خطوة [المصافحة](../المصافحة/) على مستوى التطبيق (رسالة الترحيب) مكانها المعالج؛ وأمان النقل مكانه المستقبِل أو الموصِّل.
- **تحكم في الضغط العكسي للمستقبِل.** قيّد الاتصالات المتزامنة (`server.maxConnections` في Node.js) وأوقف القبول مؤقتًا عند الحمل الزائد بدلًا من إنشاء معالجات لا تستطيع خدمتها.
- **اختر نموذج التزامن منفصلًا.** يمكن أن تعمل المعالجات على حلقة الأحداث، أو على [مجمّع الخيوط](../مجمّع-الخيوط/)، أو كلٌّ في خيطه. و[نصف متزامن/نصف غير متزامن](../نصف-متزامن-نصف-غير-متزامن/) تركيبة شائعة: قبول واتصال لاتزامنيان، ومعالجة خدمة تزامنية.
- **هيّئ الخدمات وقت التشغيل إن لزم.** يستطيع [مُهيِّئ المكوّنات](../مُهيِّئ-المكوّنات/) تحميل مصانع المعالجات وربطها ديناميكيًا، كما يربط الخادم الفائق الكلاسيكي `inetd` المنافذ بالخدمات.

## استخدامات معروفة

- يستمع الخادم الفائق `inetd` في Unix على منافذ كثيرة، وحين يصل اتصال، يبدأ الخدمة المسجلة لذلك المنفذ؛ فيؤدي دور المستقبِل لخدمات لا تعرف شيئًا عن الاستماع.
- يوفر إطار ACE القوالب `ACE_Acceptor` و`ACE_Connector` و`ACE_Svc_Handler` التي تنفذ النمط مباشرة.
- يستخدم ORB للوقت الحقيقي TAO في CORBA المستقبِلات والموصِّلات في نواة ORB لإنشاء الاتصالات بين العملاء والخوادم.
- يفصل Netty، إطار الشبكات في Java، `ServerBootstrap` (القبول) عن `Bootstrap` (الاتصال)، بينما يثبّت كلاهما النوع نفسه من خط أنابيب `ChannelHandler` على القنوات الجديدة.

## أنماط ذات صلة

- [المفاعل](../المفاعل/): يفك تعدد حدثَي «وصل اتصال» و«اكتمل الاتصال» اللذين يقودان المستقبِلات والموصِّلات.
- [المبادر](../المبادر/): الموزع البديل القائم على الإتمام، حيث القبول والاتصال عمليات لاتزامنية.
- [نصف متزامن/نصف غير متزامن](../نصف-متزامن-نصف-غير-متزامن/): يُدمج معه كثيرًا حتى يكون إعداد الاتصال لاتزامنيًا ومعالجة الخدمة تزامنية.
- [مُهيِّئ المكوّنات](../مُهيِّئ-المكوّنات/): يهيئ أي معالجات خدمة ينشئها مستقبِل أو موصِّل، دون إعادة تصريف.
- [طريقة المصنع](../طريقة-المصنع/): مصنع المعالجات الممرر إلى المستقبِل والموصِّل هو هذا النمط في صورة دالة.
- [إعادة المحاولة](../إعادة-المحاولة/) و[التراجع الأسي مع الارتعاش](../التراجع-الأسي-مع-الارتعاش/): سياسات يطبقها الموصِّل حين تخفق محاولات الاتصال النشطة.
- [المصافحة](../المصافحة/): التحية على مستوى البروتوكول التي يؤديها معالج الخدمة حين يُنشّط.

## المراجع وقراءات إضافية

- Douglas C. Schmidt وMichael Stal وHans Rohnert وFrank Buschmann، *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*، Wiley، 2000. المدخل المرجعي في الفهرس. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Douglas C. Schmidt، «Acceptor-Connector: An Object Creational Pattern for Connecting and Initializing Communication Services». ظهرت نسخة سابقة في Robert Martin وDirk Riehle وFrank Buschmann (محررون)، *Pattern Languages of Program Design 3*، Addison-Wesley، 1997. <https://www.dre.vanderbilt.edu/~schmidt/PDF/Acc-Con.pdf>
- Douglas C. Schmidt وStephen D. Huston، *C++ Network Programming, Volume 2: Systematic Reuse with ACE and Frameworks*، Addison-Wesley، 2002. يغطي إطار المستقبِل والموصِّل في ACE بعمق.
- W. Richard Stevens وBill Fenner وAndrew M. Rudoff، *UNIX Network Programming, Volume 1: The Sockets Networking API*، الطبعة الثالثة، Addison-Wesley، 2003. البدائيات السلبية `listen`/`accept` والنشطة `connect` التي يغلّفها النمط.
- توثيق Node.js، «Net». <https://nodejs.org/api/net.html>
- الصفحة الرئيسية لـAdaptive Communication Environment (ACE). <https://www.dre.vanderbilt.edu/~schmidt/ACE.html>
- ويكيبيديا، «Berkeley sockets». <https://en.wikipedia.org/wiki/Berkeley_sockets>
