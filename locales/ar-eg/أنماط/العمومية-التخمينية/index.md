---
title: العمومية التخمينية
slug: العمومية-التخمينية
category: code-smells
kind: code-smell
summary: خطافات، وتجريدات، ومعاملات، ونقاط توسيع أُضيفت لحاجات قد تظهر يومًا ما، تجعل كود اليوم أصعب قراءةً وتغييرًا.
aliases:
  - العمومية التخمينية
  - Speculative Generality
tags:
  - refactoring
  - simplicity
  - yagni
  - dispensables
related:
  - لن-تحتاج-إليه
  - العنصر-الكسول
  - الشيفرة-الميتة
  - طي-الهرمية
  - تضمين-دالة
  - تغيير-تصريح-الدالة
  - تأثير-المنصة-الداخلية
  - قاعدة-الثلاثة
---
# العمومية التخمينية

## ملخص

العمومية التخمينية مرونة مبنية لمستقبل لم يأتِ: صنف مجرد بتنفيذ واحد، أو سجل إضافات بإضافة واحدة، أو كائن خيارات لا يمرر أحد خياراته، أو معامل نوع هو دائمًا النوع نفسه. سمّى Martin Fowler وKent Beck الرائحة في *Refactoring* (1999)، متعرفَين عليها بعبارة «أظن أننا سنحتاج القدرة على فعل هذا النوع من الأشياء يومًا ما». وللعمومية كلفة حقيقية اليوم وفائدة افتراضية فقط، فالعلاج المعتاد إزالتها وإضافة المرونة لاحقًا، حين تخبرك حاجة ملموسة بالشكل الذي ينبغي أن تأخذه.

## الأعراض

- واجهة أو صنف مجرد بتنفيذ واحد بالضبط، ولا بديل اختبار ولا تنفيذ ثانٍ في الأفق.
- مصانع، وسجلات، وعمليات بحث عن استراتيجيات تُحلّ دائمًا إلى الكائن نفسه.
- معاملات، أو خيارات، أو مفاتيح إعداد يمررها كل مستدعٍ بالقيمة نفسها، أو لا يمررها أبدًا.
- معاملات أنواع (`Exporter<TRecord, TOutput>`) تُنشأ بمجموعة واحدة بالضبط من الأنواع.
- طرق «خطاف» (`beforeSave`، `afterExport`) تنفيذها الافتراضي لا يفعل شيئًا ولا يتجاوزها أي صنف فرعي.
- دوال أو فروع لا تستدعيها إلا اختبارات الوحدة. ويخص Fowler هذا بالذكر: حين يكون المستخدمون الوحيدون لقطعة كود حالات اختبارها، احذف الاختبارات والكود معًا.
- أسماء مثل `GenericHandler`، و`BaseManager`، و`AbstractProcessorFactory` لأشياء تعالج، أو تدير، أو تعالج شيئًا ملموسًا واحدًا.

## لماذا يضر

**يجعل الحالة البسيطة صعبة الرؤية.** يجب على القرّاء العمل عبر طبقات تجريد ليكتشفوا أن هناك، عمليًا، مسارًا واحدًا. ويختبئ السلوك الحقيقي خلف آلية مقصودة لدعم سلوك غير موجود.

**تدفع ثمنه في كل تغيير.** كل خيار غير مستخدم فرع يجب إبقاؤه صحيحًا. وكل نقطة توسيع واجهة يجب إبقاؤها مستقرة. وحين تتغير المتطلبات في اتجاه لم يتوقعه أحد، وهو ما يحدث معظم الوقت، يجب الالتفاف حول البنية التخمينية أو هدمها قبل إجراء التغيير الحقيقي.

**يخمّن المستقبل، وعادةً يخطئ.** محور التغيير الذي استعددت له (صيغ تصدير جديدة، مثلًا) نادرًا ما يكون الذي يصل (جهة تنظيمية تريد صيغة تاريخ مختلفة وتهريبًا سليمًا). ومبدأ [لن تحتاج إليه](../لن-تحتاج-إليه/) من Extreme Programming استجابة لهذا بالضبط: يسرد مقال Fowler عن [YAGNI](https://en.wikipedia.org/wiki/You_aren%27t_gonna_need_it) كلفة بناء الميزة، وكلفة تأخير الميزات المهمة الآن، وكلفة حمل الكود، ويشير إلى أن حتى التخمين الصحيح كثيرًا ما يكون أرخص بناءً لاحقًا.

**يضلل بشأن المجال.** سجل مصدّرات يخبر القادمين الجدد بأن النظام يدعم صيغًا كثيرة. وسيصدّق أحدهم ذلك يومًا ويبني على مسار لم يجرّبه أحد.

**يمكن أن ينمو إلى منصة.** إن أُخذت قابلية الإعداد التخمينية بعيدًا بما يكفي، تتحول إلى [تأثير المنصة الداخلية](../تأثير-المنصة-الداخلية/): نسخة محلية الصنع أسوأ من اللغة أو إطار العمل الذي تملكه أصلًا.

## الأسباب

- **النوايا الحسنة والتدريب على التصميم.** يطبّق المطورون الذين تعلموا «البرمجة للواجهات» أو «التصميم للتوسيع» تلك القواعد قبل وجود حالة ثانية.
- **الخوف من التغيير.** إن كان تغيير الكود مكلفًا (بلا اختبارات، ونشر بطيء، وعملية مراجعة تعاقب التقلب)، يحاول الناس بناء كل تغيير مستقبلي مقدمًا. والاختبارات الجيدة والتسليم السريع يقللان الإغراء.
- **متطلبات ضبابية.** «قد ندعم صيغًا أخرى» في اجتماع تخطيط تصبح تجريدًا، حتى لو لم يجدول أحد الصيغة الثانية أبدًا.
- **حسد أطر العمل.** يقلد كود التطبيق قابلية توسيع المكتبات التي يستخدمها، رغم أن للتطبيق مجموعة واحدة معروفة من المستدعين.
- **خطط مهجورة.** كان التنفيذ الثاني مخططًا فعلًا، ثم أُلغي؛ وبقيت السقالات.

## مثال

تصدّر منصة مدفوعات التسويات اليومية ملفَّ CSV لفريق المالية. وتوقع المؤلف الأصلي صيغًا أكثر وأنواع سجلات أكثر، فبنى إطار عمل صغيرًا.

```typescript
interface Settlement {
  id: string;
  merchantId: string;
  amountCents: number;
  currency: string;
  settledAt: Date;
}

interface ExportOptions {
  delimiter?: string;
  encoding?: "utf-8" | "utf-16le"; // never read
  compression?: "none" | "gzip";   // never read
  includeHeader?: boolean;
  dateFormatter?: (date: Date) => string;
}

interface Exporter<TRecord, TOutput> {
  readonly format: string;
  export(records: readonly TRecord[], options: ExportOptions): TOutput;
}

abstract class AbstractExporter<TRecord, TOutput> implements Exporter<TRecord, TOutput> {
  abstract readonly format: string;

  protected beforeExport(records: readonly TRecord[]): readonly TRecord[] {
    return records;
  }

  protected afterExport(output: TOutput): TOutput {
    return output;
  }

  export(records: readonly TRecord[], options: ExportOptions): TOutput {
    return this.afterExport(this.doExport(this.beforeExport(records), options));
  }

  protected abstract doExport(records: readonly TRecord[], options: ExportOptions): TOutput;
}

class SettlementCsvExporter extends AbstractExporter<Settlement, string> {
  readonly format = "csv";

  protected doExport(records: readonly Settlement[], options: ExportOptions): string {
    const delimiter = options.delimiter ?? ",";
    const formatDate = options.dateFormatter ?? ((date: Date) => date.toISOString());
    const header = ["id", "merchant_id", "amount", "currency", "settled_at"].join(delimiter);
    const rows = records.map((s) =>
      [s.id, s.merchantId, (s.amountCents / 100).toFixed(2), s.currency, formatDate(s.settledAt)].join(delimiter),
    );
    return ((options.includeHeader ?? true) ? [header, ...rows] : rows).join("\n");
  }
}

class ExporterRegistry {
  private readonly exporters = new Map<string, Exporter<unknown, unknown>>();

  register(exporter: Exporter<unknown, unknown>): void {
    this.exporters.set(exporter.format, exporter);
  }

  get<TRecord, TOutput>(format: string): Exporter<TRecord, TOutput> {
    const exporter = this.exporters.get(format);
    if (!exporter) throw new Error(`No exporter for format "${format}"`);
    return exporter as Exporter<TRecord, TOutput>;
  }
}

// The only call site in the codebase:
const registry = new ExporterRegistry();
registry.register(new SettlementCsvExporter());
declare const settlements: Settlement[];
const csv = registry.get<Settlement, string>("csv").export(settlements, { encoding: "utf-8", compression: "none" });
```

بعد عامين، ما زالت هناك صيغة واحدة ونوع سجل واحد. لا تُتجاوز الخطافات أبدًا، و`encoding` و`compression` تُمرَّران لكن تُتجاهلان، ويحتاج السجل تحويلًا غير مفحوص ليعمل أصلًا. وفي الأثناء الميزة الوحيدة التي احتاجها فريق المالية فعلًا، وضع الحقول التي تحتوي فواصل بين علامات اقتباس، مفقودة، لأن أحدًا لم يستطع رؤية المسار البسيط بوضوح كافٍ ليلاحظ.

إزالة التخمين بـ[طي الهرمية](../طي-الهرمية/)، و[تضمين صنف](../تضمين-صنف/)، و[تغيير تصريح الدالة](../تغيير-تصريح-الدالة/) تترك دالة تؤدي المهمة بالضبط، مع قاعدة التهريب من [RFC 4180](https://www.rfc-editor.org/rfc/rfc4180):

```typescript
const CSV_HEADER = ["id", "merchant_id", "amount", "currency", "settled_at"];

const escapeCsvField = (value: string): string =>
  /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;

export function settlementsToCsv(settlements: readonly Settlement[]): string {
  const rows = settlements.map((s) => [
    s.id,
    s.merchantId,
    (s.amountCents / 100).toFixed(2),
    s.currency,
    s.settledAt.toISOString(),
  ]);
  return [CSV_HEADER, ...rows]
    .map((fields) => fields.map(escapeCsvField).join(","))
    .join("\r\n");
}
```

ويقول المستدعي الآن ما يفعله:

```typescript
interface SettlementStore {
  listSettledOn(day: string): Promise<Settlement[]>;
}

interface ReportBucket {
  put(key: string, body: string): Promise<void>;
}

export async function publishDailySettlementReport(
  store: SettlementStore,
  bucket: ReportBucket,
  day: string,
): Promise<void> {
  const settlements = await store.listSettledOn(day);
  await bucket.put(`settlements/${day}.csv`, settlementsToCsv(settlements));
}
```

إن طُلب تصدير JSON الربع القادم، ستكتب `settlementsToJson` بجانبها. وإن وصلت صيغة ثالثة، تقترح [قاعدة الثلاثة](../قاعدة-الثلاثة/) أن تلك اللحظة للبحث عن تجريد مشترك، وبحلولها ستعرف ما الذي يتغير فعلًا.

## عمليات إعادة الهيكلة المفيدة

- [طي الهرمية](../طي-الهرمية/): ادمج صنفًا مجردًا في صنفه الفرعي الوحيد.
- [تضمين دالة](../تضمين-دالة/) و[تضمين صنف](../تضمين-صنف/): أزل التفويضات، والأغلفة، والسجلات التي تُحلّ دائمًا إلى هدف واحد.
- [تغيير تصريح الدالة](../تغيير-تصريح-الدالة/): أزل المعاملات والخيارات غير المستخدمة، وأسقط معاملات الأنواع التي لا تتغير أبدًا.
- [إزالة الشيفرة الميتة](../إزالة-الشيفرة-الميتة/): احذف الخطافات التي لا يتجاوزها أحد والدوال التي لا تستدعيها إلا الاختبارات، مع تلك الاختبارات.
- [إدخال حالة خاصة](../إدخال-حالة-خاصة/) *ليس* الإصلاح هنا، رغم أنه يُظن أحيانًا كذلك؛ فهو يعالج تنوعًا حقيقيًا متكررًا، وهو عكس التنوع التخميني.

## متى تستخدمه

تحمّل بعض العمومية خيار معقول حين:

- تبني مكتبة، أو إطار عمل، أو واجهة برمجية عامة لا تستطيع رؤية مستدعيها أو تغييرهم. ونقاط التوسيع هناك تخدم مستخدمين حقيقيين مجهولين، وإزالتها لاحقًا تغيير كاسر.
- تنفيذ ثانٍ مجدول وممول، لا متخيل فحسب، مثل ترحيل من مزوّد دفع إلى آخر جارٍ بالفعل.
- التجريد نقطة فصل للاختبار تستخدمها اليوم، مثل واجهة لساعة أو خدمة خارجية حتى توفر الاختبارات بديلًا مزيفًا.
- العمومية مجانية: نوع من المكتبة المعيارية أو ميزة لغة لا تكلف شيئًا لقراءتها، بخلاف إطار عمل مبني يدويًا.
- تغيير الكود لاحقًا مكلف حقًا وخارج سيطرتك، مثل برامج ثابتة شُحنت على أجهزة أو مخطط قاعدة بيانات تتشاركه عدة منظمات.

## متى لا تستخدمه

أزل العمومية بدلًا من تحمّلها حين:

- يكون كود تطبيق بمجموعة واحدة معروفة من المستدعين، تستطيع تغييرهم كلهم.
- المستخدمون الوحيدون لتجريد، أو معامل، أو فرع اختباراته هو.
- يعيق تغييرًا تحتاج إجراءه الآن، أو يخفي ميزة مفقودة (كما مع تهريب CSV أعلاه).
- يسأل القرّاء مرارًا «ما الذي يستخدم هذا أيضًا؟» والإجابة لا شيء.
- تحتاج قابلية التوسيع تحويلات، أو `unknown`، أو `any` لتجتاز فحص الأنواع، علامة على أنها تنمذج تنوعًا غير موجود.

## أنماط ذات صلة

- [لن تحتاج إليه](../لن-تحتاج-إليه/): المبدأ الذي تنتهكه هذه الرائحة؛ وتغطي صفحته اقتصاديات تأجيل الميزات.
- [العنصر الكسول](../العنصر-الكسول/): الرائحة الأوسع للعناصر التي تفعل القليل جدًا. والعمومية التخمينية كسل بسبب محدد، حاجة مستقبلية متخيلة.
- [الشيفرة الميتة](../الشيفرة-الميتة/): الكود التخميني الذي لا يُنفذ إطلاقًا عبر إلى الشيفرة الميتة.
- [قاعدة الثلاثة](../قاعدة-الثلاثة/): محفز عملي لمتى تعمّم: انتظر الحالة الملموسة الثالثة.
- [تأثير المنصة الداخلية](../تأثير-المنصة-الداخلية/): قابلية الإعداد التخمينية محمولة إلى أقصاها.
- [الطلاء بالذهب](../الطلاء-بالذهب/): القريب على مستوى المشروع، إضافة ميزات لم يطلبها أحد بدلًا من مرونة لا يستخدمها أحد.
- [أبقها بسيطة](../أبقها-بسيطة/): المبدأ العام خلف إزالة البنية غير اللازمة.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018، الفصل 3، «Bad Smells in Code» (مع Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Yagni»، martinfowler.com، 2015. <https://martinfowler.com/bliki/Yagni.html>
- Kent Beck مع Cynthia Andres، *Extreme Programming Explained: Embrace Change*، الطبعة الثانية، Addison-Wesley، 2004.
- Sandi Metz، «The Wrong Abstraction»، 2016. <https://sandimetz.com/blog/2016/1/20/the-wrong-abstraction>
- Martin Fowler، «Collapse Hierarchy»، كتالوج Refactoring. <https://refactoring.com/catalog/collapseHierarchy.html>
- Joshua Kerievsky، *Refactoring to Patterns*، Addison-Wesley، 2004. يحتج للتطور نحو الأنماط مع ظهور الحاجات بدلًا من بنائها مقدمًا.
- Mika Mäntylä وJari Vanhanen وCasper Lassenius، «A Taxonomy and an Initial Empirical Study of Bad Smells in Code»، وقائع المؤتمر الدولي لصيانة البرمجيات (ICSM)، IEEE، 2003.
- Wikipedia، «You aren't gonna need it». <https://en.wikipedia.org/wiki/You_aren%27t_gonna_need_it>
- Wikipedia، «Rule of three (computer programming)». <https://en.wikipedia.org/wiki/Rule_of_three_(computer_programming)>
