---
title: طريقة القالب
slug: طريقة-القالب
category: object-oriented-design
kind: pattern
summary: عرّف هيكل الخوارزمية مرة واحدة في صنف أساسي ودع الأصناف الفرعية تملأ خطوات محددة، فيبقى التسلسل العام ثابتًا بينما تتغير التفاصيل.
aliases:
  - الطريقة القالبية
  - Template Method
tags:
  - gof
  - behavioral
  - inheritance
  - frameworks
related:
  - الاستراتيجية
  - طريقة-المصنع
  - مبدأ-هوليوود
  - التركيب-بدلًا-من-الوراثة
  - استخراج-صنف-أعلى
  - الإرث-المرفوض
  - مشكلة-اليويو
  - مبدأ-استبدال-ليسكوف
---
# طريقة القالب

## ملخص

تضع الطريقة القالبية المخطط الثابت لخوارزمية في طريقة واحدة من صنف أساسي، وتترك بعض الخطوات مجردة، أو قابلة لإعادة التعريف بقيمة افتراضية، لتوفّرها الأصناف الفرعية. يتحكم الصنف الأساسي في الترتيب والثوابت؛ ولا تفعل الأصناف الفرعية سوى ملء الفراغات. وهي النمط الكامن خلف أغلب أطر العمل من نوع «وسّع هذا الصنف وأعد تعريف هذه الطرق»، والاستخدام الرئيسي لـ[الوراثة](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)) الذي ما زال صامدًا جيدًا.

## الغرض

تعريف هيكل الخوارزمية في عملية، مع تأجيل بعض الخطوات إلى الأصناف الفرعية، حتى تستطيع الأصناف الفرعية إعادة تعريف خطوات معيّنة دون تغيير بنية الخوارزمية. وهذا قريب من صياغة كتاب [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns).

## المشكلة

يستورد متجر إلكتروني بيانات المنتجات كل ليلة من عدة مصادر. يضع أحد المورّدين ملف CSV على عنوان URL. ويكشف شريك في السوق واجهة JSON. ومصدر ثالث، سيُضاف في الربع القادم، سيرسل XML.

كتب كل عملية استيراد مطوّر مختلف، ونمّى كلٌّ منها نسخته الخاصة من الخطوات نفسها: اجلب البيانات الخام، وحللها إلى سجلات منتجات، وتحقق من كل سجل، واكتب الجيدة في الفهرس، وأبلغ بما حدث. ومع الوقت تباعدت النسخ. يرفض استيراد CSV الأسعار السالبة؛ ونسي استيراد JSON ذلك. ويكتب استيراد JSON في دفعة واحدة؛ ويكتب استيراد CSV صفًا صفًا وهو أبطأ بعشر مرات. ولا يبلّغ عن الصفوف المتخطاة إلا واحد منهما، فتُظهر لوحة العمليات أرقامًا لا يمكن مقارنتها. وحين طلب فريق الفهرس أن يسجّل كل استيراد مدته، اضطرت ثلاثة ملفات إلى التغيير، وفات أحدها.

الخطوات التي تختلف فعلًا صغيرة: كيف تجلب، وكيف تحلل. وكل ما حولها (التحقق، والكتابة، والإبلاغ، والتوقيت) ينبغي أن يكون متطابقًا ومكتوبًا مرة واحدة. تريد طريقة لتثبيت التسلسل والخطوات المشتركة في مكان واحد مع ترك كل مصدر يوفّر جلبه وتحليله الخاصين.

## السياق والقوى المؤثرة

- **تسلسل مستقر بخطوات متغيرة.** ترتيب العمليات هو نفسه لكل متغير؛ ولا تختلف إلا بعض الخطوات.
- **يجب أن تصمد الثوابت لكل المتغيرات.** يجب ألا يتخطى صنف فرعي جديد التحقق ومعالجة الأخطاء والإبلاغ.
- **سبّب التكرار انجرافًا بالفعل.** تختلف نسخ سير العمل نفسه بطرق لم يقصدها أحد.
- **ينبغي أن يفعل الموسِّعون الحد الأدنى.** ينبغي أن تعني إضافة مصدر كتابة طريقتين، لا إعادة تطبيق سير العمل.
- **الوراثة تربط بإحكام.** تعتمد الأصناف الفرعية على أحشاء الصنف الأساسي وترتيب استدعائه، والتغييرات في الصنف الأساسي تتموج إلى الأسفل.
- **قد لا تساعد اللغة.** ليس في TypeScript كلمة مفتاحية `final`، فلا شيء يمنع صنفًا فرعيًا من إعادة تعريف الطريقة القالبية نفسها.

## الحل

اكتب الخوارزمية مرة واحدة طريقةً في صنف أساسي مجرد: الطريقة القالبية. واجعلها تستدعي مجموعة من طرق الخطوات بالترتيب. وعلّم الخطوات التي يجب أن يوفّرها كل صنف فرعي مجردةً. وامنح الخطوات الاختيارية تطبيقًا افتراضيًا يجوز للأصناف الفرعية إعادة تعريفه؛ وتُسمّى هذه طرق الارتكاز (hooks). تطبّق الأصناف الفرعية الخطوات المجردة وتعيد تعريف نقاط الارتكاز التي تهمها، ولا تعيد أبدًا تعريف الطريقة القالبية نفسها.

المشاركون هم:

- **الصنف المجرد**: يعرّف الطريقة القالبية (`run` أدناه) ويصرّح بالعمليات الأولية التي تستدعيها.
- **العمليات الأولية**: خطوات مجردة يجب أن تطبّقها الأصناف الفرعية، مثل `fetchRaw` و`parse`.
- **نقاط الارتكاز**: خطوات بقيمة افتراضية معقولة، غالبًا فارغة، يجوز للأصناف الفرعية إعادة تعريفها، مثل `shouldSkip` و`afterImport`.
- **الأصناف الملموسة**: تطبّق العمليات الأولية وأي نقاط ارتكاز، مثل `SupplierCsvImport` و`PartnerApiImport`.

يتدفق التحكم من الصنف الأساسي إلى الصنف الفرعي، لا العكس. لا يستدعي الصنف الفرعي إطار العمل؛ بل يستدعي إطار العمل الصنف الفرعي حين يحين الوقت. ويُعرف هذا العكس بـ[مبدأ هوليوود](../مبدأ-هوليوود/) («لا تتصل بنا، سنتصل بك»)، وهو شكل مصغّر من [عكس التحكم](https://en.wikipedia.org/wiki/Inversion_of_control).

## البنية

```mermaid
classDiagram
    class CatalogImport {
        <<abstract>>
        +run() Promise~ImportSummary~
        #fetchRaw()* Promise~string~
        #parse(raw)* ProductRecord[]
        #shouldSkip(record) boolean
        #afterImport(summary) Promise~void~
    }
    class SupplierCsvImport {
        #fetchRaw() Promise~string~
        #parse(raw) ProductRecord[]
        #shouldSkip(record) boolean
    }
    class PartnerApiImport {
        #fetchRaw() Promise~string~
        #parse(raw) ProductRecord[]
        #afterImport(summary) Promise~void~
    }
    CatalogImport <|-- SupplierCsvImport
    CatalogImport <|-- PartnerApiImport
```

يستدعي مستدعٍ `run()` على أي استيراد. ولا تعيش `run()` إلا في `CatalogImport`: تستدعي `fetchRaw`، ثم `parse`، ثم لكل سجل `shouldSkip` والتحقق المشترك، ثم تكتب، ثم `afterImport`. والطرق المعلّمة بنجمة مجردة ويجب أن يوفّرها كل صنف فرعي؛ والأخرى نقاط ارتكاز بقيم افتراضية. ولا ترى الأصناف الفرعية التسلسل أبدًا، بل خطواتها فقط.

## مثال

يملك الصنف الأساسي سير العمل وقواعد التحقق والتوقيت والتقرير. ولا تستطيع الأصناف الفرعية نسيان أي منها.

```typescript
interface ProductRecord {
  sku: string;
  name: string;
  priceCents: number;
  stock: number;
}

interface ImportSummary {
  source: string;
  imported: number;
  skipped: number;
  rejected: { row: number; reason: string }[];
  durationMs: number;
}

interface ProductRepository {
  upsertMany(records: readonly ProductRecord[]): Promise<void>;
}

function validationProblem(r: ProductRecord): string | undefined {
  if (!/^[A-Z0-9-]{3,32}$/.test(r.sku)) return `invalid SKU "${r.sku}"`;
  if (!Number.isInteger(r.priceCents) || r.priceCents < 0) return "price must be a non-negative integer";
  if (!Number.isInteger(r.stock) || r.stock < 0) return "stock must be a non-negative integer";
  return undefined;
}

abstract class CatalogImport {
  protected abstract readonly source: string;

  constructor(private readonly repository: ProductRepository) {}

  // The template method. Subclasses must not override it.
  async run(): Promise<ImportSummary> {
    const started = Date.now();
    const records = this.parse(await this.fetchRaw());

    const accepted: ProductRecord[] = [];
    const rejected: ImportSummary["rejected"] = [];
    let skipped = 0;

    records.forEach((record, index) => {
      if (this.shouldSkip(record)) {
        skipped++;
        return;
      }
      const problem = validationProblem(record);
      if (problem) rejected.push({ row: index + 1, reason: problem });
      else accepted.push(record);
    });

    await this.repository.upsertMany(accepted);

    const summary: ImportSummary = {
      source: this.source,
      imported: accepted.length,
      skipped,
      rejected,
      durationMs: Date.now() - started,
    };
    await this.afterImport(summary);
    return summary;
  }

  // Primitive operations: every import must supply these.
  protected abstract fetchRaw(): Promise<string>;
  protected abstract parse(raw: string): ProductRecord[];

  // Hooks: sensible defaults, override when needed.
  protected shouldSkip(_record: ProductRecord): boolean {
    return false;
  }
  protected async afterImport(_summary: ImportSummary): Promise<void> {}
}
```

كل استيراد ملموس صغير ولا يقول إلا ما يختلف في مصدره:

```typescript
class SupplierCsvImport extends CatalogImport {
  protected readonly source = "acme-supplier-csv";

  constructor(repository: ProductRepository, private readonly feedUrl: string) {
    super(repository);
  }

  protected async fetchRaw(): Promise<string> {
    const response = await fetch(this.feedUrl, { signal: AbortSignal.timeout(30_000) });
    if (!response.ok) throw new Error(`feed download failed: ${response.status}`);
    return response.text();
  }

  // Header: sku,name,price,stock. The supplier never quotes fields.
  protected parse(raw: string): ProductRecord[] {
    return raw
      .trim()
      .split("\n")
      .slice(1)
      .map((line) => {
        const [sku = "", name = "", price = "", stock = ""] = line.split(",");
        return { sku, name, priceCents: Math.round(Number(price) * 100), stock: Number(stock) };
      });
  }

  // The supplier includes sample rows for its own testing.
  protected shouldSkip(record: ProductRecord): boolean {
    return record.sku.startsWith("SAMPLE-");
  }
}

class PartnerApiImport extends CatalogImport {
  protected readonly source = "marketplace-partner-api";

  constructor(
    repository: ProductRepository,
    private readonly baseUrl: string,
    private readonly token: string,
    private readonly notify: (message: string) => Promise<void>,
  ) {
    super(repository);
  }

  protected async fetchRaw(): Promise<string> {
    const response = await fetch(new URL("/v1/products?status=active", this.baseUrl), {
      headers: { authorization: `Bearer ${this.token}` },
    });
    if (!response.ok) throw new Error(`partner API failed: ${response.status}`);
    return response.text();
  }

  protected parse(raw: string): ProductRecord[] {
    const body = JSON.parse(raw) as { items: { id: string; title: string; price_cents: number; qty: number }[] };
    return body.items.map((i) => ({ sku: i.id, name: i.title, priceCents: i.price_cents, stock: i.qty }));
  }

  // The partner wants to hear about rejected rows so they can fix their data.
  protected async afterImport(summary: ImportSummary): Promise<void> {
    if (summary.rejected.length > 0) {
      await this.notify(`${summary.rejected.length} products rejected in tonight's import`);
    }
  }
}
```

يعامل المجدول كل استيراد بالطريقة نفسها:

```typescript
class InMemoryProducts implements ProductRepository {
  readonly bySku = new Map<string, ProductRecord>();
  async upsertMany(records: readonly ProductRecord[]): Promise<void> {
    for (const r of records) this.bySku.set(r.sku, r);
  }
}

const catalog = new InMemoryProducts();
const imports: CatalogImport[] = [
  new SupplierCsvImport(catalog, "https://feeds.acme-supplies.example/products.csv"),
  new PartnerApiImport(catalog, "https://api.partner.example", "token-from-vault", async (m) => console.warn(m)),
];

for (const job of imports) {
  const s = await job.run();
  console.log(`${s.source}: ${s.imported} imported, ${s.skipped} skipped, ${s.rejected.length} rejected in ${s.durationMs} ms`);
}
```

حين يطلب فريق الفهرس قاعدة جديدة في المرة القادمة، مثل رفض المنتجات ذات الأسماء الفارغة، يذهب التغيير إلى دالة واحدة ويلتقطه كل استيراد.

وللمقارنة، إليك الفكرة نفسها بالتركيب بدلًا من الوراثة. يصبح الهيكل دالة وتصبح الخطوات كائنًا من الدوال، وهذا [الاستراتيجية](../الاستراتيجية/) مطبّقة على كل خطوة:

```typescript
interface ImportSteps {
  source: string;
  fetchRaw(): Promise<string>;
  parse(raw: string): ProductRecord[];
  shouldSkip?(record: ProductRecord): boolean;
}

async function runImport(steps: ImportSteps, repository: ProductRepository): Promise<number> {
  const records = steps.parse(await steps.fetchRaw()).filter((r) => !steps.shouldSkip?.(r));
  const valid = records.filter((r) => validationProblem(r) === undefined);
  await repository.upsertMany(valid);
  return valid.length;
}
```

تثبّت النسختان التسلسل في مكان واحد. تمنحك نسخة الصنف وصولًا محميًا وموطنًا طبيعيًا لطرق المساعدة المشتركة؛ ونسخة الدالة أسهل في الاختبار والجمع وإعادة التهيئة وقت التشغيل.

## متى تستخدمه

- حين تطبّق عدة أصناف الخوارزمية نفسها بفروق صغيرة، وبدأت الأجزاء المكررة تنجرف.
- حين تكتب إطار عمل أو مكتبة وتريد تقديم نقاط توسيع مع ضمان أن الإعداد والتفكيك ومعالجة الأخطاء أو التسجيل تعمل دائمًا.
- حين يكون ترتيب الخطوات ثابتًا يجب أن تحميه، مثل «تحقق قبل الكتابة» أو «حرّر القفل دائمًا».
- حين تكون المتغيرات بطبيعتها عائلة من الأنواع تتشارك صنفًا أساسيًا أصلًا.
- حين تريد تقديم نقاط توسيع اختيارية (نقاط ارتكاز) بقيم افتراضية معقولة فلا تعيد أغلب الأصناف الفرعية تعريف أي شيء.
- أطر الاختبار ذات الإعداد والتفكيك حول كل اختبار، أو معالجات الطلبات التي توزّع على معالجات لكل طريقة.

## متى لا تستخدمه

- حين تحتاج المتغيرات إلى التغير وقت التشغيل أو إلى الجمع. فالوراثة تثبّت الاختيار عند الإنشاء؛ أما [الاستراتيجية](../الاستراتيجية/) فتتيح لك تبديل الخطوات أو تركيبها.
- حين تتغير خطوات مستقلة كثيرة. فخمس نقاط ارتكاز لكلٍّ منها تطبيقان أو ثلاثة تحتاج إلى صنف فرعي لكل تركيبة؛ مرّر الخطوات كائنات منفصلة بدلًا من ذلك.
- حين تفضّل اللغة أو قاعدة الشيفرة الدوال. فتمرير استدعاء رد إلى دالة هو النمط نفسه بآلية أقل؛ انظر [التركيب بدلًا من الوراثة](../التركيب-بدلًا-من-الوراثة/).
- حين ستحتاج الأصناف الفرعية إلى إعادة تعريف أغلب الخطوات. فحينها لا يوجد هيكل مشترك، بل اسم مشترك فقط، وتحصل على [الإرث المرفوض](../الإرث-المرفوض/).
- حين يكون التسلسل الهرمي عميقًا أصلًا. فكل مستوى يضيف خطوات أو يعيد تعريفها يجعل تتبع التدفق أصعب، وهذه [مشكلة اليويو](../مشكلة-اليويو/).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تُكتب الخوارزمية وثوابتها مرة واحدة | ترتبط الأصناف الفرعية بإحكام بالصنف الأساسي وترتيب استدعائه |
| لا تطبّق الأصناف الفرعية إلا ما يختلف | يتوزع التدفق على أصناف؛ ويجب أن تقرأ صعودًا ونزولًا في التسلسل الهرمي |
| تمنح نقاط الارتكاز نقاط توسيع اختيارية بقيم افتراضية | قد يكسر تغيير الصنف الأساسي الأصناف الفرعية بطرق مفاجئة (مشكلة الصنف الأساسي الهش) |
| تستطيع أطر العمل ضمان الإعداد والتنظيف | يُثبَّت المتغير حين يُنشأ الكائن ولا يمكن تغييره وقت التشغيل |
| مألوفة لأغلب المطورين؛ وآليتها الإضافية قليلة | لا شيء في TypeScript يمنع صنفًا فرعيًا من إعادة تعريف الطريقة القالبية نفسها |

التوتر المحوري بين الوراثة والتركيب. الطريقة القالبية أنظف استخدام مشروع للوراثة: يحتفظ الصنف الأساسي بالتحكم، وتوفّر الأصناف الفرعية قطعًا صغيرة محددة جيدًا. لكنها ما زالت ترث كلف الوراثة: الترابط المحكم، و[الصنف الأساسي الهش](https://en.wikipedia.org/wiki/Fragile_base_class)، والخيارات المجمّدة عند الإنشاء. استخدمها حين تكون عائلة المتغيرات مستقرة والصنف الأساسي مصممًا للتوسيع. وحين تتكاثر المتغيرات على عدة محاور، أو تحتاج إلى تغيير السلوك وقت التشغيل، انقل الخطوات إلى كائنات تمررها.

## ملاحظات التنفيذ

- **احمِ الطريقة القالبية.** تفتقر TypeScript إلى `final`. وثّق ذلك، وفكّر في قاعدة تدقيق، أو أبقِ الهيكل في دالة مستقلة تستدعي الصنف الفرعي، فتستحيل إعادة تعريفه.
- **قلّل العمليات الأولية.** كل خطوة مجردة عبء على كل صنف فرعي. فضّل خطوات مجردة قليلة ونقاط ارتكاز قليلة على خطوات صغيرة كثيرة.
- **سمِّ الخطوات بأدوارها.** البادئات مثل `do` للعمليات الأولية (كما في `doGet`) أو `before` و`after` لنقاط الارتكاز تخبر كاتبي الأصناف الفرعية بما يجب وما يجوز لهم إعادة تعريفه.
- **اجعل تجاهل نقاط الارتكاز آمنًا.** ينبغي أن تكون القيمة الافتراضية لنقطة الارتكاز عدم فعل شيء أو السلوك الشائع. ولا ينبغي أن تحتاج الأصناف الفرعية التي تعيد تعريف نقطة ارتكاز إلى استدعاء `super`؛ فإن احتاجت، فمن السهل نسيان ذلك.
- **أبقِ الخطوات محمية.** الخطوات ليست جزءًا من الواجهة العامة. يستخدم المستدعون الطريقة القالبية؛ وتطبّق الأصناف الفرعية الخطوات. وهذا يُبقي الأصناف الفرعية ملتزمة بـ[مبدأ استبدال ليسكوف](../مبدأ-استبدال-ليسكوف/)، إذ يقدّم كل صنف فرعي العقد العام نفسه.
- **اجمعها مع طريقة المصنع.** الخطوة التي تنشئ كائنًا هي [طريقة المصنع](../طريقة-المصنع/)، الحالة الخاصة الإنشائية من هذا النمط.
- **اختبر الهيكل بصنف فرعي أدنى.** يمارس صنف فرعي للاختبار بنتائج جاهزة لـ`fetchRaw` و`parse` المنطق المشترك دون الشبكة. واختبر كل خطوة ملموسة مباشرة أيضًا.
- **الوصول بإعادة الهيكلة.** حين يكون لصنفين طرق متشابهة، طبّق [استخراج صنف أعلى](../استخراج-صنف-أعلى/) ثم ارفع التسلسل المشترك إلى طريقة قالبية، تاركًا الفروق خطوات.

## استخدامات معروفة

- يطلب `java.util.AbstractList` في Java من الأصناف الفرعية `get` و`size` ويبني التكرار والبحث والتساوي فوقهما.
- يطبّق `java.io.InputStream` في Java طريقة القراءة الجماعية `read(byte[], int, int)` بالاعتماد على `read()` المجردة أحادية البايت.
- توزّع `HttpServlet.service` في واجهة Jakarta Servlet (سابقًا Java) على طرق قابلة لإعادة التعريف `doGet` و`doPost` وما يتصل بها.
- يشغّل `TestCase` في JUnit 3 `setUp` والاختبار و`tearDown` بترتيب ثابت؛ ويتبع `unittest.TestCase` في Python الشكل نفسه.
- مكوّنات الأصناف في React، حيث يستدعي إطار العمل طرق دورة الحياة مثل `componentDidMount` و`render` التي يعيد الصنف الفرعي تعريفها.

## أنماط ذات صلة

- [الاستراتيجية](../الاستراتيجية/): تغيّر الخوارزمية كلها، أو خطوة منها، عبر التركيب؛ أما الطريقة القالبية فتغيّر الخطوات عبر الوراثة.
- [طريقة المصنع](../طريقة-المصنع/): خطوة في طريقة قالبية مهمتها إنشاء كائن.
- [مبدأ هوليوود](../مبدأ-هوليوود/): يستدعي الصنف الأساسي الصنف الفرعي، لا العكس.
- [التركيب بدلًا من الوراثة](../التركيب-بدلًا-من-الوراثة/): المبدأ الذي يدعو إلى البديل القائم على الدوال حين تتكاثر المتغيرات.
- [استخراج صنف أعلى](../استخراج-صنف-أعلى/): إعادة الهيكلة التي تأتي أولًا عادةً، قبل تشكيل الطريقة القالبية.
- [الإرث المرفوض](../الإرث-المرفوض/): الرائحة حين تعيد الأصناف الفرعية تعريف أغلب الخطوات.
- [مشكلة اليويو](../مشكلة-اليويو/): ما يحدث حين تتراكب الطرق القالبية عبر تسلسل هرمي عميق.
- [مبدأ استبدال ليسكوف](../مبدأ-استبدال-ليسكوف/): العقد الذي يجب أن يحترمه كل صنف فرعي من القالب.

## المراجع وقراءات إضافية

- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. المدخل الأصلي للطريقة القالبية في الفهرس.
- Eric Freeman وElisabeth Robson، *Head First Design Patterns*، الطبعة الثانية، O'Reilly Media، 2020. يقدّم مبدأ هوليوود إلى جانب الطريقة القالبية.
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، Addison-Wesley، 1999. إعادة الهيكلة «Form Template Method» في الطبعة الأولى.
- Joshua Kerievsky، *Refactoring to Patterns*، Addison-Wesley، 2004. انظر «Form Template Method».
- Robert C. Martin، *Agile Software Development, Principles, Patterns, and Practices*، Prentice Hall، 2002. يقارن فصلٌ بين الطريقة القالبية والاستراتيجية بوصفهما حلّين للمشكلة نفسها بالوراثة والتفويض.
- Joshua Bloch، *Effective Java*، الطبعة الثالثة، Addison-Wesley، 2018. البند 18، «Favor composition over inheritance»، والبند 19، «Design and document for inheritance or else prohibit it».
- Refactoring.Guru، «Template Method». <https://refactoring.guru/design-patterns/template-method>
- ويكيبيديا، «Template method pattern». <https://en.wikipedia.org/wiki/Template_method_pattern>
