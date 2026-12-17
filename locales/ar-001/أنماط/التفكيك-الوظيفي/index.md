---
title: التفكيك الوظيفي
slug: التفكيك-الوظيفي
category: anti-patterns
kind: anti-pattern
summary: روتين رئيسي يستدعي شجرة من «أصناف» أحادية الغرض هي في الحقيقة إجراءات، فتحتفظ قاعدة كود كائنية التوجه ببنية برنامج إجرائي، وبكلفه.
aliases:
  - التفكيك الوظيفي
  - لا كائنية التوجه
  - تصميم إجرائي في ثياب كائنية
  - أصناف الأفعال
  - Functional Decomposition
  - No Object-Oriented
  - Procedural design in object clothing
  - Verb classes
tags:
  - object-oriented-design
  - procedural-programming
  - cohesion
  - domain-modeling
related:
  - كائن-الإله
  - نموذج-النطاق-الهزيل
  - الروح-الشريرة
  - نص-المعاملة
  - نموذج-النطاق
  - خبير-المعلومات
  - أخبر-ولا-تسأل
  - مبدأ-المسؤولية-الواحدة
---
# التفكيك الوظيفي

## ملخص

التفكيك الوظيفي، بوصفه نمطًا مضادًا، هو ما تحصل عليه حين يصمم فريق نظامًا كائني التوجه كما يصمم نظامًا إجرائيًا: ابدأ من روتين رئيسي، وقسّمه إلى خطوات، وقسّم كل خطوة إلى خطوات فرعية، وحوّل كل خطوة إلى صنف. فتكون النتيجة أصنافًا مسماة بأفعال (`CalculateInvoiceTotal`، و`ApplyDiscounts`، و`SendReminder`)، لكلٍّ منها طريقة واحدة، تتداول كلها سجل بيانات مشتركًا لا يملكه أي صنف. فتدفع ثمن الكائنات (البناة، والواجهات، وتوصيل الاعتماديات) دون أن تحصل على فوائدها (التغليف، وتعدد الأشكال، والسلوك بجانب بياناته).

يحتاج الاسم إلى حذر. [التفكيك الوظيفي](https://en.wikipedia.org/wiki/Functional_decomposition) بوصفه تقنية محترم تمامًا: إنه طريقتك لتقسيم مشكلة كبيرة إلى مشكلات أصغر، وهو العمود الفقري لـ[البرمجة المهيكلة](https://en.wikipedia.org/wiki/Structured_programming). والنمط المضاد هو تطبيقه مبدأً *وحيدًا* للتنظيم في لغة وقاعدة كود مبنيتين حول الكائنات، فتعكس بنية الأصناف شجرة استدعاءات بدلًا من مفاهيم المجال.

## أسماء أخرى

يصفه Brown وMalveau وMcCormick وMowbray في *AntiPatterns* (1998) باسم Functional Decomposition، مع «لا كائنية التوجه» (No Object-Oriented، وكثيرًا ما تُختصر «No OO») اسمًا بديلًا. وفي الحديث ستسمع «أصناف الأفعال» (verb classes)، أو «Fortran في Java»، أو «كود إجرائي بأصناف فوقه»، أو «صنف لكل دالة». وهو ابن عم قريب لـ[نموذج النطاق الهزيل](../نموذج-النطاق-الهزيل/)، الذي يصف الانقسام نفسه من جانب البيانات: الكائنات أكياس حقول، وكل المنطق يعيش في مكان آخر.

## الأعراض

- **أسماء الأصناف أفعال أو مصادر.** `ValidateOrder`، و`ComputeShipping`، و`InvoicePrinter`، و`ReportGenerator`. صنف المجال يسمّي شيئًا موجودًا في العمل؛ والصنف المفكك وظيفيًا يسمّي شيئًا تفعله.
- **طريقة عامة واحدة لكل صنف.** كثيرًا ما تُسمى `run` أو `execute` أو `process` أو `handle`. وللصنف باني فقط لأن اللغة تريده.
- **لا حالة ذات معنى.** إما لا تحمل الأصناف شيئًا أو تحمل متعاونين محقونين. وتنتقل البيانات الحقيقية معاملاتٍ، عادةً سجلًا كبيرًا أو قاموسًا تقرؤه كل خطوة وتعدّله.
- **روتين رئيسي يُقرأ كسكربت.** في مكان ما يوجد منسّق يستدعي الخطوة الأولى، ثم الثانية، ثم الثالثة، ممررًا السجل نفسه. غيّر ترتيب خطوات العمل فتحرّر هذا الملف.
- **لا وراثة ولا تعدد أشكال حيث تتوقعهما.** تُعالج التنويعات بـ`if` و`switch` على رموز الأنواع داخل كل خطوة، فإضافة نوع جديد من العملاء تعني لمس كل خطوة تهتم بنوع العميل. وهذا ينتج رائحة [التبديلات المتكررة](../التبديلات-المتكررة/) عبر قاعدة الكود.
- **أصناف بيانات بحقول عامة.** لأن كل خطوة تحتاج قراءة السجل المشترك وكتابته، لا شيء يمكن أن يكون خاصًا. والثوابت لا توجد إلا في رؤوس الناس.
- **مخططات أصناف لا تقول شيئًا.** جرّب شرح مخطط الأصناف لقادم جديد: ليس للأصناف علاقات سوى «يستدعي». والمخطط رسم استدعاءات مسطّح.

## الأسباب

- **خلفية في اللغات الإجرائية.** يلجأ المطورون المدربون على C أو COBOL أو Fortran، أو على طرق التصميم من الأعلى إلى الأسفل في سبعينيات القرن العشرين، إلى التفكيك الذي يعرفونه. ويخص Brown وآخرون هذا الافتقار إلى فهم التوجه الكائني بأنه السبب الجذري الرئيسي.
- **متطلبات مكتوبة إجراءاتٍ.** إن كانت المواصفة تقول «يحسب النظام الإجمالي، ثم يطبق الخصومات، ثم يحسب الضريبة»، فإن تصميمًا حرفيًا ينتج صنفًا لكل جملة.
- **لا معماري أو مراجع كبير بخبرة كائنية التوجه.** لا أحد يتحدى أول صنف فعل، وينتشر الشكل بالتقليد.
- **نصيحة أسيء فهمها.** يقول [مبدأ المسؤولية الواحدة](../مبدأ-المسؤولية-الواحدة/) إن للصنف سببًا واحدًا للتغيير. ولا يقول إن للصنف طريقة واحدة. والفرق التي تقرؤه «دالة واحدة لكل صنف» تفكك بالأفعال.
- **أطر عمل تشجع المعالجات.** معالجات الأوامر، ومتفاعلات حالات الاستخدام، والدوال عديمة الخوادم أنماط مشروعة، لكنها تسهّل وضع كل منطق العمل في المعالج ولا شيء منه في المجال.
- **العجلة.** كتابة إجراء سريعة. وإيجاد الكائن الصحيح لامتلاك سلوك يتطلب حوارًا حول المجال، وتحت ضغط المواعيد النهائية يُتخطى ذلك الحوار.

## العواقب

- **السلوك بعيد عن بياناته.** لفهم كيف يُحسب إجمالي فاتورة، تقرأ ثلاثة أصناف والسجل المشترك الذي تعدّله كلها. وهذا عكس [خبير المعلومات](../خبير-المعلومات/)، الذي يقول أعطِ المسؤولية للصنف الذي يملك المعلومات اللازمة لأدائها.
- **الثوابت غير مفروضة.** حين تستطيع أي خطوة ضبط `invoice.total`، لا شيء يضمن أن الإجمالي يطابق البنود. وتظهر الأخطاء بيانات غير متسقة بعد وقت طويل من الخطوة التي سببتها.
- **التغييرات تتموج عبر كل خطوة.** إضافة حقل أو تنويعة جديدة تعني لمس كل صنف يقرأ السجل. وهذه [جراحة البندقية](../جراحة-البندقية/) على مستوى التصميم.
- **إعادة الاستخدام منخفضة.** خطوة مثل `ApplyDiscounts` تفترض شكل السجل بالضبط والنقطة بالضبط في التسلسل حيث تعمل. ولا تستطيع استخدامها من تدفق مختلف دون إعادة إنتاج ذلك السياق.
- **الاختبار محرج.** تختبر كل خطوة ببناء سجل مكتمل يدويًا، كثيرًا بحقول لا صلة لها بالخطوة، ثم التأكد من حقول ستكتب فوقها خطوات لاحقة.
- **يبقى عبء التوجه الكائني.** ما زال لديك بناة، وحقن اعتماديات، وواجهات، وكائنات محاكاة، فيكون الكود أطول من برنامج إجرائي صادق بينما لا يقدم شيئًا من التغليف الذي يبرر المراسم.
- **ينمو إلى أنماط مضادة أخرى.** يصبح المنسّق [كائن الإله](../كائن-الإله/)، وتصبح الأصناف ذات الطريقة الواحدة التي لا تفعل إلا تمرير البيانات أصناف [الروح الشريرة](../الروح-الشريرة/).

## مثال

هذه وحدة فوترة لعمل قائم على الاشتراكات. كل خطوة صنف، و`InvoiceRecord` مشترك، وقابل للتغيير، ولا يملكه أحد.

```typescript
type CustomerKind = "individual" | "business" | "nonprofit";

interface InvoiceRecord {
  customerId: string;
  customerKind: CustomerKind;
  country: string;
  lines: { description: string; quantity: number; unitPriceCents: number }[];
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
  status: "draft" | "issued";
}

class CalculateSubtotal {
  execute(invoice: InvoiceRecord): void {
    invoice.subtotalCents = invoice.lines.reduce(
      (sum, line) => sum + line.quantity * line.unitPriceCents,
      0,
    );
  }
}

class ApplyDiscounts {
  execute(invoice: InvoiceRecord): void {
    switch (invoice.customerKind) {
      case "nonprofit":
        invoice.discountCents = Math.round(invoice.subtotalCents * 0.2);
        break;
      case "business":
        invoice.discountCents = invoice.subtotalCents > 100_000 ? 5_000 : 0;
        break;
      default:
        invoice.discountCents = 0;
    }
  }
}

class CalculateTax {
  private readonly vatRates: Record<string, number> = { DE: 0.19, FR: 0.2, NL: 0.21 };

  execute(invoice: InvoiceRecord): void {
    // Nonprofits are exempt; businesses self-assess under reverse charge.
    if (invoice.customerKind !== "individual") {
      invoice.taxCents = 0;
      return;
    }
    const rate = this.vatRates[invoice.country] ?? 0;
    invoice.taxCents = Math.round((invoice.subtotalCents - invoice.discountCents) * rate);
  }
}

class CalculateTotal {
  execute(invoice: InvoiceRecord): void {
    invoice.totalCents = invoice.subtotalCents - invoice.discountCents + invoice.taxCents;
  }
}

class IssueInvoice {
  execute(invoice: InvoiceRecord): void {
    invoice.status = "issued";
  }
}

// The "main program": the real design lives in this sequence.
export class BillingProcessor {
  private readonly steps = [
    new CalculateSubtotal(),
    new ApplyDiscounts(),
    new CalculateTax(),
    new CalculateTotal(),
    new IssueInvoice(),
  ];

  run(invoice: InvoiceRecord): InvoiceRecord {
    for (const step of this.steps) step.execute(invoice);
    return invoice;
  }
}
```

يبدو الكود مرتبًا، وكل صنف صغير. وتظهر المشكلات حين تغيّره:

- يضيف أحدهم رصيدًا منتصف الدورة بضبط `invoice.discountCents` في خطوة `ApplyCredits` جديدة موضوعة بعد `CalculateTax`. فتُحسب الضريبة الآن على أساس خاطئ، ولا شيء يشتكي.
- يضيف المنتج نوع عملاء رابعًا، «التعليم». يجب أن تتغير عبارتا `switch` في ملفين، ولا يساعد المترجم إلا إن تذكّر أحدهم إضافة فحوص الشمولية.
- يستطيع أي كود ضبط `status = "issued"` على فاتورة لم يُحسب إجماليها قط، أو تحرير البنود بعد الإصدار.
- يبني كل اختبار `InvoiceRecord` كاملًا بتسعة حقول، حتى لفحص قاعدة خصم واحدة.

## الحل بعد إعادة الهيكلة

الإصلاح إيجاد مفاهيم المجال المختبئة في البيانات ونقل السلوك إليها. يقترح Brown وآخرون إعادة بناء التصميم من المتطلبات حين يكون الكود قد تدهور كثيرًا، لكن عمليًا تعيد الهيكلة عادةً تدريجيًا: حدد الأسماء، وأعطِ كلًّا منها الخطوات التي تقرأ بياناته وتكتبها، ودع المنسّق ينكمش. وتمييز Martin Fowler بين [نص المعاملة](../نص-المعاملة/) و[نموذج النطاق](../نموذج-النطاق/) دليل مفيد هنا. نص المعاملة إجراء مشروع صادق؛ والنمط المضاد نص معاملة مقسّم عبر كائنات مزيفة كثيرة.

```typescript
type Money = number; // cents

interface InvoiceLine {
  readonly description: string;
  readonly quantity: number;
  readonly unitPriceCents: Money;
}

// Customer variation becomes polymorphism instead of switches.
interface BillingProfile {
  discountOn(subtotal: Money): Money;
  taxOn(taxableAmount: Money, country: string): Money;
}

const VAT_RATES: Readonly<Record<string, number>> = { DE: 0.19, FR: 0.2, NL: 0.21 };

export const individual: BillingProfile = {
  discountOn: () => 0,
  taxOn: (amount, country) => Math.round(amount * (VAT_RATES[country] ?? 0)),
};

export const business: BillingProfile = {
  discountOn: (subtotal) => (subtotal > 100_000 ? 5_000 : 0),
  taxOn: () => 0, // reverse charge
};

export const nonprofit: BillingProfile = {
  discountOn: (subtotal) => Math.round(subtotal * 0.2),
  taxOn: () => 0,
};

export class Invoice {
  private readonly lines: InvoiceLine[] = [];
  private credits: Money = 0;
  private issued = false;

  constructor(
    readonly customerId: string,
    private readonly profile: BillingProfile,
    private readonly country: string,
  ) {}

  addLine(line: InvoiceLine): void {
    this.assertDraft();
    if (line.quantity <= 0) throw new Error("Quantity must be positive");
    this.lines.push(line);
  }

  applyCredit(amount: Money): void {
    this.assertDraft();
    this.credits += amount;
  }

  get subtotal(): Money {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  get discount(): Money {
    return this.profile.discountOn(this.subtotal) + this.credits;
  }

  get tax(): Money {
    return this.profile.taxOn(Math.max(0, this.subtotal - this.discount), this.country);
  }

  get total(): Money {
    return Math.max(0, this.subtotal - this.discount + this.tax);
  }

  issue(): void {
    this.assertDraft();
    if (this.lines.length === 0) throw new Error("Cannot issue an empty invoice");
    this.issued = true;
  }

  get isIssued(): boolean {
    return this.issued;
  }

  private assertDraft(): void {
    if (this.issued) throw new Error("Invoice already issued");
  }
}

// Usage: the application service only coordinates; the rules live in the model.
const invoice = new Invoice("cus_4821", individual, "DE");
invoice.addLine({ description: "Pro plan, March", quantity: 1, unitPriceCents: 4_900 });
invoice.applyCredit(900);
invoice.issue();
console.log(invoice.total); // 4_000 net + 19% VAT = 4_760
```

لاحظ ما تغيّر. الإجماليات مشتقة، فلا يمكن أن تنحرف عن البنود. وتُطبَّق الأرصدة قبل الضريبة بالبناء، لأن `tax` تقرأ `discount`. والفاتورة الصادرة ترفض التعديلات. وإضافة ملف «التعليم» كائن جديد واحد، ولا شيء آخر يتغير. والمستدعون [يخبرون الفاتورة بما تفعل بدلًا من طلب بياناتها](../أخبر-ولا-تسأل/).

تسلسل عملي لقاعدة كود حقيقية:

1. **اسرد الأسماء** التي تظهر في معاملات أصناف الأفعال وحقولها. وكل عنقود حقول متكرر كائن مرشح.
2. **انقل أنقى خطوة أولًا**، عادةً حسابًا، إلى الكائن الذي يملك البيانات التي تقرؤها، باستخدام [نقل دالة](../نقل-دالة/).
3. **اجعل الحقول خاصة** حالما لا تكتبها خطوة خارجية، واستبدل بالضوابط طرقًا كاشفة للنية.
4. **استبدل بتبديلات رموز الأنواع تعددَ الأشكال** (انظر [الاستراتيجية](../الاستراتيجية/)) حالما تصبح التنويعة مرئية في مكان واحد.
5. **احذف أصناف الخطوات الفارغة** ودع المنسّق يستدعي المجال مباشرة.

تجنّب المبالغة في التصحيح إلى [كائن الإله](../كائن-الإله/). الهدف عدة كائنات متماسكة، يملك كلٌّ منها بياناته وقواعده، لا كائن واحد يمتص كل خطوة سابقة.

## متى تستخدمه

البنية الإجرائية ليست خطيئة. إنها الخيار الصحيح في عدة مواقف، ما دمت صادقًا بشأنها:

- **مشكلات إجرائية حقًا.** خطوط البيانات، والمهام الدفعية، وعمليات [الاستخراج والتحويل والتحميل](https://en.wikipedia.org/wiki/Extract,_transform,_load)، والمترجمات تسلسلات تحويلات بطبيعتها. انمذجها دوالَّ أو [الأنابيب والمرشحات](../الأنابيب-والمرشحات/) بدلًا من فرض الكائنات عليها.
- **منطق عمل بسيط.** حين تكون كل عملية سكربتًا قصيرًا بقليل من منطق القواعد المشترك، يكون [نص المعاملة](../نص-المعاملة/) أبسط من نموذج المجال، ويوصي به Fowler لتلك الحالة بالضبط.
- **أسلوب البرمجة الوظيفية.** الدوال النقية فوق أنواع بيانات غير قابلة للتغيير تصميم متعمد، لا هذا النمط المضاد. والفرق أن التصميم الوظيفي يستخدم الأنواع لجعل الحالات غير المشروعة غير قابلة للتمثيل، بينما يستخدم النمط المضاد سجلات مشتركة قابلة للتغيير.
- **خدمات تطبيق رقيقة.** معالج أوامر يحمّل تجميعًا، ويستدعي طريقة واحدة، ويحفظه منسّق، وتلك مهمته. ويبدأ النمط المضاد حين يحمل المعالج أيضًا قواعد العمل.

## متى لا تستخدمه

- **حين يكون للمجال قواعد وثوابت غنية.** للفوترة، والتأمين، والجدولة، والمخزون قواعد يجب أن تصح دائمًا. ضعها في كائنات تستطيع فرضها.
- **حين ينتشر التنويع حسب النوع.** إن كانت عدة أصناف خطوات تبدّل على رمز النوع نفسه، فسيوفر عليك تعدد الأشكال تحريرها كلها لكل حالة جديدة.
- **حين تتشارك تدفقات كثيرة البيانات نفسها.** حالما تقرأ ثلاث عمليات أو أربع السجل نفسه وتعدّله، يجب أن تكون الملكية واضحة وإلا جاءت الأخطاء من الترتيب.
- **حين تدفع أصلًا ضريبة التوجه الكائني.** إن كانت قاعدة الكود فيها حقن اعتماديات، وواجهات، ومحاكيات في كل مكان، فإما أن تحصل على فوائد الكائنات أو تسقط المراسم وتكتب دوالَّ صادقة.

## أنماط ذات صلة

- [نموذج النطاق الهزيل](../نموذج-النطاق-الهزيل/): جانب البيانات من المشكلة نفسها؛ والتفكيك الوظيفي جانب السلوك.
- [كائن الإله](../كائن-الإله/): كثيرًا ما ينمو المنسّق في تصميم مفكك إلى واحد، وإعادة هيكلة كائن إله بشكل سيئ قد تنتج أصناف أفعال.
- [الروح الشريرة](../الروح-الشريرة/): أصناف الخطوات قصيرة العمر التي لا تفعل إلا تمرير البيانات أرواح شريرة.
- [نص المعاملة](../نص-المعاملة/): البديل الصادق ذو الإجراء الواحد حين يكون المنطق بسيطًا.
- [نموذج النطاق](../نموذج-النطاق/): التصميم المستهدف حين لا يكون المنطق بسيطًا.
- [خبير المعلومات](../خبير-المعلومات/): مبدأ GRASP (أنماط برمجيات إسناد المسؤوليات العامة) الذي يقرر أين يذهب كل سلوك.
- [أخبر ولا تسأل](../أخبر-ولا-تسأل/): الأسلوب الذي يمنع المستدعين من سحب البيانات للحساب عليها.
- [مبدأ المسؤولية الواحدة](../مبدأ-المسؤولية-الواحدة/): كثيرًا ما يُساء فهمه «طريقة واحدة لكل صنف»، وهو ما يشجع هذا النمط المضاد.

## المراجع وقراءات إضافية

- William J. Brown وRaphael C. Malveau وHays W. «Skip» McCormick III وThomas J. Mowbray، *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*، Wiley، 1998. المدخل الأصلي في الفهرس لـFunctional Decomposition.
- David L. Parnas، «On the Criteria To Be Used in Decomposing Systems into Modules»، *Communications of the ACM* 15(12)، 1972. يبيّن لماذا ينتج التفكيك حسب خطوات المعالجة وحدات أسوأ من التفكيك حسب قرارات التصميم. <https://doi.org/10.1145/361598.361623>
- Bertrand Meyer، *Object-Oriented Software Construction*، الطبعة الثانية، Prentice Hall، 1997. نقد مطوّل للتصميم الوظيفي من الأعلى إلى الأسفل أساسًا لبنية البرمجيات.
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. يعرّف Transaction Script وDomain Model ومتى تختار كلًّا منهما. <https://martinfowler.com/eaaCatalog/>
- Martin Fowler، «AnemicDomainModel»، martinfowler.com، 2003. <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. إعادتا الهيكلة Move Function وReplace Conditional with Polymorphism المستخدمتان أعلاه. <https://refactoring.com/>
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. كيف تجد كائنات المجال التي ينبغي أن تملك السلوك.
- Craig Larman، *Applying UML and Patterns*، الطبعة الثالثة، Prentice Hall، 2004. مبادئ GRASP، ومنها Information Expert.
- Wikipedia، «Functional decomposition». <https://en.wikipedia.org/wiki/Functional_decomposition>
