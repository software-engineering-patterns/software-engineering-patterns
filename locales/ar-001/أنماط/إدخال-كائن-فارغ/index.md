---
title: إدخال كائن فارغ
slug: إدخال-كائن-فارغ
category: refactorings
kind: refactoring
summary: استبدل بالفحوص المتكررة لمتعاون غائب كائنًا بالواجهة نفسها تفعل طرقه الشيء المحايد الذي لا يفعل شيئًا، حتى يستطيع المستدعون استخدامه دون السؤال هل هو موجود.
aliases:
  - إدخال كائن فارغ
  - Introduce Null Object
tags:
  - refactoring
  - null-handling
  - polymorphism
  - conditionals
related:
  - الكائن-الفارغ
  - إدخال-حالة-خاصة
  - الحالة-الخاصة
  - نوع-الخيار
  - استبدال-الشرط-بتعدد-الأشكال
  - الشيفرة-المكررة
  - مبدأ-استبدال-ليسكوف
  - أخبر-ولا-تسأل
---
# إدخال كائن فارغ

## ملخص

يجد إدخال كائن فارغ الكود الذي يفحص وجود متعاون غائب (`null`، أو `undefined`، أو حقل اختياري) قبل كل استخدام، ويستبدل بالقيمة الغائبة كائنًا ينفّذ الواجهة نفسها ولا يفعل شيئًا، أو يعيد قيمة محايدة، حين يُستدعى. ويتوقف المستدعون عن السؤال «هل هو موجود؟» ويستدعونه ببساطة. وتظهر عملية إعادة الهيكلة هذه في الطبعة الأولى من *Refactoring* لـMartin Fowler (1999) ومجددًا، مع شرح موجه بالأنماط، في *Refactoring to Patterns* لـJoshua Kerievsky (2004). ونتيجتها نمط [الكائن الفارغ](../الكائن-الفارغ/)، الذي وثّقه أول مرة Bobby Woolf. وعمّمته الطبعة الثانية من *Refactoring* إلى [إدخال حالة خاصة](../إدخال-حالة-خاصة/)؛ وتغطي هذه الصفحة الشكل الكلاسيكي الأضيق، حيث يمثل الكائن البديل «لا شيء هنا» وسلوكه ألا يفعل شيئًا.

## الدافع

سمّى Tony Hoare اختراعه للإشارة الفارغة «خطأه ذا المليار دولار». [المؤشر الفارغ](https://en.wikipedia.org/wiki/Null_pointer) قيمة من كل نوع إشارة لا تدعم أيًا من عمليات النوع، فيحتاج كل استخدام حارسًا. ويجعل `strictNullChecks` في TypeScript تلك الحراس إلزامية، وهذا تحسن هائل على الانهيار وقت التشغيل. لكنه لا يقلل عدد الحراس. إنه فقط يتأكد من أنك تكتبها كلها.

الرائحة التي تستهدفها عملية إعادة الهيكلة هذه محددة: فحص الفراغ نفسه، متبوعًا بالسلوك الافتراضي نفسه، متكررًا عبر مواضع استدعاء كثيرة. مثلًا، قد يكون لطلب قسيمة أو لا يكون، وفي كل مكان يُسعّر فيه الطلب، أو يُعرض، أو يُدقق، أو يُصدّر، يكتب أحدهم:

- `const discount = order.coupon ? order.coupon.discountFor(subtotal) : 0;`
- `const label = order.coupon?.code ?? "None";`
- `if (order.coupon && order.coupon.isExpired(now)) { … }`

كل سطر صغير وصحيح. ومعًا هي [شيفرة مكررة](../الشيفرة-المكررة/) من نوع خفي: القرار «لا قسيمة يعني خصمًا صفرًا، والتسمية 'None'، وغير منتهية الصلاحية أبدًا» منتشر في قاعدة الكود. والمستدعي الجديد الذي ينسى حارسًا واحدًا ينهار، أو مع التسلسل الاختياري ينتج بصمت `undefined` حيث كان متوقعًا رقم. وحين يقرر العمل أن «لا قسيمة» ينبغي أن تُظهر سلسلة فارغة بدلًا من «None»، تتعقّب كل مكان اختار القيمة الافتراضية.

يجمع الكائن الفارغ ذلك القرار في صنف واحد. تجيب `NoCoupon` على `discountFor` بصفر، وعلى `code` بـ«None»، وعلى `isExpired` بـ`false`. ويثق المستدعون أن للطلب دائمًا كائن قسيمة و[يخبرونه بما يفعل](../أخبر-ولا-تسأل/) بدلًا من استجوابه أولًا.

يُقدَّم التسلسل الاختياري (`?.`) والدمج الفارغ (`??`) أحيانًا بديلًا حديثًا. يجعلان كل حارس أقصر، وهذا مرحّب به، لكنهما يتركان التكرار مكانه: كل موضع استدعاء ما زال يختار قيمته الافتراضية الخاصة. وإن كانت القيم الافتراضية نفسها في كل مكان، فالكائن الفارغ الإصلاح الأفضل. وإن اختلفت لكل موضع استدعاء، فالتسلسل الاختياري صادق بشأن ذلك والكائن الفارغ سيكون خاطئًا.

## الخطوات

تتبع الخطوات الطبعة الأولى لـFowler، مكيّفة لـTypeScript، حيث كثيرًا ما تحل واجهة محل الصنف الفرعي.

1. **استخرج واجهة** للمتعاون إن لم توجد، تحتوي العمليات التي يستخدمها المستدعون. (في تصميم مبني على الأصناف، يمكنك الاشتقاق بدلًا من ذلك، كما فعل Fowler أصلًا.)
2. **أنشئ الصنف الفارغ** المنفّذ لتلك الواجهة. أعطِ كل طريقة السلوك المحايد: لا تفعل شيئًا للأوامر، وأعد صفرًا، أو مجموعة فارغة، أو قيمة افتراضية غير ضارة للاستعلامات. وأضف خاصية `isNull` فقط إن احتاج مستدعٍ فعلًا التمييز.
3. **جد الأماكن التي تنتج القيمة الغائبة** (المُنشئات، والمصانع، وعمليات البحث في المستودعات، والمحللات العكسية للتسلسل) واجعلها تعيد نسخة من الصنف الفارغ بدلًا من `null` أو `undefined`. وغيّر نوع الحقل أو الإرجاع حتى لا يعود اختياريًا.
4. **ترجم.** مع تفعيل `strictNullChecks`، يعلّم المترجم الآن كل تعبير تسلسل اختياري وفحص `!== undefined` صار غير ضروري، وهذا يعطيك قائمة مهام دقيقة.
5. **استبدل كل حارس** تطابق قيمته الافتراضية سلوك الكائن الفارغ باستدعاء مباشر. وشغّل الاختبارات بعد كل مجموعة.
6. **انظر إلى الحراس المتبقية.** إن استخدم مستدعٍ قيمة افتراضية مختلفة عن الكائن الفارغ، فقرر هل سلوك الكائن الفارغ خاطئ، أم أن ذلك المستدعي له فعلًا احتياجات خاصة وينبغي أن يحتفظ بفحص صريح.
7. **شارك النسخة** إن كان الصنف الفارغ بلا حالة. نسخة واحدة مجمّدة تتجنب التخصيص غير الضروري وتجعل مقارنات الهوية ممكنة.

## مثال

يسعّر متجر إلكتروني الطلبات. القسائم اختيارية، وكل وحدة تلمس طلبًا تعرف ذلك.

```typescript
interface Coupon {
  readonly code: string;
  discountFor(subtotalCents: number): number;
  isExpired(now: Date): boolean;
}

class PercentOffCoupon implements Coupon {
  constructor(
    readonly code: string,
    private readonly percent: number,
    private readonly expiresAt: Date,
  ) {}

  discountFor(subtotalCents: number): number {
    return Math.round((subtotalCents * this.percent) / 100);
  }

  isExpired(now: Date): boolean {
    return now >= this.expiresAt;
  }
}

interface Order {
  id: string;
  subtotalCents: number;
  coupon?: Coupon;
}

function totalCents(order: Order, now: Date): number {
  const usable = order.coupon !== undefined && !order.coupon.isExpired(now);
  const discount = usable ? order.coupon!.discountFor(order.subtotalCents) : 0;
  return order.subtotalCents - discount;
}

function receiptLine(order: Order): string {
  return `Coupon: ${order.coupon?.code ?? "None"}`;
}

function analyticsEvent(order: Order) {
  return {
    orderId: order.id,
    couponCode: order.coupon ? order.coupon.code : "None",
    discountCents: order.coupon?.discountFor(order.subtotalCents),
  };
}
```

ثلاث دوال، وثلاثة أساليب حراسة، وتأكيد عدم فراغ واحد (`!`) لا يستطيع المترجم التحقق منه، وعلة واحدة: تبلّغ `analyticsEvent` عن `discountCents: undefined` للطلبات بلا قسيمة، وهذا يكسر لوحة معلومات تجمع الحقل.

**الخطوة 1: أنشئ الصنف الفارغ.** الواجهة موجودة أصلًا، فنفّذها بسلوك محايد.

```typescript
class NoCoupon implements Coupon {
  readonly code = "None";

  discountFor(_subtotalCents: number): number {
    return 0;
  }

  isExpired(_now: Date): boolean {
    return false;
  }
}

export const NO_COUPON: Coupon = Object.freeze(new NoCoupon());
```

هل «غير منتهية الصلاحية أبدًا» الإجابة الصحيحة لغياب القسيمة؟ فكّر فيها مع خبير المجال. هنا السؤال الوحيد الذي يطرحه المستدعون هو «هل ينبغي أن أطبّق هذه القسيمة؟»، وتطبيق خصم صفري غير ضار، فـ`false` تعمل. وإن أظهر مستدعٍ «انتهت صلاحية قسيمتك» حين تكون `isExpired` صحيحة، فمن الجيد أن الكائن الفارغ لا يطلقها أبدًا.

**الخطوة 2: اجعل الحقل مطلوبًا ووفّر الكائن الفارغ حيث تُبنى الطلبات.**

```typescript
interface Order {
  id: string;
  subtotalCents: number;
  coupon: Coupon;
}

function createOrder(id: string, subtotalCents: number, coupon?: Coupon): Order {
  return { id, subtotalCents, coupon: coupon ?? NO_COUPON };
}
```

الـ`??` الوحيد المتبقي يجلس عند الحد، حيث تدخل بيانات خارجية بقسيمة اختيارية فعلًا إلى المجال. وفي كل مكان بالداخل، يُمثّل الغياب بكائن.

**الخطوة 3: أزل الحراس.** مع عدم كون الحقل اختياريًا بعد الآن، يشير المترجم (وقاعدة فحص مثل `no-unnecessary-condition` في typescript-eslint) إلى كل حارس.

```typescript
function totalCents(order: Order, now: Date): number {
  const { coupon } = order;
  const discount = coupon.isExpired(now) ? 0 : coupon.discountFor(order.subtotalCents);
  return order.subtotalCents - discount;
}

function receiptLine(order: Order): string {
  return `Coupon: ${order.coupon.code}`;
}

function analyticsEvent(order: Order) {
  return {
    orderId: order.id,
    couponCode: order.coupon.code,
    discountCents: order.coupon.discountFor(order.subtotalCents),
  };
}
```

والاستخدام:

```typescript
const now = new Date("2026-11-27T12:00:00Z");
const blackFriday = new PercentOffCoupon("BF20", 20, new Date("2026-11-30T00:00:00Z"));

const withCoupon = createOrder("ORD-77", 8_000, blackFriday);
const without = createOrder("ORD-78", 8_000);

console.log(totalCents(withCoupon, now), receiptLine(withCoupon)); // 6400 "Coupon: BF20"
console.log(totalCents(without, now), receiptLine(without)); // 8000 "Coupon: None"
console.log(analyticsEvent(without)); // { orderId: "ORD-78", couponCode: "None", discountCents: 0 }
```

ذهب تأكيد عدم الفراغ، وأُصلحت علة التحليلات أثرًا جانبيًا، والمطور التالي الذي يضيف ميزة تستخدم القسائم لا يستطيع نسيان حارس، لأن لا شيء يحتاج حراسة.

## متى تستخدمه

- **حين تفحص مواضع استدعاء كثيرة غياب المتعاون نفسه وتفعل الشيء نفسه حين يكون مفقودًا.** تلك القيمة الافتراضية المتكررة ما يلتقطه الكائن الفارغ.
- **حين يكون لـ«الغائب» سلوك طبيعي لا يفعل شيئًا.** مسجّل يتخلص من الرسائل، أو خصم صفري، أو مستمع أحداث يتجاهل الأحداث، أو مجموعة صلاحيات فارغة. هذه الاستخدامات الكلاسيكية.
- **حين تريد اعتمادًا اختياريًا دون تفرع.** تمرير `NullLogger` أو `NullMetrics` إلى مكوّن في الاختبارات أو في نشر مصغّر أنظف من جعل كل استدعاء `this.metrics?.increment(…)`.
- **حين تظل الحراس تُنسى.** إن ظلت حوادث الإنتاج تعود إلى `undefined` غير مفحوص، فإزالة الحاجة إلى الفحص أكثر موثوقية من إضافة مزيد من الفحوص.

## متى لا تستخدمه

- **حين يحتاج المستدعون قيمًا افتراضية مختلفة.** إن عامل مستدعٍ القسيمة المفقودة صفرًا وكان على آخر رفض الطلب، فسيخفي الكائن الفارغ قرارًا ينتمي إلى كل مستدعٍ. احتفظ بالفحوص الصريحة، أو نمذج الغياب بـ[نوع الخيار](../نوع-الخيار/).
- **حين يكون الغياب خطأً.** وسيلة دفع مفقودة عند الدفع ينبغي أن توقف العملية، لا أن لا تفعل شيئًا بصمت. والكائن الفارغ هنا يحوّل فشلًا صاخبًا إلى فشل هادئ، وهذا شكل من [إخفاء الأخطاء](../إخفاء-الأخطاء/).
- **حين يكون للحالة «المفقودة» سلوك حقيقي، لا محايد فقط.** العميل المجهول الذي ما زال يحصل على خطة فوترة افتراضية، واسم ضيف، ومجموعة ميزات مخفّضة ليس كائنًا فارغًا؛ إنه [حالة خاصة](../الحالة-الخاصة/). استخدم [إدخال حالة خاصة](../إدخال-حالة-خاصة/)، تعميم عملية إعادة الهيكلة هذه.
- **حين يوجد حارس أو اثنان فقط.** `?.` واحد أوضح من صنف جديد. انتظر حتى يصبح التكرار حقيقيًا.
- **حين تكون الواجهة كبيرة.** التنفيذ الفارغ لواجهة من عشرين طريقة يستدعي الأخطاء، وكل طريقة جديدة على الواجهة يجب إضافتها إلى الصنف الفارغ أيضًا. فكّر في تضييق الواجهة أولًا.
- **حين لا تكون للاستعلامات على الكائن الفارغ إجابة محايدة صادقة.** إن كان `NoCustomer.creditLimit` يمكن أن يكون معقولًا صفرًا أو ما لا نهاية، فأي اختيار سيضلل مستدعيًا ما. وذلك الالتباس علامة على أن الغياب ينبغي أن يبقى مرئيًا.

## إعادة الهيكلة العكسية

ليس هناك عكس مسمى في كتالوجي Fowler أو Kerievsky. للتراجع عن عملية إعادة الهيكلة، اجعل الحقل اختياريًا مجددًا، وأعد `undefined` حيث كان الكائن الفارغ يُنتج، ودع المترجم يُظهر لك كل موضع استدعاء يحتاج الآن حارسًا. وستفعل هذا حين يتبين أن المستدعين يحتاجون قيمًا افتراضية مختلفة، أو حين يبدأ الكائن الفارغ بمراكمة منطق شرطي خاص به.

## أنماط ذات صلة

- [الكائن الفارغ](../الكائن-الفارغ/): نمط التصميم الذي تنتجه عملية إعادة الهيكلة هذه.
- [إدخال حالة خاصة](../إدخال-حالة-خاصة/): تعميم الطبعة الثانية، للقيم الخاصة ذات السلوك الحقيقي لا السلوك الذي لا يفعل شيئًا.
- [الحالة الخاصة](../الحالة-الخاصة/): نمط Fowler المؤسسي الذي يشمل الكائن الفارغ.
- [نوع الخيار](../نوع-الخيار/): البديل الذي يبقي الغياب صريحًا في النوع، مناسب حين يجب أن يقرر المستدعون ماذا يفعلون.
- [استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/): الحركة العامة التي هذه حالة خاصة منها، مع فحص الفراغ شرطًا.
- [الشيفرة المكررة](../الشيفرة-المكررة/): فحوص الفراغ المتكررة بالقيمة الافتراضية نفسها التكرار الذي تزيله هذه.
- [مبدأ استبدال ليسكوف](../مبدأ-استبدال-ليسكوف/): يجب أن يحترم الكائن الفارغ عقد الواجهة، وإلا فاستبداله يكسر المستدعين.
- [أخبر ولا تسأل](../أخبر-ولا-تسأل/): يتوقف المستدعون عن السؤال هل يوجد متعاون ويخبرونه ببساطة بما يفعل.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الأولى (مع Kent Beck وJohn Brant وWilliam Opdyke وDon Roberts)، Addison-Wesley، 1999. Introduce Null Object الأصلي.
- Martin Fowler، «Introduce Special Case»، كتالوج Refactoring، refactoring.com. تعميم الطبعة الثانية، الذي يسرد Introduce Null Object اسمًا بديلًا. <https://refactoring.com/catalog/introduceSpecialCase.html>
- Joshua Kerievsky، *Refactoring to Patterns*، Addison-Wesley، 2004. يتضمن Introduce Null Object بمعالجة خطوة بخطوة موجهة بالأنماط. <https://www.industriallogic.com/xp/refactoring/nullObject.html>
- Bobby Woolf، «Null Object»، في Robert C. Martin وDirk Riehle وFrank Buschmann (محررون)، *Pattern Languages of Program Design 3*، Addison-Wesley، 1998. التوثيق الأصلي للنمط.
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. نمط Special Case. <https://martinfowler.com/eaaCatalog/specialCase.html>
- Tony Hoare، «Null References: The Billion Dollar Mistake»، QCon London، 2009. <https://www.infoq.com/presentations/Null-References-The-Billion-Dollar-Mistake-Tony-Hoare/>
- MDN Web Docs، «Optional chaining (?.)». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Optional_chaining>
- Wikipedia، «Null object pattern». <https://en.wikipedia.org/wiki/Null_object_pattern>
