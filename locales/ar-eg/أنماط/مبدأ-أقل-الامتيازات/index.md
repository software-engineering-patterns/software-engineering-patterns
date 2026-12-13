---
title: مبدأ أقل الامتيازات
slug: مبدأ-أقل-الامتيازات
category: security
kind: pattern
summary: أعطِ كل مستخدم، وعملية، ومكوّن فقط الصلاحيات التي يحتاجها لمهمته الحالية، وفقط ما دام يحتاجها.
aliases:
  - مبدأ أقل الامتيازات
  - أقل الامتيازات
  - مبدأ أقل سلطة
  - مبدأ الحد الأدنى من الامتيازات
  - Principle of Least Privilege
  - Least Privilege
  - Principle of Least Authority
  - Principle of Minimal Privilege
tags:
  - security
  - access-control
  - authorization
  - saltzer-schroeder
related:
  - الدفاع-المتعمق
  - فصل-الامتيازات
  - فصل-الامتيازات-بين-العمليات
  - الأمان-القائم-على-القدرات
  - التحكم-في-الوصول-القائم-على-الأدوار
  - إدارة-الأسرار
  - أقل-آلية-مشتركة
  - صندوق-الرمل
---
# مبدأ أقل الامتيازات

## ملخص

يقول مبدأ أقل الامتيازات إن كل برنامج وكل مستخدم ينبغي أن يعمل بأصغر مجموعة امتيازات لازمة لإنجاز المهمة الحالية. وحين يحدث خطأ، عبر علة، أو اعتماد مسروق، أو مطّلع خبيث، يكون الضرر محدودًا بما سُمح لتلك الهوية بفعله. لا يوقف أقل الامتيازات الاختراق الأول؛ بل يقلّص قيمة الاختراق.

## أسماء أخرى

أقل الامتيازات (Least Privilege)، ومبدأ أقل سلطة (Principle of Least Authority، POLA، شائع في مجتمع أمان القدرات)، ومبدأ الحد الأدنى من الامتيازات (Principle of Minimal Privilege).

## الغرض

حد الضرر الذي يستطيع أي حادث، أو خطأ، أو اختراق إحداثه، وتقليل عدد التفاعلات بين المكوّنات المميّزة التي يجب أن تدققها.

## المشكلة

يشغّل متجر إلكتروني مهمة ليلية تصدّر فواتير الأمس إلى نظام المحاسبة. حين كُتبت، كانت أسرع طريقة لجعلها تعمل إعادة استخدام اعتمادات قاعدة بيانات التطبيق الرئيسي ومفاتيح مسؤول الحساب السحابي، التي كانت أصلًا في بيئة النشر. وعملت المهمة، ولم ينظر إليها أحد مرة أخرى.

بعد عامين، تُخترق اعتمادية لمهمة التصدير في هجوم على سلسلة التوريد. ويعمل الكود الخبيث داخل المهمة، باعتمادات المهمة. فيستطيع قراءة تجزئة كلمة مرور كل عميل، وتغيير أسعار المنتجات، وحذف النسخ الاحتياطية، وإنشاء مستخدمين سحابيين جدد للاحتفاظ بالوصول. احتاجت مهمة التصدير قراءة جدول واحد وكتابة ملف واحد إلى حاوية واحدة. وائتُمنت على الشركة كلها.

هذا أشيع شكل لاختراق مدمر: موطئ القدم الأول صغير، والامتياز المفرط يحوّله إلى كبير. وقالها Saltzer وSchroeder بوضوح عام 1975: كل برنامج وكل مستخدم ينبغي أن يعمل باستخدام أقل مجموعة امتيازات لازمة لإنجاز المهمة. وخالفت مهمة التصدير ذلك المبدأ بثلاث طرق: كان لها صلاحيات على موارد لم تستخدمها قط (جداول أخرى)، وأنواع وصول لم تحتجها قط (الكتابة، والحذف)، ووصول لمدة أطول بكثير من تشغيلها (مفاتيح دائمة لمهمة من خمس دقائق).

## السياق والقوى المؤثرة

- **الصلاحيات الواسعة مريحة.** منح وصول المسؤول يجعل الخطأ يختفي اليوم. وتحديد الصلاحيات الدقيقة يتطلب وقتًا ومعرفة.
- **تتغير المتطلبات.** تكسب مهمة محدودة النطاق ميزة، فتصطدم بـ«الوصول مرفوض» في الإنتاج، فيوسّع أحدهم المنحة بدلًا من تعديلها.
- **تتراكم الصلاحيات.** ينتقل الناس بين الفرق ويحتفظون بالوصول القديم. وتحصل الخدمات على منح جديدة ولا تفقد القديمة أبدًا.
- **الضيق المفرط إخفاق أيضًا.** النظام الذي يحجب العمل المشروع يدرّب الناس على طلب استثناءات شاملة أو مشاركة الاعتمادات.
- **الحبيبية تكلف.** تحتاج الأدوار الدقيقة والمنح لكل مورد أدوات، ومراجعات، وانضباط تسمية لتبقى قابلة للإدارة.
- **تعيش المنح الساكنة أطول من غرضها.** صلاحية مطلوبة مرة في الشهر ينبغي ألا تكون حية طوال الشهر.

## الحل

عامل كل امتياز التزامًا يجب تبريره، وقلّل الامتياز على ثلاثة أبعاد:

- **النطاق**: أي الموارد. جدول محدد، أو بادئة حاوية، أو طابور، أو مستأجر، لا «الكل».
- **الحقوق**: أي العمليات. القراءة دون الكتابة، والإلحاق دون الحذف، والاستدعاء دون الضبط.
- **الزمن**: كم من الوقت. اعتمادات قصيرة العمر تُصدر لمهمة وتنتهي معها، بدلًا من مفاتيح طويلة العمر.

ثم طبّق المبدأ على كل مستوى توجد فيه هويات:

- **الناس**: منح قائمة على الأدوار، ورفع في الوقت المناسب للمهام النادرة، ومراجعات وصول منتظمة.
- **الخدمات والمهام**: هوية واحدة لكل عبء عمل، لكلٍّ منها سياستها الضيقة.
- **العمليات**: أسقط امتيازات نظام التشغيل بعد البدء، وشغّل بمستخدم غير جذري، وقيّد استدعاءات النظام بأدوات مثل [seccomp](https://en.wikipedia.org/wiki/Seccomp).
- **الكود**: مرر كائنات لا تستطيع إلا ما يحتاجه المستدعى. الدالة التي تنسّق الفواتير ينبغي أن تتلقى قارئ فواتير، لا اتصال قاعدة البيانات.

المشاركون:

- **الفاعل**: المستخدم، أو الخدمة، أو العملية، أو الدالة التي تتصرف.
- **الامتياز**: حق أداء عملية على مورد.
- **سلطة المنح**: المكوّن الذي يصدر الامتيازات، مثل مزود هوية، أو خدمة رموز، أو مخزن سياسات.
- **نقطة الفرض**: المكوّن الذي يفحص الامتياز عند كل وصول (انظر [الوساطة الكاملة](../الوساطة-الكاملة/)).

## البنية

```mermaid
sequenceDiagram
    participant Job as Invoice export job
    participant STS as Token service
    participant DB as Database
    participant Bucket as Export bucket
    Job->>STS: request grant for task "export-invoices:2026-12-10"
    STS-->>Job: token: SELECT invoices, PUT exports/2026-12-10/*, expires in 15 min
    Job->>DB: SELECT from invoices (token)
    DB-->>Job: rows
    Job->>Bucket: PUT exports/2026-12-10/invoices.csv (token)
    Job->>DB: SELECT from customers (token)
    DB-->>Job: denied
```

لا تحمل المهمة اعتمادات دائمة. حين تبدأ، تطلب من خدمة الرموز منحة مربوطة بمهمة واحدة. وتسمّي المنحة جدولًا واحدًا، وبادئة تخزين واحدة، وانتهاءً قصيرًا. ويفحص كل مورد المنحة عند كل استدعاء، فتُرفض الاعتمادية المخترقة التي تحاول قراءة جدول `customers`، أو مواصلة استخدام الرمز غدًا.

## مثال

يُظهر كود TypeScript أدناه أقل الامتيازات على مستويين. أولًا، تصك خدمة منح صغيرة منحًا محصورة بالمهمة ومنتهية الصلاحية، وتفرضها الموارد. ثانيًا، يتلقى منطق التصدير نفسه واجهات ضيقة، فحتى الكود داخل العملية لا يستطيع الوصول إلى ما لا يحتاجه.

```typescript
type Action = "read" | "write" | "delete";

interface Permission { action: Action; resource: string } // resource may end with "*" as a prefix match

interface Grant {
  subject: string;
  task: string;
  permissions: readonly Permission[];
  expiresAt: number; // epoch ms
}

class PermissionDenied extends Error {
  constructor(subject: string, action: Action, resource: string) {
    super(`${subject} may not ${action} ${resource}`);
    this.name = "PermissionDenied";
  }
}

// Policy: the most any task of this kind may ever receive.
const TASK_POLICIES: Record<string, (date: string) => Permission[]> = {
  "export-invoices": (date) => [
    { action: "read", resource: "db:invoices" },
    { action: "write", resource: `bucket:exports/${date}/*` },
  ],
};

export class GrantService {
  constructor(private readonly now: () => number = Date.now) {}

  issue(subject: string, taskKind: string, date: string, ttlMs = 15 * 60_000): Grant {
    const policy = TASK_POLICIES[taskKind];
    if (!policy) throw new Error(`no policy for task kind ${taskKind}`); // unknown means nothing
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("invalid date");
    return { subject, task: `${taskKind}:${date}`, permissions: policy(date), expiresAt: this.now() + ttlMs };
  }
}

export function authorize(grant: Grant, action: Action, resource: string, now = Date.now()): void {
  const ok =
    now < grant.expiresAt &&
    grant.permissions.some(
      (p) =>
        p.action === action &&
        (p.resource.endsWith("*") ? resource.startsWith(p.resource.slice(0, -1)) : resource === p.resource),
    );
  if (!ok) throw new PermissionDenied(grant.subject, action, resource);
}
```

تفحص الموارد المنحة عند كل استدعاء. ولا يرى كود التصدير قاعدة البيانات أو الحاوية مباشرة أبدًا؛ بل يتلقى قدرتين ضيقتين.

```typescript
interface Invoice { id: string; customerId: string; totalCents: number; issuedOn: string }

// Narrow capabilities: this is everything the export logic can do.
interface InvoiceReader { invoicesIssuedOn(date: string): Promise<Invoice[]> }
interface ExportWriter { put(fileName: string, body: string): Promise<void> }

interface SqlClient { query<R>(sql: string, params: unknown[]): Promise<R[]> }
interface ObjectStore { putObject(key: string, body: string): Promise<void> }

function invoiceReader(grant: Grant, sql: SqlClient): InvoiceReader {
  return {
    async invoicesIssuedOn(date) {
      authorize(grant, "read", "db:invoices");
      return sql.query<Invoice>(
        'SELECT id, customer_id AS "customerId", total_cents AS "totalCents", issued_on AS "issuedOn" FROM invoices WHERE issued_on = $1',
        [date],
      );
    },
  };
}

function exportWriter(grant: Grant, store: ObjectStore, date: string): ExportWriter {
  return {
    async put(fileName, body) {
      const key = `exports/${date}/${fileName}`;
      authorize(grant, "write", `bucket:${key}`);
      await store.putObject(key, body);
    },
  };
}

// The business logic depends only on the capabilities it was handed.
export async function exportInvoices(date: string, reader: InvoiceReader, writer: ExportWriter): Promise<number> {
  const invoices = await reader.invoicesIssuedOn(date);
  const csv = ["id,customer_id,total_cents,issued_on", ...invoices.map((i) => `${i.id},${i.customerId},${i.totalCents},${i.issuedOn}`)].join("\n");
  await writer.put("invoices.csv", csv);
  return invoices.length;
}

// Usage in the job's entry point.
declare const sql: SqlClient;
declare const store: ObjectStore;

const date = "2026-12-10";
const grant = new GrantService().issue("job:invoice-export", "export-invoices", date);
const count = await exportInvoices(date, invoiceReader(grant, sql), exportWriter(grant, store, date));
console.log(`exported ${count} invoices`);
```

في الإنتاج، ستكون المنحة رمزًا موقعًا من مزود هويتك أو خدمة رموز السحابة، وستفرضها قاعدة البيانات والحاوية بنفسيهما، باستخدام دور قاعدة بيانات بـ`SELECT` على جدول واحد وسياسة تخزين محدودة ببادئة واحدة. وتصبح استدعاءات `authorize` داخل العملية حينها فحصًا ثانيًا أرخص، وهو مثال صغير على [الدفاع المتعمق](../الدفاع-المتعمق/). وتهم الواجهات الضيقة بذاتها: يستطيع مراجع أن يرى من توقيع `exportInvoices` أنها لا تستطيع مس العملاء أو حذف أي شيء.

## متى تستخدمه

- دائمًا، موقفًا افتراضيًا لهويات الإنتاج: الخدمات، والمهام، وخطوط أنابيب CI، والناس، والأجهزة.
- حين تشغّل كود طرف ثالث: الاعتماديات، والإضافات، وسكربتات البناء، ووكلاء الذكاء الاصطناعي ذوو الوصول إلى الأدوات.
- حين قد تتسرب الاعتمادات، وهذا كل اعتماد: ضع أصغر نطاق ضرر ممكن خلف كلٍّ منها.
- في الأنظمة متعددة المستأجرين، حيث يجب ألا يصل اختراق مستأجر إلى الآخرين.
- عند تصميم الواجهات البرمجية الداخلية، حتى يتلقى المستدعون قدرات ضيقة لا أنظمة فرعية كاملة.

## متى لا تستخدمه

- لا تطارد الحبيبية المثالية في نموذج أولي أو بيئة مؤقتة بلا بيانات حقيقية. اضبط حدودًا معقولة (لا وصول للإنتاج) وامضِ.
- لا تقسم الامتيازات بدقة شديدة لدرجة ألا يستطيع المشغّلون الاستجابة للحوادث. وفّر مسار طوارئ مضبوطًا ومدققًا بدلًا من إزالة القدرة كليًا.
- لا تعامله بديلًا عن المصادقة أو التحقق من المدخلات. يحد أقل الامتيازات الضرر؛ ولا يمنع الاستغلال الأول.
- لا تخلط «الأقل» بـ«أقل عدد من الأدوار». الدور الواسع الواحد أبسط ويخالف المبدأ؛ والأدوار الصغيرة الكثيرة غير المراجعة تستوفيه على الورق ولا يستطيع أحد تدقيقها.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يحد نطاق ضرر العلل، والتسريبات، والاختراقات | يتطلب جهدًا لاكتشاف الصلاحيات الدقيقة التي يحتاجها عبء عمل |
| يجعل الكود المميّز صغيرًا بما يكفي لتدقيقه | تسبب المنح الضيقة جدًا إخفاقات إنتاج وضغطًا للإفراط في المنح |
| تقلل المنح قصيرة العمر قيمة الاعتمادات المسروقة | يضيف إصدار الرموز اعتمادًا وكمونًا قليلًا |
| توثّق الواجهات الضيقة ما يستطيع الكود فعله | أدوار، وسياسات، وهويات أكثر لإدارتها ومراجعتها |
| يدعم الامتثال ومراجعات الوصول | يحتاج وصول الطوارئ والوصول العاجل تصميمًا دقيقًا |

التوتر المحوري بين الأمان والاحتكاك. كلما ضاقت المنح، قلّت قيمة الاختراق، وزاد اصطدام العمل المشروع بجدار. والاحتكاك ليس كلفة صغيرة: كل «وصول مرفوض» يحجب إصدارًا يعلّم الفريق طلب وصول أوسع في المرة القادمة. احسم ذلك بالأدوات لا بقوة الإرادة. ولّد السياسات من الوصول المرصود (يقدم عدة مزودي سحابة محللات وصول)، واجعل طلب منحة ضيقة أسهل من طلب واسعة، واستخدم الرفع في الوقت المناسب بانتهاء تلقائي، وراجع الصلاحيات غير المستخدمة بجدول.

## ملاحظات التنفيذ

- **ابدأ من الصفر.** لا تحصل الهويات الجديدة على شيء، ثم تكسب منحًا محددة. وهذا [الإعدادات الافتراضية الآمنة عند الفشل](../الإعدادات-الافتراضية-الآمنة-عند-الفشل/) مطبقة على الصلاحيات.
- **هوية واحدة لكل عبء عمل.** تجعل حسابات الخدمة المشتركة حصر الامتيازات أو نسب الأفعال مستحيلًا.
- **فضّل الاعتمادات قصيرة العمر.** يتفوق اتحاد هوية أعباء العمل، والرموز الموقعة بانتهاء، واعتمادات قاعدة البيانات الديناميكية على المفاتيح الساكنة المخزنة في متغيرات البيئة. انظر [إدارة الأسرار](../إدارة-الأسرار/).
- **أزل الصلاحيات غير المستخدمة.** تتبّع طوابع آخر استخدام للمنح وأزل ما لم يُستخدم خلال فترة مراجعة.
- **أسقط الامتيازات مبكرًا.** ينبغي أن تربط العملية التي تحتاج صلاحية الجذر لربط منفذ المنفذ ثم تتحول إلى مستخدم غير مميّز، كما يفعل فصل الامتيازات في OpenSSH (انظر [فصل الامتيازات بين العمليات](../فصل-الامتيازات-بين-العمليات/)).
- **انتبه للنائب المرتبك.** يجب أن تفحص خدمة مميّزة تتصرف نيابة عن مستدعٍ أقل امتيازًا سلطة المستدعي، لا سلطتها. و[مشكلة النائب المرتبك](https://en.wikipedia.org/wiki/Confused_deputy_problem) إخفاق في أقل الامتيازات داخل النائب.
- **ميّزه عن الجيران.** يتطلب [فصل الامتيازات](../فصل-الامتيازات/) أكثر من شرط (مفتاحان) قبل منح الوصول. وتقلل [أقل آلية مشتركة](../أقل-آلية-مشتركة/) الآليات المشتركة بين المستخدمين. و[الأمان القائم على القدرات](../الأمان-القائم-على-القدرات/) طريقة واحدة لتنفيذ أقل الامتيازات، بجعل السلطة شيئًا تحمله وتمرره لا شيئًا يُبحث عنه.

## استخدامات معروفة

- تسمّي خدمات AWS IAM وGoogle Cloud IAM والتحكم في الوصول القائم على الأدوار في Azure كلها أقل الامتيازات في إرشادات أفضل ممارساتها الرسمية، وتوفر أدوات تُبلغ عن الصلاحيات غير المستخدمة.
- يتيح التحكم في الوصول القائم على الأدوار (RBAC) في Kubernetes ربط أدوار ضيقة بحسابات خدمة منفردة، ويوصي دليل ممارساته الجيدة بأقل الامتيازات صراحة.
- يقسم كلٌّ من OpenSSH وPostfix نفسه إلى عمليات بامتيازات مختلفة حتى تعمل الأجزاء المواجهة للشبكة بسلطة قليلة جدًا.
- يتيح استدعاء النظام `pledge` في OpenBSD لبرنامج التعهد باستخدام مجموعة معلنة فقط من مجموعات استدعاءات النظام لبقية حياته.
- يشغّل Deno السكربتات دون وصول إلى الملفات، أو الشبكة، أو البيئة ما لم تمنح كلًّا منها بأعلام، ويوفر Node.js نموذج صلاحيات اختياريًا مشابهًا.

## أنماط ذات صلة

- [الدفاع المتعمق](../الدفاع-المتعمق/): يجعل أقل الامتيازات كل طبقة ومكوّن جائزة صغيرة، فلا يفتح اختراق واحد الطبقة التالية.
- [فصل الامتيازات](../فصل-الامتيازات/): يتطلب عدة شروط مستقلة قبل منح الوصول؛ ويكمّل المنح الضيقة.
- [فصل الامتيازات بين العمليات](../فصل-الامتيازات-بين-العمليات/): يقسم برنامجًا إلى أجزاء بمستويات امتياز مختلفة، فيعمل معظم الكود بسلطة قليلة.
- [الأمان القائم على القدرات](../الأمان-القائم-على-القدرات/): نموذج يكون فيه حمل مرجع هو الصلاحية، ما يجعل أقل الامتيازات طبيعيًا في الكود.
- [التحكم في الوصول القائم على الأدوار](../التحكم-في-الوصول-القائم-على-الأدوار/): طريقة شائعة لإدارة منح أقل الامتيازات للناس على نطاق واسع.
- [إدارة الأسرار](../إدارة-الأسرار/): تصدر الاعتمادات قصيرة العمر التي يعتمد عليها أقل الامتيازات وتدوّرها.
- [أقل آلية مشتركة](../أقل-آلية-مشتركة/): تقلل الآليات المشتركة، مبدأ شقيق من مبادئ Saltzer وSchroeder.
- [صندوق الرمل](../صندوق-الرمل/): يفرض أقل الامتيازات على كود لا تثق به.

## المراجع وقراءات إضافية

- Jerome H. Saltzer وMichael D. Schroeder، «The Protection of Information in Computer Systems»، *Proceedings of the IEEE*، المجلد 63، العدد 9، 1975. <https://doi.org/10.1109/PROC.1975.9939>
- Norm Hardy، «The Confused Deputy (or why capabilities might have been invented)»، *ACM SIGOPS Operating Systems Review*، المجلد 22، العدد 4، 1988.
- Niels Provos وMarkus Friedl وPeter Honeyman، «Preventing Privilege Escalation»، 12th USENIX Security Symposium، 2003. <https://www.usenix.org/legacy/events/sec03/tech/full_papers/provos_et_al/provos_et_al.pdf>
- Heather Adkins وBetsy Beyer وPaul Blankinship وPiotr Lewandowski وAna Oprea وAdam Stubblefield، *Building Secure and Reliable Systems*، O'Reilly، 2020، الفصل 5، «Design for Least Privilege». <https://google.github.io/building-secure-and-reliable-systems/>
- Amazon Web Services، «Security best practices in IAM»، AWS Identity and Access Management User Guide. <https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html>
- Microsoft، «Best practices for Azure RBAC»، Microsoft Learn. <https://learn.microsoft.com/en-us/azure/role-based-access-control/best-practices>
- Kubernetes، «Role Based Access Control Good Practices». <https://kubernetes.io/docs/concepts/security/rbac-good-practices/>
- MITRE، «CWE-250: Execution with Unnecessary Privileges». <https://cwe.mitre.org/data/definitions/250.html>
- Matt Bishop، *Computer Security: Art and Science*، الطبعة الثانية، Addison-Wesley، 2018.
- ويكيبيديا، «Principle of least privilege». <https://en.wikipedia.org/wiki/Principle_of_least_privilege>
