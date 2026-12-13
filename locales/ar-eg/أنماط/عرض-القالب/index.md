---
title: عرض القالب
slug: عرض-القالب
category: enterprise-application
kind: pattern
summary: صيّر المخرجات بكتابة الصفحة قالبًا ثابتًا بعلامات تُستبدل بقيم ديناميكية حين تُطلب الصفحة.
aliases:
  - عرض القالب
  - صفحة الخادم
  - محرك القوالب
  - Template View
  - Server Page
  - Template Engine
tags:
  - web
  - presentation
  - rendering
  - html
  - poeaa
related:
  - عرض-التحويل
  - العرض-على-مرحلتين
  - المتحكم-الأمامي
  - متحكم-الصفحة
  - النموذج-والعرض-والمتحكم
  - العرض-من-جانب-الخادم
  - فصل-الاهتمامات
---
# عرض القالب

## ملخص

يصيّر عرض القالب الصفحة بالبدء من الصفحة نفسها: ترميز ثابت في الغالب بعلامات مضمّنة حيث تذهب القيم الديناميكية. ووقت الطلب يملأ محرك قوالب العلامات من نموذج أعدّه المتحكم. ولأن القالب يشبه المخرجات، يستطيع المصممون والمطورون قراءته وتعديله مباشرة، ولهذا يأتي تقريبًا كل إطار ويب مصيَّر على الخادم بمحرك قوالب.

## أسماء أخرى

صفحة الخادم (كما في صفحات JSP، وASP، وPHP)، أو محرك القوالب، أو [نظام قوالب الويب](https://en.wikipedia.org/wiki/Web_template_system).

## الغرض

فصل شكل الصفحة عن الشيفرة التي تحسب بياناتها، بالتعبير عن الصفحة ترميزًا بعناصر نائبة وملء العناصر النائبة من نموذج مُعدّ وقت التصيير.

## المشكلة

يرسل تطبيق فوترة إلى العملاء فاتورة HTML بالبريد ويعرض الفاتورة نفسها على الشاشة. تبني النسخة الأولى HTML في الشيفرة: دالة تصل السلاسل، وتمر على بنود الفاتورة، وتنسّق العملة، وتلحق وسوم الإغلاق. وتعمل حتى يطلب فريق التصميم تخطيطًا جديدًا. فكل تغيير، حتى نقل سطر الضريبة، يعني تعديل TypeScript، وإيجاد `+` الصحيح في دالة من 200 سطر، والأمل في أن تظل الوسوم متوازنة.

ثم يصل تقرير خطأ. سمّى عميل شركته `<script>alert(1)</script> Ltd`، فشغّلت صفحة الفاتورة النص البرمجي. نسي أحدهم الهروب من حقل واحد بين العشرات. هذه ثغرة [برمجة عبر المواقع](https://en.wikipedia.org/wiki/Cross-site_scripting) (XSS)، وشيفرة بناء السلاسل تجعلها سهلة الإنشاء وصعبة الملاحظة.

ما يريده الفريق رؤية الصفحة صفحةً: ملف يُقرأ كـHTML الذي ينتجه، حيث الأجزاء الديناميكية واضحة، والهروب يحدث افتراضيًا، ويستطيع المصمم ضبط التخطيط دون لمس شيفرة العمل.

## السياق والقوى المؤثرة

- **الصفحات ثابتة في الغالب.** تتغير بنية الفاتورة وتنسيقها نادرًا مقارنةً بالأرقام عليها.
- **يملك أشخاص مختلفون أجزاء مختلفة.** يملك المصممون الترميز والأنماط؛ ويملك المطورون البيانات والمنطق.
- **تحتاج الأجزاء الديناميكية منطقًا.** يجب أن تعيش الحلقات على بنود الفاتورة، والشروط للخصومات الاختيارية، وتنسيق المال والتواريخ في مكان ما.
- **المنطق في القوالب ينتشر.** تتيح كل لغة قوالب كتابة شيفرة حقيقية في الصفحة، ومع الوقت تتراكم تلك الشيفرة حتى يصبح القالب برنامجًا.
- **الأمان افتراضيًا.** يجب الهروب من القيم الآتية من المستخدمين لسياق المخرجات (نص HTML، والسمات، وعناوين URL)، ويجب ألا يعتمد الهروب على الذاكرة.
- **الأدوات مهمة.** تعمل المحررات، والمدققات، والمعاينات أفضل حين يشبه القالب المخرجات النهائية.

## الحل

اكتب كل صفحة قالبًا: ترميز ثابت بعلامات للمحتوى الديناميكي. ويمكن أن تكون العلامات استبدالات بسيطة (`{{ customer.name }}`)، وشروطًا، وحلقات. ويحلّل محرك قوالب القالب، ووقت الطلب، يقيّم العلامات على نموذج يوفره المتحكم.

نصيحة فاولر الأساسية إبقاء القالب غبيًا قدر الإمكان ودفع المنطق إلى **كائن مساعد**. يسأل القالب المساعد أسئلة بسيطة («هل الفاتورة متأخرة؟»، «ما الإجمالي المنسّق؟») ولا يحسب شيئًا بنفسه أبدًا. وهذا يُبقي القالب مقروءًا لغير المبرمجين ويُبقي المنطق قابلًا للاختبار.

المشاركون:

- **القالب**: الصفحة بعلامات مضمّنة.
- **محرك القوالب**: يحلّل القالب، ويقيّم العلامات، ويهرب من المخرجات، وينتج النتيجة.
- **النموذج أو نموذج العرض**: البيانات التي يعدّها المتحكم للصفحة.
- **المساعد**: كائن يغلّف النموذج ويكشف قيمًا جاهزة للعرض ومحمولات بسيطة.
- **المتحكم**: يختار القالب ويبني النموذج؛ انظر [المتحكم الأمامي](../المتحكم-الأمامي/) و[متحكم الصفحة](../متحكم-الصفحة/).

الخيار الحاسم اتجاه التصيير. في عرض القالب، **تقود المخرجات** العملية: تمر على القالب وتسحب البيانات حيث تطلبها العلامات. وشقيقه، [عرض التحويل](../عرض-التحويل/)، العكس: تمر على **بيانات المدخلات** وتُصدر مخرجات لكل عنصر تقابله. وحين تحتاج مظهرًا على مستوى الموقع فوق أيٍّ منهما، أضف [العرض على مرحلتين](../العرض-على-مرحلتين/).

## البنية

```mermaid
flowchart LR
    C[Controller] -->|builds| M[Model]
    C -->|selects| T[Template]
    M --> H[Helper]
    T --> E[Template engine]
    H --> E
    E -->|escaped HTML| R[Response]
```

يحمّل المتحكم بيانات النطاق ويغلّفها في مساعد. ويختار قالبًا بالاسم ويسلّم كليهما إلى المحرك. ويمر المحرك على القالب من أعلى إلى أسفل، ناسخًا الترميز الثابت وسائلًا المساعد عن كل قيمة معلَّمة، هاربًا من كلٍّ منها قبل كتابتها. ولا يصل القالب أبدًا إلى قاعدة البيانات أو نموذج النطاق مباشرة.

## مثال

تستطيع TypeScript الحديثة التعبير عن عرض القالب دون لغة قوالب منفصلة، باستخدام القوالب الحرفية الموسومة. يهرب الوسم `html` أدناه من كل قيمة مُقحمة ما لم تكن معلَّمة مسبقًا بأنها HTML آمن، فيكون الافتراضي الخيار الآمن.

```typescript
class SafeHtml {
  constructor(readonly value: string) {}
  toString(): string {
    return this.value;
  }
}

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => ESCAPES[ch]);
}

type Interpolation = string | number | SafeHtml | null | undefined | false | Interpolation[];

function render(value: Interpolation): string {
  if (value === null || value === undefined || value === false) return "";
  if (value instanceof SafeHtml) return value.value;
  if (Array.isArray(value)) return value.map(render).join("");
  return escapeHtml(String(value));
}

export function html(strings: TemplateStringsArray, ...values: Interpolation[]): SafeHtml {
  let out = strings[0];
  values.forEach((value, i) => {
    out += render(value) + strings[i + 1];
  });
  return new SafeHtml(out);
}
```

يحوّل المساعد بيانات النطاق إلى بالضبط ما تحتاجه الصفحة: سلاسل منسّقة وإجابات بنعم أو لا. ويحمل كل المنطق الذي كان سيتسرب إلى القالب لولاه.

```typescript
interface Invoice {
  number: string;
  customerName: string;
  issuedOn: Date;
  dueOn: Date;
  currency: string;
  lines: { description: string; quantity: number; unitPriceCents: number }[];
  discountCents: number;
  taxRate: number; // 0.2 for 20%
  paidOn?: Date;
}

class InvoiceHelper {
  private readonly money: Intl.NumberFormat;
  private readonly date = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

  constructor(private readonly invoice: Invoice, private readonly today: Date) {
    this.money = new Intl.NumberFormat("en-US", { style: "currency", currency: invoice.currency });
  }

  get number() { return this.invoice.number; }
  get customerName() { return this.invoice.customerName; }
  get issuedOn() { return this.date.format(this.invoice.issuedOn); }
  get dueOn() { return this.date.format(this.invoice.dueOn); }

  get lines() {
    return this.invoice.lines.map((l) => ({
      description: l.description,
      quantity: l.quantity,
      unitPrice: this.formatCents(l.unitPriceCents),
      amount: this.formatCents(l.quantity * l.unitPriceCents),
    }));
  }

  private get subtotalCents() {
    return this.invoice.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }
  private get taxCents() {
    return Math.round((this.subtotalCents - this.invoice.discountCents) * this.invoice.taxRate);
  }

  get hasDiscount() { return this.invoice.discountCents > 0; }
  get subtotal() { return this.formatCents(this.subtotalCents); }
  get discount() { return this.formatCents(-this.invoice.discountCents); }
  get tax() { return this.formatCents(this.taxCents); }
  get total() { return this.formatCents(this.subtotalCents - this.invoice.discountCents + this.taxCents); }
  get isPaid() { return this.invoice.paidOn !== undefined; }
  get isOverdue() { return !this.isPaid && this.today > this.invoice.dueOn; }

  private formatCents(cents: number) {
    return this.money.format(cents / 100);
  }
}
```

يُقرأ القالب الآن كالصفحة. لا يحتوي إلا الاستبدال، وحلقة واحدة، وشروطًا على محمولات المساعد.

```typescript
export const invoiceTemplate = (h: InvoiceHelper) => html`
  <article class="invoice">
    <header>
      <h1>Invoice ${h.number}</h1>
      <p>Billed to ${h.customerName}</p>
      <p>Issued ${h.issuedOn}, due ${h.dueOn}</p>
      ${h.isOverdue && html`<p class="badge badge-overdue">Overdue</p>`}
      ${h.isPaid && html`<p class="badge badge-paid">Paid</p>`}
    </header>
    <table>
      <thead><tr><th>Item</th><th>Qty</th><th>Unit price</th><th>Amount</th></tr></thead>
      <tbody>
        ${h.lines.map((line) => html`
          <tr><td>${line.description}</td><td>${line.quantity}</td><td>${line.unitPrice}</td><td>${line.amount}</td></tr>
        `)}
      </tbody>
    </table>
    <dl class="totals">
      <dt>Subtotal</dt><dd>${h.subtotal}</dd>
      ${h.hasDiscount && html`<dt>Discount</dt><dd>${h.discount}</dd>`}
      <dt>Tax</dt><dd>${h.tax}</dd>
      <dt>Total</dt><dd>${h.total}</dd>
    </dl>
  </article>`;

// In a page controller:
declare function loadInvoice(id: string): Promise<Invoice>;

export async function showInvoice(invoiceId: string): Promise<string> {
  const invoice = await loadInvoice(invoiceId);
  return invoiceTemplate(new InvoiceHelper(invoice, new Date())).toString();
}
```

يُصيَّر العميل المسمّى `<script>alert(1)</script> Ltd` الآن نصًا غير مؤذٍ، لأن كل قيمة تمر عبر `escapeHtml` ما لم تكن `SafeHtml` أنتجها الوسم `html` نفسه. والمساعد قابل للاختبار بتأكيدات عادية (`expect(helper.total).toBe("$123.00")`)، ولم يبقَ في القالب ما يستحق اختبار الوحدة سوى لقطة.

تنطبق البنية نفسها دون تغيير مع لغة قوالب مخصصة مثل Handlebars، أو Jinja، أو Razor، أو ERB: للقالب علامات، ويفكر المساعد أو نموذج العرض، ويهرب المحرك افتراضيًا.

## متى تستخدمه

- لصفحات HTML المصيَّرة على الخادم، أو رسائل البريد، أو المستندات التي بنيتها ثابتة في الغالب ومحتواها متغير.
- للفرق التي يحتاج فيها المصممون أو محررو المحتوى إلى تغيير الترميز دون لمس منطق التطبيق.
- حين تريد أن يشبه مصدر الصفحة مخرجاتها، حتى تكون المحررات، والمعاينات، ومراجعة الشيفرة مباشرة.
- لإنتاج صيغ نصية غير HTML من شكل ثابت، مثل ملفات التهيئة، أو هياكل ترحيل SQL، أو رسائل بريد نصية عادية.
- في أي موقف يكون فيه التصيير الافتراضي لإطار عملك محرك قوالب؛ فاستخدامه كما قُصد أفضل من مقاومته.

## متى لا تستخدمه

- حين تقود بنية المدخلات بنية المخرجات، مثلًا تصيير شجرة مستند اعتباطية أو نموذج محتوى تتنوع أنواع عناصره. فـ[عرض التحويل](../عرض-التحويل/) يعالج ذلك بطبيعية أكبر.
- حين يجب تطبيق مظهر عام واحد على صفحات كثيرة وتبديله لكل مستأجر أو جهاز. فاستخدم [العرض على مرحلتين](../العرض-على-مرحلتين/)، ربما بقوالب لكل مرحلة.
- لواجهات العميل شديدة التفاعل، حيث إطار مكونات يعيد التصيير عند تغيرات الحالة أنسب من قوالب لمرة واحدة.
- حين تكون القوالب قد أصبحت برامج مسبقًا، باستدعاءات قاعدة بيانات، وقواعد عمل، وشروط متداخلة. فإضافة قوالب أكثر لن تساعد؛ انقل المنطق إلى المساعدات والنطاق أولًا.
- للمخرجات المقروءة آليًا مثل JSON لواجهة برمجية. فسلسل بنى البيانات مباشرة بدلًا من قولبة النص.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يشبه القالب المخرجات، فيسهل قراءته وتعديله | تسهّل لغات القوالب تضمين المنطق، والمنطق يتراكم |
| يستطيع المصممون والمطورون العمل على ملفات منفصلة | يصعب اختبار القوالب اختبار وحدة؛ وتظهر الأخطاء وقت التصيير |
| توفر المحركات الناضجة هروبًا مدركًا للسياق افتراضيًا | لكل محرك صياغته، وغرائبه، ومنحنى تعلّمه |
| سريع البناء للحالة الشائعة للصفحات الثابتة في الغالب | تميل أجزاء التخطيط المتكررة إلى النسخ بين القوالب ما لم تُضف مرحلة تخطيط |
| يعمل مع أي أسلوب متحكم | كثيرًا ما تُلتقط الأخطاء في القوالب متأخرًا، ما لم يكن المحرك مفحوص الأنواع |

التوتر المحوري بين التعبيرية والانضباط. لغة قوالب قوية بما يكفي لمعالجة صفحات حقيقية قوية بما يكفي لحمل منطق العمل، وإغراء كتابة «شرط واحد إضافي فقط» في القالب دائم. ويعمل النمط حين تعامل القالب تصييرًا غبيًا لمساعد ذكي: المساعد شيفرة عادية مختبرة، والقالب يبقى قريبًا من الترميز العادي.

## ملاحظات التنفيذ

- **اهرب افتراضيًا.** اختر محركًا يهرب من كل المخرجات ما لم يُطلب منه صراحةً غير ذلك، وراجع كل علامة «خام» أو «غير مهروبة» في مراجعة الشيفرة.
- **اهرب للسياق.** يحتاج النص داخل سمة HTML، أو عنوان URL، أو نص برمجي، أو CSS كلٌّ منها هروبًا مختلفًا. والمحركات ذات الهروب المدرك للسياق تستحق التفضيل.
- **استخدم المساعدات أو نماذج العرض.** يوصي فاولر بكائن مساعد؛ ويسمّي Model-View-ViewModel الفكرة نفسها نموذج العرض. وفي الحالتين، يسأل القالب، ويجيب المساعد.
- **فضّل القوالب مفحوصة الأنواع.** تلتقط JSX، وTSX، والقوالب الحرفية محددة الأنواع، وبعض المحركات المترجمة الحقول المكتوبة خطأً وقت البناء بدلًا من الإنتاج.
- **استخدم القوالب الجزئية للتكرار.** تنتمي الأجزاء المشتركة، مثل كتلة عنوان، إلى قوالب جزئية؛ وينتمي تخطيط الصفحة المشترك إلى [العرض على مرحلتين](../العرض-على-مرحلتين/) أو ميزة تخطيط.
- **اختبر المساعد، والتقط لقطة للقالب.** يجلس أغلب المنطق في المساعد؛ وتلتقط بضع لقطات تصيير تغييرات الترميز العرضية.

## استخدامات معروفة

- JavaServer Pages (JSP)، وActive Server Pages (ASP) الكلاسيكية، وPHP أشكال صفحة الخادم الأصلية للنمط.
- Razor في ASP.NET Core، وERB في Ruby on Rails، وJinja في أطر ويب Python، وBlade في Laravel، وThymeleaf في تطبيقات Spring محركات قوالب من العائلة نفسها.
- Mustache وHandlebars محركات «بلا منطق» تقيّد عمدًا ما تستطيع القوالب فعله، فارضة انضباط المساعد.
- JSX في React، المستخدمة للتصيير على جانب الخادم، عرض قالب مضمّن في اللغة المضيفة بفحص أنواع وهروب افتراضيًا.

## أنماط ذات صلة

- [عرض التحويل](../عرض-التحويل/): البديل الذي يمر على بيانات المدخلات بدلًا من قالب المخرجات.
- [العرض على مرحلتين](../العرض-على-مرحلتين/): يضيف مرحلة تصيير ثانية للتخطيط على مستوى الموقع؛ ويمكن أن تكون كل مرحلة عرض قالب.
- [المتحكم الأمامي](../المتحكم-الأمامي/): مصدر شائع للنموذج واختيار القالب.
- [متحكم الصفحة](../متحكم-الصفحة/): كثيرًا ما يُقرن بقالب واحد لكل صفحة.
- [النموذج والعرض والمتحكم](../النموذج-والعرض-والمتحكم/): عرض القالب تطبيق شائع لـ«العرض» في MVC على جانب الخادم.
- [العرض من جانب الخادم](../العرض-من-جانب-الخادم/): الممارسة الأوسع لإنتاج HTML على الخادم، كثيرًا بالقوالب.
- [فصل الاهتمامات](../فصل-الاهتمامات/): المبدأ الذي يفرضه انضباط المساعد.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002، الفصل 14، «Web Presentation Patterns». <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Template View»، فهرس PoEAA. <https://martinfowler.com/eaaCatalog/templateView.html>
- Terence Parr، «Enforcing Strict Model-View Separation in Template Engines»، Proceedings of the 13th International World Wide Web Conference (WWW 2004)، ACM، 2004.
- Microsoft، «Layout in ASP.NET Core» (عروض Razor وتخطيطاتها). <https://learn.microsoft.com/en-us/aspnet/core/mvc/views/layout>
- Ruby on Rails Guides، «Layouts and Rendering in Rails». <https://guides.rubyonrails.org/layouts_and_rendering.html>
- Mustache، «Logic-less templates». <https://mustache.github.io/>
- Pallets Projects، توثيق Jinja. <https://jinja.palletsprojects.com/>
- OWASP، «Cross Site Scripting Prevention Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html>
- ويكيبيديا، «Web template system». <https://en.wikipedia.org/wiki/Web_template_system>
