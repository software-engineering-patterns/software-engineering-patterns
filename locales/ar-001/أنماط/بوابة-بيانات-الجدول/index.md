---
title: بوابة بيانات الجدول
slug: بوابة-بيانات-الجدول
category: enterprise-application
kind: pattern
summary: كائن واحد لكل جدول في قاعدة البيانات يحمل كل SQL ذلك الجدول، ويقدّم طرق بحث وإدراج وتحديث وحذف تأخذ بيانات عادية وتعيدها.
aliases:
  - بوابة بيانات الجدول
  - كائن الوصول إلى البيانات
  - Table Data Gateway
  - Data Access Object
  - DAO
tags:
  - poeaa
  - data-source
  - persistence
  - sql
related:
  - بوابة-بيانات-الصف
  - السجل-النشط
  - مُخطِّط-البيانات
  - المستودع
  - البوابة
  - وحدة-الجدول
  - نص-المعاملة
  - مجموعة-السجلات
---
# بوابة بيانات الجدول

## ملخص

بوابة بيانات الجدول كائن واحد يعرف كيف يتحدث إلى جدول قاعدة بيانات واحد. يحمل كل عبارة SQL لذلك الجدول خلف طرق مثل `findById`، و`findByCustomer`، و`insert`، و`updateStatus`، ويمرر بيانات عادية دخولًا وخروجًا. وهناك نسخة بوابة واحدة لكل جدول، لا واحدة لكل صف، ولا تحتوي أي منطق عمل. ولا يكتب بقية التطبيق أبدًا SQL لذلك الجدول مباشرة.

## أسماء أخرى

كائن الوصول إلى البيانات (DAO)، من فهرس أنماط Core J2EE، قريب وثيق وعمليًا كثيرًا ما يعني الشيء نفسه. انظر [كائن الوصول إلى البيانات](https://en.wikipedia.org/wiki/Data_access_object) على ويكيبيديا.

## الغرض

فصل SQL عن منطق التطبيق بمنح كل جدول بوابة واحدة تغلّف كل وصول إليه، حتى تُكتب الاستعلامات مرة واحدة، ويمكن مراجعتها وضبطها في مكان واحد، ويمكن استبدالها بمزيف في الاختبارات.

## المشكلة

ترث خدمة شحن مكتوبة [نص المعاملة](../نص-المعاملة/). يبني كل نص SQL الخاص به: نص يختار الشحنات حسب الطلب، وآخر يختارها حسب الناقل والحالة، وثالث يحدّث أرقام التتبع، ولشاشة الإدارة اختيارها الخاص بأعمدة مختلفة قليلًا. وأعيدت تسمية العمود `carrier_ref` إلى `tracking_number` الشهر الماضي، وانكسرت ثلاثة من الاستعلامات الثمانية في الإنتاج لأن أحدًا لم يجدها.

وهناك مشكلات أخرى أيضًا. يبني أحد النصوص عبارة `WHERE` بوصل السلاسل النصية، وهو باب مفتوح لـ[حقن SQL](https://en.wikipedia.org/wiki/SQL_injection). ويريد مدير قاعدة البيانات إضافة فهرس ويسأل أي الاستعلامات تلمس جدول `shipments`؛ ولا أحد يستطيع الإجابة دون بحث نصي كامل. واختبارات الوحدة للنصوص تحتاج قاعدة بيانات حقيقية، لأن SQL منسوج في المنطق.

تريد SQL كل جدول في مكان واحد، خلف واجهة تستطيع النصوص استدعاءها، دون الالتزام بطبقة ربط كائنات علائقي كاملة.

## السياق والقوى المؤثرة

- **SQL لغة مختلفة.** خلطها في شيفرة العمل يجعل كليهما أصعب قراءةً ومراجعة.
- **ينبغي أن تكون الاستعلامات قابلة للإيجاد.** تحتاج تغييرات المخطط، وضبط الفهارس، والمراجعات الأمنية إلى رؤية كل عبارة تلمس جدولًا.
- **ينبغي ألا يهتم المنطق بالتخزين.** تريد النصوص والوحدات «الشحنات المفتوحة لهذا الناقل»، لا سلسلة `SELECT`.
- **البساطة مهمة.** طبقة الربط الكاملة ثقيلة جدًا على قاعدة شيفرة منظمة حول الإجراءات أو مجموعات السجلات.
- **الاختبارات تحتاج إلى دروز.** ينبغي أن يكون استبدال الوصول إلى البيانات بمزيف في الذاكرة سهلًا.
- **الجداول ليست كائنات.** تعكس البوابة شكل الجدول؛ ولا تحاول نمذجة السلوك.

## الحل

أنشئ صنفًا واحدًا لكل جدول (أو عرض، أو مجموعة إجراءات مخزنة). امنحه طرقًا لكل استعلام وأمر يحتاجه التطبيق على ذلك الجدول. تأخذ كل طريقة معاملات بسيطة (معرّفات، وقيم مرشحات، وكائنات بيانات عادية) وتعيد بيانات عادية: مصفوفة من كائنات الصفوف، أو صفًا واحدًا، أو [مجموعة السجلات](../مجموعة-السجلات/)، أو عدد الصفوف المتأثرة. ويعيش كل SQL، وربط المعاملات، وترجمة الأعمدة إلى حقول داخل البوابة. والبوابة عديمة الحالة باستثناء اتصالها، فتستطيع نسخة واحدة خدمة التطبيق كله.

المشاركون:

- **بوابة بيانات الجدول**: `ShipmentGateway`، بـ`findById`، و`findOpenByCarrier`، و`insert`، و`markDelivered`، وهكذا.
- **نوع الصف**: بنية بيانات عادية لما يعيده الاستعلام. ليس لها سلوك.
- **الاتصال أو المعاملة**: يُمرَّر أو يُحقن، حتى يتحكم المستدعون في حد المعاملة.
- **المستدعون**: نصوص المعاملات، أو أصناف [وحدة الجدول](../وحدة-الجدول/)، أو [طبقة الخدمة](../طبقة-الخدمة/).

كيف تختلف عن جيرانها في هذا الفهرس:

- لـ[بوابة بيانات الصف](../بوابة-بيانات-الصف/) كائن واحد لكل صف، بباحثات على صنف منفصل؛ ولبوابة بيانات الجدول كائن واحد لكل جدول وتعيد بيانات عادية.
- يضع [السجل النشط](../السجل-النشط/) SQL ومنطق العمل على الكائن نفسه لكل صف؛ وليس لبوابة بيانات الجدول أي منطق عمل إطلاقًا.
- ينقل [مُخطِّط البيانات](../مُخطِّط-البيانات/) البيانات بين كائنات نطاق غنية وجداول، مبقيًا كليهما جاهلًا بالآخر؛ ولا تعرف بوابة بيانات الجدول شيئًا عن كائنات النطاق.
- يقدّم [المستودع](../المستودع/) مجموعة من تجميعات النطاق؛ وتقدّم بوابة بيانات الجدول جدولًا.
- [البوابة](../البوابة/) النمط العام لتغليف أي مورد خارجي؛ وهذه النسخة المتخصصة لجدول قاعدة بيانات.

## البنية

```mermaid
classDiagram
    class ShipmentGateway {
      +findById(id) ShipmentRow
      +findOpenByCarrier(carrier) ShipmentRow[]
      +insert(row) void
      +markDelivered(id, at) number
    }
    class ShipmentRow {
      id
      orderId
      carrier
      trackingNumber
      status
    }
    class DispatchScript
    class TrackingScript
    DispatchScript --> ShipmentGateway
    TrackingScript --> ShipmentGateway
    ShipmentGateway ..> ShipmentRow : returns
    ShipmentGateway --> Database
```

تستدعي النصوص طرق البوابة وتستقبل قيم `ShipmentRow`. والبوابة الصنف الوحيد الذي يعرف أسماء الجدول والأعمدة. وحين يتغير المخطط، تغيّر صنفًا واحدًا واختباراته.

## مثال

```typescript
// Minimal SQL client; pg, mysql2, or a query builder would provide the real one.
export interface SqlClient {
  query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[]; rowCount: number }>;
}

export type ShipmentStatus = "pending" | "in_transit" | "delivered" | "lost";

export interface ShipmentRow {
  id: string;
  orderId: string;
  carrier: string;
  trackingNumber: string | null;
  status: ShipmentStatus;
  shippedAt: Date | null;
  deliveredAt: Date | null;
}

const COLUMNS = `id, order_id AS "orderId", carrier, tracking_number AS "trackingNumber",
  status, shipped_at AS "shippedAt", delivered_at AS "deliveredAt"`;

export class ShipmentGateway {
  constructor(private readonly db: SqlClient) {}

  async findById(id: string): Promise<ShipmentRow | null> {
    const { rows } = await this.db.query<ShipmentRow>(`SELECT ${COLUMNS} FROM shipments WHERE id = $1`, [id]);
    return rows[0] ?? null;
  }

  async findByOrder(orderId: string): Promise<ShipmentRow[]> {
    const { rows } = await this.db.query<ShipmentRow>(
      `SELECT ${COLUMNS} FROM shipments WHERE order_id = $1 ORDER BY shipped_at NULLS LAST`,
      [orderId],
    );
    return rows;
  }

  async findOpenByCarrier(carrier: string, limit = 500): Promise<ShipmentRow[]> {
    const { rows } = await this.db.query<ShipmentRow>(
      `SELECT ${COLUMNS} FROM shipments
        WHERE carrier = $1 AND status IN ('pending', 'in_transit')
        ORDER BY shipped_at LIMIT $2`,
      [carrier, limit],
    );
    return rows;
  }

  async insert(row: Omit<ShipmentRow, "deliveredAt">): Promise<void> {
    await this.db.query(
      `INSERT INTO shipments (id, order_id, carrier, tracking_number, status, shipped_at)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [row.id, row.orderId, row.carrier, row.trackingNumber, row.status, row.shippedAt],
    );
  }

  async updateTracking(id: string, trackingNumber: string, shippedAt: Date): Promise<number> {
    const { rowCount } = await this.db.query(
      `UPDATE shipments SET tracking_number = $2, status = 'in_transit', shipped_at = $3
        WHERE id = $1 AND status = 'pending'`,
      [id, trackingNumber, shippedAt],
    );
    return rowCount;
  }

  /** Returns the number of rows changed, so callers can detect a lost race. */
  async markDelivered(id: string, deliveredAt: Date): Promise<number> {
    const { rowCount } = await this.db.query(
      `UPDATE shipments SET status = 'delivered', delivered_at = $2
        WHERE id = $1 AND status = 'in_transit'`,
      [id, deliveredAt],
    );
    return rowCount;
  }
}
```

نص معاملة يعالج تغذية التتبع لناقل يستخدم البوابة ولا يلمس SQL أبدًا:

```typescript
interface CarrierEvent { trackingNumber: string; shipmentId: string; type: "delivered" | "lost"; at: Date }

export async function applyCarrierEvents(
  shipments: ShipmentGateway,
  events: CarrierEvent[],
): Promise<{ applied: number; skipped: string[] }> {
  let applied = 0;
  const skipped: string[] = [];

  for (const event of events) {
    if (event.type !== "delivered") {
      skipped.push(event.shipmentId);
      continue;
    }
    const changed = await shipments.markDelivered(event.shipmentId, event.at);
    if (changed === 1) applied++;
    else skipped.push(event.shipmentId); // unknown id, or not in transit
  }
  return { applied, skipped };
}

// In tests, a fake gateway stands in for the database.
class FakeShipmentGateway extends ShipmentGateway {
  delivered = new Map<string, Date>();
  constructor(private readonly inTransit: Set<string>) {
    super({ query: async () => ({ rows: [], rowCount: 0 }) });
  }
  override async markDelivered(id: string, at: Date): Promise<number> {
    if (!this.inTransit.has(id)) return 0;
    this.inTransit.delete(id);
    this.delivered.set(id, at);
    return 1;
  }
}
```

تعيش الاستعلامات الثمانية لـ`shipments` كلها الآن في `ShipmentGateway`. وإعادة تسمية عمود تغيير في ملف واحد، وتستخدم كل عبارة معاملات مربوطة بدلًا من وصل السلاسل، ويستطيع مدير قاعدة البيانات قراءة الصنف ليرى أي الفهارس مهمة. وتعيد البوابة أعداد الصفوف من التحديثات حتى يلاحظ النص حين لم يطابق تحديث شرطي، وهذا حارس بسيط وفعّال ضد التغييرات المتزامنة.

## متى تستخدمه

- حين يكون منطق النطاق لديك مكتوبًا [نص المعاملة](../نص-المعاملة/) أو [وحدة الجدول](../وحدة-الجدول/) وتريد إخراج SQL منه.
- حين تفضّل كتابة SQL يدويًا (للأداء، أو الوضوح، أو ميزات خاصة بقاعدة البيانات) لكن تريده منظمًا.
- حين تعمل المنصة طبيعيًا مع مجموعات السجلات أو كائنات الصفوف العادية، فلا كائن نطاق للربط به.
- حين تحتاج إلى درز لاختبار منطق العمل دون قاعدة بيانات.
- حين تغلّف إجراءات مخزنة أو عروضًا وتريد كشف كل مجموعة عبر واجهة واحدة محددة الأنواع.

## متى لا تستخدمه

- حين يكون لديك [نموذج النطاق](../نموذج-النطاق/) غني. فـ[مُخطِّط البيانات](../مُخطِّط-البيانات/) أو [المستودع](../المستودع/) يناسب أكثر، لأن بوابة الجدول ستجبر خدماتك على ترجمة الصفوف إلى كائنات يدويًا في كل مكان.
- حين يكون منطقك طبيعيًا لكل صف وتريد كائنًا لكل سجل؛ ففكر في [بوابة بيانات الصف](../بوابة-بيانات-الصف/) أو [السجل النشط](../السجل-النشط/).
- حين يمنحك مخطِّط كائنات علائقي أو باني استعلامات مسبقًا استعلامات محددة الأنواع قابلة للتركيب، ويضيف تغليفه مجددًا طبقة بلا فائدة.
- حين تكون الاستعلامات في الغالب تقارير مخصصة عبر جداول كثيرة؛ فالبوابة لكل جدول الوحدة الخاطئة، و[كائن الاستعلام](../كائن-الاستعلام/) أو نموذج قراءة مخصص يناسب أكثر.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| كل SQL جدول في مكان واحد قابل للإيجاد والمراجعة | تعكس بنية الجدول، فلا تخفي المخطط عن المستدعين |
| بسيطة جدًا: لا بيانات وصفية للربط، ولا تتبع للهوية | يتعامل المستدعون مع صفوف، لا كائنات غنية بالسلوك |
| تعمل مع SQL مضبوط يدويًا وميزات خاصة بقاعدة البيانات | تتكاثر طرق البحث مع نمو تنويعات الاستعلام |
| سهلة التزييف في الاختبارات | الاستعلامات عبر الجداول لا تنتمي إلى أي بوابة منفردة |
| تناسب أساليب الشيفرة الإجرائية ومجموعات السجلات | لا تتبع مدمج للتغييرات ولا [وحدة العمل](../وحدة-العمل/) |

التوتر المحوري بين البساطة والتجريد. بوابة بيانات الجدول تقريبًا أرق طبقة مفيدة فوق قاعدة بيانات: تخفي SQL، لا البنية. وهذا بالضبط ما تحتاجه شيفرة نص المعاملة ووحدة الجدول، وبالضبط ما لا يحتاجه نموذج النطاق، لأن النطاق يريد كائنات لا صفوفًا. والضغط الآخر تمدد الطرق: يميل كل مرشح جديد إلى أن يصبح طريقة بحث جديدة. أبقِ طرق البحث مسمّاة بحالات استخدام حقيقية، وحين تنفجر التوليفات، اقبل كائن معايير صغيرًا بدلًا من إضافة `findByCarrierAndStatusAndDateRange`.

## ملاحظات التنفيذ

- **اربط المعاملات دائمًا.** استخدم [العبارات المجهزة](https://en.wikipedia.org/wiki/Prepared_statement) أو العناصر النائبة لبرنامج التشغيل. والبوابة المكان الطبيعي لفرض ذلك.
- **دع المستدعين يملكون المعاملات.** اقبل اتصالًا أو معاملة من المستدعي، أو استقبلها عند البناء لكل وحدة عمل، حتى تستطيع عدة بوابات المشاركة في معاملة واحدة.
- **أعد بيانات عادية.** صفوفًا كائناتٍ محددة الأنواع، أو مصفوفات، أو مجموعات سجلات. وتجنب إعادة أنواع خاصة ببرنامج التشغيل تسرّب مكتبة قاعدة البيانات.
- **اربط أسماء الأعمدة مرة واحدة.** استخدم أسماء أعمدة مستعارة أو دالة ربط صغيرة في البوابة حتى يرى المستدعون أسماء حقول متسقة.
- **أبلغ عن الصفوف المتأثرة.** إعادة الأعداد من التحديثات تتيح للمستدعين اكتشاف السباقات والصفوف المفقودة دون قراءة إضافية.
- **اختبر البوابة تكامليًا.** اختبر كل بوابة على محرك قاعدة بيانات حقيقي (كثيرًا في حاوية)، واستخدم المزيفات للمنطق فوقها.
- **جدول واحد، بتساهل.** يمكن للبوابة أيضًا تغليف عرض أو مجموعة إجراءات مخزنة، والاستعلام الذي يربط جدول بحث يعيش عادةً في بوابة الجدول الرئيسي الذي يخدمه.

## استخدامات معروفة

- نمط DAO من فهرس أنماط Core J2EE، المستخدم على نطاق واسع في تطبيقات Java مع JDBC.
- أصناف `JdbcTemplate` في Spring و`TableAdapter` في ADO.NET من Microsoft لبنات بناء شائعة لبوابات الجداول.
- تنظّم كثير من قواعد شيفرة Node.js المبنية على `pg`، أو Knex، أو Kysely استعلاماتها في وحدة واحدة لكل جدول، وهذا هو النمط.

## أنماط ذات صلة

- [بوابة بيانات الصف](../بوابة-بيانات-الصف/): كائن واحد لكل صف بدلًا من واحد لكل جدول.
- [السجل النشط](../السجل-النشط/): بوابة صف أضيف إليها منطق العمل.
- [مُخطِّط البيانات](../مُخطِّط-البيانات/): يربط كائنات نطاق غنية بالجداول؛ استخدمه مع نموذج نطاق.
- [المستودع](../المستودع/): واجهة شبيهة بالمجموعة فوق تجميعات النطاق، كثيرًا مبنية فوق المخطِّطات.
- [البوابة](../البوابة/): النمط العام الذي تتخصص فيه.
- [وحدة الجدول](../وحدة-الجدول/): شريكها الطبيعي، يستهلك مجموعات السجلات التي تعيدها البوابة.
- [نص المعاملة](../نص-المعاملة/): مستدعٍ شائع آخر.
- [مجموعة السجلات](../مجموعة-السجلات/): نوع إعادة نموذجي على منصات مجموعات السجلات.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002، الفصل 10، «Data Source Architectural Patterns». <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Table Data Gateway»، فهرس PoEAA. <https://martinfowler.com/eaaCatalog/tableDataGateway.html>
- Martin Fowler، «Gateway»، martinfowler.com، 2021. <https://martinfowler.com/articles/gateway-pattern.html>
- Deepak Alur وJohn Crupi وDan Malks، *Core J2EE Patterns: Best Practices and Design Strategies*، الطبعة الثانية، Prentice Hall، 2003. نمط Data Access Object.
- توثيق Spring Framework، «Using the JDBC Core Classes to Control Basic JDBC Processing and Error Handling». <https://docs.spring.io/spring-framework/reference/data-access/jdbc/core.html>
- OWASP، «SQL Injection Prevention Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html>
- ويكيبيديا، «Table data gateway». <https://en.wikipedia.org/wiki/Table_data_gateway>
- ويكيبيديا، «Data access object». <https://en.wikipedia.org/wiki/Data_access_object>
