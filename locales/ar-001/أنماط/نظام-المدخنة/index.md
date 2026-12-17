---
title: نظام المدخنة
slug: نظام-المدخنة
category: anti-patterns
kind: anti-pattern
summary: أنظمة فرعية بُنيت ودُمجت واحدًا تلو الآخر بوصلات ارتجالية من نقطة إلى نقطة، فيصبح الكل هشًا، وصعب التوسعة، ومستحيلًا فهمه.
aliases:
  - نظام المدخنة
  - التكامل الارتجالي
  - سباغيتي النقطة إلى النقطة
  - سباغيتي التكامل
  - Stovepipe System
  - Ad hoc integration
  - Point-to-point spaghetti
  - Integration spaghetti
tags:
  - architecture
  - integration
  - interoperability
  - coupling
related:
  - نموذج-البيانات-القياسي
  - طبقة-مكافحة-الفساد
  - وسيط-الرسائل
  - اللغة-المنشورة
  - خدمة-المضيف-المفتوح
  - كرة-الطين-الكبيرة
  - الارتهان-للمورّد
  - الكتلة-الأحادية-الموزعة
---
# نظام المدخنة

## ملخص

نظام المدخنة مجموعة من الأنظمة الفرعية بُني كلٌّ منها لغرض واحد، ثم وُصلت معًا وصلةً تلو الأخرى، بلا واجهات مشتركة، ولا مفردات مشتركة، ولا معمارية لكيفية تواصلها. وكل تكامل جديد عمل مخصص: تصدير ملف مفصّل هنا، وقراءة مباشرة لقاعدة بيانات هناك، وربط مكتوب يدويًا بينهما. والنتيجة تعمل، في الغالب، لكنها هشة ومكلفة التغيير، وإضافة النظام الفرعي التالي تكلف أكثر من إضافة السابق.

يأتي المصطلح من صورة أنبوب عمودي: كل نظام فرعي عمود طويل ضيق يؤدي عمله الخاص ولا وصلات أفقية له بجيرانه إلا تلك التي قطعها أحدهم يدويًا. وجعله Brown وMalveau وMcCormick وMowbray نمطًا مضادًا مسمّى في *AntiPatterns* (1998)، ويتتبع [مقال Wikipedia عن أنظمة المدخنة](https://en.wikipedia.org/wiki/Stovepipe_system) الاستخدام نفسه في المشتريات الحكومية والعسكرية.

## أسماء أخرى

يصف الناس هذا بـ«التكامل الارتجالي» (ad hoc integration)، أو «سباغيتي النقطة إلى النقطة» (point-to-point spaghetti)، أو «سباغيتي التكامل» (integration spaghetti). ويصف Brown وآخرون أيضًا قريبًا أكبر، مؤسسة المدخنة (Stovepipe Enterprise)، حيث تبني أقسام كاملة أنظمة غير متوافقة لأن أحدًا لا ينسّق خيارات التقنية عبر المؤسسة؛ وكثيرًا ما تُسمى تلك النسخة «جزر الأتمتة»، وسببها التنظيمي [صومعة المعلومات](https://en.wikipedia.org/wiki/Information_silo). وتغطي هذه الصفحة مستوى النظام: منتج أو منصة واحدة تُدمج أجزاؤها الداخلية يدويًا.

أبقِه منفصلًا عن جارين. [كرة الطين الكبيرة](../كرة-الطين-الكبيرة/) بلا بنية قابلة للتمييز *داخل* قاعدة كود؛ وقد يكون لنظام المدخنة أنظمة فرعية نظيفة تمامًا بوصلات متشابكة *بينها*. و[الكتلة الأحادية الموزعة](../الكتلة-الأحادية-الموزعة/) مجموعة خدمات مقترنة إلى حد أنها يجب أن تُنشر معًا؛ وكثيرًا ما تُنشر أجزاء نظام المدخنة مستقلة، لكن كل تكامل حالة فريدة تنكسر حين يتغير أي من طرفيها.

## الأعراض

- **مخطط التكامل شبكة.** مع *n* أنظمة فرعية موصولة من نقطة إلى نقطة، قد تحتاج حتى *n(n-1)/2* وصلة. خمسة أنظمة، عشرة تكاملات؛ عشرة أنظمة، خمسة وأربعون. وكل خط في المخطط كوده الخاص، وصيغته الخاصة، ونمط إخفاقه الخاص.
- **للمفهوم نفسه أشكال كثيرة.** «العميل» هو `cust_no` في الفوترة، و`customerId` في الطلبات، و`ACCOUNT_REF` في المستودع. ويربط كل تكامل بين اثنين منها يدويًا، وتختلف الروابط حول الحالات الحدية.
- **التكاملات تستخدم ما كان في المتناول.** ملف CSV (قيم مفصولة بفواصل) ليلي، أو استعلام مباشر على قاعدة بيانات فريق آخر، أو استدعاء SOAP، أو مجلد مشترك. ولا أسلوب موحد لأن أحدًا لم يقرر واحدًا.
- **تغييرات صغيرة تسبب كسرًا بعيدًا.** إعادة تسمية عمود في قاعدة بيانات المستودع تكسر تقريرًا في المالية لم يكن أحد يعرف أنه يقرؤه.
- **المعرفة تعيش في الناس.** مهندس واحد فقط يفهم كيف تصل الطلبات إلى الفوترة، والتوثيق صورة سبورة من ثلاث سنوات.
- **تقديرات «فقط صِل X بـY» كبيرة وغير متوقعة.** كل تكامل جديد يعيد اكتشاف غرائب الطرفين.
- **منطق مكرر عند الفواصل.** التحقق، وتحويل العملات، والبحث عن المعرّفات منفذة في عدة سكربتات تكامل، باختلاف طفيف كل مرة.

## الأسباب

- **تسليم تدريجي دون معمارية تكامل.** سُلّم كل نظام فرعي وفق جدوله الخاص، وعومل التكامل مهمة في نهاية كل مشروع بدلًا من اهتمام تصميمي للكل.
- **لا نموذج بيانات مشترك أو معيار واجهات.** دون [نموذج قياسي](https://en.wikipedia.org/wiki/Canonical_model) أو بروتوكول متفق عليه، يتفاوض كل زوج من الأنظمة على خاصته.
- **فرق منفصلة، وميزانيات منفصلة.** بحسب [قانون Conway](https://en.wikipedia.org/wiki/Conway%27s_law)، تنتهي الأنظمة التي تملكها مجموعات لا تنسّق إلى واجهات لا تنسّق أيضًا.
- **الاستحواذات والبرمجيات الجاهزة.** يصل منتج مشترى ومنصة شركة مستحوذ عليها بنماذجهما الخاصة، وأسرع طريقة لوصلهما جسر مباشر مخصص.
- **حوافز قصيرة المدى.** قراءة مباشرة لقاعدة بيانات تستغرق عصرًا. وواجهة سليمة تستغرق مراجعة تصميم. وتحت ضغط المواعيد النهائية يفوز العصر، ويتراكم الدين.
- **افتقار إلى التجريد.** يحدد Brown وآخرون القطعة المفقودة بأنها معمارية تعرّف واجهات مشتركة مجردة عبر الأنظمة الفرعية، فيكشف كل نظام فرعي النوع نفسه من الخدمة بدلًا من دواخله.

## العواقب

- **التغيير بطيء وخطر.** كل نقطة تكامل عقد لم يكتبه أحد. وتغيير نظام فرعي يعني إيجاد كل مستهلكيه غير المرئيين أولًا.
- **كلفة التكامل تنمو أسرع من النظام.** يجب وصل كل نظام فرعي جديد بعدة أنظمة قائمة، وكل وصلة عمل مخصص.
- **جودة البيانات تعاني.** الروابط غير المتسقة تعني أن للعميل نفسه عناوين مختلفة في أماكن مختلفة، وتصبح التسوية مهمة متكررة.
- **العمليات هشة.** تصل الملفات الدفعية متأخرة أو نصف مكتوبة، وتقفل الاستعلامات المباشرة الجداول، وتظهر الإخفاقات بعد ساعات في نظام بعيد عن السبب.
- **الاستبدال صعب جدًا.** تقاعد نظام فرعي يعني إعادة بناء كل تكامل مفصّل كان له. وهكذا يتحول نظام المدخنة إلى [الارتهان للمورّد](../الارتهان-للمورّد/) حتى دون مورّد معني.
- **[قابلية التشغيل البيني](https://en.wikipedia.org/wiki/Interoperability) مع الشركاء الخارجيين ضعيفة.** إن لم تستطع دمج أنظمتك باتساق، فكشف واجهة نظيفة للعملاء أو الشركاء يعني بناء محوّل مخصص آخر.

## مثال

لبائع تجزئة إلكتروني ثلاثة أنظمة فرعية: خدمة طلبات، ونظام فوترة مشترى من مورّد، ونظام مستودع بُني داخليًا قبل سنوات. وكُتب كل تكامل حين احتيج إليه.

```typescript
// Order service: its own model.
interface Order {
  orderId: string;
  customerId: string;
  lines: { sku: string; qty: number; priceCents: number }[];
  placedAt: Date;
}

// Integration 1: orders -> billing, hand-written CSV export dropped on a share.
export function exportOrdersForBilling(orders: Order[]): string {
  const rows = orders.flatMap((o) =>
    o.lines.map((l) =>
      // Billing wants dollars with two decimals and a "CUST-" prefix.
      [`CUST-${o.customerId}`, o.orderId, l.sku, l.qty, (l.priceCents / 100).toFixed(2)].join(","),
    ),
  );
  return ["cust_no,order_ref,item,quantity,amount", ...rows].join("\n");
}

// Integration 2: orders -> warehouse, direct insert into the warehouse database.
export async function pushOrderToWarehouse(db: SqlClient, order: Order): Promise<void> {
  for (const line of order.lines) {
    await db.query(
      "INSERT INTO PICK_REQ (ACCOUNT_REF, ORD, ITEM_CODE, QTY, REQ_DATE) VALUES (?, ?, ?, ?, ?)",
      // Warehouse item codes are upper case and padded to 12 characters.
      [order.customerId.padStart(10, "0"), order.orderId, line.sku.toUpperCase().padEnd(12), line.qty, order.placedAt],
    );
  }
}

// Integration 3: warehouse -> billing, a script that reads warehouse tables
// to bill for shipping, with its own copy of the identifier rules.
export async function billShipping(warehouseDb: SqlClient, billingApi: BillingApi): Promise<void> {
  const shipped = await warehouseDb.query<{ ACCOUNT_REF: string; ORD: string; WEIGHT_KG: number }>(
    "SELECT ACCOUNT_REF, ORD, WEIGHT_KG FROM SHIPMENTS WHERE BILLED = 'N'",
  );
  for (const s of shipped) {
    const custNo = `CUST-${s.ACCOUNT_REF.replace(/^0+/, "")}`;
    await billingApi.addCharge(custNo, s.ORD, "SHIPPING", s.WEIGHT_KG * 1.25);
    await warehouseDb.query("UPDATE SHIPMENTS SET BILLED = 'Y' WHERE ORD = ?", [s.ORD]);
  }
}

interface SqlClient {
  query<T = unknown>(sql: string, params?: unknown[]): Promise<T[]>;
}
interface BillingApi {
  addCharge(custNo: string, orderRef: string, kind: string, amountDollars: number): Promise<void>;
}
```

كل دالة صغيرة وكانت معقولة يوم كُتبت. ومعًا تشكّل مدخنة:

- ثلاثة ترميزات مختلفة لهوية العميل، بقواعد تحويل مكررة في مكانين. ومعرّف عميل يبدأ بصفر بشكل مشروع يفسده بصمت `replace(/^0+/, "")` في التكامل 3.
- صار تخطيط جداول المستودع واجهة عامة يستخدمها نظامان آخران، فلا يستطيع فريق المستودع إعادة تسمية عمود.
- تنتقل الأموال سنتاتٍ، ودولاراتٍ نصًا، ودولاراتٍ عددًا عشريًا، حسب المسار.
- إضافة نظام فرعي رابع، لنقل خدمة مرتجعات، تعني كتابة تكاملات مع الثلاثة كلها، لكلٍّ منها نسخته الخاصة من هذه القواعد.

## الحل بعد إعادة الهيكلة

العلاج إدخال المعمارية التي كانت مفقودة: عدد صغير من الواجهات المشتركة المعرّفة جيدًا يتحدثها كل نظام فرعي، مع ترجمة عند حافة كل نظام فرعي. يصوغ Brown وآخرون هذا بتعريف واجهات مشتركة مجردة عبر الأنظمة الفرعية؛ وتعطيك أدبيات التكامل الأدوات الملموسة. يوصي *Enterprise Integration Patterns* لـHohpe وWoolf بـ[نموذج البيانات القياسي](../نموذج-البيانات-القياسي/) حتى يترجم كل نظام مرة واحدة إلى صيغة مشتركة بدلًا من كل صيغة أخرى، وبـ[وسيط الرسائل](../وسيط-الرسائل/) حتى تنشر الأنظمة وتشترك بدلًا من استدعاء بعضها من نقطة إلى نقطة. وبمصطلحات التصميم الموجه بالمجال، يقدم كل نظام فرعي [خدمة المضيف المفتوح](../خدمة-المضيف-المفتوح/) بـ[اللغة المنشورة](../اللغة-المنشورة/)، وتقبع الأنظمة القديمة أو أنظمة المورّدين خلف [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/).

```typescript
// The published language: one shape for each shared concept.
export interface CustomerRef { readonly id: string } // opaque, never reformatted
export interface Money { readonly amountMinor: number; readonly currency: "USD" | "EUR" }

export type IntegrationEvent =
  | { type: "order.placed"; orderId: string; customer: CustomerRef; lines: { sku: string; qty: number; price: Money }[]; at: string }
  | { type: "shipment.dispatched"; orderId: string; customer: CustomerRef; weightKg: number; at: string };

export interface EventBus {
  publish(event: IntegrationEvent): Promise<void>;
  subscribe<T extends IntegrationEvent["type"]>(
    type: T,
    handler: (event: Extract<IntegrationEvent, { type: T }>) => Promise<void>,
  ): void;
}

// Each legacy or vendor system gets exactly one translator at its edge.
export class WarehouseAdapter {
  constructor(private readonly db: SqlClient, private readonly bus: EventBus) {
    bus.subscribe("order.placed", (e) => this.createPickRequest(e));
  }

  private async createPickRequest(e: Extract<IntegrationEvent, { type: "order.placed" }>): Promise<void> {
    for (const line of e.lines) {
      await this.db.query(
        "INSERT INTO PICK_REQ (ACCOUNT_REF, ORD, ITEM_CODE, QTY, REQ_DATE) VALUES (?, ?, ?, ?, ?)",
        [toWarehouseAccount(e.customer), e.orderId, line.sku.toUpperCase().padEnd(12), line.qty, new Date(e.at)],
      );
    }
  }

  // Called by the warehouse's own dispatch job, which owns its tables.
  async onDispatched(row: { ORD: string; ACCOUNT_REF: string; WEIGHT_KG: number }): Promise<void> {
    await this.bus.publish({
      type: "shipment.dispatched",
      orderId: row.ORD,
      customer: fromWarehouseAccount(row.ACCOUNT_REF),
      weightKg: row.WEIGHT_KG,
      at: new Date().toISOString(),
    });
  }
}

// Identifier translation lives in one place per system, and is reversible.
const accountMap = new Map<string, string>(); // warehouse ref -> canonical id
function toWarehouseAccount(c: CustomerRef): string {
  const ref = c.id.padStart(10, "0");
  accountMap.set(ref, c.id);
  return ref;
}
function fromWarehouseAccount(ref: string): CustomerRef {
  const id = accountMap.get(ref);
  if (!id) throw new Error(`Unknown warehouse account ${ref}`);
  return { id };
}

export class BillingAdapter {
  constructor(private readonly api: BillingApi, bus: EventBus) {
    bus.subscribe("shipment.dispatched", async (e) => {
      const cents = Math.round(e.weightKg * 125);
      await this.api.addCharge(`CUST-${e.customer.id}`, e.orderId, "SHIPPING", cents / 100);
    });
  }
}

interface SqlClient { query<T = unknown>(sql: string, params?: unknown[]): Promise<T[]> }
interface BillingApi { addCharge(custNo: string, orderRef: string, kind: string, amountDollars: number): Promise<void> }
```

تنشر خدمة الطلبات الآن `order.placed` ولا تعرف شيئًا عن المستودع أو الفوترة. وتظهر كل غرابة لمورّد أو نظام قديم (حشو الأصفار، والبادئة `CUST-`، والدولارات أعدادًا عشرية) مرة واحدة بالضبط، داخل محوّل ذلك النظام. وتنضم خدمة مرتجعات بالاشتراك في الأحداث التي تحتاجها ونشر أحداثها؛ فتكتب محوّلًا واحدًا بدلًا من ثلاثة تكاملات. وفي الإنتاج، تكون خريطة المعرّفات جدول بحث دائمًا لا `Map` في الذاكرة.

لا تحتاج أن تفعل هذا في خطوة واحدة. ترحيل عملي:

1. **اجرد التكاملات.** ارسم الشبكة الفعلية، بما فيها القراءات المباشرة لقواعد البيانات التي لا يعترف بها أحد.
2. **عرّف اللغة المنشورة** للمفهومين أو الثلاثة التي تعبر أكثر الحدود، عادةً العميل، والطلب، والمال.
3. **غلّف نظامًا فرعيًا واحدًا** خلف محوّل يتحدث اللغة الجديدة، وشغّل المسارين القديم والجديد جنبًا إلى جنب باستخدام [التشغيل المتوازي](../التشغيل-المتوازي/) حتى يتفقا.
4. **انقل المستهلكين واحدًا تلو الآخر** من الوصول المباشر إلى الواجهة المنشورة، باستخدام نهج [تطبيق شجرة التين الخانقة](../تطبيق-شجرة-التين-الخانقة/).
5. **أغلق الأبواب الخلفية.** ألغِ بيانات اعتماد قواعد البيانات العابرة للأنظمة حالما لا يستخدمها شيء.

احذر استبدال المدخنة بـ«نموذج مؤسسي» كبير ومجرد إلى حد أن كل فريق يتنازع عليه. ينبغي أن يغطي النموذج القياسي ما يعبر الحدود، لا كل ما يخزنه كل نظام داخليًا.

## متى تستخدمه

الوصلة الارتجالية من نقطة إلى نقطة أحيانًا القرار الصحيح:

- **نظامان، وتكامل واحد، ولا خطط لمزيد.** معمارية التكامل عبء حين لا يوجد إلا خط واحد في المخطط.
- **جسر قصير العمر أثناء ترحيل.** مزامنة مباشرة بين نظام قديم وبديله، مجدولة للحذف، لا تحتاج نموذجًا قياسيًا.
- **النماذج الأولية وإثباتات المفهوم.** أنت تختبر إن كان التكامل ذا قيمة، لا تبنيه ليدوم.
- **نظام على وشك التقاعد.** الاستثمار في واجهات نظيفة لنظام بقي له ستة أشهر هدر؛ احتوِه بدلًا من ذلك.

## متى لا تستخدمه

- **حين تتشارك ثلاثة أنظمة أو أكثر المفاهيم نفسها.** تنمو الشبكة تربيعيًا، ويبدأ منطق الترجمة بالتكرار.
- **حين تملك فرق مختلفة الأنظمة الفرعية.** العقود الارتجالية غير الموثقة عبر حدود الفرق تنكسر بصمت، ويصبح التنسيق عنق الزجاجة.
- **حين تتوقع إضافة أنظمة فرعية أو استبدالها أو الاستعانة بمصادر خارجية لها.** الواجهات النظيفة هي ما يجعل الاستبدال ممكنًا.
- **حين يقرأ التكامل قاعدة بيانات نظام آخر مباشرة.** هذا يحوّل المخططات الخاصة إلى عقود عامة. فضّل [قاعدة بيانات لكل خدمة](../قاعدة-بيانات-لكل-خدمة/) بواجهة صريحة.
- **حين يهم اتساق البيانات العملاءَ أو المدققين.** الروابط غير المتسقة عبر تكاملات كثيرة مصدر موثوق لأخطاء الفوترة والتقارير.

## أنماط ذات صلة

- [نموذج البيانات القياسي](../نموذج-البيانات-القياسي/): الصيغة المشتركة التي تطوي روابط ثنائية كثيرة إلى واحد لكل نظام.
- [وسيط الرسائل](../وسيط-الرسائل/): يستبدل بالاستدعاءات من نقطة إلى نقطة النشرَ والاشتراك عبر محور مركزي.
- [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/): تعزل نموذج نظام فرعي قديم أو لمورّد عن البقية.
- [اللغة المنشورة](../اللغة-المنشورة/) و[خدمة المضيف المفتوح](../خدمة-المضيف-المفتوح/): أسماء التصميم الموجه بالمجال لواجهة تكامل مشتركة موثقة.
- [كرة الطين الكبيرة](../كرة-الطين-الكبيرة/): الافتقار نفسه للبنية، داخل قاعدة كود لا بين الأنظمة.
- [الكتلة الأحادية الموزعة](../الكتلة-الأحادية-الموزعة/): خدمات تبدو منفصلة لكنها لا تستطيع التغير باستقلال، شكل حديث من الاقتران نفسه.
- [الارتهان للمورّد](../الارتهان-للمورّد/): تكاملات المدخنة مقابل واجهات المورّد المملوكة من الطرق الرئيسية لحدوث الارتهان.
- [تطبيق شجرة التين الخانقة](../تطبيق-شجرة-التين-الخانقة/): طريق الخروج التدريجي.

## المراجع وقراءات إضافية

- William J. Brown وRaphael C. Malveau وHays W. «Skip» McCormick III وThomas J. Mowbray، *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*، Wiley، 1998. المدخلات الأصلية لـStovepipe System وStovepipe Enterprise.
- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. <https://www.enterpriseintegrationpatterns.com/>
- Gregor Hohpe وBobby Woolf، «Canonical Data Model». <https://www.enterpriseintegrationpatterns.com/patterns/messaging/CanonicalDataModel.html>
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. خرائط السياق، وOpen Host Service، وPublished Language، وAnti-Corruption Layer.
- Microsoft، «Anti-corruption Layer pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer>
- Martin Fowler، «StranglerFigApplication»، martinfowler.com. <https://martinfowler.com/bliki/StranglerFigApplication.html>
- Martin Fowler، «ConwaysLaw»، martinfowler.com. <https://martinfowler.com/bliki/ConwaysLaw.html>
- Wikipedia، «Stovepipe system». <https://en.wikipedia.org/wiki/Stovepipe_system>
- Wikipedia، «Enterprise application integration». <https://en.wikipedia.org/wiki/Enterprise_application_integration>
