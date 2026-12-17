---
title: العرض المجسّد
slug: العرض-المجسّد
category: cloud
kind: pattern
summary: احسب مسبقًا البيانات التي يحتاجها استعلام وخزّنها، بالشكل الذي يحتاجه، حتى تبقى القراءات سريعة حتى حين تكون بيانات المصدر مبعثرة أو مخزنة بصيغة يصعب الاستعلام عنها.
aliases:
  - العرض المادي
  - نموذج القراءة
  - الإسقاط
  - Materialized View
  - Read Model
  - Projection
tags:
  - data
  - performance
  - cqrs
  - eventual-consistency
related:
  - فصل-مسؤولية-الأوامر-والاستعلامات
  - مصادر-الأحداث
  - جدول-الفهرس
  - التخزين-المؤقت-الجانبي
  - إلغاء-التطبيع
  - التقاط-تغيّر-البيانات
  - نقل-الحالة-المحمولة-بالأحداث
---
# العرض المجسّد

## ملخص

العرض المادي نسخة من البيانات أعيد تشكيلها مسبقًا لنوع معين من الاستعلامات. فبدلًا من الربط، والترشيح، والتجميع وقت القراءة، تؤدي ذلك العمل مرة واحدة حين تتغير بيانات المصدر وتخزّن النتيجة. فتصبح القراءات عمليات بحث رخيصة؛ وتنتقل التكلفة إلى مسار الكتابة وإلى إبقاء العرض محدّثًا.

## أسماء أخرى

نموذج القراءة (Read model) والإسقاط (projection)، خصوصًا في الأنظمة المبنية بـ[فصل مسؤولية الأوامر والاستعلامات](../فصل-مسؤولية-الأوامر-والاستعلامات/) أو [مصادر الأحداث](../مصادر-الأحداث/). وتستخدم منتجات قواعد البيانات «العرض المادي» (materialized view) لنسخة مدمجة يديرها المحرك من الفكرة نفسها؛ و«العرض المفهرس» (indexed view) هو مصطلح SQL Server.

## الغرض

خدمة استعلام محدد، أو متكرر، أو مكلف من تخزين يحمل الجواب أصلًا، حتى يبقى نموذج البيانات الذي تكتب إليه محسّنًا للكتابة، ولا يدفع الاستعلام ثمن ذلك الخيار.

## المشكلة

تخيّل متجرًا إلكترونيًا تعيش طلباته في قاعدة بيانات مستندات. يحمل كل مستند طلب معرّف العميل، والبنود، والأسعار، والحالة. وذلك النموذج ممتاز لوضع طلب وتحديثه: مستند واحد، وكتابة واحدة، بلا ربط.

الآن تحتاج صفحة الحساب أن تعرض لكل عميل ملخصًا: كم طلبًا وضع، وكم أنفق هذا العام، وما كان أحدث طلب له، وكم طلبًا لا يزال في الطريق. ومع النموذج الحالي، تحمّل كل مشاهدة صفحة كل طلب لذلك العميل وتجمع الأشياء. ولعميل بثلاثة طلبات هذا مقبول. ولحساب أعمال بـ40,000 طلب يستغرق ثوانٍ، ويقرأ ميغابايتات، ويعمل مع كل تحميل صفحة. ولوحة الدعم بالمشكلة نفسها عبر كل العملاء، ويريد فريق المالية الإيرادات لكل منتج لكل يوم، ما يعني مسح كل طلب وُضع على الإطلاق.

تستطيع تغيير مخطط الطلبات ليلائم تلك الاستعلامات، لكن حينها يسوء مسار الكتابة، وسيريد الاستعلام التالي شكلًا مختلفًا على أي حال. وتستطيع إضافة ذاكرة مؤقتة، لكن الذاكرة المؤقتة تخزّن نتيجة الاستعلام البطيء بعد الحدث؛ فتبقى القراءة الأولى بطيئة، ولا تزال تحتاج معرفة متى ترمي القيمة المخزنة. والمسألة المحورية أن البيانات مخزنة بالشكل الذي يلائم الكاتب، ويريد القارئ شكلًا مختلفًا.

## السياق والقوى المؤثرة

- **تريد نماذج الكتابة ونماذج القراءة أشكالًا مختلفة.** التخزين المطبَّع أو الموجه بالمجاميع يجعل التحديثات آمنة وبسيطة؛ وتريد الاستعلامات البيانات مربوطة، ومرشحة، ومجمّعة مسبقًا.
- **تعمل بعض الاستعلامات أكثر بكثير مما تتغير البيانات.** دفع التكلفة الكاملة مع كل قراءة هدر حين يتغير الجواب نادرًا.
- **قد تكون بيانات المصدر مبعثرة عبر مخازن أو خدمات.** الاستعلام الذي يحتاج بيانات من الطلبات، والعملاء، والشحن لا يستطيع الربط عبر ثلاث قواعد بيانات برخص، أو لا يستطيع إطلاقًا.
- **لا تستطيع بعض المخازن تشغيل الاستعلام.** توفر مخازن المفتاح والقيمة، وتخزين الكائنات، وكثير من قواعد NoSQL قدرات استعلام محدودة.
- **الطزاجة مهمة، لكن نادرًا حتى الميلي ثانية.** تتحمل شاشات قراءة كثيرة عرضًا يتأخر عن المصدر ثانية أو دقيقة.
- **كل نسخة من البيانات عبء.** يجب إبقاء كل نسخة مشتقة صحيحة، وإعادة بنائها بعد العلل، وتأمينها كالأصل.

## الحل

ابنِ مجموعة بيانات منفصلة مشكّلة للاستعلام من بيانات المصدر وأبقها محدّثة مع تغير المصدر. فالعرض ليس نظام السجل أبدًا: يمكن دائمًا رميه وإعادة بنائه من المصدر. تذهب الكتابات إلى المصدر؛ وتذهب القراءات التي تحتاج الشكل المحسوب مسبقًا إلى العرض.

هناك طريقتان عامتان لإبقاء العرض حاليًا:

- **التحديث التدريجي.** يُطبَّق كل تغيير في المصدر (حدث نطاق، أو سجل [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/)، أو رسالة) على العرض حين يحدث. وهذا يُبقي التأخر منخفضًا والعمل متناسبًا مع التغيير.
- **التحديث الكامل أو الدوري.** تعيد مهمة حساب العرض كله على جدول أو عند الطلب. وهذا أبسط ويصحح نفسه، لكن العرض بائت بقدر الوقت منذ آخر تحديث، وتنمو كلفة التحديث مع البيانات.

تستخدم أنظمة كثيرة كليهما: تحديثات تدريجية للطزاجة، وإعادة بناء كاملة عرضية لإصلاح الانجراف وتطبيق التغييرات في منطق العرض نفسه.

المشاركون:

- **مخزن المصدر**: نظام السجل الذي تكتب إليه الأوامر.
- **تغذية التغييرات**: تيار التغييرات من المصدر، مثل أحداث النطاق، أو صندوق صادر، أو سجل تغييرات قاعدة بيانات.
- **المُسقِط** (ويُسمى أيضًا باني العرض أو مُلغي التطبيع): يستهلك التغييرات ويحدّث العرض. ويجب أن يكون [متساوي القوى](https://en.wikipedia.org/wiki/Idempotence) وواعيًا بالترتيب، لأن التغذيات تعيد التسليم وأحيانًا تعيد الترتيب.
- **مخزن العرض**: يحمل البيانات المحسوبة مسبقًا. قد يكون جدولًا في قاعدة البيانات نفسها، أو قاعدة بيانات مختلفة، أو فهرس بحث، أو ذاكرة مؤقتة.
- **جانب الاستعلام**: شيفرة التطبيق التي لا تقرأ إلا من العرض.

الفكرة قديمة ومدروسة جيدًا: وفرت قواعد البيانات العلائقية ميزة [العرض المادي](https://en.wikipedia.org/wiki/Materialized_view) لعقود. ويعمم النمط السحابي ذلك على الحالات التي يعيش فيها المصدر والعرض في مخازن مختلفة، كثيرًا تملكها خدمات مختلفة، وحيث يُبقي التطبيق لا محرك قاعدة البيانات العرض حاليًا.

## البنية

```mermaid
flowchart LR
    Client[Client] -->|commands| Write[Order service]
    Write -->|writes| Source[(Order store)]
    Write -->|publishes| Feed[[Change feed]]
    Feed --> Projector[Projector]
    Projector -->|upserts| View[(Customer summary view)]
    Client -->|queries| Read[Account page API]
    Read -->|reads| View
    Rebuild[Rebuild job] -.->|replays source| Projector
```

تذهب الأوامر إلى خدمة الطلبات، التي تكتب إلى مخزن الطلبات وتنشر تغييرًا لكل انتقال حالة. ويستهلك المُسقِط تلك التغييرات ويحدّث صفًا واحدًا لكل عميل في عرض الملخص. ولا تقرأ صفحة الحساب إلا ذلك الصف. وحين يتغير منطق المُسقِط أو تُفسد علة العرض، تعيد مهمة إعادة بناء تشغيل بيانات المصدر عبر المُسقِط نفسه إلى عرض جديد، يحل بعدها محل القديم.

## مثال

تنشر خدمة الطلبات أحداثًا برقم تسلسل لكل طلب. ويُبقي المُسقِط ملخص العميل محدّثًا ويسجل، لكل طلب، آخر رقم تسلسل طبّقه. ويجعل ذلك السجل الأحداث المعاد تسليمها غير ضارة ويتيح للمُسقِط تجاهل البائتة.

```typescript
type OrderEvent =
  | { type: "OrderPlaced"; orderId: string; customerId: string; seq: number; totalCents: number; placedAt: string }
  | { type: "OrderShipped"; orderId: string; customerId: string; seq: number; shippedAt: string }
  | { type: "OrderDelivered"; orderId: string; customerId: string; seq: number; deliveredAt: string }
  | { type: "OrderCanceled"; orderId: string; customerId: string; seq: number; refundCents: number };

interface CustomerOrderSummary {
  customerId: string;
  orderCount: number;
  lifetimeSpendCents: number;
  inTransitCount: number;
  lastOrderId: string | null;
  lastOrderAt: string | null;
  version: number; // optimistic concurrency token for the view row
}

interface OrderProgress {
  lastSeq: number;
  status: "placed" | "shipped" | "delivered" | "canceled";
}

interface SummaryViewStore {
  getSummary(customerId: string): Promise<CustomerOrderSummary | undefined>;
  getProgress(orderId: string): Promise<OrderProgress | undefined>;
  // Writes both records atomically, failing if the summary version changed.
  save(summary: CustomerOrderSummary, orderId: string, progress: OrderProgress): Promise<boolean>;
}

export class CustomerSummaryProjector {
  constructor(private readonly store: SummaryViewStore) {}

  async apply(event: OrderEvent): Promise<void> {
    for (let attempt = 0; attempt < 5; attempt++) {
      const progress = await this.store.getProgress(event.orderId);
      if (progress && event.seq <= progress.lastSeq) return; // duplicate or stale: already applied

      const current = (await this.store.getSummary(event.customerId)) ?? emptySummary(event.customerId);
      const { summary, status } = reduce(current, progress?.status, event);
      const saved = await this.store.save(
        { ...summary, version: current.version + 1 },
        event.orderId,
        { lastSeq: event.seq, status },
      );
      if (saved) return;
      // Another projector instance updated this customer first; reload and retry.
    }
    throw new Error(`Could not apply ${event.type} for order ${event.orderId}`);
  }
}

function emptySummary(customerId: string): CustomerOrderSummary {
  return { customerId, orderCount: 0, lifetimeSpendCents: 0, inTransitCount: 0, lastOrderId: null, lastOrderAt: null, version: 0 };
}

function reduce(
  s: CustomerOrderSummary,
  previous: OrderProgress["status"] | undefined,
  e: OrderEvent,
): { summary: CustomerOrderSummary; status: OrderProgress["status"] } {
  switch (e.type) {
    case "OrderPlaced": {
      const newer = !s.lastOrderAt || e.placedAt > s.lastOrderAt;
      return {
        summary: {
          ...s,
          orderCount: s.orderCount + 1,
          lifetimeSpendCents: s.lifetimeSpendCents + e.totalCents,
          lastOrderId: newer ? e.orderId : s.lastOrderId,
          lastOrderAt: newer ? e.placedAt : s.lastOrderAt,
        },
        status: "placed",
      };
    }
    case "OrderShipped":
      return { summary: { ...s, inTransitCount: s.inTransitCount + 1 }, status: "shipped" };
    case "OrderDelivered":
      return {
        summary: { ...s, inTransitCount: previous === "shipped" ? s.inTransitCount - 1 : s.inTransitCount },
        status: "delivered",
      };
    case "OrderCanceled":
      return {
        summary: {
          ...s,
          lifetimeSpendCents: s.lifetimeSpendCents - e.refundCents,
          inTransitCount: previous === "shipped" ? s.inTransitCount - 1 : s.inTransitCount,
        },
        status: "canceled",
      };
  }
}
```

صار جانب الاستعلام الآن تافهًا، وتعيد إعادة البناء استخدام المُسقِط نفسه مقابل مخزن فارغ:

```typescript
export async function getAccountSummary(store: SummaryViewStore, customerId: string) {
  const summary = await store.getSummary(customerId);
  return summary ?? emptySummary(customerId); // a brand-new customer has no row yet
}

// Rebuild into a fresh store, then switch readers over once it has caught up.
export async function rebuildSummaries(
  history: AsyncIterable<OrderEvent>, // replayed from the order store or event log, in per-order sequence
  freshStore: SummaryViewStore,
): Promise<number> {
  const projector = new CustomerSummaryProjector(freshStore);
  let applied = 0;
  for await (const event of history) {
    await projector.apply(event);
    applied++;
  }
  return applied;
}
```

ثلاث تفاصيل تحمل الثقل هنا. فحص التسلسل لكل طلب يجعل المُسقِط آمنًا ضد التسليم مرة واحدة على الأقل، وهو ما يعطيك إياه كل وسيط رسائل تقريبًا. وفحص الإصدار على صف الملخص يمنع نسختين من المُسقِط من الكتابة فوق عمل بعضهما. ولأن العرض مشتق، يُنشر إصلاح علة في `reduce` بإعادة البناء، لا بكتابة ترحيل بيانات لمرة واحدة.

## متى تستخدمه

- حين يكون استعلام مكلف الحساب من المصدر (ربط، وتجميع، ومسوحات) ويعمل أكثر بكثير مما تتغير البيانات الأساسية.
- حين لا يستطيع مخزن المصدر تشغيل الاستعلام إطلاقًا، مثلًا مخزن مفتاح وقيمة أو تخزين كائنات، أو تكون البيانات مبعثرة عبر عدة خدمات أو قواعد بيانات.
- حين تستخدم [فصل مسؤولية الأوامر والاستعلامات](../فصل-مسؤولية-الأوامر-والاستعلامات/) أو [مصادر الأحداث](../مصادر-الأحداث/)، حيث سجل الأحداث شكل رديء للاستعلامات ونماذج القراءة هي الطريقة المتوقعة لخدمتها.
- حين يحتاج مستهلكون مختلفون أشكالًا مختلفة من البيانات نفسها: فهرس بحث، وجدول تقارير، وملخص لكل عميل.
- حين تريد كشف مجموعة فرعية من البيانات لمستهلك دون منح الوصول إلى المصدر الكامل، مثلًا عرض تقارير يحذف البيانات الشخصية.

## متى لا تستخدمه

- حين يكون المصدر بسيطًا والاستعلام سريعًا أصلًا بفهرس عادي. أضف الفهرس أولًا؛ فـ[جدول الفهرس](../جدول-الفهرس/) أو فهرس قاعدة بيانات أرخص تشغيلًا بكثير.
- حين يحتاج القرّاء بيانات حالية بصرامة فورًا بعد كتابة، مثل رصيد حساب يُستخدم لتفويض سحب. فالعرض المتأخر سيكذب في أسوأ لحظة.
- حين تتغير البيانات أكثر بكثير مما تُقرأ. فستنفق معظم سعتك في تحديث عرض لا ينظر إليه أحد.
- حين لا تحتاج نتيجة استعلام بطيء إلا لإعادة استخدامها لفترة. فـ[التخزين المؤقت الجانبي](../التخزين-المؤقت-الجانبي/) أبسط: يحسب عند الطلب وينتهي، بلا تغذية تغييرات لتشغيلها.
- حين لا تملك تغذية تغييرات موثوقة ولا طريقة لإعادة البناء. فالعرض الذي لا تستطيع إصلاحه سينجرف بصمت.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تصبح القراءات عمليات بحث رخيصة بالشكل الذي يحتاجه الاستعلام بالضبط | تؤدي الكتابات عملًا إضافيًا، إما ضمنيًا أو في مُسقِط يجب أن تشغّله |
| يبقى نموذج الكتابة محسّنًا للاتساق والبساطة | يتأخر العرض عن المصدر؛ ويرى القرّاء [الاتساق النهائي](https://en.wikipedia.org/wiki/Eventual_consistency) |
| يعمل عبر مخازن وخدمات لا يمكن ربطها | تخزين أكثر، ونسخ بيانات أكثر للتأمين والحوكمة |
| يستطيع كل مستهلك الحصول على عرض مفصّل له | يجب أن تعالج المُسقِطات التكرارات، وإعادة الترتيب، وتغييرات المخطط |
| العروض قابلة للرمي: أصلح المنطق وأعد البناء | تستغرق إعادة بناء العروض الكبيرة وقتًا وسعة، وتحتاج خطة تحويل |

التوتر المحوري بين سرعة القراءة والطزاجة، مدفوع ثمنه تعقيدًا تشغيليًا. يجعل العرض المادي القراءات سريعة بأداء العمل مبكرًا، و«مبكرًا» يعني أن الجواب قد يكون قديمًا. قرر لكل شاشة مقدار التأخر المقبول، وقِس التأخر الفعلي (الوقت بين تغيير في المصدر وظهوره في العرض)، ونبّه عليه. وحين يجب أن يرى مستخدم كتابته فورًا، عالج تلك الحالة صراحة، مثلًا بإرجاع الحالة الجديدة من الأمر أو بقراءة المصدر لذلك الطلب الواحد، بدلًا من التخلي عن العرض للجميع.

## ملاحظات التنفيذ

- **اجعل المُسقِط متساوي القوى وواعيًا بالترتيب.** تتبع آخر موضع مطبّق لكل كيان أو لكل قسم. وبدون ذلك، يضاعف «OrderPlaced» معاد تسليمه إنفاق العميل.
- **انشر التغييرات بموثوقية.** إن كتبت الخدمة الطلب ثم نشرت حدثًا في خطوة منفصلة، يفقد انهيار بين الاثنين الحدث إلى الأبد. استخدم [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/) أو [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/) حتى لا تفوّت تغذية التغييرات كتابة مُثبتة.
- **خطط لإعادات البناء من اليوم الأول.** ابنِ العرض الجديد بجانب القديم، ودعه يلحق، ثم حوّل القرّاء واحذف العرض القديم. ويعالج هذا النهج الأزرق والأخضر أيضًا تغييرات المخطط في العرض.
- **خزّن ما يحتاجه الاستعلام، وقليلًا غيره.** العرض الذي ينسخ سجلات المصدر كاملة يدعو الناس إلى معاملته مصدر حقيقة ثانيًا.
- **اكشف البيات.** خزّن موضع المصدر أو الطابع الزمني الذي يعكسه كل صف، حتى تستطيع الواجهة قول «حُدِّث قبل 30 ثانية» ويستطيع المشغّلون قياس التأخر.
- **اعرف خيارات محركك.** في قاعدة بيانات علائقية واحدة، قد يكفي عرض مادي أصيل. يحدّث PostgreSQL عروضه المادية عند الطلب بـ`REFRESH MATERIALIZED VIEW`، ويتيح خيار `CONCURRENTLY` استمرار القراءات أثناء التحديث. ولا تمتد العروض الأصيلة عبر قواعد البيانات أو الخدمات، وهناك يتولى النمط على مستوى التطبيق.
- **اختبر المختزِل دالةً نقية.** غذّه بتسلسل أحداث وتحقق من الملخص الناتج. وضمّن التكرارات والأحداث خارج الترتيب في بيانات الاختبار.

## استخدامات معروفة

- توفر PostgreSQL وOracle Database وغيرها من قواعد البيانات العلائقية عروضًا مادية أصيلة؛ ويوفر SQL Server عروضًا مفهرسة، يصونها المحرك مع كل كتابة.
- يصون Apache Kafka Streams وksqlDB جداول محدّثة باستمرار من تيارات الأحداث، تستعلمها التطبيقات عروضًا مادية.
- تستخدم الأنظمة المصادرة بالأحداث المبنية على أطر مثل Axon Framework أو EventStoreDB الإسقاطات لبناء نماذج القراءة من سجل الأحداث.
- كثيرًا ما تُغذّى فهارس البحث مثل Elasticsearch أو OpenSearch من قاعدة بيانات أساسية عروضًا محسّنة للاستعلام للبيانات نفسها.

## أنماط ذات صلة

- [فصل مسؤولية الأوامر والاستعلامات](../فصل-مسؤولية-الأوامر-والاستعلامات/): يفصل نموذج الكتابة عن نماذج القراءة؛ والعروض المادية هي نماذج القراءة المعتادة.
- [مصادر الأحداث](../مصادر-الأحداث/): يخزّن التغييرات أحداثًا، ما يجعل الإسقاطات إلى العروض ضرورية وسهلة إعادة البناء.
- [جدول الفهرس](../جدول-الفهرس/): فهرس ثانوي ضيق فوق مخزن يفتقده؛ والعرض المادي نتيجة كاملة معاد تشكيلها، لا مجرد مسار بحث.
- [التخزين المؤقت الجانبي](../التخزين-المؤقت-الجانبي/): يخزّن نتائج الاستعلامات مؤقتًا عند الطلب وينهيها؛ والعرض المادي يُحسب مسبقًا من التغييرات.
- [إلغاء التطبيع](../إلغاء-التطبيع/): يكرر البيانات داخل مخطط واحد لسرعة القراءة؛ والعرض المادي بيانات غير مطبَّعة تُصان أداةً منفصلة قابلة لإعادة البناء.
- [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/): مصدر موثوق لأحداث التغيير للمُسقِطات.
- [نقل الحالة المحمولة بالأحداث](../نقل-الحالة-المحمولة-بالأحداث/): يتيح لخدمة أخرى بناء عرضها المحلي من البيانات في الأحداث.

## المراجع وقراءات إضافية

- Microsoft، «Materialized View pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/materialized-view>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly Media، 2017. تغطي الفصول 3 و11 و12 العروض المادية، والبيانات المشتقة، ومعالجة التيارات. <https://dataintensive.net/>
- Martin Kleppmann، *Making Sense of Stream Processing*، O'Reilly Media، 2016. يتضمن «Turning the database inside-out»، الذي يؤطر الذاكرات المؤقتة والفهارس في التطبيقات عروضًا مادية فوق سجل.
- Ashish Gupta وInderpal Singh Mumick (محرران)، *Materialized Views: Techniques, Implementations, and Applications*، MIT Press، 1999.
- Martin Fowler، «CQRS»، martinfowler.com، 2011. <https://martinfowler.com/bliki/CQRS.html>
- Microsoft، «CQRS pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/cqrs>
- PostgreSQL Global Development Group، «Materialized Views»، توثيق PostgreSQL. <https://www.postgresql.org/docs/current/rules-materializedviews.html>
- ويكيبيديا، «Materialized view». <https://en.wikipedia.org/wiki/Materialized_view>
