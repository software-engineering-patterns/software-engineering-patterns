---
title: التغيير المتشعب
slug: التغيير-المتشعب
category: code-smells
kind: code-smell
summary: وحدة واحدة يظل تعديلها مستمرًا لعدة أسباب غير مترابطة، علامة على أنها تخلط اهتمامات ينبغي أن تعيش منفصلة.
aliases:
  - التغيير المتشعب
  - Divergent Change
tags:
  - refactoring
  - cohesion
  - modularity
  - maintainability
related:
  - جراحة-البندقية
  - الصنف-الكبير
  - كائن-الإله
  - مبدأ-المسؤولية-الواحدة
  - مبدأ-الإغلاق-المشترك
  - التماسك-العالي
  - تقسيم-المرحلة
  - استخراج-صنف
---
# التغيير المتشعب

## ملخص

التغيير المتشعب الرائحة التي تلاحظها حين تتغير وحدة واحدة لأسباب كثيرة مختلفة. تفتح الصنف نفسه لتعديل استعلام قاعدة بيانات يوم الاثنين، وقاعدة ضريبية يوم الثلاثاء، وتخطيط تقرير يوم الأربعاء، وفي كل مرة عليك الالتفاف حول الكود الذي ينتمي إلى الاهتمامين الآخرين. وسمّاها Martin Fowler وKent Beck في *Refactoring*: وحدة واحدة، تتغير بطرق متشعبة. والعلاج فصل الاهتمامات حتى يكون لكل نوع تغيير مسكن واحد بالضبط.

## الأعراض

- حين تصف تغييرًا حديثًا في صنف، تقول «اضطررت لتغيير X هناك»، وX موضوع مختلف كل أسبوع: المخطط، أو قواعد التسعير، أو صيغة التصدير، أو عميل الواجهة البرمجية.
- يستورد الصنف من طبقات غير مترابطة معًا: مشغّل قاعدة بيانات، وجدول قواعد مجال، ومكتبة قوالب أو تنسيق، وعميل HTTP.
- تنقسم طرقه إلى مجموعات لا تستدعي بعضها أبدًا ولا تتشارك الحقول أبدًا. مجموعة تلمس الحقلين A وB، وأخرى تلمس C وD.
- يعدّل أناس مختلفون، أو فرق مختلفة، الملف نفسه لأصحاب مصلحة مختلفين، ويلتقون في تعارضات الدمج رغم أن عملهم غير مترابط.
- في تاريخ [التحكم في الإصدارات](https://en.wikipedia.org/wiki/Version_control)، للإيداعات التي تلمس الملف رسائل تمتد عبر عدة ميزات أو مجالات عمل، وقليل من الإيداعات يلمس جزءًا منه فقط بطريقة متسقة.
- تحتاج اختبارات الصنف إعدادًا متقنًا لاهتمامات لا يهتم بها الاختبار. يضطر اختبار قاعدة ضريبية لتزييف اتصال قاعدة بيانات؛ ويضطر اختبار تخطيط لتوفير معدلات ضريبية.
- تتردد قبل كل تعديل لأنك لست متأكدًا أي مهام الصنف الكثيرة قد يزعجها التغيير.

أسرع تشخيص سؤال يقترحه Fowler في روحه: «إن أضفت قاعدة بيانات جديدة، أغيّر هذه الطرق الثلاث؛ وإن أضفت أداة مالية جديدة، أغيّر هذه الأربع». وحين تستطيع فرز طرق وحدة في قوائم كهذه، تكون قد وجدت الدروز التي تقسمها على طولها.

## لماذا يضر

تأتي كلفة التغيير المتشعب من [التماسك](https://en.wikipedia.org/wiki/Cohesion_(computer_science)) المنخفض. فالوحدة التي تخدم أجزاؤها أغراضًا مختلفة تجبر كل قارئ وكل محرر على تحميل كل تلك الأغراض في رأسه، حتى حين لا يهتم إلا بواحد.

- **لكل تغيير نطاق انفجار أكبر مما ينبغي.** قصدت تعديل معدل ضريبي، لكن الملف يحمل أيضًا SQL ومنطق عرض، فيجب أن تفحص مراجعة الكود أن شيئًا آخر لم يتحرك. والخطر حقيقي: المتغيرات المحلية والدوال المساعدة المشتركة تجعل الاقتران العرضي بين الاهتمامات سهلًا.
- **تبديل السياق مكلف.** لتغيير اهتمام عليك أولًا إيجاده بين الآخرين. وكلما حملت الوحدة اهتمامات أكثر، طال ذلك البحث وسهل تعديل المكان الخطأ.
- **يصبح الاختبار أصعب.** تجرّ اختبارات الوحدة لاهتمام واحد متعاونين من الآخرين. فتصبح الاختبارات بطيئة، وهشة، ومليئة بكائنات وهمية لا توجد إلا لأن الصنف يفعل الكثير.
- **يصطدم العمل المتوازي.** يحتاج مطوران يعملان على ميزتين غير مترابطتين كلاهما تعديل الملف نفسه، فيسلسلان عملهما أو يحلان تعارضات ما كان ينبغي أن تحدث أبدًا.
- **إعادة الاستخدام محجوبة.** لا تستطيع إعادة استخدام حساب الضريبة في تدفق دفع جديد دون سحب الوصول إلى قاعدة البيانات وعرض HTML اللذين يعيشان بجانبه.

وهذه المشكلة التي يصفها [مبدأ المسؤولية الواحدة](../مبدأ-المسؤولية-الواحدة/) من الجانب الآخر. يصوغ Robert C. Martin المسؤولية بأنها سبب للتغيير، مربوط بمجموعة من الناس يطلبون ذلك التغيير. والتغيير المتشعب ما تلاحظه في الكود حين تجيب وحدة عدة مجموعات كهذه معًا.

## الأسباب

- **النمو بالتراكم.** يبدأ صنف صغيرًا ومركزًا. ويضيف كل متطلب جديد «طريقة واحدة إضافية فقط» إلى المكان الذي يملك البيانات أصلًا، وبعد عام يخدم خمسة أسياد.
- **التنظيم حسب البيانات بدلًا من التغيير.** كل ما يتعلق بالفواتير يذهب إلى `InvoiceService` لأنه عن الفواتير، رغم أن تحميل فاتورة، وتسعيرها، وطباعتها تتغير لأسباب مختلفة وبمعدلات مختلفة.
- **طبقات مفقودة.** في قاعدة كود بلا فصل واضح بين الاستمرارية، ومنطق المجال، والعرض، تنتهي الثلاثة في أي صنف يعالج طلبًا.
- **ضغط المواعيد.** إضافة فرع إلى طريقة قائمة أسرع من تصميم متعاون جديد، ولا أحد يعود لتقسيمه.
- **الخوف من الأصناف الصغيرة.** تعامل بعض الفرق الوحدات الصغيرة الكثيرة عبئًا، فتكدس الاهتمامات في بضع وحدات كبيرة تبدو أسهل إيجادًا.

## مثال

إليك خدمة فواتير في نظام فوترة. تحمّل فاتورة من قاعدة البيانات، وتحسب الضريبة، وتعرض النتيجة HTML أو CSV. وكل خطوة من تلك الثلاث تتغير لسبب مختلف: المخطط، وقانون الضرائب، وتفضيلات التقارير لدى المالية.

```typescript
interface Db {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
}

interface InvoiceRow { id: string; customer_name: string; country: string; issued_at: string }
interface LineRow {
  description: string;
  quantity: number;
  unit_price_cents: number;
  category: "standard" | "reduced" | "exempt";
}

export class InvoiceService {
  constructor(private readonly db: Db) {}

  async renderInvoice(invoiceId: string, format: "html" | "csv"): Promise<string> {
    // Persistence: changes when the schema changes.
    const [invoice] = await this.db.query<InvoiceRow>(
      "SELECT id, customer_name, country, issued_at FROM invoices WHERE id = $1",
      [invoiceId],
    );
    if (!invoice) throw new Error(`Invoice ${invoiceId} not found`);
    const lines = await this.db.query<LineRow>(
      "SELECT description, quantity, unit_price_cents, category FROM invoice_lines WHERE invoice_id = $1",
      [invoiceId],
    );

    // Tax: changes when tax law changes.
    let netCents = 0;
    let taxCents = 0;
    for (const line of lines) {
      const lineNet = line.quantity * line.unit_price_cents;
      netCents += lineNet;
      let rate = 0;
      if (invoice.country === "DE") rate = line.category === "reduced" ? 0.07 : line.category === "exempt" ? 0 : 0.19;
      if (invoice.country === "FR") rate = line.category === "reduced" ? 0.055 : line.category === "exempt" ? 0 : 0.2;
      taxCents += Math.round(lineNet * rate);
    }

    // Presentation: changes when finance wants a new layout.
    const money = (cents: number) => (cents / 100).toFixed(2);
    if (format === "csv") {
      const rows = lines.map((l) => `${l.description},${l.quantity},${money(l.unit_price_cents)}`);
      return ["description,quantity,unit_price", ...rows, `TOTAL,,${money(netCents + taxCents)}`].join("\n");
    }
    return `<h1>Invoice ${invoice.id}</h1><p>${invoice.customer_name}</p>` +
      `<p>Net ${money(netCents)} Tax ${money(taxCents)} Total ${money(netCents + taxCents)}</p>`;
  }
}
```

اطرح الأسئلة الثلاثة. إعادة تسمية عمود تلمس الكتلة الأولى. وفئة معدل مخفض جديدة في فرنسا تلمس الثانية. وطلب تصدير PDF يلمس الثالثة. وتهبط الثلاثة في الطريقة نفسها، فيجب أن تقرأها المراجعات الثلاث كاملة، ويحتاج اختبار ضريبي قاعدة بيانات مزيفة.

تطبّق إعادة الهيكلة [تقسيم المرحلة](../تقسيم-المرحلة/) لتحويل الطريقة إلى خط أنابيب (تحميل، تسعير، عرض) ببنية بيانات وسيطة صريحة، ثم [استخراج صنف](../استخراج-صنف/) لإعطاء كل مرحلة مسكنها الخاص.

```typescript
// Domain model shared by the phases.
export type TaxCategory = "standard" | "reduced" | "exempt";
export interface InvoiceLine { description: string; quantity: number; unitPriceCents: number; category: TaxCategory }
export interface Invoice { id: string; customerName: string; country: string; issuedAt: Date; lines: InvoiceLine[] }
export interface PricedInvoice { invoice: Invoice; netCents: number; taxCents: number; totalCents: number }

// Phase 1: persistence. Only schema changes come here.
export class InvoiceRepository {
  constructor(private readonly db: Db) {}

  async findById(id: string): Promise<Invoice> {
    const [row] = await this.db.query<InvoiceRow>(
      "SELECT id, customer_name, country, issued_at FROM invoices WHERE id = $1",
      [id],
    );
    if (!row) throw new Error(`Invoice ${id} not found`);
    const lines = await this.db.query<LineRow>(
      "SELECT description, quantity, unit_price_cents, category FROM invoice_lines WHERE invoice_id = $1",
      [id],
    );
    return {
      id: row.id,
      customerName: row.customer_name,
      country: row.country,
      issuedAt: new Date(row.issued_at),
      lines: lines.map((l) => ({
        description: l.description,
        quantity: l.quantity,
        unitPriceCents: l.unit_price_cents,
        category: l.category,
      })),
    };
  }
}

// Phase 2: tax rules. Pure, so tests need no database.
const VAT_RATES: Record<string, Record<TaxCategory, number>> = {
  DE: { standard: 0.19, reduced: 0.07, exempt: 0 },
  FR: { standard: 0.2, reduced: 0.055, exempt: 0 },
};

export function priceInvoice(invoice: Invoice): PricedInvoice {
  const rates = VAT_RATES[invoice.country];
  let netCents = 0;
  let taxCents = 0;
  for (const line of invoice.lines) {
    const lineNet = line.quantity * line.unitPriceCents;
    netCents += lineNet;
    taxCents += Math.round(lineNet * (rates?.[line.category] ?? 0));
  }
  return { invoice, netCents, taxCents, totalCents: netCents + taxCents };
}

// Phase 3: presentation. One renderer per format.
export interface InvoiceRenderer { render(priced: PricedInvoice): string }
const money = (cents: number) => (cents / 100).toFixed(2);

export const htmlRenderer: InvoiceRenderer = {
  render: ({ invoice, netCents, taxCents, totalCents }) =>
    `<h1>Invoice ${invoice.id}</h1><p>${invoice.customerName}</p>` +
    `<p>Net ${money(netCents)} Tax ${money(taxCents)} Total ${money(totalCents)}</p>`,
};

export const csvRenderer: InvoiceRenderer = {
  render: ({ invoice, totalCents }) =>
    [
      "description,quantity,unit_price",
      ...invoice.lines.map((l) => `${l.description},${l.quantity},${money(l.unitPriceCents)}`),
      `TOTAL,,${money(totalCents)}`,
    ].join("\n"),
};

// The orchestrator is now three lines that read like the business process.
export class InvoiceService {
  constructor(private readonly repository: InvoiceRepository) {}

  async renderInvoice(invoiceId: string, renderer: InvoiceRenderer): Promise<string> {
    const invoice = await this.repository.findById(invoiceId);
    return renderer.render(priceInvoice(invoice));
  }
}

// Usage
declare const db: Db;
const service = new InvoiceService(new InvoiceRepository(db));
const csv = await service.renderInvoice("INV-2026-0042", csvRenderer);
console.log(csv);
```

الآن تلمس إعادة تسمية العمود `InvoiceRepository` فقط، ويلمس المعدل الفرنسي الجديد `VAT_RATES` فقط، وتصدير PDF `InvoiceRenderer` جديد بلا تعديلات على الكود القائم. ويمكن اختبار القواعد الضريبية بقيمة كائن حرفية بسيطة. ولاحظ أن الكود المعاد هيكلته أطول. وهذا طبيعي: دفعت بضعة أسطر من البنية لتجعل كل تغيير مستقبلي أصغر وأكثر أمانًا.

## عمليات إعادة الهيكلة المفيدة

- [تقسيم المرحلة](../تقسيم-المرحلة/): حين تحدث الاهتمامات بالتتابع (اقرأ المدخل، احسب، أنتج المخرج)، قسّم الكود إلى مراحل تربطها بنية بيانات وسيطة. وكثيرًا ما تكون هذه الحركة الأولى، لأنها تفصل الاهتمامات دون أن تقرر الأصناف بعد.
- [استخراج صنف](../استخراج-صنف/): حين تكون الاهتمامات متداخلة لا متتابعة، انقل كل مجموعة حقول وطرق مترابطة إلى صنفها الخاص.
- [استخراج دالة](../استخراج-دالة/): قسّم الطرق الطويلة إلى قطع مسماة أولًا، حتى تصبح مجموعات السلوك مرئية قبل نقلها.
- [نقل دالة](../نقل-دالة/): حالما يوجد مسكن منفصل، انقل كل دالة إلى الوحدة التي يخدمها اهتمامها.
- [دمج الدوال في صنف](../دمج-الدوال-في-صنف/): إن كانت الدوال المستخرجة تتشارك بيانات، اجمعها حول تلك البيانات في صنف جديد.

ترتيب عملي: استخرج الدوال حتى تخدم كلٌّ منها اهتمامًا واحدًا، ووسم كل دالة بالسبب الذي ستتغير من أجله، ثم قسّم أو انقل على طول تلك الوسوم. وأودع وشغّل الاختبارات بعد كل خطوة صغيرة.

## متى تستخدمه

هذه المواقف التي يكون فيها تحمّل الرائحة خيارًا معقولًا.

- الوحدة حديثة والاهتمامات لم تستقر بعد. والتقسيم المبكر جدًا قد يرسم الحدود في المكان الخطأ؛ والانتظار حتى ترى تغييرين أو ثلاثة حقيقية يكشف الدروز الحقيقية.
- الوحدة صغيرة بما يكفي لقراءتها في جلسة واحدة، و«الأسباب المختلفة» نادرًا ما تحدث. نص من 60 سطرًا يقرأ ملفًا، ويجمع عمودًا، ويطبع سطرًا لا يحتاج ثلاثة أصناف.
- الكود نموذج أولي للرمي، أو نص ترحيل لمرة واحدة، أو تجربة سريعة ستُحذف.
- تتغير الاهتمامات دائمًا معًا عمليًا. إن كان كل تغيير مخطط يغيّر العرض أيضًا، فقد يكونان اهتمامًا واحدًا في النهاية، وتقسيمهما سيخلق [جراحة البندقية](../جراحة-البندقية/) بدلًا من ذلك.

## متى لا تستخدمه

هذه المواقف التي ينبغي أن تصلح فيها الرائحة بدلًا من التعايش معها.

- تطلب فرق أو أصحاب مصلحة مختلفون تغييرات على الوحدة نفسها، ويصطدم عملهم في المراجعات أو عمليات الدمج.
- لا تستطيع اختبار اهتمام دون إعداد الآخرين، وتصبح مجموعة الاختبارات بطيئة أو متقلبة نتيجة لذلك.
- جاء خطأ حديث من تغيير في اهتمام كسر آخر، لأنهما تشاركا متغيرًا أو مساعدًا.
- تحتاج إعادة استخدام اهتمام في مكان آخر (مثلًا القواعد الضريبية في أداة عروض أسعار) ولا تستطيع، لأنه متشابك مع الاستمرارية أو العرض.
- الوحدة نقطة ساخنة: تتغير أكثر بكثير من جيرانها، فكل تحسين في بنيتها يؤتي ثماره مرارًا.

## أنماط ذات صلة

- [جراحة البندقية](../جراحة-البندقية/): الصورة المعكوسة. التغيير المتشعب وحدة واحدة تتغير لأسباب كثيرة؛ وجراحة البندقية سبب واحد يفرض تغييرات على وحدات كثيرة. والإفراط في التقسيم لعلاج أحدهما قد يسبب الآخر.
- [الصنف الكبير](../الصنف-الكبير/): كثيرًا ما يكون الوحدة نفسها منظورًا إليها عبر الحجم بدلًا من تاريخ التغيير. والصنف الكبير يعاني عادةً التغيير المتشعب، لكن الصنف الصغير قد يعانيه أيضًا.
- [كائن الإله](../كائن-الإله/): النمط المضاد في نهاية الطريق، حيث يعرف كائن واحد كل شيء تقريبًا ويفعله.
- [مبدأ المسؤولية الواحدة](../مبدأ-المسؤولية-الواحدة/): مبدأ التصميم الذي تخرقه هذه الرائحة.
- [مبدأ الإغلاق المشترك](../مبدأ-الإغلاق-المشترك/): نسخة الحزم من الفكرة نفسها: اجمع معًا ما يتغير للسبب نفسه.
- [التماسك العالي](../التماسك-العالي/): الخاصية التي تستعيدها حين تزيل هذه الرائحة.
- [تقسيم المرحلة](../تقسيم-المرحلة/) و[استخراج صنف](../استخراج-صنف/): عمليتا إعادة الهيكلة الرئيسيتان اللتان تحلانها.

## المراجع وقراءات إضافية

- Martin Fowler، بمساهمات من Kent Beck، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018، الفصل 3، «Bad Smells in Code». <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، مع Kent Beck وJohn Brant وWilliam Opdyke وDon Roberts، *Refactoring: Improving the Design of Existing Code*، Addison-Wesley، 1999. الطبعة الأولى، حيث قُدّمت الرائحة.
- Martin Fowler، كتالوج عمليات إعادة الهيكلة على الإنترنت. <https://refactoring.com/catalog/>
- Robert C. Martin، «The Single Responsibility Principle»، The Clean Code Blog، 2014. <https://blog.cleancoder.com/uncle-bob/2014/05/08/SingleReponsibilityPrinciple.html>
- David L. Parnas، «On the Criteria to Be Used in Decomposing Systems into Modules»، *Communications of the ACM*، 15(12)، 1972. <https://doi.org/10.1145/361598.361623>
- William C. Wake، *Refactoring Workbook*، Addison-Wesley، 2003. <https://www.informit.com/store/refactoring-workbook-9780321109293>
- Mika Mäntylä وJari Vanhanen وCasper Lassenius، «A Taxonomy and an Initial Empirical Study of Bad Smells in Code»، وقائع المؤتمر الدولي لصيانة البرمجيات (ICSM)، IEEE، 2003. <https://doi.org/10.1109/ICSM.2003.1235447>
- Adam Tornhill، *Your Code as a Crime Scene*، Pragmatic Bookshelf، 2015. يُظهر كيف تجد النقاط الساخنة للتغيير واقتران التغيير في تاريخ التحكم في الإصدارات.
- Wikipedia، «Code smell». <https://en.wikipedia.org/wiki/Code_smell>
