---
title: الاستخراج والتحويل والتحميل
slug: الاستخراج-والتحويل-والتحميل
category: data
kind: pattern
summary: اسحب البيانات من الأنظمة المصدر، ونظّفها وأعد تشكيلها في خطوة معالجة منفصلة، وعندها فقط اكتب النتيجة المكتملة في المخزن الهدف.
aliases:
  - الاستخراج والتحويل والتحميل
  - ETL
  - Extract
  - Transform
  - Load
tags:
  - data-pipelines
  - data-warehousing
  - batch
  - integration
related:
  - الاستخراج-والتحميل-والتحويل
  - المخطط-النجمي
  - البُعد-بطيء-التغير
  - التقاط-تغيّر-البيانات
  - الأنابيب-والمرشحات
  - بحيرة-البيانات
  - معالجة-التدفقات
  - مترجم-الرسائل
---
# الاستخراج والتحويل والتحميل

## ملخص

ينقل الاستخراج والتحويل والتحميل (ETL) البيانات من الأنظمة التشغيلية إلى مخزن تحليلي في ثلاث خطوات: اقرأها من المصادر، وحوّلها في محرك مخصص خارج الهدف (تنظيف، وتوحيد، وربط، وتجميع)، وحمّل فقط النتيجة المكتملة المنمذجة. ولا يرى الهدف أبدًا بيانات المصدر الخام. وكان ETL العمود الفقري لـ[مستودعات البيانات](https://en.wikipedia.org/wiki/Data_warehouse) منذ التسعينيات ولا يزال الشكل الصحيح حين يكون الهدف مكلفًا، أو صارمًا، أو يجب ألا يحمل بيانات خامًا.

## أسماء أخرى

ETL. وحين تعمل التحويلات داخل الهدف بعد التحميل، يصبح النمط [الاستخراج والتحميل والتحويل](../الاستخراج-والتحميل-والتحويل/) (ELT)، المغطى في صفحته الخاصة.

## الغرض

تسليم بيانات متسقة، وموحّدة، وجاهزة للتحليل إلى مخزن هدف بأداء كل عمل إعادة التشكيل والجودة في مرحلة مضبوطة قبل كتابة أي شيء.

## المشكلة

يبيع بائع أثاث عبر متجره الإلكتروني، ونظام نقاط بيع في أربعين متجرًا، وشريك سوق إلكترونية. ويسجّل كل نظام المبيعات بشكل مختلف. يخزّن المتجر الإلكتروني الأسعار بالسنتات دون الضريبة؛ وتسجّل المتاجر اليورو شاملًا الضريبة عددًا عشريًا؛ ويرسل السوق ملف CSV ليليًا برموز منتجاته الخاصة وطوابع زمنية محلية. ويظهر العملاء في الثلاثة بمعرّفات مختلفة.

يريد فريق المالية تقرير مبيعات واحدًا: الإيرادات حسب فئة المنتج، والمنطقة، والأسبوع، صافية من الضريبة، بعملة واحدة. ويحاول محلل بناءه بالاستعلام عن الأنظمة الثلاثة مباشرة. الاستعلامات بطيئة وتضر قاعدة بيانات نقاط البيع خلال ساعات عمل المتاجر. ويعيد كل تقرير تنفيذ قواعد الضريبة والعملة بشكل مختلف قليلًا، فيختلف تقريران للأسبوع نفسه. ولا تطابق رموز المنتجات من السوق الكتالوج، فيقع خُمس إيرادات السوق في «مجهول». ولا يستطيع أحد قول أي تقرير صحيح.

تحتاج المؤسسة مكانًا واحدًا تُطبق فيه قواعد «صافي الإيرادات» و«المنتج» و«المنطقة» مرة، ومخزنًا هدفًا لا يحمل إلا بيانات نظيفة موحّدة يستطيع المحللون الوثوق بها.

## السياق والقوى المؤثرة

- **المصادر غير متجانسة.** يجب التوفيق بين مخططات، وترميزات، ووحدات، ومناطق زمنية، ومعرّفات مختلفة.
- **يجب حماية الأنظمة التشغيلية.** تُضعف القراءات التحليلية الثقيلة خلال ساعات العمل الأنظمة المواجهة للعملاء.
- **الهدف صارم أو مكلف.** قد يتقاضى مستودع تقليدي مقابل الحوسبة، أو يفرض المخططات، أو يتشاركه مستخدمون كثيرون يجب ألا يروا أبدًا بيانات نصف معالجة.
- **يجب ألا تصل بعض البيانات إلى الهدف.** قد تحتاج البيانات الشخصية إخفاءً، وقد تمنع الأنظمة نسخ السجلات الخام إلى التحليلات.
- **تتغير القواعد.** تتطور معاملة الضريبة، وتعيينات الفئات، وقواعد العملة، وقد يحتاج التاريخ إعادة معالجة.
- **الحداثة مقابل الكلفة.** التشغيل المتكرر مكلف؛ والتشغيل النادر يترك البيانات قديمة.

## الحل

قسّم خط المعالجة إلى ثلاث مراحل متمايزة بمنطقة تدريج بينها.

- **الاستخراج** يقرأ من كل مصدر بأقل أثر ممكن، تزايديًا يُفضّل: فقط الصفوف المتغيرة منذ التشغيل الأخير، باستخدام عمود تاريخ تحديث، أو سجل تغييرات، أو [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/). وتنزل المستخرجات الخام في منطقة تدريج (ملفات أو جداول تدريج) لا يستطيع مستخدمو الهدف رؤيتها.
- **التحويل** يعمل في محرك خارج الهدف، مثل خادم ETL مخصص، أو عنقود Spark، أو كود تطبيق. يحلل، ويتحقق، ويزيل التكرار، ويحوّل الوحدات، ويعيّن الرموز إلى مفردات مشتركة (التوحيد)، ويبحث عن المفاتيح البديلة للأبعاد أو ينشئها، ويعالج [البُعد بطيء التغير](../البُعد-بطيء-التغير/)، ويحسب القيم المشتقة. وتذهب الصفوف التي تخفق في التحقق إلى منطقة رفض مع السبب.
- **التحميل** يكتب السجلات المكتملة في النموذج الهدف، عادةً [المخطط النجمي](../المخطط-النجمي/) من جداول الحقائق والأبعاد، باستخدام تحميلات جماعية وتبديل ذري أو دمج حتى يرى القراء إما البيانات القديمة أو الجديدة، لا خليطًا أبدًا.

المشاركون هم موصلات المصادر، ومنطقة التدريج، ومحرك التحويل، ومخزن الرفض، والهدف، ومنسّق يجدول التشغيلات، ويتتبع علامات المد العالي، ويعيد محاولة الخطوات الفاشلة. ويصف Ralph Kimball وJoe Caserta هذا التدفق بأنه استخراج، وتنظيف، وتوحيد، وتسليم، وهي قائمة تحقق أدق مفيدة لمرحلة التحويل.

## البنية

```mermaid
flowchart LR
    S1[(Web shop DB)] --> E[Extract]
    S2[(Point-of-sale DB)] --> E
    S3[Marketplace CSV] --> E
    E --> ST[(Staging area)]
    ST --> T[Transform engine: clean, conform, key lookup]
    T --> RJ[(Rejected rows)]
    T --> L[Load: bulk insert and swap]
    L --> W[(Warehouse: star schema)]
    O[Orchestrator] -.schedules and tracks watermarks.-> E
    O -.-> T
    O -.-> L
```

يبدأ المنسّق كل تشغيل ويتذكر إلى أين وصل في كل مصدر. ينسخ الاستخراج الصفوف المتغيرة إلى التدريج، وينتج محرك التحويل صفوفًا موحّدة أو مرفوضات، ويكتب التحميل الصفوف الموحّدة في المستودع بخطوة ذرية واحدة. ولا يحمل المستودع إلا البيانات المنمذجة؛ وتبقى الفوضى في المنبع.

## مثال

TypeScript أدناه مهمة ETL ليلية واحدة لجدول حقائق المبيعات. الاستخراج تزايدي لكل مصدر، والتحويل نقي وقابل للاختبار، ويكتب التحميل إلى قسم تدريج ويبدّله.

```typescript
interface WebOrderLine { orderId: string; sku: string; qty: number; unitPriceCentsExTax: number; customerEmail: string; placedAtUtc: string; updatedAt: string }
interface StoreSale { receiptNo: string; storeId: string; productCode: string; qty: number; totalEurIncTax: string; soldAtLocal: string; storeTz: string }

interface SalesFact {
  dateKey: number;      // yyyymmdd
  productKey: number;   // surrogate key from dim_product
  regionKey: number;
  channel: "web" | "store";
  quantity: number;
  netRevenueCents: number;
  sourceRef: string;    // for lineage and deduplication
}

interface Rejected { source: string; ref: string; reason: string }

interface Dimensions {
  productKeyBySku(sku: string): number | undefined;
  productKeyByStoreCode(code: string): number | undefined;
  regionKeyForStore(storeId: string): number | undefined;
  regionKeyForWeb(): number;
  vatRateFor(productKey: number, date: Date): number;   // for example 0.21
}

const toDateKey = (d: Date): number =>
  d.getUTCFullYear() * 10_000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();

function localToUtc(local: string, timeZone: string): Date {
  // Interpret wall-clock time in the store's zone (ignores the ambiguous hour at DST changes).
  const guess = new Date(`${local}Z`);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit",
      day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(guess).map((p) => [p.type, p.value]),
  );
  const wallAtGuess = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return new Date(guess.getTime() - (wallAtGuess - guess.getTime()));
}

export function transformWeb(rows: WebOrderLine[], dims: Dimensions): { facts: SalesFact[]; rejects: Rejected[] } {
  const facts: SalesFact[] = [];
  const rejects: Rejected[] = [];
  for (const r of rows) {
    const productKey = dims.productKeyBySku(r.sku);
    if (productKey === undefined) { rejects.push({ source: "web", ref: r.orderId, reason: `unknown sku ${r.sku}` }); continue; }
    if (r.qty <= 0) { rejects.push({ source: "web", ref: r.orderId, reason: "non-positive quantity" }); continue; }
    facts.push({
      dateKey: toDateKey(new Date(r.placedAtUtc)),
      productKey,
      regionKey: dims.regionKeyForWeb(),
      channel: "web",
      quantity: r.qty,
      netRevenueCents: r.qty * r.unitPriceCentsExTax,
      sourceRef: `web:${r.orderId}:${r.sku}`,
      // customerEmail is deliberately dropped: personal data never reaches the warehouse.
    });
  }
  return { facts, rejects };
}

export function transformStore(rows: StoreSale[], dims: Dimensions): { facts: SalesFact[]; rejects: Rejected[] } {
  const facts: SalesFact[] = [];
  const rejects: Rejected[] = [];
  for (const r of rows) {
    const productKey = dims.productKeyByStoreCode(r.productCode);
    const regionKey = dims.regionKeyForStore(r.storeId);
    if (productKey === undefined || regionKey === undefined) {
      rejects.push({ source: "store", ref: r.receiptNo, reason: "unmapped product or store" });
      continue;
    }
    const soldAt = localToUtc(r.soldAtLocal, r.storeTz);
    const grossCents = Math.round(Number.parseFloat(r.totalEurIncTax) * 100);
    const net = Math.round(grossCents / (1 + dims.vatRateFor(productKey, soldAt)));
    facts.push({
      dateKey: toDateKey(soldAt), productKey, regionKey, channel: "store",
      quantity: r.qty, netRevenueCents: net, sourceRef: `store:${r.storeId}:${r.receiptNo}:${r.productCode}`,
    });
  }
  return { facts, rejects };
}

interface Warehouse {
  bulkInsert(table: string, rows: SalesFact[]): Promise<void>;
  mergeInto(target: string, staging: string, keyColumn: "sourceRef"): Promise<number>;
  truncate(table: string): Promise<void>;
}
interface Sources {
  webLinesChangedSince(since: string): Promise<WebOrderLine[]>;
  storeSalesForBusinessDate(date: string): Promise<StoreSale[]>;
}
interface JobState { get(key: string): Promise<string>; set(key: string, value: string): Promise<void> }

export async function runNightlySalesEtl(src: Sources, dims: Dimensions, wh: Warehouse, state: JobState,
  saveRejects: (r: Rejected[]) => Promise<void>, businessDate: string): Promise<void> {
  // Extract: incremental web lines, one business day of store sales (read from a replica).
  const since = await state.get("web.highWaterMark");
  const [webRows, storeRows] = await Promise.all([src.webLinesChangedSince(since), src.storeSalesForBusinessDate(businessDate)]);

  // Transform: outside the warehouse, pure functions.
  const web = transformWeb(webRows, dims);
  const store = transformStore(storeRows, dims);

  // Load: stage, then merge atomically on sourceRef so reruns are safe.
  await wh.truncate("stg_fact_sales");
  await wh.bulkInsert("stg_fact_sales", [...web.facts, ...store.facts]);
  const merged = await wh.mergeInto("fact_sales", "stg_fact_sales", "sourceRef");
  await saveRejects([...web.rejects, ...store.rejects]);

  const newMark = webRows.reduce((max, r) => (r.updatedAt > max ? r.updatedAt : max), since);
  await state.set("web.highWaterMark", newMark); // only after a successful load
  console.info(`fact_sales: merged ${merged}, rejected ${web.rejects.length + store.rejects.length}`);
}
```

تأخذ دوال التحويل مصفوفات عادية وتُرجع مصفوفات عادية، فلا تحتاج اختبارات الوحدات قاعدة بيانات. ويجعل الدمج المفهرس على `sourceRef` المهمة آمنة لإعادة التشغيل بعد إخفاق، ولا تتحرك علامة المد العالي إلا بعد نجاح التحميل. وتُزال البيانات الشخصية (`customerEmail`) في مرحلة التحويل، فلا تصل إلى المستودع أبدًا؛ ومع ELT كانت ستنزل هناك أولًا.

## متى تستخدمه

- حين يكون الهدف مستودعًا أو قاعدة بيانات الحوسبة فيها مكلفة، أو المخططات صارمة، أو يجب ألا يرى مستخدمون كثيرون إلا البيانات المكتملة.
- حين يجب إخفاء البيانات الشخصية أو الخاضعة للتنظيم، أو ترميزها، أو إسقاطها قبل وصولها إلى المخزن التحليلي.
- حين تحتاج المصادر تنظيفًا، أو تحليلًا، أو توفيقًا ثقيلًا محرجًا في SQL، مثل الملفات ثابتة العرض، أو مستخرجات الحواسيب المركزية، أو CSV الفوضوية.
- حين تحمّل في هدف لا يستطيع تحويل البيانات بنفسه، مثل فهرس بحث، أو قاعدة بيانات تقارير، أو تطبيق SaaS.
- حين تكفي حداثة الدفعات (كل ساعة أو يومية)، وتقدّر تشغيلًا متوقعًا قابلًا للتدقيق لكل فترة.

## متى لا تستخدمه

- حين يكون هدفك مستودعًا سحابيًا حديثًا أو مستودع بحيرة بحوسبة رخيصة مرنة، ويريد المحللون التكرار على التحويلات في SQL. فـ[الاستخراج والتحميل والتحويل](../الاستخراج-والتحميل-والتحويل/) أكثر مرونة عادةً.
- حين تحتاج النتائج خلال ثوانٍ من حدوث الأحداث؛ استخدم [معالجة التدفقات](../معالجة-التدفقات/).
- حين تريد حفظ التاريخ الخام لإعادة اشتقاق النماذج لاحقًا وليس لديك سبب امتثال لتجنب تخزينه؛ أنزل البيانات الخام في [بحيرة البيانات](../بحيرة-البيانات/) أو استخدم ELT.
- حين يكون «التحويل» نسخًا مباشرًا. فأداة نسخ متماثل أو التقاط تغيّر البيانات أبسط من مهمة ETL.
- حين يملك تطبيق واحد المصدر والمستهلك كليهما؛ فقد يكفي [العرض المجسّد](../العرض-المجسّد/) أو نموذج قراءة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا يحمل الهدف إلا بيانات نظيفة موحّدة منمذجة | لا تُحفظ البيانات الخام في الهدف، فقد تحتاج الأسئلة الجديدة استخراجًا جديدًا |
| يمكن إزالة البيانات الحساسة قبل تخزينها | محرك تحويل منفصل للبناء، والتشغيل، والتوسيع |
| لا تستهلك المعالجة الثقيلة حوسبة الهدف | كثيرًا ما يعيش المنطق في أدوات أو كود لا يستطيع المحللون تغييره بسهولة |
| تحدث المرفوضات وفحوص جودة البيانات في مكان مضبوط واحد | تضيف نوافذ الدفعات كمونًا، وقد تتجاوزها المهام الطويلة |
| أدوات وممارسات ناضجة وإرشادات نمذجة بُعدية | تتطلب إعادة معالجة التاريخ بعد تغيير قاعدة إعادة الاستخراج من المصادر |

التوتر المحوري بين التحكم والمرونة. يقرر ETL مسبقًا ما سيحتويه الهدف ويضمن جودته، وهذا بالضبط ما تريده لتقرير مالي محكوم وبالضبط ما يبطئك حين يطرح محلل سؤالًا لم ينمذجه أحد. وإن كان هدفك يستطيع تخزين البيانات الخام برخص وتشغيل التحويلات بنفسه، فيمكن نقل كثير من التحكم إلى الهدف دون فقدان الجودة، وتلك مقايضة ELT.

## ملاحظات التنفيذ

- **استخرج تزايديًا.** تصبح المستخرجات الكاملة أبطأ كل شهر. استخدم أعمدة تاريخ التحديث بتداخل أمان، أو التقاط تغيّر البيانات حين تدعمه المصادر.
- **اقرأ من النسخ المتماثلة.** وجّه الاستخراج إلى نسخ القراءة المتماثلة أو النسخ الاحتياطية، لا إلى الأساسية أبدًا خلال ساعات الذروة.
- **اجعل التحميلات بلا أثر للتكرار.** ادمج على مفتاح طبيعي أو مفتاح مصدر، أو استبدل أقسامًا كاملة، حتى لا تكرر إعادات التشغيل الصفوف (انظر [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/)).
- **أبقِ التحويلات نقية.** افصل الإدخال والإخراج عن المنطق حتى تكون قواعد الضريبة، والعملة، والتعيين قابلة لاختبار الوحدات ببيانات ثابتة.
- **لا تُسقط الصفوف السيئة بصمت أبدًا.** وجّهها إلى جدول رفض مع السبب ونبّه حين يقفز معدل الرفض.
- **قدّم العلامات المائية أخيرًا.** حرّك علامة المد العالي فقط بعد تحميل ناجح، وإلا يفقد تشغيل فاشل البيانات.
- **فكّر بالمراحل.** ETL خط [الأنابيب والمرشحات](../الأنابيب-والمرشحات/): الخطوات الصغيرة القابلة للتركيب أسهل في إعادة التشغيل والتفكير من سكربت عملاق واحد.

## استخدامات معروفة

- تُعد أدوات ETL المؤسسية الكبيرة من أشهر استخدامات هذا النمط، ومن أمثلتها المعروفة أداة Informatica PowerCenter وأداة IBM DataStage وأداة Microsoft SQL Server Integration Services (SSIS) وأداة Talend.
- توفر Azure Data Factory وAWS Glue خدمة ETL مُدارة بخطوات تحويل بالكود أو مرئية.
- تُستخدم مهام Apache Spark على نطاق واسع محركَ تحويل لـETL واسع النطاق في المستودعات.
- استخدمت المستودعات البُعدية بأسلوب Kimball خدمة ETL لملء المخططات النجمية منذ التسعينيات.

## أنماط ذات صلة

- [الاستخراج والتحميل والتحويل](../الاستخراج-والتحميل-والتحويل/): المتغير المعاد ترتيبه الذي يحمّل البيانات الخام أولًا ويحوّل داخل الهدف.
- [المخطط النجمي](../المخطط-النجمي/): أشيع نموذج هدف لتحميلات ETL.
- [البُعد بطيء التغير](../البُعد-بطيء-التغير/): تقنية تطبقها خطوة التحويل لحفظ تاريخ الأبعاد.
- [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/): طريقة استخراج كفؤة منخفضة الأثر.
- [الأنابيب والمرشحات](../الأنابيب-والمرشحات/): الأسلوب المعماري العام الذي يتبعه خط ETL.
- [مترجم الرسائل](../مترجم-الرسائل/): قريب أنماط التكامل لتحويل ETL لكل سجل.
- [معالجة التدفقات](../معالجة-التدفقات/): البديل المستمر حين يكون كمون الدفعات عاليًا جدًا.
- [بحيرة البيانات](../بحيرة-البيانات/): منطقة إنزال خام كثيرًا ما تجلس قبل ETL أو بجانبه.

## المراجع وقراءات إضافية

- Ralph Kimball وJoe Caserta، *The Data Warehouse ETL Toolkit: Practical Techniques for Extracting, Cleaning, Conforming, and Delivering Data*، Wiley، 2004. <https://www.wiley.com/en-us/The+Data+Warehouse+ETL+Toolkit%3A+Practical+Techniques+for+Extracting%2C+Cleaning%2C+Conforming%2C+and+Delivering+Data-p-9780764567575>
- Ralph Kimball وMargy Ross، *The Data Warehouse Toolkit: The Definitive Guide to Dimensional Modeling*، الطبعة الثالثة، Wiley، 2013. <https://www.wiley.com/en-us/The+Data+Warehouse+Toolkit%3A+The+Definitive+Guide+to+Dimensional+Modeling%2C+3rd+Edition-p-9781118530801>
- Kimball Group، مقالات ونصائح تصميم حول ETL والنمذجة البُعدية. <https://www.kimballgroup.com/>
- Microsoft، «Extract, transform, load (ETL)»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/data-guide/relational-data/etl>
- Joe Reis وMatt Housley، *Fundamentals of Data Engineering*، O'Reilly Media، 2022. <https://www.oreilly.com/library/view/fundamentals-of-data-engineering/9781098108298/>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly Media، 2017، الفصل 3 عن مستودعات البيانات والفصل 10 عن المعالجة الدفعية. <https://dataintensive.net/>
- ويكيبيديا، «Extract, transform, load». <https://en.wikipedia.org/wiki/Extract,_transform,_load>
