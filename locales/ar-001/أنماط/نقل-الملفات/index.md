---
title: نقل الملفات
slug: نقل-الملفات
category: enterprise-integration
kind: pattern
summary: ادمج التطبيقات بأن يكتب أحدها ملفات بصيغة وموقع متفق عليهما يقرؤها آخر ويعالجها وفق جدوله الخاص.
aliases:
  - نقل الملفات
  - التكامل القائم على الملفات
  - تبادل الملفات الدفعي
  - File Transfer
  - File-Based Integration
  - Batch File Exchange
tags:
  - integration-styles
  - batch
  - eip
  - data-exchange
related:
  - قاعدة-البيانات-المشتركة
  - استدعاء-الإجراء-البعيد
  - المراسلة
  - إيصال-الاستلام
  - المستقبِل-متساوي-القوى
  - نموذج-البيانات-القياسي
  - المستهلك-بالاستطلاع
  - مترجم-الرسائل
---
# نقل الملفات

## ملخص

يصل نقل الملفات بين تطبيقين عبر الملفات. يكتب المنتج بياناته إلى ملف بصيغة يتفق عليها الطرفان، ويُسقطه في موقع مشترك، ويعود إلى عمله؛ ويلتقط المستهلك الملف لاحقًا ويستورده. وهو الأقدم والأكثر شمولًا بين أساليب التكامل الأربعة في *Enterprise Integration Patterns*، ويبقى الإجابة الصحيحة أكثر مما توحي سمعته.

## أسماء أخرى

التكامل القائم على الملفات، وتبادل الملفات الدفعي، و«إسقاط الملفات»، أو «واجهة الملفات المسطحة». وفي العمل بين الشركات تسافر الفكرة نفسها باسم [التبادل الإلكتروني للبيانات](https://en.wikipedia.org/wiki/Electronic_data_interchange) (EDI) حين تكون صيغة الملف معيارًا مثل ANSI X12 أو UN/EDIFACT.

## الغرض

تمكين تطبيقات مبنية على منصات مختلفة، وبلغات مختلفة، وبفرق أو شركات مختلفة، من مشاركة البيانات دون أن يعرف أحدها شيئًا عن الآخر إلا صيغة ملف، وموقعًا، وجدولًا.

## المشكلة

تتلقى منصة التجارة الإلكترونية لديك طلبات طوال اليوم. ويشحنها مستودع طرف ثالث، تديره شركة أخرى على نظام لن تراه أبدًا. وبرمجيات المستودع عمرها عقد، وتشغّل استيرادًا ليليًا، ويعرض مورّدها خيار تكامل واحدًا بالضبط: «ضع ملف CSV في مجلد SFTP لدينا قبل الثانية صباحًا وسنشحنه صباح اليوم التالي».

تستطيع المجادلة لأجل واجهة برمجية. لن يبنيها المورّد هذا العام. وتستطيع طلب وصول إلى قاعدة بياناتهم. سيضحكون. وما *يستطيع* الطرفان فعله، بأدوات يملكانها مسبقًا، قراءة الملفات وكتابتها. فكل نظام تشغيل، وكل لغة، وكل تطبيق جاهز يعرف كيف يفعل ذلك.

ومع ذلك يجب أن يعمل التكامل بموثوقية. يجب ألا يستورد المستودع أبدًا نصف ملف لأن تصديرك كان ما زال يكتبه. ويجب ألا يشحن الطلب نفسه مرتين أبدًا لأن ملفًا التُقط مرتين. وحين يضيع طلب، يجب أن يستطيع أحد قول في أي ملف كان، وهل وصل ذلك الملف، وهل كان كاملًا.

## السياق والقوى المؤثرة

- **عدم التجانس.** لا تتشارك التطبيقات بيئة تشغيل، أو لغة، أو مورّدًا. والملفات القاسم المشترك الأدنى.
- **الاستقلال.** يريد كل طرف تغيير داخلياته بحرية. وصيغة الملف عقد ضيق وصريح يخفي كل شيء آخر.
- **إيقاعات مختلفة.** يعمل المنتج في الوقت الحقيقي؛ وقد يعمل المستهلك مرة في الليلة. وينبغي ألا ينتظر أيٌّ منهما الآخر.
- **الحدود التنظيمية.** عبر الشركات، كثيرًا ما يكون إسقاط ملف عبر [SFTP](https://en.wikipedia.org/wiki/SSH_File_Transfer_Protocol) القناة الوحيدة التي ستوافق عليها فرق الأمن والشؤون القانونية سريعًا.
- **الحجم.** نقل مليون صف رخيص ملفًا مضغوطًا واحدًا ومكلف مليون استدعاء شبكي.
- **الحداثة.** البيانات التي تنتقل مرة يوميًا عمرها يصل إلى يوم حين تصل. تتحمل بعض عمليات العمل ذلك؛ وكثير منها لا يتحمله.
- **الهشاشة التشغيلية.** قد تكون الملفات جزئية، أو مكررة، أو مسماة خطأً، أو متأخرة، أو متخطاة بصمت. ولا تخبرك أي من التمديدات؛ يجب أن تبني تلك الفحوص بنفسك.

## الحل

اتفقوا على صيغة ملف، واصطلاح تسمية، وموقع، وجدول. يصدّر المنتج بياناته إلى ملف وينشره في الموقع؛ ويكتشف المستهلك الملفات الجديدة، ويتحقق منها، ويستوردها، ويسجّل أنه فعل ذلك. ويحوّل كل تطبيق بين نموذجه الداخلي وصيغة الملف المشتركة، فلا يحتاج أيٌّ منهما معرفة داخليات الآخر.

المشاركون:

- **المنتج (المصدِّر)**: يستخرج البيانات من مخزنه ويكتبها بالصيغة المتفق عليها.
- **صيغة الملف**: العقد. [القيم المفصولة بفواصل](https://en.wikipedia.org/wiki/Comma-separated_values) (CSV)، أو السجلات ثابتة العرض، أو XML، أو JSON Lines، أو Parquet، أو معيار صناعي. ومواصفتها الواجهة البرمجية للتكامل.
- **الموقع المشترك**: دليل على مشاركة شبكية، أو خادم SFTP، أو حاوية تخزين كائنات.
- **البيان أو المقطع الختامي**: بيانات وصفية تخبر المستهلك أن الملف كامل وسليم: عدد السجلات، و[المجموع الاختباري](https://en.wikipedia.org/wiki/Checksum)، ومعرّف الدفعة، ووقت الإنشاء.
- **المستهلك (المستورِد)**: يكتشف الملفات، ويتحقق منها، ويحوّلها إلى نموذجه، ويتتبع أي الملفات عالجها.

القرارات التي تصنع نقل الملفات أو تكسره ليست عن الصيغة. إنها عن *الاكتمال* (كيف يعرف المستهلك أن الملف انتهى؟)، و*الهوية* (كيف يعرف أنه رأى هذا الملف من قبل؟)، و*الملكية* (من يحذف الملفات أو يؤرشفها، ومتى؟).

## البنية

```mermaid
sequenceDiagram
    participant P as Producer (order service)
    participant S as Shared location (SFTP or bucket)
    participant C as Consumer (warehouse import)
    P->>P: Export orders to temp file
    P->>S: Upload orders-2026-12-10.csv.part
    P->>S: Rename to orders-2026-12-10.csv
    P->>S: Write orders-2026-12-10.manifest.json
    Note over C: Nightly schedule fires
    C->>S: List *.manifest.json
    C->>S: Read data file, verify count and checksum
    C->>C: Import rows idempotently
    C->>S: Move files to archive/
```

يكتب المنتج إلى اسم مؤقت ولا يعيد التسمية إلا حين يكون الملف كاملًا، لأن إعادة التسمية داخل نظام ملفات واحد [ذرية](https://en.wikipedia.org/wiki/Atomicity_(database_systems)) بينما الكتابة الطويلة ليست كذلك. ويكتب البيان أخيرًا، فيعني وجود البيان «ملف البيانات جاهز». ولا يبحث المستهلك إلا عن البيانات، ويفحص ملف البيانات مقابلها، ويستورد، ويؤرشف. والملف الذي يخفق في التحقق يذهب إلى مجلد حجر ليفحصه إنسان بدلًا من استيراده أو إسقاطه بصمت.

## مثال

يكتب المصدِّر أدناه طلبات يوم بصيغة CSV، ثم ينشر بيانًا يحتوي عدد الصفوف ومجموعًا اختباريًا SHA-256. ولا يعالج المستورِد إلا الملفات التي لها بيان، ويتحقق منها، ويتخطى الدفعات التي استوردها مسبقًا، ويؤرشف ما عالجه.

```typescript
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";

interface OrderLine {
  orderId: string;
  sku: string;
  quantity: number;
  shipToPostalCode: string;
}

interface Manifest {
  batchId: string;
  dataFile: string;
  recordCount: number;
  sha256: string;
  createdAt: string;
  formatVersion: 2;
}

const HEADER = ["order_id", "sku", "quantity", "ship_to_postal_code"];

function csvField(value: string | number): string {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function sha256(content: string): string {
  return createHash("sha256").update(content, "utf8").digest("hex");
}

export async function exportOrders(outboxDir: string, businessDate: string, lines: OrderLine[]): Promise<Manifest> {
  const batchId = `orders-${businessDate}`;
  const dataFile = `${batchId}.csv`;
  const rows = lines.map((l) => [l.orderId, l.sku, l.quantity, l.shipToPostalCode].map(csvField).join(","));
  const content = [HEADER.join(","), ...rows].join("\r\n") + "\r\n";

  // Write under a temporary name, then rename: readers never see a half-written file.
  const tmp = path.join(outboxDir, `${dataFile}.part`);
  await writeFile(tmp, content, "utf8");
  await rename(tmp, path.join(outboxDir, dataFile));

  const manifest: Manifest = {
    batchId,
    dataFile,
    recordCount: lines.length,
    sha256: sha256(content),
    createdAt: new Date().toISOString(),
    formatVersion: 2,
  };
  // The manifest goes last: its presence is the "ready" signal.
  const manifestTmp = path.join(outboxDir, `${batchId}.manifest.json.part`);
  await writeFile(manifestTmp, JSON.stringify(manifest, null, 2), "utf8");
  await rename(manifestTmp, path.join(outboxDir, `${batchId}.manifest.json`));
  return manifest;
}

export interface ImportLedger {
  hasImported(batchId: string): Promise<boolean>;
  recordImport(batchId: string, lines: OrderLine[]): Promise<void>; // one transaction
}

function parseCsv(content: string): OrderLine[] {
  const [header, ...rows] = content.trimEnd().split("\r\n");
  if (header !== HEADER.join(",")) throw new Error(`unexpected header: ${header}`);
  // This format never quotes fields that the warehouse reads; a full CSV parser handles the general case.
  return rows.map((row, i) => {
    const [orderId, sku, quantity, shipToPostalCode] = row.split(",");
    const qty = Number(quantity);
    if (!orderId || !sku || !shipToPostalCode || !Number.isInteger(qty) || qty <= 0) {
      throw new Error(`invalid row ${i + 2}: ${row}`);
    }
    return { orderId, sku, quantity: qty, shipToPostalCode };
  });
}

export async function importPendingBatches(inboxDir: string, ledger: ImportLedger): Promise<string[]> {
  const archiveDir = path.join(inboxDir, "archive");
  const quarantineDir = path.join(inboxDir, "quarantine");
  await Promise.all([mkdir(archiveDir, { recursive: true }), mkdir(quarantineDir, { recursive: true })]);

  const imported: string[] = [];
  const manifests = (await readdir(inboxDir)).filter((f) => f.endsWith(".manifest.json")).sort();

  for (const manifestName of manifests) {
    const manifest = JSON.parse(await readFile(path.join(inboxDir, manifestName), "utf8")) as Manifest;
    const dataPath = path.join(inboxDir, manifest.dataFile);
    const move = async (dir: string) => {
      await rename(dataPath, path.join(dir, manifest.dataFile));
      await rename(path.join(inboxDir, manifestName), path.join(dir, manifestName));
    };

    if (await ledger.hasImported(manifest.batchId)) {
      await move(archiveDir); // a redelivered file: harmless, just tidy up
      continue;
    }
    try {
      const content = await readFile(dataPath, "utf8");
      if (sha256(content) !== manifest.sha256) throw new Error("checksum mismatch");
      const lines = parseCsv(content);
      if (lines.length !== manifest.recordCount) {
        throw new Error(`expected ${manifest.recordCount} records, found ${lines.length}`);
      }
      await ledger.recordImport(manifest.batchId, lines);
      await move(archiveDir);
      imported.push(manifest.batchId);
    } catch (error) {
      console.error(`batch ${manifest.batchId} quarantined:`, error);
      await move(quarantineDir);
    }
  }
  return imported;
}
```

يستدعي مجدول على كل جانب هذه الدوال. وعلى جانب المنتج، تعمل مهمة بعد إغلاق يوم العمل:

```typescript
const lines = await loadShippableOrderLines("2026-12-10");
const manifest = await exportOrders("/srv/outbox/warehouse", "2026-12-10", lines);
console.info(`exported ${manifest.recordCount} lines as ${manifest.batchId}`);
// An SFTP sync job then copies the outbox to the warehouse, data file first, manifest last.

declare function loadShippableOrderLines(businessDate: string): Promise<OrderLine[]>;
```

ثلاثة تفاصيل تحمل الموثوقية. إعادة التسمية تجعل النشر ذريًا. والبيان يجعل الاكتمال قابلًا للفحص حتى حين لا يستطيع النقل (SFTP، أو أداة مزامنة، أو إنسان بذاكرة USB) ضمانه. والدفتر المفهرس بـ`batchId` يجعل الاستيراد [متساوي القوى](https://en.wikipedia.org/wiki/Idempotence)، فالملف المسلّم مرتين يُستورد مرة واحدة. ويجب أن يسجّل الدفتر الدفعة في معاملة قاعدة البيانات نفسها للصفوف المستوردة، وإلا يعيد انهيار بين الاثنين إدخال التكرارات.

## متى تستخدمه

- حين لا يستطيع الطرف الآخر إلا تبادل الملفات: نظام قديم، أو تطبيق جاهز، أو واجهة دفعية لشريك، أو صيغة تقارير لجهة تنظيمية.
- حين تعبر حدًا تنظيميًا يكون فيه SFTP أو حاوية تخزين كائنات القناة المعتمدة.
- حين تكون البيانات دفعة بطبيعتها (تسويات نهاية اليوم، ودورات الرواتب، وقوائم الأسعار، ولقطات المخزون الليلية) ويقبل العمل ساعات من التأخير.
- حين تكون الأحجام كبيرة بما يكفي ليتفوق النقل بالجملة على الاستدعاءات سجلًا سجلًا بمراتب.
- حين تغذّي خط تحليلات أو بحيرة بيانات، حيث الملفات بالصيغ العمودية وحدة العمل الأصلية.

## متى لا تستخدمه

- حين يحتاج العمل البيانات في ثوانٍ أو دقائق: مستويات المخزون في صفحة منتج، وتفويض الدفع، وفحوص الاحتيال. فاستخدم [المراسلة](../المراسلة/) أو [استدعاء الإجراء البعيد](../استدعاء-الإجراء-البعيد/).
- حين يجب أن يتفق التطبيقان على البيانات نفسها في اللحظة نفسها، مثلًا نظامان يجب ألا يبيع كلاهما القطعة الأخيرة. فذلك يستدعي مصدر حقيقة واحدًا، مثل [قاعدة البيانات المشتركة](../قاعدة-البيانات-المشتركة/) أو استدعاء الخدمة المالكة.
- حين تتحكم في الطرفين ويتشاركان مسبقًا وسيط رسائل. فكتابة الملفات لتجنب استخدامه تضيف جدولة، وتنظيفًا، ومراقبة بلا مقابل.
- حين تكون البيانات تدفقًا من تغييرات صغيرة مستقلة. فتجميعها في ملفات يضيف تأخيرًا ويحوّل سجلًا سيئًا واحدًا إلى ملف سيئ واحد.
- حين تكون الحمولات كبيرة لكن المحادثة دقيقة الحبيبات. فضع الجزء الكبير في التخزين ومرّر مرجعًا بـ[إيصال الاستلام](../إيصال-الاستلام/) بدلًا من ذلك.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يعمل مع أي منصة، أو لغة، أو منتج جاهز تقريبًا | التأخير محدود بالجدول، كثيرًا بالساعات |
| أدنى اقتران: لا تُشارك إلا صيغة الملف والموقع | تنحرف البيانات عن التزامن بين الدورات |
| فعّال للأحجام الكبيرة؛ تنضغط الملفات وتُبث جيدًا | الاكتمال، والتكرار، والترتيب مشكلتك |
| سهل الفحص، وإعادة التشغيل، والأرشفة للتدقيق | تُكتشف الإخفاقات متأخرة، كثيرًا بمستخدم عمل |
| يعمل كل طرف وفق جدوله ويمكن أن يكون غير متصل | تحتاج اصطلاحات التسمية، والتنظيف، والاحتفاظ حوكمة |
| ملاءمة طبيعية للتبادلات بين الشركات والمنظمة | تتطلب تغييرات المخطط إصدارات منسقة أو صيغًا ذات إصدارات |

التوتر المحوري بين فك الاقتران والحداثة. يعطيك نقل الملفات أرخى اقتران بين أساليب التكامل الأربعة: لا يتشارك التطبيقان إلا صيغة، ويمكن أن يتعطل أيٌّ منهما لساعات دون أن يلاحظ الآخر. والثمن أن الأنظمة تختلف حول العالم بين الدورات، ولا تكتشف المشكلات إلا حين يتأخر الملف التالي أو يكون خاطئًا. وتستطيع تقليص الفاصل (ملفات كل ساعة، ثم كل خمس دقائق) لكن في مكان ما على ذلك المسار تبني نظام مراسلة بطيئًا ومصنوعًا يدويًا، ويصبح [المراسلة](../المراسلة/) الحقيقي الأداة الأفضل.

## ملاحظات التنفيذ

- **أشِر إلى الاكتمال صراحة.** استخدم أسماء مؤقتة وأعد التسمية، أو بيانًا أو ملف علامة «تم»، أو سجلًا ختاميًا بالأعداد. ولا تعتمد أبدًا على «توقف الملف عن النمو».
- **اجعل الاستيرادات متساوية القوى.** سجّل معرّفات الدفعات المعالجة في قاعدة بيانات المستهلك، في المعاملة نفسها للبيانات المستوردة. هذه نسخة عالم الملفات من [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/).
- **أعطِ الصيغة إصدارًا.** ضمّن إصدار الصيغة في البيان أو صف الترويسة، ودع المستهلك يقبل الإصدارين الحالي والسابق أثناء الترحيل.
- **حدّد الصيغة بدقة.** «CSV» ليست مواصفة. دوّن الترميز، والفاصل، وقواعد الاقتباس، ونهايات الأسطر، وصيغ التاريخ والعشري، والمنطقة الزمنية. و[RFC 4180](https://www.rfc-editor.org/rfc/rfc4180) خط أساس مفيد لـCSV.
- **فضّل اللقطات الكاملة حين تستطيع.** اللقطة الكاملة كل ليلة ذاتية الشفاء؛ وتدفق ملفات الفروقات ينكسر إلى الأبد إن ضاع فرق واحد. وتحتاج الفروقات أرقام تسلسل وكشف فجوات.
- **احجر، لا تُسقط.** انقل الملفات غير الصالحة جانبًا، ونبّه، واحتفظ بها للتشخيص.
- **راقب الغياب.** أشيع إخفاق ملف لا يصل أبدًا. نبّه حين يتأخر الملف المتوقع، لا فقط حين تخفق المعالجة.
- **الالتقاط المدفوع بالأحداث.** يستطيع تخزين الكائنات إشعار المستهلك حين يصل ملف (مثلًا إشعارات أحداث Amazon S3)، ما يزيل تأخير الاستطلاع مع إبقاء عقد الملف.
- **الاختبار.** احتفظ بمجموعة ملفات ذهبية، بما فيها المشوهة، وشغّل المستورِد مقابلها في التكامل المستمر.

## استخدامات معروفة

- تبادلات EDI بين تجار التجزئة والمورّدين، باستخدام مستندات ANSI X12 أو UN/EDIFACT المرسلة عبر SFTP أو AS2 ([RFC 4130](https://www.rfc-editor.org/rfc/rfc4130)).
- شبكة غرفة المقاصة الآلية الأمريكية، التي تنقل المدفوعات ملفات دفعية بصيغة Nacha.
- تغذيات الرواتب، والمزايا، وكشوف الحسابات المصرفية بين الشركات ومزوّدي خدماتها.
- استيعاب بحيرات البيانات، حيث تُنزل الأنظمة السابقة ملفات Parquet أو CSV في تخزين الكائنات للمهام اللاحقة.
- توفر أطر التكامل هذا الأسلوب مباشرة، مثلًا مكونا File وFTP في Apache Camel وقارئات الملفات وكاتباتها في Spring Batch.

## أنماط ذات صلة

- [قاعدة البيانات المشتركة](../قاعدة-البيانات-المشتركة/): أسلوب التكامل الذي يقايض فك اقتران الملفات بمخزن واحد متسق دائمًا.
- [استدعاء الإجراء البعيد](../استدعاء-الإجراء-البعيد/): الأسلوب حين يحتاج تطبيق أن يتصرف آخر الآن ويجيب.
- [المراسلة](../المراسلة/): الأسلوب الذي يُبقي فك اقتران نقل الملفات مع نقل وحدات صغيرة من البيانات بسرعة وموثوقية.
- [إيصال الاستلام](../إيصال-الاستلام/): يجمع المراسلة مع الملفات المخزنة، ممررًا مرجعًا بدلًا من حمولة كبيرة.
- [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/): التقنية التي تجعل التسليم المتكرر للملفات آمنًا.
- [المستهلك بالاستطلاع](../المستهلك-بالاستطلاع/): سلوك جانب المستهلك لمهمة استيراد مجدولة.
- [مترجم الرسائل](../مترجم-الرسائل/): التحويل بين نموذج كل تطبيق والصيغة المشتركة.
- [نموذج البيانات القياسي](../نموذج-البيانات-القياسي/): صيغة مشتركة تمنع واجهات الملفات الكثيرة من اختراع كلٍّ صيغته.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. مصدر النمط وأساليب التكامل الأربعة. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe وBobby Woolf، «File Transfer»، موقع Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/FileTransferIntegration.html>
- Gregor Hohpe وBobby Woolf، «Integration Styles»، موقع Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/IntegrationStylesIntro.html>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017. يغطي الفصل عن المعالجة الدفعية تدفقات البيانات القائمة على الملفات على نطاق واسع. <https://dataintensive.net/>
- Y. Shafranovich، «Common Format and MIME Type for Comma-Separated Values (CSV) Files»، RFC 4180، 2005. <https://www.rfc-editor.org/rfc/rfc4180>
- D. Moberg وR. Drummond، «MIME-Based Secure Peer-to-Peer Business Data Interchange Using HTTP, Applicability Statement 2 (AS2)»، RFC 4130، 2005. <https://www.rfc-editor.org/rfc/rfc4130>
- توثيق Apache Camel، مكوّن «File». <https://camel.apache.org/components/latest/file-component.html>
- توثيق مشروع Spring Batch. <https://spring.io/projects/spring-batch>
- ويكيبيديا، «Managed file transfer». <https://en.wikipedia.org/wiki/Managed_file_transfer>
