---
title: حالة النوع
slug: حالة-النوع
category: functional
kind: pattern
summary: تتبّع حالة بروتوكول الكائن في نوعه الساكن، فيكون استدعاء عملية في الحالة الخاطئة خطأ ترجمة لا إخفاقًا وقت التشغيل.
aliases:
  - حالة النوع
  - نمط حالة النوع
  - البرمجة الموجهة بحالة النوع
  - Typestate
  - Typestate Pattern
  - Typestate-Oriented Programming
tags:
  - type-driven-design
  - protocols
  - state-machines
  - correctness
related:
  - اجعل-الحالات-غير-القانونية-غير-قابلة-للتمثيل
  - الحالة
  - آلة-الحالات-المحدودة
  - الباني
  - حلّل-لا-تتحقق
  - اكتساب-المورد-هو-التهيئة
  - النوع-الموسوم
---
# حالة النوع

## ملخص

تتبع كائنات كثيرة بروتوكولًا: يجب أن يُفتح الملف قبل أن يُقرأ ويجب ألا يُقرأ بعد أن يُغلق؛ ويجب أن يُصرّح بالدفعة قبل أن تُحصّل. تجعل حالة النوع حالة البروتوكول الحالية جزءًا من نوع الكائن وتعطي كل عملية توقيعًا لا يقبل إلا الحالة الصحيحة ويُرجع التالية. فيخفق حينها استدعاء `capture()` على دفعة لم يُصرّح بها أبدًا في الترجمة، بدلًا من الرمي في الإنتاج.

## أسماء أخرى

نمط حالة النوع (typestate pattern)، والبرمجة الموجهة بحالة النوع (typestate-oriented programming، نهج تصميم اللغات لدى Aldrich وزملائه، حيث الحالات من الدرجة الأولى). ويُسمى التحليل الكامن [تحليل حالة النوع](https://en.wikipedia.org/wiki/Typestate_analysis).

## الغرض

ترميز [آلة الحالات المحدودة](../آلة-الحالات-المحدودة/) للعمليات المسموحة في نظام الأنواع حتى يرفض المترجم، لا فحوص وقت التشغيل، تسلسلات العمليات التي تنتهك البروتوكول.

## المشكلة

تتكامل خدمة دفع مع معالج بطاقات لبروتوكوله أربع خطوات: أنشئ دفعة، وصرّح بها (احجز الأموال على البطاقة)، ثم إما حصّلها (خذ المال) أو ألغها (حرر الحجز). يمكن استرداد الدفعات المحصّلة؛ ولا يمكن استرداد الملغاة. التنفيذ الأول صنف واحد:

- تبدأ كلٌّ من `capture()` و`void()` و`refund()` بـ`if (this.status !== "authorized") throw ...`.
- يستدعي إصلاح في وقت متأخر من الليل في تدفق إلغاء الطلبات `refund()` على دفعة صُرّح بها فقط. فيرمي الفحص، وتنهار مهمة الإلغاء، ويبقى الحجز على بطاقة العميل سبعة أيام.
- لا تستطيع مراجعة الشيفرة رصد العلة بسهولة، لأن `payment.refund()` تبدو صالحة تمامًا مثل `payment.void()` عند موضع الاستدعاء. ولا يقرر أيهما قانوني إلا الحالة وقت التشغيل، المجهولة للقارئ.

البروتوكول معروف، ومحدود، وصغير. ومع ذلك لا شيء في أنواع الشيفرة يعكسه، فلا يستطيع المترجم المساعدة.

## السياق والقوى المؤثرة

- **البروتوكولات في كل مكان.** للاتصالات، والملفات، والمعاملات، والبناة، والمدفوعات، والأجهزة الطرفية كلها ترتيبات للعمليات القانونية.
- **تلتقط فحوص وقت التشغيل الأخطاء متأخرة.** خطأ «حالة غير صالحة» مرمي في الإنتاج كثيرًا ما يكون أول علامة على علة تسلسل.
- **يرى المترجم مواضع الاستدعاء.** إن كانت الحالات أنواعًا، فكل سوء استخدام مرئي أثناء البناء.
- **يقوّض التسمية المستعارة الحالة الساكنة.** إن أشار مرجعان إلى الكائن نفسه وقدّم أحدهما حالته، فالنوع الساكن للآخر الآن كذبة. تعالج اللغات ذات الملكية (Rust) أو الأنواع الخطية هذا؛ ولا تعالجه TypeScript.
- **تعتمد الحالة كثيرًا على بيانات وقت التشغيل.** لا يُعرف نجاح التصريح إلا بعد استدعاء شبكة، فيجب أن تتفرع الشيفرة ويجب أن تتبع الحالة الساكنة الفرع.
- **سهولة الاستخدام.** يضيف ترميز الحالات في الأنواع معاملات عامة وأنواعًا أكثر للفهم.

## الحل

مثّل كل حالة بروتوكول نوعًا متميزًا، إما أصنافًا منفصلة أو صنفًا عامًا واحدًا بمعامل نوع للحالة. ثم:

1. أعطِ كل عملية توقيعًا لا يوجد إلا في الحالات التي تكون فيها قانونية (أو لا يقبل إلا إياها).
2. اجعل العمليات المغيّرة للحالة *تُرجع قيمة جديدة* بنوع الحالة التالية، بدلًا من تعديل المستقبِل.
3. حيث تعتمد الحالة التالية على مآل وقت التشغيل، أرجع اتحادًا من الحالات التالية الممكنة ودع المستدعي يضيّقه.
4. اجعل البواني خاصة حتى تكون الطريقة الوحيدة للحصول على قيمة في حالة معينة عبر الانتقالات القانونية.

المشاركون:

- **علامات الحالة**: أنواع تسمّي الحالات (`"created"` و`"authorized"` و`"captured"` و`"voided"`).
- **المقبض ذو الحالة**: الكائن ذو المعامل بحالته، مثل `Payment<S>`.
- **الانتقالات**: توابع أو دوال من النوع `Payment<A> -> Payment<B>`.
- **شيفرة العميل**: التي لا تستطيع التعبير إلا عن تسلسلات قانونية.

تختلف حالة النوع عن نمط [الحالة](../الحالة/)، الذي ينمذج حالات البروتوكول أيضًا لكنه يوزّع عليها وقت التشغيل: يغيّر الكائن سلوكه داخليًا، ويعالج كائن الحالة الاستدعاءات غير القانونية (كثيرًا بالرمي). وتنقل حالة النوع تلك المعرفة إلى فاحص الأنواع. وتختلف أيضًا عن [اجعل الحالات غير القانونية غير قابلة للتمثيل](../اجعل-الحالات-غير-القانونية-غير-قابلة-للتمثيل/)، الذي يقيّد أي *البيانات* يمكن أن توجد؛ وتقيّد حالة النوع أي *العمليات* يمكن استدعاؤها وبأي ترتيب.

## البنية

```mermaid
stateDiagram-v2
    [*] --> Created: Payment.create()
    Created --> Authorized: authorize() succeeds
    Created --> Declined: authorize() declined
    Authorized --> Captured: capture()
    Authorized --> Voided: void()
    Captured --> Refunded: refund()
    Declined --> [*]
    Voided --> [*]
    Refunded --> [*]
```

كل صندوق نوع. وكل سهم تابع لا يوجد إلا على نوع المصدر ويُرجع نوع الهدف. لـ`authorize()` هدفان ممكنان، فهي تُرجع اتحادًا، ويجب أن يفحص المستدعي أيهما حصل عليه قبل استدعاء أي شيء آخر. ولا سهم من `Authorized` إلى `Refunded`، فلا `refund()` على دفعة مصرّح بها، ولا يمكن كتابة علة الليل المتأخر من بيان المشكلة.

## مثال

تستخدم نسخة TypeScript هذه صنفًا عامًا واحدًا بمعامل حالة شبه شبحي مخزّن أيضًا في حقل، فتكون الحالات متميزة بنيويًا. وتصرّح التوابع بمعامل `this` لتقييد أي الحالات يمكنها استدعاؤها.

```typescript
type PaymentState = "created" | "authorized" | "declined" | "captured" | "voided" | "refunded";

interface CardProcessor {
  authorize(paymentId: string, amountCents: number, cardToken: string): Promise<{ approved: boolean; authCode?: string; reason?: string }>;
  capture(paymentId: string, authCode: string, amountCents: number): Promise<void>;
  release(paymentId: string, authCode: string): Promise<void>;
  refund(paymentId: string, amountCents: number): Promise<void>;
}

interface PaymentData {
  readonly id: string;
  readonly orderId: string;
  readonly amountCents: number;
  readonly authCode?: string;
  readonly declineReason?: string;
}

export class Payment<S extends PaymentState> {
  private constructor(
    readonly state: S,
    readonly data: PaymentData,
    private readonly processor: CardProcessor,
  ) {}

  static create(processor: CardProcessor, orderId: string, amountCents: number): Payment<"created"> {
    return new Payment("created", { id: crypto.randomUUID(), orderId, amountCents }, processor);
  }

  async authorize(
    this: Payment<"created">,
    cardToken: string,
  ): Promise<Payment<"authorized"> | Payment<"declined">> {
    const result = await this.processor.authorize(this.data.id, this.data.amountCents, cardToken);
    return result.approved && result.authCode
      ? new Payment("authorized", { ...this.data, authCode: result.authCode }, this.processor)
      : new Payment("declined", { ...this.data, declineReason: result.reason ?? "unknown" }, this.processor);
  }

  async capture(this: Payment<"authorized">): Promise<Payment<"captured">> {
    await this.processor.capture(this.data.id, this.authCode(), this.data.amountCents);
    return new Payment("captured", this.data, this.processor);
  }

  async void(this: Payment<"authorized">): Promise<Payment<"voided">> {
    await this.processor.release(this.data.id, this.authCode());
    return new Payment("voided", this.data, this.processor);
  }

  async refund(this: Payment<"captured">): Promise<Payment<"refunded">> {
    await this.processor.refund(this.data.id, this.data.amountCents);
    return new Payment("refunded", this.data, this.processor);
  }

  isAuthorized(): this is Payment<"authorized"> {
    return this.state === "authorized";
  }

  private authCode(): string {
    if (!this.data.authCode) throw new Error(`payment ${this.data.id} has no auth code`);
    return this.data.authCode;
  }
}
```

تُقرأ شيفرة العميل مثل مخطط البروتوكول، ويرفض المترجم كل سهم ليس عليه.

```typescript
declare const processor: CardProcessor;
declare function shipOrder(orderId: string): Promise<boolean>;

async function checkout(orderId: string, amountCents: number, cardToken: string): Promise<string> {
  const created = Payment.create(processor, orderId, amountCents);
  const authorized = await created.authorize(cardToken);

  if (!authorized.isAuthorized()) {
    return `declined: ${authorized.data.declineReason}`;
  }

  // authorized is now Payment<"authorized">
  const shipped = await shipOrder(orderId);
  if (!shipped) {
    await authorized.void();
    return "voided: could not ship";
  }

  const captured = await authorized.capture();
  return `captured ${captured.data.id}`;
}

async function cancelAfterAuthorization(payment: Payment<"authorized">): Promise<void> {
  // await payment.refund();
  //   Error: The 'this' context of type 'Payment<"authorized">' is not assignable
  //   to method's 'this' of type 'Payment<"captured">'.
  await payment.void(); // the only legal way to release an authorized payment
}
```

السطر المعلّق هو العلة من بيان المشكلة. لم يعد يُترجم، وتشير رسالة الخطأ بالضبط إلى قاعدة البروتوكول التي كُسرت.

تبقى فجوة واحدة، وتستحق الصدق بشأنها: لا تمنعك TypeScript من الاحتفاظ بمرجع `authorized` القديم واستدعاء `capture()` عليه مرتين. وتمنع Rust ذلك لأن `capture(self)` تستهلك القيمة. وفي TypeScript، أضف حارسًا وقت التشغيل للاستخدام المزدوج (علم «مُستهلك»، أو مفتاح عدم تكرار لدى المعالج) حيث يهم.

## متى تستخدمه

- حين يكون لواجهة برمجية بروتوكول واضح صغير وسوء الاستخدام مكلف: المدفوعات، ومعاملات قواعد البيانات، واتصالات الشبكة، ومقابض الملفات، ومشغلات الأجهزة، والسياقات التشفيرية.
- حين تنشر مكتبة وتريد أن يكتشف المستخدمون التسلسل القانوني عبر الإكمال التلقائي وأخطاء الترجمة بدلًا من التوثيق.
- البناة ذوو الخطوات المطلوبة: باني طلبات لا يدعك تستدعي `send()` حتى يُضبط عنوان URL والطريقة ([الباني](../الباني/) ذو أنواع).
- حين تفرض لغتك ملكية فريدة أو استخدامًا خطيًا (Rust، أو اللغات ذات [أنظمة الأنواع تحت البنيوية](https://en.wikipedia.org/wiki/Substructural_type_system))، فلا يمكن للتسمية المستعارة إضاعة الحالة الساكنة.
- سير العمل حيث تنتج كل خطوة بيانات جديدة تحتاجها التالية، فيكون إرجاع قيمة جديدة ذات نوع طبيعيًا على أي حال.

## متى لا تستخدمه

- حين تُخزّن الحالة وتُعاد تحميلها، مثل سجل طلب في قاعدة بيانات تتغير حالته على مدى أيام. يضيع النوع عند حد التخزين؛ استخدم اتحادًا مميَّزًا و[حلّل، لا تتحقق](../حلّل-لا-تتحقق/) حين تحمّله.
- حين يكون الكائن مشتركًا ويُعدّل من أماكن كثيرة، مثل مُدخل مجمع اتصالات. فالحالة الساكنة لكل مرجع لا تطابق حالة ديناميكية مشتركة؛ استخدم نمط [الحالة](../الحالة/) أو [آلة الحالات المحدودة](../آلة-الحالات-المحدودة/) وقت التشغيل.
- حين يكون البروتوكول كبيرًا أو يتغير كثيرًا. فعشرات الحالات والانتقالات أنواعًا تصبح صعبة الصيانة.
- حين تعتمد معظم الانتقالات على مآلات وقت التشغيل، فيُرجع كل استدعاء تقريبًا اتحادًا يجب تضييقه. فتتقلص الضمانات الساكنة بينما تنمو المراسم.
- حين يجعل فريقك أو لغتك الترميز غامضًا. فقد يخدم فحص وقت تشغيل مختبر جيدًا أفضل من أنواع لا يستطيع أحد قراءتها.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تسلسلات العمليات غير القانونية أخطاء ترجمة | أنواع ومعاملات عامة أكثر للقراءة والصيانة |
| يعرض الإكمال التلقائي العمليات القانونية للحالة الحالية فقط | بلا ملكية أو أنواع خطية، لا يزال يمكن إساءة استخدام المراجع القديمة |
| لا فحوص «حالة غير صالحة» دفاعية في كل تابع | تضيع الحالة حين تُسلسل القيم أو تُخزّن |
| البروتوكول موثّق في التوقيعات | ينتج التفرع وقت التشغيل اتحادات يجب تضييقها عند كل خطوة |
| تُظهر إعادة هيكلة البروتوكول كل موضع استدعاء متأثر | يجب إعادة تصميم الواجهات البرمجية المعدِّلة لتُرجع قيمًا جديدة |

التوتر المحوري بين اليقين الساكن والواقع الديناميكي. حالة النوع أقوى ما تكون حين يعيش عمر الكائن كله داخل دالة واحدة أو طلب واحد، فيرى المترجم كل خطوة. وتضعف حين تعبر الحالة حدًا لا يستطيع فاحص الأنواع تتبعه: التخزين، أو الشبكة، أو المراجع المشتركة، أو المهام المتزامنة. استخدمها لمقابض البروتوكول قصيرة العمر، وارجع إلى آلات الحالات وقت التشغيل للكيانات طويلة العمر أو المشتركة.

## ملاحظات التنفيذ

- **اجعل الحالات متميزة بنيويًا.** تقارن TypeScript الأنواع بنيويًا، فمعامل النوع غير المستخدم لا يميز `Payment<"created">` عن `Payment<"captured">`. خزّن الحالة في حقل (كما يفعل المثال) أو استخدم علامة [النوع الموسوم](../النوع-الموسوم/).
- **استخدم معاملات `this` أو أصنافًا منفصلة.** يقيّد معامل `this: Payment<"authorized">` تابعًا بحالة واحدة. والأصناف المنفصلة لكل حالة أكثر إسهابًا لكنها تعطي رسائل خطأ أوضح وإكمالًا تلقائيًا أفضل.
- **أرجع، لا تعدّل.** تعديل المستقبِل وتغيير نوعه الساكن مستحيل في TypeScript. أرجع الحالة التالية قيمة جديدة.
- **وفّر حراس أنواع للتفرع.** تتيح توابع مثل `isAuthorized()` للمستدعين تضييق اتحاد الحالات بنظافة.
- **اجمعه مع إدارة الموارد.** للمقابض التي يجب إغلاقها، اقرن حالة النوع بـ[اكتساب المورد هو التهيئة](../اكتساب-المورد-هو-التهيئة/) أو تصريحات `using` حتى تُبلغ الحالة النهائية حتى عند الأخطاء.
- **في Rust، استهلك `self`.** أخذ `self` بالقيمة في توابع الانتقال يجعل الحالة القديمة غير قابلة للاستخدام، ما يغلق فجوة التسمية المستعارة تمامًا.

## استخدامات معروفة

- أضاف عمل حالة النوع الأصلي لـStrom وYemini فحص حالة النوع إلى لغة NIL في IBM Research في الثمانينيات.
- تستخدم طبقات تجريد العتاد في Rust للمتحكمات الدقيقة حالة النوع للأطراف والأجهزة الطرفية: الطرف المهيأ مدخلًا لا يكشف توابع الإخراج مثل `set_high()`. ويوثّق Embedded Rust Book التقنية.
- يُظهر فصل كتاب Rust عن أنماط التصميم الكائنية التوجه سير عمل منشور مدونة مرمّزًا أنواعًا متميزة (`DraftPost` و`PendingReviewPost` و`Post`).
- صُممت لغة Plaid من جامعة Carnegie Mellon حول البرمجة الموجهة بحالة النوع.
- فحص مشروعا Fugue وVault البحثيان لدى Microsoft، لـDeLine وFähndrich، بروتوكولات حالة النوع للموارد في C# وشيفرة شبيهة بـC.

## أنماط ذات صلة

- [اجعل الحالات غير القانونية غير قابلة للتمثيل](../اجعل-الحالات-غير-القانونية-غير-قابلة-للتمثيل/): يقيّد البيانات؛ وتقيّد حالة النوع العمليات وترتيبها.
- [الحالة](../الحالة/): النسخة الكائنية التوجه وقت التشغيل، حيث يغيّر الكائن سلوكه بتغير حالته.
- [آلة الحالات المحدودة](../آلة-الحالات-المحدودة/): النموذج الذي ترمّزه حالة النوع في الأنواع.
- [الباني](../الباني/): يتطلب باني حالة النوع خطوات إلزامية قبل أن تتوفر `build()`.
- [حلّل، لا تتحقق](../حلّل-لا-تتحقق/): يستعيد نوع حالة دقيقًا عند تحميل بيانات ضاع نوعها في التخزين.
- [اكتساب المورد هو التهيئة](../اكتساب-المورد-هو-التهيئة/): يضمن بلوغ الحالة النهائية لبروتوكول مورد.
- [النوع الموسوم](../النوع-الموسوم/): طريقة لجعل علامات الحالة متميزة بنيويًا في TypeScript.

## المراجع وقراءات إضافية

- Robert E. Strom وShaula Yemini، «Typestate: A programming language concept for enhancing software reliability»، *IEEE Transactions on Software Engineering* SE-12(1)، 1986. <https://doi.org/10.1109/TSE.1986.6312929>
- Robert DeLine وManuel Fähndrich، «Typestates for Objects»، *ECOOP 2004*، Lecture Notes in Computer Science 3086، Springer، 2004.
- Jonathan Aldrich وJoshua Sunshine وDarpan Saini وZachary Sparks، «Typestate-oriented programming»، *OOPSLA Companion (Onward!)*، ACM، 2009.
- Cliff L. Biffle، «The Typestate Pattern in Rust»، cliffle.com. <https://cliffle.com/blog/rust-typestate/>
- Steve Klabnik وCarol Nichols، *The Rust Programming Language*، «Implementing an Object-Oriented Design Pattern». <https://doc.rust-lang.org/book/ch18-03-oo-design-patterns.html>
- The Rust Embedded Working Group، *The Embedded Rust Book*، «Typestate Programming». <https://docs.rust-embedded.org/book/static-guarantees/typestate-programming.html>
- ويكيبيديا، «Typestate analysis». <https://en.wikipedia.org/wiki/Typestate_analysis>
- ويكيبيديا، «Session type». <https://en.wikipedia.org/wiki/Session_type>
- كتيّب TypeScript، «More on Functions» (التصريح بـ`this` في دالة). <https://www.typescriptlang.org/docs/handbook/2/functions.html>
