---
title: طريقة المصنع
slug: طريقة-المصنع
category: object-oriented-design
kind: pattern
summary: عرّف طريقة لإنشاء كائن ودع الأصناف الفرعية أو المستدعين يقررون أي صنف ملموس تعيده، حتى لا تعتمد الشيفرة المحيطة إلا على واجهة.
aliases:
  - طريقة المصنع
  - المُنشئ الافتراضي
  - Factory Method
  - Virtual Constructor
tags:
  - gof
  - creational
  - polymorphism
  - inheritance
related:
  - المصنع-المجرد
  - طريقة-القالب
  - النموذج-الأولي
  - الباني
  - استبدال-المُنشئ-بدالة-مصنع
  - المُنشئ-الذكي
  - حقن-التبعيات
  - مبدأ-المفتوح-المغلق
---
# طريقة المصنع

## ملخص

تستبدل طريقة المصنع استدعاءً مباشرًا `new ConcreteClass()` داخل شيفرة قابلة لإعادة الاستخدام باستدعاء طريقة مهمتها إنشاء الكائن. يعيد صنف فرعي تعريف تلك الطريقة ليوفّر منتجه الخاص، فتواصل الشيفرة القابلة لإعادة الاستخدام العمل مع واجهة ولا تعرف الصنف الملموس أبدًا. ويُستخدم الاسم أيضًا بتساهل لأي دالة مسمّاة تنشئ كائنات؛ وتغطي هذه الصفحة الحالتين وتميّز بينهما.

## أسماء أخرى

المُنشئ الافتراضي (Virtual Constructor)، وهو الاسم البديل الوارد في كتاب [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns): فهي تتصرف كمُنشئ تستطيع الأصناف الفرعية إعادة تعريفه، وهو أمر لا تسمح به معظم اللغات للمُنشئات الحقيقية.

## الغرض

تعريف واجهة لإنشاء كائن، مع ترك قرار الصنف الذي يُنشأ للأصناف الفرعية. تتيح طريقة المصنع للصنف أن يؤجل الإنشاء إلى أصنافه الفرعية. وعمليًا، الجزء المهم هو أن سير عمل عامًا يحتاج إلى إنشاء كائن مساعد، ونوع هذا المساعد هو الشيء الوحيد الذي يتغير.

## المشكلة

يستورد نظام المستودعات لديك مستويات المخزون من المورّدين كل ليلة. وسير عمل الاستيراد هو نفسه دائمًا: افتح المصدر، واقرأ السجلات واحدًا تلو الآخر، وتحقق من رموز SKU والكميات، وأدرجها أو حدّثها على دفعات من 500، وأنتج ملخصًا بالأعداد والصفوف المرفوضة. وقد نما سير العمل هذا ليشمل معالجة دقيقة للإخفاقات الجزئية والمقاييس والتكرار الآمن، وهو مختبر جيدًا.

أرسل المورّد الأول ملفات CSV، فأنشأ صنف الاستيراد قارئ CSV مباشرة:

```typescript
class InventoryImport {
  async run(path: string) {
    const reader = new CsvRecordReader(path, { delimiter: "," }); // hard-wired
    for await (const record of reader) { /* validate, batch, upsert */ }
  }
}
```

ثم أرسل مورّد ثانٍ JSON Lines، ويريد ثالث أن يُستطلع عبر واجهة HTTP مقسّمة إلى صفحات. والإصلاح المغري معامل `format` وجملة `switch` في `run()`. وبعد بضعة أشهر تصبح لجملة `switch` خمسة فروع، لكل منها وسائط مُنشئه، ويستورد صنف الاستيراد كل مكتبة تحليل، وتحتاج اختبارات منطق الدفعات إلى تجهيزات CSV لأنه لا سبيل إلى تشغيل سير العمل دون قارئ حقيقي. لقد تشابك سير العمل مع اختيار القارئ، وكل مورّد جديد يعدّل الصنف الذي ينبغي أن يكون الأكثر استقرارًا.

## السياق والقوى المؤثرة

- **سير عمل مستقر يحتاج إلى متعاون متغير.** الخوارزمية ثابتة؛ أما الكائن الذي تنشئه وتستخدمه فليس كذلك.
- **ينبغي ألا يعرف المُنشئ الأصناف الملموسة.** استيراد كل تطبيق ممكن يربط النواة بها جميعًا.
- **تحمل المتغيرات تفاصيل إنشائها.** يحتاج كل قارئ إلى خيارات أو بيانات اعتماد أو ملفات مختلفة.
- **الأصناف الفرعية هي وحدة التغيير أصلًا.** في كثير من أطر العمل توسّع صنفًا أساسيًا، فتصبح إعادة تعريف طريقة إضافية أمرًا طبيعيًا.
- **الاختبار يحتاج إلى نقطة فصل.** تريد تشغيل سير العمل بمنتج في الذاكرة.
- **الوراثة تربط بإحكام.** صنف فرعي لكل متغير أثقل من تمرير دالة، والتسلسلات الهرمية العميقة تشيخ بشكل سيئ.

## الحل

داخل الصنف الذي يملك سير العمل (المُنشئ)، استبدل الإنشاء المباشر باستدعاء طريقة، هي طريقة المصنع، تعيد واجهة المنتج. صرّح بها مجردة، أو امنحها قيمة افتراضية معقولة. يعيد كل صنف فرعي تعريفها لتعيد منتجه الملموس. وبقية المُنشئ لا تستدعي إلا واجهة المنتج.

المشاركون هم:

- **المنتج**: واجهة الكائن الذي يُنشأ، مثل `RecordReader`.
- **المنتجات الملموسة**: `CsvRecordReader` و`JsonLinesRecordReader`.
- **المُنشئ**: يصرّح بطريقة المصنع ويحتوي سير العمل الذي يستخدم نتيجتها، مثل `InventoryImport` مع `createReader()`.
- **المُنشئون الملموسون**: يعيدون تعريف طريقة المصنع، مثل `CsvInventoryImport`.

سير عمل المُنشئ عادةً [طريقة القالب](../طريقة-القالب/)، وطريقة المصنع إحدى نقاط ارتكازه. والفرق في التركيز أن طريقة المصنع تتعلق بأي كائن يُنشأ، بينما تتعلق الطريقة القالبية بأي خطوات الخوارزمية تُخصَّص.

ثمة استخدامان أكثر تساهلًا للاسم يستحقان الفصل. *طريقة المصنع الساكنة* (مثل `Temperature.fromCelsius(21)`) بديل مسمّى للمُنشئ؛ تخفي الإنشاء ويمكنها أن تعيد نسخًا مخزنة مؤقتًا أو من أنواع فرعية، لكنها لا تتضمن إعادة تعريف في صنف فرعي. يوصي بها جوشوا بلوك (Joshua Bloch) في *Effective Java*، و[استبدال المُنشئ بدالة مصنع](../استبدال-المُنشئ-بدالة-مصنع/) هي إعادة الهيكلة التي تُدخلها. أما *طريقة المصنع ذات المعامل* فتأخذ وسيطة تسمّي نوع المنتج وتعيد واحدًا من عدة أصناف. كلاهما مفيد؛ ولا أحد منهما هو نمط GoF بحد ذاته.

## البنية

```mermaid
classDiagram
    class InventoryImport {
        <<abstract>>
        +run(source) Promise~ImportSummary~
        #createReader(source)* RecordReader
    }
    class CsvInventoryImport {
        #createReader(source) RecordReader
    }
    class JsonLinesInventoryImport {
        #createReader(source) RecordReader
    }
    class RecordReader {
        <<interface>>
        +records() AsyncIterable~RawRecord~
    }
    class CsvRecordReader
    class JsonLinesRecordReader
    InventoryImport <|-- CsvInventoryImport
    InventoryImport <|-- JsonLinesInventoryImport
    InventoryImport --> RecordReader : uses
    RecordReader <|.. CsvRecordReader
    RecordReader <|.. JsonLinesRecordReader
    CsvInventoryImport ..> CsvRecordReader : creates
    JsonLinesInventoryImport ..> JsonLinesRecordReader : creates
```

تستدعي `InventoryImport.run()` الطريقة `createReader()` ثم لا تتحدث إلا إلى `RecordReader`. ويعيد كل مُنشئ ملموس تعريف تلك الطريقة الوحيدة. ويسير التسلسلان الهرميان بالتوازي: صنف مُنشئ فرعي واحد لكل صنف منتج. وهذه البنية المتوازية هي قوة النمط (فكل اقتران صريح) وكلفته الرئيسية في آن.

## مثال

واجهة المنتج وقارئان ملموسان. كلاهما يُنتج شكل السجل الخام نفسه، أيًّا كان تنسيق الملف.

```typescript
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";

interface RawRecord { sku: string; quantity: string; warehouse: string }

interface RecordReader { records(): AsyncIterable<RawRecord> }

async function* linesOf(path: string): AsyncGenerator<string> {
  const rl = createInterface({ input: createReadStream(path, "utf8"), crlfDelay: Infinity });
  for await (const line of rl) if (line.trim() !== "") yield line;
}

class CsvRecordReader implements RecordReader {
  constructor(private readonly path: string, private readonly delimiter = ",") {}

  async *records(): AsyncGenerator<RawRecord> {
    let header: string[] | undefined;
    for await (const line of linesOf(this.path)) {
      const cells = line.split(this.delimiter).map((c) => c.trim()); // no quoted fields in this feed
      if (!header) { header = cells; continue; }
      const row = Object.fromEntries(header.map((h, i) => [h, cells[i] ?? ""]));
      yield { sku: row.sku ?? "", quantity: row.qty ?? "", warehouse: row.warehouse ?? "" };
    }
  }
}

class JsonLinesRecordReader implements RecordReader {
  constructor(private readonly path: string) {}

  async *records(): AsyncGenerator<RawRecord> {
    for await (const line of linesOf(this.path)) {
      const obj = JSON.parse(line) as { item: string; onHand: number; site: string };
      yield { sku: obj.item, quantity: String(obj.onHand), warehouse: obj.site };
    }
  }
}
```

يحمل المُنشئ سير العمل، وهو الجزء الثمين، ويترك قرارًا واحدًا مفتوحًا:

```typescript
interface StockLevel { sku: string; quantity: number; warehouse: string }
interface StockStore { upsertMany(levels: StockLevel[]): Promise<void> }
interface ImportSummary { imported: number; rejected: Array<{ record: RawRecord; reason: string }> }

abstract class InventoryImport {
  constructor(private readonly store: StockStore, private readonly batchSize = 500) {}

  protected abstract createReader(source: string): RecordReader;

  async run(source: string): Promise<ImportSummary> {
    const summary: ImportSummary = { imported: 0, rejected: [] };
    let batch: StockLevel[] = [];

    for await (const record of this.createReader(source).records()) {
      const quantity = Number(record.quantity);
      if (!/^[A-Z0-9-]{3,32}$/.test(record.sku)) { summary.rejected.push({ record, reason: "bad sku" }); continue; }
      if (!Number.isInteger(quantity) || quantity < 0) { summary.rejected.push({ record, reason: "bad quantity" }); continue; }

      batch.push({ sku: record.sku, quantity, warehouse: record.warehouse });
      if (batch.length === this.batchSize) { await this.store.upsertMany(batch); summary.imported += batch.length; batch = []; }
    }
    if (batch.length > 0) { await this.store.upsertMany(batch); summary.imported += batch.length; }
    return summary;
  }
}

class CsvInventoryImport extends InventoryImport {
  protected createReader(source: string): RecordReader { return new CsvRecordReader(source, ";"); }
}

class JsonLinesInventoryImport extends InventoryImport {
  protected createReader(source: string): RecordReader { return new JsonLinesRecordReader(source); }
}
```

الاستخدام: يختار المجدول المُنشئ الملموس مرة لكل مورّد، ويحصل كل مورّد على التحقق والتقسيم إلى دفعات والتقارير نفسها.

```typescript
const store: StockStore = { upsertMany: async (levels) => { /* INSERT ... ON CONFLICT DO UPDATE */ } };

const imports: Record<string, InventoryImport> = {
  "acme-tools": new CsvInventoryImport(store),
  "northwind-parts": new JsonLinesInventoryImport(store),
};

const summary = await imports["acme-tools"]!.run("/data/incoming/acme-2026-03-01.csv");
console.log(`imported ${summary.imported}, rejected ${summary.rejected.length}`);
```

لا يحتاج اختبار سير العمل إلى أي ملفات. يعيد صنف اختبار فرعي تعريف طريقة المصنع لتعيد قارئًا في الذاكرة:

```typescript
class InMemoryImport extends InventoryImport {
  constructor(store: StockStore, private readonly rows: RawRecord[]) { super(store, 2); }
  protected createReader(): RecordReader {
    const rows = this.rows;
    return { async *records() { yield* rows; } };
  }
}

const saved: StockLevel[] = [];
const result = await new InMemoryImport({ upsertMany: async (l) => { saved.push(...l); } }, [
  { sku: "BOLT-10", quantity: "40", warehouse: "SEA" },
  { sku: "bad sku", quantity: "1", warehouse: "SEA" },
  { sku: "NUT-10", quantity: "-3", warehouse: "SEA" },
]).run("ignored");
// result.imported === 1, result.rejected.length === 2
```

إن كنت تفضّل عدم الاشتقاق، فاجعل الصنف ملموسًا ومرّر المصنع عبر مُنشئه، كما في `new InventoryImport(store, (source) => new CsvRecordReader(source))`. هذا هو القرار نفسه منقولًا من الوراثة إلى التركيب، وهو في جوهره [الاستراتيجية](../الاستراتيجية/) مهمتها الإنشاء، وكثيرًا ما يكون الخيار الافتراضي الأفضل في TypeScript.

## متى تستخدمه

- حين يجب أن ينشئ سير عمل قابل لإعادة الاستخدام أو صنف إطار عمل كائناتٍ لا يعرف نوعها الملموس إلا الشيفرة الموسِّعة (المستندات في إطار محرر، والقرّاء في خط استيراد، والاتصالات في مشغّل).
- حين تخصّص السلوك بالاشتقاق أصلًا، ويكون الإنشاء أمرًا إضافيًا ينبغي أن تقرره الأصناف الفرعية.
- حين تريد أن تستبدل الاختبارات منتجًا في الذاكرة دون لمس سير العمل.
- حين تكون التسلسلات الهرمية المتوازية طبيعية في مجالك: لكل نوع استيراد نوع واحد بالضبط من القرّاء.
- حين تحتاج إلى نقطة ارتكاز تستطيع فيها الأصناف الفرعية إعادة نسخة مزخرفة أو متخصصة من منتج افتراضي.

## متى لا تستخدمه

- حين لا يتغير شيء بعد. فالاستدعاء المباشر للمُنشئ أوضح إلى أن يظهر منتج ثانٍ.
- حين يمكنك تمرير المنتج، أو دالة تنشئه، عبر المُنشئ. فالتركيب يتجنب صنفًا فرعيًا لكل متغير، وهو عادةً أبسط في TypeScript.
- حين تحتاج إلى عدة منتجات مترابطة يجب أن تتطابق. اجمعها في [المصنع المجرد](../المصنع-المجرد/) بدلًا من عدة طرق مصنع غير مترابطة.
- حين لا تريد إلا اسمًا مقروءًا للإنشاء أو التحقق. استخدم مصنعًا ساكنًا، أو [المُنشئ الذكي](../المُنشئ-الذكي/)، أو [استبدال المُنشئ بدالة مصنع](../استبدال-المُنشئ-بدالة-مصنع/).
- حين يحتاج الكائن إلى أجزاء اختيارية كثيرة تُجمَّع على خطوات. فذلك هو [الباني](../الباني/).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا يعتمد سير عمل المُنشئ إلا على واجهة المنتج | يتطلب صنفًا فرعيًا لكل منتج، حتى لو كان الصنف الفرعي سطرًا واحدًا |
| تُضاف منتجات جديدة دون تعديل المُنشئ، وفقًا لـ[مبدأ المفتوح المغلق](../مبدأ-المفتوح-المغلق/) | تميل التسلسلات المتوازية من المُنشئين والمنتجات إلى النمو معًا |
| نقطة فصل طبيعية للاختبار: أعد تعريف الطريقة لتعيد كائنًا مزيّفًا | تربط الوراثة الأصناف الفرعية بالتفاصيل الداخلية للصنف الأساسي |
| يمكن إعادة تعريف التطبيق الافتراضي انتقائيًا | يُختار الصنف الملموس بعيدًا عن مكان استخدامه، فيصعب تتبعه |
| يناسب أطر العمل المبنية على التوسيع بالاشتقاق | استدعاء طريقة قابلة لإعادة التعريف من مُنشئ أساسي يشغّلها قبل تهيئة الصنف الفرعي |

التوتر المحوري بين الوراثة والتركيب. صُممت طريقة المصنع لأطر عمل توسّع فيها أصنافًا أساسية، وهي هناك اصطلاحية ورخيصة. أما في قواعد الشيفرة التي تفضّل [حقن التبعيات](../حقن-التبعيات/) والدوال الصغيرة، فتمرير دالة مصنع يحقق الفصل نفسه دون صنف لكل متغير. اختر نقطة الارتكاز في الصنف الفرعي حين يكون الاشتقاق هو أصلًا طريقة توسيع إطار عملك؛ وإلا فاحقن المُنشئ.

## ملاحظات التنفيذ

- **لا تستدعِ طريقة المصنع أبدًا من المُنشئ الأساسي.** في TypeScript وJava لا تكون حقول الصنف الفرعي قد هُيّئت بعد حين يعمل المُنشئ الأساسي، فترى إعادة التعريف التي تقرؤها `undefined`. استدعِها بتكاسل، كما تفعل `run()`.
- **مجردة أو افتراضية.** اجعل الطريقة مجردة حين لا توجد قيمة افتراضية معقولة؛ وإلا فوفّر واحدة ودع الأصناف الفرعية تعيد التعريف عند الحاجة فقط.
- **أعِد نوع الواجهة.** صرّح بنوع الإرجاع على أنه واجهة المنتج حتى في الأصناف الفرعية، كي لا يبدأ المستدعون بالاعتماد على الأصناف الملموسة.
- **المتغيرات ذات المعامل تحتاج إلى الشمول.** إذا أخذت الطريقة وسيطة نوع، فاجعل نوعها اتحادًا من السلاسل الحرفية واستخدم `switch` شاملة مع فحص `never` حتى لا يُنسى نوع جديد.
- **سمّها وفق الغاية.** `createReader` أو `newDocument` أوضح من `factory` أو `make`.
- **رؤية محمية.** طريقة المصنع عادةً نقطة توسيع للأصناف الفرعية، لا جزء من الواجهة العامة.

## استخدامات معروفة

- `Collection.iterator()` في Java طريقة مصنع: يعيد كل صنف مجموعة تطبيقه الخاص لـ`Iterator`، ولا تستخدم الشيفرة العامة إلا الواجهة. ويؤدي `[Symbol.iterator]()` في JavaScript الدور نفسه.
- يصرّح `java.net.URLStreamHandler` في Java بطريقة مجردة `openConnection(URL)` يعيد كل معالج بروتوكول تعريفها ليعيد `URLConnection` الخاص به.
- المثال المحفّز في كتاب Design Patterns إطار تطبيقات يُعاد فيه تعريف `Application.createDocument()` لإنشاء النوع الصحيح من المستندات، كما في MacApp وET++.
- تكشف كثير من أطر الاختبار وأطر الويب نقاط ارتكاز «إنشاء» قابلة لإعادة التعريف، مثل العروض القائمة على الأصناف في Django التي تعيد تعريف `get_queryset()` لتوفير الكائنات التي يعمل عليها عرض عام.

## أنماط ذات صلة

- [المصنع المجرد](../المصنع-المجرد/): مجموعة من طرق المصنع المترابطة على كائن واحد، تُستخدم لإنشاء عائلات متطابقة.
- [طريقة القالب](../طريقة-القالب/): سير عمل المُنشئ عادةً طريقة قالبية، وطريقة المصنع إحدى نقاط ارتكازها.
- [النموذج الأولي](../النموذج-الأولي/): يتجنب التسلسل الهرمي الموازي للمُنشئين بنسخ نسخة مهيّأة بدلًا من الاشتقاق.
- [الباني](../الباني/): للمنتجات التي تحتاج إلى تجميع تدريجي بدلًا من استدعاء إنشاء واحد.
- [استبدال المُنشئ بدالة مصنع](../استبدال-المُنشئ-بدالة-مصنع/): إعادة الهيكلة التي تُدخل مصنعًا مسمّى مكان المُنشئ.
- [المُنشئ الذكي](../المُنشئ-الذكي/): دالة مصنع تتحقق من المدخلات ولا تعيد إلا قيمًا صالحة.
- [حقن التبعيات](../حقن-التبعيات/): تمرير المنتج أو المصنع هو البديل القائم على التركيب.
- [مبدأ المفتوح المغلق](../مبدأ-المفتوح-المغلق/): يبقى المُنشئ مغلقًا بينما توسّعه منتجات جديدة.

## المراجع وقراءات إضافية

- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. المدخل الأصلي لطريقة المصنع في الفهرس.
- Joshua Bloch، *Effective Java*، الطبعة الثالثة، Addison-Wesley، 2018. البند 1، «Consider static factory methods instead of constructors»، يشرح الشكل الساكن وكيف يختلف عن نمط GoF.
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. انظر «Replace Constructor with Factory Function». <https://martinfowler.com/books/refactoring.html>
- Joshua Kerievsky، *Refactoring to Patterns*، Addison-Wesley، 2004. انظر «Introduce Polymorphic Creation with Factory Method».
- Eric Freeman وElisabeth Robson، *Head First Design Patterns*، الطبعة الثانية، O'Reilly Media، 2020. يتدرج فصل المصانع من «المصنع البسيط» إلى طريقة المصنع.
- Refactoring.Guru، «Factory Method». <https://refactoring.guru/design-patterns/factory-method>
- ويكيبيديا، «Factory method pattern». <https://en.wikipedia.org/wiki/Factory_method_pattern>
- ويكيبيديا، «Factory (object-oriented programming)». <https://en.wikipedia.org/wiki/Factory_(object-oriented_programming)>
