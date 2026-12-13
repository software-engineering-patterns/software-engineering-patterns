---
title: مبدأ استبدال ليسكوف
slug: مبدأ-استبدال-ليسكوف
category: principles
kind: principle
summary: يجب أن يفي النوع الفرعي بكل وعد يقطعه نوعه الأعلى، حتى تستمر الشيفرة المكتوبة مقابل النوع الأعلى في العمل حين تُسلَّم أي نوع فرعي.
aliases:
  - مبدأ استبدال ليسكوف
  - قابلية الاستبدال
  - الأنواع الفرعية السلوكية
  - LSP
  - Liskov Substitution Principle
  - Substitutability
  - Behavioral subtyping
tags:
  - solid
  - subtyping
  - contracts
  - object-oriented-design
related:
  - التصميم-بالعقد
  - الإرث-المرفوض
  - التركيب-بدلًا-من-الوراثة
  - مبدأ-المفتوح-المغلق
  - مبدأ-فصل-الواجهات
  - استبدال-الصنف-الفرعي-بمفوَّض
  - استبدال-الصنف-الأعلى-بمفوَّض
  - الكائن-الفارغ
---
# مبدأ استبدال ليسكوف

## ملخص

يقول مبدأ استبدال ليسكوف (LSP) إنه إن كانت شيفرة تعمل مع نوع، فيجب أن تستمر في العمل مع كل نوع فرعي لذلك النوع، دون أن تعرف أيها لديها. فالنوع الفرعي الذي يُترجم ليس تلقائيًا نوعًا فرعيًا صالحًا: يجب أيضًا أن يتصرف بالطريقة التي وُعد بها مستدعو النوع الأعلى. وحين لا يفعل، يبدأ المستدعون بفحص الأنواع الملموسة، وتنتشر الحالات الخاصة، ويتوقف تعدد الأشكال عن تسديد ثمنه.

## النص

صاغت باربرا ليسكوف الفكرة بشكل غير رسمي في كلمتها الرئيسية في OOPSLA عام 1987، «Data Abstraction and Hierarchy»:

> المطلوب هنا شيء يشبه خاصية الاستبدال التالية: إن وُجد لكل كائن o1 من النوع S كائن o2 من النوع T بحيث يبقى سلوك P دون تغيير حين يُستبدل o1 بـo2، لكل البرامج P المعرّفة بمصطلحات T، فإن S نوع فرعي من T.

وجعلتها ليسكوف وجانيت وينغ دقيقة في «A Behavioral Notion of Subtyping» (1994):

> لتكن φ(x) خاصية قابلة للإثبات عن الكائنات x من النوع T. حينها ينبغي أن تكون φ(y) صحيحة للكائنات y من النوع S حيث S نوع فرعي من T.

ونسخة روبرت سي. مارتن الهندسية الأقصر: يجب أن تكون الأنواع الفرعية قابلة للاستبدال بأنواعها الأساسية. وهو حرف «L» في SOLID.

## الأصل

عملت [باربرا ليسكوف](https://en.wikipedia.org/wiki/Barbara_Liskov) على تجريد البيانات طوال السبعينيات، بما في ذلك لغة CLU. وبحلول منتصف الثمانينيات، كانت اللغات كائنية التوجه تستخدم الوراثة لغرضين مختلفين: مشاركة التطبيق، والتصريح بأن نوعًا ما ضرب من نوع آخر. وحاجّت كلمتها بأنه ينبغي إبقاء هذين منفصلين، وأن التسلسل لا يفيد في الاستدلال إلا إن تصرفت الأنواع الفرعية كأنواعها العليا.

صاغت ورقة عام 1994 مع وينغ «يتصرف مثل» صياغة رسمية عبر المواصفات: الشروط المسبقة، والشروط اللاحقة، والثوابت، و«قيد تاريخ» جديد يحد كيف يجوز أن تتطور حالة النوع الفرعي. وفي الوقت نفسه تقريبًا، منح [التصميم بالعقد](https://en.wikipedia.org/wiki/Design_by_contract) لبرتراند ماير الممارسين قواعد مطابقة للطرق المعاد تعريفها في Eiffel. وأدخل مارتن المبدأ إلى التصميم كائني التوجه اليومي في مقالة عام 1996 في *C++ Report* وفي *Agile Software Development* (2002)، حيث صار مثال المستطيل والمربع التوضيح القياسي. وذلك المثال نسخة من [مشكلة الدائرة والقطع الناقص](https://en.wikipedia.org/wiki/Circle%E2%80%93ellipse_problem).

## الشرح

يتعلق [التنويع الفرعي](https://en.wikipedia.org/wiki/Subtyping) في مدقق الأنواع بالتوقيعات: هل للنوع الفرعي الطرق الصحيحة بأنواع معاملات وإرجاع متوافقة؟ أما المبدأ فيتعلق بالسلوك: هل يفي النوع الفرعي بالوعود التي يعتمد عليها المستدعون؟ يستطيع مدقق الأنواع التحقق من الأول لا من الثاني.

أسهل طريقة لتذكر القواعد السلوكية هي عقد بين طريقة ومستدعيها:

- **لا يجوز تقوية الشروط المسبقة.** إن كان النوع الأعلى يقبل أي مبلغ موجب، فلا يجوز للنوع الفرعي أن يشترط مساواة المبلغ للرصيد الكامل. فالمستدعون لا يعرفون أنه يجب عليهم استيفاء القاعدة الأشد.
- **لا يجوز إضعاف الشروط اللاحقة.** إن وعد النوع الأعلى بإعادة معرّف استرداد، فلا يجوز للنوع الفرعي إعادة `undefined` أو عدم فعل شيء بهدوء.
- **يجب حفظ الثوابت.** إن ضمن النوع الأعلى أن الرصيد لا يصبح سالبًا أبدًا، فيجب أن يضمن النوع الفرعي ذلك أيضًا.
- **قيد التاريخ.** يجب ألا يسمح النوع الفرعي بتغييرات حالة يحظرها النوع الأعلى. فلا يمكن أن يكون لنوع `Money` غير قابل للتغيير نوع فرعي قابل للتغيير، لأن الشيفرة التي احتفظت بقيمة سترى أنها تغيرت.
- **لا استثناءات مفاجئة جديدة.** رمي نوع خطأ لم يذكره النوع الأعلى قط شرط لاحق مُضعف متنكر.

تنبع قواعد التوقيع من الفكرة نفسها: يجوز توسيع أنواع المعاملات (التباين المعاكس) ويجوز تضييق أنواع الإرجاع (التباين المشترك). انظر [التباين المشترك والتباين المعاكس](https://en.wikipedia.org/wiki/Covariance_and_contravariance_(computer_science)). وTypeScript متساهلة هنا: الطرق المصرّح بها بصيغة الطرق تُفحص فحصًا ثنائي التباين حتى مع `strictFunctionTypes`، فيقبل المترجم بعض الأنواع الفرعية غير السليمة. وهذا يجعل الانضباط السلوكي أهم، لا أقل.

لماذا يهم هذا أبعد من الترتيب؟ لأن [مبدأ المفتوح المغلق](../مبدأ-المفتوح-المغلق/) يعتمد عليه. لا يستطيع العميل البقاء مغلقًا للتعديل إلا إن تصرف كل تطبيق جديد كما هو متوقع. وبمجرد أن يسيء نوع فرعي واحد التصرف، ينمو للعميل فحص `instanceof`، وقد يحتاج كل نوع فرعي مستقبلي إلى واحد.

## مثال

تنمذج وحدة مدفوعات الطرق التي يستطيع بها العميل دفع ثمن طلب. ويقول العقد الأساسي إن الدفعة المحصّلة يمكن استردادها جزئيًا أو كليًا.

```typescript
interface RefundReceipt {
  refundId: string;
  amountCents: number;
}

/**
 * Contract:
 * - pre: 0 < amountCents <= capturedCents - refundedCents
 * - post: returns a receipt for exactly amountCents; refundedCents increases by amountCents
 */
abstract class CapturedPayment {
  protected refunded = 0;
  constructor(readonly orderId: string, readonly capturedCents: number) {}

  get refundedCents(): number { return this.refunded; }

  async refund(amountCents: number): Promise<RefundReceipt> {
    if (amountCents <= 0 || amountCents > this.capturedCents - this.refunded) {
      throw new RangeError(`Invalid refund amount ${amountCents}`);
    }
    const refundId = await this.issueRefund(amountCents);
    this.refunded += amountCents;
    return { refundId, amountCents };
  }

  protected abstract issueRefund(amountCents: number): Promise<string>;
}

interface CardProcessor { refund(orderId: string, amountCents: number): Promise<string> }
interface StoreCreditLedger { reverseFull(orderId: string): Promise<string> }

class CardPayment extends CapturedPayment {
  constructor(orderId: string, capturedCents: number, private readonly processor: CardProcessor) {
    super(orderId, capturedCents);
  }
  protected issueRefund(amountCents: number) { return this.processor.refund(this.orderId, amountCents); }
}

// Violates LSP: strengthens the precondition to "full amount only".
class StoreCreditPayment extends CapturedPayment {
  constructor(orderId: string, capturedCents: number, private readonly ledger: StoreCreditLedger) {
    super(orderId, capturedCents);
  }
  protected issueRefund(amountCents: number): Promise<string> {
    if (amountCents !== this.capturedCents) {
      throw new Error("Store credit can only be reversed in full");
    }
    return this.ledger.reverseFull(this.orderId);
  }
}
```

كُتبت خدمة المرتجعات واختُبرت مقابل `CapturedPayment`. يُرجع عميل واحدًا من ثلاثة عناصر، فتسترد الخدمة سعر ذلك العنصر:

```typescript
async function refundReturnedItem(payment: CapturedPayment, itemPriceCents: number) {
  const receipt = await payment.refund(itemPriceCents);
  return `Refunded ${receipt.amountCents / 100} USD (ref ${receipt.refundId})`;
}
```

تعمل مع البطاقات وتفشل مع رصيد المتجر، وقت التشغيل، لعميل عند مكتب المرتجعات. والإصلاح المغري فحص نوع في خدمة المرتجعات:

```typescript
// The smell: the client now knows about a concrete subtype.
async function refundReturnedItemPatched(payment: CapturedPayment, itemPriceCents: number) {
  if (payment instanceof StoreCreditPayment) {
    throw new Error("TODO: issue a new store credit instead"); // special case number one of many
  }
  return refundReturnedItem(payment, itemPriceCents);
}
```

سيُنسخ ذلك الفحص إلى تدفق الإلغاء، وتدفق رد المبالغ المتنازع عليها، وأداة الإدارة. ويجب تدقيق كل نوع دفع جديد مقابلها كلها. لقد توقف التسلسل عن المساعدة.

المشكلة الحقيقية أن رصيد المتجر لم يكن قط `CapturedPayment` بالمعنى السلوكي. والإصلاح جعل العقد يقول الحقيقة. هنا، «استرداد جزء من دفعة» و«تعويض العميل» قدرتان مختلفتان، وينبغي أن يقول النموذج ذلك.

```typescript
type Compensation =
  | { kind: "refunded"; refundId: string; amountCents: number }
  | { kind: "credited"; creditId: string; amountCents: number };

// The contract every payment method can actually keep.
interface PaymentMethod {
  readonly orderId: string;
  readonly capturedCents: number;
  /** pre: 0 < amountCents <= remaining. post: customer is compensated for exactly amountCents. */
  compensate(amountCents: number): Promise<Compensation>;
}

class CardPaymentMethod implements PaymentMethod {
  private refunded = 0;
  constructor(readonly orderId: string, readonly capturedCents: number, private readonly processor: CardProcessor) {}

  async compensate(amountCents: number): Promise<Compensation> {
    assertRefundable(amountCents, this.capturedCents - this.refunded);
    const refundId = await this.processor.refund(this.orderId, amountCents);
    this.refunded += amountCents;
    return { kind: "refunded", refundId, amountCents };
  }
}

interface StoreCreditIssuer { issueCredit(orderId: string, amountCents: number): Promise<string> }

class StoreCreditMethod implements PaymentMethod {
  private compensated = 0;
  constructor(readonly orderId: string, readonly capturedCents: number, private readonly credits: StoreCreditIssuer) {}

  // Same precondition, same postcondition: partial amounts are honored by issuing new credit.
  async compensate(amountCents: number): Promise<Compensation> {
    assertRefundable(amountCents, this.capturedCents - this.compensated);
    const creditId = await this.credits.issueCredit(this.orderId, amountCents);
    this.compensated += amountCents;
    return { kind: "credited", creditId, amountCents };
  }
}

function assertRefundable(amountCents: number, remainingCents: number): void {
  if (!Number.isInteger(amountCents) || amountCents <= 0 || amountCents > remainingCents) {
    throw new RangeError(`Invalid amount ${amountCents}; ${remainingCents} remaining`);
  }
}

// The client is substitutable again: no type checks.
async function compensateReturnedItem(payment: PaymentMethod, itemPriceCents: number): Promise<string> {
  const result = await payment.compensate(itemPriceCents);
  return result.kind === "refunded"
    ? `Refunded ${result.amountCents / 100} USD (ref ${result.refundId})`
    : `Issued ${result.amountCents / 100} USD store credit (ref ${result.creditId})`;
}
```

صار الشرط اللاحق «يُعوَّض العميل بهذا المبلغ بالضبط»، ويفي به التطبيقان كلاهما. والفرق بينهما مرئي في نوع النتيجة، حيث يستطيع العميل معالجته صراحةً، بدلًا من إخفائه في استثناء.

اختبار العقد يجعل قابلية الاستبدال قابلة للفرض. يشغّل كل تطبيق المجموعة نفسها:

```typescript
type Factory = (capturedCents: number) => PaymentMethod;

export async function paymentMethodContract(make: Factory, assert: (ok: boolean, msg: string) => void) {
  const p = make(10_000);
  const first = await p.compensate(2_500);
  assert(first.amountCents === 2_500, "partial compensation returns the exact amount");
  await p.compensate(7_500);
  let rejected = false;
  try { await p.compensate(1); } catch (e) { rejected = e instanceof RangeError; }
  assert(rejected, "over-compensation is rejected with RangeError");
}
```

## متى تستخدمه

- حين تصمم تسلسل أصناف أو واجهة ستتشاركها عدة تطبيقات.
- حين تحتوي شيفرة العميل فحوص `instanceof`، أو switch على رموز الأنواع، أو فروع «إن كان هذا هو الخاص» مقابل نوع متعدد الأشكال.
- حين يعيد صنف فرعي تعريف طريقة لترمي «غير مدعوم»، أو لا تفعل شيئًا، أو تعيد قيمة نائبة.
- حين تصون عقد إضافة أو امتداد تطبّقه أطراف ثالثة.
- حين تراجع صنفًا فرعيًا يشدد التحقق، أو يضيف خطوات إعداد مطلوبة، أو يغيّر متى يجوز تعديل حالته.

## متى لا تستخدمه

- حين تعيد استخدام شيفرة دون نية استبدال، مثل صنف مساعد خاص. استخدم التركيب، ولن يُطرح المبدأ أبدًا.
- حين تكون مجموعة مغلقة من المتغيرات أفضل نمذجة بـ[اتحاد مميَّز](https://en.wikipedia.org/wiki/Tagged_union) يعالجه العميل بشمول، دون عقد سلوكي مشترك يجب احترامه.
- بدائل الاختبار التي تكسر العقد عمدًا لمحاكاة الإخفاقات. فهي أدوات للاختبار، لا أنواع فرعية إنتاجية.
- النماذج الأولية المؤقتة التي لا يعتمد فيها أي عميل على التجريد بعد.

## تطبيق المبدأ

1. **اكتب العقد.** لكل طريقة، دوّن شروطها المسبقة، وشروطها اللاحقة، وثوابتها، والأخطاء التي قد ترميها. تساعد التعليقات، والأنواع، وتأكيدات [التصميم بالعقد](../التصميم-بالعقد/) كلها.
2. **راجع الأنواع الفرعية مقابل العقد، لا التوقيع.** اسأل: هل يقبل كل ما يقبله الأساس؟ هل يعد بما لا يقل عنه؟ هل يمكن أن تتغير حالته بطرق يحظرها الأساس؟
3. **شغّل مجموعة اختبارات عقد مشتركة** على كل تطبيق، كما في المثال.
4. **حين لا يستطيع نوع فرعي الوفاء بالعقد، غيّر النموذج.** قسّم الواجهة ([مبدأ فصل الواجهات](../مبدأ-فصل-الواجهات/))، أو وسّع نوع النتيجة حتى يكون التغير صريحًا، أو استبدل الوراثة بالتفويض باستخدام [استبدال الصنف الفرعي بمفوَّض](../استبدال-الصنف-الفرعي-بمفوَّض/) أو [استبدال الصنف الأعلى بمفوَّض](../استبدال-الصنف-الأعلى-بمفوَّض/).
5. **فضّل الواجهات على وراثة التطبيق.** وراثة الشيفرة تربط الصنف الفرعي بتفاصيل قد لا يستطيع احترامها. انظر [التركيب بدلًا من الوراثة](../التركيب-بدلًا-من-الوراثة/).
6. **لا تستخدم [الكائن الفارغ](../الكائن-الفارغ/) إلا حين يكون «لا تفعل شيئًا» وفاءً مشروعًا بالعقد**، لا طريقة للتهرب منه.

## سوء التطبيق والحدود

- **معاملة «هو من نوع» في العالم الحقيقي دليلًا.** المربع مستطيل في الهندسة، والمربع `Square` القابل للتغيير ليس مستطيلًا `Rectangle` قابلًا للتغيير وقابلًا للاستبدال، لأن تعيين العرض باستقلال جزء من عقد المستطيل. والتنويع الفرعي يخص الوعود في الشيفرة، لا تصنيف الأسماء.
- **اشتراط سلوك متطابق.** يُفترض أن تختلف الأنواع الفرعية. استرداد البطاقة ورصيد المتجر يفعلان أشياء مختلفة. ولا يشترط المبدأ إلا أن يفيا بالوعود التي يعتمد عليها العميل.
- **عقود غامضة جدًا.** إن لم يعد النوع الأساسي بشيء، فكل نوع فرعي يمتثل بديهيًا ويظل العملاء ينكسرون. والعقود الناقصة التحديد مشكلة تصميم، لا نجاح في المبدأ.
- **عقود صارمة جدًا.** النوع الأساسي الذي يعد بزمن تنفيذ محدد أو آثار جانبية داخلية محددة لا يترك مجالًا للتغير المشروع.
- **الإفراط في الاعتماد على المترجم.** يلتقط التنويع البنيوي وثنائية تباين الطرق في TypeScript بعض مشكلات التوقيع ويفوّت المشكلات السلوكية كليًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يستطيع العملاء استخدام أي تطبيق دون حالات خاصة | يتطلب عقودًا صريحة مدروسة |
| يجعل مبدأ المفتوح المغلق قابلًا للتحقيق | قد يفرض إعادة تصميم تسلسل بديهي لكنه خاطئ |
| تلتقط اختبارات العقد التطبيقات المكسورة مبكرًا | بعض التغير الواقعي محرج التعبير عنه في عقد واحد |
| يزيل فحوص `instanceof` المبعثرة في الشيفرة | توسيع أنواع النتائج لكشف التغير يضيف معالجة في العملاء |
| يصبح قبول الإضافات وتطبيقات الأطراف الثالثة آمنًا | لا يستطيع نظام الأنواع فحص القواعد السلوكية بالكامل |

التوتر المحوري بين إعادة الاستخدام والصدق. تدعوك الوراثة إلى قول «هذا ضرب من ذاك» لاستعارة شيفرة أو ملاءمة تسلسل، وتظهر الكلفة لاحقًا في عملاء لا يستطيعون الثقة بالتجريد. ويطلب منك المبدأ قبول عقد أصغر صادق، أو نموذج مختلف كليًا، بدلًا من عقد مريح تكسره بعض التطبيقات بهدوء.

## أنماط ذات صلة

- [التصميم بالعقد](../التصميم-بالعقد/): يوفّر الشروط المسبقة واللاحقة والثوابت التي يُصاغ بها المبدأ.
- [الإرث المرفوض](../الإرث-المرفوض/): رائحة الشيفرة لصنف فرعي لا يريد ما يرثه، وهي علامة تحذير متكررة للمبدأ.
- [التركيب بدلًا من الوراثة](../التركيب-بدلًا-من-الوراثة/): يتجنب التنويع الفرعي العرضي بإعادة استخدام الشيفرة دون ادعاء قابلية الاستبدال.
- [مبدأ المفتوح المغلق](../مبدأ-المفتوح-المغلق/): يعتمد على المبدأ لإبقاء العملاء مغلقين.
- [مبدأ فصل الواجهات](../مبدأ-فصل-الواجهات/): تقسيم واجهة عريضة كثيرًا ما يزيل الطرق التي لم يستطع نوع فرعي احترامها.
- [استبدال الصنف الفرعي بمفوَّض](../استبدال-الصنف-الفرعي-بمفوَّض/) و[استبدال الصنف الأعلى بمفوَّض](../استبدال-الصنف-الأعلى-بمفوَّض/): إعادتا هيكلة تتراجعان عن تسلسل ينتهك المبدأ.
- [الكائن الفارغ](../الكائن-الفارغ/): بديل مشروع فقط حين يستوفي عدم فعل شيء العقد.

## المراجع وقراءات إضافية

- Barbara Liskov، «Data Abstraction and Hierarchy»، كلمة رئيسية في OOPSLA '87، منشورة في *ACM SIGPLAN Notices* 23(5)، 1988. <https://doi.org/10.1145/62139.62141>
- Barbara H. Liskov وJeannette M. Wing، «A Behavioral Notion of Subtyping»، *ACM Transactions on Programming Languages and Systems* 16(6)، 1994. <https://doi.org/10.1145/197320.197383>
- Bertrand Meyer، *Object-Oriented Software Construction*، الطبعة الثانية، Prentice Hall، 1997. يتناول التصميم بالعقد وقواعد إعادة التعريف.
- Robert C. Martin، «The Liskov Substitution Principle»، *C++ Report*، 1996.
- Robert C. Martin، *Agile Software Development: Principles, Patterns, and Practices*، Prentice Hall، 2002. <https://www.informit.com/store/agile-software-development-principles-patterns-and-practices-9780135974445>
- Robert C. Martin، *Clean Architecture: A Craftsman's Guide to Software Structure and Design*، Prentice Hall، 2017، الفصل 9، «LSP: The Liskov Substitution Principle». <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يتناول رفض الإرث وإعادات الهيكلة بالتفويض. <https://martinfowler.com/books/refactoring.html>
- ويكيبيديا، «Liskov substitution principle». <https://en.wikipedia.org/wiki/Liskov_substitution_principle>
- ويكيبيديا، «Circle-ellipse problem». <https://en.wikipedia.org/wiki/Circle%E2%80%93ellipse_problem>
