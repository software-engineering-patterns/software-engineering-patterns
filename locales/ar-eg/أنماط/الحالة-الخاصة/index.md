---
title: الحالة الخاصة
slug: الحالة-الخاصة
category: enterprise-application
kind: pattern
summary: مثّل حالة بعينها، مثل عميل مفقود، أو مجهول، أو ممسوح، بكائن خاص يطبّق الواجهة نفسها ويوفّر سلوكًا معقولًا، حتى يكفّ المستدعون عن فحصها.
aliases:
  - الحالة الخاصة
  - Special Case
tags:
  - poeaa
  - polymorphism
  - null-handling
  - domain-model
related:
  - الكائن-الفارغ
  - إدخال-حالة-خاصة
  - إدخال-كائن-فارغ
  - نوع-الخيار
  - استبدال-الشرط-بتعدد-الأشكال
  - نوع-النتيجة
  - نموذج-النطاق
  - تعدد-الأشكال
---
# الحالة الخاصة

## ملخص

تستبدل الحالة الخاصة فحصًا متكررًا من نوع «إن كان الشاذ، فافعل شيئًا آخر» بكائن. فحين يكون العميل مفقودًا، أو مجهولًا، أو ممسوحًا، يعيد البحث `MissingCustomer` أو `GuestCustomer` يطبّق واجهة العميل العادية ويجيب عن كل سؤال بالسلوك الذي تستحقه تلك الحالة. فيعامل المستدعون كل العملاء بالتساوي، وتعيش المعرفة بكل حالة شاذة في صنف واحد بدلًا من عشرات عبارات `if`.

## الغرض

إزالة المنطق الشرطي المكرر لحالة بعينها بمنح تلك الحالة نوعها الفرعي الخاص، بسلوك صحيح للحالة، حتى يستطيع المستدعون الاعتماد على [تعدد الأشكال](https://en.wikipedia.org/wiki/Polymorphism_(computer_science)) بدلًا من الفحص.

## المشكلة

تخيّل خط معالجة الطلبات لمتجر إلكتروني. تشير الطلبات إلى عميل، لكن ليس لكل طلب عميل قابل للاستخدام:

- **الدفع كضيف** بلا حساب عميل إطلاقًا، فقط بريد إلكتروني للإيصال.
- **العملاء الممسوحون** قدّموا طلب خصوصية؛ فحُذف حسابهم، لكن يجب أن تبقى طلباتهم التاريخية للمحاسبة.

يعيد بحث العميل `Customer | null`، ويعالج كل مستهلك `null` بطريقته:

```typescript
const customer = await customers.findById(order.customerId); // Customer | null
const name = customer ? customer.name : "Guest";
const discount = customer?.tier === "gold" ? 0.1 : 0;
const points = customer ? Math.floor(total / 100) : 0;
if (customer?.marketingOptIn) await newsletter.enroll(customer.email);
const receiptTo = customer?.email ?? order.guestEmail; // undefined for erased customers
```

تظهر الفحوص نفسها في خدمة الدفع، وصفحة تاريخ الطلبات، ومولّد الفواتير، ومهمة الولاء، ووحدة تحكم الدعم. وهي تختلف. تقول صفحة التاريخ «ضيف» للعملاء الممسوحين، وهذا خطأ ويربك موظفي الدعم. ونسي مولّد الفواتير الفحص كليًا وينهار على العملاء الممسوحين مرة شهريًا. وتمنح مهمة الولاء نقاطًا للضيوف لأن أحدهم كتب `customer?.points ?? 0` في مكان و`customer ? ... : 0` في آخر. وإضافة حالة شاذة ثالثة («حساب العميل معلّق») ستعني إيجاد كل واحد من تلك الفحوص وتعديله.

سمّى Tony Hoare الإشارة الفارغة «خطأه ذا المليار دولار»؛ وهذه نسخته اليومية المحلية. و[المؤشر الفارغ](https://en.wikipedia.org/wiki/Null_pointer) ليس المشكلة حقًا هنا. المشكلة أن للحالة الخاصة سلوكًا، وذلك السلوك يُعاد اختراعه عند كل موضع استدعاء.

## السياق والقوى المؤثرة

- **الحالة تتكرر.** يحتاج مستدعون كثيرون معالجة الموقف غير المعتاد نفسه.
- **المعالجة في الغالب نفسها في كل مكان.** «لا يحصل الضيوف على خصم ولا يكسبون نقاطًا» قاعدة عمل، لا قرار لكل شاشة.
- **قد توجد عدة حالات خاصة**، لكلٍّ قواعد مختلفة: للضيف ما زال عنوان إيصال؛ وللعميل الممسوح لا.
- **بعض المستدعين يحتاجون المعرفة حقًا.** يجب أن تقول وحدة تحكم الدعم «ممسوح» صراحةً، ويجب أن ترفض بعض تدفقات العمل المتابعة.
- **قد تخفي الافتراضيات الصامتة الأخطاء.** الكائن الذي يجيب بهدوء «صفر» قد يحجب مشكلة بيانات حقيقية كان ينبغي أن تخفق بصوت عالٍ.
- **ينبغي أن تساعد الأنواع.** في TypeScript، يفرض نوع الإعادة القابل للفراغ الفحوص؛ وتزيل الحالة الخاصة الحاجة إليها، وهذا جيد فقط إن كان السلوك الافتراضي صحيحًا.

## الحل

أنشئ صنفًا فرعيًا (أو تطبيقًا آخر للواجهة نفسها) لكل حالة خاصة، وأعد نسخة منه حيثما تنشأ الحالة بدلًا من إعادة `null`، أو قيمة سحرية، أو خطأ. ويجيب كل صنف حالة خاصة عن كل طريقة بالسلوك الذي تستحقه تلك الحالة: اسم عرض، وخصم صفري، ولا عنوان تسويق، وهكذا.

المشاركون:

- **الواجهة المشتركة**: ما يستطيع كل عميل فعله، مثل `displayName()`، و`loyaltyDiscountRate()`، و`pointsFor(total)`.
- **التطبيق العادي**: الشيء الحقيقي، مثل `RegisteredCustomer`.
- **الحالات الخاصة**: صنف واحد لكل حالة، مثل `GuestCustomer` و`ErasedCustomer`، لكلٍّ سلوكه.
- **المنتِج**: المستودع، أو المصنع، أو الباحث الذي يقرر أي كائن يُعاد. وهذا المكان الوحيد الذي يعرف كيف يكشف كل حالة.

في *Patterns of Enterprise Application Architecture* (PoEAA)، يصف فاولر الحالة الخاصة بأنها صنف فرعي يوفر سلوكًا خاصًا لحالات بعينها، ويسمّي [الكائن الفارغ](../الكائن-الفارغ/) حالة خاصة من الحالة الخاصة. والفرق يستحق الإبقاء عليه واضحًا:

- **الكائن الفارغ** يقف مكان «لا شيء» ولا يفعل شيئًا: مسجِّل يتجاهل الرسائل، أو خصم يطرح صفرًا. وعادةً يوجد واحد، وهو محايد.
- **الحالة الخاصة** تقف مكان موقف ذي معنى في النطاق وتفعل شيئًا خاصًا به. وقد يوجد عدة منها (مفقود، ومجهول، وضيف، وممسوح، ومعلّق)، ولكلٍّ سلوك حقيقي، مثل عنوان إيصال الضيف أو تسمية «عميل سابق» للعميل الممسوح.

الفكرة أقدم من الكائنات: لحساب الفاصلة العائمة IEEE 754 حالاته الخاصة في [NaN](https://en.wikipedia.org/wiki/NaN) واللانهايات: قيم خاصة تتدفق عبر الحساب دون كسره.

## البنية

```mermaid
classDiagram
    class Customer {
        <<interface>>
        +kind: string
        +displayName() string
        +loyaltyDiscountRate() number
        +pointsFor(totalCents) number
        +receiptAddress() string
        +marketingAddress() string
    }
    class RegisteredCustomer
    class GuestCustomer
    class ErasedCustomer
    class CustomerDirectory {
        +forOrder(order) Promise~Customer~
    }
    Customer <|.. RegisteredCustomer
    Customer <|.. GuestCustomer
    Customer <|.. ErasedCustomer
    CustomerDirectory ..> Customer : always returns one
```

`CustomerDirectory` الشيفرة الوحيدة التي تقرر أي حالة تنطبق. ولا يعيد `null` أبدًا. ويعمل كل مستدعٍ بواجهة `Customer`، ويجيب كل تطبيق بطريقته. وتبقى خاصية `kind` متاحة للمستدعي النادر الذي يجب أن يميّز الحالات، مثل وحدة تحكم الدعم.

## مثال

الواجهة والتطبيق العادي:

```typescript
export interface Customer {
  readonly kind: "registered" | "guest" | "erased";
  displayName(): string;
  loyaltyDiscountRate(): number;
  pointsFor(totalCents: number): number;
  receiptAddress(): string | undefined;
  marketingAddress(): string | undefined;
}

type Tier = "standard" | "silver" | "gold";
const TIER_DISCOUNT: Record<Tier, number> = { standard: 0, silver: 0.05, gold: 0.1 };

export class RegisteredCustomer implements Customer {
  readonly kind = "registered";

  constructor(
    readonly id: string,
    private readonly name: string,
    private readonly email: string,
    private readonly tier: Tier,
    private readonly marketingOptIn: boolean,
  ) {}

  displayName(): string { return this.name; }
  loyaltyDiscountRate(): number { return TIER_DISCOUNT[this.tier]; }
  pointsFor(totalCents: number): number { return Math.floor(totalCents / 100); }
  receiptAddress(): string { return this.email; }
  marketingAddress(): string | undefined { return this.marketingOptIn ? this.email : undefined; }
}
```

حالتان خاصتان، لكلٍّ قواعدها. ما زال الضيف يحصل على إيصال؛ ولا يحصل العميل الممسوح على أي شيء قد يعرّفه. وليس للحالة الممسوحة حالة، فتخدم نسخة واحدة مجمّدة الجميع.

```typescript
export class GuestCustomer implements Customer {
  readonly kind = "guest";

  constructor(private readonly checkoutEmail: string) {}

  displayName(): string { return "Guest"; }
  loyaltyDiscountRate(): number { return 0; }      // loyalty requires an account
  pointsFor(): number { return 0; }
  receiptAddress(): string { return this.checkoutEmail; }
  marketingAddress(): undefined { return undefined; } // no consent was ever given
}

export class ErasedCustomer implements Customer {
  static readonly instance: ErasedCustomer = Object.freeze(new ErasedCustomer());
  readonly kind = "erased";

  private constructor() {}

  displayName(): string { return "Former customer"; }
  loyaltyDiscountRate(): number { return 0; }
  pointsFor(): number { return 0; }
  receiptAddress(): undefined { return undefined; }
  marketingAddress(): undefined { return undefined; }
}
```

المنتِج المكان الوحيد الذي يكشف كل حالة:

```typescript
export interface Order {
  id: string;
  customerId: string | null; // null for guest checkout
  guestEmail: string | null;
  subtotalCents: number;
}

interface CustomerRow { id: string; name: string; email: string; tier: Tier; marketing_opt_in: boolean }
interface CustomerStore { findRow(id: string): Promise<CustomerRow | undefined> }

export class CustomerDirectory {
  constructor(private readonly store: CustomerStore) {}

  async forOrder(order: Order): Promise<Customer> {
    if (order.customerId === null) {
      if (!order.guestEmail) throw new Error(`Guest order ${order.id} has no email; data is corrupt`);
      return new GuestCustomer(order.guestEmail);
    }
    const row = await this.store.findRow(order.customerId);
    if (!row) return ErasedCustomer.instance;
    return new RegisteredCustomer(row.id, row.name, row.email, row.tier, row.marketing_opt_in);
  }
}
```

يُقرأ المستدعون الآن كقواعد العمل التي يطبّقونها، بلا فحوص للغياب:

```typescript
interface Mailer { send(to: string, subject: string, body: string): Promise<void> }
interface Newsletter { enroll(email: string): Promise<void> }

interface Confirmation { greeting: string; totalCents: number; pointsEarned: number }

export async function confirmOrder(
  order: Order,
  directory: CustomerDirectory,
  mailer: Mailer,
  newsletter: Newsletter,
): Promise<Confirmation> {
  const customer = await directory.forOrder(order);

  const discountCents = Math.round(order.subtotalCents * customer.loyaltyDiscountRate());
  const totalCents = order.subtotalCents - discountCents;
  const pointsEarned = customer.pointsFor(totalCents);
  const greeting = `Thanks, ${customer.displayName()}!`;

  const receiptTo = customer.receiptAddress();
  if (receiptTo) await mailer.send(receiptTo, `Order ${order.id}`, `${greeting} Total: ${totalCents / 100}`);

  const marketingTo = customer.marketingAddress();
  if (marketingTo) await newsletter.enroll(marketingTo);

  return { greeting, totalCents, pointsEarned };
}
```

يبقى فحصان، على عنواني الإيصال والتسويق، وذلك صادق: العنوان بيانات اختيارية حقًا، فتقول الطريقة `string | undefined` وينطبق انضباط [نوع الخيار](../نوع-الخيار/). وما اختفى كل فحص وُجد فقط لتوفير سلوك خاص بالحالة. وإضافة `SuspendedCustomer` لاحقًا تعني صنفًا جديدًا واحدًا وفرعًا جديدًا واحدًا في `CustomerDirectory`؛ ولا يتغير `confirmOrder`، وصفحة التاريخ، ومولّد الفواتير.

تستخدم وحدة تحكم الدعم، التي يجب أن تميّز الحالات، `kind` مع `switch` شامل فيعلّم المترجم أي حالة جديدة:

```typescript
function supportLabel(customer: Customer): string {
  switch (customer.kind) {
    case "registered": return customer.displayName();
    case "guest": return `Guest checkout (receipt to ${customer.receiptAddress()})`;
    case "erased": return "Account erased at customer request";
  }
}
```

## متى تستخدمه

- حين يفحص مستدعون كثيرون الحالة نفسها بعينها (مفقود، ومجهول، وضيف، وافتراضي، ومنتهٍ) ثم يفعلون الشيء نفسه.
- حين يكون للحالة سلوك نطاق ذو معنى، مثل تسمية، أو قاعدة سعر، أو قرار أهلية، لا مجرد «تخطَّ».
- حين توجد عدة حالات خاصة متميزة، لكلٍّ قواعدها، والفحوص لها تنتشر.
- حين تريد إضافة حالات خاصة جديدة لاحقًا دون لمس كل مستدعٍ.
- حين يجب أن يعيد استعلام دائمًا شيئًا قابلًا للاستخدام، كما في عمليات البحث للعرض أو التقارير حيث «غير موجود» نتيجة عادية.

## متى لا تستخدمه

- حين يكون الغياب خطأً يجب أن يعالجه المستدعي، مثل دفعة لعميل ينبغي أن يوجد. فإعادة بديل غير مؤذٍ ستخفي خطأً؛ ارمِ استثناءً، أو أعد [نوع النتيجة](../نوع-النتيجة/).
- حين يختلف المستدعون حقًا في كيف يعاملون الحالة. فحينها [نوع الخيار](../نوع-الخيار/) (أو نوع قابل للفراغ بفحوص فراغ صارمة) أصدق: يفرض على كل مستدعٍ أن يقرر.
- حين لا يفحص الحالة إلا موضع استدعاء أو اثنان. فالشرط أبسط من هرمية أصناف.
- حين لا يكون «الافتراضي المعقول» معقولًا لكل طريقة. فإن رمت نصف طرق الحالة الخاصة «غير مدعوم»، فالتجريد خاطئ.
- حين ستحتاج الحالة الخاصة انتحال كيان في الكتابات، مثل حفظه أو تحديثه. فالحالات الخاصة أفضل للقراءات والقرارات، لا للاستمرارية.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تزيل الشروط المكررة عبر مستدعين كثيرين | قد تخفي أخطاءً حقيقية خلف افتراضيات معقولة الظاهر |
| يعيش السلوك الخاص بالحالة في صنف واحد لكل حالة | أصناف أكثر، ولا يستطيع المستدعون رؤية بلمحة أن الحالة خاصة |
| تُضاف الحالات الجديدة دون تعديل المستدعين | تحتاج كل طريقة على الواجهة إجابة صحيحة لكل حالة |
| يُقرأ المستدعون كقواعد العمل، بلا فحوص دفاعية | تحتاج الهوية والمساواة عناية: ضيفان ليسا العميل نفسه |
| تقترن طبيعيًا بفحوص الأنواع الشاملة حيث يلزم التمييز | تصحيح «لماذا الخصم صفر؟» يعني معرفة أن حالة خاصة أُعيدت |

التوتر المحوري بين الراحة للمستدعين ورؤية الحالة. تجعل الحالة الخاصة المسار الشائع نظيفًا، لكنها بالتصميم تجعل الحالة غير المعتادة تبدو عادية. وهذا صحيح تمامًا حين يكون للعمل إجابة محددة للحالة (لا يحصل الضيوف على خصم) وخطر حين تشير الحالة إلى مشكلة (سجل عميل ينبغي أن يوجد لكنه غير موجود). استخدم الحالة الخاصة حيث للنطاق نفسه اسم وقواعد للموقف، واحتفظ بـ`kind` أو خاصية مشابهة للأماكن القليلة التي يجب أن تميّز الحالات، واستمر في إعادة الأخطاء أو أنواع الخيار حيث يتطلب الغياب قرارًا.

## ملاحظات التنفيذ

- **اكشف الحالة في مكان واحد.** ينبغي أن يكون المستودع، أو الباحث، أو المصنع الذي ينشئ الحالة الخاصة الشيفرة الوحيدة التي تعرف كيف تتعرف عليها.
- **امنح كل حالة اسم نطاق.** يقول `GuestCustomer` و`ErasedCustomer` أكثر من `NullCustomer`. فإن لم تستطع تسمية الحالة بلغة العمل، فقد تكون كائنًا فارغًا، أو ليست حالة إطلاقًا.
- **اكشف مميِّزًا باقتصاد.** تتيح خاصية `kind` (أو استعلام `isNull` أو `isUnknown` لدى فاولر) للمستدعين القلائل الذين يجب أن يميّزوا الحالات فعل ذلك. فإن فحصها أغلب المستدعين، فالنمط لا يساعد.
- **شارك النسخ عديمة الحالة.** يمكن أن تكون الحالة الخاصة بلا حقول نسخة واحدة مجمّدة، كما هو `ErasedCustomer.instance`.
- **احذر في المساواة والهوية.** تفتقر الحالات الخاصة عادةً إلى معرّف. والشيفرة التي تجمّع الطلبات بالعميل يجب ألا تكتّل كل الضيوف معًا عميلًا واحدًا.
- **لا تحفظ الحالات الخاصة كأنها كيانات.** امنع تمرير `GuestCustomer` إلى طريقة حفظ، مثلًا بإبقاء عمليات الكتابة على نوع الكيان الملموس فقط.
- **اختبر كل طريقة لكل حالة.** كل حالة خاصة تطبيق كامل للواجهة؛ والافتراضي المفقود أو الخاطئ خطأ عمل.
- **بديل TypeScript.** باتحاد مميَّز و`switch` شامل، تستطيع إبقاء الحالات بيانات عادية ووضع السلوك في دوال. وهذا يعيد الشروط إلى الدوال لكن يُبقيها مفحوصة بالمترجم. اختر الكائنات حين يكون السلوك لكل حالة غنيًا وينمو؛ واختر الاتحاد حين تكون الحالات قليلة ومستقرة.
- **صل إليها بإعادة الهيكلة.** يصف [إدخال حالة خاصة](../إدخال-حالة-خاصة/) (من *Refactoring* لفاولر، الطبعة الثانية) و[إدخال كائن فارغ](../إدخال-كائن-فارغ/) الطريق التدريجي من الفحوص المبعثرة إلى النمط، وهو استخدام موجّه لـ[استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/).

## استخدامات معروفة

- يضبط إطار المصادقة في Django ‏`request.user` على كائن `AnonymousUser` حين لا يكون أحد مسجّل الدخول. ويطبّق واجهة المستخدم بسلوك خاص (مثلًا، `is_authenticated` خاطئ وليست له أذونات)، فلا تحتاج العروض فحص مستخدم مفقود.
- يستطيع Spring Security ملء سياق الأمان برمز مصادقة مجهول للطلبات غير المصادقة، فيكون لشيفرة الأمان دائمًا كائن مصادقة لفحصه.
- يعرّف حساب الفاصلة العائمة IEEE 754 ‏NaN واللانهاية الموجبة والسالبة قيمًا خاصة تنتشر عبر الحسابات بدلًا من إيقافها.
- تعيد `Collections.emptyList()` في Java والطرق المشابهة مجموعات فارغة مشتركة غير قابلة للتغيير، فيستطيع المستدعون المرور عليها دون فحص `null`.

## أنماط ذات صلة

- [الكائن الفارغ](../الكائن-الفارغ/): أبسط حالة خاصة، بديل محايد «لا يفعل شيئًا» للغياب؛ وتعمّمه الحالة الخاصة إلى حالات ذات معنى، وربما متعددة.
- [إدخال حالة خاصة](../إدخال-حالة-خاصة/): إعادة الهيكلة التي تستبدل الفحوص المتكررة بكائن حالة خاصة.
- [إدخال كائن فارغ](../إدخال-كائن-فارغ/): إعادة الهيكلة لتنويعة الكائن الفارغ.
- [نوع الخيار](../نوع-الخيار/): الخيار المعاكس، جعل الغياب صريحًا حتى يجب على كل مستدعٍ معالجته.
- [نوع النتيجة](../نوع-النتيجة/): استخدمه حين تكون «الحالة الخاصة» حقًا إخفاقًا يجب أن يتفاعل معه المستدعي.
- [استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/): التقنية العامة التي تطبّقها الحالة الخاصة على شرط متكرر واحد.
- [تعدد الأشكال](../تعدد-الأشكال/): مبدأ GRASP لإسناد السلوك المتغير إلى الأنواع التي تتغير.
- [نموذج النطاق](../نموذج-النطاق/): الحالات الخاصة أثمن ما تكون في نموذج نطاق غني، حيث تحمل الحالات قواعد عمل حقيقية.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. مدخل الفهرس الأصلي، «Special Case». <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Special Case»، ملخص الفهرس على martinfowler.com. <https://martinfowler.com/eaaCatalog/specialCase.html>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. انظر «Introduce Special Case». <https://refactoring.com/catalog/introduceSpecialCase.html>
- Bobby Woolf، «Null Object»، في Robert C. Martin وDirk Riehle وFrank Buschmann (محررون)، *Pattern Languages of Program Design 3*، Addison-Wesley، 1998.
- Joshua Kerievsky، *Refactoring to Patterns*، Addison-Wesley، 2004. انظر «Introduce Null Object».
- توثيق Django، «django.contrib.auth»، بما في ذلك كائن `AnonymousUser`. <https://docs.djangoproject.com/en/stable/ref/contrib/auth/>
- مرجع Spring Security، «Anonymous Authentication». <https://docs.spring.io/spring-security/reference/servlet/authentication/anonymous.html>
- ويكيبيديا، «Null object pattern». <https://en.wikipedia.org/wiki/Null_object_pattern>
