---
title: الأنابيب والمرشحات
slug: الأنابيب-والمرشحات
category: architecture
kind: pattern
summary: قسّم مهمة المعالجة إلى تسلسل من الخطوات المستقلة (المرشحات) تصلها قنوات (الأنابيب)، فتحوّل كل خطوة تيارًا من البيانات وتمرره.
aliases:
  - الأنابيب والمرشحات
  - خط المعالجة
  - معمارية الأنابيب والمرشحات
  - Pipes and Filters
  - Pipeline
  - Pipes-and-filters architecture
tags:
  - architecture-style
  - data-processing
  - streaming
  - composition
related:
  - قناة-الرسائل
  - سلسلة-المسؤولية
  - المُقسِّم
  - المُجمِّع
  - مُثري-المحتوى
  - الضغط-العكسي
  - قسيمة-التوجيه
  - المستهلكون-المتنافسون
---
# الأنابيب والمرشحات

## ملخص

يبني نمط الأنابيب والمرشحات نظامًا يعالج تيارًا من البيانات سلسلةً من خطوات معالجة صغيرة مستقلة. يقرأ كل مرشح المدخلات، ويحوّلها، ويكتب المخرجات؛ وتحمل الأنابيب البيانات من مرشح إلى التالي. ولأن المرشحات لا تتشارك إلا صيغة البيانات على الأنبوب، تستطيع إعادة ترتيبها، واستبدالها، وإعادة استخدامها، واختبارها، وتوسيعها واحدًا تلو الآخر.

## أسماء أخرى

خط المعالجة (Pipeline)، ومعمارية الأنابيب والمرشحات. وفي Unix هو ببساطة «[خط أنابيب](https://en.wikipedia.org/wiki/Pipeline_(Unix))»؛ وفي هندسة البيانات كثيرًا ما يظهر خط معالجة ETL (الاستخراج، والتحويل، والتحميل).

## الغرض

تقسيم مهمة تحوّل البيانات إلى تسلسل من الخطوات المكتفية ذاتيًا بواجهة موحدة، حتى يمكن تطوير الخطوات، وإعادة تركيبها، ونشرها باستقلال، وحتى تتدفق البيانات عبرها تدريجيًا.

## المشكلة

يستقبل موزع جملة ملفات طلبات من 300 عميل تجزئة كل ليلة. كل ملف تصدير CSV (قيم مفصولة بفواصل)، وتصدير كل عميل مختلف قليلًا. ودالة واحدة، `importOrders`، تقرأ ملفًا كاملًا إلى الذاكرة، وتحلله، وتصلح غرائب كل عميل، وتتحقق من رموز SKU (وحدات حفظ المخزون)، وتبحث عن الأسعار، وتطبّق خصومات العقود، وتحسب الضريبة، وتُدرج الصفوف في قاعدة بيانات الطلبات.

صارت تلك الدالة 1,400 سطر. وحين يغيّر عميل واحد صيغة تواريخه، يحرّر أحدهم منتصفها فيكسر حساب الخصم للجميع. وملف 2 جيجابايت من أكبر عميل يُنفد ذاكرة الاستيراد. والبحث عن الأسعار الجزء البطيء، لكنك لا تستطيع تشغيل المزيد منه بالتوازي دون تشغيل المزيد من كل شيء. ويريد الفريق إعادة استخدام منطق التحقق في واجهة الطلبات الآنية، لكنه متشابك مع تحليل الملفات. وحين يكون صف واحد مشوهًا، يفشل الملف كله.

العمل بطبيعته تسلسل من التحويلات. وقد أخفت الشيفرة ذلك التسلسل داخل خطوة أحادية واحدة.

## السياق والقوى المؤثرة

- **المهمة سلسلة من التحويلات.** كل مرحلة تأخذ بيانات بشكل وتنتج بيانات بشكل آخر.
- **الخطوات تتغير باستقلال.** قواعد التحليل تتغير لكل عميل؛ وقواعد التسعير لكل عقد؛ وقواعد الضرائب لكل ولاية قضائية.
- **ينبغي أن تكون الخطوات قابلة لإعادة الاستخدام والتركيب.** مرشح التحقق نفسه ينتمي إلى الاستيراد الليلي وإلى الواجهة الآنية.
- **قد تكون البيانات كبيرة أو بلا حدود.** تريد معالجة السجلات لحظة وصولها بدلًا من تحميل كل شيء أولًا.
- **للمراحل كلف مختلفة.** بعضها رخيص ومقيد بالمعالج، وبعضها بطيء ومقيد بالإدخال والإخراج، وتريد توسيعها منفصلة.
- **يجب احتواء الأخطاء.** ينبغي ألا يوقف سجل سيئ واحد الدفعة كلها.
- **مشاركة الحالة عبر الخطوات مغرية** وتقوّض كل ما سبق.

## الحل

قسّم المعالجة إلى **مرشحات**، يقوم كلٌّ منها بتحويل واحد، وصِلها بـ**أنابيب**، يحمل كلٌّ منها البيانات من مخرجات مرشح إلى مدخلات المرشح التالي.

المشاركون، كما يصفهم *Pattern-Oriented Software Architecture* (POSA1) و*Enterprise Integration Patterns*:

- **مصدر البيانات**: ينتج تيار المدخلات (قارئ ملفات، أو مستهلك طابور، أو مستشعر).
- **المرشح**: يقرأ من مدخلاته، ويحوّل البيانات (يحلل، ويتحقق، ويُثري، ويحوّل، ويجمّع، ويستبعد)، ويكتب إلى مخرجاته. ولا يعرف المرشح أي مرشح يجلس قبله أو بعده. وقد يكون عديم الحالة (سجل يدخل، سجل يخرج) أو يحتفظ بحالة محلية (الترتيب، والتجميع في دفعات).
- **الأنبوب**: مخزن مؤقت أو قناة بين مرشحين. داخل العملية قد يكون استدعاء دالة، أو مكرّرًا، أو تيارًا؛ وعبر العمليات هو طابور أو [قناة الرسائل](../قناة-الرسائل/). ويقرر الأنبوب هل تتدفق البيانات بالدفع أم بالسحب وكم يخزّن مؤقتًا.
- **مصبّ البيانات**: يستهلك المخرجات النهائية (قاعدة بيانات، أو ملف، أو رسالة صادرة).
- **خط المعالجة**: تركيب المصدر، والمرشحات، والمصب، ويُجمَّع عادةً في مكان واحد.

القاعدة التي تجعله يعمل: المرشحات لا تتواصل إلا عبر الأنابيب، باستخدام صيغة بيانات متفق عليها، ولا تتشارك أي حالة أخرى.

كيف يختلف هذا عن الأنماط المتشابهة:

- في [سلسلة المسؤولية](../سلسلة-المسؤولية/)، يقرر كل معالج هل يعالج الطلب وعادةً يعالجه معالج واحد؛ وفي الأنابيب والمرشحات يعالج كل مرشح كل عنصر يصله.
- يغلّف [المعترض](../المعترض/) أو مكدس البرمجيات الوسيطة طلبًا واستجابته حول معالج أساسي؛ ويتدفق خط المعالجة في اتجاه واحد، نحو مصب.
- [خط أنابيب الطلبات](../خط-أنابيب-الطلبات/) تقنية في الأنظمة الموزعة لإرسال عدة طلبات على اتصال واحد دون انتظار كل رد. وتتشارك كلمة «pipeline» ولا شيء آخر.
- تكدّس [المعمارية الطبقية](../المعمارية-الطبقية/) مستويات تجريد يستدعي بعضها بعضًا؛ والأنابيب والمرشحات تسلسل أندادًا يمررون البيانات.

## البنية

```mermaid
flowchart LR
    S[(Order files)] --> P1[Parse CSV]
    P1 -->|pipe| F2[Normalize customer quirks]
    F2 -->|pipe| F3[Validate]
    F3 -->|pipe| F4[Enrich with prices]
    F4 -->|pipe| F5[Batch]
    F5 -->|pipe| K[(Orders database)]
    F3 -. rejected rows .-> DL[(Rejects file)]
```

تتدفق السجلات من اليسار إلى اليمين. كل صندوق مرشح لا يعرف إلا شكل السجل الواصل على أنبوب مدخلاته والشكل الذي يكتبه إلى أنبوب مخرجاته. ويرسل المحقق الصفوف السيئة إلى قناة جانبية بدلًا من إفشال التشغيل. ولأن المراحل تعمل بالتزامن، قد يُدرج سجل في قاعدة البيانات بينما ما زالت سجلات لاحقة في الملف نفسه تُحلَّل.

## مثال

في TypeScript، تصنع المولّدات غير المتزامنة مرشحات طبيعية: يأخذ كلٌّ منها `AsyncIterable` أنبوبًا لمدخلاته ويُنتج إلى أنبوب مخرجاته. والسحب من نهاية السلسلة يقود خط المعالجة كله، فيُبطئ المصب البطيء المصدر طبيعيًا: [الضغط العكسي](../الضغط-العكسي/) مدمج.

```typescript
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";

type Filter<In, Out> = (input: AsyncIterable<In>) => AsyncIterable<Out>;

interface RawRow { line: number; fields: string[] }
interface OrderRow { line: number; customerId: string; sku: string; quantity: number; orderedOn: string }
interface PricedRow extends OrderRow { unitPriceCents: number; lineTotalCents: number }

// ---- source ----
async function* readLines(path: string): AsyncIterable<string> {
  const reader = createInterface({ input: createReadStream(path, "utf8"), crlfDelay: Infinity });
  for await (const line of reader) yield line;
}

// ---- filters ----
const parseCsv: Filter<string, RawRow> = async function* (lines) {
  let n = 0;
  for await (const line of lines) {
    n++;
    if (n === 1 || line.trim() === "") continue; // header or blank
    yield { line: n, fields: line.split(",").map((f) => f.trim()) };
  }
};

const normalize = (customerId: string): Filter<RawRow, OrderRow> =>
  async function* (rows) {
    for await (const { line, fields } of rows) {
      const [sku = "", qty = "", date = ""] = fields;
      // This customer exports dates as DD/MM/YYYY; everyone else uses ISO 8601.
      const orderedOn = /^\d{2}\/\d{2}\/\d{4}$/.test(date) ? date.split("/").reverse().join("-") : date;
      yield { line, customerId, sku: sku.toUpperCase(), quantity: Number(qty), orderedOn };
    }
  };

const validate = (reject: (row: OrderRow, reason: string) => void): Filter<OrderRow, OrderRow> =>
  async function* (rows) {
    for await (const row of rows) {
      if (!/^[A-Z0-9-]{3,20}$/.test(row.sku)) reject(row, "bad SKU");
      else if (!Number.isInteger(row.quantity) || row.quantity <= 0) reject(row, "bad quantity");
      else if (Number.isNaN(Date.parse(row.orderedOn))) reject(row, "bad date");
      else yield row;
    }
  };

const enrichWithPrices = (lookup: (skus: string[]) => Promise<Map<string, number>>): Filter<OrderRow, PricedRow> =>
  async function* (rows) {
    for await (const chunk of batch<OrderRow>(100)(rows)) {
      const prices = await lookup([...new Set(chunk.map((r) => r.sku))]); // one call per 100 rows
      for (const row of chunk) {
        const unitPriceCents = prices.get(row.sku);
        if (unitPriceCents === undefined) continue; // no price on file: skip (a real system would reject it)
        yield { ...row, unitPriceCents, lineTotalCents: unitPriceCents * row.quantity };
      }
    }
  };

function batch<T>(size: number): Filter<T, T[]> {
  return async function* (items) {
    let current: T[] = [];
    for await (const item of items) {
      current.push(item);
      if (current.length === size) { yield current; current = []; }
    }
    if (current.length > 0) yield current;
  };
}

// ---- composition ----
function pipe<A, B>(source: AsyncIterable<A>, f1: Filter<A, B>): AsyncIterable<B>;
function pipe<A, B, C>(source: AsyncIterable<A>, f1: Filter<A, B>, f2: Filter<B, C>): AsyncIterable<C>;
function pipe<A, B, C, D>(source: AsyncIterable<A>, f1: Filter<A, B>, f2: Filter<B, C>, f3: Filter<C, D>): AsyncIterable<D>;
function pipe<A, B, C, D, E>(
  source: AsyncIterable<A>, f1: Filter<A, B>, f2: Filter<B, C>, f3: Filter<C, D>, f4: Filter<D, E>,
): AsyncIterable<E>;
function pipe<A, B, C, D, E, F>(
  source: AsyncIterable<A>, f1: Filter<A, B>, f2: Filter<B, C>, f3: Filter<C, D>, f4: Filter<D, E>, f5: Filter<E, F>,
): AsyncIterable<F>;
function pipe(source: AsyncIterable<unknown>, ...filters: Filter<any, any>[]): AsyncIterable<unknown> {
  return filters.reduce((stream, filter) => filter(stream), source);
}
```

صار تجميع الاستيراد الليلي وصفًا قصيرًا مقروءًا للعملية. ويُدرج المصب 500 صف في كل رحلة إلى قاعدة البيانات.

```typescript
interface OrderStore { insertMany(rows: PricedRow[]): Promise<void> }
declare const orderStore: OrderStore;
declare function lookupPrices(skus: string[]): Promise<Map<string, number>>;

async function importCustomerFile(path: string, customerId: string): Promise<{ imported: number; rejected: number }> {
  const rejects: string[] = [];
  const onReject = (row: OrderRow, reason: string) => rejects.push(`${path}:${row.line} ${reason}`);

  const batches = pipe(
    readLines(path),
    parseCsv,
    normalize(customerId),
    validate(onReject),
    enrichWithPrices(lookupPrices),
    batch<PricedRow>(500),
  );

  let imported = 0;
  for await (const rows of batches) {
    await orderStore.insertMany(rows); // sink
    imported += rows.length;
  }
  if (rejects.length > 0) console.warn(`${rejects.length} rows rejected`, rejects.slice(0, 5));
  return { imported, rejected: rejects.length };
}

const result = await importCustomerFile("/data/inbound/acme-hardware-2026-12-10.csv", "cust-0042");
console.log(result);
```

تعيد واجهة الطلبات الآنية استخدام `validate` و`enrichWithPrices` بتغذيتهما تيارًا من عنصر واحد. والعميل الجديد بصيغة تواريخ مختلفة يحتاج إلى مرشح `normalize` مختلف ولا شيء آخر. ويمكن اختبار كل مرشح بتمرير مصفوفة (محوّلة إلى مكرّر غير متزامن) وجمع المخرجات. وتبقى الذاكرة مسطحة لملف 2 جيجابايت، لأن بضع دفعات فقط تكون قيد المعالجة في أي وقت.

## متى تستخدمه

- حين يكون العمل تسلسلًا من التحويلات على تيار من السجلات، أو الرسائل، أو الأحداث.
- حين تتغير الخطوات بمعدلات مختلفة أو لأسباب مختلفة، وتريد تبديل واحدة دون لمس الأخرى.
- حين ينبغي إعادة استخدام الخطوات نفسها في عدة خطوط معالجة (دفعية وآنية، وعدة عملاء، وعدة صيغ).
- حين تكون البيانات كبيرة أو بلا حدود وينبغي معالجتها تدريجيًا.
- حين يكون للمراحل كلف مختلفة جدًا، وتريد توسيع البطيئة منها باستقلال، مثلًا بتشغيل عدة نسخ بوصفها [المستهلكون المتنافسون](../المستهلكون-المتنافسون/) على طابور بين المراحل.
- حين تبني مترجمات، أو معالجة وسائط، أو معالجة سجلات، أو مهام ETL، حيث المعالجة المرحلية الشكل الطبيعي.

## متى لا تستخدمه

- حين تحتاج الخطوات إلى مشاركة قدر كبير من الحالة القابلة للتغيير أو اتخاذ قرارات بناءً على النتائج الوسيطة بعضها لبعض؛ ففكّر في [السبورة](../السبورة/) أو نموذج مجال عادي.
- حين يكون التفاعل طلبًا واستجابة بمنطق متفرع، لا تدفقًا أحادي الاتجاه للبيانات.
- حين تكون كل خطوة تافهة وستهيمن كلفة الأنابيب (التسلسل، والطوابير، والتخزين المؤقت) على العمل الفعلي.
- حين تحتاج إلى معاملة عبر كل الخطوات؛ فخط المعالجة يودع مرحلة بمرحلة، والإخفاق الجزئي يترك نتائج جزئية.
- حين يتغير ترتيب الخطوات لكل رسالة بطرق معقدة؛ فـ[قسيمة التوجيه](../قسيمة-التوجيه/) أو مدير عمليات يعالج المسارات الديناميكية أفضل من خط معالجة ثابت.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| كل مرشح صغير، ومركّز، وقابل للاختبار بمعزل | يجب تحويل البيانات إلى صيغة الأنبوب ومنها عند كل حد |
| يمكن إعادة ترتيب المرشحات واستبدالها وإعادة استخدامها | مشاركة الحالة بين المرشحات محرجة تصميمًا |
| تُبقي المعالجة التدريجية الذاكرة مسطحة للمدخلات الكبيرة | معالجة الأخطاء عبر المراحل تحتاج إلى تصميم متعمد |
| يمكن أن تعمل المراحل بالتزامن وتتوسع باستقلال | المراحل الصغيرة الكثيرة تضيف زمن استجابة وكلفة تخزين مؤقت |
| تُقرأ خطوط المعالجة وصفًا للعملية | تصحيح مسار سجل عبر مراحل موزعة يحتاج إلى تتبع |
| ملاءمة طبيعية للتدفق والدفعات معًا | لا مكان طبيعي لمعاملة تمتد عبر كل الخطوات |

التوتر المحوري بين الاستقلال والتنسيق. فالمرشحات قيّمة تحديدًا لأنها لا تعرف شيئًا بعضها عن بعض، وهذا ما يتيح لك إعادة ترتيبها وتوسيعها. والجهل نفسه يجعل الحاجات العابرة أصعب: لا يستطيع مرشح بسهولة سؤال مرشح سابق، أو التراجع عما فعله مرشح لاحق، أو معرفة الحجم الكلي للتيار. وحين تكون تلك الحاجات عرضية، احمل السياق اللازم داخل البيانات نفسها (أضف حقولًا بينما تتدفق السجلات). وحين تكون محورية، فالمشكلة على الأرجح ليست خط معالجة.

## ملاحظات التنفيذ

- **عرّف صيغة الأنبوب أولًا.** نوع سجل مستقر، أو مخطط للرسائل بين العمليات، هو ما يجعل المرشحات قابلة للتبادل.
- **قرّر الدفع أم السحب.** الأنابيب القائمة على السحب (المكرّرات، والمولّدات غير المتزامنة، والتيارات التفاعلية بالطلب) تمنح الضغط العكسي مجانًا. والأنابيب القائمة على الدفع تحتاج إلى مخازن مؤقتة محدودة، وإلا سيستنفد منتج سريع الذاكرة.
- **وجّه البيانات السيئة جانبًا، لا تنهَر.** أرسل العناصر المرفوضة إلى قناة جانبية، أو ملف مرفوضات، أو [قناة الرسائل الميتة](../قناة-الرسائل-الميتة/)، مع سياق كافٍ لإعادة معالجتها.
- **أبقِ المرشحات عديمة الحالة حين تستطيع.** المرشحات عديمة الحالة تتوسع بمجرد تشغيل نسخ أكثر. والمرشحات ذات الحالة (الترتيب، وإزالة التكرار، والتجميع بالنوافذ) تحتاج إلى عناية حين تُوازى.
- **قسّم وأعد التجميع عن قصد.** يكسر [المُقسِّم](../المُقسِّم/) رسالة واحدة إلى كثيرة، ويجمع [المُجمِّع](../المُجمِّع/) كثيرة في واحدة، و[مُثري المحتوى](../مُثري-المحتوى/) اسم EIP لمرشحات مثل `enrichWithPrices`.
- **عبر العمليات، الأنبوب طابور.** ضع طابورًا دائمًا بين المراحل التي تعمل خدمات منفصلة، واجعل كل مرشح متساوي القوة حتى تكون الرسائل المعاد تسليمها غير ضارة.
- **اجعله قابلًا للمراقبة.** عُدّ العناصر الداخلة إلى كل مرشح والخارجة منه وانشر معرّف ارتباط، حتى ترى أين تتباطأ السجلات أو تختفي.

## استخدامات معروفة

- تصل صدفات Unix البرامج بـ`|`، نظام الأنابيب والمرشحات القانوني: `grep ERROR app.log | cut -d' ' -f3 | sort | uniq -c`.
- تُبنى المترجمات كلاسيكيًا مراحلَ: التحليل المعجمي، والتحليل النحوي، والتحليل الدلالي، والتحسين، وتوليد الشيفرة.
- توفّر تيارات Node.js وواجهة Streams من WHATWG في المتصفحات تيارات قابلة للقراءة، وللتحويل، وللكتابة بتركيب `pipe` أو `pipeThrough` وضغط عكسي.
- يعالج GStreamer ورسوم مرشحات FFmpeg الصوت والفيديو سلاسلَ من العناصر.
- يعبّر Apache Beam وApache Flink وKafka Streams عن معالجة البيانات خطوطَ معالجة من التحويلات.
- تركّب منصات التكامل المؤسسي مثل Apache Camel مسارات الرسائل من مرشحات تصلها قنوات.

## أنماط ذات صلة

- [قناة الرسائل](../قناة-الرسائل/): الأنبوب حين تعمل المرشحات في عمليات منفصلة.
- [سلسلة المسؤولية](../سلسلة-المسؤولية/): سلسلة يعالج فيها معالج واحد الطلب عادةً؛ وفي خط المعالجة يعالج كل مرشح كل عنصر.
- [المُقسِّم](../المُقسِّم/) و[المُجمِّع](../المُجمِّع/): مرشحات تغيّر عدد عناصر التيار.
- [مُثري المحتوى](../مُثري-المحتوى/): مرشح يضيف بيانات من مصدر خارجي.
- [الضغط العكسي](../الضغط-العكسي/): كيف يُبطئ مرشح لاحق بطيء المرشحات السابقة بدلًا من أن يُغمر.
- [قسيمة التوجيه](../قسيمة-التوجيه/): خط معالجة يُختار تسلسل مرشحاته لكل رسالة.
- [المستهلكون المتنافسون](../المستهلكون-المتنافسون/): يوسّع مرشحًا بطيئًا بتشغيل عدة نسخ على قناة مدخلات واحدة.
- [السبورة](../السبورة/): بديل للمشكلات التي لا يمكن فيها ترتيب الخطوات بترتيب ثابت.

## المراجع وقراءات إضافية

- Frank Buschmann وRegine Meunier وHans Rohnert وPeter Sommerlad وMichael Stal، *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*، Wiley، 1996. نمط «Pipes and Filters». <https://www.wiley.com/en-us/Pattern-Oriented+Software+Architecture%2C+Volume+1%2C+A+System+of+Patterns-p-9780471958697>
- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns*، Addison-Wesley، 2003. «Pipes and Filters». <https://www.enterpriseintegrationpatterns.com/patterns/messaging/PipesAndFilters.html>
- Microsoft، «Pipes and Filters pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/pipes-and-filters>
- David Garlan وMary Shaw، «An Introduction to Software Architecture»، التقرير التقني لجامعة كارنيغي ميلون CMU-CS-94-166، 1994. يستخدم الأنابيب والمرشحات مثالًا أول على أسلوب معماري. <https://www.cs.cmu.edu/afs/cs/project/able/www/paper_abstracts/intro_softarch.html>
- توثيق Node.js، «Stream». <https://nodejs.org/api/stream.html>
- MDN Web Docs، «Streams API». <https://developer.mozilla.org/en-US/docs/Web/API/Streams_API>
- ويكيبيديا، «Pipeline (software)». <https://en.wikipedia.org/wiki/Pipeline_(software)>
- ويكيبيديا، «Unix philosophy». <https://en.wikipedia.org/wiki/Unix_philosophy>
