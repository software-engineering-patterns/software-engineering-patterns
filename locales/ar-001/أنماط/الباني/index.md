---
title: الباني
slug: الباني
category: object-oriented-design
kind: pattern
summary: افصل الإنشاء التدريجي لكائن معقد عن تمثيله النهائي، حتى تنتج الخطوات نفسها نتائج صالحة، وغالبًا غير قابلة للتغيير.
aliases:
  - الباني
  - Builder
tags:
  - gof
  - creational
  - immutability
  - fluent-api
related:
  - المصنع-المجرد
  - طريقة-المصنع
  - الواجهة-الانسيابية
  - الكائن-غير-القابل-للتغيير
  - المركّب
  - إدخال-كائن-معاملات
  - قائمة-المعاملات-الطويلة
  - حالة-النوع
---
# الباني

## ملخص

ينقل الباني إنشاء كائن معقد إلى كائن منفصل يجمع الأجزاء خطوة بخطوة وينتج النتيجة في النهاية. لا يضبط المستدعون إلا ما يحتاجونه، بترتيب مقروء، ويتحقق الباني من صلاحية الكل قبل أن يسلّمه. ويمكن لخطوات الإنشاء نفسها أن تقود بُناةً مختلفين لإنتاج تمثيلات مختلفة للشيء نفسه.

## الغرض

فصل إنشاء كائن معقد عن تمثيله بحيث تتمكن عملية الإنشاء نفسها من إنشاء تمثيلات مختلفة. هذه صياغة كتاب [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns). وفي الشيفرة اليومية صار غرض ثانٍ شائعًا بالقدر نفسه: بناء كائن له أجزاء اختيارية كثيرة دون مُنشئ لا يستطيع أحد قراءته، ودون كشف كائن نصف مبني.

## المشكلة

أنت تكتب وحدة الفوترة لنشاط تجاري قائم على الاشتراكات. للفاتورة عميل، وعملة، وتاريخ إصدار، وتاريخ استحقاق مشتق من شروط الدفع، وبند واحد أو أكثر، وخصومات اختيارية، ورقم أمر شراء اختياري، وإعدادات ضريبية، وملاحظات. وبعض الحقول يعتمد على غيره: تاريخ الاستحقاق يأتي من تاريخ الإصدار والشروط، والخصم لا يجوز أن يتجاوز المجموع الفرعي، وكل بند يجب أن يستخدم عملة الفاتورة.

المحاولة الأولى مُنشئ:

```typescript
const invoice = new Invoice("cus_88", "USD", new Date(), 30, lines, undefined, 0.0725, undefined, "Thanks!", true);
```

لا يستطيع أحد أن يعرف ماذا تعني `30` أو `0.0725` أو `true` دون فتح الصنف. ويُترجَم تبديل رقمين دون أي خطأ. وإضافة حقل تعني لمس كل موضع استدعاء. هذه رائحة [قائمة المعاملات الطويلة](../قائمة-المعاملات-الطويلة/)، والحل الالتفافي المعتاد لها في شيفرة Java القديمة، أي «المُنشئ التلسكوبي» (سلسلة من التحميلات الزائدة بمعاملات تتزايد)، لا يفعل سوى إخفائها.

المحاولة الثانية تجعل كل شيء قابلًا للتغيير وتستخدم دوال التعيين. والآن يمكن أن توجد فاتورة بلا بنود، أو بتاريخ استحقاق يسبق تاريخ إصدارها، أو بعملة تتغير بعد إضافة البنود. وعلى كل مستهلك أن يتحقق من الصلاحية من جديد، وقد تتسرب فاتورة نصف مهيأة إلى مولّد ملفات PDF إن نسي أحدهم دالة تعيين.

ثم يطلب قسم المالية عرض بيانات الفاتورة نفسها ملفَّ PDF، ومستندَ XML للفوترة الإلكترونية لبوابة حكومية، وملخصًا نصيًا عاديًا في بريد إلكتروني. الشيفرة التي تمر على الفاتورة وتُخرج الترويسات والبنود والمجاميع هي نفسها في كل مرة؛ ولا يختلف سوى تنسيق المخرجات.

## السياق والقوى المؤثرة

- **أجزاء كثيرة، أغلبها اختياري.** المُنشئ ذو الوسائط الموضعية الاثنتي عشرة غير مقروء وهش.
- **ينبغي أن يكون الكائن النهائي صالحًا، ويُفضَّل أن يكون غير قابل للتغيير.** تريد أن تُفحص الثوابت مرة واحدة، عند الإنشاء، لا عند كل استخدام.
- **للإنشاء ترتيب أو قواعد.** بعض الأجزاء يعتمد على غيره، وبعض التركيبات غير مشروع.
- **يمكن لخطوات التجميع نفسها أن تستهدف مخرجات مختلفة.** يمكن بناء مستند وبريد إلكتروني وملف بيانات كلها بالمرور نفسه على البيانات.
- **قابلية القراءة في موضع الاستدعاء مهمة.** تُقرأ شيفرة الإنشاء أكثر بكثير مما تُكتب، وكثيرًا ما يكون ذلك في الاختبارات.
- **للأنواع الإضافية كلفة.** الباني يضاعف مساحة السطح للصنف الذي يبنيه.

## الحل

أنشئ كائن باني يجمع الأجزاء عبر طرق مسمّاة ويكشف طريقة نهائية `build()` (أو `getResult()`). تتحقق `build()` من الحالة المتراكمة وتعيد المنتج النهائي، وعادةً ما يكون [كائنًا غير قابل للتغيير](https://en.wikipedia.org/wiki/Immutable_object). ويمكن حينها أن يكون مُنشئ المنتج خاصًا أو أن يأخذ سجلًا واحدًا سبق التحقق منه.

المشاركون وفق GoF هم:

- **الباني**: الواجهة التي تصرّح بخطوات الإنشاء، مثل `addHeader` و`addLine` و`addTotals`.
- **البُناة الملموسون**: يطبّقون الخطوات لتمثيل واحد ويكشفون النتيجة، مثل `TextStatementBuilder` و`HtmlStatementBuilder`.
- **الموجِّه**: اختياري؛ يعرف ترتيب الخطوات ويقود أي باني خلالها.
- **المنتج**: الكائن الذي يُبنى.

الشكل الحديث الأكثر شيوعًا، الذي نشره كتاب *Effective Java* لجوشوا بلوك (Joshua Bloch)، يستغني عن الموجِّه وعن واجهة الباني. هناك باني واحد لكل منتج، وتعيد طرقه `this` فتتسلسل الاستدعاءات في [الواجهة الانسيابية](../الواجهة-الانسيابية/)، و`build()` هي البوابة الوحيدة التي يجري فيها التحقق. ويشترك الشكلان في الفكرة الجوهرية: الإنشاء مسؤولية قائمة بذاتها، منفصلة عن المنتج.

## البنية

```mermaid
classDiagram
    class StatementDirector {
        +render(invoice, builder)
    }
    class StatementBuilder {
        <<interface>>
        +header(invoice)
        +line(item)
        +totals(invoice)
        +result() string
    }
    class TextStatementBuilder
    class HtmlStatementBuilder
    class InvoiceBuilder {
        +forCustomer(id) InvoiceBuilder
        +addLine(line) InvoiceBuilder
        +dueInDays(n) InvoiceBuilder
        +build() Invoice
    }
    class Invoice {
        <<immutable>>
    }
    StatementDirector --> StatementBuilder : drives
    StatementBuilder <|.. TextStatementBuilder
    StatementBuilder <|.. HtmlStatementBuilder
    InvoiceBuilder ..> Invoice : creates
```

يعرض المخطط الشكلين كليهما. على اليمين، يجمع `InvoiceBuilder` الأجزاء ولا ينشئ `Invoice` غير قابلة للتغيير إلا حين تنجح `build()`. وعلى اليسار، يعرف الموجِّه ترتيب الكشف (الترويسة، ثم كل بند، ثم المجاميع) ويقود أي `StatementBuilder` يُعطى له؛ ويحوّل كل باني ملموس الخطوات نفسها إلى تمثيل مختلف.

## مثال

أولًا الشكل الانسيابي. المنتج قيمة مجمّدة مُنشئها خاص، فلا سبيل إلى الحصول عليها إلا عبر الباني.

```typescript
type Currency = "USD" | "EUR" | "GBP";

interface InvoiceLine { readonly sku: string; readonly description: string; readonly quantity: number; readonly unitPriceCents: number }

class Invoice {
  private constructor(
    readonly customerId: string,
    readonly currency: Currency,
    readonly issuedOn: Date,
    readonly dueOn: Date,
    readonly lines: readonly InvoiceLine[],
    readonly discountCents: number,
    readonly taxRate: number,
    readonly purchaseOrder: string | undefined,
  ) {
    Object.freeze(this);
  }

  get subtotalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }
  get totalCents(): number {
    const taxable = this.subtotalCents - this.discountCents;
    return taxable + Math.round(taxable * this.taxRate);
  }

  static builder(customerId: string, currency: Currency): InvoiceBuilder {
    return new InvoiceBuilder(customerId, currency);
  }

  /** @internal Only InvoiceBuilder calls this. */
  static fromBuilder(b: Omit<Invoice, "subtotalCents" | "totalCents">): Invoice {
    return new Invoice(b.customerId, b.currency, b.issuedOn, b.dueOn, b.lines, b.discountCents, b.taxRate, b.purchaseOrder);
  }
}

class InvoiceBuilder {
  private issuedOn = new Date();
  private termsDays = 30;
  private readonly lines: InvoiceLine[] = [];
  private discountCents = 0;
  private taxRate = 0;
  private purchaseOrder: string | undefined;

  constructor(private readonly customerId: string, private readonly currency: Currency) {}

  issuedAt(date: Date): this { this.issuedOn = date; return this; }
  dueInDays(days: number): this { this.termsDays = days; return this; }
  withTaxRate(rate: number): this { this.taxRate = rate; return this; }
  withPurchaseOrder(po: string): this { this.purchaseOrder = po; return this; }
  withDiscount(cents: number): this { this.discountCents = cents; return this; }

  addLine(sku: string, description: string, quantity: number, unitPriceCents: number): this {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new RangeError(`Invalid quantity for ${sku}: ${quantity}`);
    this.lines.push(Object.freeze({ sku, description, quantity, unitPriceCents }));
    return this;
  }

  build(): Invoice {
    if (this.lines.length === 0) throw new Error("An invoice needs at least one line");
    const subtotal = this.lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
    if (this.discountCents < 0 || this.discountCents > subtotal) throw new RangeError("Discount must be between 0 and the subtotal");
    if (this.taxRate < 0 || this.taxRate > 0.5) throw new RangeError(`Implausible tax rate: ${this.taxRate}`);

    const dueOn = new Date(this.issuedOn);
    dueOn.setUTCDate(dueOn.getUTCDate() + this.termsDays);

    return Invoice.fromBuilder({
      customerId: this.customerId,
      currency: this.currency,
      issuedOn: new Date(this.issuedOn),
      dueOn,
      lines: [...this.lines],
      discountCents: this.discountCents,
      taxRate: this.taxRate,
      purchaseOrder: this.purchaseOrder,
    });
  }
}
```

يُقرأ موضع الاستدعاء كأنه وصف للفاتورة، وكل وسيطة موسومة بالطريقة التي تمر عبرها:

```typescript
const invoice = Invoice.builder("cus_88", "USD")
  .issuedAt(new Date("2026-03-01T00:00:00Z"))
  .dueInDays(15)
  .addLine("PLAN-PRO", "Pro plan, March", 1, 4_900)
  .addLine("SEAT", "Additional seats", 3, 1_200)
  .withDiscount(500)
  .withTaxRate(0.08)
  .withPurchaseOrder("PO-7731")
  .build();

console.log(invoice.dueOn.toISOString().slice(0, 10), invoice.totalCents); // 2026-03-16 8640
```

شيفرة الاختبار هي الأكثر استفادة. فباني بيانات الاختبار ذو القيم الافتراضية المعقولة يتيح لكل اختبار أن يذكر ما يهمه فقط: `anInvoice().withDiscount(10_000).build()` تُقرأ «فاتورة خصمها كبير جدًا»، وتفشل في `build()` برسالة واضحة.

والآن شكل GoF، لمتطلب «التمثيلات المختلفة». يملك الموجِّه ترتيب الخطوات؛ ويملك كل باني تنسيقًا.

```typescript
interface StatementBuilder {
  header(invoice: Invoice): void;
  line(line: InvoiceLine, currency: Currency): void;
  totals(invoice: Invoice): void;
  result(): string;
}

const money = (cents: number, currency: Currency) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);

class TextStatementBuilder implements StatementBuilder {
  private readonly out: string[] = [];
  header(inv: Invoice) { this.out.push(`Invoice for ${inv.customerId}, due ${inv.dueOn.toDateString()}`); }
  line(l: InvoiceLine, c: Currency) { this.out.push(`  ${l.quantity} x ${l.description.padEnd(24)} ${money(l.quantity * l.unitPriceCents, c)}`); }
  totals(inv: Invoice) { this.out.push(`Total: ${money(inv.totalCents, inv.currency)}`); }
  result() { return this.out.join("\n"); }
}

class HtmlStatementBuilder implements StatementBuilder {
  private readonly rows: string[] = [];
  private head = "";
  private foot = "";
  private static esc(s: string) { return s.replace(/[&<>"]/g, (ch) => `&#${ch.charCodeAt(0)};`); }
  header(inv: Invoice) { this.head = `<h1>Invoice for ${HtmlStatementBuilder.esc(inv.customerId)}</h1>`; }
  line(l: InvoiceLine, c: Currency) {
    this.rows.push(`<tr><td>${l.quantity}</td><td>${HtmlStatementBuilder.esc(l.description)}</td><td>${money(l.quantity * l.unitPriceCents, c)}</td></tr>`);
  }
  totals(inv: Invoice) { this.foot = `<p><strong>Total: ${money(inv.totalCents, inv.currency)}</strong></p>`; }
  result() { return `${this.head}<table>${this.rows.join("")}</table>${this.foot}`; }
}

function renderStatement(invoice: Invoice, builder: StatementBuilder): string {
  builder.header(invoice);
  for (const l of invoice.lines) builder.line(l, invoice.currency);
  builder.totals(invoice);
  return builder.result();
}

const emailBody = renderStatement(invoice, new TextStatementBuilder());
const portalHtml = renderStatement(invoice, new HtmlStatementBuilder());
```

إضافة تنسيق XML للفوترة الإلكترونية تعني بانيًا جديدًا واحدًا. ويبقى المرور على الفاتورة، الذي ينمو في الأنظمة الحقيقية ليشمل أقسامًا للضرائب والخصومات وتعليمات الدفع، في مكان واحد.

## متى تستخدمه

- حين يكون للكائن حقول اختيارية كثيرة، أو حقول عدة من النوع نفسه يسهل تبديلها خطأً.
- حين ينبغي أن يكون الكائن النهائي غير قابل للتغيير، وتريد التحقق من القواعد العابرة للحقول مرة واحدة، قبل أن يوجد.
- حين يجري الإنشاء على مراحل، ربما موزعة على عدة دوال أو مدفوعة بمدخلات محللة، ويجب ألا يتسرب كائن نصف مبني.
- حين يجب أن تنتج عملية التجميع نفسها عدة تمثيلات (نص، HTML، XML، شجرة صياغة، سلسلة SQL).
- حين تبني تجهيزات اختبار ذات قيم افتراضية كثيرة وتريد أن يغيّر كل اختبار ما يخصه فقط.
- حين تبني شجرة، مثل [المركّب](../المركّب/) من عناصر القوائم أو استعلامًا، حيث تعكس استدعاءات الباني المتداخلة البنية.

## متى لا تستخدمه

- حين يكون للكائن ثلاثة أو أربعة حقول إلزامية ولا حقول اختيارية. فالمُنشئ أو دالة المصنع أقصر وبالوضوح نفسه.
- حين تحل الكائنات الحرفية في TypeScript مشكلتك أصلًا. فكائن خيارات واحد بخصائص مسمّاة ومحددة الأنواع (انظر [إدخال كائن معاملات](../إدخال-كائن-معاملات/)) يمنح مواضع استدعاء مقروءة دون صنف ثانٍ، ويظل المُنشئ قادرًا على التحقق.
- حين يكون الكائن سجل بيانات بسيطًا بلا ثوابت. فالباني يضيف مراسم بلا مكسب في الأمان.
- حين تحتاج إلى الاختيار بين عائلات من المنتجات لا إلى تجميع منتج واحد. فذلك هو [المصنع المجرد](../المصنع-المجرد/).
- حين لا يفعل الباني سوى تغليف دوال تعيين على كائن قابل للتغيير. فذلك في أحسن الأحوال [الواجهة الانسيابية](../الواجهة-الانسيابية/)، ولا يمنح أيًّا من فوائد التحقق.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| مواضع استدعاء مقروءة؛ كل قيمة مسمّاة | صنف ثانٍ يجب كتابته وإبقاؤه متزامنًا مع المنتج |
| يجري التحقق مرة واحدة في `build()`، فالمنتجات صالحة دائمًا | كثيرًا ما تُكتشف الحقول الإلزامية الناقصة وقت التشغيل لا وقت الترجمة |
| يمكن أن تكون المنتجات غير قابلة للتغيير دون مُنشئات ضخمة | البُناة قابلون للتغيير، وعادةً لا تصح مشاركتهم بين الخيوط أو الطلبات |
| يمكن للخطوات نفسها أن تنتج تمثيلات مختلفة | شكل الموجِّه مع واجهة الباني يضيف لاتوجيهًا للمخرجات البسيطة |
| ممتاز لبيانات الاختبار ذات القيم الافتراضية | يسهل الإفراط في استخدامه لكائنات يصفها كائن حرفي |

التوتر المحوري بين الأمان والمراسم. يحوّل الباني الإنشاء إلى عملية محروسة ومقروءة، ويُبقي المنتج غير قابل للتغيير وصالحًا، مقابل تكرار شكل المنتج في صنف آخر. وفي TypeScript، حيث كائنات الخيارات المسمّاة رخيصة ومفحوصة الأنواع، يكون معيار اللجوء إلى الباني أعلى منه في Java: استخدمه حين يكون للإنشاء قواعد حقيقية أو مراحل حقيقية أو مخرجات متعددة، لا لمجرد كثرة الحقول.

## ملاحظات التنفيذ

- **الحقول الإلزامية تذهب إلى مُنشئ الباني.** لا يمكن استدعاء `Invoice.builder(customerId, currency)` دونها، فيلتقط المترجم ما كانت `build()` ستلتقطه لولا ذلك.
- **بُناة حالة النوع.** لضمانات أشد، رمّز التقدم في الأنواع بحيث لا توجد `build()` إلا بعد تنفيذ الخطوات الإلزامية. هذا هو نمط [حالة النوع](../حالة-النوع/)؛ وهو قوي وأصعب قراءةً في الوقت نفسه، فادّخره لواجهات برمجة التطبيقات العامة.
- **انسخ عند البناء.** انسخ المصفوفات والتواريخ إلى المنتج، كما يفعل المثال. وإلا فقد تُغيّر استدعاءات لاحقة على الباني كائنًا سبق أن سلّمته.
- **قرّر هل الباني قابل لإعادة الاستخدام.** إما أن تعيد ضبطه في `build()`، أو توثّق أنه يستطيع بناء منتجات كثيرة، أو ترمي استثناءً عند الاستدعاء الثاني. فالمشاركة الصامتة للمصفوفات الداخلية هي الخطأ الكلاسيكي.
- **أعِد `this` بنوع `this` متعدد الأشكال** حتى تحتفظ الأصناف الفرعية للباني بطرقها الخاصة في السلسلة.
- **تجنّب «بُناة الإله».** إذا كان لباني واحد أربعون طريقة، فالمنتج على الأرجح يفعل أكثر مما ينبغي؛ ففكّر في تقسيمه بـ[استخراج صنف](../استخراج-صنف/).
- **الموجِّه اختياري.** استخدمه حين تشترك مخرجات عدة في مرور غير بسيط؛ وإلا فدع المستدعين يقودون الباني مباشرة.

## استخدامات معروفة

- يجمّع `StringBuilder` في Java و`StringBuilder` في .NET سلسلة نصية غير قابلة للتغيير من أجزاء كثيرة مُلحقة.
- يبني `java.net.http.HttpRequest.newBuilder()` في Java طلبات HTTP غير قابلة للتغيير؛ وتولّد Protocol Buffers بانيًا لكل نوع رسالة في Java.
- يولّد التعليق التوضيحي `@Builder` في Project Lombok بُناة على طريقة بلوك لأصناف Java.
- تجمّع بُناة الاستعلامات مثل Knex.js وjOOQ جمل SQL خطوة بخطوة وتعرضها بلهجات قواعد بيانات مختلفة.
- المثال المحفّز في كتاب Design Patterns هو قارئ RTF يعمل موجِّهًا، يقود محوّلات تنتج نصًا عاديًا أو TeX أو عنصر نص قابلًا للتحرير.

## أنماط ذات صلة

- [المصنع المجرد](../المصنع-المجرد/): يعيد منتجات جاهزة من عائلة في استدعاء واحد؛ أما الباني فيجمّع منتجًا واحدًا عبر استدعاءات عدة.
- [طريقة المصنع](../طريقة-المصنع/): خطوة إنشاء واحدة يختارها صنف فرعي؛ وقد يستدعي الباني طرق مصنع لأجزائه.
- [الواجهة الانسيابية](../الواجهة-الانسيابية/): الأسلوب المتسلسل الذي يستخدمه أغلب البُناة؛ والانسيابية أسلوب، بينما يتعلق الباني بفصل الإنشاء.
- [الكائن غير القابل للتغيير](../الكائن-غير-القابل-للتغيير/): المنتج المعتاد للباني، الذي يكون قابلًا للتغيير حتى لا يضطر المنتج إلى ذلك.
- [المركّب](../المركّب/): البُناة طريقة شائعة لتجميع الأشجار المركّبة.
- [إدخال كائن معاملات](../إدخال-كائن-معاملات/): البديل الأخف حين لا تحتاج إلا إلى وسائط مسمّاة.
- [قائمة المعاملات الطويلة](../قائمة-المعاملات-الطويلة/): الرائحة التي تدفع إلى الباني في أغلب الأحيان.
- [حالة النوع](../حالة-النوع/): يجعل خطوات الباني مفحوصة الأنواع فلا يمكن بناء كائنات ناقصة.

## المراجع وقراءات إضافية

- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. المدخل الأصلي للباني في الفهرس.
- Joshua Bloch، *Effective Java*، الطبعة الثالثة، Addison-Wesley، 2018. البند 2، «Consider a builder when faced with many constructor parameters».
- Steve Freeman وNat Pryce، *Growing Object-Oriented Software, Guided by Tests*، Addison-Wesley، 2009. يعرض بُناة بيانات الاختبار عمليًا.
- Joshua Kerievsky، *Refactoring to Patterns*، Addison-Wesley، 2004. انظر «Encapsulate Composite with Builder».
- Martin Fowler، «FluentInterface»، 2005. <https://martinfowler.com/bliki/FluentInterface.html>
- Eric Freeman وElisabeth Robson، *Head First Design Patterns*، الطبعة الثانية، O'Reilly Media، 2020. يظهر الباني في ملحق الأنماط المتبقية.
- Refactoring.Guru، «Builder». <https://refactoring.guru/design-patterns/builder>
- ويكيبيديا، «Builder pattern». <https://en.wikipedia.org/wiki/Builder_pattern>
