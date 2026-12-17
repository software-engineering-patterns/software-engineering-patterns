---
title: إدخال حالة خاصة
slug: إدخال-حالة-خاصة
category: refactorings
kind: refactoring
summary: استبدل بالفحوص المتكررة لقيمة معينة، مثل عميل مفقود أو مجهول، كائنَ حالة خاصة يجيب عن الأسئلة نفسها بالسلوك الافتراضي المتفق عليه.
aliases:
  - إدخال حالة خاصة
  - إدخال كائن فارغ
  - Introduce Special Case
  - Introduce Null Object
tags:
  - refactoring
  - conditionals
  - null-handling
  - polymorphism
related:
  - الحالة-الخاصة
  - الكائن-الفارغ
  - إدخال-كائن-فارغ
  - استبدال-الشرط-بتعدد-الأشكال
  - الشيفرة-المكررة
  - دمج-الدوال-في-صنف
  - التبديلات-المتكررة
  - مبدأ-استبدال-ليسكوف
---
# إدخال حالة خاصة

## ملخص

يجد إدخال حالة خاصة كودًا يفحص مرارًا وتكرارًا قيمة معينة واحدة (عادةً `null`، أو `undefined`، أو قيمة حارسة مثل `"unknown"`) ثم يفعل الشيء الاحتياطي نفسه في كل مرة. ويستبدل بتلك القيمة كائن حالة خاصة له الواجهة نفسها للشيء الحقيقي ويعيد السلوك الاحتياطي بنفسه. ويتوقف المستدعون عن الفحص ويستدعون الدوال فحسب. ويعطيه Martin Fowler هذا الاسم في الطبعة الثانية من *Refactoring*؛ وفي الطبعة الأولى كان الأضيق Introduce Null Object (إدخال كائن فارغ).

## الدافع

تخيّل متجرًا يتيح للناس الدفع ضيوفًا. طلبات الضيوف ليس لها سجل عميل، فـ`order.customer` هو `null`. وكل قطعة كود تلمس عميلًا تبدأ الآن بالطريقة نفسها: يطبع الإيصال «Guest» إن لم يكن هناك عميل، وتعيد وحدة الولاء صفر نقاط، وتتخطى وحدة الخصم خصم الأعضاء، وتتخطى وحدة البريد التسويق. كل فحص من هذه صغير وواضح. ومعًا هي [شيفرة مكررة](../الشيفرة-المكررة/) بسياسة مخفية داخلها. وإن قرر العمل أن الضيوف ينبغي أن يحصلوا على خصم ترحيبي، فعليك إيجاد كل `if (customer === null)` وتقرير أيها يهتم.

والأسوأ أن كل مستدعٍ جديد عليه تذكّر الفحص. انسَه مرة فتحصل على `TypeError: Cannot read properties of null`، الخطأ الذي سماه Tony Hoare «خطئي بمليار دولار» حين نظر إلى الوراء إلى اختراعه [المرجع الفارغ](https://en.wikipedia.org/wiki/Null_pointer).

يحوّل كائن الحالة الخاصة السياسة المتكررة إلى بيانات. تنشئ `GuestCustomer` يجيب عن `displayName` بـ«Guest»، وعن `loyaltyPoints` بـ0، وعن `acceptsMarketing` بـ`false`. للطلب دائمًا عميل؛ وأحيانًا يكون ذلك العميل الضيف. والكود الذي لا يهتم بالفرق يتوقف عن الفحص. والكود الذي يهتم يسأل `customer.isGuest` صراحة، وهذا يُقرأ سؤالًا من المجال بدلًا من فحص null.

يصف Fowler النتيجة بأنها نمط [الحالة الخاصة](../الحالة-الخاصة/) من *Patterns of Enterprise Application Architecture*، ونمط [الكائن الفارغ](../الكائن-الفارغ/) (الذي كتبه Bobby Woolf) أشهر مثال عليه: حالة خاصة لـ«لا شيء» دوالها لا تفعل شيئًا. وإدخال حالة خاصة هو عملية إعادة الهيكلة التي توصلك إلى هناك من كود موجود. تشرح صفحتا النمطين التصميم؛ وتشرح هذه الصفحة الخطوات.

## الخطوات

تعمل خطوات Fowler للأصناف، والكائنات الحرفية، والسجلات المحوّلة. والموضوع هو النوع الذي تستبدل قيمته الخاصة (هنا، `Customer`).

1. **أضف خاصية فحص الحالة الخاصة إلى الموضوع**، تعيد `false`. مثلًا، `get isGuest() { return false; }`.
2. **أنشئ صنف أو كائن حالة خاصة** بتلك الخاصية فقط، تعيد `true`.
3. **طبّق [استخراج دالة](../استخراج-دالة/) على كود المقارنة.** استبدل بكل `customer === null` (أو `customer.id === "guest"`) استدعاءً لدالة واحدة، مثل `isGuest(customer)`. الآن تجلس معرفة شكل «الخاص» في مكان واحد.
4. **أدخل كائن الحالة الخاصة إلى الكود.** حيثما تُنشأ القيمة الخاصة أو تُعاد (بحث في مستودع، أو محلل، أو معامل افتراضي)، أعد كائن الحالة الخاصة بدلًا من ذلك.
5. **غيّر جسم دالة المقارنة** لتستخدم الخاصية: `return customer.isGuest;`.
6. **اختبر.**
7. **انقل السلوك الاحتياطي المشترك إلى الحالة الخاصة.** لكل عميل يفعل فرع حالته الخاصة الشيء نفسه كالآخرين، أعطِ كائن الحالة الخاصة دالة أو خاصية تعيد ذلك الجواب، واحذف الفرع. ويساعد [دمج الدوال في صنف](../دمج-الدوال-في-صنف/) أو [دمج الدوال في تحويل](../دمج-الدوال-في-تحويل/) حين يكون المنطق الاحتياطي منتشرًا.
8. **ضمّن دالة المقارنة** بـ[تضمين دالة](../تضمين-دالة/) حيثما ما زال المستدعون يحتاجون تمييز الحالة الخاصة، حتى يقرؤوا `customer.isGuest` مباشرة.

العملاء الذين يختلف سلوكهم الاحتياطي عن المشترك يحتفظون بفحص صريح. وهذا لا بأس به: تغطي الحالة الخاصة الجواب المشترك، وتبقى الاستثناءات مرئية.

## مثال

**قبل.** خدمة طلبات في متجر يدعم الدفع كضيف. أربع وحدات تفحص عميلًا مفقودًا.

```typescript
interface CustomerRecord {
  id: string;
  name: string;
  email: string;
  loyaltyPoints: number;
  marketingOptIn: boolean;
}

interface Order {
  id: string;
  totalCents: number;
  customer: CustomerRecord | null;
}

export function receiptGreeting(order: Order): string {
  const name = order.customer === null ? "Guest" : order.customer.name;
  return `Thanks for your order, ${name}!`;
}

export function pointsEarned(order: Order): number {
  if (order.customer === null) return 0;
  return Math.floor(order.totalCents / 100);
}

export function memberDiscountCents(order: Order): number {
  if (order.customer === null) return 0;
  return order.customer.loyaltyPoints >= 1_000 ? Math.round(order.totalCents * 0.05) : 0;
}

export function marketingRecipients(orders: Order[]): string[] {
  return orders
    .filter((o) => o.customer !== null && o.customer.marketingOptIn)
    .map((o) => o.customer!.email);
}
```

تأكيد عدم الفراغ `o.customer!` في الدالة الأخيرة تلميح إلى أن فحص null والاستخدام قد تباعدا.

**بعد.** صنف `Customer` صغير وحالة خاصة `GuestCustomer` يتشاركان واجهة واحدة.

```typescript
class Customer {
  constructor(private readonly record: CustomerRecord) {}

  get isGuest(): boolean {
    return false;
  }
  get name(): string {
    return this.record.name;
  }
  get email(): string | undefined {
    return this.record.email;
  }
  get loyaltyPoints(): number {
    return this.record.loyaltyPoints;
  }
  get acceptsMarketing(): boolean {
    return this.record.marketingOptIn;
  }
  pointsFor(totalCents: number): number {
    return Math.floor(totalCents / 100);
  }
}

class GuestCustomer extends Customer {
  constructor() {
    super({ id: "guest", name: "Guest", email: "", loyaltyPoints: 0, marketingOptIn: false });
  }
  override get isGuest(): boolean {
    return true;
  }
  override get email(): undefined {
    return undefined;
  }
  override pointsFor(): number {
    return 0;
  }
}

const GUEST: Customer = new GuestCustomer();
Object.freeze(GUEST);

interface Order {
  id: string;
  totalCents: number;
  customer: Customer;
}

export function toOrder(row: { id: string; totalCents: number; customer: CustomerRecord | null }): Order {
  return {
    id: row.id,
    totalCents: row.totalCents,
    customer: row.customer === null ? GUEST : new Customer(row.customer),
  };
}
```

`toOrder` المكان الوحيد الذي ما زال يعرف أن الضيوف كانوا `null`. ويفقد العملاء فروعهم:

```typescript
export function receiptGreeting(order: Order): string {
  return `Thanks for your order, ${order.customer.name}!`;
}

export function pointsEarned(order: Order): number {
  return order.customer.pointsFor(order.totalCents);
}

export function memberDiscountCents(order: Order): number {
  return order.customer.loyaltyPoints >= 1_000 ? Math.round(order.totalCents * 0.05) : 0;
}

export function marketingRecipients(orders: Order[]): string[] {
  return orders
    .filter((o) => o.customer.acceptsMarketing)
    .flatMap((o) => (o.customer.email ? [o.customer.email] : []));
}

const order = toOrder({ id: "ORD-77", totalCents: 4_250, customer: null });
console.log(receiptGreeting(order)); // Thanks for your order, Guest!
console.log(pointsEarned(order)); // 0
```

لم تحتج `memberDiscountCents` إلى أي معالجة خاصة إطلاقًا: للضيف صفر نقاط ولاء، فالقاعدة العامة تعطي أصلًا الجواب الصحيح. وهذا يحدث كثيرًا حالما تحمل الحالة الخاصة قيمًا معقولة، وهو أقوى علامة على أن عملية إعادة الهيكلة كانت تستحق.

### تنويعات

- **كائن حرفي.** إن لم تتغير الحالة الخاصة أبدًا ولم تحتج دوالًا بمنطق، فكائن حرفي مجمّد يحقق واجهة يكفي: `const GUEST: CustomerView = Object.freeze({ isGuest: true, name: "Guest", ... })`. والتجميد مهم: الحالة الخاصة المشتركة التي يعدّلها مستدعٍ واحد تفسد كل مستدعٍ آخر.
- **التحويل.** حين تكون البيانات سجلًا بسيطًا من واجهة برمجية أو قاعدة بيانات، أثرِها في خطوة تحويل عند الحد (تنويع «Combine Functions into Transform» لدى Fowler) حتى يرى الكود اللاحق دائمًا سجلًا كاملًا.
- **ما وراء null.** يمكن أن تكون القيمة الخاصة أي حالة متفق عليها: عميل «مجهول»، أو مستودع «غير معيّن»، أو مسجّل «لا يفعل شيئًا»، أو حصة «غير محدودة». وعملية إعادة الهيكلة نفسها.

## متى تستخدمه

- **حين يفحص مستدعون كثيرون القيمة الخاصة نفسها ثم يفعلون الشيء نفسه.** ذلك السلوك الاحتياطي المتكرر سياسة، وينتمي إلى كائن واحد.
- **حين يسبب نسيان الفحص انهيارات.** استبدال كائن بـ`null` يجعل الحالة المفقودة مستحيلة الإسناد بالخطأ.
- **حين تكون القيم الاحتياطية معقولة فعلًا.** للضيف حقًا صفر نقاط ولا موافقة تسويقية، فالأجوبة الافتراضية صحيحة، لا ملائمة فقط.
- **حين تحمّل البيانات عند حد واضح.** المستودع، أو المحلل، أو المُخطِّط مكان واحد طبيعي لاستبدال الحالة الخاصة.
- **حين تكون الحالة الخاصة مفهومًا حقيقيًا في المجال.** «ضيف»، أو «غير معيّن»، أو «زبون عابر» تستحق اسمًا في الكود.

## متى لا تستخدمه

- **حين يتفاعل كل المستدعين بشكل مختلف.** إن فعل كل عميل شيئًا مختلفًا لقيمة مفقودة، فليس للحالة الخاصة سلوك مشترك تحمله، ولا تفعل إلا نقل الفحوص.
- **حين يجب ملاحظة الغياب.** وسيلة دفع مفقودة ينبغي أن توقف الدفع، لا أن تتصرف بصمت كوسيلة فارغة. وإخفاء خطأ حقيقي خلف قيم افتراضية معقولة الفشل الكلاسيكي للكائن الفارغ. افشل بصوت عالٍ بدلًا من ذلك، انظر [الفشل السريع](../الفشل-السريع/).
- **حين يعالجها نظام الأنواع جيدًا أصلًا.** في TypeScript الصارمة، `Customer | undefined` مع التسلسل الاختياري (`customer?.name ?? "Guest"`) واضح ومفحوص من المترجم. وإن كانت هناك فحصان أو ثلاثة كهذه، فذلك كثيرًا يكفي.
- **حين ستنتهك الحالة الخاصة عقد الموضوع.** إن كان يجب أن تعيد `GuestCustomer.email` نصًا لكن الضيف ليس له واحد، فإعادة `""` كذب على المستدعين. اجعل النوع صادقًا، كما يفعل المثال بـ`string | undefined`، أو أبقِ الفحص الصريح. انظر [مبدأ استبدال ليسكوف](../مبدأ-استبدال-ليسكوف/).
- **حين تُسلسل البيانات.** كائن حالة خاصة يُكتب عائدًا إلى قاعدة بيانات أو واجهة برمجية كأنه عميل حقيقي قد ينشئ سجلات وهمية. حوّله عائدًا إلى `null` عند الحد الخارج.

## إعادة الهيكلة العكسية

لا يسمّي Fowler عكسًا. للتراجع عن التغيير، ضمّن سلوك الحالة الخاصة عائدًا في كل عميل فحوصًا صريحة وأعد `null` من الحد مجددًا. افعل هذا حين تراكم الحالة الخاصة تجاوزات كثيرة لدرجة أنها لم تعد تشبه الموضوع، أو حين يحتاج الغياب أن يكون مرئيًا لفاحص الأنواع.

## أنماط ذات صلة

- [الحالة الخاصة](../الحالة-الخاصة/): نمط التصميم الذي تنتجه عملية إعادة الهيكلة هذه، من *Patterns of Enterprise Application Architecture* لـFowler.
- [الكائن الفارغ](../الكائن-الفارغ/): أشيع حالة خاصة، كائن لا يفعل شيئًا، وثّقه Bobby Woolf.
- [إدخال كائن فارغ](../إدخال-كائن-فارغ/): اسم الطبعة الأولى الأضيق، الذي استخدمه أيضًا Joshua Kerievsky في *Refactoring to Patterns*. لا يتعامل إلا مع `null`؛ ويعمّمه إدخال حالة خاصة إلى أي قيمة متفق عليها.
- [استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/): الحركة العامة؛ ويطبقها إدخال حالة خاصة على قيمة واحدة.
- [الشيفرة المكررة](../الشيفرة-المكررة/): فحوص null المتكررة شكل منها.
- [دمج الدوال في صنف](../دمج-الدوال-في-صنف/): يساعد على جمع السلوك الاحتياطي في الحالة الخاصة.
- [مبدأ استبدال ليسكوف](../مبدأ-استبدال-ليسكوف/): يجب أن تحترم الحالة الخاصة عقد الموضوع.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يقدم الفصل 10، «Simplifying Conditional Logic»، إدخال حالة خاصة بتنويعات الصنف والكائن الحرفي والتحويل. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Introduce Special Case»، كتالوج Refactoring، refactoring.com. <https://refactoring.com/catalog/introduceSpecialCase.html>
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. نمط Special Case. <https://martinfowler.com/eaaCatalog/specialCase.html>
- Bobby Woolf، «Null Object»، في Robert C. Martin وDirk Riehle وFrank Buschmann (محررين)، *Pattern Languages of Program Design 3*، Addison-Wesley، 1998.
- Joshua Kerievsky، *Refactoring to Patterns*، Addison-Wesley، 2004. عملية إعادة الهيكلة Introduce Null Object.
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الأولى، Addison-Wesley، 1999. مدخل Introduce Null Object الأصلي.
- Tony Hoare، «Null References: The Billion Dollar Mistake»، محاضرة في QCon London، 2009.
- Wikipedia، «Null object pattern». <https://en.wikipedia.org/wiki/Null_object_pattern>
