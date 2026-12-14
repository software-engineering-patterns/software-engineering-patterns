---
title: التداول من الداخل
slug: التداول-من-الداخل
category: code-smells
kind: code-smell
summary: وحدتان تتبادلان تفاصيل خاصة خلف واجهتيهما العامتين، فلا تستطيع أيٌّ منهما التغير دون كسر الأخرى.
aliases:
  - التداول من الداخل
  - الحميمية غير اللائقة
  - Insider Trading
  - Inappropriate Intimacy
tags:
  - coupling
  - encapsulation
  - refactoring
  - code-quality
related:
  - حسد-الميزات
  - سلاسل-الرسائل
  - الرجل-الوسيط
  - قانون-ديميتر
  - إخفاء-المعلومات
  - الاقتران-المنخفض
  - نقل-دالة
  - إخفاء-المفوَّض
---
# التداول من الداخل

## ملخص

التداول من الداخل ما تشمه حين تعرف وحدتان الكثير جدًا عن دواخل بعضهما: تقرأ إحداهما حقول الأخرى وتكتبها مباشرة، أو تعتمد على كيفية تخزينها لبياناتها، أو تنسق معها بهدوء عبر حالة لا تملكها أيٌّ منهما صراحةً. أعاد Martin Fowler تسمية الرائحة في الطبعة الثانية من *Refactoring* (2018)؛ وسمّتها الطبعة الأولى (1999) «Inappropriate Intimacy» (الحميمية غير اللائقة). وبعض تبادل البيانات بين الوحدات لا مفر منه. والرائحة تتعلق بكم يُتبادل وعبر أي قناة: حين يحدث التداول خلف الواجهة العامة بدلًا من عبرها، ينمو [الاقتران](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) بهدوء حتى لا تعود تستطيع تغيير وحدة وحدها.

## الأعراض

- يقرأ الصنف A حقول الصنف B أو يسندها مباشرة، ويفعل B الشيء نفسه بـA. فتسري التبعية في الاتجاهين.
- تصدّر وحدة نوعًا حقوله كلها عامة وقابلة للتغيير «لأن الوحدة الأخرى تحتاجها»، والوحدة الأخرى تحتاج فعلًا كلها تقريبًا.
- تغيير في كيفية تخزين وحدة لشيء ما (تصبح مصفوفة خريطة، وتصبح السنتات كائن `Money`) يكسر كودًا في وحدة ثانية لم يُفترض أبدًا أن تهتم.
- تحافظ وحدتان معًا على الثوابت. مثلًا، تعيّن وحدة الطلبات خصمًا وتعيد وحدة العملاء حساب نقاط الولاء من الأرقام نفسها، ويجب أن تتفقا.
- يجب على اختبارات وحدة بناء الحالة الداخلية للأخرى وفحصها.
- يتجاوز صنف فرعي أعضاء محمية في أبيه أو يقرؤها بطرق لم يخطط لها مؤلف الأب أبدًا، ويجب فحص كل تغيير في الأب مقابل ذلك الصنف الفرعي.
- تُظهر رسوم الاستيراد دورة بين حزمتين يُفترض أن تكونا منفصلتين (انظر [التبعية الدائرية](../التبعية-الدائرية/)).

## لماذا يضر

يوجد [التغليف](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) حتى تستطيع وحدة تغيير دواخلها دون إخبار أحد. والتداول من الداخل يلغي ذلك الوعد. فكل تفصيل خاص تعتمد عليه وحدة أخرى يصبح عمليًا جزءًا من الواجهة العامة، عدا أن أحدًا لم يكتبه، ولا أحد يختبره واجهةً، ولا أحد يعرف أنه هناك حتى يكسره تغيير.

تظهر الكلفة بثلاث طرق. أولًا، **تنتشر التغييرات**: تعيد تسمية حقل في وحدة الطلبات وعليك إصلاح وحدة العملاء، ومهمة الولاء، ونصّي تقارير. وهذه [جراحة البندقية](../جراحة-البندقية/) سببتها دواخل مسرّبة. ثانيًا، **ليس للثوابت مالك واحد**. إن كتبت وحدتان كلتاهما إلى خصم طلب، فلا تستطيع أيٌّ منهما ضمان صلاحية الخصم، وتظهر الأخطاء في الفجوة بينهما. ثالثًا، **تتوقف الوحدات عن أن تكون قابلة للفصل**. لا تستطيع استخراج إحداهما إلى حزمتها، أو خدمتها، أو فريقها دون جرّ الأخرى معها، لأن حدهما موجود فقط في بنية المجلدات، لا في الكود.

والتبعيات ثنائية الاتجاه مكلفة بشكل خاص. التبعية أحادية الاتجاه تتيح لك التفكير في الوحدة الأدنى وحدها. والتبعية ثنائية الاتجاه تعني أنه لا يمكن فهم أيٍّ منهما، أو اختبارها، أو نشرها وحدها.

## الأسباب

- **المصلحة العاجلة.** الوحدة الأخرى تملك البيانات أصلًا، والوصول المباشر إلى حقل سطر واحد، بينما إضافة طريقة تعني لمس كود شخص آخر.
- **وحدات مقسمة على الخط الخطأ.** وُضع سلوك ينتمي معًا في صنفين، فيحتاج كلٌّ منهما بيانات الآخر ليؤدي عمله.
- **بيانات انجرفت.** بدأ حقل في صنف، وتولى صنف ثانٍ تدريجيًا كل المنطق الذي يستخدمه، ولم ينتقل الحقل أبدًا.
- **الوراثة المستخدمة لإعادة الاستخدام.** تمد الأصناف الفرعية يدها إلى الحالة المحمية للراحة. ويلاحظ Fowler أن الأصناف الفرعية تعرف دائمًا عن آبائها أكثر مما يرغب الآباء.
- **مفهوم مفقود.** تتشارك وحدتان اهتمامًا (التسعير، أو الولاء، أو قواعد الجدولة) يستحق وحدته الخاصة، لكن أحدًا لم يسمّه، فيعيش نصفه في كلٍّ منهما.

## مثال

لدى متجر إلكتروني وحدة `orders` ووحدة `customers`. ويقدّم كود الدفع طلبًا، ويطبّق خصم الفئة الذهبية، ويحدّث نقاط الولاء. انظر كيف يمد يده بحرية إلى الصنفين.

```typescript
// customers/customer.ts
import type { Order } from "../orders/order";

export class Customer {
  tier: "standard" | "gold" = "standard";
  pointsBalance = 0;
  lifetimeSpendCents = 0;
  orders: Order[] = [];

  constructor(readonly id: string, readonly email: string) {}

  // Reads the order's internal line array to find favorite products.
  favoriteSkus(): string[] {
    const counts = new Map<string, number>();
    for (const order of this.orders) {
      for (const line of order.lines) counts.set(line.sku, (counts.get(line.sku) ?? 0) + line.quantity);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([sku]) => sku);
  }
}

// orders/order.ts
import type { Customer } from "../customers/customer";

export interface OrderLine { sku: string; quantity: number; unitPriceCents: number }

export class Order {
  lines: OrderLine[] = [];
  discountCents = 0;
  status: "open" | "placed" = "open";

  constructor(readonly id: string, readonly customer: Customer) {}
}

// checkout/place-order.ts
export function placeOrder(order: Order): void {
  const subtotal = order.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  if (order.customer.tier === "gold") order.discountCents = Math.round(subtotal * 0.05);

  const paid = subtotal - order.discountCents;
  order.customer.pointsBalance += Math.floor(paid / 100);
  order.customer.lifetimeSpendCents += paid;
  if (order.customer.lifetimeSpendCents >= 500_000) order.customer.tier = "gold";

  order.customer.orders.push(order);
  order.status = "placed";
}
```

لا شيء هنا خاطئ في تشغيل واحد. المشكلة بنيوية. يستورد `Customer` `Order` ويمشي في بنوده؛ ويستورد `Order` `Customer`؛ وتكتب `placeOrder` أربعة حقول عبر صنفين وتملك القاعدة التي تحوّل الإنفاق إلى وضع ذهبي. فإن غيّر فريق الولاء النقاط لتتراكم لكل وحدة عملة بدلًا من كل مئة سنت، أو بدّل فريق الطلبات `lines` إلى خريطة مفاتيحها SKU، يتموج التغيير إلى وحدات يملكها آخرون.

تعطي النسخة المعاد هيكلتها كل وحدة واجهة عامة صغيرة وتترك كلًّا منها يملك ثوابته. يحسب الطلب إجمالياته بنفسه ويطبّق الخصومات عبر طريقة. ويملك العميل قواعد الولاء ويكشف عملية واحدة، `recordPurchase`. ويُمرَّر تاريخ المشتريات الذي احتاجه `Customer` قيمةً ضيقة، لا `Order` حيًّا.

```typescript
// customers/customer.ts
export interface PurchaseSummary { orderId: string; paidCents: number; skus: ReadonlyMap<string, number> }

export class Customer {
  #tier: "standard" | "gold" = "standard";
  #pointsBalance = 0;
  #lifetimeSpendCents = 0;
  readonly #purchases: PurchaseSummary[] = [];

  constructor(readonly id: string, readonly email: string) {}

  get isGold(): boolean { return this.#tier === "gold"; }
  get pointsBalance(): number { return this.#pointsBalance; }

  recordPurchase(purchase: PurchaseSummary): void {
    this.#purchases.push(purchase);
    this.#pointsBalance += Math.floor(purchase.paidCents / 100);
    this.#lifetimeSpendCents += purchase.paidCents;
    if (this.#lifetimeSpendCents >= 500_000) this.#tier = "gold";
  }

  favoriteSkus(limit = 5): string[] {
    const counts = new Map<string, number>();
    for (const p of this.#purchases) {
      for (const [sku, qty] of p.skus) counts.set(sku, (counts.get(sku) ?? 0) + qty);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([sku]) => sku);
  }
}

// orders/order.ts
import type { PurchaseSummary } from "../customers/customer";

export interface OrderLine { sku: string; quantity: number; unitPriceCents: number }

export class Order {
  readonly #lines: OrderLine[] = [];
  #discountRate = 0;
  #status: "open" | "placed" = "open";

  constructor(readonly id: string) {}

  addLine(line: OrderLine): void {
    if (this.#status !== "open") throw new Error(`Order ${this.id} is already placed`);
    this.#lines.push(line);
  }

  get subtotalCents(): number {
    return this.#lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  get totalCents(): number {
    return this.subtotalCents - Math.round(this.subtotalCents * this.#discountRate);
  }

  place(discountRate: number): PurchaseSummary {
    this.#discountRate = discountRate;
    this.#status = "placed";
    const skus = new Map<string, number>();
    for (const l of this.#lines) skus.set(l.sku, (skus.get(l.sku) ?? 0) + l.quantity);
    return { orderId: this.id, paidCents: this.totalCents, skus };
  }
}

// checkout/place-order.ts
import { Customer, type PurchaseSummary } from "../customers/customer";
import { Order } from "../orders/order";

export function placeOrder(order: Order, customer: Customer): PurchaseSummary {
  const summary = order.place(customer.isGold ? 0.05 : 0);
  customer.recordPurchase(summary);
  return summary;
}

const customer = new Customer("c-42", "ada@example.com");
const order = new Order("o-1001");
order.addLine({ sku: "TEA-EARLGREY", quantity: 3, unitPriceCents: 899 });
const result = placeOrder(order, customer);
console.log(result.paidCents, customer.pointsBalance, customer.favoriteSkus());
```

تسري التبعية الآن في اتجاه واحد: تستورد `orders` نوعًا من `customers`، و`customers` لا تعرف شيئًا عن `Order`. ويحرس كل صنف حقوله بأعضاء صنف خاصة، والأشياء الوحيدة التي تعبر الحد قيمة صريحة (`PurchaseSummary`) واستعلام (`isGold`). وإن أردت كسر حتى تبعية النوع تلك، فانقل `PurchaseSummary` إلى وحدة مشتركة صغيرة تعتمد عليها الاثنتان، وهذا علاج «الوحدة الثالثة» لدى Fowler.

## عمليات إعادة الهيكلة المفيدة

- [نقل دالة](../نقل-دالة/) و[نقل حقل](../نقل-حقل/): ضع السلوك والبيانات على الجانب نفسه من الحد. وهذه الحركة الأولى، وكثيرًا الوحيدة المطلوبة.
- [إخفاء المفوَّض](../إخفاء-المفوَّض/): حين يجب أن تمد وحدة يدها عبر أخرى، أعطِ الوحدة الوسطى طريقة حتى يكف المستدعون عن الاعتماد على دواخلها.
- [استخراج صنف](../استخراج-صنف/): حين تتشارك وحدتان اهتمامًا، اسحبه إلى وحدة ثالثة بواجهتها الواضحة.
- [تغليف السجل](../تغليف-السجل/) و[تغليف المجموعة](../تغليف-المجموعة/): توقف عن كشف حقول ومصفوفات قابلة للتغيير يستطيع الآخرون إعادة كتابتها.
- [استبدال الصنف الفرعي بمفوَّض](../استبدال-الصنف-الفرعي-بمفوَّض/) و[استبدال الصنف الأعلى بمفوَّض](../استبدال-الصنف-الأعلى-بمفوَّض/): حين تكون الحميمية بين صنف أب وصنف ابن، بدّل الوراثة بالتركيب حتى تمر العلاقة عبر واجهة عامة.
- [تحويل القيمة إلى مرجع](../تحويل-القيمة-إلى-مرجع/) أو عكسها، [تحويل المرجع إلى قيمة](../تحويل-المرجع-إلى-قيمة/): مرّر لقطة بدلًا من كائن حي حين لا يحتاج المستقبِل إلا القراءة.

## متى تستخدمه

تحمّل الاقتران الوثيق معقول في حالات ضيقة قليلة:

- يكون الصنفان مفهومًا واحدًا حقًا قُسّم للقراءة، ويعيشان في الملف أو الحزمة نفسها، ويتغيران معًا على أي حال (مثل محلل ونوع رموزه).
- يكون أحد الصنفين مساعدًا خاصًا أو بانيًا للآخر، مصرّحًا به في الوحدة نفسها ولا يُصدَّر أبدًا.
- كود اختبار يفحص عن قصد دواخل الكود قيد الاختبار، ما دام كود الإنتاج لا يفعل.
- حلقات داخلية حرجة الأداء حيث استدعاء طريقة إضافي أو نسخة إضافية مكلف بشكل مقيس والكود معزول جيدًا.
- تجربة قصيرة العمر أو نص ترحيل سيُحذف.

## متى لا تستخدمه

أصلح الرائحة حين:

- تملك الوحدتين أشخاص أو فرق مختلفة، أو يُتوقع تقسيمهما إلى حزم أو خدمات منفصلة.
- تُكتب الثوابت (الإجماليات، والأرصدة، والحالات) من أكثر من وحدة.
- تكون التبعية بين الوحدات دائرية.
- تكسر التغييرات في وحدة اختبارات الأخرى بانتظام.
- يعتمد صنف فرعي على حالة محمية يعتبرها مؤلف أبيه تفصيل تنفيذ.

## أنماط ذات صلة

- [حسد الميزات](../حسد-الميزات/): دالة واحدة مهتمة بصنف آخر أكثر من صنفها. والتداول من الداخل النسخة على مستوى الوحدة، وكثيرًا ثنائية الاتجاه، من الاختلال نفسه.
- [سلاسل الرسائل](../سلاسل-الرسائل/): سلاسل تنقل طويلة عبر بنية كائنات أخرى، طريقة شائعة يتسرب بها علم الداخل.
- [الرجل الوسيط](../الرجل-الوسيط/): الخطر المعاكس حين تفرط في إخفاء المفوَّض؛ صنف لا يفعل إلا تمرير الاستدعاءات.
- [صنف البيانات](../صنف-البيانات/): حاملات البيانات السلبية تدعو الوحدات الأخرى إلى التلاعب بحقولها، وهكذا يبدأ كثير من التداول من الداخل.
- [قانون ديميتر](../قانون-ديميتر/): الإرشاد بالتحدث فقط إلى متعاونيك المباشرين.
- [إخفاء المعلومات](../إخفاء-المعلومات/): المبدأ الذي تنتهكه هذه الرائحة.
- [الاقتران المنخفض](../الاقتران-المنخفض/): هدف التصميم الذي تستعيده عمليات إعادة الهيكلة.
- [التبعية الدائرية](../التبعية-الدائرية/): العرض على مستوى الحزم الذي كثيرًا ما يرافق الحميمية ثنائية الاتجاه.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018، الفصل 3، «Bad Smells in Code» (كُتب مع Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الأولى، Addison-Wesley، 1999، حيث تظهر الرائحة باسم «Inappropriate Intimacy».
- Martin Fowler، كتالوج عمليات إعادة الهيكلة على الإنترنت. <https://refactoring.com/catalog/>
- David L. Parnas، «On the Criteria to Be Used in Decomposing Systems into Modules»، *Communications of the ACM*، 15(12)، 1972. <https://doi.org/10.1145/361598.361623>
- Karl J. Lieberherr وIan M. Holland، «Assuring Good Style for Object-Oriented Programs»، *IEEE Software*، 6(5)، 1989. الورقة التي قدمت قانون ديميتر.
- William C. Wake، *Refactoring Workbook*، Addison-Wesley، 2003.
- Wikipedia، «Code smell». <https://en.wikipedia.org/wiki/Code_smell>
- Wikipedia، «Coupling (computer programming)». <https://en.wikipedia.org/wiki/Coupling_(computer_programming)>
