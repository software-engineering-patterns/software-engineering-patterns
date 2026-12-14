---
title: إخفاء المفوَّض
slug: إخفاء-المفوَّض
category: refactorings
kind: refactoring
summary: حين يمد العملاء أيديهم عبر كائن لاستدعاء طرق على كائن آخر يحمله، أضف طريقة على الكائن الأول تجري الاستدعاء نيابة عنهم، حتى لا يعود العملاء يعتمدون على الكائن الذي خلفه.
aliases:
  - إخفاء المفوَّض
  - Hide Delegate
tags:
  - refactoring
  - encapsulation
  - coupling
  - law-of-demeter
related:
  - إزالة-الرجل-الوسيط
  - سلاسل-الرسائل
  - الرجل-الوسيط
  - قانون-ديميتر
  - الواجهة
  - التفويض
  - استخراج-صنف
  - أخبر-ولا-تسأل
---
# إخفاء المفوَّض

## ملخص

يضيف إخفاء المفوَّض طريقة تفويض بسيطة إلى كائن خادم حتى يستطيع العملاء سؤال الخادم عن شيء بدلًا من سؤال الخادم عن كائن آخر ثم سؤال ذلك الكائن. استدعاء مثل `order.customer.loyaltyTier` يصبح `order.loyaltyTier`. ويعتمد العملاء الآن على `Order` فقط؛ ولم يعودوا يحتاجون معرفة أن الفئة تعيش على `Customer`. وهو العلاج المعياري لـ[سلاسل الرسائل](../سلاسل-الرسائل/) والطريقة اليومية لاتباع [قانون ديميتر](../قانون-ديميتر/). وعكسه، [إزالة الرجل الوسيط](../إزالة-الرجل-الوسيط/)، يتراجع عنه حين يخرج التمرير عن السيطرة.

## الدافع

[التغليف](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) لا يتعلق بإخفاء الحقول فقط. إنه يتعلق أيضًا بإخفاء البنية: مع أي الكائنات يتعاون كائن، وكيف ترتبط. العميل الذي يكتب `order.customer.loyaltyTier` تعلّم ثلاث حقائق. للطلبات عملاء، وللعملاء فئات ولاء، وطريقة الحصول على فئة طلب عبر عميله. وإن تغيرت أي من تلك الحقائق، يتغير العميل أيضًا.

وهي تتغير فعلًا. افترض أن العمل يُدخل حسابات الشركات، حيث تنتمي فئة الولاء إلى الشركة لا إلى المشتري الفرد. الآن فئة الطلب `order.customer.company?.loyaltyTier ?? order.customer.loyaltyTier`. وإن كانت عشرون موضع استدعاء عبر التسعير، وقوالب البريد، ووحدة الشحن تتنقل في السلسلة بنفسها، فكل العشرين تحتاج ذلك التغيير، وهذا [جراحة البندقية](../جراحة-البندقية/). ولو كانت تستدعي `order.loyaltyTier`، لحدث التغيير في دالة قراءة واحدة.

هذا المحتوى العملي لقانون ديميتر، الذي صاغه Karl Lieberherr وزملاؤه في Northeastern University أواخر الثمانينيات، وكثيرًا ما يُلخص بـ«تحدث فقط مع أصدقائك المباشرين». ينبغي أن تستدعي الطريقة طرقًا على كائنها، ومعاملاتها، والكائنات التي تنشئها، وحقولها المباشرة، لا على الكائنات المعادة من تلك الاستدعاءات. وسلاسل الوصول إلى الخصائص العرض المرئي لكسر تلك القاعدة. ويصلحها إخفاء المفوَّض بترك الصديق الذي لديك أصلًا يتولى التنقل نيابة عنك.

كلمة تحذير عن عدّ النقاط. يتعلق قانون ديميتر بأي الكائنات تعرفها طريقة، لا بعلامات الترقيم. `order.customer.loyaltyTier` و`const c = order.customer; c.loyaltyTier` تنشئان الاعتماد نفسه بالضبط، وإن كانت الثانية لا تحمل إلا نقطة واحدة في كل سطر. وتقسيم سلسلة عبر متغيرات مؤقتة لإرضاء أداة فحص لا يغيّر شيئًا. والسؤال الذي يجب طرحه هل ينبغي لهذا العميل أن يعرف بوجود العملاء أصلًا، وإن لم يكن ينبغي، فإخفاء المفوَّض الإصلاح الصادق.

وتدفعك عملية إعادة الهيكلة أيضًا نحو [أخبر ولا تسأل](../أخبر-ولا-تسأل/). حالما يملك `Order` سؤال «أي فئة تنطبق على هذا الطلب؟»، تكون خطوة قصيرة إلى أن يملك `Order` القرارات المعتمدة عليه، مثل هل الشحن مجاني.

إخفاء المفوَّض ليس تفويضًا بتمرير كل شيء. كل طريقة مفوِّضة كلفة صغيرة، والصنف الذي يمرر عشرات الاستدعاءات يصبح [الرجل الوسيط](../الرجل-الوسيط/). وFowler واضح في أن المقدار الصحيح من الإخفاء يتغير مع تطور الكود، وأن عليك التنقل ذهابًا وإيابًا بين إخفاء المفوَّض وإزالة الرجل الوسيط حسب الحاجة. والسؤال لأي سلسلة معينة هل ينبغي أن يعرف العملاء بالكائن في المنتصف.

## الخطوات

1. **لكل طريقة على المفوَّض يستدعيها العملاء عبر الخادم، أنشئ طريقة تفويض بسيطة على الخادم.** تسأل الطريقة المفوَّض وتعيد إجابته. وسمِّها باسم ما يريده العميل، لا باسم المسار للوصول إليه.
2. **عدّل كل عميل ليستدعي الطريقة الجديدة على الخادم.** واختبر بعد كل تغيير.
3. **إن لم يعد أي عميل يحتاج الوصول إلى المفوَّض مباشرة، فأزل دالة وصول الخادم إلى المفوَّض**، أو ضيّق ظهورها. في TypeScript، جعل الحقل `private` والترجمة طريقة سريعة لإيجاد المتأخرين.
4. **اختبر.**

## مثال

تنمذج مكتبة إلكترونية الطلبات والعملاء. للعملاء فئة ولاء تؤثر في الشحن والخصومات، ولغة مفضلة للرسائل.

```typescript
type LoyaltyTier = "standard" | "silver" | "gold";

export class Customer {
  constructor(
    readonly id: string,
    readonly name: string,
    readonly email: string,
    readonly loyaltyTier: LoyaltyTier,
    readonly locale: string,
  ) {}
}

export class Order {
  constructor(
    readonly id: string,
    readonly customer: Customer,
    readonly subtotalCents: number,
  ) {}
}

// shipping.ts
export function shippingCents(order: Order): number {
  if (order.customer.loyaltyTier === "gold") return 0;
  return order.subtotalCents >= 3_500 ? 0 : 499;
}

// discounts.ts
export function loyaltyDiscountCents(order: Order): number {
  const rate = order.customer.loyaltyTier === "gold" ? 0.1
    : order.customer.loyaltyTier === "silver" ? 0.05
    : 0;
  return Math.round(order.subtotalCents * rate);
}

// notifications.ts
export function confirmationEmail(order: Order): { to: string; locale: string; subject: string } {
  return {
    to: order.customer.email,
    locale: order.customer.locale,
    subject: `Order ${order.id} confirmed`,
  };
}
```

ثلاث وحدات تتنقل من `Order` إلى `Customer`، وتُقرأ فئة الولاء في أربعة أماكن. وميزة حسابات الشركات على خارطة الطريق. وقبل أن تهبط، أخفِ المفوَّض.

**الخطوة 1: أضف طرقًا مفوِّضة إلى Order.** لا تستحق كل سلسلة واحدة. الفئة القطعة المرجح تغيرها، فتحصل على دالة قراءة. والبريد واللغة حقائق مستقرة عن العميل ولا تُستخدم إلا للإشعارات؛ سنعود إليها.

```typescript
export class Order {
  constructor(
    readonly id: string,
    readonly customer: Customer,
    readonly subtotalCents: number,
  ) {}

  get loyaltyTier(): LoyaltyTier {
    return this.customer.loyaltyTier;
  }
}
```

**الخطوة 2: حوّل العملاء.**

```typescript
// shipping.ts
export function shippingCents(order: Order): number {
  if (order.loyaltyTier === "gold") return 0;
  return order.subtotalCents >= 3_500 ? 0 : 499;
}

// discounts.ts
export function loyaltyDiscountCents(order: Order): number {
  const rate = order.loyaltyTier === "gold" ? 0.1
    : order.loyaltyTier === "silver" ? 0.05
    : 0;
  return Math.round(order.subtotalCents * rate);
}
```

**العائد.** حين تصل حسابات الشركات، تتغير القاعدة في مكان واحد، ولا يتغير الشحن والخصومات إطلاقًا.

```typescript
export class Company {
  constructor(readonly name: string, readonly loyaltyTier: LoyaltyTier) {}
}

export class Customer {
  constructor(
    readonly id: string,
    readonly name: string,
    readonly email: string,
    readonly loyaltyTier: LoyaltyTier,
    readonly locale: string,
    readonly company?: Company,
  ) {}
}

export class Order {
  // ...constructor as before

  get loyaltyTier(): LoyaltyTier {
    return this.customer.company?.loyaltyTier ?? this.customer.loyaltyTier;
  }
}

// usage
const acme = new Company("Acme Publishing", "gold");
const buyer = new Customer("C-204", "Priya Natarajan", "priya@acme.example", "standard", "en-US", acme);
const order = new Order("B-90017", buyer, 2_800);

console.log(order.loyaltyTier);            // gold
console.log(shippingCents(order));         // 0
console.log(loyaltyDiscountCents(order));  // 280
```

**الخطوة 3: هل ينبغي أن تذهب دالة وصول العميل؟** ليس هنا. ما زالت `confirmationEmail` تقرأ `order.customer.email` و`order.customer.locale`، ولا بأس بذلك: الإشعارات حقًا عن العميل، وإضافة `order.customerEmail` و`order.customerLocale` لن تخفي شيئًا مرجح التغير. والإخفاء الجزئي شائع وصحيح. أبقِ `customer` عامًا وأخفِ فقط أجزاء بنيته المتقلبة أو التي ترمّز قاعدة عمل.

قاعدة إبهام عملية لتقرير أي السلاسل تُخفى: ابحث في قاعدة الكود عن السلسلة وعدّ الوحدات المتمايزة التي تستخدمها. وحدة واحدة تمد يدها إلى مفوَّض عادةً علامة على أن الوحدة تتعلق بالمفوَّض. وثلاث وحدات أو أكثر تكرر التنقل نفسه، خاصة مع شرط ملحق، إشارة إلى أن الخادم ينبغي أن يجيب عن السؤال بنفسه.

## متى تستخدمه

- **حين يتنقل عدة عملاء في السلسلة نفسها** من كائن إلى آخر للحصول على قيمة أو أداء إجراء. طريقة تفويض واحدة تستبدل بنسخ كثيرة من التنقل.
- **حين تكون البنية خلف الخادم مرجحة التغير.** إن توقعت استبدال المفوَّض، أو تقسيمه، أو جعله اختياريًا، فأخفه الآن حتى يبقى التغيير محليًا.
- **حين ترمّز السلسلة قاعدة عمل.** «تأتي الفئة من الشركة إن وُجدت، وإلا من العميل» تنتمي إلى طريقة واحدة، لا مكررة في كل موضع استدعاء.
- **حين تريد تضييق السطح العام لوحدة.** إخفاء المفوَّض يتيح لك جعله خاصًا، فلا تستطيع وحدات أخرى تنمية اعتمادات جديدة عليه.
- **حين يحتاج اختبار إعدادًا مفصلًا فقط لإرضاء سلسلة.** إن كان على اختبار للشحن بناء `Customer` كامل فقط حتى تعمل `order.customer.loyaltyTier`، فدالة قراءة على `Order` تجعل الاعتماد صريحًا وأسهل استبدالًا ببديل.

## متى لا تستخدمه

- **حين سيصبح الخادم رجلًا وسيطًا.** إن وجدت نفسك تضيف طريقة تفويض لمعظم واجهة المفوَّض، فالعملاء حقًا يحتاجون المفوَّض. أعطهم إياه؛ انظر [إزالة الرجل الوسيط](../إزالة-الرجل-الوسيط/).
- **حين يكون التنقل غرض الواجهة البرمجية.** البناة الانسيابيون، وبناة الاستعلامات، وتصاميم [الواجهة الانسيابية](../الواجهة-الانسيابية/) تعيد كائنات مقصودة للسلسلة. و`query.where(...).orderBy(...).limit(10)` ليست مخالفة لقانون ديميتر بأي معنى مفيد.
- **حين تجتاز بيانات بسيطة.** قراءة `config.database.pool.max` من كائن إعداد غير قابل للتغيير أو مستند JSON محلل تنقل عبر بنية بيانات، لا حوار بين كائنات. وإخفاؤه يضيف طرقًا دون حماية شيء.
- **حين يكون الكائن الوسيط مفهومًا مستقرًا معروفًا** يعمل معه العملاء بشكل مشروع، مثل العميل في إشعار. وإخفاؤه سيجبر الخادم على عكس واجهة ليست من شأنه.
- **حين يكون المفوَّض [كائن القيمة](../كائن-القيمة/) المعاد ليستخدمه العملاء.** إعادة `Address` أو `Money` وترك العملاء يستدعون طرقًا عليه أمر طبيعي؛ فكائن القيمة هو الواجهة.

## إعادة الهيكلة العكسية

[إزالة الرجل الوسيط](../إزالة-الرجل-الوسيط/) العكس الدقيق. يحذف الطرق المفوِّضة ويترك العملاء يستدعون المفوَّض مباشرة. والاثنان مقصودان للاستخدام ذهابًا وإيابًا: أخفِ المفوَّضين حين تسرّب السلاسل البنية، وأزل الرجل الوسيط حين تتراكم طرق التمرير دون إضافة معنى.

## أنماط ذات صلة

- [إزالة الرجل الوسيط](../إزالة-الرجل-الوسيط/): العكس، لحين يكون هناك تمرير مفرط.
- [سلاسل الرسائل](../سلاسل-الرسائل/): رائحة الكود التي تعالجها عملية إعادة الهيكلة هذه.
- [الرجل الوسيط](../الرجل-الوسيط/): الرائحة المعاكسة، التي ينتجها الإفراط في استخدام عملية إعادة الهيكلة هذه.
- [قانون ديميتر](../قانون-ديميتر/): مبدأ التصميم الذي يطبقه إخفاء المفوَّض طريقةً تلو الأخرى.
- [أخبر ولا تسأل](../أخبر-ولا-تسأل/): الخطوة التالية، نقل القرار الذي يستخدم القيمة المفوَّضة إلى الخادم أيضًا.
- [الواجهة](../الواجهة/): نمط تصميم بروح مماثلة على نطاق أكبر. تعطي الواجهة واجهة بسيطة لنظام فرعي كامل؛ ويضيف إخفاء المفوَّض طريقة تمرير واحدة لصنف واحد.
- [التفويض](../التفويض/): الآلية الأساسية، كائن يسلّم العمل لكائن آخر يحمله.
- [استخراج صنف](../استخراج-صنف/): كثيرًا ما ينشئ المفوَّض أصلًا؛ ويمنع إخفاء المفوَّض العملاء من الاعتماد على وجود الصنف الجديد.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يقدم الفصل 7، «Encapsulation»، إخفاء المفوَّض وإزالة الرجل الوسيط زوجًا. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Hide Delegate»، كتالوج Refactoring، refactoring.com. <https://refactoring.com/catalog/hideDelegate.html>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الأولى (مع Kent Beck وJohn Brant وWilliam Opdyke وDon Roberts)، Addison-Wesley، 1999. المدخل الأصلي، في فصل «Moving Features Between Objects».
- Karl J. Lieberherr وIan M. Holland، «Assuring Good Style for Object-Oriented Programs»، *IEEE Software*، المجلد 6، العدد 5، 1989. الصياغة الكلاسيكية لقانون ديميتر.
- Andrew Hunt وDavid Thomas، *The Pragmatic Programmer*، Addison-Wesley، 1999. يناقش القسم عن فك الاقتران وقانون ديميتر كلفة الاستدعاءات المتسلسلة وكلفة الأغلفة الكثيرة جدًا.
- Martin Fowler، «TellDontAsk»، martinfowler.com. <https://martinfowler.com/bliki/TellDontAsk.html>
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. نمط Facade، القريب على نطاق النظام الفرعي لعملية إعادة الهيكلة هذه.
- Wikipedia، «Law of Demeter». <https://en.wikipedia.org/wiki/Law_of_Demeter>
