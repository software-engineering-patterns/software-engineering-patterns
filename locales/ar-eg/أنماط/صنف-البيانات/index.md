---
title: صنف البيانات
slug: صنف-البيانات
category: code-smells
kind: code-smell
summary: صنف يحمل حقولًا ودوال وصول لكن بلا سلوك، بينما يعيش المنطق الذي يعمل على بياناته في أصناف أخرى تتلاعب بها بالتفصيل.
aliases:
  - صنف البيانات
  - حامل البيانات الأبكم
  - Data Class
  - Dumb Data Holder
tags:
  - encapsulation
  - domain-modeling
  - refactoring
  - code-quality
related:
  - نموذج-النطاق-الهزيل
  - حسد-الميزات
  - التداول-من-الداخل
  - كائن-نقل-البيانات
  - كائن-القيمة
  - تغليف-السجل
  - إزالة-طريقة-التعيين
  - أخبر-ولا-تسأل
---
# صنف البيانات

## ملخص

لصنف البيانات حقول، ودوال قراءة، ودوال تعيين، ولا شيء آخر. وهذا وحده ليس جريمة. والرائحة ما يحيط به عادةً: تقرأ أصناف أخرى حقوله، وتتخذ القرارات، وتكتب النتائج عائدة، فتعيش القواعد عن البيانات في كل مكان عدا بجانب البيانات. ويصف Fowler وBeck هذه الأصناف في *Refactoring* بأنها حاملات بيانات بكماء تتلاعب بها أصناف أخرى بتفصيل مفرط على الأرجح. والإصلاح النظر إلى من يستخدم دوال القراءة والتعيين، ونقل ذلك السلوك إلى الصنف. والاستثناء المهم سجل غير قابل للتغيير عن قصد ينقل البيانات بين المراحل أو عبر حد، وهذا لا بأس به.

## الأعراض

- صنف أعضاؤه كلها حقول عامة، أو حقول خاصة بدالة قراءة ودالة تعيين لكلٍّ منها، ولا طرق تفعل أي شيء.
- لكل حقل دالة تعيين، بما فيها حقول ينبغي ألا تتغير أبدًا بعد الإنشاء (معرّف، أو تاريخ إنشاء، أو عملة طلب).
- خدمات، أو مديرون، أو دوال أدوات مسماة باسم الصنف (`InvoiceService`، `InvoiceUtils`) تحتوي المنطق المتعلق به.
- الحساب نفسه على بيانات الصنف (إجمالي، أو فحص تأخر، أو انتقال حالة) مكتوبًا في عدة مستدعين.
- مستدعون يعدّلون مجموعات الصنف مباشرة: `invoice.lines.push(...)`.
- حالات غير صالحة سهلة البلوغ، لأن لا شيء في الصنف يمنع مستدعيًا من تعيين `status = "paid"` مع `paidAt = null`.
- في جانب المستدعي، [حسد الميزات](../حسد-الميزات/): دوال تلمس حقول كائن آخر أكثر من حقولها.

## لماذا يضر

[التغليف](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) يتعلق بأكثر من إخفاء الحقول. إنه يتعلق بوضع القواعد لبعض البيانات بجانب تلك البيانات، حتى يوجد مكان واحد يفرضها. وصنف البيانات يتخلى عن ذلك المكان. فالقواعد ما زالت موجودة، لكنها منتشرة بين المستدعين، وكل مستدعٍ يفرض نسخته منها.

ويقود ذلك إلى ثلاث مشكلات متوقعة. **تنكسر الثوابت**: إن استطاع أي كود تعيين أي حقل، فعاجلًا أو آجلًا يعيّن كود ما تركيبة ينبغي أن تكون مستحيلة، ويظهر الخطأ بعيدًا عن مكان تسببه. **يتكرر المنطق**: ثلاث خدمات تحسب كلٌّ منها إجمالي فاتورة، وتنسى إحداها الخصم. **تنتشر التغييرات**: تغيير كيفية تخزين البيانات (يصبح نص `dueDate` كائن `Date`) يعني تعديل كل مستدعٍ بدلًا من صنف واحد.

ويُضعف صنف البيانات أيضًا مفردات كودك. `Invoice` تستطيع `recordPayment` وتجيب عن `isOverdue` تُقرأ مثل العمل. و`Invoice` بثماني دوال تعيين تُقرأ مثل صف قاعدة بيانات، وتهاجر لغة العمل إلى خدمات إجرائية حيث يصعب إيجادها.

## الأسباب

- **التصميم المبتدئ بقاعدة البيانات.** تُولَّد الأصناف من الجداول، أو تُكتب يدويًا لتعكسها، ويُضاف السلوك «في مكان آخر».
- **أطر عمل تريد أكياس خصائص.** تتطلب بعض أدوات الربط الكائني العلائقي والتسلسل مُنشئًا بلا وسائط ودوال تعيين عامة، وتأخذ الفرق ذلك نموذجًا لكل الأصناف.
- **معمارية طبقية مأخوذة حرفيًا.** «الكيانات تحمل البيانات؛ والخدمات تحمل المنطق» تصبح قاعدة لا مفاضلة، منتجةً [نموذج النطاق الهزيل](../نموذج-النطاق-الهزيل/).
- **صنف مستخرج إلى منتصف الطريق.** جمع أحدهم حقولًا مترابطة في صنف (خطوة أولى جيدة) وتوقف قبل نقل السلوك.
- **عادات وظيفية في تصميم كائني.** البيانات البسيطة مع الدوال أسلوب جيد، لكن خلطها بكائنات قابلة للتغيير يعطيك كلفة الاثنين.

## مثال

لدى نظام فوترة صنف `Invoice` يحمل البيانات، و`InvoiceService` يفعل كل شيء بها.

```typescript
export interface InvoiceLine { description: string; quantity: number; unitPriceCents: number }

export class Invoice {
  id = "";
  customerId = "";
  lines: InvoiceLine[] = [];
  taxRate = 0;
  status: "draft" | "issued" | "paid" | "void" = "draft";
  issuedAt: Date | null = null;
  dueAt: Date | null = null;
  paidAt: Date | null = null;
  amountPaidCents = 0;
}

export class InvoiceService {
  total(invoice: Invoice): number {
    const net = invoice.lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
    return Math.round(net * (1 + invoice.taxRate));
  }

  issue(invoice: Invoice, now: Date): void {
    invoice.status = "issued";
    invoice.issuedAt = now;
    invoice.dueAt = new Date(now.getTime() + 30 * 86_400_000);
  }

  recordPayment(invoice: Invoice, cents: number, now: Date): void {
    invoice.amountPaidCents += cents;
    if (invoice.amountPaidCents >= this.total(invoice)) {
      invoice.status = "paid";
      invoice.paidAt = now;
    }
  }
}

// Somewhere else, in the reminders job:
function isOverdue(invoice: Invoice, now: Date): boolean {
  return invoice.status === "issued" && invoice.dueAt !== null && invoice.dueAt < now;
}

// And in an admin endpoint:
function addLateFee(invoice: Invoice): void {
  invoice.lines.push({ description: "Late fee", quantity: 1, unitPriceCents: 2_500 });
}
```

لا شيء يمنع `addLateFee` من تغيير فاتورة دُفعت بالفعل، أو مستدعيًا من دفع مسودة، أو مهمة التذكيرات ولوحة المعلومات من الاختلاف حول معنى «متأخرة». وتثق `recordPayment` بأن `issue` استُدعيت أولًا. كل قاعدة عُرف.

نقل السلوك إلى الصنف بـ[نقل دالة](../نقل-دالة/)، وإخفاء الحقول بـ[تغليف السجل](../تغليف-السجل/) و[تغليف المجموعة](../تغليف-المجموعة/)، وإسقاط دوال التعيين بـ[إزالة طريقة التعيين](../إزالة-طريقة-التعيين/) يعطيك هذا:

```typescript
export interface InvoiceLine { readonly description: string; readonly quantity: number; readonly unitPriceCents: number }

type InvoiceStatus = "draft" | "issued" | "paid" | "void";

export class Invoice {
  readonly #lines: InvoiceLine[] = [];
  #status: InvoiceStatus = "draft";
  #dueAt: Date | null = null;
  #paidAt: Date | null = null;
  #amountPaidCents = 0;

  constructor(
    readonly id: string,
    readonly customerId: string,
    private readonly taxRate: number,
    private readonly paymentTermsDays = 30,
  ) {}

  get status(): InvoiceStatus { return this.#status; }
  get lines(): readonly InvoiceLine[] { return [...this.#lines]; }
  get paidAt(): Date | null { return this.#paidAt; }

  get totalCents(): number {
    const net = this.#lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
    return Math.round(net * (1 + this.taxRate));
  }

  get balanceCents(): number {
    return Math.max(0, this.totalCents - this.#amountPaidCents);
  }

  addLine(line: InvoiceLine): void {
    if (this.#status === "paid" || this.#status === "void") {
      throw new Error(`Cannot add lines to a ${this.#status} invoice`);
    }
    this.#lines.push(line);
  }

  issue(now: Date): void {
    if (this.#status !== "draft") throw new Error(`Invoice ${this.id} is already ${this.#status}`);
    if (this.#lines.length === 0) throw new Error("Cannot issue an empty invoice");
    this.#status = "issued";
    this.#dueAt = new Date(now.getTime() + this.paymentTermsDays * 86_400_000);
  }

  recordPayment(cents: number, now: Date): void {
    if (this.#status !== "issued") throw new Error(`Cannot pay a ${this.#status} invoice`);
    if (cents <= 0) throw new Error("Payment must be positive");
    this.#amountPaidCents += cents;
    if (this.balanceCents === 0) {
      this.#status = "paid";
      this.#paidAt = now;
    }
  }

  isOverdue(now: Date): boolean {
    return this.#status === "issued" && this.#dueAt !== null && this.#dueAt < now;
  }
}

// Usage
const invoice = new Invoice("INV-2026-0042", "cust-17", 0.2);
invoice.addLine({ description: "Consulting, March", quantity: 12, unitPriceCents: 15_000 });
invoice.issue(new Date("2026-04-01T00:00:00Z"));
if (invoice.isOverdue(new Date("2026-05-15T00:00:00Z"))) {
  invoice.addLine({ description: "Late fee", quantity: 1, unitPriceCents: 2_500 });
}
invoice.recordPayment(invoice.balanceCents, new Date("2026-05-16T00:00:00Z"));
console.log(invoice.status, invoice.paidAt?.toISOString());
```

أصبحت الحالات المستحيلة الآن مستحيلة: لا تستطيع دفع مسودة، ولا تغيير فاتورة مدفوعة، ولا الانتهاء بـ`status === "paid"` بلا `paidAt`. ولـ«متأخرة» تعريف واحد. وقد يظل `InvoiceService` موجودًا، لكن مهمته تنكمش إلى التنسيق: تحميل الفاتورة، واستدعاء إحدى طرقها، وحفظها، ونشر حدث.

لاحظ ما لم يُفعل. لم يحصل الصنف على طريقة `toPdf` أو `sendEmail`. فالعرض والتوصيل يتغيران لأسباب مختلفة عن قواعد الفوترة، فيبقيان في وحدات أخرى تقرأ الفاتورة عبر دوال قراءتها. وعلاج صنف البيانات لا يعني سحب كل دالة ذات صلة إليه؛ فذلك الطريق يقود إلى [الصنف الكبير](../الصنف-الكبير/).

## عمليات إعادة الهيكلة المفيدة

- [تغليف السجل](../تغليف-السجل/): استبدل بالحقول العامة دوال وصول حتى تتحكم في كيفية قراءة البيانات وكتابتها.
- [إزالة طريقة التعيين](../إزالة-طريقة-التعيين/): للحقول التي ينبغي ألا تتغير بعد البناء، احذف دالة التعيين وعيّنها في المُنشئ.
- [تغليف المجموعة](../تغليف-المجموعة/): أعد نسخًا أو عروضًا للقراءة فقط وأضف طرق `add` و`remove` تفرض القواعد.
- [نقل دالة](../نقل-دالة/): انقل المنطق من المستدعين الذين يستخدمون دوال القراءة والتعيين إلى الصنف.
- [استخراج دالة](../استخراج-دالة/): حين يتعلق جزء فقط من دالة المستدعي بالبيانات، استخرج ذلك الجزء أولًا، ثم انقله.
- [دمج الدوال في صنف](../دمج-الدوال-في-صنف/): حين تعمل عدة دوال حرة كلها على السجل نفسه، أعطها صنفًا مع ذلك السجل.

## متى تستخدمه

الصنف ذو البيانات فقط التصميم الصحيح حين:

- يكون [كائن نقل البيانات](../كائن-نقل-البيانات/) أو نوع حمولة واجهة برمجية مهمته عبور حد (شبكة، أو عملية، أو استمرارية) والتسلسل. والسلوك عليه سيسرّب منطق المجال إلى طبقة النقل.
- يكون نتيجة وسيطة غير قابلة للتغيير، مثل السجل الممرَّر بين مراحل حساب بعد [تقسيم المرحلة](../تقسيم-المرحلة/). ويسمي Fowler هذه الحالة المشروعة الرئيسية.
- يكون [كائن القيمة](../كائن-القيمة/) بلا سلوك ذي معنى يتجاوز المساواة، أو سجل إعداد يُقرأ مرة عند بدء التشغيل.
- يتبع الكود أسلوبًا وظيفيًا عن قصد: بيانات غير قابلة للتغيير مع دوال نقية عليها، بلا دوال تعيين في أي مكان. وما زالت القواعد تعيش في وحدة واحدة، فقط ليس على صنف.
- يكون نموذج قراءة أو صف تقرير لا يغذي إلا عرضًا.

## متى لا تستخدمه

انقل السلوك إلى الصنف حين:

- تكون حقوله قابلة للتغيير وتعدّلها عدة أصناف أخرى.
- تكون له ثوابت (انتقالات الحالة، والإجماليات، والنطاقات) يفرضها المستدعون حاليًا، أو يفشلون في فرضها.
- يظهر الحساب نفسه على بياناته في أكثر من مكان.
- يقع في مركز المجال (طلب، أو حساب، أو فاتورة)، حيث قواعد العمل هي مغزى الكود.

## أنماط ذات صلة

- [نموذج النطاق الهزيل](../نموذج-النطاق-الهزيل/): النمط المضاد المعماري الذي ينتج حين تكون معظم أصناف المجال أصناف بيانات ويعيش كل المنطق في الخدمات.
- [حسد الميزات](../حسد-الميزات/): الرائحة المرآة في جانب المستدعي؛ والدالة التي تظل تمد يدها إلى صنف بيانات تنتمي إليه عادةً.
- [التداول من الداخل](../التداول-من-الداخل/): حين يسري التلاعب بين الوحدات، كثيرًا ما تكون أصناف البيانات البضاعة المتداولة.
- [كائن نقل البيانات](../كائن-نقل-البيانات/): صنف بيانات فقط مشروع ومقصود عند حد.
- [كائن القيمة](../كائن-القيمة/): كائنات صغيرة غير قابلة للتغيير، كثيرًا متمركزة حول البيانات، لكن بمساواة بالقيمة وتحقق.
- [أخبر ولا تسأل](../أخبر-ولا-تسأل/): الإرشاد الذي يخبرك بإرسال أمر إلى الفاتورة بدلًا من قراءة حقولها والقرار نيابة عنها.
- [اجعل الحالات غير القانونية غير قابلة للتمثيل](../اجعل-الحالات-غير-القانونية-غير-قابلة-للتمثيل/): مكمّل على مستوى الأنواع للتغليف لمنع التركيبات غير الصالحة من الحقول.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018، الفصل 3، «Bad Smells in Code» (كُتب مع Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «AnemicDomainModel»، martinfowler.com، 2003. <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Martin Fowler، «TellDontAsk»، martinfowler.com، 2013. <https://martinfowler.com/bliki/TellDontAsk.html>
- Martin Fowler، كتالوج عمليات إعادة الهيكلة على الإنترنت، «Encapsulate Record». <https://refactoring.com/catalog/encapsulateRecord.html>
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003.
- Robert C. Martin، *Clean Code: A Handbook of Agile Software Craftsmanship*، Prentice Hall، 2008، الفصل 6، «Objects and Data Structures».
- William C. Wake، *Refactoring Workbook*، Addison-Wesley، 2003.
- Wikipedia، «Code smell». <https://en.wikipedia.org/wiki/Code_smell>
