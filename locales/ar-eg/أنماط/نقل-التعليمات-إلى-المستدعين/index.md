---
title: نقل التعليمات إلى المستدعين
slug: نقل-التعليمات-إلى-المستدعين
category: refactorings
kind: refactoring
summary: حين يحتاج مستدعو دالة نسخًا مختلفة من سلوك ما داخلها، انقل ذلك السلوك خارج الدالة وإلى كل مستدعٍ.
aliases:
  - نقل التعليمات إلى المستدعين
  - Move Statements to Callers
tags:
  - refactoring
  - functions
  - abstraction
related:
  - نقل-التعليمات-إلى-الدالة
  - استخراج-دالة
  - تضمين-دالة
  - إزاحة-التعليمات
  - تغيير-تصريح-الدالة
  - إزالة-وسيطة-العلم
  - التغيير-المتشعب
  - فصل-الاستعلام-عن-المعدِّل
---
# نقل التعليمات إلى المستدعين

## ملخص

يأخذ نقل التعليمات إلى المستدعين بعض التعليمات خارج دالة ويضع نسخة منها في كل مكان يستدعيها. تستخدمه حين لا يعود السلوك الذي تحزمه دالة معًا هو نفسه لكل مستدعٍ: بعضهم يحتاجه، وبعضهم يحتاج تنويعًا، وبعضهم لا يحتاج منه شيئًا. ونقل الجزء المتنوع إلى الخارج يترك دالة لا تفعل إلا ما يتفق عليه كل المستدعين، ويتيح لكل مستدعٍ فعل الباقي بطريقته. وهو عكس [نقل التعليمات إلى الدالة](../نقل-التعليمات-إلى-الدالة/) وأُضيف في الطبعة الثانية من *Refactoring* لـMartin Fowler.

## الدافع

الدوال الوحدة الأساسية لـ[التجريد](https://en.wikipedia.org/wiki/Abstraction_(computer_science)) في معظم البرامج، وحدود التجريد ليست دائمًا صحيحة من المرة الأولى. وهي تنجرف أيضًا. تبدأ دالة حياتها تفعل شيئًا متماسكًا واحدًا لمستدعيين. وبعد عام يكون هناك خمسة مستدعين، واثنان منهم يريدان تقريبًا كلها لكن ليس الخطوة الأخيرة، أو يريدان تلك الخطوة الأخيرة مؤداة بشكل مختلف. والحد الذي كان منطقيًا لمستدعيين صار الآن في الطريق.

الإصلاح المغري إضافة معامل: `recordPayment(payment, { sendReceipt: false })`. ينجح ذلك مرة، ثم يحتاج المستدعي التالي صيغة إيصال مختلفة فيكتسب كائن الخيارات حقلًا آخر. والدالة الموجهة بالأعلام أصعب قراءة، وأصعب اختبارًا (كل علم يضاعف التركيبات)، وأصعب تغييرًا، لأن لكل فرع مستدعيًا ما في مكان ما. وهذه رائحة [إزالة وسيطة العلم](../إزالة-وسيطة-العلم/) في طور التكوين. وبديل Fowler نقل السلوك المتنوع إلى المستدعين، حيث يستطيع كلٌّ منهم فعل ما يحتاجه بالضبط دون أن تعرف الدالة المشتركة عن أيٍّ منهم.

إشارات أنك تحتاج عملية إعادة الهيكلة هذه:

- **يحتاج مستدعٍ جديد الدالة ناقص خطوتها الأخيرة.** الخطوة التي لا يريدها هي بالضبط ما ينبغي نقله إلى الخارج.
- **يريد المستدعون تنويعات لجزء واحد من الدالة.** أحدهم يريد بريدًا، وآخر إيصالًا مطبوعًا، وثالث لا شيء.
- **تجمع الدالة أعلامًا أو معاملات أوضاع.** كل علم يحرس قطعة سلوك يريدها بعض المستدعين ولا يريدها آخرون.
- **تتغير الدالة لأسباب غير مترابطة.** تغييرات صياغة الإيصال وتغييرات تخزين الدفع تهبط كلاهما في الدالة نفسها. وهذا [التغيير المتشعب](../التغيير-المتشعب/)، وفصل الاهتمام المتنوع إلى المستدعين يعالجه.
- **أثر جانبي يفاجئ المستدعين.** يستدعي أحدهم دالة ليحسب شيئًا أو يخزنه ويكتشف أنها ترسل بريدًا أيضًا. ونقل الأثر الجانبي إلى المستدعين يجعله مرئيًا حيث يحدث، وهذا يردد صدى [فصل الاستعلام عن المعدِّل](../فصل-الاستعلام-عن-المعدِّل/).

عملية إعادة الهيكلة هذه أنفع للتعديلات الصغيرة على حد موجود. ويلاحظ Fowler أنه حين يكون الحد خاطئًا بشدة، فالنهج الأفضل كثيرًا تضمين الدالة كاملة في مستدعيها بـ[تضمين دالة](../تضمين-دالة/) ثم استخراج دوال جديدة على خطوط أفضل، باستخدام [إزاحة التعليمات](../إزاحة-التعليمات/) و[استخراج دالة](../استخراج-دالة/).

## الخطوات

1. **في حالة بسيطة، اقطع والصق.** إن لم يكن للدالة إلا مستدعٍ أو اثنان وكانت بسيطة، فاقطع التعليمات من الدالة، والصقها بعد كل استدعاء، واختبر. وانتهيت.
2. **وإلا، أزح التعليمات إلى حافة الدالة.** استخدم [إزاحة التعليمات](../إزاحة-التعليمات/) لنقل كل ما تريد نقله إلى الخارج إلى نهاية الدالة (أو بدايتها)، متحققًا من أن إعادة الترتيب آمنة.
3. **استخرج التعليمات التي تريد إبقاءها.** طبّق [استخراج دالة](../استخراج-دالة/) على جزء الدالة الذي يبقى مشتركًا. وأعطِ الدالة الجديدة اسمًا مؤقتًا سهل البحث.
4. **ضمّن الدالة الأصلية في كل مستدعٍ.** استخدم [تضمين دالة](../تضمين-دالة/). يحتوي كل مستدعٍ الآن استدعاءً للدالة المستخرجة متبوعًا بنسخته الخاصة من التعليمات المنقولة. واختبر بعد كل مستدعٍ.
5. **أعد تسمية الدالة المستخرجة إلى الاسم الأصلي،** باستخدام [تغيير تصريح الدالة](../تغيير-تصريح-الدالة/)، أو إلى اسم أفضل يطابق وظيفتها الأضيق. واختبر.
6. **الآن دع المستدعين يتباعدون.** يغيّر كل مستدعٍ نسخته من التعليمات المنقولة كما يحتاج، في إيداعات منفصلة. وإن ظل مستدعيان يتشاركان النسخة نفسها، ففكّر في استخراج مساعد صغير لذلك الجزء فقط.

الخطوة 6 حيث تأتي القيمة، لكنها ليست جزءًا من عملية إعادة الهيكلة نفسها. تنتهي عملية إعادة الهيكلة بنسخ متطابقة في كل مستدعٍ وسلوك دون تغيير؛ والتنويعات عمل ميزات فوقها.

## مثال

يسجّل نظام فوترة المدفوعات الواردة. تسجيل دفعة يحفظها، ويطبقها على الفاتورة، ويرسل إيصالًا بالبريد.

```typescript
export interface Payment {
  id: string;
  invoiceId: string;
  amountCents: number;
  method: "card" | "bank-transfer" | "cash";
  receivedAt: Date;
  payerEmail: string;
}

export interface PaymentRepository {
  save(payment: Payment): Promise<void>;
}

export interface InvoiceLedger {
  applyPayment(invoiceId: string, amountCents: number): Promise<{ balanceCents: number }>;
}

export interface Mailer {
  send(to: string, subject: string, body: string): Promise<void>;
}

export function receiptText(payment: Payment, balanceCents: number): string {
  return [
    `We received ${(payment.amountCents / 100).toFixed(2)} for invoice ${payment.invoiceId}.`,
    balanceCents > 0 ? `Remaining balance: ${(balanceCents / 100).toFixed(2)}.` : "Your invoice is paid in full.",
  ].join("\n");
}

export class PaymentRecorder {
  constructor(
    private readonly payments: PaymentRepository,
    private readonly ledger: InvoiceLedger,
    private readonly mailer: Mailer,
  ) {}

  async recordPayment(payment: Payment): Promise<number> {
    await this.payments.save(payment);
    const { balanceCents } = await this.ledger.applyPayment(payment.invoiceId, payment.amountCents);
    await this.mailer.send(payment.payerEmail, `Receipt for invoice ${payment.invoiceId}`, receiptText(payment, balanceCents));
    return balanceCents;
  }
}
```

يستخدمها مستدعيان اليوم: خطاف ويب معالج البطاقات ومهمة التسوية البنكية الليلية. وكلاهما يريد البريد. والآن يصل مستدعيان جديدان. تحتاج المالية استيراد خمس سنوات من المدفوعات التاريخية من النظام القديم، وإرسال إيصال للعملاء بالبريد عن دفعة قاموا بها في 2022 سيكون مقلقًا. ويضيف فريق التجزئة محطة نقطة بيع تطبع إيصالًا بدلًا من ذلك.

الحدس الأول علم:

```typescript
// Tempting, but each new channel adds another branch here.
async recordPayment(payment: Payment, options: { receipt: "email" | "print" | "none" } = { receipt: "email" }) { /* ... */ }
```

بدلًا من ذلك، انقل الإيصال إلى المستدعين.

**الخطوة 1: أزح.** البريد أصلًا آخر تعليمة قبل `return`، ولا شيء بعده يعتمد عليه. لا حاجة للإزاحة.

**الخطوة 2: استخرج ما يبقى.** الجزء المشترك حفظ الدفعة وتطبيقها.

```typescript
async zzSaveAndApply(payment: Payment): Promise<number> {
  await this.payments.save(payment);
  const { balanceCents } = await this.ledger.applyPayment(payment.invoiceId, payment.amountCents);
  return balanceCents;
}

async recordPayment(payment: Payment): Promise<number> {
  const balanceCents = await this.zzSaveAndApply(payment);
  await this.mailer.send(payment.payerEmail, `Receipt for invoice ${payment.invoiceId}`, receiptText(payment, balanceCents));
  return balanceCents;
}
```

**الخطوة 3: ضمّن `recordPayment` في كل مستدعٍ.** لأن المستدعين يعيشون خارج الصنف، يحتاجون المُرسل، الذي لديهم أصلًا من حاوية الاعتمادات نفسها. إليك خطاف البطاقة بعد التضمين:

```typescript
export async function handleCardPaymentSucceeded(event: CardPaymentEvent, deps: Dependencies): Promise<void> {
  const payment = toPayment(event);
  const balanceCents = await deps.paymentRecorder.zzSaveAndApply(payment);
  await deps.mailer.send(payment.payerEmail, `Receipt for invoice ${payment.invoiceId}`, receiptText(payment, balanceCents));
}
```

تحصل مهمة التسوية البنكية على السطرين نفسيهما. واختبر بعد كل واحد.

**الخطوة 4: أعد التسمية.** مع عدم بقاء مستدعين، احذف `recordPayment` القديمة وأعد تسمية `zzSaveAndApply` إلى `recordPayment`. وظيفتها الآن بالضبط ما يقوله اسمها. والسلوك لم يتغير، وهذا هو الإيداع.

```typescript
export class PaymentRecorder {
  constructor(
    private readonly payments: PaymentRepository,
    private readonly ledger: InvoiceLedger,
  ) {}

  async recordPayment(payment: Payment): Promise<number> {
    await this.payments.save(payment);
    const { balanceCents } = await this.ledger.applyPayment(payment.invoiceId, payment.amountCents);
    return balanceCents;
  }
}
```

لم يعد المسجّل يحتاج مُرسلًا إطلاقًا، ما يجعل اختباراته أبسط أيضًا: لا مُرسل مزيف، ولا تأكيدات على أن بريدًا لم يُرسل.

**الخطوة 5: دع المستدعين يتباعدون.** يتشارك مستدعيا البريد كودًا متطابقًا، فيمنعهما مساعد صغير من تكراره. ويفعل المستدعيان الجديدان ما يخصهما:

```typescript
export async function emailReceipt(mailer: Mailer, payment: Payment, balanceCents: number): Promise<void> {
  await mailer.send(payment.payerEmail, `Receipt for invoice ${payment.invoiceId}`, receiptText(payment, balanceCents));
}

// Card webhook and bank reconciliation
const balance = await deps.paymentRecorder.recordPayment(payment);
await emailReceipt(deps.mailer, payment, balance);

// Historical import: no receipt
for (const legacy of legacyPayments) {
  await deps.paymentRecorder.recordPayment(fromLegacy(legacy));
}

// Point of sale: printed receipt
const posBalance = await deps.paymentRecorder.recordPayment(payment);
await deps.receiptPrinter.print(terminalId, receiptText(payment, posBalance));
```

قارن هذا بنسخة العلم. إضافة قناة سادسة، مثلًا إيصال برسالة نصية، تلمس الآن المستدعي الجديد فقط. ويبقى المسجّل صغيرًا، ولا يحتاج أحد يقرأ مهمة الاستيراد أن يتساءل هل ترسل سرًا بريدًا للعملاء.

تحذير واحد عن الترتيب: في الدالة الأصلية، أُرسل البريد بعد تحديث الدفتر وقبل عودة الدالة. ويحافظ كل مستدعٍ على ذلك الترتيب. ولو كان المستدعون قد غلّفوا `recordPayment` في معاملة قاعدة بيانات، فنقل البريد إلى الخارج قد يرسله الآن بعد الإيداع بدلًا من قبله، وهذا عادةً أفضل، لكنه تغيير ينبغي أن تلاحظه وتؤكده.

## متى تستخدمه

- **حين يحتاج مستدعٍ جديد الدالة دون إحدى خطواتها.** انقل تلك الخطوة إلى الخارج حتى لا تفعل الدالة إلا ما يتفق عليه كل مستدعٍ.
- **حين يحتاج المستدعون تنويعات مختلفة لجزء من الدالة.** دع كل مستدعٍ ينفذ تنويعه الخاص.
- **حين تنمّي دالة أعلامًا أو معاملات أوضاع.** كل علم يعلّم سلوكًا يريده بعض المستدعين ولا يريده آخرون؛ انقل ذلك السلوك إلى الخارج بدلًا من ذلك.
- **حين يفاجئ أثر جانبي خفي المستدعين.** جعل الأثر الجانبي صريحًا في موضع الاستدعاء أوضح من توثيقه.
- **حين تضيّق دالة إلى مسؤولية واحدة.** نقل الخطوات الثانوية إلى الخارج إحدى طرق الوصول إلى هناك.

## متى لا تستخدمه

- **حين ما زال كل مستدعٍ يريد السلوك نفسه.** نقله إلى الخارج لا ينشئ إلا تكرارًا. اتركه في الداخل، أو إن كان قد نُسخ أصلًا إلى الخارج، فاستخدم [نقل التعليمات إلى الدالة](../نقل-التعليمات-إلى-الدالة/).
- **حين تفرض التعليمات ثابتًا.** إن كان يجب دائمًا تطبيق دفعة على فاتورتها حين تُحفظ، فنقل الخطوة الثانية إلى المستدعين يتيح لمستدعٍ نسيانها. أبقِ الثوابت داخل الدالة.
- **حين يكون المستدعون كثيرين وواحد فقط يحتاج تنويعًا.** نسخ التعليمات إلى عشرين مستدعيًا حتى يختلف واحد مقايضة سيئة. أعطِ ذلك المستدعي دالة منفصلة، أو استخدم معاملًا صغيرًا صادقًا.
- **حين تكون الدالة واجهة برمجة عامة.** لا يستطيع المستدعون الخارجيون استيعاب التعليمات المنقولة. أدخل دالة جديدة أضيق بجانب القديمة وأعلن إهمال القديمة تدريجيًا.
- **حين يكون الحد خاطئًا بطريقة أكبر.** إن كنت ستنقل معظم جسم الدالة إلى الخارج، فضمّن الدالة كاملة وأعد الاستخراج على خطوط أفضل.

## إعادة الهيكلة العكسية

[نقل التعليمات إلى الدالة](../نقل-التعليمات-إلى-الدالة/) العكس الدقيق. استخدمه حين يتبيّن أن التعليمات المنسوخة إلى كل مستدعٍ هي نفسها في كل مكان. ومع الوقت كثيرًا ما تنقل قاعدة كود السلوك إلى داخل دالة وخارجها كلما تقارب المستدعون وتباعدوا؛ والاتجاهان كلاهما صحيان ما دام كل نقل يعكس كيف يستخدم المستدعون الدالة فعلًا اليوم.

## أنماط ذات صلة

- [نقل التعليمات إلى الدالة](../نقل-التعليمات-إلى-الدالة/): العكس، لتوحيد كود يكرره كل مستدعٍ.
- [استخراج دالة](../استخراج-دالة/): يستخرج جزء الدالة الذي يبقى مشتركًا أثناء الخطوات.
- [تضمين دالة](../تضمين-دالة/): يضمّن الدالة الأصلية في مستدعيها؛ وهو أيضًا الأداة الأفضل حين يكون الحد كله خاطئًا.
- [إزاحة التعليمات](../إزاحة-التعليمات/): ينقل التعليمات إلى حافة الدالة قبل أن تنتقل إلى الخارج.
- [تغيير تصريح الدالة](../تغيير-تصريح-الدالة/): يعطي الدالة المضيّقة اسمها النهائي.
- [إزالة وسيطة العلم](../إزالة-وسيطة-العلم/): المشكلة التي تمنعها عملية إعادة الهيكلة هذه حين يبدأ المستدعون باحتياج سلوك مختلف.
- [التغيير المتشعب](../التغيير-المتشعب/): الدالة التي تتغير لأسباب غير مترابطة كثيرًا ما يكون لها جزء ينتمي إلى مستدعيها.
- [فصل الاستعلام عن المعدِّل](../فصل-الاستعلام-عن-المعدِّل/): حركة ذات صلة تسحب الآثار الجانبية خارج دالة حتى تتضح وظيفتها الرئيسية.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يظهر نقل التعليمات إلى المستدعين في فصل نقل الميزات، بجانب عكسه. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Move Statements to Callers»، كتالوج Refactoring، refactoring.com. <https://refactoring.com/catalog/moveStatementsToCallers.html>
- Martin Fowler، «Changes for the 2nd Edition of Refactoring»، martinfowler.com. يسرد عمليات إعادة الهيكلة الجديدة في الطبعة الثانية. <https://martinfowler.com/articles/refactoring-2nd-changes.html>
- Robert C. Martin، *Clean Code: A Handbook of Agile Software Craftsmanship*، Prentice Hall، 2008. يجادل الفصل 3 ضد وسائط العلم ولصالح دوال بلا آثار جانبية خفية.
- John Ousterhout، *A Philosophy of Software Design*، Yaknyam Press، 2018. نقاش أين ترسم حدود الوحدات والدوال، ومتى ينبغي أن يترك الكود العام الحالات الخاصة لمستدعيه.
- Kent Beck، *Implementation Patterns*، Addison-Wesley، 2007. مبادئ مثل العواقب المحلية وتقليل التكرار التي توجه أين ينبغي أن يعيش السلوك.
- Wikipedia، «Side effect (computer science)». <https://en.wikipedia.org/wiki/Side_effect_(computer_science)>
