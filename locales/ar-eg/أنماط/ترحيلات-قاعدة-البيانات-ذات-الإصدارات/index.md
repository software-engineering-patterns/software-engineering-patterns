---
title: ترحيلات قاعدة البيانات ذات الإصدارات
slug: ترحيلات-قاعدة-البيانات-ذات-الإصدارات
category: data
kind: pattern
summary: طوّر مخطط قاعدة بيانات عبر سلسلة مرتبة غير قابلة للتغيير من سكربتات التغيير المرقّمة، مع جدول في قاعدة البيانات يسجّل أيها طُبّق.
aliases:
  - ترحيلات قاعدة البيانات ذات الإصدارات
  - ترحيلات المخطط
  - إدارة المخطط المبنية على الترحيلات
  - سكربتات التغيير
  - Versioned Database Migrations
  - Schema Migrations
  - Migration-Based Schema Management
  - Change Scripts
tags:
  - schema-evolution
  - continuous-delivery
  - devops
  - version-control
related:
  - التوسيع-والتقليص
  - خط-أنابيب-النشر
  - البنية-التحتية-كشيفرة
  - التسليم-المستمر
  - النشر-المتدحرج
  - ابنِ-مرة-انشر-مرات
  - قاعدة-بيانات-لكل-خدمة
---
# ترحيلات قاعدة البيانات ذات الإصدارات

## ملخص

تعامل ترحيلات قاعدة البيانات ذات الإصدارات كل تغيير في المخطط سكربتًا صغيرًا برقم إصدار فريد مرتب، محفوظًا في التحكم في الإصدارات بجوار كود التطبيق. ويقارن مشغّل ترحيلات السكربتات على القرص بجدول تاريخ داخل قاعدة البيانات ويطبق، بالترتيب، بالضبط تلك المفقودة. والنتيجة أن كل بيئة، من حاسوب محمول إلى الإنتاج، تصل إلى المخطط نفسه بإعادة تشغيل الخطوات نفسها.

## أسماء أخرى

ترحيلات المخطط (Schema migrations)، وإدارة المخطط المبنية على الترحيلات (في مقابل المبنية على الحالة)، وسكربتات التغيير (change scripts)، والترحيلات المرقّمة. وصارت أسماء الأدوات مصطلحات عامة: «ترحيلات Rails»، و«ترحيلات Flyway»، و«مجموعات تغيير Liquibase».

## الغرض

جعل مخطط قاعدة البيانات قابلًا لإعادة الإنتاج، والمراجعة، والنشر بقدر كود التطبيق، بتسجيل كل تغيير خطوةً غير قابلة للتغيير، ومرتبة، وتُطبق تلقائيًا.

## المشكلة

يشغّل فريقك خدمة إدارة طلبات مدعومة بـPostgreSQL، في أربع بيئات: حاسوب كل مطور، وقاعدة بيانات اختبار مشتركة، والتدريج، والإنتاج. وتحدث تغييرات المخطط يدويًا. يضيف مطور فهرسًا في التدريج بعميل SQL، ويذكره في طلب السحب، ويُفترض أن يشغّل أحدهم العبارة نفسها في الإنتاج أثناء الإصدار.

في غضون بضعة أشهر:

- للإنتاج فهرس يفتقر إليه التدريج، فينتهي مهلة استعلام سريع في الإنتاج في التدريج ولا يستطيع أحد إعادة إنتاج تقرير أداء.
- أُعيدت تسمية عمود في التدريج لا الإنتاج؛ ويخفق الإصدار عند السادسة مساءً بـ«العمود غير موجود».
- تُبنى قاعدة البيانات المحلية لمطور جديد من تفريغ `schema.sql` عمره ثلاثة أشهر، ويخفق نصف الاختبارات.
- لا يستطيع أحد قول كيف كان المخطط حين خرج إصدار الربع الماضي، فلا يمكن التحقيق في تقرير علة ضد ذلك الإصدار.

لكود التطبيق تاريخ، ومراجعة، ونشر مؤتمت. وليس للمخطط، الذي يعتمد عليه الكود كليًا، أي منها. وهذه هي المشكلة التي بُنيت لها أدوات [ترحيل المخططات](https://en.wikipedia.org/wiki/Schema_migration).

## السياق والقوى المؤثرة

- **يجب أن يتطابق المخطط والكود.** يتوقع كل إصدار تطبيق إصدار مخطط معينًا.
- **يجب أن تنجو البيانات.** على عكس الكود، لا تستطيع إعادة نشر قاعدة بيانات من الصفر؛ يجب أن تحوّل التغييرات البيانات الموجودة في مكانها.
- **تنجرف البيئات.** تُتخطى أي خطوة يدوية في النهاية، أو تُكرر، أو تُنفذ بشكل مختلف في مكان ما.
- **تحتاج التغييرات مراجعة.** قد يقفل تغيير مخطط جدولًا أو يفقد بيانات؛ ويستحق التدقيق نفسه كالكود.
- **يغيّر عدة مطورين المخطط بالتزامن.** يجب أن تندمج تغييراتهم وتُطبق بترتيب حتمي.
- **عمليات النشر مؤتمتة.** ينبغي أن يستطيع [خط أنابيب النشر](../خط-أنابيب-النشر/) جلب أي قاعدة بيانات إلى الإصدار المطلوب بلا إنسان.

## الحل

احفظ دليلًا لسكربتات الترحيل في مستودع التطبيق. لكل سكربت إصدار (رقم تسلسلي أو طابع زمني)، ووصف قصير، والتغيير نفسه: DDL، أو إصلاحات بيانات، أو كلاهما. وداخل كل قاعدة بيانات، احفظ جدول تاريخ يسجّل أي الإصدارات طُبّقت، ومتى، وبأي مجموع تحقق.

يفعل مشغّل الترحيلات، المستدعى وقت النشر، الآتي:

1. يحصل على قفل حتى لا يعمل إلا مشغّل واحد على قاعدة البيانات في كل مرة.
2. ينشئ جدول التاريخ إن لم يوجد.
3. يقرأ الإصدارات المطبقة ويتحقق من أن سكربتاتها على القرص لم تتغير (مجاميع التحقق متطابقة). والترحيل المحرَّر المطبَّق بالفعل خطأ.
4. يطبق كل ترحيل معلق بترتيب الإصدار، كلٌّ في معاملته الخاصة يُفضّل، مسجّلًا إياه في جدول التاريخ في المعاملة نفسها.
5. يحرر القفل ويُبلغ عن الإصدار الجديد.

ثلاث قواعد تجعل هذا يعمل: الترحيلات **غير قابلة للتغيير** بمجرد تطبيقها في أي مكان مشترك (أصلح الأخطاء بترحيل جديد)، و**مرتبة** (يعرّف الإصدار الترتيب، لا الطابع الزمني للملف أو ترتيب الدمج)، و**تلقائية** (لا تُغيَّر أي بيئة يدويًا).

المشاركون:

- **سكربتات الترحيل**: خطوات تغيير ذات إصدارات غير قابلة للتغيير.
- **جدول التاريخ**: سجل قاعدة البيانات الخاص بإصدارها.
- **مشغّل الترحيلات**: يطبق السكربتات المعلقة ويتحقق من التاريخ.
- **خط أنابيب النشر**: يشغّل المشغّل قبل إصدار الكود الذي يحتاج المخطط الجديد (أو جزءًا منه).

يتعلق هذا النمط بالآلية: كيف تُطبق التغييرات باتساق. ولا يقرر كيف ترتب تغييرًا كاسرًا حتى يتعايش الكود القديم والجديد. فذلك [التوسيع والتقليص](../التوسيع-والتقليص/)، الذي يستخدم الترحيلات ذات الإصدارات لكل خطوة من خطواته.

## البنية

```mermaid
flowchart LR
    Repo["Repository<br/>V001__create_orders.sql<br/>V002__add_status.sql<br/>V003__index_customer.sql"] --> Runner["Migration runner"]
    Runner -->|"1. lock and read history"| History[("schema_migrations<br/>V001, V002")]
    Runner -->|"2. apply V003 in a transaction"| DB[("Application schema")]
    Runner -->|"3. record V003 and checksum"| History
    Pipeline["Deployment pipeline"] --> Runner
    Pipeline --> App["Deploy application version"]
```

يستدعي خط الأنابيب المشغّل بالسكربتات من البناء المنشور. ويقرأ المشغّل جدول التاريخ، ويجد أن V003 مفقود، فيطبقه ويسجّله. ومشغّلًا مقابل قاعدة بيانات جديدة، يطبق المشغّل نفسه الثلاثة كلها؛ ومشغّلًا مرة أخرى فورًا، لا يفعل شيئًا. وتلك الخاصية، الأمر نفسه ينتج النتيجة نفسها أينما عمل، هي ما يجعل البيئات تتقارب.

## مثال

تستخدم المشاريع الحقيقية عادةً أداة راسخة، لكن النواة صغيرة بما يكفي لعرضها كاملة. يقرأ هذا المشغّل ملفات `.sql` مسماة مثل `V003__index_orders_by_customer.sql`، ويحرس ضد التشغيلات المتزامنة بقفل استشاري في PostgreSQL، ويرفض المتابعة إن حُرّر ترحيل مطبَّق.

```typescript
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import pg from "pg";

interface Migration {
  version: number;
  description: string;
  sql: string;
  checksum: string;
}

const FILE_PATTERN = /^V(\d+)__([a-z0-9_]+)\.sql$/;
const LOCK_KEY = 72_340_001; // any constant shared by all runners of this app

export async function loadMigrations(dir: string): Promise<Migration[]> {
  const files = (await readdir(dir)).filter((f) => FILE_PATTERN.test(f));
  const migrations = await Promise.all(files.map(async (file) => {
    const [, version, description] = FILE_PATTERN.exec(file)!;
    const sql = await readFile(path.join(dir, file), "utf8");
    return {
      version: Number(version),
      description: description.replaceAll("_", " "),
      sql,
      checksum: createHash("sha256").update(sql).digest("hex"),
    };
  }));
  migrations.sort((a, b) => a.version - b.version);
  for (let i = 1; i < migrations.length; i++) {
    if (migrations[i].version === migrations[i - 1].version) {
      throw new Error(`Duplicate migration version ${migrations[i].version}`);
    }
  }
  return migrations;
}

export async function migrate(pool: pg.Pool, migrations: Migration[]): Promise<number[]> {
  const client = await pool.connect();
  const applied: number[] = [];
  try {
    await client.query("SELECT pg_advisory_lock($1)", [LOCK_KEY]);
    await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      version     integer PRIMARY KEY,
      description text NOT NULL,
      checksum    text NOT NULL,
      applied_at  timestamptz NOT NULL DEFAULT now()
    )`);

    const { rows } = await client.query<{ version: number; checksum: string }>(
      "SELECT version, checksum FROM schema_migrations ORDER BY version",
    );
    const history = new Map(rows.map((r) => [r.version, r.checksum]));
    const onDisk = new Map(migrations.map((m) => [m.version, m]));

    for (const [version, checksum] of history) {
      const m = onDisk.get(version);
      if (!m) throw new Error(`Applied migration V${version} is missing from disk`);
      if (m.checksum !== checksum) throw new Error(`Migration V${version} was edited after it was applied`);
    }

    const latestApplied = Math.max(0, ...history.keys());
    for (const m of migrations) {
      if (history.has(m.version)) continue;
      if (m.version < latestApplied) {
        throw new Error(`V${m.version} is older than applied V${latestApplied}; renumber it`);
      }
      await client.query("BEGIN");
      try {
        await client.query(m.sql);
        await client.query(
          "INSERT INTO schema_migrations (version, description, checksum) VALUES ($1, $2, $3)",
          [m.version, m.description, m.checksum],
        );
        await client.query("COMMIT");
        applied.push(m.version);
      } catch (error) {
        await client.query("ROLLBACK");
        throw new Error(`Migration V${m.version} (${m.description}) failed`, { cause: error });
      }
    }
    return applied;
  } finally {
    await client.query("SELECT pg_advisory_unlock($1)", [LOCK_KEY]).catch(() => undefined);
    client.release();
  }
}
```

تشغّله خطوة النشر قبل أن يبدأ إصدار التطبيق الجديد في تلقي الحركة:

```typescript
// scripts/migrate.ts, run by the deployment pipeline
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
try {
  const migrations = await loadMigrations(new URL("../migrations", import.meta.url).pathname);
  const applied = await migrate(pool, migrations);
  console.log(applied.length ? `Applied: ${applied.map((v) => `V${v}`).join(", ")}` : "Schema is up to date");
} finally {
  await pool.end();
}
```

ملف الترحيل نفسه SQL عادي يقرؤه مراجع في طلب السحب. يحتوي `V003__index_orders_by_customer.sql` عبارة واحدة، `CREATE INDEX orders_customer_id_created_at_idx ON orders (customer_id, created_at DESC);`، ولا شيء آخر: لا شروط، ولا فحوص بيئة، ولا حراس «إن لم يوجد» قد تخفي الانجراف.

ثلاثة قرارات في المشغّل أهم من الباقي. يحوّل فحص مجموع التحقق «أحدهم حرر التاريخ» من تباعد صامت إلى إخفاق صاخب. ويلتقط فحص الخروج عن الترتيب فرعين اختار كلاهما V003 أو فرعًا دُمج بعد شحن إصدار لاحق (تتيح بعض الأدوات التطبيق خارج الترتيب خيارًا؛ وهو خيار مقصود، لا افتراضي). وتسجيل الإصدار في معاملة التغيير نفسها يعني أن انهيارًا لا يستطيع ترك ترحيل نصف مسجّل في قواعد البيانات ذات DDL المعاملاتي مثل PostgreSQL. وفي MySQL، حيث يودع معظم DDL ضمنيًا، أبقِ كل ترحيل عبارة واحدة حتى يسهل تشخيص الإخفاق.

## متى تستخدمه

- أي تطبيق بمخطط علائقي يعيش أطول من نموذج أولي ويعمل في أكثر من بيئة.
- الفرق التي تمارس [التسليم المستمر](../التسليم-المستمر/)، حيث يجب أن ينشر خط الأنابيب تغييرات المخطط بلا خطوات بشرية.
- حين يغيّر عدة مطورين المخطط بالتوازي ويحتاجون أن تُدمج تغييراتهم وتُرتب حتميًا.
- حين تحتاج مسار تدقيق لمتى وصل كل تغيير مخطط إلى كل بيئة.
- حين يجب أن تكون البيانات المرجعية (رموز البلدان، وحالات الطلبات) متطابقة في كل بيئة.

## متى لا تستخدمه

- قواعد البيانات المؤقتة أو المشتقة خالصًا (الذواكر المؤقتة، وفهارس البحث، ونسخ التقارير المتماثلة المعاد بناؤها من مصدر)؛ أعد بناءها بدلًا من ترحيلها.
- المخازن بلا مخطط حيث يتسامح التطبيق أصلًا مع أشكال المستندات القديمة؛ قد تظل ترحيلات البيانات مفيدة، لكن تاريخ مخطط كامل يضيف قليلًا. فكّر في ترقيات كسولة عند القراءة بـ[القارئ المتسامح](../القارئ-المتسامح/).
- حين يفضّل فريقك بقوة الإدارة التصريحية المبنية على الحالة: تصف المخطط المرغوب وتحسب أداة الفرق. يناسب ذلك النهج بعض الفرق جيدًا، مع أن التغييرات المحوّلة للبيانات لا تزال تحتاج خطوات مكتوبة يدويًا.
- طريقةً لجعل التغييرات الكاسرة آمنة بذاتها. فالترحيل الذي يُسقط عمودًا لا يزال يكسر الإصدار قيد التشغيل؛ وتحتاج [التوسيع والتقليص](../التوسيع-والتقليص/) لذلك.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تتقارب كل بيئة على المخطط نفسه بالخطوات نفسها | يطول التاريخ الكامل؛ وتعيد الإعدادات الجديدة تشغيل مئات السكربتات |
| تُراجع تغييرات المخطط، وتُصدر، وتُطلق مع الكود | عدم القابلية للتغيير يعني أن الأخطاء تُصلح بترحيلات جديدة، لا تحريرات |
| لا تحتاج عمليات النشر خطوات قاعدة بيانات يدوية | تحتاج تصادمات الإصدارات بين الفروع اصطلاحًا لحلها |
| يعطي جدول التاريخ مسار تدقيق لكل بيئة | ترحيلات التراجع كثيرًا ما تكون غير مختبرة وغير موثوقة |
| تعيش تحويلات البيانات بجانب DDL الذي تحتاجه | قد تحجب الترحيلات طويلة التشغيل عمليات النشر أو تقفل الجداول |

التوتر المحوري بين تاريخ أمين وحاضر مريح. تسجّل الترحيلات كيف وصلت هنا، وهذا ما يجعلها موثوقة التطبيق في أي مكان، لكن لا أحد يستطيع قراءة مخطط من 400 سكربت. اقرنها بلقطة مخطط مولّدة للقراءة والمراجعة، و«اضغط» أو «أسّس» التاريخ القديم دوريًا (تدعم معظم الأدوات هذا) بمجرد أن تتجاوز كل بيئة إصدارًا معينًا.

## ملاحظات التنفيذ

- **فضّل المضي قدمًا على ترحيلات التراجع.** تتيح لك أدوات كثيرة كتابة سكربت «تراجع» لكل ترحيل. ونادرًا ما تُشغّل وكثيرًا ما تكون خاطئة، ولا تستطيع استعادة البيانات المُسقطة. وترحيل تصحيحي جديد، زائد النسخ الاحتياطية، المسار الأكثر أمانًا عادةً.
- **استخدم الطوابع الزمنية أو عدادًا مركزيًا للإصدارات.** تتجنب إصدارات الطوابع الزمنية (`20261211153000`) التصادمات بين الفروع؛ والأرقام التسلسلية أكثر قابلية للقراءة لكنها تحتاج قاعدة لحل التعارضات وقت الدمج.
- **افصل ترحيلات البيانات البطيئة.** لا ينتمي ملء رجعي على ملايين الصفوف إلى ترحيل يحجب النشر. شغّله مهمة على دفعات، ثم أضف ترحيلًا لاحقًا يضيف القيود.
- **انتبه للأقفال.** استخدم `CREATE INDEX CONCURRENTLY` في PostgreSQL (الذي لا يمكن تشغيله داخل معاملة، فيحتاج مشغّلك خيار انسحاب لكل ترحيل) أو خيارات DDL دون إيقاف في MySQL.
- **اختبر الترحيلات في خط الأنابيب.** طبّق كل ترحيل على نسخة من مجموعة بيانات بحجم الإنتاج في التدريج، وأيضًا على قاعدة بيانات فارغة، حتى يعمل مسارا الترقية والتثبيت الجديد.
- **قرر من يشغّل الترحيلات.** تشغيلها عند بدء التطبيق مريح لكنه يتسابق عبر النسخ (يساعد القفل الاستشاري) ويربط زمن الإقلاع بعمل المخطط. وخطوة مخصصة في خط الأنابيب أو مهمة لمرة واحدة قبل الطرح أكثر قابلية للتوقع.
- **مالك واحد لكل مخطط.** مع [قاعدة بيانات لكل خدمة](../قاعدة-بيانات-لكل-خدمة/)، تملك كل خدمة ترحيلاتها. وقواعد البيانات المشتركة بترحيلات من عدة قواعد كود مصدر شائع للتعارضات.

## استخدامات معروفة

- نشرت Active Record Migrations في Ruby on Rails، بملفات ذات طوابع زمنية وجدول `schema_migrations`، النهج في تطوير الويب.
- يطبق Flyway ترحيلات SQL ذات إصدارات مسماة مثل `V1__description.sql` ويتحقق من مجاميع تحقق الترحيلات المطبقة.
- يتتبع Liquibase مجموعات التغيير المطبقة في جدول `DATABASECHANGELOG`.
- يولّد Django وEntity Framework Core الترحيلات من تغييرات النماذج ويطبقانها بالترتيب.
- تتبع أدوات Node.js مثل Knex وnode-pg-migrate وPrisma Migrate النموذج نفسه.

## أنماط ذات صلة

- [التوسيع والتقليص](../التوسيع-والتقليص/): يرتب التغييرات الكاسرة حتى يتعايش الكود القديم والجديد؛ وكل مرحلة ترحيل ذو إصدار.
- [خط أنابيب النشر](../خط-أنابيب-النشر/): المكان الذي تعمل فيه الترحيلات تلقائيًا، قبل الكود الذي يحتاجها أو بجانبه.
- [البنية التحتية كشيفرة](../البنية-التحتية-كشيفرة/): الفكرة نفسها، تغييرات ذات إصدارات ومراجَعة، مطبقة على الخوادم والشبكات.
- [التسليم المستمر](../التسليم-المستمر/): الممارسة التي تجعل تغييرات قاعدة البيانات اليدوية غير محتملة.
- [النشر المتدحرج](../النشر-المتدحرج/): يجبر كل ترحيل على التوافق مع إصدار الكود السابق.
- [ابنِ مرة، انشر مرات](../ابنِ-مرة-انشر-مرات/): تُشحن الترحيلات داخل الناتج نفسه الذي ينتقل عبر كل بيئة.
- [قاعدة بيانات لكل خدمة](../قاعدة-بيانات-لكل-خدمة/): تعطي كل خدمة ملكية حصرية لتاريخ ترحيلاتها.

## المراجع وقراءات إضافية

- Scott W. Ambler وPramod J. Sadalage، *Refactoring Databases: Evolutionary Database Design*، Addison-Wesley، 2006.
- Pramod Sadalage وMartin Fowler، «Evolutionary Database Design»، martinfowler.com. <https://martinfowler.com/articles/evodb.html>
- Jez Humble وDavid Farley، *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*، Addison-Wesley، 2010، الفصل 12، «Managing Data».
- Ruby on Rails Guides، «Active Record Migrations». <https://guides.rubyonrails.org/active_record_migrations.html>
- توثيق Django، «Migrations». <https://docs.djangoproject.com/en/stable/topics/migrations/>
- Microsoft، «Migrations Overview»، توثيق Entity Framework Core. <https://learn.microsoft.com/en-us/ef/core/managing-schemas/migrations/>
- Redgate، توثيق Flyway، «Versioned migrations».
- توثيق PostgreSQL، «Advisory Locks». <https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS>
- ويكيبيديا، «Schema migration». <https://en.wikipedia.org/wiki/Schema_migration>
