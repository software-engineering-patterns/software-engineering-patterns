---
title: تعدد المستأجرين
slug: تعدد-المستأجرين
category: architecture
kind: pattern
summary: اخدم مؤسسات عملاء كثيرة من نشر واحد للتطبيق، متشاركًا البنية التحتية مع إبقاء بيانات كل مستأجر وتهيئته وأدائه معزولة.
aliases:
  - تعدد المستأجرين
  - المعمارية متعددة المستأجرين
  - Multitenancy
  - Multi-tenant architecture
  - Multi-tenancy
tags:
  - saas
  - isolation
  - data
  - cloud
related:
  - طوابع-النشر
  - التقسيم-الأفقي
  - المعمارية-القائمة-على-الخلايا
  - الجار-المزعج
  - الخنق
  - الحاجز-المانع
  - الهوية-الموحدة
  - التجزئة-المخلوطة
---
# تعدد المستأجرين

## ملخص

يخدم التطبيق متعدد المستأجرين عملاء كثيرين، يُسمّون مستأجرين، من شيفرة مشتركة وبنية تحتية مشتركة، مع جعل كل مستأجر يشعر كأن النظام له وحده. وقرار التصميم المحوري *كم* تتشارك: من قاعدة بيانات واحدة بعمود مستأجر في كل صف، مرورًا بقاعدة بيانات لكل مستأجر، إلى حزمة كاملة لكل مستأجر. وكل خطوة نحو المشاركة تخفض الكلفة والجهد التشغيلي؛ وكل خطوة نحو الفصل تقوّي العزل والمرونة لكل مستأجر.

## أسماء أخرى

المعمارية متعددة المستأجرين. والمعاكس، نشر واحد لكل عميل، يُسمّى عادةً أحادي المستأجر.

## الغرض

تشغيل منتج واحد لمؤسسات كثيرة باقتصاد، بقاعدة شيفرة واحدة وعملية تشغيل واحدة، دون السماح لمستأجر برؤية بيانات مستأجر آخر وتجربته، أو إبطائها، أو كسرها.

## المشكلة

تبيع شركة صغيرة برمجيات فوترة لمكاتب المحاسبة. حصل كلٌّ من عملائها العشرة الأوائل على خادمه، وقاعدة بياناته، ونسخة من التطبيق، مهيأة يدويًا. ونجح ذلك، وكان بسيطًا في الاستدلال عليه.

عند 400 عميل لم يعد يعمل. يعني إصلاح أمني 400 نشر، وبعضها يفشل بطرق تختلف لكل عميل لأن النسخ انحرفت. وأغلب الخوادم تجلس عند 3% استخدامًا، لكن كلًّا منها ما زال يكلّف مالًا. وتأهيل مكتب جديد يستغرق نصف يوم من مهندس دعم. والتقارير عبر العملاء، للفوترة أو تحليلات المنتج، تعني الاستعلام من 400 قاعدة بيانات.

الإصلاح البديهي، نشر مشترك واحد، يثير أسئلة جديدة لم يضطر الفريق قط للإجابة عنها. كيف يعرف كل استعلام فواتير أي مكتب يجوز له إعادتها، وماذا يحدث أول مرة ينسى فيها مطور المرشح؟ ما الذي يمنع استيراد نهاية السنة الدفعي لمكتب من جعل التطبيق بطيئًا للجميع؟ كيف تقدّم لعميل مؤسسي كبير قاعدة بياناته، التي يطلبها عقده، دون صيانة منتجين؟ كيف تستعيد بيانات مكتب واحد بعد أن يحذف شيئًا بالخطأ، دون التراجع بالجميع؟

## السياق والقوى المؤثرة

- **الكلفة والتشغيل يفضّلان المشاركة.** نشر واحد، وترحيل مخطط واحد، وسعة مجمّعة أرخص بكثير من مئات النسخ.
- **الأمن والامتثال يفضّلان الفصل.** تسرب البيانات بين المستأجرين من أسوأ الإخفاقات التي قد تصيب منتج [برمجيات كخدمة](https://en.wikipedia.org/wiki/Software_as_a_service) (SaaS)، وبعض العملاء يشترطون تعاقديًا موارد مخصصة أو إقامة بيانات.
- **عزل الأداء صعب على الموارد المشتركة.** قد يجوّع مستأجر مشغول الآخرين، النمط المضاد [الجار المزعج](../الجار-المزعج/).
- **المستأجرون يختلفون.** يريد مكتب من خمسة أشخاص ومؤسسة من 5,000 شخص حدودًا، وميزات، وأحيانًا عزلًا مختلفًا.
- **العمليات لكل مستأجر ما زالت تحدث.** يجب أن تعمل النسخ الاحتياطية، والاستعادات، والتصديرات، والترحيلات بين المستويات، والإنهاء لمستأجر واحد في كل مرة.
- **يجب أن تتفق كل طبقة على من المستأجر.** تحتاج الهوية، والتوجيه، والوصول إلى البيانات، والتخزين المؤقت، والتسجيل، والفوترة كلها سياق المستأجر نفسه.

## الحل

اجعل المستأجر مفهومًا من الدرجة الأولى يتدفق عبر النظام كله، واختر نموذج تعدد مستأجرين لكل طبقة عن قصد.

النماذج الشائعة للبيانات:

- **المجمّع (مخطط مشترك).** يتشارك كل المستأجرين الجداول؛ ويحمل كل صف `tenant_id`، ويصفّي كل استعلام عليه. الأرخص والأبسط تشغيلًا، بأضعف عزل.
- **الجسر (مخطط أو قاعدة بيانات لكل مستأجر على خوادم مشتركة).** يحصل كل مستأجر على مخططه أو قاعدة بياناته، مستضافة على خوادم قواعد بيانات مشتركة. عزل أقوى واستعادة سهلة لكل مستأجر، بكلفة كائنات أكثر بكثير للترحيل.
- **الصومعة (حزمة مخصصة).** يحصل المستأجر على قاعدة بياناته أو حزمته كلها. أقوى عزل ومرونة، وأعلى كلفة. وكثيرًا ما تُحجز للمستويات المميزة.

تمزج أغلب المنتجات الناضجة هذه: المجمّع للذيل الطويل، والصومعة لأكبر المستأجرين أو أكثرهم خضوعًا للتنظيم، وكلها تشغّل الشيفرة نفسها.

المشاركون:

- **فهرس المستأجرين**: السجل المرجعي للمستأجرين، وخطتهم، ونموذج عزلهم، وإقليمهم، وأين تعيش بياناتهم.
- **حل المستأجر**: يحدد المستأجر لكل طلب من مصدر موثوق، عادةً مطالبة في رمز هوية متحقق منه، كثيرًا يُصدر عبر [الهوية الموحدة](../الهوية-الموحدة/).
- **سياق المستأجر**: يحمل المستأجر المحلول عبر الطلب حتى تستخدم كل طبقة القيمة نفسها.
- **طبقة الوصول إلى البيانات**: توجّه إلى قاعدة بيانات المستأجر وتفرض تصفية المستأجر، ومن الأفضل أن تكون مدعومة بـ[أمن مستوى الصفوف](https://en.wikipedia.org/wiki/Row-level_security) في قاعدة البيانات حتى يفشل المرشح المنسي مغلقًا.
- **الحدود لكل مستأجر**: الحصص و[الخنق](../الخنق/) التي تمنع مستأجرًا من استهلاك السعة المشتركة.

تعدد المستأجرين الهدف المعماري؛ وتساعد عدة أنماط في الفهرس على تطبيقه. يقسم [التقسيم الأفقي](../التقسيم-الأفقي/) البيانات عبر قواعد البيانات، ومعرّف المستأجر مفتاح تقسيم طبيعي. وتشغّل [طوابع النشر](../طوابع-النشر/) عدة نسخ مستقلة من الحزمة كلها، تستضيف كلٌّ منها مجموعة من المستأجرين، ما يحد نطاق الضرر ويتوسع للخارج. وتطبّق [المعمارية القائمة على الخلايا](../المعمارية-القائمة-على-الخلايا/) الفكرة نفسها بعزل وتوجيه أشد. ويحتوي [الحاجز المانع](../الحاجز-المانع/) و[التجزئة المخلوطة](../التجزئة-المخلوطة/) أثر مستأجر سيئ السلوك.

## البنية

```mermaid
flowchart LR
    U[User of tenant Acme] -->|token with tenant claim| API[Application]
    API --> RES[Tenant resolution]
    RES --> CAT[(Tenant catalog)]
    RES --> CTX[Tenant context]
    CTX --> Q[Per-tenant quota]
    CTX --> ROUTER[Data router]
    ROUTER -->|pooled tenants| POOL[(Shared database, row-level security)]
    ROUTER -->|enterprise tenant| DED[(Dedicated database)]
```

يصل طلب برمز هوية. يقرأ حل المستأجر مطالبة المستأجر، ويبحث عن المستأجر في الفهرس، ويبني سياقًا يستخدمه بقية الطلب. ويطبّق فحص الحصة حدود خطة المستأجر. ويختار موجّه البيانات قاعدة بيانات المستأجر، مجمّعة أو مخصصة، ويعيّن المستأجر على الاتصال حتى يصفّي أمن مستوى الصفوف كل استعلام. وشيفرة التطبيق فوق الموجّه متطابقة لكل مستأجر.

## مثال

تحل خدمة فوترة المستأجر من رمز متحقق منه، وتفرض حدود الخطة، وتشغّل كل استعلام في معاملة تخبر PostgreSQL أي مستأجر نشط. وتجعل سياسة أمن مستوى الصفوف في قاعدة البيانات (المعروضة بعد الشيفرة) مرشح المستأجر ضمانًا لا عُرفًا.

```typescript
type IsolationModel = "pooled" | "dedicated";
type Plan = "starter" | "business" | "enterprise";

interface TenantRecord {
  id: string;
  name: string;
  isolation: IsolationModel;
  databaseKey: string; // for example "pool-eu-1" or "dedicated-acme"
  plan: Plan;
  status: "active" | "suspended";
}

interface VerifiedToken {
  subject: string;
  tenantId: string; // claim set by the identity provider, never by the client
}

interface SqlClient {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
  transaction<R>(fn: (tx: SqlClient) => Promise<R>): Promise<R>;
}

class TenantAccessError extends Error {}
class QuotaExceededError extends Error {}

interface TenantContext {
  readonly tenant: TenantRecord;
  readonly userId: string;
}

class TenantCatalog {
  constructor(private readonly records: ReadonlyMap<string, TenantRecord>) {}

  resolve(token: VerifiedToken): TenantContext {
    const tenant = this.records.get(token.tenantId);
    if (!tenant) throw new TenantAccessError(`Unknown tenant ${token.tenantId}`);
    if (tenant.status !== "active") throw new TenantAccessError(`Tenant ${tenant.id} is suspended`);
    return { tenant, userId: token.subject };
  }
}

class TenantQuota {
  private static readonly perMinute: Record<Plan, number> = { starter: 60, business: 600, enterprise: 6_000 };
  private readonly windows = new Map<string, { windowStart: number; count: number }>();

  constructor(private readonly now: () => number = Date.now) {}

  consume(ctx: TenantContext): void {
    const minute = Math.floor(this.now() / 60_000);
    const current = this.windows.get(ctx.tenant.id);
    const window = current && current.windowStart === minute ? current : { windowStart: minute, count: 0 };
    if (window.count >= TenantQuota.perMinute[ctx.tenant.plan]) {
      throw new QuotaExceededError(`Tenant ${ctx.tenant.id} exceeded its ${ctx.tenant.plan} plan limit`);
    }
    window.count++;
    this.windows.set(ctx.tenant.id, window);
  }
}

class TenantDataRouter {
  constructor(private readonly databases: ReadonlyMap<string, SqlClient>) {}

  // Every unit of work runs in a transaction scoped to exactly one tenant.
  withTenant<R>(ctx: TenantContext, work: (tx: SqlClient) => Promise<R>): Promise<R> {
    const db = this.databases.get(ctx.tenant.databaseKey);
    if (!db) throw new Error(`No database configured for key ${ctx.tenant.databaseKey}`);
    return db.transaction(async (tx) => {
      // "true" makes the setting local to this transaction, so pooled connections never leak it.
      await tx.query("select set_config('app.tenant_id', $1, true)", [ctx.tenant.id]);
      return work(tx);
    });
  }
}

interface OverdueInvoice {
  invoiceNumber: string;
  clientName: string;
  amountCents: number;
  dueDate: string;
}

class InvoiceRepository {
  constructor(private readonly router: TenantDataRouter) {}

  listOverdue(ctx: TenantContext, asOf: Date): Promise<OverdueInvoice[]> {
    return this.router.withTenant(ctx, (tx) =>
      tx.query<OverdueInvoice>(
        `select invoice_number as "invoiceNumber", client_name as "clientName",
                amount_cents as "amountCents", due_date as "dueDate"
           from invoices
          where tenant_id = $1 and paid_at is null and due_date < $2
          order by due_date`,
        [ctx.tenant.id, asOf.toISOString()],
      ),
    );
  }
}

// Usage inside a request handler
declare const catalog: TenantCatalog;
declare const router: TenantDataRouter;
const quota = new TenantQuota();
const invoices = new InvoiceRepository(router);

async function getOverdueInvoices(token: VerifiedToken): Promise<OverdueInvoice[]> {
  const ctx = catalog.resolve(token);
  quota.consume(ctx);
  return invoices.listOverdue(ctx, new Date());
}
```

تحمل قاعدة البيانات المجمّعة سياسة كهذه، فيعيد الاستعلام الذي ينسى `where tenant_id = $1` لا شيء بدلًا من فواتير الجميع:

```sql
alter table invoices enable row level security;
alter table invoices force row level security;
create policy tenant_isolation on invoices
  using (tenant_id = current_setting('app.tenant_id', true));
```

ما زال مرشح `tenant_id` الصريح في الاستعلام يستحق الإبقاء: يتيح لقاعدة البيانات استخدام الفهرس المركّب الذي يبدأ بـ`tenant_id`، ويوثّق النية. والسياسة شبكة الأمان، ويجب أن يتصل التطبيق بدور خاضع لها، لا بمالك الجدول أو مستخدم خارق. ونقل مستأجر من المجمّع إلى المخصص ترحيل بيانات مع تحديث للفهرس؛ ولا تتغير أي شيفرة تطبيق.

## متى تستخدمه

- حين تبيع المنتج نفسه لمؤسسات كثيرة وتريد قاعدة شيفرة واحدة، وعملية إصدار واحدة، وبنية تحتية مجمّعة.
- حين يكون أغلب المستأجرين صغارًا وحملهم الفردي منخفضًا أو متقطعًا، فتوفّر مشاركة السعة مالًا كثيرًا.
- حين تحتاج إلى تأهيل سريع ذاتي الخدمة، يكون فيه إنشاء مستأجر مدخل فهرس لا مشروعًا.
- حين يحتاج بعض العملاء إلى عزل أقوى من غيرهم، وتريد مستويات لا منتجات منفصلة.
- حين تحتاج إلى عمليات عبر المستأجرين مثل الفوترة، والتحليلات، والترقيات على مستوى الأسطول.

## متى لا تستخدمه

- حين يكون لديك حفنة من العملاء الكبار جدًا، لكلٍّ منهم تخصيص ثقيل فريد. فقد تكون النشرات أحادية المستأجر المنفصلة أبسط وأسهل بيعًا.
- حين تمنع اللوائح أو العقود أي بنية تحتية مشتركة لسوقك كله. فأنت تحتاج حينها إلى الصومعة في كل مكان، وآليات المجمّع كلفة إضافية.
- في تطبيق داخلي مستخدمه الوحيد مؤسسة واحدة. فتعدد المستأجرين يحل مشكلة ليست لديك.
- حين يكون «المستأجر» في الحقيقة مجرد مستخدم أو فريق داخل عميل واحد. فالتخويل العادي كافٍ؛ وتعدد المستأجرين يتعلق بالعزل بين العملاء.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| كلفة أقل بكثير لكل مستأجر عبر السعة المشتركة | خطر تسرب البيانات بين المستأجرين إن فُرض العزل بالعرف فقط |
| نشر واحد ومسار ترحيل واحد للجميع | قد يُضعف الجيران المزعجون الأداء لكل المستأجرين على الموارد المشتركة |
| تأهيل سريع آلي | النسخ الاحتياطي، والاستعادة، والتصدير لكل مستأجر أصعب في النماذج المجمّعة |
| التحليلات والفوترة عبر المستأجرين مباشرة | يجب أن تحمل كل طبقة (مفاتيح الذاكرة المؤقتة، والسجلات، والطوابير، والبحث) سياق المستأجر |
| يمكن أن تمزج المستويات العزل المجمّع والمخصص على الشيفرة نفسها | نطاق ضرر أكبر: إصدار سيئ واحد أو توقف يضرب كل مستأجر |

التوتر المحوري بين اقتصادات المشاركة وقوة العزل. فكل مورد مشترك توفير وقناة يستطيع عبرها مستأجر التأثير في آخر. قرّر لكل طبقة ولكل مستوى لا مرة واحدة للنظام كله: حوسبة مجمّعة بحصص لكل مستأجر، وبيانات مجمّعة بأمن مستوى الصفوف للمستأجرين الصغار، وقواعد بيانات مخصصة للخاضعين للتنظيم، و[طوابع النشر](../طوابع-النشر/) لحد عدد المستأجرين الذين يستطيع أي إخفاق منفرد الوصول إليهم.

## ملاحظات التنفيذ

- **اشتق المستأجر من الهوية الموثقة.** لا تثق أبدًا بمعرّف مستأجر من ترويسة، أو سلسلة استعلام، أو جسم طلب وحده. يمكن للنطاق الفرعي اختيار صفحة تسجيل الدخول، لكن الرمز يقرر الوصول.
- **افشل مغلقًا.** استخدم أمن مستوى الصفوف أو قواعد بيانات منفصلة حتى يعيد سياق المستأجر المفقود لا شيء أو خطأً، لا كل الصفوف أبدًا.
- **ضع `tenant_id` أولًا في المفاتيح والفهارس المركّبة** في الجداول المجمّعة، وضمّنه في كل قيد تفرد.
- **حدّد نطاق كل شيء آخر أيضًا.** تحتاج مفاتيح الذاكرة المؤقتة، وبادئات تخزين الكائنات، وفهارس البحث، وبيانات الرسائل الوصفية، وحقول السجلات، وتسميات المقاييس كلها المستأجر.
- **اختبر العزل صراحةً.** اكتب اختبارات تنشئ مستأجرين وتؤكد أن كل واجهة برمجية، وتقرير، وتصدير لأحدهما لا يعيد بيانات الآخر أبدًا.
- **خطّط لنقل المستأجرين.** احتفظ بتخطيط المستأجر إلى قاعدة البيانات في الفهرس، حتى تستطيع إعادة توازن المستأجرين عبر الأقسام أو ترقية أحدهم إلى قاعدة بيانات مخصصة.
- **طبّق حدودًا لكل مستأجر** عند الحافة وعلى العمليات المكلفة مثل الاستيرادات والتقارير، وقِس استخدام الموارد لكل مستأجر لتسعير الخطط واكتشاف الجيران المزعجين.

## استخدامات معروفة

- بنت Salesforce منصتها على قاعدة بيانات مشتركة متعددة المستأجرين موجهة بالبيانات الوصفية، وهو تصميم وصفته علنًا.
- يُستخدم أمن مستوى الصفوف في PostgreSQL وامتداد Citus كثيرًا لتطبيق تعدد المستأجرين المجمّع بمعرّف المستأجر مفتاح توزيع.
- ينشر Azure Architecture Center من Microsoft إرشادات واسعة لتعدد المستأجرين، بما فيها نماذج تعدد المستأجرين وطوابع النشر.
- تنشر AWS إرشادات SaaS تصف نماذج العزل بالصومعة، والمجمّع، والجسر.

## أنماط ذات صلة

- [طوابع النشر](../طوابع-النشر/): نسخ من الحزمة كلها، تخدم كلٌّ منها مجموعة من المستأجرين، للتوسع وحد نطاق الضرر.
- [التقسيم الأفقي](../التقسيم-الأفقي/): يقسم البيانات عبر قواعد البيانات؛ ومعرّف المستأجر كثيرًا مفتاح التقسيم.
- [المعمارية القائمة على الخلايا](../المعمارية-القائمة-على-الخلايا/): خلايا معزولة بقوة بطبقة توجيه، شكل أشد من الطوابع.
- [الجار المزعج](../الجار-المزعج/): النمط المضاد الذي يُضعف فيه مستأجر الآخرين على الموارد المشتركة.
- [الخنق](../الخنق/): يفرض حدودًا لكل مستأجر على السعة المشتركة.
- [الحاجز المانع](../الحاجز-المانع/): يقسم الموارد حتى لا يستطيع إخفاق مستأجر أو حمله استنفادها كلها.
- [الهوية الموحدة](../الهوية-الموحدة/): يتيح للمستأجرين جلب مزوّدي هويتهم بينما يستقبل التطبيق مطالبة مستأجر موثوقة.
- [التجزئة المخلوطة](../التجزئة-المخلوطة/): يسند المستأجرين إلى مجموعات فرعية متداخلة من الموارد لتقليص أثر مستأجر سيئ واحد.

## المراجع وقراءات إضافية

- Microsoft، «Architect multitenant solutions on Azure»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/overview>
- Microsoft، «Tenancy models to consider for a multitenant solution»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/considerations/tenancy-models>
- Microsoft، «Multitenant SaaS database tenancy patterns»، توثيق Azure SQL. <https://learn.microsoft.com/en-us/azure/azure-sql/database/saas-tenancy-app-design-patterns>
- Amazon Web Services، «SaaS Tenant Isolation Strategies»، ورقة AWS البيضاء. <https://docs.aws.amazon.com/whitepapers/latest/saas-tenant-isolation-strategies/saas-tenant-isolation-strategies.html>
- Tod Golding، *Building Multi-Tenant SaaS Architectures*، O'Reilly، 2024.
- Frederick Chong وGianpaolo Carraro وRoger Wolter، «Multi-Tenant Data Architecture»، Microsoft، 2006.
- توثيق PostgreSQL، «Row Security Policies». <https://www.postgresql.org/docs/current/ddl-rowsecurity.html>
- ويكيبيديا، «Multitenancy». <https://en.wikipedia.org/wiki/Multitenancy>
