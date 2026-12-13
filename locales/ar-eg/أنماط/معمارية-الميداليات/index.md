---
title: معمارية الميداليات
slug: معمارية-الميداليات
category: data
kind: pattern
summary: نظّم بيانات البحيرة أو مستودع البحيرة في طبقات برونزية (خام)، وفضية (منظفة وموحّدة)، وذهبية (جاهزة للعمل)، تُبنى كل طبقة فقط من التي قبلها.
aliases:
  - معمارية الميداليات
  - المعمارية متعددة القفزات
  - الطبقات البرونزية والفضية والذهبية
  - Medallion Architecture
  - Multi-hop architecture
  - Bronze
  - silver
  - gold layers
tags:
  - data-engineering
  - lakehouse
  - data-quality
  - pipelines
related:
  - مستودع-بحيرة-البيانات
  - بحيرة-البيانات
  - الأنابيب-والمرشحات
  - المخطط-النجمي
  - الاستخراج-والتحميل-والتحويل
  - قبو-البيانات
  - التقاط-تغيّر-البيانات
  - الحجر-الصحي
---
# معمارية الميداليات

## ملخص

تنظم معمارية الميداليات البيانات التحليلية في ثلاث طبقات متزايدة الجودة. تحمل البرونزية البيانات الخام تمامًا كما وصلت، وتحمل الفضية بيانات تحققنا منها، وأزلنا تكراراتها، ووحّدناها في كيانات نظيفة، وتحمل الذهبية جداول على مستوى العمل مبنية لاستخدامات محددة مثل اللوحات أو ميزات تعلم الآلة. وتُحسب كل طبقة من التي قبلها، فتستطيع دائمًا تتبع رقم عائدًا إلى مصدره الخام وإعادة بناء طبقة حين يتغير المنطق.

## أسماء أخرى

المعمارية متعددة القفزات (Multi-hop architecture)؛ والطبقات البرونزية والفضية والذهبية. وتستخدم تصاميم البحيرات الأقدم الفكرة نفسها بأسماء أخرى: المناطق الخام، والموحّدة أو المنظفة، والمنسقة؛ أو الإنزال، والتدريج، والتقديم.

## الغرض

إعطاء كل مجموعة بيانات في [بحيرة البيانات](../بحيرة-البيانات/) أو [مستودع بحيرة البيانات](../مستودع-بحيرة-البيانات/) مكانًا واضحًا وفق جودتها وغرضها، وفصل اهتمامات التقاط البيانات، وتنظيفها، وتقديمها، وجعل المسار من سجل المصدر إلى الرقم المُبلغ عنه صريحًا وقابلًا لإعادة الإنتاج.

## المشكلة

لدى شركة بقالة إلكترونية مستودع بحيرة نما بلا خطة. تنزل أحداث الطلبات في جدول اسمه `orders`. تنظفها مهمة إلى `orders_clean`، ويكتب فريق آخر `orders_v2` بقواعد إزالة تكرار مختلفة، وتقرأ لوحة المالية `orders_final_fixed`، الذي يربط الأحداث الخام بقائمة منتجات تُصان يدويًا. وحين يعيد مزود دفع إرسال يوم من خطافات الويب، تقفز الإيرادات في اللوحة 4% ولا يستطيع أحد معرفة أي جدول أدخل التكرارات.

ينظف كل فريق البيانات الخام نفسها بطريقته، فلـ«صافي إيرادات أمس» ثلاثة أجوبة. وحين تُصلح علة في منطق التنظيف، لا توجد طريقة واضحة لإعادة حساب كل ما بعدها، لأن لا أحد يعرف ما يعتمد على ماذا. ولأن بعض المهام كتبت فوق الجداول الخام في مكانها، ضاعت الحمولات الأصلية للربيع الماضي.

## السياق والقوى المؤثرة

- **قابلية التتبع.** يحتاج المدققون والمحللون تفسير رقم مُبلغ عنه وصولًا إلى سجلات المصدر.
- **إعادة المعالجة.** سيتغير منطق التنظيف ومنطق العمل؛ ويجب أن تستطيع إعادة الحساب دون إعادة الاستخراج من مصادر قد لا تملك البيانات بعد الآن.
- **التنظيف المشترك مقابل الاحتياجات المحلية.** ينبغي أن تحدث إزالة التكرار، وإصلاح الأنواع، وتوحيد المفاتيح مرة، بينما تختلف تجميعات العمل لكل مستهلك.
- **الحداثة مقابل الكلفة.** تضيف كل طبقة إضافية كمونًا، وتخزينًا، وحوسبة.
- **الملكية.** تميل فرق المنصة إلى امتلاك الاستيعاب؛ وتملك فرق النطاقات أو التحليلات تعريفات العمل.
- **البساطة.** اصطلاح تسمية يفهمه الجميع أفضل من مخطط متطور لا يتبعه إلا مؤلفه.

## الحل

قسّم الجداول إلى ثلاث طبقات وافرض تدفقًا أحادي الاتجاه: من البرونزية إلى الفضية إلى الذهبية.

- **البرونزية (خام).** نسخ للإلحاق فقط من بيانات المصدر، ببيانات استيعاب وصفية (زمن التحميل، وملف المصدر أو الإزاحة، ومعرّف الدفعة). والمخطط مخطط المصدر، ربما مخزنًا عمودَ سلسلة خامًا أو عمودًا شبه منظم. لا يُسقط شيء ولا يُصلح هنا، فالبرونزية تاريخك القابل لإعادة التشغيل.
- **الفضية (منظفة وموحّدة).** بيانات محللة إلى أنواع صحيحة، ومُتحقق منها، ومزالة تكراراتها، ومربوطة بمفاتيح موحّدة، حتى يمثل كل جدول كيان عمل أو حدثًا نظيفًا واحدًا: العملاء، والطلبات، والمدفوعات. وتذهب السجلات غير الصالحة إلى جدول حجر بدلًا من الاختفاء. والفضية حيث يعيش معظم المنطق القابل لإعادة الاستخدام، وحيث تُدمج تدفقات [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/) في جداول الحالة الحالية.
- **الذهبية (جاهزة للعمل).** جداول مشكّلة للاستهلاك: مجاميع، و[المخطط النجمي](../المخطط-النجمي/) لذكاء الأعمال، وجداول ميزات لتعلم الآلة، ومنتجات بيانات لفرق أخرى. وتشفّر الذهبية تعريفات العمل مثل «صافي الإيرادات» في مكان واحد.

الطبقات خط معالجة من [الأنابيب والمرشحات](../الأنابيب-والمرشحات/) على مستوى مجموعات البيانات. وكل قفزة مهمة، دفعية أو تدفقية، لا تقرأ إلا من الطبقة السابقة وتكتب بلا أثر للتكرار إلى التالية.

## البنية

```mermaid
flowchart LR
    S1[Order service CDC] --> B1
    S2[Payment webhooks] --> B2
    S3[Product catalog export] --> B3
    subgraph Bronze
        B1[(bronze.order_events)]
        B2[(bronze.payment_events)]
        B3[(bronze.catalog_files)]
    end
    subgraph Silver
        O[(silver.orders)]
        P[(silver.payments)]
        C[(silver.products)]
        Q[(silver.quarantine)]
    end
    subgraph Gold
        G1[(gold.daily_revenue)]
        G2[(gold.fact_order_line)]
        G3[(gold.customer_features)]
    end
    B1 --> O
    B2 --> P
    B3 --> C
    B1 -.invalid.-> Q
    B2 -.invalid.-> Q
    O --> G1
    P --> G1
    O --> G2
    C --> G2
    O --> G3
```

تنزل المصادر في البرونزية واحدًا لواحد؛ لا منطق عمل في هذه القفزة. وتطبق القفزة إلى الفضية تنظيفًا لكل كيان وترسل المرفوضات إلى الحجر. وتربط القفزة إلى الذهبية كيانات الفضية وتجمّعها في جداول مشكّلة للمستهلكين. ولا تعود الأسهم إلى الخلف أبدًا ولا تتخطى الفضية أبدًا: جدول ذهبي مبني مباشرة من البرونزية أول علامة على أن الطبقات تتحلل.

## مثال

تشغّل TypeScript أدناه القفزات الثلاث لخطافات ويب المدفوعات. تقف واجهة `Table` مكان جداول مستودع البحيرة (في الإنتاج، جداول Delta أو Iceberg يكتبها Spark أو محرك SQL). يخزّن كاتب البرونزية الحمولات دون مساس، وتحلل مهمة الفضية، وتتحقق، وتزيل التكرار، وتحجر، وتجمّع مهمة الذهبية الإيرادات اليومية حسب العملة.

```typescript
interface Table<Row> {
  append(rows: readonly Row[]): Promise<void>;
  /** Replaces rows whose key matches; inserts the rest. */
  merge(rows: readonly Row[], key: (r: Row) => string): Promise<void>;
  /** Replaces one partition atomically. */
  overwritePartition(partition: string, rows: readonly Row[]): Promise<void>;
  read(filter?: (r: Row) => boolean): Promise<Row[]>;
}

interface BronzePayment {
  payload: string;     // raw JSON as received
  source: string;
  ingestedAt: string;
  batchId: string;
}

interface SilverPayment {
  paymentId: string;
  orderId: string;
  amountMinor: number; // integer cents to avoid float drift
  currency: string;
  status: "captured" | "refunded";
  occurredOn: string;  // YYYY-MM-DD
  sourceBatchId: string;
}

interface QuarantineRow {
  layer: "silver";
  table: string;
  reason: string;
  payload: string;
  batchId: string;
}

interface GoldDailyRevenue {
  day: string;
  currency: string;
  netRevenueMinor: number;
  payments: number;
}

async function landBronze(bronze: Table<BronzePayment>, payloads: string[], batchId: string) {
  const ingestedAt = new Date().toISOString();
  await bronze.append(payloads.map((payload) => ({ payload, source: "psp-webhook", ingestedAt, batchId })));
}

function toSilver(row: BronzePayment): SilverPayment | string {
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(row.payload) as Record<string, unknown>;
  } catch {
    return "unparseable JSON";
  }
  const { id, order_id, amount, currency, type, created_at } = data;
  if (typeof id !== "string" || typeof order_id !== "string") return "missing identifiers";
  if (typeof amount !== "number" || !Number.isInteger(amount)) return "amount must be integer minor units";
  if (typeof currency !== "string" || !/^[A-Z]{3}$/.test(currency)) return "invalid currency";
  if (type !== "payment.captured" && type !== "payment.refunded") return `unsupported type ${String(type)}`;
  if (typeof created_at !== "string" || Number.isNaN(Date.parse(created_at))) return "invalid timestamp";
  return {
    paymentId: id,
    orderId: order_id,
    amountMinor: amount,
    currency,
    status: type === "payment.captured" ? "captured" : "refunded",
    occurredOn: created_at.slice(0, 10),
    sourceBatchId: row.batchId,
  };
}

async function refineSilver(
  bronze: Table<BronzePayment>,
  silver: Table<SilverPayment>,
  quarantine: Table<QuarantineRow>,
  batchId: string,
) {
  const raw = await bronze.read((r) => r.batchId === batchId);
  const clean = new Map<string, SilverPayment>(); // dedupes webhook redeliveries
  const rejects: QuarantineRow[] = [];
  for (const row of raw) {
    const result = toSilver(row);
    if (typeof result === "string") {
      rejects.push({ layer: "silver", table: "payments", reason: result, payload: row.payload, batchId });
    } else {
      clean.set(`${result.paymentId}:${result.status}`, result);
    }
  }
  await silver.merge([...clean.values()], (p) => `${p.paymentId}:${p.status}`);
  await quarantine.append(rejects);
  return { accepted: clean.size, rejected: rejects.length };
}

async function buildGold(silver: Table<SilverPayment>, gold: Table<GoldDailyRevenue>, day: string) {
  const payments = await silver.read((p) => p.occurredOn === day);
  const byCurrency = new Map<string, GoldDailyRevenue>();
  for (const p of payments) {
    const agg = byCurrency.get(p.currency) ?? { day, currency: p.currency, netRevenueMinor: 0, payments: 0 };
    agg.netRevenueMinor += p.status === "captured" ? p.amountMinor : -p.amountMinor;
    agg.payments += 1;
    byCurrency.set(p.currency, agg);
  }
  // Recomputing the whole day keeps the hop idempotent.
  await gold.overwritePartition(day, [...byCurrency.values()]);
}

// Usage: one micro-batch through all three layers.
async function runPaymentsPipeline(
  tables: {
    bronze: Table<BronzePayment>;
    silver: Table<SilverPayment>;
    quarantine: Table<QuarantineRow>;
    gold: Table<GoldDailyRevenue>;
  },
  webhookPayloads: string[],
) {
  const batchId = crypto.randomUUID();
  await landBronze(tables.bronze, webhookPayloads, batchId);
  const stats = await refineSilver(tables.bronze, tables.silver, tables.quarantine, batchId);
  const affectedDays = new Set(
    (await tables.silver.read((p) => p.sourceBatchId === batchId)).map((p) => p.occurredOn),
  );
  for (const day of affectedDays) await buildGold(tables.silver, tables.gold, day);
  console.log(`batch ${batchId}: ${stats.accepted} accepted, ${stats.rejected} quarantined`);
}
```

لكل قفزة مهمة واحدة. لا ترفض البرونزية شيئًا أبدًا، فيمكن التحقيق في خطاف ويب مشوّه وإعادة تشغيله. وتزيل الفضية تكرار خطافات الويب المعاد تسليمها بدمج مفهرس على الدفعة والحالة، وهذه بالضبط العلة التي ضخّمت الإيرادات في قصة المشكلة. وتعيد الذهبية حساب أقسام أيام كاملة، فإعادة تشغيلها بعد إصلاح في الفضية تعطي الجواب المصحح بدلًا من العدّ المزدوج.

## متى تستخدمه

- حين تشغّل بحيرة أو مستودع بحيرة بعدة مصادر ومستهلكين وتحتاج اصطلاحًا مشتركًا لمكان عيش البيانات الخام، والمنظفة، وبيانات العمل.
- حين تحتاج نسبًا من الأرقام المُبلغ عنها عائدًا إلى سجلات المصدر الخام، للتدقيق أو تصحيح الأخطاء.
- حين يتشارك منطقَ التنظيف والتوحيد مستهلكون كثيرون وينبغي كتابته مرة.
- حين تتوقع أن تتغير قواعد العمل وتريد إعادة بناء الجداول اللاحقة من التاريخ الخام المحفوظ.
- حين تحتاج الفرق حدود ملكية واضحة، مثلًا فريق منصة يملك البرونزية والفضية وفرق نطاقات تملك الذهبية.

## متى لا تستخدمه

- حين يكون لديك مصدر واحد ولوحة واحدة. فثلاث طبقات تضاعف المهام والجداول ثلاث مرات لفائدة قليلة؛ وخطوة تحويل واحدة تكفي.
- حين تكون متطلبات الكمون دون الثانية. فكل قفزة تضيف تأخيرًا؛ وخط [معالجة التدفقات](../معالجة-التدفقات/) يقدّم النتائج مباشرة أنسب.
- حين ستكون الطبقات شكلية. إن كانت الفضية نسخة من البرونزية بأعمدة معاد تسميتها، فأسقطها بدلًا من الدفع مقابلها.
- حين تستخدم مؤسستك أصلًا ترتيب طبقات مختلفًا ناجحًا (مثلًا قبو خام، وقبو عمل، وأسواق من [قبو البيانات](../قبو-البيانات/)). فإعادة تسمية الطبقات إلى برونزية وفضية وذهبية لا تضيف شيئًا.
- حين تمنع قواعد تقليل البيانات الصارمة حفظ البيانات الشخصية الخام إلى أجل غير مسمى، وليست لديك خطة لإنهاء صلاحية البرونزية أو تنقيحها.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| اصطلاح واضح مفهوم على نطاق واسع لوضع مجموعات البيانات | تخزين وحوسبة إضافيان لكل نسخة |
| يتيح التاريخ الخام إعادة تشغيل وإعادة بناء كاملين | كمون مضاف لكل قفزة |
| يُشارك منطق التنظيف ويُختبر مرة في الفضية | لا تقول الطبقات شيئًا عن كيفية نمذجة البيانات داخلها |
| نسب من الأرقام الذهبية إلى السجلات البرونزية | سهل التقليد الأعمى: تتكاثر الطبقات («البلاتينية»، «الفضية-2») بلا غرض |
| تتحسن الجودة بشكل متوقع على طول التدفق | تزيد البيانات الخام المحفوظة التزامات الخصوصية والاحتفاظ |

التوتر المحوري بين البنية والعبء. ثلاث طبقات قيمة افتراضية معقولة لأنها تفصل اهتمامات تختلف فعلًا: الالتقاط، والتوحيد، والاستهلاك. وتصبح عبئًا حين تُطبق آليًا. عامل الطبقات عقود جودة (البرونزية كاملة، والفضية صحيحة، والذهبية ذات معنى) لا نسخًا إلزامية، وتخطَّ القفزات أو ادمجها حيث لا يضيف عقد شيئًا.

## ملاحظات التنفيذ

- **أبقِ البرونزية للإلحاق فقط وكاملة.** خزّن الحمولة الأصلية، حتى إن حللت أيضًا بعض الأعمدة. وسجّل إزاحات المصدر أو أسماء الملفات حتى يمكن تتبع صف برونزي إلى أصله.
- **اجعل كل قفزة بلا أثر للتكرار.** استخدم دمجًا مفهرسًا على المعرّفات الطبيعية في الفضية والكتابة فوق الأقسام في الذهبية. فتصبح إعادات التشغيل بعد الإخفاقات روتينية.
- **احجر، لا تُسقط.** تذهب السجلات غير الصالحة إلى جدول [الحجر الصحي](../الحجر-الصحي/) مع السبب، ويملك أحد مراجعته. وتتبّع معدل الحجر مقياسًا لـ[جودة البيانات](https://en.wikipedia.org/wiki/Data_quality).
- **ضع فحوص جودة البيانات عند الحدود.** أكّد التوقعات (مفاتيح غير فارغة، ونطاقات صالحة، وسلامة مرجعية) عند كتابة الفضية والذهبية، واخفق أو نبّه عند المخالفات.
- **نمذج داخل الطبقات.** تتعلق معمارية الميداليات بالتدفق، لا النمذجة. استخدم [المخطط النجمي](../المخطط-النجمي/) أو جداول عريضة في الذهبية، وفكّر في [قبو البيانات](../قبو-البيانات/) أو كيانات مطبَّعة في الفضية.
- **عالج تزايديًا.** لا تقرأ إلا بيانات البرونزية الجديدة (حسب الدفعة، أو الإزاحة، أو تغذية التغييرات) بدلًا من إعادة مسح كل شيء، واحتفظ بالقدرة على إعادة بناء كاملة.
- **خطط للحذف.** يجب أن تصل حذوفات الخصوصية إلى الطبقات الثلاث. أبقِ البيانات الشخصية في بضعة أعمدة وجداول معروفة جيدًا حتى يمكن العثور عليها.

## استخدامات معروفة

- توثّق Databricks معمارية الميداليات بوصفها نمط التصميم الموصى به لبيانات مستودع البحيرة، وكثيرًا ما تُنظم خطوط Lakeflow Declarative Pipelines (سابقًا Delta Live Tables) لديها بهذه الطريقة.
- توصي Microsoft Fabric بنمط الميداليات لمستودعات بحيرات OneLake، بإرشادات حول مستودعات بحيرات أو مساحات عمل منفصلة لكل طبقة.
- يصف توثيق Azure Databricks على Microsoft Learn الطبقات نفسها وتوقعاتها.

## أنماط ذات صلة

- [مستودع بحيرة البيانات](../مستودع-بحيرة-البيانات/): المنصة التي تُطبق عليها معمارية الميداليات في الغالب.
- [بحيرة البيانات](../بحيرة-البيانات/): الموطن الأقدم للمناطق الخام، والمنظفة، والمنسقة التي يعيد هذا النمط تسميتها وصياغتها رسميًا.
- [الأنابيب والمرشحات](../الأنابيب-والمرشحات/): الشكل العام للتدفق؛ كل قفزة مرشح على مجموعات البيانات.
- [المخطط النجمي](../المخطط-النجمي/): نموذج نموذجي للجداول الذهبية التي تخدم ذكاء الأعمال.
- [قبو البيانات](../قبو-البيانات/): ترتيب طبقات بديل أو مكمّل، كثيرًا ما يوضع فيه القبو الخام في الفضية.
- [الاستخراج والتحميل والتحويل](../الاستخراج-والتحميل-والتحويل/): أسلوب التحميل الذي تفترضه الميداليات: أنزل أولًا، وحوّل داخل المنصة.
- [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/): مدخل برونزي شائع تدمجه الفضية في جداول الحالة الحالية.
- [الحجر الصحي](../الحجر-الصحي/): حيث تذهب السجلات التي تخفق في تحقق الفضية.

## المراجع وقراءات إضافية

- Databricks، «What is the medallion lakehouse architecture?»، توثيق Databricks. <https://docs.databricks.com/aws/en/lakehouse/medallion>
- Databricks، «Medallion Architecture»، المسرد. <https://www.databricks.com/glossary/medallion-architecture>
- Microsoft، «What is the medallion lakehouse architecture?»، توثيق Azure Databricks. <https://learn.microsoft.com/en-us/azure/databricks/lakehouse/medallion>
- Microsoft، «Implement medallion lakehouse architecture in Microsoft Fabric»، Microsoft Learn. <https://learn.microsoft.com/en-us/fabric/onelake/onelake-medallion-lakehouse-architecture>
- Michael Armbrust وAli Ghodsi وReynold Xin وMatei Zaharia، «Lakehouse: A New Generation of Open Platforms that Unify Data Warehousing and Advanced Analytics»، CIDR 2021. <https://www.cidrdb.org/cidr2021/papers/cidr2021_paper17.pdf>
- Joe Reis وMatt Housley، *Fundamentals of Data Engineering*، O'Reilly، 2022.
- Martin Fowler، «DataLake»، martinfowler.com، 2015. يناقش حفظ البيانات الخام وبناء عروض منسقة منها. <https://martinfowler.com/bliki/DataLake.html>
