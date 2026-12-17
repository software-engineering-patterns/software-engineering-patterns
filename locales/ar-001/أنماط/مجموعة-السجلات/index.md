---
title: مجموعة السجلات
slug: مجموعة-السجلات
category: enterprise-application
kind: pattern
summary: تمثيل في الذاكرة لبيانات جدولية يبدو كنتيجة استعلام SQL لكن يمكن تمريره، وتعديله، وكتابته عائدًا إلى قاعدة البيانات.
aliases:
  - مجموعة السجلات
  - مجموعة البيانات
  - مجموعة الصفوف
  - مجموعة النتائج المنفصلة
  - Record Set
  - Data Set
  - Row Set
  - Disconnected Result Set
tags:
  - persistence
  - data-access
  - tabular-data
  - databases
related:
  - وحدة-الجدول
  - بوابة-بيانات-الجدول
  - وحدة-العمل
  - كائن-نقل-البيانات
  - بوابة-بيانات-الصف
  - نص-المعاملة
  - نموذج-النطاق
  - القفل-المتفائل-دون-اتصال
---
# مجموعة السجلات

## ملخص

تحمل مجموعة السجلات صفوف نتيجة استعلام وأعمدتها في الذاكرة، منفصلة عن اتصال قاعدة البيانات الذي أنتجها. وتستطيع بقية التطبيق قراءتها، وترشيحها، وربطها بشبكة عرض، وتغيير القيم فيها، وإعادتها لتُحفظ، كل ذلك بواجهة تعكس شكل الجداول. إنها بنية البيانات التي تجعل [وحدة الجدول](../وحدة-الجدول/) عملية والتي بنت منصات مثل ADO.NET أدواتها حولها.

## أسماء أخرى

مجموعة البيانات (`DataSet` و`DataTable` في ADO.NET)، ومجموعة الصفوف (عائلة `javax.sql.RowSet` في Java)، و[recordset](https://en.wikipedia.org/wiki/Recordset) (ADO الكلاسيكي وMicrosoft Access)، ومجموعة النتائج المنفصلة.

## الغرض

منح التطبيق بنية جدولية تبدو تمامًا كما يعيده استعلام SQL، ومع ذلك تعيش مستقلة عن الاتصال، ويمكن التلاعب بها بشيفرة لا تعرف شيئًا عن SQL، وتتذكر ما تغير حتى يمكن كتابة التغييرات عائدة.

## المشكلة

تدير مكتبًا خلفيًا لطلبات الجملة. يفتح موظفو المبيعات الطلبات المفتوحة لعميل في شبكة عرض، ويعدّلون الكميات والخصومات على عدة بنود، ويحذفون واحدًا، ويضيفون آخر، ويضغطون حفظ. ويعيد منطق العمل بينهما حساب إجماليات البنود ويفحص حدود الائتمان. والبيانات جدولية طبيعيًا: تعرض الشاشة صفوفًا، وتخزّن قاعدة البيانات صفوفًا، وأغلب القواعد («اجمع المبالغ بعد الخصم لهذا العميل») موجهة بالمجموعات.

فإن بنيت هذا بـ[نموذج النطاق](../نموذج-النطاق/)، تكتب أصنافًا للطلبات والبنود، وتربطها بـ[مُخطِّط البيانات](../مُخطِّط-البيانات/)، وتحوّلها عائدة إلى صفوف لشبكة العرض. وهذه آليات كثيرة لمنطق هو في الغالب حساب على الأعمدة.

وإن قرأت بدلًا من ذلك الصفوف بمؤشر قاعدة بيانات خام، تصطدم بمشكلات أخرى. المؤشر مثل `ResultSet` أمامي فقط في JDBC مربوط باتصال مفتوح، فلا تستطيع حمله بينما يعدّل مستخدم لخمس دقائق. وهو للقراءة فقط أو قابل للتحديث بإحراج. ولا يتذكر أي الصفوف غيّرها المستخدم، فعند الحفظ إما تعيد كتابة كل صف أو تقارن يدويًا. ويجب أن يُكتب منطق العمل الذي يحسب الإجماليات مقابل أي واجهة برنامج تشغيل صادف أن استخدمتها.

تريد شيئًا بينهما: كائنًا بشكل جدول تستطيع ملأه من استعلام، وفصله، وإعطاءه لشبكة العرض ومنطق العمل، ولاحقًا تسويته مع قاعدة البيانات.

## السياق والقوى المؤثرة

- **المنطق جدولي.** عمليات المجموعات على الأعمدة طبيعية؛ ورسوم الكائنات تضيف القليل.
- **الاتصالات نادرة.** لا تستطيع حمل اتصال قاعدة بيانات طوال جلسة تعديل المستخدم.
- **تريد أدوات واجهة المستخدم جداول.** تستهلك شبكات العرض المربوطة بالبيانات، والتقارير، وجداول البيانات الصفوف والأعمدة مباشرة.
- **يجب تتبع التغييرات.** ينبغي ألا يُصدر الحفظ إلا الإدراجات، والتحديثات، والحذوفات التي حدثت فعلًا.
- **اقتران المخطط.** البنية التي تعكس الجداول تجعل كل مستدعٍ يعتمد على أسماء الأعمدة، فيتموج تغيير المخطط إلى الخارج.
- **تحديد الأنواع.** الوصول العام إلى الأعمدة بالسلاسل مرن ومعرض للخطأ؛ والأغلفة محددة الأنواع المولَّدة أكثر أمانًا وتحتاج أدوات.

## الحل

ابنِ (أو تبنَّ من منصتك) صنفًا يحمل مجموعة من الجداول، لكلٍّ مخطط أعمدة وقائمة صفوف. املأه من استعلام عبر [بوابة بيانات الجدول](../بوابة-بيانات-الجدول/)، ثم أغلق الاتصال. وتقرأ الشيفرة التي تعمل بالبيانات قيم الأعمدة وتكتبها عبر واجهة مجموعة السجلات. ويحتفظ كل صف بقيمه الأصلية وعلامة حالة (غير متغير، ومضاف، ومعدّل، ومحذوف)، فتعمل مجموعة السجلات [وحدة العمل](../وحدة-العمل/) صغيرة خاصة بها: حين تحفظ، تطلب البوابة التغييرات ولا تكتب إلا إياها.

يؤكد PoEAA لفاولر خاصيتين. أولًا، ينبغي أن تبدو مجموعة السجلات تمامًا كنتيجة استعلام، حتى تستهلكها الأدوات العامة (شبكات العرض، والتقارير، والتصدير) دون معرفة نطاقك. ثانيًا، ينبغي أن تكون سهلة الفصل عن مصدر البيانات والتلاعب في الذاكرة. ويميّز أيضًا بين واجهة ضمنية (`row["discount"]`) وواجهة صريحة (`row.discount`)، ويفضّل الوصول الصريح محدد الأنواع حيث تستطيع المنصة توليده.

المشاركون:

- **مجموعة السجلات**: الحاوية لجدول واحد أو أكثر، بمخطط وتتبع تغييرات.
- **الصف**: القيم الحالية، والقيم الأصلية، وعلامة حالة.
- **بوابة بيانات الجدول**: تشغّل الاستعلامات التي تملأ مجموعة السجلات وتطبّق تغييراتها عائدة.
- **وحدة الجدول** أو **نص المعاملة**: منطق العمل الذي يقرأ مجموعة السجلات ويعدّلها.
- **العرض**: شبكات العرض والنماذج المربوطة مباشرة بمجموعة السجلات.

## البنية

```mermaid
sequenceDiagram
    participant UI as Order grid
    participant TM as OrderLinesModule
    participant RS as Record Set
    participant GW as OrderLineGateway
    participant DB as Database
    UI->>GW: loadOpenLines(customerId)
    GW->>DB: SELECT ... FROM order_lines
    DB-->>GW: rows
    GW-->>RS: fill and disconnect
    UI->>RS: edit quantity, delete row, add row
    UI->>TM: recalculate(rs)
    TM->>RS: write line totals
    UI->>GW: save(rs)
    GW->>RS: getChanges()
    GW->>DB: INSERT / UPDATE / DELETE (only changed rows)
    GW->>RS: acceptChanges()
```

البوابة المشارك الوحيد الذي يلمس قاعدة البيانات. وبين التحميل والحفظ مجموعة السجلات كائن عادي في الذاكرة: تعدّله شبكة العرض، وتحسب عليه الوحدة، ولا أحد يحمل اتصالًا.

## مثال

مجموعة سجلات أدنى محددة الأنواع بتتبع تغييرات، وبوابة تملؤها وتحفظها، ووحدة جدول تطبّق قواعد الخصم. وعميل قاعدة البيانات أي برنامج تشغيل بطريقة `query(text, params)`، كما يوفر `pg`.

```typescript
// record-set.ts
export type RowState = "unchanged" | "added" | "modified" | "deleted";

export class Row<T extends object> {
  private current: T;
  private original: T | undefined;
  state: RowState;

  constructor(values: T, state: RowState = "unchanged") {
    this.current = { ...values };
    this.original = state === "added" ? undefined : { ...values };
    this.state = state;
  }

  get<K extends keyof T>(column: K): T[K] {
    return this.current[column];
  }

  set<K extends keyof T>(column: K, value: T[K]): void {
    if (this.state === "deleted") throw new Error("cannot edit a deleted row");
    if (this.current[column] === value) return;
    this.current = { ...this.current, [column]: value };
    if (this.state === "unchanged") this.state = "modified";
  }

  delete(): void {
    this.state = "deleted";
  }

  values(): Readonly<T> {
    return this.current;
  }

  originalValues(): Readonly<T> | undefined {
    return this.original;
  }

  accept(): void {
    this.original = { ...this.current };
    this.state = "unchanged";
  }
}

export class RecordSet<T extends object> {
  private rows: Row<T>[] = [];

  constructor(readonly tableName: string, readonly columns: readonly (keyof T & string)[]) {}

  static fill<T extends object>(table: string, columns: readonly (keyof T & string)[], data: T[]): RecordSet<T> {
    const rs = new RecordSet<T>(table, columns);
    rs.rows = data.map((d) => new Row(d));
    return rs;
  }

  add(values: T): Row<T> {
    const row = new Row(values, "added");
    this.rows.push(row);
    return row;
  }

  /** Rows a user or grid should see: everything not deleted. */
  visible(): Row<T>[] {
    return this.rows.filter((r) => r.state !== "deleted");
  }

  getChanges(): Row<T>[] {
    return this.rows.filter((r) => r.state !== "unchanged");
  }

  acceptChanges(): void {
    this.rows = this.rows.filter((r) => r.state !== "deleted");
    for (const r of this.rows) r.accept();
  }
}
```

تملأ البوابة مجموعة السجلات، ثم لا تكتب عائدًا إلا ما تغير. وتفحص التحديثات `version` الأصلي حتى يُكشف التعديل المتزامن بدلًا من الكتابة فوقه بصمت.

```typescript
// order-line-gateway.ts
import { RecordSet } from "./record-set.js";

export interface Db {
  query<R = unknown>(text: string, params?: unknown[]): Promise<{ rows: R[]; rowCount: number | null }>;
}

export interface OrderLine {
  id: string;
  orderId: string;
  sku: string;
  quantity: number;
  unitPriceCents: number;
  discountPct: number;
  lineTotalCents: number;
  version: number;
}

const COLUMNS = ["id", "orderId", "sku", "quantity", "unitPriceCents", "discountPct", "lineTotalCents", "version"] as const;

export class OrderLineGateway {
  constructor(private readonly db: Db) {}

  async loadOpenLines(customerId: string): Promise<RecordSet<OrderLine>> {
    const { rows } = await this.db.query<OrderLine>(
      `SELECT l.id, l.order_id AS "orderId", l.sku, l.quantity,
              l.unit_price_cents AS "unitPriceCents", l.discount_pct AS "discountPct",
              l.line_total_cents AS "lineTotalCents", l.version
         FROM order_lines l JOIN orders o ON o.id = l.order_id
        WHERE o.customer_id = $1 AND o.status = 'open'`,
      [customerId],
    );
    return RecordSet.fill("order_lines", COLUMNS, rows);
  }

  async save(rs: RecordSet<OrderLine>): Promise<void> {
    await this.db.query("BEGIN");
    try {
      for (const row of rs.getChanges()) {
        const v = row.values();
        if (row.state === "added") {
          await this.db.query(
            `INSERT INTO order_lines (id, order_id, sku, quantity, unit_price_cents, discount_pct, line_total_cents, version)
             VALUES ($1, $2, $3, $4, $5, $6, $7, 1)`,
            [v.id, v.orderId, v.sku, v.quantity, v.unitPriceCents, v.discountPct, v.lineTotalCents],
          );
        } else if (row.state === "modified") {
          const res = await this.db.query(
            `UPDATE order_lines SET quantity = $1, discount_pct = $2, line_total_cents = $3, version = version + 1
              WHERE id = $4 AND version = $5`,
            [v.quantity, v.discountPct, v.lineTotalCents, v.id, row.originalValues()!.version],
          );
          if (res.rowCount !== 1) throw new Error(`order line ${v.id} was changed by someone else`);
        } else if (row.state === "deleted" && row.originalValues()) {
          // rows added and deleted in the same session never reached the database
          await this.db.query("DELETE FROM order_lines WHERE id = $1 AND version = $2", [v.id, row.originalValues()!.version]);
        }
      }
      await this.db.query("COMMIT");
      rs.acceptChanges();
    } catch (err) {
      await this.db.query("ROLLBACK");
      throw err;
    }
  }
}
```

منطق العمل وحدة جدول تعمل على المجموعة كاملة دفعة واحدة:

```typescript
// order-lines-module.ts
import { RecordSet } from "./record-set.js";
import { OrderLine, OrderLineGateway } from "./order-line-gateway.js";

export class OrderLinesModule {
  constructor(private readonly lines: RecordSet<OrderLine>) {}

  /** Volume discount: 5% off any line of 100 units or more. */
  applyVolumeDiscounts(): void {
    for (const row of this.lines.visible()) {
      if (row.get("quantity") >= 100 && row.get("discountPct") < 5) row.set("discountPct", 5);
    }
  }

  recalculateTotals(): void {
    for (const row of this.lines.visible()) {
      const gross = row.get("quantity") * row.get("unitPriceCents");
      row.set("lineTotalCents", Math.round(gross * (1 - row.get("discountPct") / 100)));
    }
  }

  openBalanceCents(): number {
    return this.lines.visible().reduce((sum, r) => sum + r.get("lineTotalCents"), 0);
  }
}

// usage in an application service
export async function updateOpenOrders(
  gateway: OrderLineGateway,
  customerId: string,
  edits: { lineId: string; quantity: number }[],
  creditLimitCents: number,
): Promise<number> {
  const lines = await gateway.loadOpenLines(customerId); // connection released here
  for (const e of edits) {
    const row = lines.visible().find((r) => r.get("id") === e.lineId);
    if (row) row.set("quantity", e.quantity);
  }
  const module = new OrderLinesModule(lines);
  module.applyVolumeDiscounts();
  module.recalculateTotals();
  const balance = module.openBalanceCents();
  if (balance > creditLimitCents) throw new Error("edit would exceed the customer's credit limit");
  await gateway.save(lines); // only changed rows are written
  return balance;
}
```

يعطيك `get` و`set` محددا الأنواع الواجهة الصريحة لدى فاولر: اسم العمود المكتوب خطأً خطأ ترجمة، لا `undefined` وقت التشغيل.

## متى تستخدمه

- حين يكون منطق عملك منظمًا [وحدة الجدول](../وحدة-الجدول/) أو [نص المعاملة](../نص-المعاملة/) ويعمل في الغالب على مجموعات من الصفوف.
- حين يكون لمنصتك دعم قوي لمجموعات السجلات (ADO.NET، وDelphi، و`RowSet` في Java) وعناصر واجهة مدركة للبيانات ترتبط بها.
- حين يعدّل المستخدمون بيانات جدولية في شبكات عرض ويحفظون دفعات، وتريد ألا تُكتب إلا التغييرات الحقيقية.
- حين تحتاج حاوية عامة بشكل المخطط لنقل نتائج الاستعلامات بين الطبقات أو إلى أدوات التقارير والتصدير.
- حين يجب أن تحرر اتصال قاعدة البيانات بينما تُعرض البيانات أو تُعدَّل.

## متى لا تستخدمه

- حين يكون منطق النطاق غنيًا، بسلوك ينتمي إلى الكيانات وثوابت تمتد عبر رسوم الكائنات. فاستخدم [نموذج النطاق](../نموذج-النطاق/) مع [مُخطِّط البيانات](../مُخطِّط-البيانات/).
- حين يكون لكل صف سلوك ذو معنى خاص به والمنطق بسيط: يُبقي [السجل النشط](../السجل-النشط/) أو [بوابة بيانات الصف](../بوابة-بيانات-الصف/) الشيفرة بجانب البيانات.
- حين ترسل البيانات عبر حد خدمة إلى عملاء لا تتحكم فيهم. فـ[كائن نقل البيانات](../كائن-نقل-البيانات/) مصمم لغرضه يعطي عقدًا مستقرًا؛ ومجموعة السجلات تسرّب مخطط جداولك.
- حين لا تحتاج إلا بث نتيجة كبيرة مرة واحدة. فالمؤشر الأمامي فقط يستخدم ذاكرة أقل بكثير من تجسيد كل صف.
- حين لا يكون للغتك وأدواتك دعم جيد لمجموعات السجلات وستكتب تتبع التغييرات بنفسك لشاشة واحدة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تعكس قاعدة البيانات، فيكون الربط تافهًا. | تقرن كل مستخدم لمجموعة السجلات بمخطط الجدول. |
| تعمل دون اتصال: لا اتصال محمول أثناء التعديلات. | تحمل النتيجة كاملة في الذاكرة. |
| يحفظ تتبع التغييرات المدمج ما تغير فقط. | الوصول العام المفهرس بالسلاسل سهل الخطأ دون أغلفة محددة الأنواع. |
| تستهلكها الأدوات العامة (شبكات العرض، والتقارير، والتصدير) مباشرة. | ليس للسلوك مكان طبيعي يعيش فيه على الصفوف، فينتشر المنطق عبر الوحدات. |
| تقترن طبيعيًا بمنطق وحدة الجدول الموجه بالمجموعات. | ملاءمة ضعيفة صيغةَ سلك عامة بين الخدمات. |

التوتر المحوري الراحة مقابل الاقتران. مجموعة السجلات مريحة بالضبط لأنها شكل قاعدة البيانات في الذاكرة: بلا ربط، وأدوات غنية، وتتبع تغييرات مجانًا. والخاصية نفسها تعني أن عرضك، ومنطقك، وأحيانًا تكاملاتك كلها تعرف أسماء الأعمدة. وهذه صفقة جيدة لتطبيق مكتب خلفي شاشاته هي الجداول؛ وصفقة سيئة لنطاق ينبغي أن يتطور فيه النموذج والمخطط باستقلال.

## ملاحظات التنفيذ

- **فضّل الواجهات الصريحة.** تلتقط مجموعات البيانات محددة الأنواع في ADO.NET و`Row<T>` العام أعلاه أخطاء الأعمدة وقت الترجمة. والوصول الضمني المفهرس بالسلاسل مقبول فقط للأدوات العامة.
- **احتفظ بالقيم الأصلية.** تتيح للبوابة بناء عبارات `WHERE` دقيقة لفحوص [القفل المتفائل دون اتصال](../القفل-المتفائل-دون-اتصال/) وتتيح لك إظهار «قيمتك مقابل قيمتهم» للمستخدمين عند التعارض.
- **الترتيب مهم عند الحفظ.** مع عدة جداول مترابطة في مجموعة سجلات واحدة، أدرج الآباء قبل الأبناء واحذف الأبناء قبل الآباء، تمامًا كما تفعل [وحدة العمل](../وحدة-العمل/).
- **حدّ الحجم.** قسّم النتائج إلى صفحات أو قيّد الاستعلامات؛ فمجموعة سجلات تحمّل 200,000 صف لشبكة عرض ستستنفد الذاكرة قبل أن يمرر المستخدم بكثير.
- **افصل الملء عن المنطق.** تملك البوابة SQL؛ وتملك الوحدات القواعد. فإن بدأت شيفرة العمل تبني استعلامات مقابل مجموعة السجلات، فهي تتحول إلى بوابة.
- **اختبر ببيانات حرفية.** لأن مجموعة السجلات بيانات عادية، تستطيع الاختبارات إنشاء واحدة بـ`RecordSet.fill` ومصفوفة صفوف، دون قاعدة بيانات.

## استخدامات معروفة

- `DataSet`، و`DataTable`، و`DataRow` في ADO.NET، مع `RowState`، و`GetChanges`، و`AcceptChanges`، المحدّثة عبر `DataAdapter`.
- `javax.sql.rowset.CachedRowSet` في Java، مجموعة صفوف منفصلة، قابلة للتمرير، وقابلة للتحديث تستطيع مزامنة التغييرات عائدة إلى مصدر بياناتها.
- كائنات `Recordset` في ADO الكلاسيكي في تطبيقات Visual Basic وActive Server Pages، بما فيها مجموعات السجلات المنفصلة بتحديثات دفعية.
- `TClientDataSet` في Delphi (ولاحقًا مجموعات بيانات FireDAC)، العمود الفقري لكثير من تطبيقات سطح المكتب المدركة للبيانات.

## أنماط ذات صلة

- [وحدة الجدول](../وحدة-الجدول/): أسلوب منطق العمل الذي صُممت مجموعة السجلات لخدمته.
- [بوابة بيانات الجدول](../بوابة-بيانات-الجدول/): تملأ مجموعات السجلات من الاستعلامات وتطبّق تغييراتها.
- [وحدة العمل](../وحدة-العمل/): دور تتبع التغييرات الذي تؤديه مجموعة السجلات لصفوفها.
- [كائن نقل البيانات](../كائن-نقل-البيانات/): تستطيع مجموعة السجلات العمل كائن نقل بيانات عامًا؛ والكائن المخصص أكثر أمانًا عبر حدود الخدمات.
- [بوابة بيانات الصف](../بوابة-بيانات-الصف/): كائن واحد لكل صف بدلًا من بنية واحدة للنتيجة كاملة.
- [نص المعاملة](../نص-المعاملة/): أسلوب إجرائي آخر يعمل كثيرًا مباشرة على مجموعات السجلات.
- [نموذج النطاق](../نموذج-النطاق/): البديل حين يكون المنطق أغنى من أن تحمله الجداول.
- [القفل المتفائل دون اتصال](../القفل-المتفائل-دون-اتصال/): يستخدم القيم الأصلية لمجموعة السجلات لكشف التعديلات المتعارضة.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. يصف الفصل 18، «Base Patterns»، مجموعة السجلات؛ ويعرضها الفصل 9 مع وحدة الجدول. <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Record Set»، Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/recordSet.html>
- Microsoft، «DataSets, DataTables, and DataViews»، توثيق ADO.NET. <https://learn.microsoft.com/en-us/dotnet/framework/data/adonet/dataset-datatable-dataview/>
- Microsoft، «DataSet Class»، مرجع .NET API. <https://learn.microsoft.com/en-us/dotnet/api/system.data.dataset>
- Oracle، «CachedRowSet»، توثيق Java Platform SE 8 API. <https://docs.oracle.com/javase/8/docs/api/javax/sql/rowset/CachedRowSet.html>
- Oracle، «ResultSet»، توثيق Java Platform SE 8 API. <https://docs.oracle.com/javase/8/docs/api/java/sql/ResultSet.html>
- ويكيبيديا، «Recordset». <https://en.wikipedia.org/wiki/Recordset>
- ويكيبيديا، «ADO.NET». <https://en.wikipedia.org/wiki/ADO.NET>
