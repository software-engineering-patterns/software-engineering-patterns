---
title: مراقبة الحالة
slug: مراقبة-الحالة
category: distributed-systems
kind: pattern
summary: مكّن العملاء من تسجيل اهتمامهم بمفاتيح على خادم تنسيق وتلقي أحداث التغيير عبر اتصال، مستأنفين من آخر مراجعة رأوها بعد الانقطاع بدلًا من الاستطلاع.
aliases:
  - مراقبة الحالة
  - المراقبة
  - إخطار التغيير
  - السرد ثم المراقبة
  - State Watch
  - Watch
  - Change Notification
  - List-Then-Watch
tags:
  - coordination
  - notifications
  - service-discovery
  - distributed-systems
related:
  - عقد-الإيجار
  - السجل-المنسوخ
  - القيمة-ذات-الإصدار
  - نبضة-القلب
  - التقاط-تغيّر-البيانات
  - نقل-الحالة-المحمولة-بالأحداث
  - انتخاب-القائد
  - قناة-المقبس-الواحد
---
# مراقبة الحالة

## ملخص

تتيح مراقبة الحالة لعميل أن يقول لخادم «أخطرني حين تتغير هذه المفاتيح»، ثم يتلقى كل تغيير حدثًا على اتصال مفتوح. ويحمل كل حدث رقم مراجعة، فيستطيع العميل الذي ينقطع إعادة الاتصال والاستئناف من حيث توقف بالضبط. وتستبدل استطلاع مخزن تنسيق بتدفق دفع أرخص وأسرع في آن.

## أسماء أخرى

المراقبة (Watch)، وإخطار التغيير (change notification)، أو السرد ثم المراقبة (list-then-watch، مصطلح Kubernetes للقراءة الكاملة متبوعة بمراقبة).

## الغرض

تمكين عملاء كثيرين من الاحتفاظ برؤية محدّثة لحالة العنقود المشتركة، مثل العضوية، أو التهيئة، أو حاملي الأقفال، بدفع التغييرات إليهم حين تحدث، دون فقدان تغييرات عبر إعادات الاتصال ودون إغراق الخادم بالاستطلاعات.

## المشكلة

تحتاج خدمة طلبات معرفة المجموعة الحالية من نسخ خدمة المخزون السليمة. تسجّل كل نسخة مخزون نفسها تحت `/services/inventory/<instance-id>` في مخزن تنسيق، مرتبطة بـ[عقد الإيجار](../عقد-الإيجار/) حتى يختفي المدخل حين تموت النسخة.

النسخة الأولى تستطلع: كل نسخة من خدمة الطلبات تقرأ البادئة كاملة كل ثانيتين. ومع 300 نسخة طلبات، يجيب المخزن 150 قراءة كاملة في الثانية سواء تغير شيء أم لا، وتظل خدمة الطلبات توجّه إلى نسخة مخزون ميتة حتى ثانيتين بعد اختفائها. قصّر الفاصل فينمو الحمل؛ وأطله فينمو القِدم. والأسوأ، قد تفوّت الاستطلاعات الحالات قصيرة العمر كليًا، مثل قفل حُرر وأُعيد اكتسابه بين قراءتين، وهذا مهم حين يريد عميل التفاعل مع كل انتقال.

تريد أن يخبر المخزن العملاء بما تغير، بمجرد أن يتغير، وتريد أن يبقى ذلك صحيحًا حين تنقطع الاتصالات، وستنقطع.

## السياق والقوى المؤثرة

- **تفوق القراءات التغييرات بكثير.** تتغير العضوية والتهيئة نادرًا لكنهما تُقرآن باستمرار.
- **للقِدم كلفة.** التوجيه إلى عقدة ميتة، أو التصرف بناءً على تهيئة قديمة، يسبب أخطاء.
- **تخفق الاتصالات.** يُعاد تشغيل العملاء والخوادم، وتُسقط موازنات الحمل الاتصالات الخاملة، وتنقسم الشبكات. ويجب ألا تختفي بصمت الأحداث المرسلة بينما العميل منقطع.
- **ذاكرة الخادم محدودة.** لا يستطيع الخادم الاحتفاظ بكل حدث سابق إلى الأبد لكل عميل بطيء.
- **يحتاج العملاء نقطة بداية متسقة.** تدفق التغييرات بلا معنى دون لقطة يُطبَّق عليها.
- **الترتيب مهم.** حذف يصل قبل الوضع الذي يتبعه يترك العميل بالحالة الخاطئة.

## الحل

ابنِ المراقبة فوق مخزن يحصل فيه كل تغيير على مراجعة متزايدة رتيبًا، وهو أمر طبيعي حين يطبّق المخزن التغييرات من [السجل المنسوخ](../السجل-المنسوخ/) ويحتفظ بـ[القيمة ذات الإصدار](../القيمة-ذات-الإصدار/). ثم:

1. **السرد.** يقرأ العميل الحالة الحالية للمفاتيح التي تهمه ويدوّن مراجعة المخزن لتلك القراءة.
2. **المراقبة.** يفتح العميل مراقبة على المفتاح أو البادئة نفسها بدءًا من تلك المراجعة زائد واحد. ويسجل الخادم المراقبة مقابل الاتصال.
3. **البث.** في كل مرة يتغير فيها مفتاح مطابق، يرسل الخادم حدثًا (وضع أو حذف، والمفتاح، والقيمة، والمراجعة) بترتيب المراجعات. ويطبّقه العميل على رؤيته المحلية ويسجل المراجعة.
4. **الاستئناف.** إن انقطع الاتصال، يعيد العميل الاتصال، ربما بخادم آخر، ويطلب المراقبة من آخر مراجعة رآها زائد واحد. ويعيد الخادم تشغيل الأحداث المحتفظ بها من التاريخ.
5. **أعد السرد حين يذهب التاريخ.** يحتفظ الخادم بتاريخ محدود ويضغط الأحداث الأقدم. فإن كانت المراجعة المطلوبة أقدم من نقطة الضغط، يقول الخادم ذلك، ويعود العميل إلى الخطوة 1.

ينبغي ألا يرسل الخادم الأحداث إلا بعد تثبيت التغيير (تطبيقه من السجل)، لا على كتابة مؤقتة أبدًا، وإلا سيتفاعل العملاء مع تغييرات تختفي لاحقًا.

المشاركون:

- **سجل المراقبات**: على الخادم، يربط بادئات المفاتيح بالمراقبين النشطين واتصالاتهم.
- **تاريخ الأحداث**: تغييرات محتفظ بها مرتبة بالمراجعات تُستخدم لإعادة تشغيل الأحداث الفائتة؛ وتُضغط بعد حد.
- **عميل المراقبة**: يسرد، ويراقب، ويطبّق الأحداث على ذاكرة مؤقتة محلية، ويتتبع آخر مراجعة، ويعالج الاستئناف وإعادة السرد.
- **الرؤية المحلية**: النسخة في جانب العميل من الحالة المراقبة التي يقرؤها التطبيق.

هذا [نمط المراقِب](https://en.wikipedia.org/wiki/Observer_pattern) ممدودًا عبر شبكة، مع إضافة أرقام المراجعات للتعامل مع الشبكة.

## البنية

```mermaid
sequenceDiagram
    participant O as Order service
    participant S as Coordination store
    participant I as Inventory instance
    O->>S: range("/services/inventory/")
    S-->>O: 3 instances at revision 120
    O->>S: watch(prefix, fromRevision 121)
    I->>S: lease expires, key deleted
    S-->>O: delete inv-2, revision 125
    Note over O,S: connection drops
    O->>S: watch(prefix, fromRevision 126)
    S-->>O: put inv-4, revision 131
    O->>S: watch(prefix, fromRevision 90) after long outage
    S-->>O: compacted, relist required
```

تبدأ خدمة الطلبات بلقطة متسقة عند المراجعة 120، ثم تراقب من 121. وحين ينتهي إيجار نسخة مخزون، يحذف المخزن مفتاحها ويدفع الحذف عند المراجعة 125. وبعد انقطاع قصير، يستأنف العميل من 126 ويتلقى ما فاته. وبعد انقطاع طويل، تكون المراجعة المطلوبة أقدم من تاريخ الخادم، فيجب أن يسرد العميل مجددًا.

## مثال

تحاكي واجهة المخزن عمليتي النطاق والمراقبة في etcd. ويحتفظ العميل بخريطة محلية، ويطبّق الأحداث بالترتيب، ويتجاهل التكرارات، ويعيد السرد حين يُقال له إن مراجعته ضُغطت.

```typescript
import { setTimeout as sleep } from "node:timers/promises";

export type WatchEvent =
  | { type: "put"; key: string; value: string; revision: number }
  | { type: "delete"; key: string; revision: number };

export class CompactedError extends Error {
  constructor(public readonly compactRevision: number) {
    super(`requested revision is older than compacted revision ${compactRevision}`);
  }
}

export interface CoordinationStore {
  range(prefix: string): Promise<{ entries: Map<string, string>; revision: number }>;
  /** Streams events with revision >= fromRevision until the signal aborts. */
  watch(prefix: string, fromRevision: number, signal: AbortSignal): AsyncIterable<WatchEvent>;
}

export class WatchedPrefix {
  private view = new Map<string, string>();
  private lastRevision = 0;
  private readonly controller = new AbortController();

  constructor(
    private readonly store: CoordinationStore,
    private readonly prefix: string,
    private readonly onChange: (view: ReadonlyMap<string, string>) => void,
  ) {}

  snapshot(): ReadonlyMap<string, string> {
    return this.view;
  }

  async start(): Promise<void> {
    await this.relist();
    void this.loop();
  }

  stop(): void {
    this.controller.abort();
  }

  private async relist(): Promise<void> {
    const { entries, revision } = await this.store.range(this.prefix);
    this.view = new Map(entries);
    this.lastRevision = revision;
    this.onChange(this.view);
  }

  private async loop(): Promise<void> {
    let backoffMs = 100;
    while (!this.controller.signal.aborted) {
      try {
        const events = this.store.watch(this.prefix, this.lastRevision + 1, this.controller.signal);
        for await (const event of events) {
          this.apply(event);
          backoffMs = 100;
        }
      } catch (error) {
        if (this.controller.signal.aborted) return;
        if (error instanceof CompactedError) {
          await this.relist(); // history is gone: start from a fresh snapshot
          continue;
        }
        await sleep(backoffMs); // connection lost: resume from lastRevision + 1
        backoffMs = Math.min(backoffMs * 2, 5_000);
      }
    }
  }

  private apply(event: WatchEvent): void {
    if (event.revision <= this.lastRevision) return; // duplicate after a resume
    if (event.type === "put") this.view.set(event.key, event.value);
    else this.view.delete(event.key);
    this.lastRevision = event.revision;
    this.onChange(this.view);
  }
}
```

يبيّن مخزن في الذاكرة جانب الخادم: تاريخ بمراجعات مع ضغط، ومراقبون يُغذَّون من التاريخ أولًا ثم حيًّا.

```typescript
type Listener = (event: WatchEvent) => void;

export class InMemoryStore implements CoordinationStore {
  private readonly data = new Map<string, string>();
  private readonly history: WatchEvent[] = [];
  private readonly listeners = new Set<Listener>();
  private revision = 0;
  private compactedThrough = 0;

  put(key: string, value: string): void {
    this.data.set(key, value);
    this.publish({ type: "put", key, value, revision: ++this.revision });
  }

  delete(key: string): void {
    if (this.data.delete(key)) this.publish({ type: "delete", key, revision: ++this.revision });
  }

  compact(throughRevision: number): void {
    this.compactedThrough = throughRevision;
    while (this.history.length && this.history[0].revision <= throughRevision) this.history.shift();
  }

  async range(prefix: string) {
    const entries = new Map([...this.data].filter(([k]) => k.startsWith(prefix)));
    return { entries, revision: this.revision };
  }

  async *watch(prefix: string, fromRevision: number, signal: AbortSignal): AsyncIterable<WatchEvent> {
    if (fromRevision <= this.compactedThrough) throw new CompactedError(this.compactedThrough);
    const queue: WatchEvent[] = this.history.filter((e) => e.revision >= fromRevision);
    let wake: (() => void) | undefined;
    const listener: Listener = (e) => { queue.push(e); wake?.(); };
    this.listeners.add(listener);
    signal.addEventListener("abort", () => wake?.());
    try {
      while (!signal.aborted) {
        const next = queue.shift();
        if (next) {
          if (next.key.startsWith(prefix)) yield next;
          continue;
        }
        await new Promise<void>((resolve) => (wake = resolve));
      }
    } finally {
      this.listeners.delete(listener);
    }
  }

  private publish(event: WatchEvent): void {
    this.history.push(event);
    for (const listener of this.listeners) listener(event);
  }
}

// Usage: an order service tracking inventory instances.
const store = new InMemoryStore();
store.put("/services/inventory/inv-1", "10.0.1.11:8080");
store.put("/services/inventory/inv-2", "10.0.1.12:8080");

const inventory = new WatchedPrefix(store, "/services/inventory/", (view) =>
  console.log("inventory instances:", [...view.values()]),
);
await inventory.start();

store.put("/services/inventory/inv-3", "10.0.1.13:8080");
store.delete("/services/inventory/inv-1"); // its lease expired
store.put("/services/payments/pay-1", "10.0.2.21:8080"); // other prefix: not delivered
await sleep(10);
inventory.stop();
```

يقرأ التطبيق `inventory.snapshot()` مع كل طلب؛ ولا ينتظر الشبكة أبدًا. وكلفة البقاء محدّثًا حدث واحد لكل تغيير فعلي، لا قراءة كاملة واحدة لكل عميل لكل فاصل استطلاع.

## متى تستخدمه

- حين يحتاج عملاء كثيرون تتبع مجموعة صغيرة بطيئة التغير من الحالة المشتركة: عضوية الخدمات، وهوية القائد، والتهيئة، وأعلام الميزات، وحاملي الأقفال.
- حين يجب أن يتفاعل العملاء مع التغييرات فورًا، مثلًا للتوقف عن التوجيه إلى نسخة ميتة أو لمحاولة قفل بمجرد تحريره.
- حين يعيّن مخزن التنسيق لديك أصلًا مراجعات للتغييرات (etcd، وZooKeeper، وخادم واجهة Kubernetes البرمجية، وConsul).
- حين يكلف الاستطلاع كثيرًا عند الطزاجة المطلوبة أو يفوّت الحالات الوسيطة قصيرة العمر.
- حين تبني متحكمات توفّق بين الحالة المرغوبة والفعلية وتحتاج تغذية تغييرات موثوقة لمجموعة فرعية من المفاتيح.

## متى لا تستخدمه

- حين تتغير الحالة باستمرار (عدّادات لكل طلب، ومقاييس). فستحمل تدفقات المراقبة كل كتابة تقريبًا إلى كل مراقب؛ استخدم خط بيانات مبنيًا لهذا الغرض.
- حين تكون البيانات كبيرة أو تنتمي إلى قاعدة بيانات عمل بدلًا من مخزن تنسيق. فبث تغييرات العمل إلى خدمات أخرى هو [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/) أو [نقل الحالة المحمولة بالأحداث](../نقل-الحالة-المحمولة-بالأحداث/).
- حين يكون قِدم بضع ثوانٍ مقبولًا والعملاء قليلين. فقراءة دورية بسيطة أسهل تشغيلًا واستدلالًا.
- حين لا تستطيع تحمّل اتصالات طويلة العمر من كل عميل (بعض البيئات بلا خوادم، وأساطيل عملاء كبيرة جدًا بلا طبقة وكيل).
- حين يحتاج العملاء معالجة عمل لكل تغيير مرة واحدة بالضبط. فالمراقبة تخبرك بما الحالة الآن؛ وليست طابور عمل دائمًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تصل التغييرات إلى العملاء خلال ملّي ثوانٍ | يحمل كل مراقب اتصالًا وتسجيلًا في جانب الخادم |
| يتوسع الحمل مع معدل التغيير، لا مع العملاء مضروبين في معدل الاستطلاع | التاريخ المحدود يعني أن العملاء المنقطعين طويلًا يجب أن يعيدوا السرد |
| تجعل المراجعات الاستئناف بعد الانقطاع بلا فقد ومرتبًا | منطق العميل دقيق: سرد، ومراقبة، وإزالة تكرار، واستئناف، وإعادة سرد |
| تلتقط كل انتقال مثبت، وهو ما قد يفوّته الاستطلاع | دفقة تغييرات تنتشر إلى كل مراقب دفعة واحدة |
| تتجمع طبيعيًا مع الإيجارات للتسجيلات العابرة | قد يفوّت العملاء حالات وسيطة إن دمج الخادم الأحداث |

التوتر المحوري بين ذاكرة الخادم وكلفة استعادة العميل. التاريخ المحتفظ به الطويل يتيح للعملاء الاستئناف بعد انقطاعات طويلة بلا إعادة سرد، لكن الخادم يدفع ثمنه ذاكرة وقرصًا. والتاريخ القصير يُبقي الخادم نحيلًا لكنه يجبر على إعادات سرد كاملة أكثر، تؤلم أكثر ما تؤلم بالضبط حين يعيد عملاء كثيرون الاتصال دفعة واحدة بعد انقطاع. حجّم التاريخ لمدة انقطاعك النموذجية واجعل إعادة السرد رخيصة، مثلًا بترقيم النطاقات الكبيرة.

## ملاحظات التنفيذ

- **لا تتخطَّ السرد أبدًا.** المراقبة بلا لقطة تبدأ عند المراجعة نفسها تترك فجوات. ويتبع مُخبِرو Kubernetes وعملاء etcd كلاهما السرد ثم المراقبة لهذا السبب.
- **أزل التكرار بالمراجعة.** بعد استئناف، قد يعيد الخادم تشغيل أحداث طبّقها العميل مسبقًا. وتجاهل أي حدث عند آخر مراجعة مطبّقة أو تحتها يجعل العميل متساوي القوى.
- **عالج الضغط صراحة.** يُرجع etcd خطأ مراجعة مضغوطة ويُرجع Kubernetes API الحالة HTTP 410 Gone بسبب «expired»؛ وكلاهما يعني «أعد السرد الآن».
- **أرسل إخطارات التقدم.** إن راقب عميل بادئة هادئة، تتأخر آخر مراجعة له عن مراجعة المخزن وسرعان ما تُضغط. وتقدّم إخطارات التقدم في etcd والإشارات المرجعية في Kubernetes مراجعة العميل بلا تغيير حقيقي.
- **اعرف دلالات المراقبة لدى خادمك.** مراقبات ZooKeeper الكلاسيكية أحادية الإطلاق: تنطلق مرة ويجب إعادة تسجيلها، فيعيد العميل القراءة لتجنب تفويت تغييرات بينهما. وتضيف إصدارات ZooKeeper الأحدث مراقبات دائمة.
- **راقب من التابعين بحذر.** خدمة المراقبات من النسخ المتماثلة التابعة تنشر الحمل، لكن تابعًا متأخرًا يسلّم الأحداث متأخرة. تأكد من أن الأحداث لا تُسلَّم إلا بعد أن تطبّقها النسخة المتماثلة.
- **اكشف التدفقات الميتة.** اتصال TCP نصف مفتوح قد يبدو حيًّا. استخدم [نبضة القلب](../نبضة-القلب/) أو رسائل إبقاء على الاتصال على تدفق المراقبة وأعد الاتصال حين تتوقف.
- **انشر إعادات الاتصال.** بعد إعادة تشغيل خادم، يعيد آلاف المراقبين الاتصال دفعة واحدة. أضف تراجعًا بارتعاش، كما يبدأ التأخير المضاعف في المثال بفعله.

## استخدامات معروفة

- يوفر etcd واجهة مراقبة برمجية عبر تدفقات gRPC بمراجعات، ومراقبات بادئات، وأخطاء ضغط، وإخطارات تقدم.
- يكشف خادم واجهة Kubernetes البرمجية المراقبة على كل نوع مورد باستخدام `resourceVersion`؛ وتنفذ مُخبِرات client-go السرد ثم المراقبة بذاكرات مؤقتة محلية.
- يدعم Apache ZooKeeper المراقبات على znodes، التي يصفها Hunt وزملاؤه بأنها محورية لبناء وصفات التنسيق بلا استطلاع.
- يسلّم Chubby من Google إخطارات الأحداث للعملاء لتغييرات محتوى الملفات، واكتساب الأقفال، والتحويل الاحتياطي للرئيس.
- يدعم HashiCorp Consul الاستعلامات الحاجبة المفهرسة بفهرس، صيغة استطلاع طويل للفكرة نفسها.

## أنماط ذات صلة

- [عقد الإيجار](../عقد-الإيجار/): ترتبط التسجيلات المراقبة عادةً بإيجارات، فيُحذف مفتاح العميل الميت ويسمع المراقبون بذلك.
- [السجل المنسوخ](../السجل-المنسوخ/): مصدر التغييرات المثبتة المرتبة التي تُبنى منها أحداث المراقبة.
- [القيمة ذات الإصدار](../القيمة-ذات-الإصدار/): تخزّن المراجعات التي تجعل الاستئناف وإزالة التكرار ممكنين.
- [نبضة القلب](../نبضة-القلب/): تكشف تدفقات المراقبة المكسورة والعملاء الموتى.
- [انتخاب القائد](../انتخاب-القائد/): يراقب التابعون مفتاح القائد لمعرفة تغييرات القيادة سريعًا.
- [قناة المقبس الواحد](../قناة-المقبس-الواحد/): تنتقل أحداث المراقبة لعميل عادةً عبر اتصال واحد مرتب.
- [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/): الفكرة المماثلة لقواعد بيانات العمل، تغذي الأنظمة اللاحقة بدلًا من عملاء التنسيق.
- [نقل الحالة المحمولة بالأحداث](../نقل-الحالة-المحمولة-بالأحداث/): تنشر الخدمات تغييرات الحالة أحداثًا؛ أما مراقبة الحالة فتجعل العملاء يشتركون في مخزن مشترك.

## المراجع وقراءات إضافية

- Unmesh Joshi، *Patterns of Distributed Systems*، Addison-Wesley، 2023. <https://martinfowler.com/books/patterns-distributed.html>
- Unmesh Joshi، «State Watch»، martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/state-watch.html>
- Patrick Hunt وMahadev Konar وFlavio P. Junqueira وBenjamin Reed، «ZooKeeper: Wait-free coordination for Internet-scale systems»، USENIX ATC 2010. <https://www.usenix.org/legacy/event/atc10/tech/full_papers/Hunt.pdf>
- Mike Burrows، «The Chubby lock service for loosely-coupled distributed systems»، OSDI 2006. <https://research.google/pubs/the-chubby-lock-service-for-loosely-coupled-distributed-systems/>
- توثيق etcd، «etcd API» (واجهة المراقبة البرمجية). <https://etcd.io/docs/v3.5/learning/api/>
- توثيق Kubernetes، «Kubernetes API Concepts» (الكشف الفعال عن التغييرات). <https://kubernetes.io/docs/reference/using-api/api-concepts/>
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994 (نمط Observer).
- ويكيبيديا، «Observer pattern». <https://en.wikipedia.org/wiki/Observer_pattern>
