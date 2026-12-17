---
title: الدفاع المتعمق
slug: الدفاع-المتعمق
category: security
kind: pattern
summary: احمِ أصلًا بعدة طبقات مستقلة من الضوابط حتى لا يكشفه إخفاق أي طبقة منفردة.
aliases:
  - الدفاع المتعمق
  - الأمن الطبقي
  - الدفاع الطبقي
  - Defense in Depth
  - Layered Security
  - Layered Defense
tags:
  - security
  - architecture
  - risk-management
  - access-control
related:
  - مبدأ-أقل-الامتيازات
  - معمارية-انعدام-الثقة
  - الوساطة-الكاملة
  - التحقق-من-المدخلات
  - صندوق-الرمل
  - مسار-التدقيق
  - الحاجز-المانع
  - اقتصاد-الآلية
---
# الدفاع المتعمق

## ملخص

يضع الدفاع المتعمق عدة ضوابط أمنية مستقلة بين مهاجم وأصل، حتى لا تقود علة واحدة، أو خطأ ضبط، أو اعتماد مسروق مباشرة إلى اختراق. وتفترض كل طبقة أن التي أمامها ربما أخفقت أصلًا. والهدف تحويل «خطأ واحد ونُخترق» إلى «عدة أخطاء غير مترابطة، في الوقت نفسه، قبل أن يلاحظ أحد».

## أسماء أخرى

الأمن الطبقي (Layered Security)، والدفاع الطبقي (Layered Defense). وتصف هندسة السلامة الفكرة نفسها بـ[نموذج الجبن السويسري](https://en.wikipedia.org/wiki/Swiss_cheese_model): لكل شريحة ثقوب، ولا يقع الحادث إلا حين تصطف الثقوب.

## الغرض

جعل أمن أصل مستقلًا عن صواب أي ضابط منفرد، وكسب الوقت للكشف والاستجابة حين يخفق ضابط.

## المشكلة

تخيّل خدمة مستندات لمكتب محاماة. يسجّل العملاء الدخول عبر واجهة ويب أمامية، تستدعي واجهة برمجية داخلية، تقرأ الملفات من تخزين الكائنات والبيانات الوصفية من قاعدة بيانات. وضع الفريق كل جهده الأمني في مكان واحد: تفحص بوابة الواجهة البرمجية رمز جلسة، وكل شيء خلف البوابة يثق بكل طلب يتلقاه.

ثم تحدث ثلاثة أشياء عادية على مدى عام. يضيف مطور مسار تصحيح تكشفه قاعدة دخول مضبوطة خطأً مباشرة، متخطية البوابة. وتتيح علة [تزوير طلب من جانب الخادم](https://en.wikipedia.org/wiki/Server-side_request_forgery) في مصيّر الصور المصغرة لمهاجم جعل الواجهة البرمجية الداخلية تستدعي نفسها. ويستطيع مستخدم قاعدة البيانات للواجهة البرمجية، المنشأ قبل سنوات «مؤقتًا»، قراءة صفوف كل عميل.

لا شيء من هذه غريب. ما يجعلها كارثية أن البوابة كانت الضابط الوحيد. بمجرد أن تجاوزها شيء، لم يسأل شيء آخر هل ينبغي أن يرى المستدعي مستندات هذا العميل. كان للتصميم [نقطة فشل واحدة](https://en.wikipedia.org/wiki/Single_point_of_failure)، ونقاط الفشل الأمنية الواحدة تخفق بصمت: لا يرن إنذار حين يلتف مهاجم حول الجدار الوحيد الذي بنيته.

## السياق والقوى المؤثرة

- **لكل ضابط علل.** لمكتبات المصادقة ثغرات، وتنجرف قواعد الجدران النارية، وتفوّت مراجعات الكود أشياء. ولا تستطيع جعل أي طبقة منفردة مثالية.
- **يربط المهاجمون نقاط الضعف.** نادرًا ما تستغل الاختراقات الحقيقية ثغرة واحدة. بل تجمع علة صغيرة مع دور متساهل وإنذار مفقود.
- **تكلف الطبقات مالًا وكمونًا.** يضيف كل فحص كودًا لصيانته، وكمونًا قليلًا، وشيئًا إضافيًا قد يرفض مستخدمًا مشروعًا.
- **الطبقات المترابطة عمق زائف.** ثلاثة فحوص تستدعي كلها الدالة المعيبة نفسها، أو تثق كلها بالترويسة نفسها، تخفق معًا.
- **الكشف مهم بقدر المنع.** الاختراق المكتشف في ساعة أرخص بكثير من المكتشف في عام.
- **يشغّل الناس النظام.** الطبقات المؤلمة الاستخدام تُعطَّل، أو تُتجاوز، أو تُمنح استثناءات شاملة.

## الحل

حدد الأصل الجدير بالحماية، ثم رتّب ضوابط من أنواع مختلفة عند نقاط مختلفة على كل مسار إليه، حتى يضطر المهاجم إلى هزيمة عدة منها، وحتى يُرجح أن يُلاحظ هزيمة واحد.

تنقسم الطبقات إلى ثلاث عائلات عريضة:

- **ضوابط وقائية** توقف فعلًا: تقسيم الشبكة، والمصادقة، وفحوص التفويض، و[التحقق من المدخلات](../التحقق-من-المدخلات/)، وصلاحيات قاعدة البيانات، والتشفير في حالة السكون.
- **ضوابط كاشفة** تلاحظ فعلًا: [مسار التدقيق](../مسار-التدقيق/)، وإنذارات الشذوذ، ومراقبة السلامة.
- **ضوابط استجابية** تحد الضرر بمجرد اكتشاف شيء: إلغاء الاعتمادات، والعزل التلقائي، والنسخ الاحتياطية، وحدود المعدل التي تبطئ التسريب بالجملة.

المشاركون:

- **الأصل**: البيانات أو القدرة المحمية، مثل مستندات العملاء.
- **الطبقات**: ضوابط مستقلة على المسار إلى الأصل، يفرض كلًّا منها آلية مختلفة ويملكها مثاليًا مكوّن مختلف.
- **حدود الثقة**: نقاط تعبر فيها البيانات أو الطلبات من كود أقل ثقة إلى كود أكثر ثقة. وكل حد مكان طبيعي لطبقة.
- **المراقبة**: الطبقة الكاشفة التي تحوّل ضابطًا فاشلًا إلى حادثة يستطيع أحد التصرف فيها.

أهم قاعدة منفردة الاستقلالية. لا تضيف طبقتان عمقًا حقيقيًا إلا حين يكون الإخفاق الذي يكسر إحداهما غير مرجح أن يكسر الأخرى. فحص رمز البوابة وسياسة على مستوى الصفوف في قاعدة البيانات مستقلان: أحدهما وسيط HTTP، والآخر يفرضه محرك قاعدة البيانات. ودالتا وسيط تقرآن كلتاهما `req.user` ليستا كذلك.

## البنية

```mermaid
flowchart LR
    Client --> Edge["Edge: TLS, WAF, rate limit"]
    Edge --> Gateway["Gateway: authenticate token"]
    Gateway --> Service["Service: validate input, authorize per object"]
    Service --> DB[("Database: row-level security, least-privilege role")]
    Service --> Store[("Object store: scoped, short-lived URLs")]
    Service -.-> Audit["Audit log and alerts"]
    DB -.-> Audit
```

يعبر الطلب عدة حدود ثقة في طريقه إلى البيانات. يرشّح الطرف الحركة المشوهة والمسيئة. وتثبت البوابة من هو المستدعي. وتتحقق الخدمة من أن هذا المستدعي يجوز له التصرف في هذا الكائن تحديدًا، باستخدام مدخل متحقق منه. وتفرض قاعدة البيانات سياستها الخاصة المفتاحية بالمستأجر، فحتى علة في الخدمة تنسى بند `WHERE` لا تُرجع شيئًا لا ينبغي. وتكتب كل طبقة إلى سجل التدقيق، فالطلب الذي ينسل متجاوزًا طبقة وتوقفه التالية يترك أثرًا.

## مثال

تُرجع خدمة TypeScript هذه مستندًا لمستخدم عميل. تبقي كل طبقة منفصلة ومتكررة عمدًا: تفوّض الخدمة الطلب، وتفرض قاعدة البيانات باستقلال عزل المستأجرين عبر أمان الصفوف في PostgreSQL.

```typescript
import { createHash, timingSafeEqual } from "node:crypto";

interface Principal { userId: string; tenantId: string; roles: readonly string[] }
interface DocumentRow { id: string; tenantId: string; ownerId: string; title: string; storageKey: string }

class AccessDenied extends Error {
  constructor(public readonly layer: string, reason: string) {
    super(`${layer}: ${reason}`);
    this.name = "AccessDenied";
  }
}

interface Db {
  // Runs fn in a transaction with a session variable that RLS policies read.
  withTenant<T>(tenantId: string, fn: (q: Query) => Promise<T>): Promise<T>;
}
type Query = <R>(sql: string, params: unknown[]) => Promise<R[]>;

interface Audit { record(event: Record<string, unknown>): void }
interface SignedUrls { forObject(key: string, ttlSeconds: number): Promise<string> }
interface TokenVerifier { verify(token: string): Promise<Principal | null> }

const DOCUMENT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export class DocumentService {
  constructor(
    private readonly tokens: TokenVerifier,
    private readonly db: Db,
    private readonly urls: SignedUrls,
    private readonly audit: Audit,
  ) {}

  async download(bearer: string | undefined, documentId: string): Promise<string> {
    // Layer 1: authentication. Never trust identity headers set upstream.
    const principal = bearer ? await this.tokens.verify(bearer) : null;
    if (!principal) throw this.deny("authn", "missing or invalid token", { documentId });

    // Layer 2: input validation before the value reaches SQL or storage.
    if (!DOCUMENT_ID.test(documentId)) {
      throw this.deny("validation", "malformed document id", { documentId, userId: principal.userId });
    }

    // Layer 3: database-enforced tenant isolation (RLS) plus a parameterized query.
    const doc = await this.db.withTenant(principal.tenantId, async (query) => {
      const rows = await query<DocumentRow>(
        "SELECT id, tenant_id AS \"tenantId\", owner_id AS \"ownerId\", title, storage_key AS \"storageKey\" FROM documents WHERE id = $1",
        [documentId],
      );
      return rows[0];
    });
    if (!doc) throw this.deny("lookup", "not found or not visible", { documentId, userId: principal.userId });

    // Layer 4: application authorization, checked even though RLS already filtered.
    const sameTenant = constantTimeEqual(doc.tenantId, principal.tenantId);
    const allowed = sameTenant && (doc.ownerId === principal.userId || principal.roles.includes("case-admin"));
    if (!allowed) {
      // Reaching here means a lower layer let something through: alert, not just log.
      throw this.deny("authz", "object-level check failed", { documentId, userId: principal.userId, alert: true });
    }

    // Layer 5: hand out a short-lived, single-object URL instead of broad storage credentials.
    const url = await this.urls.forObject(doc.storageKey, 60);
    this.audit.record({ event: "document.download", documentId, userId: principal.userId, tenantId: principal.tenantId });
    return url;
  }

  private deny(layer: string, reason: string, context: Record<string, unknown>): AccessDenied {
    this.audit.record({ event: "access.denied", layer, reason, ...context });
    return new AccessDenied(layer, reason);
  }
}

function constantTimeEqual(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}
```

تعيش طبقة قاعدة البيانات في SQL، يملكها ترحيل لا كود الخدمة:

```typescript
export const enableDocumentRls = `
  ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
  ALTER TABLE documents FORCE ROW LEVEL SECURITY;
  CREATE POLICY tenant_isolation ON documents
    USING (tenant_id = current_setting('app.tenant_id')::uuid);
  -- The service role can read documents but cannot change policies or see other tables.
  GRANT SELECT ON documents TO document_reader;
`;
```

ثم يثبت اختبار أن الطبقات مستقلة، بكسر إحداها عمدًا والتحقق من أن أخرى لا تزال صامدة:

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

test("a cross-tenant document is refused even if RLS is misconfigured", async () => {
  const leakyDb: Db = {
    // Simulates a broken RLS policy that returns another tenant's row.
    withTenant: async (_tenant, fn) =>
      fn(async () => [{ id: "6f1c2a8e-0000-4000-8000-000000000001", tenantId: "other-firm", ownerId: "u-9", title: "Merger memo", storageKey: "k" }] as never[]),
  };
  const events: Record<string, unknown>[] = [];
  const service = new DocumentService(
    { verify: async () => ({ userId: "u-1", tenantId: "smith-legal", roles: [] }) },
    leakyDb,
    { forObject: async () => "https://storage.example.com/signed" },
    { record: (e) => events.push(e) },
  );

  await assert.rejects(service.download("token", "6f1c2a8e-0000-4000-8000-000000000001"), /authz/);
  assert.ok(events.some((e) => e.layer === "authz" && e.alert === true));
});
```

لاحظ أن فحص التطبيق في الطبقة 4 ينبغي ألا ينطلق أبدًا في نظام سليم، لأن أمان الصفوف رشّح الصفوف أصلًا. وذلك التكرار هو المغزى. حين ينطلق، يخبرك أن طبقة أدنى مكسورة، فيُرفع الرفض إنذارًا.

## متى تستخدمه

- حين يكون الأصل قيّمًا بما يكفي لأن علة واحدة ينبغي ألا تكفي لكشفه: البيانات الشخصية، وحركة الأموال، والاعتمادات، والسجلات الصحية.
- حين يكون النظام كبيرًا أو طويل العمر، فيُرجح انجراف الضبط ومسارات كود جديدة حول ضابطك الرئيسي.
- حين تملك عدة فرق أجزاءً مختلفة من المسار إلى البيانات، ولا تستطيع التحقق من كل تغيير يجريه كلٌّ منها.
- حين يجب أن تستوفي إطار امتثال (NIST SP 800-53، أو ISO/IEC 27001، أو PCI DSS) يتوقع ضوابط طبقية وكاشفة.
- حين تشغّل كودًا أو محتوى غير موثوق، مثل الإضافات، أو الملفات المرفوعة، أو القوالب التي يقدمها المستخدم.

## متى لا تستخدمه

- ذريعةً لتخطي إصلاح طبقة ضعيفة معروفة. القفل المكسور خلف قفل جيد لا يزال قفلًا مكسورًا، ويجد المهاجمون المسار الذي افترضت أن أحدًا لن يسلكه.
- حين تكون الطبقات الإضافية نسخًا من الفحص نفسه بالنقاط العمياء نفسها. فذلك يضيف كلفة دون إضافة عمق.
- للأدوات الداخلية منخفضة القيمة حيث يكلف الاختراق أقل من احتكاك عدة ضوابط. احتفظ بخط أساس معقول وتوقف.
- حين تجعل الطبقات النظام معقدًا لدرجة ألا يفهم أحد السياسة الكلية. فضّل ضوابط أقل، ومستقلة، ومفهومة جيدًا، باتباع [اقتصاد الآلية](../اقتصاد-الآلية/).
- بديلًا عن معرفة تهديداتك. فالتطبيق الطبقي دون نموذج تهديدات يبعثر الجهد؛ انظر [نمذجة التهديدات](../نمذجة-التهديدات/).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا تكشف علة أو خطأ ضبط منفرد الأصل | ضوابط أكثر لبنائها، وضبطها، وإبقائها متسقة |
| يبطئ المهاجمين وينشئ فرصًا لكشفهم | تضيف كل طبقة كمونًا وطريقة أخرى لرفض المستخدمين المشروعين |
| تكشف الفحوص المتكررة حين تكون طبقة أدنى مكسورة | يسهل إنشاء «طبقات» مترابطة تخفق معًا |
| يلائم طريقة تقييم المنظِّمين والمدققين للمخاطر | قد يولّد الاطمئنان الزائف («ستلتقطها طبقة أخرى») |
| يحد نطاق الضرر حين يُخترق مكوّن | يعني تصحيح رفض الفحص في عدة أماكن |

التوتر المحوري بين الاستقلالية والبساطة. لا تساعد الطبقات إلا حين تخفق لأسباب مختلفة، وهذا يدفعك نحو آليات مختلفة تملكها مكوّنات مختلفة. لكن كل آلية جديدة شيء إضافي لتفهمه، وسياسة وصول مقسمة عبر بوابة، وخدمة، وقاعدة بيانات، وحاوية تخزين أصعب استدلالًا من واحدة في مكان واحد. احسم ذلك باختيار عدد صغير من الطبقات عند حدود ثقة حقيقية، وجعل كلٍّ منها بسيطة، واختبارها باستقلال، كما يفعل اختبار «قاعدة البيانات المسرّبة» في المثال.

## ملاحظات التنفيذ

- **ارسم المسارات، لا الباب الأمامي فقط.** اسرد كل طريق إلى الأصل: وحدات تحكم الإدارة، والمهام الدفعية، والنسخ الاحتياطية، وتصديرات التحليلات، وأدوات الدعم. ويخفق الدفاع المتعمق أكثر ما يخفق على المسار الذي لم يرسمه أحد.
- **نوّع الآلية.** اقرن فحوص التطبيق بسياسات قاعدة البيانات، وتقسيم الشبكة بالمصادقة المتبادلة، ومراجعة الكود بالمراقبة وقت التشغيل.
- **عامل التقاط طبقة أدنى حادثة.** إن رفض فحص التطبيق شيئًا كان ينبغي أن يخفيه أمان الصفوف أصلًا، فشيء ما مكسور. أطلق إنذارًا.
- **أخفق مغلقًا عند كل طبقة.** ينبغي أن ترفض الطبقة التي تخطئ، كما يُوصف في [الإعدادات الافتراضية الآمنة عند الفشل](../الإعدادات-الافتراضية-الآمنة-عند-الفشل/)، وإلا استطاع مهاجم تعطيلها بجعلها ترمي استثناءً.
- **اجمعه مع أقل الامتيازات.** ينبغي ألا يحمل كل مكوّن إلا الاعتمادات التي تحتاجها طبقته، كما في [مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/)، فلا يستطيع مكوّن مخترق إزالة الطبقات خلفه.
- **لا تخلطه بانعدام الثقة.** [معمارية انعدام الثقة](../معمارية-انعدام-الثقة/) تطبيق محدد للتفكير الطبقي على الشبكات: تزيل فكرة الشبكة الداخلية الموثوقة وتصادق كل طلب. والدفاع المتعمق المبدأ الأوسع ويغطي أيضًا الضوابط الكاشفة والاستجابية.
- **اختبر بإزالة الطبقات.** في الاختبارات أو أيام المحاكاة، عطّل ضابطًا واحدًا وتحقق من أن آخر يلتقط الهجوم.

## استخدامات معروفة

- يُقرن أمان الصفوف في PostgreSQL عادةً بالتفويض على مستوى التطبيق حتى ينجو عزل المستأجرين من مرشح مفقود في كود التطبيق.
- تجمع متصفحات الويب عزل المواقع، وصناديق رمل العمليات، و[سياسة أمن المحتوى](https://en.wikipedia.org/wiki/Content_Security_Policy)، وفحوص الأصل نفسه، حتى لا تخترق علة واحدة في المصيّر مواقع المستخدم الأخرى.
- يوصي مزودو السحابة بجمع سياسات الهوية، وضوابط الشبكة، والتشفير بمفاتيح مُدارة منفصلة، والتسجيل، مثلًا في أفضل ممارسات الأمن لإدارة الهوية والوصول (IAM) في AWS.
- تسمّي NIST SP 800-160، الإرشادات الأمريكية لهندسة أمن الأنظمة، الدفاع المتعمق مبدأ تصميم للأنظمة الجديرة بالثقة.

## أنماط ذات صلة

- [مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/): يحد ما تستطيع كل طبقة ومكوّن فعله، فلا يفتح اختراق واحد البقية.
- [معمارية انعدام الثقة](../معمارية-انعدام-الثقة/): الدفاع المتعمق مطبقًا على ثقة الشبكة، بالمصادقة عند كل قفزة.
- [الوساطة الكاملة](../الوساطة-الكاملة/): تجعل كل طبقة تفحص كل وصول، لا الأول فقط.
- [التحقق من المدخلات](../التحقق-من-المدخلات/): طبقة وقائية نموذجية عند كل حد ثقة.
- [صندوق الرمل](../صندوق-الرمل/): طبقة احتواء تحد الضرر حين يُخترق كود.
- [مسار التدقيق](../مسار-التدقيق/): الطبقة الكاشفة التي تخبرك أن ضابطًا أخفق.
- [الحاجز المانع](../الحاجز-المانع/): النظير في المرونة، يعزل الإخفاقات لا الهجمات.
- [اقتصاد الآلية](../اقتصاد-الآلية/): الثقل الموازن الذي يبقي كل طبقة صغيرة بما يكفي لإتقانها.

## المراجع وقراءات إضافية

- Joint Task Force، *Security and Privacy Controls for Information Systems and Organizations*، NIST Special Publication 800-53، المراجعة 5، National Institute of Standards and Technology، 2020. <https://doi.org/10.6028/NIST.SP.800-53r5>
- Ron Ross وMark Winstead وMichael McEvilley، *Engineering Trustworthy Secure Systems*، NIST Special Publication 800-160 Volume 1، المراجعة 1، National Institute of Standards and Technology، 2022. <https://doi.org/10.6028/NIST.SP.800-160v1r1>
- Jerome H. Saltzer وMichael D. Schroeder، «The Protection of Information in Computer Systems»، *Proceedings of the IEEE*، المجلد 63، العدد 9، 1975. <https://doi.org/10.1109/PROC.1975.9939>
- Ross Anderson، *Security Engineering: A Guide to Building Dependable Distributed Systems*، الطبعة الثالثة، Wiley، 2020. <https://www.cl.cam.ac.uk/~rja14/book.html>
- Heather Adkins وBetsy Beyer وPaul Blankinship وPiotr Lewandowski وAna Oprea وAdam Stubblefield، *Building Secure and Reliable Systems*، O'Reilly، 2020. <https://google.github.io/building-secure-and-reliable-systems/>
- OWASP، «A01:2021 Broken Access Control»، OWASP Top 10. <https://owasp.org/Top10/A01_2021-Broken_Access_Control/>
- PostgreSQL Global Development Group، «Row Security Policies»، توثيق PostgreSQL. <https://www.postgresql.org/docs/current/ddl-rowsecurity.html>
- Amazon Web Services، «Security best practices in IAM»، AWS Identity and Access Management User Guide. <https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html>
- ويكيبيديا، «Defense in depth (computing)». <https://en.wikipedia.org/wiki/Defense_in_depth_(computing)>
