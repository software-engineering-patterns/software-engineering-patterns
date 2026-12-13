---
title: اللقطة
slug: اللقطة
category: data
kind: pattern
summary: احفظ دوريًا الحالة المحسوبة لتجميعة مبنية على مصادر الأحداث حتى لا يعيد تحميلها إلا تشغيل الأحداث المسجلة بعد اللقطة.
aliases:
  - اللقطة
  - لقطة التجميعة
  - لقطة مصادر الأحداث
  - Snapshot
  - Aggregate Snapshot
  - Event Sourcing Snapshot
tags:
  - event-sourcing
  - performance
  - persistence
  - domain-driven-design
related:
  - مصادر-الأحداث
  - التجميعة
  - التذكار
  - العرض-المجسّد
  - التحكم-المتفائل-في-التزامن
  - القيمة-ذات-الإصدار
  - حدث-النطاق
---
# اللقطة

## ملخص

في نظام مبني على مصادر الأحداث، تُعاد بناء الحالة الحالية لتجميعة بإعادة تشغيل كل حدث في تدفقها. واللقطة نسخة محفوظة من تلك الحالة المعاد بناؤها عند موضع تدفق معروف. ولتحميل التجميعة، تقرأ أحدث لقطة ولا تعيد تشغيل إلا الأحداث التي جاءت بعدها، ما يحوّل تحميلًا ينمو مع تاريخ التدفق كله إلى تحميل لا ينمو إلا مع النشاط الأخير.

## أسماء أخرى

لقطة التجميعة (Aggregate Snapshot)، ولقطة مصادر الأحداث (Event Sourcing Snapshot). وتسمي بعض الأطر السجل المخزن «حدث لقطة»، مع أنه ليس حدث نطاق وينبغي ألا يُعامل كذلك أبدًا.

## الغرض

حدّ كلفة إعادة ترطيب تجميعة طويلة العمر مبنية على مصادر الأحداث، دون التخلي عن تدفق الأحداث مصدرَ حقيقة وحيدًا.

## المشكلة

تخيّل خدمة مخزون مستودع مبنية بـ[مصادر الأحداث](../مصادر-الأحداث/). كل وحدة حفظ مخزون (SKU) [التجميعة](../التجميعة/) بتدفقها الخاص: `StockReceived` و`StockReserved` و`ReservationReleased` و`StockShipped` و`StockAdjusted`. يراكم عنصر بطيء الحركة بضع مئات من الأحداث في السنة ويُحمّل في مللي ثانية. ويراكم عنصر رائج في مركز توزيع مزدحم مئات الأحداث يوميًا. وبعد سنتين، يحمل تدفقه 200,000 حدث.

يبدأ كل أمر ضد تلك الوحدة، سواء كان حجزًا من الدفع أو تأكيد شحن من الرصيف، بقراءة التدفق كله وطيّه في الكمية المتوفرة الحالية. وقراءة 200,000 حدث من [مخزن الأحداث](https://en.wikipedia.org/wiki/Event_store)، وفك تسلسلها، وتطبيقها تستغرق عدة مئات من المللي ثانية. فيرتفع زمن الدفع. والأسوأ أن العناصر الأسخن الأبطأ تحميلًا، فيتركز العمل بالضبط حيث الحركة أثقل، وتتسع نافذة تعارضات [التزامن المتفائل](https://en.wikipedia.org/wiki/Optimistic_concurrency_control) لأن كل أمر يقضي وقتًا أطول بين قراءة التدفق والإلحاق به.

لا شيء خاطئ في النموذج. الأحداث صحيحة والطي صحيح. والمشكلة محض أن كلفة إعادة التشغيل تنمو بلا حد للتجميعات التي تعيش طويلًا وتتغير كثيرًا.

## السياق والقوى المؤثرة

- **تدفق الأحداث مصدر الحقيقة.** أي شيء تضيفه يجب ألا ينافسه. وإن اختلفت اللقطة والأحداث، تفوز الأحداث.
- **كلفة إعادة التشغيل متناسبة مع طول التدفق.** لمعظم التجميعات تدفقات قصيرة ولا تحتاج مساعدة أبدًا؛ ولبضعها تدفقات طويلة جدًا.
- **يتغير شكل التجميعة في الذاكرة مع الوقت.** الحقول الجديدة، والحقول المعاد تسميتها، والعلل المصلحة في معالجات الأحداث كلها تغيّر معنى «الحالة الحالية». الأحداث حقائق مستقرة؛ وكائن الحالة المسلسل ليس كذلك.
- **يجب أن تبقى الكتابات رخيصة.** أخذ لقطة مع كل أمر يضاعف عمل الكتابة والتخزين لمكسب قليل.
- **يعتمد التحكم في التزامن على إصدار التدفق.** يجب أن تظل التجميعة تعرف الإصدار الدقيق الذي حُمّلت عنده حتى يمكن فحص إلحاقها التالي مقابله.
- **البساطة التشغيلية مهمة.** كل مخزن إضافي، ومهمة خلفية، وقاعدة إصدار شيء قد ينجرف أو ينكسر.

## الحل

إلى جانب تدفق الأحداث، احتفظ بمخزن لقطات يحمل، لكل تجميعة، الحالة المسلسلة عند إصدار تدفق معين. يصبح التحميل عملية بخطوتين: اجلب أحدث لقطة، ثم اقرأ الأحداث وطبّقها من إصدار اللقطة زائد واحد. وحفظ لقطة تحسين يُتخذ بموجب سياسة، لا خطوة تعتمد عليها الصحة أبدًا.

المشاركون:

- **التجميعة**: تعرف كيف تطبق الأحداث على حالتها، وكيف تصدّر تلك الحالة وتستوردها كائنًا عاديًا قابلًا للتسلسل.
- **مخزن الأحداث**: التدفق للإلحاق فقط لكل تجميعة، برقم إصدار لكل حدث.
- **مخزن اللقطات**: مفهرس بمعرّف التجميعة، يحمل أحدث لقطة (أو بضع أحدث لقطات)، كلٌّ منها موسوم بإصدار التدفق الذي تعكسه وإصدار مخطط لصيغة الحالة.
- **سياسة اللقطات**: تقرر متى تؤخذ لقطة، مثلًا كل N حدثًا، أو حين تستغرق إعادة التشغيل أطول من عتبة، أو عند حد عمل مثل نهاية الشهر.
- **المستودع**: [المستودع](../المستودع/) الذي يخفي كل هذا. يطلب المستدعون تجميعة بمعرّف ولا يرون أبدًا هل جاءت من لقطة.

تبقي قاعدتان النمط آمنًا. أولًا، اللقطة التي لا يمكن قراءتها (مفقودة، أو فاسدة، أو مكتوبة بإصدار مخطط أقدم) يُتخلص منها وتُعاد بناء التجميعة من التدفق الكامل. ثانيًا، اللقطات قابلة للتخلص: تستطيع حذفها كلها في أي وقت ويظل النظام يعمل، أبطأ فقط.

هذا مختلف عن نمط [التذكار](../التذكار/)، الذي يلتقط حالة كائن حتى تستطيع استعادتها لاحقًا، مثلًا لدعم التراجع. يستبدل التذكار التاريخ عادةً؛ وتجلس اللقطة فوق تاريخ كامل ولا تفعل سوى تقصير الطريق إلى الحاضر. وهو مختلف أيضًا عن [العرض المجسّد](../العرض-المجسّد/)، وهو إسقاط في جانب القراءة مشكّل للاستعلامات، كثيرًا ما يمتد عبر تجميعات كثيرة. واللقطة ذاكرة مؤقتة في جانب الكتابة لحالة اتخاذ القرار لتجميعة واحدة.

## البنية

```mermaid
sequenceDiagram
    participant H as Command handler
    participant R as Repository
    participant S as Snapshot store
    participant E as Event store
    H->>R: load(skuId)
    R->>S: latest snapshot for skuId
    S-->>R: state at version 199,800
    R->>E: read events after 199,800
    E-->>R: 200 events
    R-->>H: aggregate at version 200,000
    H->>R: save(aggregate)
    R->>E: append new events, expected version 200,000
    R->>S: save snapshot (policy says yes)
```

لا يتحدث معالج الأوامر إلا إلى المستودع. يقرأ المستودع لقطة إن وُجدت، ويعيد تشغيل ذيل التدفق، ويُرجع تجميعة حالية تمامًا مع إصدارها. وعند الحفظ، يُلحق أحداثًا جديدة بفحص الإصدار المتوقع ثم، إن وافقت السياسة، يكتب لقطة جديدة. وتحدث كتابة اللقطة بعد التزام الأحداث، ويُسجّل إخفاقها بدلًا من رميه، لأن الأحداث آمنة أصلًا.

## مثال

تكشف تجميعة المخزون `toSnapshot` و`fromSnapshot` حتى يستطيع المستودع حفظ حالتها واستعادتها. والحالة كائن عادي، منفصل عن قصد عن الصنف، حتى يكون التسلسل صريحًا.

```typescript
type InventoryEvent =
  | { type: "StockReceived"; quantity: number }
  | { type: "StockReserved"; reservationId: string; quantity: number }
  | { type: "ReservationReleased"; reservationId: string }
  | { type: "StockShipped"; reservationId: string };

interface InventoryState {
  onHand: number;
  reservations: Record<string, number>;
}

const SNAPSHOT_SCHEMA_VERSION = 2; // bump whenever InventoryState changes shape

export class InventoryItem {
  private state: InventoryState = { onHand: 0, reservations: {} };
  private pending: InventoryEvent[] = [];

  private constructor(public readonly skuId: string, public version: number) {}

  static empty(skuId: string): InventoryItem {
    return new InventoryItem(skuId, 0);
  }

  static fromSnapshot(skuId: string, state: InventoryState, version: number): InventoryItem {
    const item = new InventoryItem(skuId, version);
    item.state = structuredClone(state);
    return item;
  }

  toSnapshot(): InventoryState {
    return structuredClone(this.state);
  }

  get available(): number {
    const reserved = Object.values(this.state.reservations).reduce((a, b) => a + b, 0);
    return this.state.onHand - reserved;
  }

  reserve(reservationId: string, quantity: number): void {
    if (quantity <= 0) throw new Error("Quantity must be positive");
    if (quantity > this.available) throw new Error(`Only ${this.available} available`);
    this.raise({ type: "StockReserved", reservationId, quantity });
  }

  apply(event: InventoryEvent): void {
    const s = this.state;
    switch (event.type) {
      case "StockReceived":
        s.onHand += event.quantity;
        break;
      case "StockReserved":
        s.reservations[event.reservationId] = event.quantity;
        break;
      case "ReservationReleased":
        delete s.reservations[event.reservationId];
        break;
      case "StockShipped":
        s.onHand -= s.reservations[event.reservationId] ?? 0;
        delete s.reservations[event.reservationId];
        break;
    }
  }

  takePending(): InventoryEvent[] {
    const events = this.pending;
    this.pending = [];
    return events;
  }

  private raise(event: InventoryEvent): void {
    this.apply(event);
    this.pending.push(event);
  }
}
```

يملك المستودع سياسة اللقطات وقواعد الرجوع. ومخزن الأحداث ومخزن اللقطات واجهتان صغيرتان حتى لا يعتمد المثال على أي منتج معين.

```typescript
interface StoredEvent { version: number; event: InventoryEvent }

interface EventStore {
  read(streamId: string, afterVersion: number): AsyncIterable<StoredEvent>;
  append(streamId: string, events: InventoryEvent[], expectedVersion: number): Promise<number>;
}

interface SnapshotRecord {
  streamId: string;
  version: number;
  schemaVersion: number;
  state: unknown;
  takenAt: string;
}

interface SnapshotStore {
  latest(streamId: string): Promise<SnapshotRecord | undefined>;
  save(record: SnapshotRecord): Promise<void>;
}

export class InventoryRepository {
  constructor(
    private readonly events: EventStore,
    private readonly snapshots: SnapshotStore,
    private readonly snapshotEvery = 500,
  ) {}

  async load(skuId: string): Promise<InventoryItem> {
    const streamId = `inventory-${skuId}`;
    const snapshot = await this.snapshots.latest(streamId).catch(() => undefined);

    const item =
      snapshot && snapshot.schemaVersion === SNAPSHOT_SCHEMA_VERSION
        ? InventoryItem.fromSnapshot(skuId, snapshot.state as InventoryState, snapshot.version)
        : InventoryItem.empty(skuId); // stale or missing snapshot: replay everything

    for await (const { version, event } of this.events.read(streamId, item.version)) {
      item.apply(event);
      item.version = version;
    }
    return item;
  }

  async save(item: InventoryItem): Promise<void> {
    const streamId = `inventory-${item.skuId}`;
    const events = item.takePending();
    if (events.length === 0) return;

    const before = item.version;
    item.version = await this.events.append(streamId, events, before);

    // Snapshot when this save crossed a multiple of snapshotEvery.
    if (Math.floor(item.version / this.snapshotEvery) > Math.floor(before / this.snapshotEvery)) {
      try {
        await this.snapshots.save({
          streamId,
          version: item.version,
          schemaVersion: SNAPSHOT_SCHEMA_VERSION,
          state: item.toSnapshot(),
          takenAt: new Date().toISOString(),
        });
      } catch (error) {
        console.warn(`snapshot failed for ${streamId}; events are safe`, error);
      }
    }
  }
}
```

لا يبدو معالج الأوامر الذي يستخدمه مختلفًا عن معالج بلا لقطات، وهذا هو المقصود.

```typescript
async function reserveStock(
  repo: InventoryRepository,
  skuId: string,
  reservationId: string,
  quantity: number,
): Promise<void> {
  const item = await repo.load(skuId);
  item.reserve(reservationId, quantity);
  await repo.save(item); // throws on a version conflict; the caller retries the command
}
```

ثلاث تفاصيل مهمة. يعني فحص إصدار المخطط أن نشر شكل `InventoryState` جديد يرجع بصمت إلى إعادة التشغيل الكاملة حتى تُكتب لقطات جديدة، بدلًا من تحميل هراء. وتُكتب اللقطة فقط بعد نجاح الإلحاق، فلا تعكس أبدًا أحداثًا رُفضت. ويضمن اختبار «عبور مضاعف» أخذ لقطة حتى حين يُلحق حفظ واحد عدة أحداث ويتخطى الحد الدقيق.

## متى تستخدمه

- حين تكون لبعض التجميعات تدفقات طويلة بما يكفي لأن يضر تحميلها بالزمن أو الإنتاجية بشكل قابل للقياس، وقد قسته.
- حين تكون التدفقات الطويلة نتيجة طبيعية للمجال، مثل حساب مصرفي، أو عنصر مخزون، أو اشتراك طويل الأمد، لا خطأ نمذجة.
- حين تكون حالة التجميعة مدمجة مقارنةً بتاريخها، فتكون اللقطة أرخص قراءة بكثير من الأحداث التي تستبدلها.
- حين تحتاج بدايات باردة سريعة للتجميعات التي تحمّلها في الذاكرة خدمات بأسلوب الممثلين أو ذات حالة.

## متى لا تستخدمه

- حين تكون تدفقاتك قصيرة. لمعظم التجميعات في نظام منمذج جيدًا عشرات أو مئات الأحداث، وإعادة التشغيل سريعة أصلًا.
- حين يكون التدفق طويلًا لأن حد التجميعة خاطئ. فـ«الحساب» الذي يحمل كل معاملة لعشر سنوات قد يُنمذج أفضل تسلسلًا من الفترات المحاسبية، كلٌّ منها تدفقه الخاص الذي يُغلق برصيد مرحَّل.
- حين تحتاج نماذج قراءة صديقة للاستعلامات. ابنِ [العرض المجسّد](../العرض-المجسّد/) أو إسقاطًا بدلًا من ذلك؛ فاللقطات لجانب الكتابة.
- حين تتغير صيغة الحالة باستمرار ولا تستطيع تحمل انضباط إصدار اللقطات وإبطالها.
- بديلًا عن سياسة أرشفة أو احتفاظ. فاللقطات لا تتيح لك حذف الأحداث القديمة ما لم تتبنَّ ذلك عمدًا قرار تصميم منفصلًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يصبح زمن التحميل ثابتًا تقريبًا للتجميعات طويلة العمر | مخزن ثانٍ للتشغيل، والنسخ الاحتياطي، والمراقبة |
| يحتفظ بتاريخ الأحداث الكامل مصدرًا للحقيقة | يجب إصدار مخطط اللقطات إلى جانب شيفرة التجميعة |
| يمكن إضافته لاحقًا، خلف المستودع، دون تغيير المستدعين | قد تخفي لقطة معيبة علة في معالجات الأحداث حتى يُتخلص من اللقطة |
| يقصّر نافذة القراءة ثم الإلحاق، مقللًا تعارضات التزامن | عمل كتابة وتخزين إضافيان، زائد سياسة للضبط |
| قابل للتخلص: احذف اللقطات ويعيد النظام بناءها | يغري الفرق بتخطي إصلاح حدود التجميعات الضعيفة |

التوتر المحوري بين سرعة التحميل ونقاء امتلاك مصدر حقيقة واحد. كل لقطة تفسير مخزن مؤقتًا للأحداث بإصدار معين من شيفرتك. وحين تتغير تلك الشيفرة، قد تكون الذاكرة المؤقتة خاطئة بطرق يصعب رؤيتها، لأن اللقطة تخفي إعادة التشغيل التي كانت ستكشف الفرق. أبقِ التوتر قابلًا للإدارة بمعاملة اللقطات ذاكرةً مؤقتة حصرًا: ضع لها إصدارات، وتخلص منها بحرية، وأعد البناء من الأحداث في الاختبارات، ولا تدع أي منطق عمل يعتمد على وجود لقطة.

## ملاحظات التنفيذ

- **قِس أولًا.** تتبّع عدد الأحداث المعاد تشغيلها لكل تحميل ومدة التحميل. والتقط لقطات فقط لفئات التدفقات حيث تبرر الأرقام ذلك.
- **ضع إصدارًا لصيغة اللقطة.** خزّن إصدار مخطط مع كل لقطة وتجاهل اللقطات ذات الإصدار المجهول أو الأقدم. ترقية اللقطات القديمة ممكنة لكنها لا تستحق عادةً؛ فإعادة البناء أبسط.
- **التقط اللقطات لاتزامنيًا إن كانت الكتابات ساخنة.** يستطيع عامل خلفي مشترك في تدفق الأحداث كتابة اللقطات خارج النطاق حتى لا يدفع مسار الأوامر ثمنها أبدًا.
- **احتفظ ببضع، لا واحدة.** الاحتفاظ بآخر لقطتين أو ثلاث لكل تدفق يتيح لك التعافي من لقطة سيئة بلا إعادة تشغيل كاملة.
- **اختبر المسارين.** اختبار بأسلوب الخصائص يبني تجميعة من إعادة التشغيل الكاملة ومن لقطة زائد ذيل، ويقارن النتائج، يلتقط الحالة المحسوبة لكن غير المسلسلة.
- **استبعد البيانات المشتقة والعابرة.** سلسل فقط ما تحتاجه التجميعة لاتخاذ القرارات. الذاكرات المؤقتة، والخدمات المحقونة، والأحداث المعلقة لا تنتمي إلى لقطة.
- **إغلاق الدفاتر بديل.** لمجالات كثيرة فترات طبيعية. إنهاء تدفق بحدث ملخص وبدء آخر جديد يبقي التدفقات قصيرة بلا مخزن لقطات منفصل، وكثيرًا ما يكون هذا الخيار الأنظف.

## استخدامات معروفة

- يدعم Axon Framework مشغلات لقطات قابلة للتهيئة، مثلًا بعد عدد حدّي من الأحداث، للتجميعات المبنية على مصادر الأحداث.
- تتيح Akka Persistence، وتفرعها مفتوح المصدر Apache Pekko Persistence، للممثلين الدائمين حفظ لقطات لتسريع التعافي.
- يستطيع Marten، قاعدة بيانات المستندات ومخزن الأحداث لـ.NET على PostgreSQL، تخزين إسقاطات تجميعات تعمل لقطاتٍ.
- يحفظ مستخدمو EventStoreDB (الآن KurrentDB) عادةً اللقطات في تدفق منفصل لكل تجميعة؛ وتناقش مدونة المورد المفاضلات.

## أنماط ذات صلة

- [مصادر الأحداث](../مصادر-الأحداث/): النمط الذي تحسّنه اللقطات؛ وبلا مصادر الأحداث لا شيء لإعادة تشغيله.
- [التجميعة](../التجميعة/): الوحدة التي تُلتقط لها اللقطة؛ وكثيرًا ما يجعل حد التجميعة الجيد اللقطات غير ضرورية.
- [التذكار](../التذكار/): يلتقط حالة كائن لاستعادتها لاحقًا، عادةً مستبدلًا التاريخ بدلًا من تلخيصه.
- [العرض المجسّد](../العرض-المجسّد/): نتيجة محسوبة مسبقًا في جانب القراءة، كثيرًا ما تمتد عبر تجميعات كثيرة، حيث تخدم اللقطة جانب الكتابة لتجميعة واحدة.
- [التحكم المتفائل في التزامن](../التحكم-المتفائل-في-التزامن/): إصدار التدفق المخزن في اللقطة هو ما يجعل الإلحاق التالي قابلًا للفحص.
- [حدث النطاق](../حدث-النطاق/): الحقائق التي تلخصها اللقطة؛ واللقطة ليست أبدًا حدث نطاق بحد ذاتها.
- [القيمة ذات الإصدار](../القيمة-ذات-الإصدار/): الفكرة العامة لقرن قيمة بالإصدار الذي أنتجها.

## المراجع وقراءات إضافية

- Greg Young، «CQRS Documents»، 2010، التي تناقش تخزين الأحداث واللقطات المتدحرجة. <https://cqrs.files.wordpress.com/2010/11/cqrs_documents.pdf>
- Martin Fowler، «Event Sourcing»، martinfowler.com، 2005. <https://martinfowler.com/eaaDev/EventSourcing.html>
- Microsoft، «Event Sourcing pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/event-sourcing>
- Oskar Dudycz، «Snapshots in Event Sourcing»، مدونة Event Store (Kurrent)، 2021. <https://www.kurrent.io/blog/snapshots-in-event-sourcing>
- Vaughn Vernon، *Implementing Domain-Driven Design*، Addison-Wesley، 2013. يغطي التجميعات المبنية على مصادر الأحداث وحفظها.
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003.
- توثيق Marten، «Aggregate Projections». <https://martendb.io/events/projections/aggregate-projections.html>
