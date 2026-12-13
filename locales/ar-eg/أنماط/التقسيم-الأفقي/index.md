---
title: التقسيم الأفقي
slug: التقسيم-الأفقي
category: cloud
kind: pattern
summary: قسّم مجموعة بيانات كبيرة واحدة أفقيًا عبر عدة قواعد بيانات مستقلة، تُسمى أجزاءً، حتى يتوسع التخزين، والإنتاجية، والإخفاقات مع عدد الأجزاء بدلًا من حدود خادم واحد.
aliases:
  - التجزئة
  - التقسيم الأفقي
  - التقسيم
  - Sharding
  - Horizontal Partitioning
  - Partitioning
tags:
  - data
  - scalability
  - partitioning
  - distributed-systems
related:
  - الأقسام-الثابتة
  - أقسام-نطاقات-المفاتيح
  - التجزئة-المتسقة
  - جدول-الفهرس
  - طوابع-النشر
  - التجزئة-المخلوطة
  - العرض-المجسّد
  - الجيود
---
# التقسيم الأفقي

## ملخص

تقسّم التجزئة مجموعة بيانات إلى أقسام أفقية، تُسمى أجزاءً (shards)، وتخزّن كلًّا منها في قاعدة بيانات منفصلة. ولكل جزء المخطط نفسه ويحمل مجموعة فرعية متميزة من الصفوف، يختارها مفتاح تجزئة مثل معرّف المستأجر أو معرّف العميل. ويستخدم التطبيق، أو طبقة توجيه، المفتاح لإرسال كل طلب إلى الجزء الصحيح، فلا يضطر أي خادم واحد إلى حمل كل البيانات أو امتصاص كل الحمل.

## أسماء أخرى

التقسيم الأفقي (Horizontal partitioning). وكثير من قواعد البيانات تقول ببساطة التقسيم (partitioning)؛ ويلاحظ Kleppmann أن المفهوم نفسه يُسمى shard في MongoDB وElasticsearch وSolrCloud، وregion في HBase، وtablet في Bigtable، وvnode في Cassandra وRiak.

## الغرض

توسيع مخزن بيانات فيما وراء سعة التخزين، والحوسبة، والشبكة لخادم واحد، وتقييد نطاق انفجار الإخفاقات، بتوزيع البيانات عبر مخازن مستقلة وفق مفتاح.

## المشكلة

بدأت منصة فوترة بين الشركات بخادم PostgreSQL واحد. وبعد خمس سنوات تخدم 12,000 شركة وتخزّن 4 تيرابايت من الفواتير. وأكبر نوع نسخة يقدمه مزوّد السحابة مستخدم أصلًا، ولا تزال قاعدة البيانات تنفد من الهامش.

تتراكم الأعراض. نهاية الشهر، حين يقفل كل عميل دفاتره دفعة واحدة، تدفع تأخير الكتابة من 5 ميلي ثانية إلى أكثر من ثانية. ويكافح التنظيف وصيانة الفهارس لمواكبة الاضطراب. وتستغرق النسخ الاحتياطية تسع ساعات والاستعادة ستستغرق أطول، فتعني الكارثة يومًا من التعطل لكل عميل. وتقرير جامح من عميل كبير واحد يبطئ الفوترة للـ12,000 كلهم. وترقية إصدار رئيسي مخططة أُجلت مرتين لأنها تعني نافذة صيانة للعمل كله.

ساعدت نسخ القراءة في استعلامات التقارير، لكن كل كتابة لا تزال تذهب إلى أساسي واحد. وبلغ التوسع العمودي السقف. يجب أن تنتشر البيانات وحمل الكتابة عبر أكثر من آلة واحدة.

## السياق والقوى المؤثرة

- **للخوادم المفردة حدود صلبة.** التخزين، والمعالج، والذاكرة، وIOPS (عمليات الإدخال والإخراج في الثانية)، وعرض نطاق الشبكة كلها تبلغ سقفًا، وأكبر الآلات مكلفة بشكل غير متناسب.
- **لا تتوسع الكتابات بالنسخ.** يوزع التكرار القراءات، لكن في إعداد القائد الواحد لا تزال كل كتابة تحط على عقدة واحدة.
- **معظم الطلبات تلمس كيانًا واحدًا.** في أنظمة كثيرة، يخص الطلب مستأجرًا واحدًا، أو مستخدمًا واحدًا، أو طلبًا واحدًا، ما يصنع مفتاحًا طبيعيًا لتقسيم البيانات.
- **بعض الاستعلامات تمتد عبر كل شيء.** التقارير، وعمليات البحث، وفحوص التفرد عبر كل العملاء أصعب حين تُقسم البيانات.
- **البيانات والحمل منحرفان.** قد يكون بضعة مستأجرين أو مفاتيح أكبر أو أكثر انشغالًا بكثير من البقية.
- **تنمو البيانات وتتحرك.** تمتلئ الأجزاء، ويجب أن يحدث نقل البيانات بينها أثناء العمل.
- **المحلية والامتثال.** يجب أن تبقى بعض البيانات في منطقة أو ولاية قضائية معينة.

## الحل

اختر مفتاح تجزئة تتضمنه معظم الطلبات، وعرّف استراتيجية تربط كل مفتاح بجزء، ووجّه كل طلب عبر ذلك الربط. وكل جزء قاعدة بيانات كاملة مستقلة، كثيرًا بنسخها للإتاحة. ويصف إرشاد Azure ثلاث استراتيجيات:

- **البحث.** تخزّن خريطة أجزاء أي جزء يحمل كل مفتاح أو مجموعة مفاتيح. وتوفر أكبر قدر من التحكم: تستطيع وضع مستأجر كبير على جزئه أو نقل مستأجر دون إعادة تجزئة أي أحد آخر. والكلفة بحث إضافي، تخزّنه مؤقتًا بشراسة، وخريطة يجب أن تكون هي نفسها عالية الإتاحة.
- **النطاق.** تُحفظ المفاتيح في نطاقات مرتبة، ويعيش كل نطاق على جزء واحد، كما في [أقسام نطاقات المفاتيح](../أقسام-نطاقات-المفاتيح/). وتبقى مسوحات النطاق على المفاتيح المتجاورة على جزء واحد، ما يلائم السلاسل الزمنية والمعرّفات المرتبة. والخطر النقاط الساخنة: إن كانت المفاتيح الجديدة متزايدة دائمًا، تضرب كل كتابة جديدة الجزء الأخير.
- **التجزئة.** تقرر تجزئة المفتاح الجزء، ما يوزع المفاتيح بالتساوي. و«التجزئة باقي القسمة على عدد الأجزاء» الساذجة تجبر كل مفتاح تقريبًا على الانتقال حين تضيف جزءًا، فتجزّئ الأنظمة العملية إلى عدد كبير ثابت من الدلاء الافتراضية وتربط الدلاء بالأجزاء ([الأقسام الثابتة](../الأقسام-الثابتة/))، أو تستخدم [التجزئة المتسقة](../التجزئة-المتسقة/).

كثيرًا ما تجمع الأنظمة الحقيقية الاستراتيجيات: جزّئ المفاتيح إلى بضعة آلاف من الدلاء، ثم استخدم خريطة بحث لإسناد الدلاء إلى الأجزاء المادية، ما يعطي توزيعًا متساويًا إضافة إلى حرية نقل الدلاء واحدًا تلو الآخر.

المشاركون:

- **مفتاح التجزئة**: السمة التي تحدد الموضع. ينبغي أن يكون حاضرًا في معظم الاستعلامات، وكثير القيم، ويوزع الحمل بالتساوي.
- **خريطة الأجزاء أو الدالة**: تربط المفاتيح بالأجزاء.
- **الأجزاء**: قواعد بيانات مستقلة بمخططات متطابقة.
- **الموجّه**: مكتبة التطبيق، أو الوكيل، أو طبقة قاعدة البيانات التي تستخدم الخريطة لإرسال كل استعلام إلى الجزء الصحيح.
- **مُعيد الموازنة**: ينقل البيانات بين الأجزاء مع نموها، بلا تعطل.

تتعلق التجزئة بالتوزيع، لا بالتكرار. وعادةً تُجمع مع التكرار، فيكون لكل جزء أساسيه ونسخه. ويغطي [مقال ويكيبيديا عن الأجزاء](https://en.wikipedia.org/wiki/Shard_(database_architecture)) والموضوع الأوسع [تقسيم قواعد البيانات](https://en.wikipedia.org/wiki/Partition_(database)) المصطلحات.

## البنية

```mermaid
flowchart LR
    App[Invoicing API] --> Router[Shard router]
    Router -->|lookup tenant| Map[(Shard map, cached)]
    Router -->|tenants in buckets 0-1023| S1[(Shard 1)]
    Router -->|tenants in buckets 1024-2047| S2[(Shard 2)]
    Router -->|tenants in buckets 2048-4095| S3[(Shard 3)]
    Router -->|dedicated tenant| S4[(Shard 4: large tenant)]
    Report[Cross-tenant report] -.->|fan-out| S1
    Report -.-> S2
    Report -.-> S3
    Report -.-> S4
```

تمرر الواجهة البرمجية معرّف المستأجر مع كل طلب. ويفحص الموجّه أولًا خريطة الأجزاء بحثًا عن موضع صريح (للمستأجر الكبير جدًا جزؤه)؛ وإلا يجزّئ المستأجر إلى أحد 4,096 دلوًا ويبحث عن الجزء الذي يملك ذلك الدلو. وتذهب طلبات المستأجر الواحد إلى جزء واحد بالضبط. ويتوزع التقرير العابر للمستأجرين العرضي على كل جزء ويدمج النتائج، وهو أبطأ ومن الأفضل خدمته من [العرض المجسّد](../العرض-المجسّد/) منفصل أو مخزن تحليلات.

## مثال

يجمع هذا الموجّه بـTypeScript دلاء التجزئة مع خريطة بحث، ويدعم تثبيت المستأجرين على أجزاء مخصصة، ويرفض الكتابات إلى الدلاء الجاري نقلها.

```typescript
import { createHash } from "node:crypto";

interface ShardConnection {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
}

interface ShardMap {
  version: number;
  bucketCount: number;                       // fixed forever, for example 4096
  bucketToShard: string[];                   // index = bucket, value = shard ID
  pinnedTenants: Record<string, string>;     // tenant ID -> shard ID
  movingBuckets: number[];                   // buckets being migrated right now
}

export class ShardMovingError extends Error {
  constructor(public readonly tenantId: string) {
    super(`Tenant ${tenantId} is being moved; retry shortly`);
  }
}

export class ShardRouter {
  constructor(
    private map: ShardMap,
    private readonly connections: Map<string, ShardConnection>,
  ) {}

  updateMap(next: ShardMap): void {
    if (next.version > this.map.version) this.map = next; // ignore stale map pushes
  }

  bucketFor(tenantId: string): number {
    const digest = createHash("sha256").update(tenantId).digest();
    return digest.readUInt32BE(0) % this.map.bucketCount;
  }

  shardIdFor(tenantId: string): string {
    return this.map.pinnedTenants[tenantId] ?? this.map.bucketToShard[this.bucketFor(tenantId)];
  }

  forTenant(tenantId: string, intent: "read" | "write"): ShardConnection {
    const pinned = this.map.pinnedTenants[tenantId];
    if (!pinned && intent === "write" && this.map.movingBuckets.includes(this.bucketFor(tenantId))) {
      throw new ShardMovingError(tenantId);
    }
    const shardId = pinned ?? this.map.bucketToShard[this.bucketFor(tenantId)];
    const connection = this.connections.get(shardId);
    if (!connection) throw new Error(`No connection configured for shard ${shardId}`);
    return connection;
  }

  // Cross-shard queries are explicit and visibly more expensive.
  async fanOut<T>(sql: string, params: unknown[]): Promise<T[]> {
    const shardIds = new Set([...this.map.bucketToShard, ...Object.values(this.map.pinnedTenants)]);
    const results = await Promise.all(
      [...shardIds].map((id) => this.connections.get(id)!.query<T>(sql, params)),
    );
    return results.flat();
  }
}
```

تمر طبقة المستودع دائمًا عبر الموجّه، ويتضمن كل استعلام معرّف المستأجر حتى داخل الجزء، ما يحمي من علل التوجيه التي تسرّب بيانات مستأجر إلى آخر:

```typescript
interface Invoice { id: string; tenantId: string; customerName: string; totalCents: number; dueDate: string; status: "draft" | "sent" | "paid" }

export class InvoiceRepository {
  constructor(private readonly router: ShardRouter) {}

  async create(invoice: Invoice): Promise<void> {
    const db = this.router.forTenant(invoice.tenantId, "write");
    await db.query(
      "INSERT INTO invoices (id, tenant_id, customer_name, total_cents, due_date, status) VALUES ($1, $2, $3, $4, $5, $6)",
      [invoice.id, invoice.tenantId, invoice.customerName, invoice.totalCents, invoice.dueDate, invoice.status],
    );
  }

  async listOverdue(tenantId: string, today: string): Promise<Invoice[]> {
    const db = this.router.forTenant(tenantId, "read");
    return db.query<Invoice>(
      "SELECT * FROM invoices WHERE tenant_id = $1 AND status = 'sent' AND due_date < $2 ORDER BY due_date",
      [tenantId, today],
    );
  }

  // Platform-wide total for the operations dashboard: touches every shard.
  async totalOutstandingCents(): Promise<number> {
    const rows = await this.router.fanOut<{ total: string | null }>(
      "SELECT SUM(total_cents)::text AS total FROM invoices WHERE status = 'sent'",
      [],
    );
    return rows.reduce((sum, row) => sum + Number(row.total ?? 0), 0);
  }
}

declare const initialMap: ShardMap;
declare const connections: Map<string, ShardConnection>;

const router = new ShardRouter(initialMap, connections);
const invoices = new InvoiceRepository(router);
const overdue = await invoices.listOverdue("tenant-8812", "2026-12-11");
console.log(`${overdue.length} overdue invoices`);
```

خياران في هذا التصميم يؤتيان ثمارهما لاحقًا. عدد الدلاء ثابت وكبير، فإضافة جزء تعني إعادة إسناد بعض الدلاء، لا إعادة تجزئة كل مستأجر. ويحدث النقل لكل دلو: يعلّم مُعيد الموازنة دلوًا بأنه قيد النقل، وينسخ صفوفه، ويقلب مدخل الخريطة، ويمسح العلم، فلا يرى توقفًا وجيزًا للكتابة إلا مستأجرو ذلك الدلو الواحد.

## متى تستخدمه

- حين لا يستطيع خادم قاعدة بيانات واحد حمل البيانات أو تحمّل حمل الكتابة، حتى بأكبر حجم أنت مستعد لدفع ثمنه.
- حين تتضمن معظم العمليات طبيعيًا مفتاحًا، مثل مستأجر، أو مستخدم، أو حساب، ونادرًا ما تحتاج بيانات من مفاتيح كثيرة دفعة واحدة.
- حين تريد تقييد نطاق انفجار الإخفاقات، والصيانة، والمستأجرين المزعجين في جزء من عملائك.
- حين يجب أن تضع بعض البيانات في مناطق محددة للتأخير أو إقامة البيانات، ويستطيع مفتاح التجزئة التعبير عن ذلك.
- حين صارت أزمنة النسخ الاحتياطي، والاستعادة، والترقية لقاعدة بيانات كبيرة واحدة مخاطر تشغيلية.

## متى لا تستخدمه

- حين تظل قاعدة بيانات واحدة مضبوطة جيدًا بنسخ قراءة، أو فهارس أفضل، أو أرشفة البيانات القديمة تلبي احتياجاتك. فالتجزئة صعبة التراجع؛ أجّلها حتى تفرضها الأرقام.
- حين تربط معظم الاستعلامات المهمة أو تجمّع عبر كل المفاتيح. فستقضي حياتك في كتابة استعلامات موزعة ومحاربة الاتساق العابر للأجزاء.
- حين لا يوجد مفتاح تجزئة جيد: لا سمة تظهر في معظم الاستعلامات وتوزع الحمل بالتساوي.
- حين تحتاج معاملات متعددة الكيانات عبر مفاتيح اعتباطية باتساق قوي. فالمعاملات الموزعة عبر الأجزاء بطيئة ومعقدة.
- حين تتاح لك قاعدة بيانات موزعة مُدارة تقسّم تلقائيًا. دعها تتولى الموضع وإعادة الموازنة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يتوسع التخزين وإنتاجية الكتابة مع عدد الأجزاء | تصبح الاستعلامات، والربط، والمعاملات العابرة للأجزاء بطيئة أو غير متاحة |
| لا يؤثر الإخفاق أو حدث الصيانة إلا في مفاتيح جزء واحد | مفتاح التجزئة المختار بسوء يسبب أجزاءً ساخنة ومكلف جدًا تغييره |
| قواعد البيانات الأصغر أسرع نسخًا، واستعادةً، وترقيةً | إعادة موازنة البيانات أثناء العمل معقدة وخطرة |
| يمكن عزل المستأجرين المزعجين على أجزاء مخصصة | يجب أن تكون قيود التفرد والتسلسلات عامة أو يُعاد تصميمها |
| يمكن وضع البيانات قرب المستخدمين أو ضمن الولايات المطلوبة | قواعد بيانات أكثر للمراقبة، والترقيع، والتأمين، والدفع |

التوتر المحوري بين الاستقلال والتماسك. فكلما استطاع كل جزء خدمة الطلبات وحده، توسعت التجزئة أفضل واحتوت الإخفاقات. وكلما امتدت استعلاماتك وثوابتك عبر الأجزاء، دفعت أكثر في تأخير التوزيع، والتنسيق الموزع، والتعقيد التشغيلي. ومفتاح التجزئة هو حيث تحسم هذا: اختره بحيث تبقى العمليات التي تهمك أكثر، والمعاملات التي يجب أن تكون ذرية، كلها داخل جزء واحد. وتوقّع أن ينتقل العمل الذي لا يلائم، مثل التحليلات والبحث العام، إلى مخازن منفصلة مشتقة.

## ملاحظات التنفيذ

- **اختر المفتاح من أنماط وصولك.** اكتب أهم عشرة استعلامات ومعاملات لديك؛ يجب أن يظهر مفتاح التجزئة في كلها تقريبًا.
- **خطط للانحراف.** راقب الحجم والحمل لكل مفتاح، واحتفظ بطريقة لإعطاء المستأجر الحوت جزءه، كما تفعل خريطة المستأجرين المثبتين.
- **تجنب المفاتيح المتزايدة رتيبًا مع تجزئة النطاق.** الطوابع الزمنية والمعرّفات المتزايدة تلقائيًا ترسل كل إدراج إلى الجزء الأخير. جزّئها، أو أضف إليها بادئة بقيمة أفضل توزيعًا.
- **ولّد معرّفات فريدة عالميًا.** استخدم UUID أو مخططًا يضمّن الجزء أو الدلو، بدلًا من تسلسلات لكل جزء تتصادم.
- **أبقِ البيانات المرجعية المشتركة صغيرة ومكررة.** يمكن نسخ رموز الدول ومعدلات الضرائب إلى كل جزء؛ ولا تربط عبر الأجزاء من أجلها.
- **خزّن خريطة الأجزاء مؤقتًا، وأصدِرها، وعالج بياتها.** يجب أن يتلقى الموجّه ذو الخريطة القديمة إشارة «جزء خاطئ» أو «قيد النقل» واضحة، لا أن يكتب بصمت إلى الموقع القديم.
- **تدرّب على إعادة الموازنة.** نقل دلو يتضمن النسخ، واللحاق بالتغييرات، وتجميد كتابة وجيزًا، وتبديل الخريطة. أتمته وتدرّب عليه قبل أن تحتاجه.
- **اختبر التوجيه باختبارات قائمة على الخصائص.** ولّد مفاتيح كثيرة وتحقق من أن كل مفتاح يرتبط بجزء واحد بالضبط، قبل إعادة موازنة محاكاة وبعدها.

## استخدامات معروفة

- يجزّئ Vitess، المبني أصلًا في YouTube، قاعدة MySQL خلف وكيل توجيه.
- يمد Citus قاعدة PostgreSQL بجداول موزعة مجزأة بعمود توزيع.
- تقسّم عناقيد MongoDB المجزأة المجموعات بمفتاح تجزئة إلى قطع تُوازن عبر الأجزاء.
- توفر Azure SQL Database أدوات قواعد بيانات مرنة بمدير خريطة أجزاء وتوجيه معتمد على البيانات.
- تقسّم Amazon DynamoDB وAzure Cosmos DB البيانات تلقائيًا بمفتاح قسم يختاره التطبيق.
- تقسّم Google Bigtable وApache HBase الجداول إلى نطاقات مفاتيح تُسمى tablets وregions.

## أنماط ذات صلة

- [الأقسام الثابتة](../الأقسام-الثابتة/): عدد ثابت من الأقسام المنطقية مربوطة بالعقد، التقنية وراء دلاء المثال.
- [أقسام نطاقات المفاتيح](../أقسام-نطاقات-المفاتيح/): استراتيجية النطاق، بنقاط قوتها للمسوحات ومخاطرها من النقاط الساخنة.
- [التجزئة المتسقة](../التجزئة-المتسقة/): استراتيجية تجزئة تنقل مفاتيح قليلة حين تُضاف عقد أو تُزال.
- [جدول الفهرس](../جدول-الفهرس/): يوفر البحث بسمات غير مفتاح التجزئة، دون التوزيع على كل جزء.
- [طوابع النشر](../طوابع-النشر/): يكرر مكدس التطبيق كله لكل مجموعة مستأجرين؛ والتجزئة لا تقسّم إلا طبقة البيانات.
- [التجزئة المخلوطة](../التجزئة-المخلوطة/): يسند لكل عميل تركيبة عشوائية من الموارد لاحتواء الإخفاقات؛ ورغم الاسم، يتعلق بالعزل، لا بموضع البيانات.
- [العرض المجسّد](../العرض-المجسّد/): يخدم الاستعلامات العابرة للأجزاء من نسخة محسوبة مسبقًا مشكّلة للاستعلام.
- [الجيود](../الجيود/): ينشر خلفيات كاملة في مناطق كثيرة؛ ويعتمد كثيرًا على بيانات مجزأة أو مكررة جغرافيًا.

## المراجع وقراءات إضافية

- Microsoft، «Sharding pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/sharding>
- Microsoft، «Data partitioning guidance»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/data-partitioning>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly Media، 2017. الفصل 6، «Partitioning». <https://dataintensive.net/>
- Unmesh Joshi، *Patterns of Distributed Systems*، Addison-Wesley، 2023. انظر «Fixed Partitions» و«Key-Range Partitions». <https://martinfowler.com/articles/patterns-of-distributed-systems/>
- David Karger وEric Lehman وTom Leighton وRina Panigrahy وMatthew Levine وDaniel Lewin، «Consistent Hashing and Random Trees: Distributed Caching Protocols for Relieving Hot Spots on the World Wide Web»، *Proceedings of the 29th Annual ACM Symposium on Theory of Computing*، ACM، 1997. <https://doi.org/10.1145/258533.258660>
- Giuseppe DeCandia وآخرون، «Dynamo: Amazon's Highly Available Key-value Store»، *Proceedings of the 21st ACM Symposium on Operating Systems Principles (SOSP)*، 2007. <https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf>
- Fay Chang وآخرون، «Bigtable: A Distributed Storage System for Structured Data»، *7th USENIX Symposium on Operating Systems Design and Implementation (OSDI)*، 2006. <https://research.google/pubs/bigtable-a-distributed-storage-system-for-structured-data/>
- Microsoft، «Scaling out with Azure SQL Database»، توثيق Azure SQL. <https://learn.microsoft.com/en-us/azure/azure-sql/database/elastic-scale-introduction>
- ويكيبيديا، «Shard (database architecture)». <https://en.wikipedia.org/wiki/Shard_(database_architecture)>
