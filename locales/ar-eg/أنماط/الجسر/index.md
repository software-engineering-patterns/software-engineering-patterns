---
title: الجسر
slug: الجسر
category: object-oriented-design
kind: pattern
summary: افصل التجريد عن تطبيقه في تسلسلين هرميين منفصلين من الأصناف يربطهما مرجع، حتى ينمو كل جانب دون أن يتضاعف الآخر.
aliases:
  - الجسر
  - المقبض والجسم
  - Bridge
  - Handle/Body
tags:
  - gof
  - structural
  - composition
  - decoupling
related:
  - المحوّل
  - الاستراتيجية
  - المصنع-المجرد
  - الانفجار-التوافقي
  - هرميات-الوراثة-المتوازية
  - التركيب-بدلًا-من-الوراثة
  - مبدأ-عكس-التبعية
  - جسر-المراسلة
---
# الجسر

## ملخص

يفصل الجسر ما يفعله الشيء لعملائه (التجريد) عن كيفية إنجازه على منصة أو تنسيق معيّن (التطبيق). يحصل كل جانب على تسلسله الهرمي، ويحمل التجريد مرجعًا إلى كائن تطبيق بدلًا من أن يرث منه. وحين يكون لديك بُعدان مستقلان للتغيير، يحوّل الجسر شبكة من M × N صنفًا فرعيًا إلى M + N صنفًا.

## أسماء أخرى

المقبض والجسم (Handle/Body). يذكره كتاب [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns) اسمًا بديلًا، مستعارًا من أساليب C++ لدى جيمس كوبلين (James Coplien). ويعرف مطوّرو C++ أيضًا شكلًا ضيقًا منه باسم «pimpl» (مؤشر إلى التطبيق)، وهو طريقة لإخفاء الأعضاء الخاصة للصنف خلف [مؤشر معتم](https://en.wikipedia.org/wiki/Opaque_pointer).

## الغرض

فك الارتباط بين التجريد وتطبيقه حتى يتغير الاثنان باستقلال. والكلمة المفتاحية هي *باستقلال*: تتوقع أن تضيف تجريدات جديدة وتطبيقات جديدة مع الوقت، ولا تريد أن تفرض كل إضافة في جانب إضافاتٍ في الجانب الآخر.

## المشكلة

ينتج مكتبك الخلفي تقارير: فواتير، وتنبيهات انخفاض المخزون، وملخصات المبيعات الشهرية. يريد العملاء الفواتير بصيغة HTML في المتصفح، ويريد فريق المحاسبة Markdown يلصقونه في موقع الويكي لديهم، ولا تعرض طرفية المستودع إلا نصًا عاديًا. استخدمت النسخة الأولى الوراثة: `InvoiceReport`، ثم `HtmlInvoiceReport` و`MarkdownInvoiceReport` صنفين فرعيين يعيدان تعريف طريقة كتابة العناوين والجداول.

نجح ذلك مع تقرير واحد. ومع ثلاثة تقارير وثلاثة تنسيقات يصبح لديك تسعة أصناف، وكل منها يخلط همّين: ما يجب أن يحتويه التقرير (البنود، والمجاميع، وحد «انخفاض المخزون») وكيف يُكتب العنوان أو الجدول في تنسيق معيّن. وإضافة تنسيق ملائم لـCSV تعني ثلاثة أصناف جديدة. وإضافة تقرير جديد تعني ثلاثة أصناف جديدة. وإصلاح خطأ في تهريب HTML يعني البحث عن كل صنف فرعي بصيغة HTML على أمل أن تكون كلها قد بنت الجداول بالطريقة نفسها. وقد بدأ الفريق ينسخ الشيفرة بين `HtmlInvoiceReport` و`HtmlLowStockReport`، وتباعدت النسخ بالفعل.

هذه هي رائحة [الانفجار التوافقي](../الانفجار-التوافقي/)، والعائلتان اللتان يجب أن تنموا بخطى متلازمة حالةٌ من [هرميات الوراثة المتوازية](../هرميات-الوراثة-المتوازية/). تربط الوراثة البُعدين معًا وقت الترجمة. وأنت تحتاج إلى ربطهما وقت التشغيل بدلًا من ذلك.

## السياق والقوى المؤثرة

- **بُعدان يتغيران.** تتغير التقارير لأن الأعمال تتغير؛ وتتغير التنسيقات لأن المستهلكين يتغيرون. ولا علاقة بين معدّلي التغيير.
- **الاشتقاق يضاعف.** لا تستطيع الوراثة التعبير بنظافة إلا عن محور واحد. فيصبح المحور الثاني جداءً ديكارتيًا.
- **لجانب التطبيق مفردات صغيرة.** يستطيع كل تنسيق كتابة عنوان وفقرة وجدول. والتقارير تُبنى من هذه العناصر الأولية.
- **ينبغي ألا يرى العملاء التطبيق.** الشيفرة التي تطلب فاتورة لا ينبغي أن تحتاج إلى معرفة أي صنف تنسيق يتولى التهريب.
- **قد يحدث الاختيار وقت التشغيل.** كثيرًا ما يأتي التنسيق من ترويسة `Accept` في HTTP، أو من تفضيل المستخدم، أو من الجهاز.
- **للاتوجيه كلفة.** تسلسل هرمي ثانٍ ومرجع بينهما أكثر مما يُقرأ في صنف واحد، فيجب أن تكون الفائدة حقيقية.

## الحل

قسّم التصميم إلى تسلسلين هرميين. يصف تسلسل التجريد العمليات التي يستخدمها العملاء، معبّرًا عنها بمصطلحات عالية المستوى. ويقدّم تسلسل التطبيق مجموعة ضيقة من العمليات الأولية تطبّقها كل منصة أو تنسيق. يحمل التجريد مرجعًا إلى مُطبِّق («الجسر») ويبني سلوكه عالي المستوى من استدعاءات لتلك العمليات الأولية.

المشاركون هم:

- **التجريد**: الواجهة التي يستخدمها العملاء، مثل `Report` مع طريقة `render()`. ويحتفظ بمرجع إلى مُطبِّق.
- **التجريدات المنقّحة**: متغيرات من التجريد، مثل `InvoiceReport` و`LowStockReport`. تضيف سلوكًا عالي المستوى أو تغيّره باستخدام العمليات الأولية للمُطبِّق فقط.
- **المُطبِّق**: واجهة العمليات الأولية، مثل `DocumentFormat` مع `heading` و`paragraph` و`table` و`document`. ولا يلزم أن تعكس واجهة التجريد؛ فهي عادةً أدنى مستوى.
- **المُطبِّقون الملموسون**: `HtmlFormat` و`MarkdownFormat` و`PlainTextFormat`.

الآلية تركيب كائنات عادي، ولهذا كثيرًا ما يُستشهد بالجسر حالةً نموذجية لـ[التركيب بدلًا من الوراثة](../التركيب-بدلًا-من-الوراثة/). وهو يطبّق أيضًا [مبدأ عكس التبعية](../مبدأ-عكس-التبعية/): تعتمد التقارير على تجريد `DocumentFormat`، ولا تعتمد أبدًا على تفاصيل HTML أو Markdown.

## البنية

```mermaid
classDiagram
    class Report {
        <<abstract>>
        #format: DocumentFormat
        +render() RenderedDocument
        #compose()* string[]
    }
    class InvoiceReport {
        #compose() string[]
    }
    class LowStockReport {
        #compose() string[]
    }
    class DocumentFormat {
        <<interface>>
        +heading(text, level) string
        +paragraph(text) string
        +table(columns, rows) string
        +document(title, blocks) string
    }
    class HtmlFormat
    class MarkdownFormat
    class PlainTextFormat
    Report <|-- InvoiceReport
    Report <|-- LowStockReport
    Report o--> DocumentFormat : bridge
    DocumentFormat <|.. HtmlFormat
    DocumentFormat <|.. MarkdownFormat
    DocumentFormat <|.. PlainTextFormat
```

ينمو الجانب الأيسر حين تحتاج الأعمال إلى تقرير جديد؛ وينمو الجانب الأيمن حين يحتاج مستهلك إلى تنسيق جديد. وسهم التجميع الوحيد بين `Report` و`DocumentFormat` هو الجسر. يختار العميل صنف تقرير واحدًا وكائن تنسيق واحدًا ويربطهما وقت الإنشاء، فتحتاج ثلاثة تقارير وثلاثة تنسيقات إلى ستة أصناف لا تسعة، ويضيف رابعٌ من أي منهما صنفًا واحدًا.

## مثال

المُطبِّق واجهة صغيرة عديمة الحالة. تعيد كل طريقة جزءًا من سلسلة نصية، ما يُبقي كائنات التنسيق آمنة للمشاركة بين الطلبات.

```typescript
type Cell = string | number;

interface DocumentFormat {
  readonly mediaType: string;
  heading(text: string, level: 1 | 2 | 3): string;
  paragraph(text: string): string;
  table(columns: readonly string[], rows: readonly (readonly Cell[])[]): string;
  document(title: string, blocks: readonly string[]): string;
}

const HTML_ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => HTML_ENTITIES[c] ?? c);

class HtmlFormat implements DocumentFormat {
  readonly mediaType = "text/html";
  heading(text: string, level: 1 | 2 | 3) { return `<h${level}>${escapeHtml(text)}</h${level}>`; }
  paragraph(text: string) { return `<p>${escapeHtml(text)}</p>`; }
  table(columns: readonly string[], rows: readonly (readonly Cell[])[]) {
    const head = columns.map((c) => `<th>${escapeHtml(c)}</th>`).join("");
    const body = rows
      .map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(String(c))}</td>`).join("")}</tr>`)
      .join("");
    return `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
  }
  document(title: string, blocks: readonly string[]) {
    return `<!doctype html><html><head><title>${escapeHtml(title)}</title></head><body>${blocks.join("\n")}</body></html>`;
  }
}

class MarkdownFormat implements DocumentFormat {
  readonly mediaType = "text/markdown";
  heading(text: string, level: 1 | 2 | 3) { return `${"#".repeat(level)} ${text}`; }
  paragraph(text: string) { return text; }
  table(columns: readonly string[], rows: readonly (readonly Cell[])[]) {
    const line = (cells: readonly Cell[]) => `| ${cells.join(" | ")} |`;
    return [line(columns), line(columns.map(() => "---")), ...rows.map(line)].join("\n");
  }
  document(_title: string, blocks: readonly string[]) { return blocks.join("\n\n") + "\n"; }
}

class PlainTextFormat implements DocumentFormat {
  readonly mediaType = "text/plain";
  heading(text: string, level: 1 | 2 | 3) {
    return level === 1 ? `${text.toUpperCase()}\n${"=".repeat(text.length)}` : text.toUpperCase();
  }
  paragraph(text: string) { return text; }
  table(columns: readonly string[], rows: readonly (readonly Cell[])[]) {
    const all = [columns, ...rows].map((r) => r.map(String));
    const widths = columns.map((_, i) => Math.max(...all.map((r) => r[i]?.length ?? 0)));
    return all.map((r) => r.map((c, i) => c.padEnd(widths[i]!)).join("  ")).join("\n");
  }
  document(_title: string, blocks: readonly string[]) { return blocks.join("\n\n") + "\n"; }
}
```

يعرف جانب التجريد الفواتير ومستويات المخزون ولا يعرف شيئًا عن الأقواس الزاوية أو الخطوط العمودية. ويقدّم الصنف الأساسي أداة مساعدة واحدة أعلى مستوى، `section`، مبنية من عمليتين أوليتين:

```typescript
interface RenderedDocument { mediaType: string; body: string }

abstract class Report {
  constructor(protected readonly format: DocumentFormat) {}

  render(): RenderedDocument {
    return { mediaType: this.format.mediaType, body: this.format.document(this.title(), this.compose()) };
  }

  protected section(title: string, ...paragraphs: string[]): string[] {
    return [this.format.heading(title, 2), ...paragraphs.map((p) => this.format.paragraph(p))];
  }

  protected abstract title(): string;
  protected abstract compose(): string[];
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const money = (cents: number) => usd.format(cents / 100);

interface InvoiceLine { sku: string; description: string; quantity: number; unitPriceCents: number }
interface Invoice { number: string; customer: string; issuedOn: string; lines: InvoiceLine[] }

class InvoiceReport extends Report {
  constructor(format: DocumentFormat, private readonly invoice: Invoice) { super(format); }

  protected title() { return `Invoice ${this.invoice.number}`; }

  protected compose(): string[] {
    const { invoice, format } = this;
    const total = invoice.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
    return [
      format.heading(this.title(), 1),
      format.paragraph(`Billed to ${invoice.customer} on ${invoice.issuedOn}.`),
      format.table(
        ["SKU", "Item", "Qty", "Amount"],
        invoice.lines.map((l) => [l.sku, l.description, l.quantity, money(l.quantity * l.unitPriceCents)]),
      ),
      ...this.section("Total due", `${money(total)}, payable within 30 days.`),
    ];
  }
}

interface StockLevel { sku: string; onHand: number; reorderPoint: number }

class LowStockReport extends Report {
  constructor(format: DocumentFormat, private readonly levels: StockLevel[], private readonly warehouse: string) {
    super(format);
  }

  protected title() { return `Low stock: ${this.warehouse}`; }

  protected compose(): string[] {
    const low = this.levels.filter((l) => l.onHand <= l.reorderPoint);
    if (low.length === 0) return [this.format.heading(this.title(), 1), this.format.paragraph("Nothing to reorder.")];
    return [
      this.format.heading(this.title(), 1),
      this.format.table(["SKU", "On hand", "Reorder at"], low.map((l) => [l.sku, l.onHand, l.reorderPoint])),
    ];
  }
}
```

عند الحافة، يختار بحث واحد المُطبِّق، ويمكن إقران أي تقرير بأي تنسيق:

```typescript
const formats = new Map<string, DocumentFormat>(
  [new HtmlFormat(), new MarkdownFormat(), new PlainTextFormat()].map((f) => [f.mediaType, f]),
);

function negotiate(accept: string | undefined): DocumentFormat {
  const wanted = (accept ?? "").split(",").map((t) => t.split(";")[0]!.trim());
  return wanted.map((t) => formats.get(t)).find((f) => f !== undefined) ?? formats.get("text/plain")!;
}

const invoice: Invoice = {
  number: "INV-2041",
  customer: "Northwind Cafe",
  issuedOn: "2026-11-30",
  lines: [
    { sku: "BEAN-1KG", description: "Espresso beans, 1 kg", quantity: 6, unitPriceCents: 2_400 },
    { sku: "FILTER-100", description: "Paper filters", quantity: 2, unitPriceCents: 650 },
  ],
};

const forBrowser = new InvoiceReport(negotiate("text/html,application/xhtml+xml"), invoice).render();
const forWiki = new InvoiceReport(negotiate("text/markdown"), invoice).render();
const forTerminal = new LowStockReport(
  negotiate(undefined),
  [{ sku: "BEAN-1KG", onHand: 4, reorderPoint: 10 }, { sku: "FILTER-100", onHand: 80, reorderPoint: 20 }],
  "Reno DC",
).render();

console.log(forWiki.body);
// # Invoice INV-2041
//
// Billed to Northwind Cafe on 2026-11-30.
//
// | SKU | Item | Qty | Amount |
// ...
```

إضافة تنسيق «لصق في جدول بيانات» شبيه بـCSV صنف جديد واحد. وإضافة تقرير المرتجعات صنف جديد واحد. ولا يمس أي من التغييرين الجانب الآخر، ويعيش إصلاح تهريب HTML في طريقة واحدة بالضبط.

## متى تستخدمه

- حين يتغير الصنف على محورين مستقلين (ما يفعله، وعلى أي منصة أو مورّد أو تنسيق أو جهاز يفعله)، وسينتج الاشتقاق جداءً ديكارتيًا.
- حين تريد اختيار التطبيق أو تبديله وقت التشغيل، مثلًا من التهيئة، أو التفاوض على المحتوى، أو نظام التشغيل المضيف.
- حين تريد عزل العملاء عن تغييرات التطبيق، بما في ذلك إعادة الترجمة أو إعادة البناء، كما في أسلوب pimpl في C++ أو مجموعة تطوير عامة تخفي وسيلة النقل.
- حين ينبغي أن تتشارك عدة تجريدات كائن تطبيق واحدًا، مثل نسخ تقارير كثيرة تعيد استخدام تنسيق واحد عديم الحالة.
- حين تصمم طبقة قابلية نقل مسبقًا: أنظمة النوافذ، ومحركات التخزين، ومشغّلات قواعد البيانات، ومزوّدو الدفع بمجموعة مشتركة من العمليات الأولية.

## متى لا تستخدمه

- حين لا يوجد إلا بُعد واحد للتغيير. إذا تغيرت التنسيقات ولم تتغير التقارير، فأنت تحتاج فقط إلى [الاستراتيجية](../الاستراتيجية/) أو واجهة بسيطة.
- حين تكون الواجهتان الموجودتان مكتوبتين أصلًا وغير متوافقتين فحسب. فجعلهما تعملان معًا لاحقًا هو [المحوّل](../المحوّل/)، لا الجسر.
- حين لا يوجد إلا تطبيق واحد ولا تطبيق ثانٍ ذو مصداقية. فالجسر إلى مُطبِّق وحيد لاتوجيه بلا عائد.
- حين لا يمكن جعل العمليات الأولية مشتركة. إذا احتاج كل تطبيق إلى مجموعة مختلفة من العمليات، فإما أن تنمو واجهة المُطبِّق إلى اتحاد كل شيء (وترمي أغلب الطرق «غير مدعوم»)، أو أن تنكمش إلى حد انعدام الفائدة.
- حين يكون الأداء حرجًا في حلقة ضيقة ويكون الاستدعاء الافتراضي أو التخصيص الإضافي قابلًا للقياس. هذا نادر، لكنه يحدث في المسارات الساخنة للعرض والتحليل.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| M + N صنفًا بدلًا من M × N | يصعب استيعاب تسلسلين هرميين ومرجع بينهما من النظرة الأولى |
| يتطور التجريد والتطبيق ويُشحنان باستقلال | تصميم مجموعة جيدة من العمليات الأولية مسبقًا يتطلب معرفة حقيقية بالتطبيقات |
| يمكن اختيار التطبيق وتبديله وقت التشغيل | قد تخفي واجهة القاسم المشترك الأدنى ميزاتٍ ينفرد بها تطبيق واحد |
| تفاصيل التطبيق مخفية عن العملاء | يعبر تصحيح الأخطاء طبقة تفويض إضافية |
| يمكن مشاركة المُطبِّقين الملموسين واختبارهم بمعزل | يسهل الإفراط في تطبيقه حيث يكفي محور واحد |

التوتر المحوري بين مرونة محورين حرّين وصعوبة اختيار خط الفصل الصحيح. لا يؤتي الجسر ثماره إلا إذا التقطت واجهة المُطبِّق ما تستطيع كل التطبيقات فعله حقًا. اختر عمليات أولية صغيرة وقابلة للتركيب (عنوان، فقرة، جدول)، ودع التجريد يبني سلوكًا أغنى فوقها، واقبل أن الميزة التي لا يدعمها إلا تطبيق واحد قد تحتاج إلى قدرة اختيارية بدلًا من طريقة إلزامية.

## ملاحظات التنفيذ

- **صمّم المُطبِّق حول العمليات الأولية، لا حول التجريد.** إذا اكتسب `DocumentFormat` طريقة `renderInvoice`، فقد انهار الجسر عائدًا إلى بُعد واحد.
- **تعامل مع القدرات الاختيارية صراحةً.** اكشف كائن قدرات أو طرقًا اختيارية (`pageBreak?(): string`) ودع التجريد يتراجع بسلاسة، بدلًا من رمي الاستثناءات من الطرق غير المدعومة.
- **أبقِ المُطبِّقين عديمي الحالة حين تستطيع.** يمكن مشاركة المُطبِّقين عديمي الحالة بحرية بين التجريدات والطلبات. وإذا كان لا بد للمُطبِّق من حمل حالة (مخزن مؤقت، اتصال)، فأنشئ واحدًا لكل نسخة تجريد أو مرّر مصنعًا.
- **اختر المُطبِّق في مكان واحد.** جدول بحث، أو مصنع، أو [المصنع المجرد](../المصنع-المجرد/) ينتج مجموعة متطابقة من المُطبِّقين، يُبقي الاختيار خارج شيفرة الأعمال.
- **في TypeScript يمكن أن يكون المُطبِّق كائنًا بسيطًا.** يعمل كائن حرفي يستوفي `DocumentFormat` كما يعمل الصنف، ما يجعل بدائل الاختبار بسيطة: فتنسيق مسجِّل يعيد سلاسل موسومة يتيح لك التحقق من بنية التقرير دون تحليل HTML.
- **لا تخلطه بنمط المراسلة.** يربط [جسر المراسلة](../جسر-المراسلة/) من أنماط تكامل المؤسسات نظامي مراسلة حتى تتدفق الرسائل بينهما. ولا يشترك معه إلا في الاسم.
- **الوصول إليه بإعادة الهيكلة.** حين تجد تسلسلًا هرميًا من الأصناف الفرعية يتغير على محورين، فإن [استبدال الصنف الفرعي بمفوَّض](../استبدال-الصنف-الفرعي-بمفوَّض/) تسحب محورًا واحدًا إلى تسلسله الخاص، وهذا هو النصف الأول من إدخال الجسر.

## استخدامات معروفة

- يصف كتاب Design Patterns تجريد نظام النوافذ في مجموعة أدوات ET++، حيث يفوّض `Window` إلى تطبيق نافذة خاص بالمنصة.
- تفوّض مكوّنات AWT في Java إلى كائنات «نظيرة» أصلية (واجهات `java.awt.peer`) حتى يعمل تجريد `Button` نفسه على عدة أنظمة نوافذ.
- تتيح JDBC لشيفرة التطبيق استخدام `Connection` و`Statement` و`ResultSet` بينما توفّر مشغّلات المورّدين التطبيق، ويُختار المشغّل وقت التشغيل من عنوان URL للاتصال.
- أسلوب pimpl في C++، المستخدم على نطاق واسع في Qt (ما يسمّى «d-pointer») للحفاظ على التوافق الثنائي عبر إصدارات المكتبة.
- نماذج مشغّلات الأجهزة في أنظمة التشغيل، حيث تُطبَّق واجهة عامة لجهاز كتل أو جهاز شبكة لكل مورّد عتاد.

## أنماط ذات صلة

- [المحوّل](../المحوّل/): يجعل واجهات موجودة غير مترابطة تعمل معًا بعد تصميمها؛ أما الجسر فيُصمم مسبقًا ليتيح لتسلسلين هرميين أن يتغيرا.
- [الاستراتيجية](../الاستراتيجية/): تبدّل خوارزمية واحدة خلف واجهة؛ أما الجسر ففي الطرف الآخر من مرجعه تسلسل تجريد كامل، ويقدّم مُطبِّقه عمليات أولية لا خوارزمية واحدة.
- [المصنع المجرد](../المصنع-المجرد/): يمكنه إنشاء مُطبِّق متطابق للجسر وتهيئته، مثل كل عناصر الواجهة لمنصة واحدة.
- [الانفجار التوافقي](../الانفجار-التوافقي/): الرائحة التي يزيلها الجسر حين يتضاعف محوران في أصناف فرعية.
- [هرميات الوراثة المتوازية](../هرميات-الوراثة-المتوازية/): رائحة ذات صلة؛ يستبدل الجسر الاشتقاق المتلازم بمرجع واحد.
- [التركيب بدلًا من الوراثة](../التركيب-بدلًا-من-الوراثة/): المبدأ الكامن وراء ربط الجانبين وقت التشغيل.
- [مبدأ عكس التبعية](../مبدأ-عكس-التبعية/): يعتمد التجريد على واجهة المُطبِّق، لا على المنصات الملموسة.
- [جسر المراسلة](../جسر-المراسلة/): نمط تكامل مؤسسات لا علاقة له بهذا النمط رغم تشابه الاسم.

## المراجع وقراءات إضافية

- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. المدخل الأصلي للجسر في الفهرس.
- James O. Coplien، *Advanced C++ Programming Styles and Idioms*، Addison-Wesley، 1992. مصدر أسلوب المقبض والجسم.
- Herb Sutter، *Exceptional C++*، Addison-Wesley، 1999. يتناول أسلوب pimpl وجدار الحماية الذي يوفّره عند الترجمة.
- Eric Freeman وElisabeth Robson، *Head First Design Patterns*، الطبعة الثانية، O'Reilly Media، 2020. يظهر الجسر في ملحق الأنماط المتبقية.
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. انظر «Replace Subclass with Delegate». <https://martinfowler.com/books/refactoring.html>
- Refactoring.Guru، «Bridge». <https://refactoring.guru/design-patterns/bridge>
- ويكيبيديا، «Bridge pattern». <https://en.wikipedia.org/wiki/Bridge_pattern>
