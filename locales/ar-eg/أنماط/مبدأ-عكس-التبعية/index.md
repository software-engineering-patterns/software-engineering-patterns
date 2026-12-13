---
title: مبدأ عكس التبعية
slug: مبدأ-عكس-التبعية
category: principles
kind: principle
summary: اجعل السياسة عالية المستوى تملك التجريدات التي تحتاجها، واجعل التفاصيل منخفضة المستوى مثل قواعد البيانات والواجهات البرمجية تعتمد على تلك التجريدات، لا العكس.
aliases:
  - مبدأ عكس التبعية
  - DIP
  - Dependency Inversion Principle
tags:
  - solid
  - architecture
  - coupling
  - abstraction
related:
  - حقن-التبعيات
  - عكس-التحكم
  - المعمارية-السداسية
  - المعمارية-النظيفة
  - الواجهة-المنفصلة
  - مبدأ-فصل-الواجهات
  - مبدأ-التجريدات-المستقرة
  - مبدأ-هوليوود
---
# مبدأ عكس التبعية

## ملخص

يقول مبدأ عكس التبعية (DIP) إن الأجزاء المهمة في نظامك، قواعد الأعمال، ينبغي ألا تعتمد على الأجزاء القابلة للاستبدال، مثل قاعدة البيانات، أو وسيط الرسائل، أو حزمة تطوير مورّد. ينبغي أن يعتمد الاثنان على تجريد، وذلك التجريد ينتمي إلى جانب الأعمال. فتشير تبعية الشيفرة المصدرية حينها من التفاصيل نحو السياسة، عكس الاتجاه الذي يتدفق فيه التحكم وقت التشغيل. وذلك الانقلاب هو «العكس».

## النص

بيان روبرت سي. مارتن ذو الشطرين هو:

> أ. ينبغي ألا تعتمد الوحدات عالية المستوى على الوحدات منخفضة المستوى. ينبغي أن يعتمد الاثنان على تجريدات.
>
> ب. ينبغي ألا تعتمد التجريدات على التفاصيل. ينبغي أن تعتمد التفاصيل على التجريدات.

وهو حرف «D» في SOLID. يتعلق الشطر الأول باتجاه التبعيات بين الوحدات. ويتعلق الشطر الثاني بما يجوز للتجريد ذكره: ينبغي أن تتحدث واجهة لتخزين الطلبات عن الطلبات، لا عن صفوف SQL أو رموز حالة HTTP.

## الأصل

قدّم مارتن المبدأ في مقالة عام 1996 في *C++ Report*، «The Dependency Inversion Principle»، وطوّره في *Agile Software Development* (2002). وقابله بالأسلوب الطبقي التقليدي للتصميم البنيوي، حيث تستدعي وحدة سياسة عليا وحدات وسطى، تستدعي بدورها وحدات أدوات منخفضة المستوى، وتستورد كل طبقة التي تحتها. وفي ذلك الأسلوب، قد يفرض تغيير في وحدة منخفضة المستوى تغييرات حتى القمة، ولا يمكن إعادة استخدام السياسة عالية المستوى دون جرّ أدواتها معها.

لاحظ مارتن أن البرامج كائنية التوجه حسنة التصميم تعكس هذا: تصرّح السياسة بواجهة، وتطبّقها الأداة. وجعل هذا لاحقًا العمود الفقري لـ*Clean Architecture* (2017) باسم «قاعدة التبعية»: تشير تبعيات الشيفرة المصدرية إلى الداخل فقط، نحو السياسة الأعلى مستوى. و[المعمارية السداسية](../المعمارية-السداسية/) لأليستر كوكبرن (المنافذ والمحوّلات) و[معمارية البصلة](../معمارية-البصلة/) لجيفري باليرمو تعبيران معماريان عن الفكرة نفسها.

## الشرح

لكل استدعاء دالة اتجاهان: اتجاه التحكم (من يستدعي من وقت التشغيل) واتجاه تبعية الشيفرة المصدرية (من يستورد من). وفي الشيفرة الساذجة يشيران إلى الاتجاه نفسه. يستدعي `OrderService` الصنف `PostgresOrderTable`، فيستورد `order-service.ts` الملف `postgres-order-table.ts`. فصارت قاعدة الأعمال تعرف عن Postgres.

يُبقي المبدأ الاستدعاء وقت التشغيل كما هو ويقلب الاستيراد. تصرّح وحدة الطلبات بواجهة `OrderRepository` بمصطلحاتها. وتستورد وحدة Postgres تلك الواجهة وتطبّقها. ووقت التشغيل، ما زال `OrderService` يستدعي شيفرة Postgres. ووقت الترجمة، تعتمد شيفرة Postgres على وحدة الطلبات، ولا تعتمد وحدة الطلبات على أي شيء من البنية التحتية.

لماذا كل هذا العناء؟

- **الاستقرار.** تتغير سياسة الأعمال لأسباب تخص الأعمال. وتتغير البنية التحتية لأسباب تقنية: ترقية مكتبة، أو ترحيل قاعدة بيانات، أو مزوّد سحابي جديد. ويمنع المبدأ الاضطراب التقني من التموج إلى السياسة.
- **قابلية الاختبار.** السياسة التي تعتمد على تجريد يمكن اختبارها بتطبيق في الذاكرة، في أجزاء من الثانية، دون شبكة.
- **التأجيل.** تستطيع كتابة قواعد الأعمال واختبارها قبل تقرير أي قاعدة بيانات أو طابور تستخدم.
- **إعادة الاستخدام والاستبدال.** يمكن أن تعمل السياسة نفسها مع تفاصيل مختلفة: مزوّد دفع حقيقي في الإنتاج، وبيئة اختبار في التجهيز.

كلمة «تجريد» سهلة سوء القراءة. فالواجهة المولّدة من صنف ملموس، بأسماء الطرق نفسها والأنواع الخاصة بالمورّد نفسها، لا تعكس شيئًا. والشطر الثاني مهم: يجب أن تشكّل حاجات الوحدة عالية المستوى التجريد وأن يُعبَّر عنه بمفرداتها. والملكية مهمة أيضًا. إن عاشت الواجهة في حزمة البنية التحتية، فالسياسة ما زالت تستورد البنية التحتية. ينبغي أن تعيش الواجهة مع السياسة، وهو نمط يسمّيه مارتن فاولر [الواجهة المنفصلة](../الواجهة-المنفصلة/).

يسهل الخلط بين المبدأ وثلاث أفكار قريبة:

- **[حقن التبعيات](../حقن-التبعيات/)** تقنية: يتلقى الكائن متعاونيه من الخارج بدلًا من بنائهم. وهو الطريقة المعتادة لتوفير تطبيقات التجريدات المعكوسة، وإن كان يمكنك حقن أصناف ملموسة دون عكس أي شيء.
- **[عكس التحكم](../عكس-التحكم/)** الفكرة الأوسع بأن إطار العمل يستدعي شيفرتك بدلًا من أن تستدعي شيفرتك مكتبة، وكثيرًا ما تُلخَّص بـ[مبدأ هوليوود](../مبدأ-هوليوود/): «لا تتصل بنا، سنتصل بك».
- **مبدأ عكس التبعية** قاعدة عن اتجاه تبعيات الشيفرة المصدرية وعمّن يملك التجريدات.

## مثال

يقرر سير عمل تنفيذ طلبات كيف تُشحن الطلبات المدفوعة. تستورد النسخة الأولى البنية التحتية مباشرة.

```typescript
// fulfillment/fulfill-order.ts (before)
import { Pool } from "pg";
import { ShipFastClient } from "shipfast-sdk";
import nodemailer from "nodemailer";

export class FulfillOrder {
  private readonly pool = new Pool({ connectionString: process.env.DATABASE_URL });
  private readonly carrier = new ShipFastClient({ apiKey: process.env.SHIPFAST_KEY! });
  private readonly mail = nodemailer.createTransport({ host: "smtp.internal" });

  async run(orderId: string): Promise<void> {
    const { rows } = await this.pool.query("SELECT * FROM orders WHERE id = $1", [orderId]);
    const order = rows[0];
    if (order.status !== "paid") return;
    const weight = order.items.reduce((g: number, i: any) => g + i.weight_grams * i.qty, 0);
    const label = await this.carrier.createLabel({ to: order.shipping_address, grams: weight, service: weight > 20_000 ? "FREIGHT" : "PARCEL" });
    await this.pool.query("UPDATE orders SET status = 'shipped', tracking = $2 WHERE id = $1", [orderId, label.trackingNumber]);
    await this.mail.sendMail({ to: order.email, subject: "Your order shipped", text: label.trackingUrl });
  }
}
```

قاعدة الأعمال هنا صغيرة وقيّمة: لا تُشحن إلا الطلبات المدفوعة، والطلبات الثقيلة تذهب بالشحن الثقيل، ويحصل العميل على رابط تتبع. وهي مدفونة في أسماء أعمدة SQL، وأنواع حزمة تطوير مورّد، وSMTP. ولا تستطيع اختبارها دون قاعدة بيانات، وبيئة اختبار لشركة الشحن، وخادم بريد. وتبديل شركات الشحن يعني تحرير سياسة التنفيذ.

بعد العكس، تصرّح وحدة التنفيذ بما تحتاجه، بلغتها.

```typescript
// fulfillment/ports.ts: owned by the high-level module
export interface OrderItem { sku: string; weightGrams: number; quantity: number }
export interface Address { name: string; line1: string; city: string; postalCode: string; country: string }
export interface FulfillableOrder {
  id: string;
  status: "pending" | "paid" | "shipped" | "canceled";
  customerEmail: string;
  shipTo: Address;
  items: OrderItem[];
}

export interface Orders {
  find(orderId: string): Promise<FulfillableOrder | undefined>;
  markShipped(orderId: string, trackingNumber: string): Promise<void>;
}

export type ServiceLevel = "parcel" | "freight";
export interface Shipment { trackingNumber: string; trackingUrl: string }

export interface Carrier {
  ship(to: Address, totalGrams: number, level: ServiceLevel): Promise<Shipment>;
}

export interface CustomerNotifier {
  orderShipped(email: string, orderId: string, shipment: Shipment): Promise<void>;
}
```

```typescript
// fulfillment/fulfill-order.ts: pure policy, no infrastructure imports
const FREIGHT_THRESHOLD_GRAMS = 20_000;

export class FulfillOrder {
  constructor(
    private readonly orders: Orders,
    private readonly carrier: Carrier,
    private readonly notifier: CustomerNotifier,
  ) {}

  async run(orderId: string): Promise<"shipped" | "skipped"> {
    const order = await this.orders.find(orderId);
    if (!order || order.status !== "paid") return "skipped";

    const grams = order.items.reduce((sum, i) => sum + i.weightGrams * i.quantity, 0);
    const level: ServiceLevel = grams > FREIGHT_THRESHOLD_GRAMS ? "freight" : "parcel";

    const shipment = await this.carrier.ship(order.shipTo, grams, level);
    await this.orders.markShipped(order.id, shipment.trackingNumber);
    await this.notifier.orderShipped(order.customerEmail, order.id, shipment);
    return "shipped";
  }
}
```

تعتمد التفاصيل على تجريدات السياسة. ويترجم [المحوّل](../المحوّل/) بين المنفذ والمورّد.

```typescript
// infrastructure/shipfast-carrier.ts: imports fulfillment, never the reverse
interface ShipFastApi {
  createLabel(req: { to: Address; grams: number; service: "PARCEL" | "FREIGHT" }): Promise<{
    trackingNumber: string;
    trackingUrl: string;
  }>;
}

export class ShipFastCarrier implements Carrier {
  constructor(private readonly api: ShipFastApi) {}

  async ship(to: Address, totalGrams: number, level: ServiceLevel): Promise<Shipment> {
    const label = await this.api.createLabel({
      to,
      grams: totalGrams,
      service: level === "freight" ? "FREIGHT" : "PARCEL",
    });
    return { trackingNumber: label.trackingNumber, trackingUrl: label.trackingUrl };
  }
}
```

جذر التركيب، عادةً `main.ts`، هو المكان الوحيد الذي يعرف كل نوع ملموس. وتستخدم الاختبارات تطبيقات في الذاكرة للمنافذ نفسها.

```typescript
// test/fulfill-order.test.ts
class InMemoryOrders implements Orders {
  readonly trackingNumbers = new Map<string, string>();
  constructor(private readonly byId = new Map<string, FulfillableOrder>()) {}
  async find(id: string) { return this.byId.get(id); }
  async markShipped(id: string, trackingNumber: string) {
    const o = this.byId.get(id);
    if (o) this.byId.set(id, { ...o, status: "shipped" });
    this.trackingNumbers.set(id, trackingNumber);
  }
}

const shipped: ServiceLevel[] = [];
const fakeCarrier: Carrier = {
  ship: async (_to, _grams, level) => {
    shipped.push(level);
    return { trackingNumber: "TRK1", trackingUrl: "https://track.example/TRK1" };
  },
};
const silentNotifier: CustomerNotifier = { orderShipped: async () => {} };

const orders = new InMemoryOrders(new Map([["o-1", {
  id: "o-1", status: "paid", customerEmail: "ana@example.com",
  shipTo: { name: "Ana", line1: "1 Main St", city: "Springfield", postalCode: "12345", country: "US" },
  items: [{ sku: "SOFA-3", weightGrams: 45_000, quantity: 1 }],
}]]));

const outcome = await new FulfillOrder(orders, fakeCarrier, silentNotifier).run("o-1");
console.assert(outcome === "shipped" && shipped[0] === "freight", "heavy orders go by freight");
```

لاحظ ما لا يحتويه المنفذ: لا ثوابت نصية `PARCEL` من المورّد، ولا صفوف SQL، ولا خيارات SMTP. وتبديل شركة الشحن بأخرى يعني كتابة محوّل آخر. ويبقى `FulfillOrder` واختباراته كما هي.

## متى تستخدمه

- حين تعتمد قواعد الأعمال على بنية تحتية تتغير لأسبابها الخاصة: قواعد البيانات، والطوابير، ومزوّدو الدفع أو الشحن، وخدمات البريد، وحزم تطوير السحابة.
- حين تريد اختبار سياسة المجال بسرعة وحتمية، دون أنظمة خارجية.
- حين يكون اختيار مورّد أو تقنية غير مؤكد أو مرجح التغير، وتريد أن يكون التراجع عن القرار رخيصًا.
- حين تعمل عدة فرق على السياسة والبنية التحتية منفصلة وتحتاج إلى عقد مستقر بينها.
- حين تبني مكتبة أو إطار عمل وتريد أن يوصل المستخدمون تطبيقاتهم.

## متى لا تستخدمه

- تطبيقات CRUD البسيطة (الإنشاء، والقراءة، والتحديث، والحذف) حيث توجد سياسة قليلة تُحمى، و«منطق الأعمال» هو مخطط قاعدة البيانات.
- التبعيات المستقرة والعامة، مثل المكتبة القياسية للغة، أو `Date`، أو `Math`. فتغليفها يضيف ضجيجًا بلا حماية.
- السكربتات قصيرة العمر، والنماذج الأولية، والتجارب الاستكشافية حيث تهم سرعة الكتابة أكثر من قابلية الاستبدال.
- حين لن يكون التطبيق الوحيد إلا الحالي إلى الأبد ويكون الاختبار مقابله رخيصًا، مثل قاعدة بيانات مضمّنة مستخدمة في الاختبارات.
- حين لن يفعل التجريد إلا عكس واجهة مورّد واحد. فذلك ينقل الاقتران دون تقليله.

## تطبيق المبدأ

1. **حدد السياسة.** اعثر على الشيفرة التي ترمّز قرارات الأعمال، والبنية التحتية التي تمد يدها إليها.
2. **اكتب المنفذ من وجهة نظر السياسة.** سمّه بالحاجة (`Carrier` و`Orders`)، واستخدم أنواع المجال، ولا تضمّن إلا العمليات التي تستدعيها هذه السياسة. وهنا يساعد [مبدأ فصل الواجهات](../مبدأ-فصل-الواجهات/).
3. **ضع الواجهة مع السياسة.** تستوردها حزمة البنية التحتية. وتحقق بقاعدة تبعية في البناء أو أداة الفحص أن وحدات المجال لا تستورد وحدات البنية التحتية أبدًا؛ ويمكن لـ[دالة اللياقة المعمارية](../دالة-اللياقة-المعمارية/) فرض هذا تلقائيًا.
4. **طبّق المحوّلات عند الحافة.** ترجم بين أنواع المجال وأنواع المورّد داخل المحوّل، لا في السياسة.
5. **وصّل في جذر تركيب واحد.** استخدم حقن المُنشئ يدويًا؛ ولا تلجأ إلى حاوية إلا حين يكبر رسم الكائنات.
6. **اختبر الجانبين.** اختبر السياسة وحدةً بالمزيفات. وشغّل اختبارات تكامل على كل محوّل مع التبعية الحقيقية، حتى لا تتباعد المزيفات عن الواقع.

## سوء التطبيق والحدود

- **واجهات لكل شيء.** `IUserService` بتطبيق `UserService` واحد بالضبط، أُنشئت بحكم العادة فقط، تضيف ملفًا وقفزة في المحرر، ولا تعكس شيئًا إن عاشا كلاهما في الوحدة نفسها.
- **تجريدات على شكل التفصيل.** `DatabasePort` بطريقة `query(sql: string)` تسرّب التفصيل عبر التجريد وتنتهك الشطر الثاني.
- **ملكية خاطئة.** وضع الواجهات في حزمة «عقود» مشتركة أو حزمة بنية تحتية قد يعيد إنشاء التبعية الأصلية، الآن بقفزة إضافية.
- **عبادة الحاويات.** الاعتماد الثقيل على حاويات حقن قائمة على الانعكاس قد يخفي رسم التبعيات. والمبدأ يخص البنية؛ والمُنشئات العادية تكفي عادةً.
- **القاسم المشترك الأدنى.** التجريد المصمم ليلائم كل مورّد ممكن قد يفقد ميزات تحتاجها فعلًا، مثل المعاملات، أو البث، أو العمليات الدفعية. صمّم لحاجات سياستك، لا لبدائل افتراضية.
- **التجريدات المسرّبة لا مفر منها أحيانًا.** التأخير، والإخفاق الجزئي، ودلالات الاتساق للتبعية الحقيقية تظل مهمة. لا يستطيع منفذ جعل استدعاء بعيد يتصرف كاستدعاء محلي؛ انظر [التجريد المتسرب](../التجريد-المتسرب/).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| سياسة الأعمال معزولة عن اضطراب البنية التحتية | أنواع وملفات ولاتوجيه أكثر |
| اختبارات سريعة حتمية لمنطق المجال | قد تتباعد المزيفات عن السلوك الحقيقي دون اختبارات تكامل |
| يمكن تأجيل قرارات التقنية أو التراجع عنها | التنقل من موضع الاستدعاء إلى التطبيق يتطلب خطوات إضافية |
| حدود معمارية واضحة يمكن أن تفرضها الأدوات | المنافذ سيئة التصميم تسرّب التفاصيل أو تمنع ميزات مطلوبة |
| يمكّن الإضافات والتطبيقات البديلة | مفرط للتطبيقات الرقيقة ذات السياسة القليلة |

التوتر المحوري بين المباشرة والحماية. استدعاء قاعدة البيانات مباشرة أقصر طريق من النية إلى شيفرة تعمل، ويلحم قواعدك بتقنية اليوم. وعكس التبعية يكلّف واجهة، ومحوّلًا، وبعض التوصيل، ويشتري لك قواعد يمكن اختبارها، والاستدلال عليها، والاحتفاظ بها حين تتغير التقنية. أنفق تلك الكلفة حيث تكون السياسة قيّمة والتفاصيل متقلبة.

## أنماط ذات صلة

- [حقن التبعيات](../حقن-التبعيات/): الآلية الشائعة لتوفير تطبيقات التجريدات المعكوسة.
- [عكس التحكم](../عكس-التحكم/) و[مبدأ هوليوود](../مبدأ-هوليوود/): أفكار أوسع عمن يتحكم في التدفق؛ أما المبدأ فيخص اتجاه تبعيات المصدر.
- [المعمارية السداسية](../المعمارية-السداسية/) و[المعمارية النظيفة](../المعمارية-النظيفة/): معماريات مبنية على المبدأ، بمنافذ تملكها النواة ومحوّلات عند الحافة.
- [الواجهة المنفصلة](../الواجهة-المنفصلة/): نمط فاولر لتعريف واجهة في حزمة وتطبيقها في أخرى.
- [مبدأ فصل الواجهات](../مبدأ-فصل-الواجهات/): يُبقي المنافذ ضيقة وعلى شكل العميل.
- [مبدأ التجريدات المستقرة](../مبدأ-التجريدات-المستقرة/): المبدأ على مستوى الحزم؛ ينبغي أن تكون الحزم المستقرة مجردة.
- [المحوّل](../المحوّل/): التطبيق المعتاد لمنفذ بمصطلحات واجهة مورّد.
- [مبدأ المفتوح المغلق](../مبدأ-المفتوح-المغلق/): التبعيات المعكوسة هي ما يتيح توصيل تطبيقات جديدة دون تعديل السياسة.

## المراجع وقراءات إضافية

- Robert C. Martin، «The Dependency Inversion Principle»، *C++ Report*، 1996.
- Robert C. Martin، *Agile Software Development: Principles, Patterns, and Practices*، Prentice Hall، 2002. <https://www.informit.com/store/agile-software-development-principles-patterns-and-practices-9780135974445>
- Robert C. Martin، *Clean Architecture: A Craftsman's Guide to Software Structure and Design*، Prentice Hall، 2017، الفصل 11، «DIP: The Dependency Inversion Principle». <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Martin Fowler، «Inversion of Control Containers and the Dependency Injection pattern»، martinfowler.com، 2004. <https://martinfowler.com/articles/injection.html>
- Brett L. Schuchert، «DIP in the Wild»، martinfowler.com، 2013. <https://martinfowler.com/articles/dipInTheWild.html>
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. يصف الواجهة المفصولة.
- Microsoft، «Architectural principles»، أدلة معمارية .NET. يتناول عكس التبعية والتبعيات الصريحة. <https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/architectural-principles>
- Steve Freeman وNat Pryce، *Growing Object-Oriented Software, Guided by Tests*، Addison-Wesley، 2009.
- ويكيبيديا، «Dependency inversion principle». <https://en.wikipedia.org/wiki/Dependency_inversion_principle>
