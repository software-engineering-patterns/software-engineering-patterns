---
title: المصنع
slug: المصنع
category: domain-driven-design
kind: pattern
summary: كائن أو دالة مهمتها الوحيدة إنشاء كائن نطاق معقد أو تجميعة كاملة في حالة صالحة، حتى يطلب العملاء ما يحتاجونه دون معرفة كيف يُجمَّع.
aliases:
  - المصنع
  - مصنع النطاق
  - مصنع التجميعة
  - Factory
  - Domain Factory
  - Aggregate Factory
tags:
  - domain-driven-design
  - object-creation
  - invariants
  - aggregates
related:
  - التجميعة
  - المستودع
  - طريقة-المصنع
  - المصنع-المجرد
  - الباني
  - المُنشئ-الذكي
  - كائن-القيمة
  - استبدال-المُنشئ-بدالة-مصنع
---
# المصنع

## ملخص

في التصميم الموجه بالنطاق، يغلّف المصنع إنشاء كائن معقد أو تجميعة كاملة. يذكر العميل نيته («أنشئ شحنة لهذا الطلب») ويتلقى كائنًا كاملًا يستوفي أصلًا كل ثابت. وتبقى خطوات التجميع، واختيار الأجزاء، والقواعد التي تجعل النتيجة صالحة داخل المصنع بدلًا من التسرب إلى كود التطبيق.

## أسماء أخرى

مصنع النطاق (Domain Factory)، ومصنع التجميعة (Aggregate Factory). يستخدم Eric Evans الاسم البسيط «المصنع» (Factory) ويلاحظ أنه قد يأخذ صورة كائن مستقل، أو دالة مصنع على جذر تجميعة، أو دالة مصنع على كائن ذي صلة.

## الغرض

فصل مسؤولية إنشاء كائن نطاق معقد عن مسؤولية كونه ذلك الكائن، حتى يكون البناء ذريًا، والنتيجة صالحة دائمًا، ويعتمد العملاء على ما يُنشأ لا على كيفيته.

## المشكلة

ينشئ نظام مستودع `Shipment` لكل طلب. والشحنة [التجميعة](../التجميعة/): تملك طرودًا، ولكل طرد حد وزن يضبطه الناقل، ويحصل كل طرد على رقم تتبع، ويجب أن تكون الوجهة منطقة يخدمها الناقل. يبني الإصدار الأول الشحنات في خدمة التطبيق:

1. أنشئ شحنة فارغة.
2. مرّ على أسطر الطلب، وابدأ طردًا جديدًا كلما تجاوز الوزن الحد.
3. اطلب أرقام التتبع من بوابة الناقل.
4. افحص الوجهة.
5. احفظ.

ثم تظهر الخطوات نفسها في تدفق المرتجعات وفي أداة مكتب خلفي لتقسيم الشحنات. تنسى نسخة حد الوزن. وتحفظ أخرى الشحنة قبل أن تملك أرقام تتبع، فتحمل قاعدة البيانات للحظة شحنة تخالف قواعد العمل، وتلتقطها مهمة تقارير. ويعرض صنف `Shipment` ضابطات للطرود وأرقام التتبع، لأن الكود الخارجي احتاجها، فلا شيء يمنع مزيدًا من سوء الاستخدام.

ولا يستطيع مُنشئ التجميعة إصلاح هذا وحده. يحتاج تقسيم الأسطر إلى طرود قواعد الناقل، وتأتي أرقام التتبع من بوابة، فالمُنشئ الذي يفعل كل ذلك سيجر البنية التحتية والسياسة إلى الكيان.

## السياق والقوى المؤثرة

- **يجب أن تكون التجميعات صالحة منذ الولادة.** [الثابت](https://en.wikipedia.org/wiki/Class_invariant) الذي يصمد «بعد أن تستدعي هذه الدوال الخمس بالترتيب» ليس ثابتًا. ينبغي أن يكون الإنشاء خطوة ذرية واحدة إما تنتج كائنًا صالحًا أو تخفق.
- **قد يكون منطق الإنشاء أكبر من سلوك الكائن.** اختيار الأجزاء، وتطبيق السياسات، وتوليد الهويات مسؤولية قائمة بذاتها.
- **ينبغي ألا يعرف العملاء الداخليات.** إن جمّع كود التطبيق الطرود، فهو مقترن بالبنية الداخلية للتجميعة، التي يُفترض أن تخفيها التجميعة.
- **المُنشئات محدودة.** في TypeScript لا يمكن أن يكون المُنشئ غير متزامن، ولا أن يملك اسمًا وصفيًا، ويُرجع دائمًا نسخة من صنفه.
- **إعادة البناء تختلف عن الإنشاء.** يجب ألا يعيد تحميل شحنة مخزنة تشغيل قواعد الإنشاء أو يولّد أرقام تتبع جديدة.
- **أنواع أكثر، وإحالة أكثر.** مصنع لكل صنف يضيف ملفات وأسماء قد لا تشتري شيئًا للكائنات البسيطة.

## الحل

انقل الإنشاء إلى عنصر مخصص يتحدث اسمه وتوقيعه اللغة المشتركة. يعطي Evans ثلاثة أشكال:

- **المصنع المستقل**: كائن منفصل (كثيرًا في طبقة النطاق، وأحيانًا بمنافذ إلى البنية التحتية) يبني تجميعة. استخدمه حين يحتاج الإنشاء متعاونين أو سياسة لا ينبغي أن تعرفها التجميعة.
- **دالة مصنع على جذر تجميعة**: مثلًا، `Order.place(...)` دالةً ساكنة، أو دالة نسخة مثل `customer.openSupportTicket(...)` تنشئ تجميعة جديدة باستخدام بيانات من تجميعة موجودة.
- **دالة مصنع على كائن آخر**: حين تكون تجميعة هي المنتج الطبيعي لأخرى، مثل `Calendar` يجدول `CalendarEntry`.

أيًّا كان الشكل، اتبع هذه القواعد:

- الإنشاء ذري. يُرجع المصنع إما تجميعة صالحة أو يرمي استثناءً. ولا يُرجع أبدًا شيئًا نصف مبني.
- يصبح مُنشئ التجميعة نفسه خاصًا أو داخليًا، فيكون المصنع الطريق الوحيد للنسخ الجديدة.
- يفرض المصنع الثوابت التي تمتد عبر التجميعة كلها. ولا يزال كل جزء (مثل [كائن القيمة](../كائن-القيمة/)) يتحقق من نفسه.
- تصف واجهة المصنع نية العميل وتأخذ أنواع نطاق، لا صفوف قاعدة بيانات.
- إعادة بناء تجميعة موجودة من التخزين مسار منفصل، لا يستخدمه عادةً إلا [المستودع](../المستودع/)، ويتخطى قواعد وقت الإنشاء مثل توليد الهوية.

المشاركون هم **العميل** (عادةً خدمة تطبيق)، و**المصنع**، و**المنتج** (التجميعة وأجزاؤها)، وأي **سياسات أو منافذ** يحتاجها المصنع، مثل مولّد هوية أو جدول أسعار ناقل.

## البنية

```mermaid
classDiagram
    class ShipmentFactory {
        +createFor(order, destination) Promise~Shipment~
    }
    class Shipment {
        -constructor()
        +static create(...)
        +static reconstitute(snapshot)
        +markDispatched()
    }
    class Parcel
    class CarrierPolicy {
        +maxParcelWeightGrams
        +serves(region)
    }
    class TrackingNumbers {
        <<interface>>
        +next(count)
    }
    ApplicationService --> ShipmentFactory : asks to create
    ShipmentFactory --> CarrierPolicy : applies
    ShipmentFactory --> TrackingNumbers : reserves
    ShipmentFactory --> Shipment : creates
    Shipment "1" *-- "1..*" Parcel
    ShipmentRepository --> Shipment : reconstitutes
```

تسلّم خدمة التطبيق المصنع طلبًا ووجهة. ويطبق المصنع سياسة الناقل، ويقسم العناصر إلى طرود، ويحجز أرقام التتبع، ويمرر الأجزاء المكتملة إلى دالة إنشاء على `Shipment` تفحص الثوابت على مستوى التجميعة. ويستخدم المستودع نقطة دخول مختلفة، `reconstitute`، لإعادة بناء الشحنات المخزنة دون إعادة تشغيل منطق الإنشاء.

## مثال

```typescript
// ---- Value objects and parts ----
export class Weight {
  private constructor(readonly grams: number) {}
  static ofGrams(grams: number): Weight {
    if (!Number.isInteger(grams) || grams <= 0) throw new Error(`Invalid weight: ${grams}`);
    return new Weight(grams);
  }
}

export interface ShippableItem { sku: string; quantity: number; unitWeight: Weight }
export interface Parcel { trackingNumber: string; items: ShippableItem[]; totalGrams: number }
export interface Address { line1: string; city: string; postalCode: string; region: string }

// ---- The aggregate: private constructor, two explicit entry points ----
export class Shipment {
  private constructor(
    readonly id: string,
    readonly orderId: string,
    readonly destination: Address,
    private readonly parcels: readonly Parcel[],
    private status: "pending" | "dispatched",
  ) {}

  /** Creation: checks aggregate-wide invariants. Used by factories. */
  static create(id: string, orderId: string, destination: Address, parcels: Parcel[]): Shipment {
    if (parcels.length === 0) throw new Error("A shipment needs at least one parcel");
    const tracking = new Set(parcels.map((p) => p.trackingNumber));
    if (tracking.size !== parcels.length) throw new Error("Tracking numbers must be unique");
    return new Shipment(id, orderId, destination, parcels, "pending");
  }

  /** Reconstitution: trusts stored data. Used only by the repository. */
  static reconstitute(snapshot: ShipmentSnapshot): Shipment {
    return new Shipment(snapshot.id, snapshot.orderId, snapshot.destination, snapshot.parcels, snapshot.status);
  }

  get parcelCount(): number { return this.parcels.length; }
  get trackingNumbers(): string[] { return this.parcels.map((p) => p.trackingNumber); }

  markDispatched(): void {
    if (this.status === "dispatched") throw new Error(`Shipment ${this.id} already dispatched`);
    this.status = "dispatched";
  }
}

export interface ShipmentSnapshot {
  id: string; orderId: string; destination: Address; parcels: Parcel[]; status: "pending" | "dispatched";
}
```

يحمل المصنع المستقل سياسة الإنشاء: أي قواعد الناقل تنطبق، وكيف تُقسم العناصر إلى طرود، ومن أين تأتي الهويات.

```typescript
export interface CarrierPolicy {
  maxParcelGrams: number;
  servesRegion(region: string): boolean;
}
export interface TrackingNumberSource { reserve(count: number): Promise<string[]> }
export interface IdGenerator { next(): string }

export class UnserviceableDestinationError extends Error {}

export class ShipmentFactory {
  constructor(
    private readonly carrier: CarrierPolicy,
    private readonly tracking: TrackingNumberSource,
    private readonly ids: IdGenerator,
  ) {}

  async createFor(orderId: string, items: ShippableItem[], destination: Address): Promise<Shipment> {
    if (!this.carrier.servesRegion(destination.region)) {
      throw new UnserviceableDestinationError(`Carrier does not serve ${destination.region}`);
    }

    const groups = this.packIntoParcels(items);
    const numbers = await this.tracking.reserve(groups.length);
    const parcels = groups.map((group, i) => ({
      trackingNumber: numbers[i]!,
      items: group,
      totalGrams: group.reduce((sum, it) => sum + it.unitWeight.grams * it.quantity, 0),
    }));

    return Shipment.create(this.ids.next(), orderId, destination, parcels);
  }

  // First-fit packing, one unit at a time, so no parcel exceeds the carrier limit.
  private packIntoParcels(items: ShippableItem[]): ShippableItem[][] {
    const limit = this.carrier.maxParcelGrams;
    const parcels: { items: Map<string, ShippableItem>; grams: number }[] = [];

    for (const item of items) {
      if (item.unitWeight.grams > limit) throw new Error(`${item.sku} exceeds the parcel weight limit`);
      for (let unit = 0; unit < item.quantity; unit++) {
        let target = parcels.find((p) => p.grams + item.unitWeight.grams <= limit);
        if (!target) {
          target = { items: new Map(), grams: 0 };
          parcels.push(target);
        }
        const existing = target.items.get(item.sku);
        target.items.set(item.sku, { ...item, quantity: (existing?.quantity ?? 0) + 1 });
        target.grams += item.unitWeight.grams;
      }
    }
    return parcels.map((p) => [...p.items.values()]);
  }
}
```

تذكر خدمة التطبيق الآن نيتها في سطر واحد ولا تمس الطرود أو أرقام التتبع أبدًا:

```typescript
declare const shipments: { save(shipment: Shipment): Promise<void> };

const factory = new ShipmentFactory(
  { maxParcelGrams: 20_000, servesRegion: (region) => ["US-CA", "US-OR", "US-WA"].includes(region) },
  { reserve: async (count) => Array.from({ length: count }, (_, i) => `1Z999AA1${String(i).padStart(8, "0")}`) },
  { next: () => crypto.randomUUID() },
);

const shipment = await factory.createFor(
  "order-7781",
  [
    { sku: "DESK-OAK", quantity: 1, unitWeight: Weight.ofGrams(18_000) },
    { sku: "LAMP-01", quantity: 2, unitWeight: Weight.ofGrams(1_500) },
  ],
  { line1: "100 Main St", city: "Portland", postalCode: "97201", region: "US-OR" },
);

await shipments.save(shipment);
console.log(shipment.parcelCount, shipment.trackingNumbers); // 2 parcels: the desk with one lamp, then the second lamp
```

لا يحتاج اختبار قاعدة التعبئة إلا المصنع وبديلين تافهين. ويستخدم اختبار `Shipment.markDispatched` الدالة `Shipment.reconstitute` بلقطة ولا يمس المصنع أبدًا.

## متى تستخدمه

- حين يشمل إنشاء تجميعة عدة أجزاء، أو سياسات، أو هويات مولّدة، والخطأ في أيٍّ منها يتركها غير صالحة.
- حين تحتاج عدة حالات استخدام أو محوّلات منطق الإنشاء نفسه.
- حين يحتاج الإنشاء متعاونين (مصادر هوية، وجداول أسعار، وبيانات مرجعية) لا ينبغي أن تعتمد عليهم التجميعة نفسها.
- حين تُنشأ تجميعة طبيعيًا من أخرى، كما حين يفتح عميل تذكرة أو يجدول تقويم إدخالًا. استخدم دالة مصنع على التجميعة الموجودة.
- حين يجب أن يكون البناء غير متزامن أو يجب أن يختار بين عدة أنواع ملموسة، وهو ما لا يستطيعه مُنشئ TypeScript.

## متى لا تستخدمه

- للكائنات البسيطة التي يستطيع مُنشئها (أو دالة `create` ساكنة) التحقق من كل الثوابت بالوسائط وحدها. فـ[المُنشئ الذكي](../المُنشئ-الذكي/) يكفي.
- حين يكون الدافع الوحيد تجنب `new` لأسباب أسلوبية. فالمصنع الذي يمرر وسائطه إلى مُنشئ ضجيج.
- لتحميل الكائنات الموجودة من التخزين. فتلك إعادة بناء، مهمة [المستودع](../المستودع/)، ويجب ألا تعيد تشغيل سياسة الإنشاء.
- حين يكون التعقيد في ضبط أجزاء اختيارية كثيرة خطوة بخطوة، خاصة في الاختبارات. فـ[الباني](../الباني/) أو باني بيانات اختبار يلائم أفضل.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| التجميعات صالحة منذ لحظة وجودها | يضيف نوعًا وإحالة لكل تجميعة معقدة |
| لسياسة الإنشاء موطن واحد، مسمى بلغة النطاق | قد تنجرف قواعد الإنشاء بعيدًا عن التجميعة التي تحميها |
| العملاء مفصولون عن البنية الداخلية للتجميعة | يحتاج مُنشئًا خاصًا أو اصطلاحات وحدات لمنع التجاوز |
| قد يكون الإنشاء غير متزامن ويستخدم منافذ البنية التحتية | مغرٍ أن ينمو إلى محدد مواقع خدمات عام الغرض |
| الإنشاء وإعادة البناء مفصولان بوضوح | نقطتا دخول للحفاظ على اتساقهما مع تطور التجميعة |

التوتر المحوري أين يعيش الثابت. تنتمي القواعد الخاصة بالتجميعة المكتملة (أرقام تتبع فريدة، وطرد واحد على الأقل) إلى التجميعة، فتصمد أيًّا كان من ينشئها. وتنتمي القواعد الخاصة بكيفية اختيار الأجزاء (حدود الناقل، واستراتيجية التعبئة) إلى المصنع، لأنها سياسة لا هوية. حين تضع ثوابت التجميعة في المصنع فقط، يستطيع أي مسار إنشاء آخر تجاوزها؛ وحين تضع السياسة في التجميعة، تتراكم فيها اعتماديات لا ينبغي أن تملكها. ويقسمها المثال وفقًا لذلك: `Shipment.create` يحرس التجميعة، و`ShipmentFactory` يطبق السياسة.

## ملاحظات التنفيذ

- **مصنع DDD مقابل مصانع عصابة الأربعة.** يتعلق [طريقة المصنع](../طريقة-المصنع/) و[المصنع المجرد](../المصنع-المجرد/) بترك الأصناف الفرعية أو العائلات تقرر أي صنف ملموس يُنشأ، للمرونة وتعدد الأشكال. ويتعلق مصنع DDD بسلامة الإنشاء المعقد. قد يستخدم مصنع DDD تلك الأنماط داخليًا، لكن مغزاه التجميعات الصالحة، لا المنتجات القابلة للتبديل.
- **المصنع مقابل الباني.** يجمّع [الباني](../الباني/) كائنًا خطوة بخطوة تحت تحكم العميل، ثم ينتجه. ويأخذ مصنع DDD نية العميل في استدعاء واحد ويقرر الخطوات بنفسه.
- **المصنع مقابل المُنشئ الذكي.** يتحقق [المُنشئ الذكي](../المُنشئ-الذكي/) من قيمة واحدة من مدخلاتها. وينسق المصنع أجزاء كثيرة وقد يستشير سياسات أو منافذ.
- **إخفاء المُنشئ.** يعمل `private constructor` في TypeScript حين تكون دالة الإنشاء دالة ساكنة على الصنف. وللمصانع المستقلة، اجعل المصنع يستدعي دالة `create` ساكنة تفحص الثوابت، كما يفعل المثال، أو أبقِ المُنشئ داخليًا لوحدة وصدّر المصنع فقط.
- **الهوية.** قرر هل يعيّن المصنع الهوية (كما هنا) أم يمررها العميل. وتساعد الهويات التي يولّدها العميل على عدم التأثر بالتكرار للأوامر المعادة.
- **الإخفاق.** ارمِ خطأ نطاق محددًا أو أرجع نوع نتيجة. ولا تُرجع أبدًا `null` أو كائنًا مملوءًا جزئيًا.
- **إعادة الهيكلة نحو مصنع.** [استبدال المُنشئ بدالة مصنع](../استبدال-المُنشئ-بدالة-مصنع/) الخطوة الأولى الصغيرة الآلية؛ ويتبعها عادةً استخراج مصنع مستقل حين يجمع الإنشاء متعاونين.

## استخدامات معروفة

- يُظهر *Implementing Domain-Driven Design* لـVaughn Vernon دوال مصنع على جذور التجميعات في سياقاته النموذجية، مثل `Calendar` يجدول نسخ `CalendarEntry` و`Forum` يبدأ `Discussion`؛ ويحتوي مستودع IDDD_Samples الكود.
- تدعم أدوات التخطيط الكائني العلائقي الفصل بين الإنشاء وإعادة البناء: يستطيع Entity Framework Core الارتباط بمُنشئات خاصة، وتقبل مواصفة Jakarta Persistence (التي ينفذها Hibernate) مُنشئًا محميًا بلا وسائط، فيبقى مسار الإنشاء العام مصنعًا.

## أنماط ذات صلة

- [التجميعة](../التجميعة/): المنتج المعتاد لمصنع DDD؛ ويضمن المصنع أن تبدأ حياتها متسقة.
- [المستودع](../المستودع/): يتولى النصف الآخر من دورة الحياة، تخزين التجميعات الموجودة وإعادة بنائها.
- [طريقة المصنع](../طريقة-المصنع/): نمط عصابة الأربعة لتأجيل اختيار الصنف الملموس إلى الأصناف الفرعية.
- [المصنع المجرد](../المصنع-المجرد/): نمط عصابة الأربعة لإنشاء عائلات من الكائنات المترابطة.
- [الباني](../الباني/): بناء خطوة بخطوة تحت تحكم العميل.
- [المُنشئ الذكي](../المُنشئ-الذكي/): التحقق عند البناء للقيم المفردة، كثيرًا ما يُستخدم للأجزاء التي يجمّعها مصنع.
- [كائن القيمة](../كائن-القيمة/): الأجزاء ذاتية التحقق لمعظم التجميعات.
- [استبدال المُنشئ بدالة مصنع](../استبدال-المُنشئ-بدالة-مصنع/): إعادة الهيكلة التي تقدّم دالة إنشاء مسماة.

## المراجع وقراءات إضافية

- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003، الفصل 6، «The Life Cycle of a Domain Object». <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans، *Domain-Driven Design Reference: Definitions and Pattern Summaries*، Dog Ear Publishing، 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon، *Implementing Domain-Driven Design*، Addison-Wesley، 2013، الفصل 11، «Factories». <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. مصدر Factory Method وAbstract Factory وBuilder.
- Scott Wlaschin، *Domain Modeling Made Functional*، Pragmatic Bookshelf، 2018. يُظهر البناء المقيد لأنواع النطاق بأسلوب وظيفي. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018، «Replace Constructor with Factory Function».
- ويكيبيديا، «Factory (object-oriented programming)». <https://en.wikipedia.org/wiki/Factory_(object-oriented_programming)>
- Vaughn Vernon، IDDD_Samples، GitHub. <https://github.com/VaughnVernon/IDDD_Samples>
