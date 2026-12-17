---
title: الاستعلام ذو المعاملات
slug: الاستعلام-ذو-المعاملات
category: security
kind: pattern
summary: أرسل جملة SQL وبياناتها إلى قاعدة البيانات منفصلتين، مع عناصر نائبة في الجملة، حتى لا يمكن أبدًا تحليل القيم التي يقدمها المستخدم بصفتها SQL.
aliases:
  - الاستعلام ذو المعاملات
  - الجملة المُعدّة
  - متغيرات الربط
  - تحويل الاستعلامات إلى معاملات
  - Parameterized Query
  - Prepared Statement
  - Bind Variables
  - Query Parameterization
tags:
  - sql-injection
  - injection
  - owasp
  - databases
related:
  - التحقق-من-المدخلات
  - ترميز-المخرجات
  - كائن-الاستعلام
  - المستودع
  - الدفاع-المتعمق
  - مبدأ-أقل-الامتيازات
  - آمن-افتراضيًا
---
# الاستعلام ذو المعاملات

## ملخص

يبقي الاستعلام ذو المعاملات شكل جملة SQL ثابتًا في الكود ويمرر القيم التي يقدمها المستخدم إلى قاعدة البيانات معاملاتٍ منفصلة، معلَّمة في الجملة بعناصر نائبة مثل `$1` أو `?`. تحلل قاعدة البيانات الجملة أولًا وتربط القيم بعد ذلك، فلا يمكن للقيمة أبدًا أن تكون إلا قيمة. وهو الدفاع القياسي الموثوق ضد [حقن SQL](https://en.wikipedia.org/wiki/SQL_injection).

## أسماء أخرى

الجملة المُعدّة (Prepared Statement، وبدقة، جملة تحللها قاعدة البيانات مرة وتنفذها مرات كثيرة؛ ومعظم واجهات الجمل المُعدّة البرمجية ذات معاملات)، ومتغيرات الربط (Bind Variables، مصطلح Oracle)، وتحويل الاستعلامات إلى معاملات (Query Parameterization).

## الغرض

فصل الكود عن البيانات في الوصول إلى قاعدة البيانات، حتى لا يستطيع أي مدخل، مهما صيغ بمكر، تغيير ما يفعله الاستعلام.

## المشكلة

تخيّل شاشة سجل الطلبات في المكتب الخلفي لمتجر. يبحث موظفو الدعم بالبريد الإلكتروني للعميل، ويصفّون حسب الحالة، ويرتبون حسب التاريخ أو الإجمالي. يبني التنفيذ الأول SQL بالسلسلة:

```typescript
const sql = "SELECT id, email, status, total_cents FROM orders WHERE email = '" + email +
  "' AND status = '" + status + "' ORDER BY " + sortColumn;
```

يعمل في العرض التوضيحي. ثم لا يستطيع عميل اسمه O'Brien رؤية طلباته، لأن الفاصلة العليا تنهي السلسلة الحرفية ويفشل الاستعلام. ويكتب مستخدم فضولي `' OR '1'='1` في مربع البريد الإلكتروني فيرى كل طلب في النظام. ويجرب آخر `'; UPDATE orders SET status = 'refunded' --`، وتنفيذ ذلك يعتمد فقط على هل يسمح المشغّل بعدة جمل لكل استدعاء. ويسبر طلب يحمل `sortColumn=(SELECT password_hash FROM staff LIMIT 1)` قاعدة البيانات عبر رسائل الخطأ.

يجرب الفريق تهريب علامات الاقتباس بـ`replace(/'/g, "''")`. يصلح ذلك O'Brien، ويفشل أمام حيل الشرطة المائلة العكسية في بعض إعدادات قواعد البيانات ومجموعات المحارف متعددة البايتات، وأمام الحقول الرقمية حيث لا علامات اقتباس، وأمام عبارة `ORDER BY`، التي لا يستطيع التهريب مساعدتها إطلاقًا. وكل استعلام جديد فرصة أخرى للنسيان.

## السياق والقوى المؤثرة

- **SQL لغة، والسلسلة تبني برامج.** أي قيمة تُلصق في النص تصبح جزءًا من البرنامج الذي تترجمه قاعدة البيانات.
- **التهريب معتمد على السياق وهش.** يعتمد على قاعدة البيانات، ومجموعة محارفها، وإعدادات الخادم مثل السلاسل المتوافقة مع المعيار، وهل تقع القيمة في سلسلة، أو رقم، أو معرّف.
- **الاستعلامات ديناميكية كثيرًا.** تضيف شاشات البحث مرشّحات شرطيًا وتدع المستخدمين يختارون ترتيب الفرز، ما يغري المطورين بالعودة إلى بناء السلاسل.
- **بعض الأجزاء لا يمكن أن تكون معاملات.** أسماء الجداول، وأسماء الأعمدة، واتجاهات الفرز، والكلمات المفتاحية في SQL بنية، لا بيانات، ولا يستطيع عنصر نائب أن يحل محلها.
- **الأداء والصحة مهمان أيضًا.** تستطيع قواعد البيانات تخزين [خطة الاستعلام](https://en.wikipedia.org/wiki/Query_plan) لجملة ذات معاملات مؤقتًا، وتتجنب المعاملات ذات الأنواع علل التحويل مع التواريخ والأعداد العشرية.

## الحل

اكتب جملة SQL بعناصر نائبة حيث تذهب القيم، وسلّم القيم إلى المشغّل مصفوفةً منفصلة. يرسل المشغّل نص الجملة والمعاملات إلى قاعدة البيانات منفصلين (مثلًا، في بروتوكول الاستعلام الموسّع في PostgreSQL، خطوتي تحليل وربط متمايزتين)، أو، في بعض مكتبات العملاء، يستبدلها بتهريب صحيح للخادم المحدد. وفي الحالتين، تحلل قاعدة البيانات الجملة قبل أن ترى القيم أصلًا.

للأجزاء التي لا يمكن أن تكون معاملات من الاستعلام، اربط اختيارات المستخدم بقائمة سماح ثابتة من أجزاء SQL في الكود. يختار المستخدم مفتاحًا مثل `"newest"`؛ ويترجمه كودك إلى `created_at DESC`. ولا يبلغ نص المستخدم سلسلة SQL أبدًا.

المشاركون:

- **قالب الجملة**: نص SQL بعناصر نائبة، يكتبه المطورون ويُثبّت وقت البناء أو يُجمّع فقط من أجزاء في الكود.
- **المعاملات**: القيم، المربوطة بالموضع أو الاسم، وذات الأنواع التي يحددها المشغّل.
- **المشغّل**: ينقل الجملة والمعاملات منفصلين، أو يستبدلها بأمان.
- **قاعدة البيانات**: تحلل الجملة وتخطط لها، ثم تنفذها بالقيم المربوطة.
- **قائمة سماح المعرّفات**: تربط اختيارات المستخدم بأسماء أعمدة معروفة، واتجاهات فرز، وأجزاء بنيوية أخرى.

يختلف الاستعلام ذو المعاملات عن [ترميز المخرجات](../ترميز-المخرجات/): يجعل الترميز البيانات آمنة للتضمين في سلسلة واحدة، بينما يتجنب استخدام المعاملات التضمين كليًا باستخدام قناة منفصلة. ويختلف أيضًا عن [التحقق من المدخلات](../التحقق-من-المدخلات/)، الذي طبقة إضافية مفيدة لكن لا يمكن أن يكون الدفاع الرئيسي، لأن البيانات المشروعة مثل O'Brien تحتوي محارف SQL خاصة. وهو أدنى مستوى من [كائن الاستعلام](../كائن-الاستعلام/) أو [المستودع](../المستودع/): ينظم هذان الاستعلامات، وينبغي أن تستخدم تنفيذاتهما المعاملات تحتهما.

## البنية

```mermaid
sequenceDiagram
    participant App as Order search
    participant Driver as Database driver
    participant DB as PostgreSQL
    App->>Driver: text "... WHERE email = $1 AND status = ANY($2)", values [email, statuses]
    Driver->>DB: Parse (statement text only)
    DB-->>Driver: statement parsed
    Driver->>DB: Bind ($1, $2 as typed values)
    Driver->>DB: Execute
    DB-->>App: rows
```

تعبر الجملة السلك قبل أي بيانات مستخدم. وبحلول وصول القيم، تكون قاعدة البيانات قد قررت أصلًا أي أجزاء الجملة كلمات مفتاحية، ومعرّفات، ومعاملات تشغيل، فتكون علامة اقتباس أو فاصلة منقوطة داخل قيمة مجرد محرف في سلسلة. والمشغّلات التي تستبدل القيم على العميل تضغط هذه الخطوات في رسالة واحدة، لكن الفصل لا يزال قائمًا في كودك.

## مثال

يستخدم المثال واجهة قاعدة بيانات بسيطة على شكل عميل node-postgres الشائع (`query(text, values)` بعناصر نائبة `$1`، `$2`). ويبقي باني صغير ترقيم العناصر النائبة صحيحًا حين تكون المرشّحات اختيارية، وهو حيث ينكسر استخدام المعاملات المكتوب يدويًا عادةً.

```typescript
interface Db {
  query<Row>(text: string, values: readonly unknown[]): Promise<{ rows: Row[] }>;
}

class SqlBuilder {
  private readonly parts: string[] = [];
  private readonly values: unknown[] = [];

  // Appends a fragment written in code; each "?" becomes the next $n placeholder.
  add(fragment: string, ...params: unknown[]): this {
    let i = 0;
    const text = fragment.replace(/\?/g, () => {
      if (i >= params.length) throw new Error(`Too few parameters for: ${fragment}`);
      this.values.push(params[i++]);
      return `$${this.values.length}`;
    });
    if (i !== params.length) throw new Error(`Too many parameters for: ${fragment}`);
    this.parts.push(text);
    return this;
  }

  build(): { text: string; values: readonly unknown[] } {
    return { text: this.parts.join(" "), values: [...this.values] };
  }
}

// Escape LIKE wildcards so a user's "%" matches a literal percent sign.
const likeContains = (term: string) => `%${term.replace(/[\\%_]/g, (c) => "\\" + c)}%`;

const SORTS = {
  newest: "created_at DESC, id DESC",
  oldest: "created_at ASC, id ASC",
  largest: "total_cents DESC, id DESC",
} as const;

type OrderStatus = "pending" | "paid" | "shipped" | "refunded";

interface OrderSearch {
  email?: string;
  statuses?: OrderStatus[];
  noteContains?: string;
  placedAfter?: Date;
  sort: keyof typeof SORTS;
  limit: number;
}

interface OrderRow { id: string; email: string; status: OrderStatus; total_cents: number; created_at: Date }

export async function searchOrders(db: Db, s: OrderSearch): Promise<OrderRow[]> {
  const q = new SqlBuilder().add("SELECT id, email, status, total_cents, created_at FROM orders WHERE true");

  if (s.email) q.add("AND lower(email) = lower(?)", s.email);
  if (s.statuses?.length) q.add("AND status = ANY(?::text[])", s.statuses);
  if (s.noteContains) q.add("AND internal_note LIKE ? ESCAPE '\\'", likeContains(s.noteContains));
  if (s.placedAfter) q.add("AND created_at >= ?", s.placedAfter);

  q.add(`ORDER BY ${SORTS[s.sort]}`); // structure from an allowlist, never from the request
  q.add("LIMIT ?", Math.min(Math.max(1, Math.trunc(s.limit)), 200));

  const { text, values } = q.build();
  const { rows } = await db.query<OrderRow>(text, values);
  return rows;
}
```

يتحقق معالج HTTP من شكل الطلب ثم يستدعي البحث. لاحظ أن البريد الإلكتروني العدائي من المشكلة يُمرر دون مساس: إنه ببساطة لا يطابق أي صفوف.

```typescript
declare const db: Db;

function parseSort(raw: string | null): keyof typeof SORTS {
  return raw !== null && Object.hasOwn(SORTS, raw) ? (raw as keyof typeof SORTS) : "newest";
}

async function handleOrderSearch(params: URLSearchParams): Promise<OrderRow[]> {
  return searchOrders(db, {
    email: params.get("email") ?? undefined,           // "' OR '1'='1" is just an odd email address
    statuses: params.getAll("status").filter((s): s is OrderStatus =>
      ["pending", "paid", "shipped", "refunded"].includes(s)),
    noteContains: params.get("note") ?? undefined,
    sort: parseSort(params.get("sort")),               // "(SELECT ...)" falls back to "newest"
    limit: Number(params.get("limit") ?? 50) || 50,
  });
}

// Produces:
// text:   SELECT ... WHERE true AND lower(email) = lower($1) AND status = ANY($2::text[])
//         ORDER BY created_at DESC, id DESC LIMIT $3
// values: ["' OR '1'='1", ["paid", "shipped"], 50]
```

تفصيلتان يسهل تفويتهما. تمرر `= ANY($2)` مصفوفة كاملة معاملًا واحدًا، ما يتجنب بناء `IN ($2, $3, $4, ...)` يدويًا. وتحتاج أنماط `LIKE` تهريبها الخاص لـ`%` و`_`، لأن استخدام المعاملات يحمي نحو SQL، لا لغة الأنماط داخل القيمة. والمحرف البديل هناك ليس حقنًا، لكنه قد يعيد نتائج مفاجئة أو يجعل البحث مكلفًا.

## متى تستخدمه

- في كل مرة يتضمن استعلام قيمة لم تأتِ من ثابت في كودك: بيانات الطلبات، ومحتويات الملفات، والرسائل، والقيم المقروءة من قاعدة بياناتك أنت.
- في الإجراءات المخزنة التي تبني SQL ديناميكيًا داخليًا؛ استخدم التنفيذ ذا المعاملات في قاعدة البيانات (مثل `EXECUTE ... USING` في PL/pgSQL أو `sp_executesql` مع معاملات في SQL Server).
- مع بناة الاستعلامات وأدوات الربط الكائني العلائقي (ORMs)، التي تستخدم واجهاتها البرمجية العادية المعاملات، خاصة حين تنزل إلى منافذ SQL الخام فيها.
- للغات الاستعلام الأخرى التي تقدم معاملات: Cypher، وSPARQL، ومكتبات LDAP ذات بناة المرشّحات، ومحركات البحث ذات الاستعلامات القائمة على القوالب.

## متى لا تستخدمه

- للمعرّفات والكلمات المفتاحية: لا يمكن أن تكون أسماء الجداول، وأسماء الأعمدة، واتجاهات الفرز، و`LIMIT` في بعض قواعد البيانات عناصر نائبة. استخدم ربطًا بقائمة سماح، أو دالة اقتباس المعرّفات في المشغّل للأسماء الآتية من ضبطك أنت.
- حين لا تدعم قاعدة البيانات أو المشغّل المعاملات لنوع جملة (بعض أوامر DDL، مثلًا). تجنب مدخلات المستخدم في مثل تلك الجمل، أو تحقّق منها مقابل قائمة سماح صارمة.
- سببًا لتخطي [التحقق من المدخلات](../التحقق-من-المدخلات/). يوقف استخدام المعاملات الحقن؛ ولا يوقف كمية سالبة أو سلسلة بحجم 10 ميغابايت.
- حمايةً للمخرجات. البيانات المخزنة بأمان عبر المعاملات لا تزال تستطيع حمل سكربت إلى صفحة HTML؛ رمّزها عند العرض.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يقضي على حقن SQL لكل قيمة ذات معامل، بالبناء | لا يغطي المعرّفات، أو الكلمات المفتاحية، أو البنية الديناميكية |
| يعالج علامات الاقتباس، ويونيكود، والتواريخ، والبيانات الثنائية بشكل صحيح | تحتاج الاستعلامات الديناميكية بانيًا لإبقاء ترقيم العناصر النائبة سليمًا |
| يتيح تخزين الخطط مؤقتًا للجمل المنفذة مرارًا | قد تتفاعل الجمل المُعدّة على الخادم بشكل سيئ مع مجمّعات الاتصالات في نمط المعاملات |
| سهل التدقيق: نص SQL ساكن وقابل للبحث بـgrep | قد تكون الخطط المخزنة العامة أبطأ من الخطط المخصصة للبيانات المنحرفة |
| مدعوم من كل مشغّل وORM سائد | تعيد منافذ SQL الخام في أدوات ORM المخاطرة إن أسيء استخدامها |

التوتر المحوري بين الاستعلامات الديناميكية والبنية الثابتة. يريد المستخدمون بحثًا مرنًا، وتسحب المرونة نحو بناء سلاسل SQL وقت التشغيل. أبقِ المرونة في اختيار الأجزاء، المكتوبة كلها في الكود، وأبقِ كل قيمة يقدمها المستخدم في قائمة المعاملات. وحين يبدو أن متطلبًا يستلزم نص المستخدم في بنية SQL، فذلك المتطلب يحتاج قائمة سماح، لا دالة تهريب.

## ملاحظات التنفيذ

- **احظر السلسلة داخل SQL.** تستطيع قواعد التحليل الساكن وقوائم مراجعة الكود الإشارة إلى القوالب الحرفية أو `+` الممررة إلى دوال الاستعلام. وفي TypeScript، يجعل قالب موسوم (الأسلوب الذي تستخدمه postgres.js وSlonik) يحوّل كل إقحام إلى معامل الشكلَ الآمن الشكلَ السهل.
- **اعرف نمط مشغّلك.** تستبدل بعض المشغّلات المعاملات على العميل بالتهريب (مثل `query` في mysql2)، بينما تستخدم أخرى الربط على الخادم (`execute` في mysql2، وnode-postgres). وكلاهما آمن حين يُستخدم بشكل صحيح؛ ويعتمد الاستبدال من جانب العميل على معرفة المشغّل مجموعة محارف الاتصال.
- **راقب منافذ ORM.** يستخدم القالب الموسوم `$queryRaw` في Prisma المعاملات؛ ولا يفعل `$queryRawUnsafe`. ولـSequelize وTypeORM أزواج مشابهة. اجعل الأشكال غير الآمنة نادرة ومراجَعة.
- **الحقن من الدرجة الثانية لا يزال حقنًا.** قيمة مقروءة من جدولك أنت ومسلسلة في استعلام آخر خطرة بقدر واحدة مقروءة من طلب.
- **اقرنه بأقل الامتيازات.** أعطِ حساب قاعدة بيانات التطبيق الحقوق التي يحتاجها فقط، فلا يستطيع موضع فائت إسقاط الجداول؛ انظر [مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/).
- **اختبر بقيم عدائية.** ضمّن O'Brien، وعلامات الاقتباس، والفواصل المنقوطة، وعلامات التعليق، والمحارف البديلة في بيانات اختبارك.

## استخدامات معروفة

- `PreparedStatement` في JDBC، و`SqlParameter` في ADO.NET، والعناصر النائبة في DB-API لـPython، والجمل المُعدّة في PDO لـPHP هي واجهات قواعد البيانات القياسية على منصاتها.
- تقبل مكتبة node-postgres `query(text, values)` بعناصر نائبة مرقمة؛ وتستخدم postgres.js وSlonik قوالب موسومة تحوّل الإقحامات إلى معاملات.
- يفصل بروتوكول الاستعلام الموسّع في PostgreSQL رسائل Parse وBind وExecute على مستوى السلك.
- تستخدم أدوات ORM مثل Hibernate وEntity Framework Core وORM في Django وActiveRecord المعاملات في الاستعلامات التي تولّدها.

## أنماط ذات صلة

- [التحقق من المدخلات](../التحقق-من-المدخلات/): طبقة ثانية ترفض الهراء؛ ولا تحل محل المعاملات أبدًا.
- [ترميز المخرجات](../ترميز-المخرجات/): الهدف نفسه لـHTML والمخرجات الأخرى ذات السلسلة الواحدة حيث لا توجد قناة بيانات منفصلة.
- [كائن الاستعلام](../كائن-الاستعلام/): طريقة أعلى مستوى لبناء الاستعلامات؛ وينبغي أن يستخدم توليد SQL فيها المعاملات تحتها.
- [المستودع](../المستودع/): يخفي الاستعلامات خلف واجهة شبيهة بالمجموعات، ما يبقي SQL ذا المعاملات في مكان واحد.
- [مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/): يحد الضرر إن تسلل حقن.
- [الدفاع المتعمق](../الدفاع-المتعمق/): المعاملات، والتحقق، وأقل الامتيازات، والمراقبة معًا.
- [آمن افتراضيًا](../آمن-افتراضيًا/): المكتبات التي أبسط واجهاتها البرمجية هي ذات المعاملات.

## المراجع وقراءات إضافية

- OWASP Cheat Sheet Series، «SQL Injection Prevention Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html>
- OWASP Cheat Sheet Series، «Query Parameterization Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Query_Parameterization_Cheat_Sheet.html>
- OWASP، «A03:2021 Injection»، OWASP Top 10. <https://owasp.org/Top10/A03_2021-Injection/>
- MITRE، «CWE-89: Improper Neutralization of Special Elements used in an SQL Command ('SQL Injection')». <https://cwe.mitre.org/data/definitions/89.html>
- توثيق node-postgres، «Queries». <https://node-postgres.com/features/queries>
- Justin Clarke وآخرون، *SQL Injection Attacks and Defense*، الطبعة الثانية، Syngress، 2012.
- Bobby Tables، «A guide to preventing SQL injection». <https://bobby-tables.com/>
- ويكيبيديا، «Prepared statement». <https://en.wikipedia.org/wiki/Prepared_statement>
- ويكيبيديا، «SQL injection». <https://en.wikipedia.org/wiki/SQL_injection>
