---
title: مصادر الأحداث
slug: مصادر-الأحداث
category: architecture
kind: pattern
summary: خزّن كل تغيير على كيان حدثًا غير قابل للتغيير في سجل للإلحاق فقط، واشتق الحالة الحالية بإعادة تشغيل تلك الأحداث.
aliases:
  - مصادر الأحداث
  - تخزين الأحداث مصدرًا
  - Event Sourcing
tags:
  - data
  - audit
  - domain-driven-design
  - persistence
related:
  - فصل-مسؤولية-الأوامر-والاستعلامات
  - اللقطة
  - حدث-النطاق
  - التجميعة
  - المعمارية-الموجهة-بالأحداث
  - نقل-الحالة-المحمولة-بالأحداث
  - صندوق-الصادر-المعاملاتي
  - التذكار
---
# مصادر الأحداث

## ملخص

تخزّن مصادر الأحداث تاريخ الكيان بدلًا من أحدث حالته. فكل تغيير يُسجَّل حدثًا غير قابل للتغيير، مثل `StockReceived` أو `StockReserved`، يُلحق بتيار خاص بالكيان، وتُحسب الحالة الحالية بإعادة تشغيل التيار. فتكسب تاريخًا كاملًا جديرًا بالثقة، والقدرة على السؤال عن الحالة في أي لحظة سابقة، ومصدرًا طبيعيًا للأحداث لأجزاء أخرى من النظام. وتدفع ثمن ذلك نموذج استمرارية مختلفًا جدًا أصعب استعلامًا، وتطويرًا، وشرحًا.

## الغرض

جعل تسلسل حقائق العمل نظام السجل، حتى تكون الحالة عرضًا مشتقًا قابلًا لإعادة الإنتاج لما حدث بدلًا من قيمة قابلة للتغيير تنسى كيف وصلت إلى هناك.

## المشكلة

تتتبع شركة توزيع مستويات المخزون لكل منتج لكل مستودع في جدول `stock` بصف لكل صنف وعمود `on_hand`. تحجز الطلبات المخزون، وتضيف الاستلامات إليه، وتصححه الجرود الدورية. وكل عملية تقرأ الصف، وتحسب رقمًا جديدًا، وتكتبه عائدًا.

في يوم اثنين، يبلّغ المستودع أن منصة من 240 مثقابًا موجودة فعليًا على الرف بينما يقول النظام 12. وتريد المالية معرفة متى أخطأ الرقم وأي عملية فعلت ذلك. ولا يستطيع الجدول القول: فهو لا يحمل إلا أحدث قيمة. فيضيف الفريق جدول `audit` يكتبه مُطلِق، ثم يكتشف أن بعض مسارات الشيفرة تتجاوز المُطلِق، وأن صفوف التدقيق تسجّل تغييرات الأعمدة لا نية العمل («تغيّر on_hand من 252 إلى 12» بدلًا من «تأكيد الحجز للطلب 5531»)، وأن أحدًا لا يثق بجدول التدقيق بقدر الجدول الرئيسي، لأنه أثر جانبي.

وتتراكم طلبات أخرى. يريد المحللون معرفة كم يبقى المخزون عادةً محجوزًا قبل الشحن. وتحتاج خدمة تقارير جديدة إلى تغذية بكل تغيير في المخزون. وأفرط خلل في شيفرة الحجز في حجز المخزون لثلاثة أيام، ويحتاج الفريق إلى إعادة حساب ما كانت ستكون عليه المستويات الصحيحة. وكلها أسئلة عن التاريخ، ونموذج يكتب فوق الحالة قد رمى ذلك التاريخ.

## السياق والقوى المؤثرة

- **للتاريخ قيمة عمل.** يريد التدقيق، وحل النزاعات، والتحليلات، والتصحيح كلها معرفة ما حدث، بالترتيب، ولماذا.
- **أثر التدقيق المنفصل ينحرف.** حين يكون السجل منتجًا ثانويًا للحالة، قد يختلفان، وتفوز الحالة افتراضيًا.
- **تحتاج أنظمة أخرى إلى إشعارات التغيير.** نشر التغييرات بموثوقية بجانب تحديثات الحالة صعب حين يكونان كتابتين منفصلتين.
- **الاستعلامات تريد الحالة الحالية.** تسأل أغلب الشاشات «كم المتوفر الآن؟»، وهو ما يجيب عنه سجل أحداث خام بشكل سيئ.
- **الأحداث أبدية.** ما إن يُسجَّل حدث، يجب أن يبقى شكله مقروءًا، حتى مع تغير نموذج النطاق لسنوات.
- **ما زال التزامن مهمًا.** يجب ألا ينجح حجزان كلاهما على آخر وحدة في المخزون.

## الحل

عامل الأحداث مصدرًا للحقيقة. لكل كيان (عادةً [التجميعة](../التجميعة/)) احتفظ بتيار أحداث للإلحاق فقط. ولمعالجة أمر، حمّل التيار، واطوِ الأحداث في الحالة الحالية، وقرّر أي الأحداث الجديدة ينتجها الأمر، وألحقها. لا تحدّث حدثًا ولا تحذفه أبدًا؛ فالتصحيحات أحداث جديدة، كقيد التسوية عند المحاسب لا كممحاة.

المشاركون:

- **الأحداث**: سجلات غير قابلة للتغيير لحقائق العمل، مسمّاة بصيغة الماضي، تحمل البيانات اللازمة لتطبيقها.
- **تيار الأحداث**: الأحداث المرتبة لكيان واحد، يُعرَّف بمعرّف تيار مثل `stock-WH1-DRILL-18V`.
- **مخزن الأحداث**: قاعدة بيانات [للإلحاق فقط](https://en.wikipedia.org/wiki/Append-only) من التيارات تدعم قراءة تيار والإلحاق بإصدار متوقع، ما يمنحك [التحكم المتفائل في التزامن](https://en.wikipedia.org/wiki/Optimistic_concurrency_control).
- **التجميعة**: دالة خالصة من الأحداث الماضية إلى الحالة الحالية (تُسمّى كثيرًا `evolve` أو `apply`)، مع منطق قرار يحوّل أمرًا والحالة الحالية إلى أحداث جديدة.
- **الإسقاطات**: مشتركون يقرأون الأحداث ويبنون نماذج قراءة ملائمة للاستعلام، ولهذا تسافر مصادر الأحداث كثيرًا مع [فصل مسؤولية الأوامر والاستعلامات](../فصل-مسؤولية-الأوامر-والاستعلامات/).
- **اللقطات** (اختيارية): حالات محفوظة دوريًا تتيح تحميل التيارات الطويلة بسرعة؛ انظر [اللقطة](../اللقطة/).

كن واضحًا في كيف يختلف هذا عن الأفكار المجاورة. تستخدم [المعمارية الموجهة بالأحداث](../المعمارية-الموجهة-بالأحداث/) الأحداث *للتواصل* بين المكوّنات؛ وتستخدمها مصادر الأحداث *لاستمرار* الحالة، ويمكن لنظام فعل أيٍّ منهما دون الآخر. و[نقل الحالة المحمولة بالأحداث](../نقل-الحالة-المحمولة-بالأحداث/) تتعلق بوضع بيانات كافية في أحداث التكامل حتى لا يحتاج المستهلكون إلى معاودة الاستدعاء. وسجل التدقيق يسجّل التغييرات بجانب الحالة؛ وفي مصادر الأحداث، السجل *هو* الحالة. ويؤكد وصف مارتن فاولر الأصلي عام 2005 أيضًا الثمرة: بالسجل الكامل تستطيع إعادة بناء الحالة من الصفر، والاستعلام عن الحالة في أي نقطة زمنية، وإعادة تشغيل الأحداث بمنطق مصحح.

## البنية

```mermaid
sequenceDiagram
    participant C as Command handler
    participant S as Event store
    participant A as Aggregate (fold)
    participant P as Projection
    C->>S: read stream stock-WH1-DRILL-18V
    S-->>C: events 1..n (version n)
    C->>A: fold events, then decide(command)
    A-->>C: new events
    C->>S: append(new events, expectedVersion n)
    S-->>C: ok, or concurrency conflict
    S-->>P: new events (subscription)
    P->>P: update read model
```

يقرأ معالج الأوامر التيار ويسجّل إصداره. ويعيد بناء الحالة بطي الأحداث، ويطلب من التجميعة أن تقرر، ولا يلحق الأحداث الناتجة إلا إن كان التيار ما زال عند الإصدار الذي قرأه. فإن ألحق كاتب آخر أولًا، يرفض المخزن الإلحاق ويعيد المعالج التحميل ويحاول مجددًا. وتشترك الإسقاطات في المخزن وتبني عروض الحالة الحالية التي تستخدمها الاستعلامات.

## مثال

النطاق مخزون منتج واحد في مستودع واحد. والأحداث كائنات عادية قابلة للتسلسل. وتُشتق الحالة بدالة `evolve` خالصة، والقرارات دوال خالصة أيضًا، ما يجعل المنطق الأساسي تافه الاختبار.

```typescript
type StockEvent =
  | { type: "StockReceived"; quantity: number; purchaseOrderId: string }
  | { type: "StockReserved"; quantity: number; orderId: string }
  | { type: "ReservationReleased"; orderId: string }
  | { type: "StockShipped"; orderId: string }
  | { type: "StockCounted"; countedOnHand: number; countedBy: string };

interface RecordedEvent {
  streamId: string;
  version: number;
  recordedAt: string;
  event: StockEvent;
}

interface StockState {
  onHand: number;
  reservations: Map<string, number>; // orderId -> quantity
}

const initialState = (): StockState => ({ onHand: 0, reservations: new Map() });

function evolve(state: StockState, event: StockEvent): StockState {
  const reservations = new Map(state.reservations);
  switch (event.type) {
    case "StockReceived":
      return { onHand: state.onHand + event.quantity, reservations };
    case "StockReserved":
      reservations.set(event.orderId, event.quantity);
      return { onHand: state.onHand, reservations };
    case "ReservationReleased":
      reservations.delete(event.orderId);
      return { onHand: state.onHand, reservations };
    case "StockShipped": {
      const quantity = reservations.get(event.orderId) ?? 0;
      reservations.delete(event.orderId);
      return { onHand: state.onHand - quantity, reservations };
    }
    case "StockCounted":
      return { onHand: event.countedOnHand, reservations };
  }
}

const available = (s: StockState): number =>
  s.onHand - [...s.reservations.values()].reduce((sum, q) => sum + q, 0);

function reserve(state: StockState, orderId: string, quantity: number): StockEvent[] {
  if (state.reservations.has(orderId)) return []; // already reserved: idempotent
  if (quantity <= 0) throw new Error("Quantity must be positive");
  if (available(state) < quantity) {
    throw new Error(`Only ${available(state)} available, ${quantity} requested`);
  }
  return [{ type: "StockReserved", quantity, orderId }];
}
```

لا يحتاج مخزن الأحداث إلا إلى عمليتين. وتعرض هذه النسخة في الذاكرة العقد الأساسي، بما في ذلك فحص الإصدار المتوقع الذي يمنع كاتبين من حجز آخر الوحدات كليهما.

```typescript
class ConcurrencyError extends Error {}

interface EventStore {
  read(streamId: string): Promise<RecordedEvent[]>;
  append(streamId: string, expectedVersion: number, events: StockEvent[]): Promise<number>;
}

class InMemoryEventStore implements EventStore {
  private readonly streams = new Map<string, RecordedEvent[]>();

  async read(streamId: string): Promise<RecordedEvent[]> {
    return [...(this.streams.get(streamId) ?? [])];
  }

  async append(streamId: string, expectedVersion: number, events: StockEvent[]): Promise<number> {
    const stream = this.streams.get(streamId) ?? [];
    if (stream.length !== expectedVersion) {
      throw new ConcurrencyError(`${streamId} is at ${stream.length}, expected ${expectedVersion}`);
    }
    const recordedAt = new Date().toISOString();
    for (const event of events) {
      stream.push({ streamId, version: stream.length + 1, recordedAt, event });
    }
    this.streams.set(streamId, stream);
    return stream.length;
  }
}

async function handle(
  store: EventStore,
  streamId: string,
  decide: (state: StockState) => StockEvent[],
  attempts = 3,
): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    const history = await store.read(streamId);
    const state = history.reduce((s, r) => evolve(s, r.event), initialState());
    const newEvents = decide(state);
    if (newEvents.length === 0) return;
    try {
      await store.append(streamId, history.length, newEvents);
      return;
    } catch (error) {
      if (!(error instanceof ConcurrencyError) || attempt >= attempts) throw error;
    }
  }
}

// Usage
const store = new InMemoryEventStore();
const drills = "stock-WH1-DRILL-18V";

await handle(store, drills, () => [{ type: "StockReceived", quantity: 252, purchaseOrderId: "po-311" }]);
await handle(store, drills, (s) => reserve(s, "ord-5531", 240));
await handle(store, drills, () => [{ type: "ReservationReleased", orderId: "ord-5531" }]);

// "When did the number change, and why?" is now a read, not an investigation.
for (const r of await store.read(drills)) {
  console.log(r.version, r.recordedAt, r.event.type);
}

// State as of any version: fold only the first n events.
const asOfVersion = (events: RecordedEvent[], n: number) =>
  events.slice(0, n).reduce((s, r) => evolve(s, r.event), initialState());
console.log(available(asOfVersion(await store.read(drills), 2))); // 12
```

صار لكل سؤال من قسم المشكلة إجابة مباشرة. يُظهر التيار بالضبط أي العمليات غيّرت المخزون ولماذا. ويمكن لإسقاط مشترك في المخزن تغذية خدمة التقارير. وإن كان في شيفرة الحجز خلل، تستطيع إصلاح `reserve`، والاحتفاظ بالأحداث التاريخية، وإعادة تشغيلها في نماذج قراءة مصححة.

## متى تستخدمه

- حين يكون تاريخ التغييرات جزءًا من العمل: دفاتر الأستاذ، والمخزون، والحجوزات، والمطالبات، والطلبات، وأي شيء يسأل فيه الناس «كيف وصلنا إلى هنا؟»
- حين تحتاج إلى [أثر تدقيق](https://en.wikipedia.org/wiki/Audit_trail) موثوق لا يمكن أن ينحرف عن البيانات التي يصفها.
- حين يحتاج عدة مستهلكين لاحقين إلى كل تغيير، ويتبين أن نشر تلك التغييرات بموثوقية من نموذج قائم على الحالة صعب.
- حين تريد الإجابة عن أسئلة زمنية («ماذا كنا نعرف في 3 مارس؟») أو إعادة بناء العروض بمنطق مصحح.
- حين يكون النطاق منمذجًا مسبقًا حول [حدث النطاق](../حدث-النطاق/)، ويفهم الفريق التجميعات والاتساق النهائي.

## متى لا تستخدمه

- للبيانات البسيطة من نوع CRUD حيث لا تهم إلا القيمة الحالية، مثل تفضيلات المستخدم أو البيانات المرجعية.
- حين يحتاج الفريق إلى استعلامات مخصصة عبر الكيانات ولا رغبة لديه في بناء الإسقاطات وتشغيلها.
- حين يجب محو البيانات حقًا عند الطلب (مثلًا بموجب قانون الخصوصية) ولا خطة لديك لذلك. فالسجلات للإلحاق فقط والمحو يتعارضان؛ وتوجد تقنيات مثل التمزيق التشفيري لكنها تضيف عملًا.
- للكيانات ذات التيارات الطويلة جدًا المزدحمة بلا نقطة طبيعية لإغلاقها أو التقاط لقطة لها.
- افتراضيًا للنظام كله. فمثل [فصل مسؤولية الأوامر والاستعلامات](../فصل-مسؤولية-الأوامر-والاستعلامات/)، تؤتي ثمارها في سياقات محدودة محددة وتكلّف في كل مكان آخر.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تاريخ كامل جدير بالثقة وأثر تدقيق بالبناء | نموذج استمرارية غير مألوف لأغلب المطورين والأدوات |
| يمكن إعادة بناء الحالة في أي نقطة زمنية | تحتاج استعلامات الحالة الحالية إلى إسقاطات، فالقراءات متسقة نهائيًا |
| تغذي الأحداث الإسقاطات، والتكاملات، والتحليلات مباشرة | مخططات الأحداث دائمة وتحتاج إلى إصدار وترقية |
| يمكن إصلاح الأخطاء وإعادة بناء العروض بإعادة التشغيل | تُحمّل التيارات الطويلة ببطء دون لقطات |
| الإلحاقات بسيطة والتنازع مرئي عبر الإصدارات | يتطلب محو البيانات الشخصية، وإصلاح الأحداث السيئة، تقنيات خاصة |

التوتر المحوري بين قيمة التاريخ وكلفة العيش معه. الكتابة فوق الحالة بسيطة لأنها تنسى؛ ومصادر الأحداث تتذكر كل شيء، فيصبح كل قرار عن اسم حدث وشكله التزامًا طويل الأمد. والفرق التي تنجح بها تُبقي الأحداث صغيرة، ومسمّاة بلغة العمل، ومرقّمة الإصدار عن قصد، وتستثمر مبكرًا في أدوات الإسقاط. والفرق التي تعاني عادةً تبنتها في كل مكان لأناقتها لا حيث استحق التاريخ ثمنه.

## ملاحظات التنفيذ

- **سمِّ الأحداث بلغة العمل وبصيغة الماضي.** يحكي `ReservationReleased` قصة؛ و`StockRowUpdated` لا.
- **أبقِ `evolve` خالصة وكلية.** يجب ألا ترمي استثناءً أبدًا لحدث قُبل مسبقًا، وإلا لن تستطيع تحميل التيار بعد ذلك.
- **رقّم إصدار مخططات الأحداث.** أضف حقولًا بشكل متوافق، واستخدم مرقّيات تحوّل أشكال الأحداث القديمة إلى جديدة عند القراءة بدلًا من إعادة كتابة التاريخ.
- **لا تستخدم اللقطات إلا عند القياس.** أغلب التيارات قصيرة. وحين لا تكون، خزّن لقطة كل N حدثًا؛ انظر [اللقطة](../اللقطة/).
- **انشر من المخزن، لا بجانبه.** ينبغي أن تقرأ الإسقاطات والتكاملات اشتراك مخزن الأحداث أو سجله العام، ما يتجنب الكتابات المزدوجة. وإن كان يجب أن تنشر إلى سمسار منفصل، استخدم [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/).
- **افصل الأحداث الداخلية عن أحداث التكامل.** أحداث النطاق في التيار خاصة بالتجميعة؛ وانشر عقدًا مستقرًا مصممًا عن قصد للخدمات الأخرى.
- **اختبر بـ«بفرض، وعندما، فإن».** بفرض هذه الأحداث الماضية، وعندما يصل هذا الأمر، فتوقّع هذه الأحداث الجديدة (أو هذا الخطأ). وتجعل الدوال الخالصة أعلاه هذه الاختبارات سطرًا واحدًا.

## استخدامات معروفة

- تطبّق دفاتر الأستاذ المحاسبية وأنظمة التحكم بالإصدارات مثل Git الفكرة نفسها: الحالة الحالية مشتقة من تاريخ غير قابل للتغيير من التغييرات.
- EventStoreDB (الآن KurrentDB)، قاعدة بيانات مصممة لتيارات مصادر الأحداث، أنشأتها شركة غريغ يونغ.
- يوفّر Axon Framework وMarten (مخزن أحداث على PostgreSQL لـ.NET) تجميعات وإسقاطات قائمة على مصادر الأحداث.
- يوثّق Azure Architecture Center من Microsoft النمط بإرشادات عن الاتساق وإصدار الأحداث.

## أنماط ذات صلة

- [فصل مسؤولية الأوامر والاستعلامات](../فصل-مسؤولية-الأوامر-والاستعلامات/): الطريقة المعتادة لخدمة استعلامات الحالة الحالية من نظام قائم على مصادر الأحداث.
- [اللقطة](../اللقطة/): تسرّع تحميل التيارات الطويلة بحفظ حالة دورية.
- [حدث النطاق](../حدث-النطاق/): حقائق العمل التي تخزّنها مصادر الأحداث.
- [التجميعة](../التجميعة/): حد الاتساق الذي يملك كل تيار أحداث.
- [المعمارية الموجهة بالأحداث](../المعمارية-الموجهة-بالأحداث/): تستخدم الأحداث للتواصل؛ مكملة لكنها متمايزة عن استخدامها للتخزين.
- [نقل الحالة المحمولة بالأحداث](../نقل-الحالة-المحمولة-بالأحداث/): أحداث تكامل تحمل الحالة إلى خدمات أخرى.
- [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/): نشر موثوق حين يكون مخزن الأحداث والسمسار منفصلين.
- [التذكار](../التذكار/): يلتقط لقطات الحالة للتراجع؛ وتلتقط مصادر الأحداث التغييرات بدلًا من ذلك.

## المراجع وقراءات إضافية

- Martin Fowler، «Event Sourcing»، martinfowler.com، 2005. <https://martinfowler.com/eaaDev/EventSourcing.html>
- Greg Young، «CQRS Documents»، 2010. يتناول مصادر الأحداث نموذجَ تخزين خلف CQRS. <https://cqrs.files.wordpress.com/2010/11/cqrs_documents.pdf>
- Microsoft، «Event Sourcing pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/event-sourcing>
- Chris Richardson، «Pattern: Event sourcing»، microservices.io. <https://microservices.io/patterns/data/event-sourcing.html>
- Martin Fowler، «What do you mean by Event-Driven?»، martinfowler.com، 2017. <https://martinfowler.com/articles/201701-event-driven.html>
- Vaughn Vernon، *Implementing Domain-Driven Design*، Addison-Wesley، 2013. يتناول الملحق A التجميعات مع مصادر الأحداث.
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017. يناقش الفصل 11 مصادر الأحداث وتيارات التغيير.
