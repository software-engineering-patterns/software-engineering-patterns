---
title: القفل المتفائل دون اتصال
slug: القفل-المتفائل-دون-اتصال
category: enterprise-application
kind: pattern
summary: اكشف التعديلات المتعارضة في معاملة عمل طويلة الأمد بالتحقق، وقت التثبيت، من أن البيانات لم تتغير منذ قرأتها، وتراجع إن تغيرت.
aliases:
  - القفل المتفائل دون اتصال
  - القفل المتفائل
  - التزامن المتفائل
  - فحص الإصدار
  - Optimistic Offline Lock
  - Optimistic Locking
  - Optimistic Concurrency
  - Version Check
tags:
  - concurrency
  - transactions
  - persistence
  - locking
related:
  - القفل-المتشائم-دون-اتصال
  - القفل-الخشن
  - القفل-الضمني
  - وحدة-العمل
  - الطلب-الشرطي
  - مُخطِّط-البيانات
  - النوع-الأعلى-للطبقة
  - مجموعة-السجلات
---
# القفل المتفائل دون اتصال

## ملخص

يتيح القفل المتفائل دون اتصال لمستخدمين كثيرين قراءة البيانات نفسها وتعديلها في آن واحد، ولا يلتقط التعارضات إلا حين يحاول أحدهم الحفظ. يحمل كل سجل رقم إصدار. وحين تثبّت جلسة، لا تحدّث السجل إلا إن كان الإصدار ما زال الذي قرأته أصلًا؛ وإن سبقتها جلسة أخرى، لا يطابق التحديث شيئًا وتُرفض تغييرات الجلسة. وهو الطريقة الافتراضية لمنع التحديثات الضائعة في تطبيقات الويب، حيث تمتد معاملة العمل عبر عدة طلبات ولا تستطيع معاملة قاعدة بيانات البقاء مفتوحة عبرها.

## أسماء أخرى

القفل المتفائل، والتزامن المتفائل، وفحص الإصدار. وعلى مستوى HTTP تظهر الفكرة نفسها طلباتٍ شرطية بـ`ETag` و`If-Match`.

## الغرض

منع التعارضات بين معاملات العمل المتزامنة التي تمتد عبر عدة معاملات نظام، بالتحقق عند التثبيت من أن لا جلسة أخرى غيّرت البيانات، مع السماح للجميع بالقراءة والتعديل بحرية في الأثناء.

## المشكلة

يفتح وكيلا دعم سجل العميل نفسه في أداة إدارة الساعة 10:00. تحدّث Alice عنوان الشحن لأن العميل انتقل. ويصلح Bob، العامل من تذكرة أقدم، خطأً مطبعيًا في اسم العميل. تحفظ Alice الساعة 10:03. ويحفظ Bob الساعة 10:05، ولأن نموذجه ما زال يحمل العنوان القديم، يكتب حفظه العنوان القديم عائدًا. فيضيع تغيير Alice، ولا يحصل أحد على خطأ، وتذهب شحنة الأسبوع القادم إلى المدينة الخاطئة.

هذه مشكلة [التحديث الضائع](https://en.wikipedia.org/wiki/Write%E2%80%93write_conflict)، ومعاملات قاعدة البيانات لا تمنعها هنا. يعمل كل حفظ في معاملته القصيرة، وهي صحيحة ومعزولة بشروطها. والمتاعب في معاملة العمل: «حمّل العميل، ودع إنسانًا يفكر بضع دقائق، واحفظ». تمتد عبر طلبي HTTP ومعاملتي قاعدة بيانات منفصلتين، بلا شيء يربطهما. وإبقاء معاملة قاعدة بيانات (وأقفالها) مفتوحة بينما يعدّل إنسان نموذجًا سيستنفد الاتصالات ويحجب المستخدمين الآخرين، فليس خيارًا.

ما تحتاجه طريقة لمعرفة، لحظة حفظ Bob، أن السجل الذي يوشك على الكتابة فوقه ليس السجل الذي كان ينظر إليه.

## السياق والقوى المؤثرة

- **تعيش معاملات العمل أطول من معاملات النظام.** يمتد تعديل المستخدم عبر طلبات، ودقائق، وأحيانًا ساعات؛ ويجب أن تبقى معاملات قاعدة البيانات قصيرة.
- **التعارضات نادرة عادةً.** يعدّل أغلب السجلات شخص واحد في كل مرة، فدفع ثمن الأقفال عند كل تعديل هدر.
- **التحديثات الضائعة غير مقبولة.** تجاهل تغيير زميل بصمت أسوأ من أي رسالة خطأ.
- **الحيوية مهمة.** ينبغي ألا يُحجب المستخدمون بقفل نسي أحد تحريره.
- **الإخفاق المتأخر مكلف.** إن لم يُكشف التعارض إلا وقت الحفظ، قد يفقد المستخدم عملًا قضى فيه وقتًا طويلًا.
- **القراءات المتسقة مهمة أيضًا.** قد يكون قرار قائم على عدة سجلات خاطئًا إن تغير أحدها تحته، حتى لو لم تكتبه أبدًا.

## الحل

امنح كل سجل قابل للقفل إصدارًا (العداد الصحيح الخيار الأمتن؛ ويعمل أيضًا طابع زمني لآخر تعديل أو تجزئة للمحتويات). وحين تحمّل جلسة سجلًا، تتذكر الإصدار الذي رأته. وحين تحفظ، تشغّل التحديث داخل معاملة قاعدة بيانات قصيرة بالإصدار في عبارة `WHERE` وتزيده في عبارة `SET`:

```sql
UPDATE customers SET name = $1, address = $2, version = version + 1
 WHERE id = $3 AND version = $4
```

إن كان عدد الصفوف 1، لم يغيّر أحد آخر السجل وينجح الحفظ. وإن كان 0، فإما غيّرته جلسة أخرى أو حُذف، ويجب أن تخفق معاملة العمل هذه: تراجع عن معاملة النظام وأخبر المستخدم. وتستخدم الحذوفات الفحص نفسه.

يجب أن يسافر الإصدار مع الجلسة بين الطلبات. ضعه في حقل نموذج مخفي، أو حقل في مورد الواجهة البرمجية، أو ترويسة `ETag` (انظر [الطلب الشرطي](../الطلب-الشرطي/))، أو احتفظ به في حالة جلسة على جانب الخادم.

للقراءات غير المتسقة، افحص إصدارات السجلات التي قرأتها ولم تغيّرها. ويقترح PoEAA لفاولر إما تضمينها في مجموعة التحديث (بزيادة إصدارها، وهذا ثقيل اليد) أو إعادة قراءة إصداراتها في معاملة التثبيت تحت مستوى عزل يضمن بقاءها ثابتة حتى التثبيت.

المشاركون:

- **السجل ذو الإصدار**: صف بعمود إصدار.
- **الجلسة**: معاملة العمل التي تتذكر الإصدار الذي قرأته.
- **المخطِّط أو المستودع**: يُصدر تحديثات وحذوفات مفحوصة الإصدار ويبلغ عن التعارضات.
- **معالج التعارض**: شيفرة التطبيق التي تحوّل فحصًا مخفقًا إلى استجابة مفيدة (إعادة تحميل، أو دمج، أو إعادة محاولة).

## البنية

```mermaid
sequenceDiagram
    participant A as Alice
    participant B as Bob
    participant S as Customer service
    participant DB as Database
    A->>S: GET /customers/42
    S->>DB: SELECT ... (version 7)
    S-->>A: customer, ETag "7"
    B->>S: GET /customers/42
    S-->>B: customer, ETag "7"
    A->>S: PUT /customers/42, If-Match "7"
    S->>DB: UPDATE ... WHERE id=42 AND version=7
    DB-->>S: 1 row (now version 8)
    S-->>A: 200 OK, ETag "8"
    B->>S: PUT /customers/42, If-Match "7"
    S->>DB: UPDATE ... WHERE id=42 AND version=7
    DB-->>S: 0 rows
    S-->>B: 412 Precondition Failed
```

يقرأ المستخدمان الإصدار 7. ويرفعه تحديث Alice إلى 8، فلا يجد تحديث Bob صفًا بالإصدار 7 ويخفق. ويعيد عميل Bob التحميل، ويُريه البيانات الحالية، ويتيح له إعادة تطبيق إصلاح الخطأ المطبعي فوق عنوان Alice الجديد.

## مثال

واجهة برمجية للعملاء تكشف الإصدار `ETag`، وتتطلب `If-Match` على التحديثات، وتفرض الفحص في المستودع. وتستخدم نوعي `Request` و`Response` القياسيين من Fetch API، فتعمل على Node.js 18+، وDeno، وBun، أو أي بيئة تشغيل حافة.

```typescript
// customer-repository.ts
export interface Db {
  query<R = unknown>(text: string, params?: unknown[]): Promise<{ rows: R[]; rowCount: number | null }>;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  shippingAddress: string;
  version: number;
}

export class ConcurrencyConflict extends Error {
  constructor(readonly entity: string, readonly id: string, readonly expectedVersion: number) {
    super(`${entity} ${id} was modified by another session (expected version ${expectedVersion})`);
  }
}

export class CustomerRepository {
  constructor(private readonly db: Db) {}

  async find(id: string): Promise<Customer | undefined> {
    const { rows } = await this.db.query<Customer>(
      `SELECT id, name, email, shipping_address AS "shippingAddress", version
         FROM customers WHERE id = $1`,
      [id],
    );
    return rows[0];
  }

  /** Saves the customer if, and only if, nobody changed it since `expectedVersion`. */
  async update(customer: Omit<Customer, "version">, expectedVersion: number): Promise<number> {
    const res = await this.db.query<{ version: number }>(
      `UPDATE customers
          SET name = $1, email = $2, shipping_address = $3, version = version + 1, updated_at = now()
        WHERE id = $4 AND version = $5
      RETURNING version`,
      [customer.name, customer.email, customer.shippingAddress, customer.id, expectedVersion],
    );
    if (res.rowCount !== 1) throw new ConcurrencyConflict("customer", customer.id, expectedVersion);
    return res.rows[0]!.version;
  }

  async remove(id: string, expectedVersion: number): Promise<void> {
    const res = await this.db.query("DELETE FROM customers WHERE id = $1 AND version = $2", [id, expectedVersion]);
    if (res.rowCount !== 1) throw new ConcurrencyConflict("customer", id, expectedVersion);
  }
}
```

تحمل طبقة HTTP الإصدار بين الطلبات:

```typescript
// customer-routes.ts
import { ConcurrencyConflict, CustomerRepository } from "./customer-repository.js";

const etag = (version: number) => `"${version}"`;
const parseEtag = (header: string | null): number | undefined => {
  const match = header?.match(/^"(\d+)"$/);
  return match ? Number(match[1]) : undefined;
};

export function customerRoutes(repo: CustomerRepository) {
  return {
    async get(id: string): Promise<Response> {
      const customer = await repo.find(id);
      if (!customer) return new Response(null, { status: 404 });
      const { version, ...body } = customer;
      return Response.json(body, { headers: { ETag: etag(version) } });
    },

    async put(id: string, req: Request): Promise<Response> {
      const expected = parseEtag(req.headers.get("If-Match"));
      if (expected === undefined) {
        // RFC 6585: require a precondition so clients cannot skip the check
        return new Response("If-Match header required", { status: 428 });
      }
      const input = (await req.json()) as { name: string; email: string; shippingAddress: string };
      try {
        const newVersion = await repo.update({ id, ...input }, expected);
        return new Response(null, { status: 204, headers: { ETag: etag(newVersion) } });
      } catch (err) {
        if (err instanceof ConcurrencyConflict) {
          const current = await repo.find(id);
          if (!current) return new Response(null, { status: 404 });
          const { version, ...body } = current;
          // Give the client the current state so it can show a merge view.
          return Response.json({ error: "conflict", current: body }, { status: 412, headers: { ETag: etag(version) } });
        }
        throw err;
      }
    },
  };
}
```

عميل يعالج التعارض بإعادة تطبيق الحقول التي لمسها المستخدم فعلًا فقط:

```typescript
// admin-client.ts
type Editable = { name: string; email: string; shippingAddress: string };

export async function saveCustomerEdits(
  baseUrl: string,
  id: string,
  original: Editable,
  edited: Editable,
  etag: string,
): Promise<"saved" | "needs-review"> {
  const changed = (Object.keys(edited) as (keyof Editable)[]).filter((k) => edited[k] !== original[k]);

  const put = (body: Editable, tag: string) =>
    fetch(`${baseUrl}/customers/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", "If-Match": tag },
      body: JSON.stringify(body),
    });

  const first = await put(edited, etag);
  if (first.ok) return "saved";
  if (first.status !== 412) throw new Error(`save failed: ${first.status}`);

  const { current } = (await first.json()) as { current: Editable };
  const theirChanges = (Object.keys(current) as (keyof Editable)[]).filter((k) => current[k] !== original[k]);
  if (changed.some((k) => theirChanges.includes(k))) return "needs-review"; // same field edited twice

  const merged = { ...current };
  for (const k of changed) merged[k] = edited[k];
  const second = await put(merged, first.headers.get("ETag")!);
  return second.ok ? "saved" : "needs-review";
}
```

في قصة وكيلَي الدعم، يخفق حفظ Bob بـ412، ويرى عميله أن Alice لم تغيّر إلا `shippingAddress` بينما لم يغيّر هو إلا `name`، فيعيد إرسال إصلاح اسمه فوق عنوانها. ولو عدّل كلاهما العنوان، لطلب العميل من Bob المراجعة.

## متى تستخدمه

- حين تمتد معاملات العمل عبر عدة طلبات أو وقت تفكير المستخدم، والتعارضات بين الجلسات غير شائعة.
- حين تحتاج منع التحديثات الضائعة دون حمل أقفال بين الطلبات.
- حين تُعدَّل البيانات عبر واجهات برمجية عديمة الحالة، حيث يتلاءم `ETag` أو حقل إصدار طبيعيًا.
- حين يمكن حل التعارضات برخص: بإعادة التحميل، أو الدمج، أو إعادة المحاولة تلقائيًا.
- حين تريد قفلًا لا يمكن أن يُترك معلقًا بعميل منهار أو تبويب متصفح مهجور.

## متى لا تستخدمه

- حين تكون التعارضات متكررة والعمل الضائع عند تثبيت مخفق مكلفًا (نموذج اكتتاب طويل، أو جدول معقد). فاستخدم [القفل المتشائم دون اتصال](../القفل-المتشائم-دون-اتصال/) حتى يعرف المستخدمون قبل أن يبدؤوا.
- حين يحدث التغيير كله داخل معاملة قاعدة بيانات قصيرة واحدة. فعزل قاعدة البيانات وأقفال الصفوف تعالجه مسبقًا.
- حين تكون العملية تحديثًا تبادليًا، مثل زيادة عداد أو الإلحاق بسجل. فـ`UPDATE ... SET stock = stock - 1` ذري يتجنب التعارضات كليًا.
- حين يجب فحص عدة سجلات معًا وحدةً واحدة؛ فتصبح الإصدارات لكل سجل مزعجة. فأضف [القفل الخشن](../القفل-الخشن/) على المجموعة.
- حين لا تستطيع تغيير المخطط أو الواجهة البرمجية لحمل إصدار، ولا حقل يتغير بموثوقية مع كل تحديث.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا أقفال محمولة بين الطلبات؛ ويستطيع الجميع القراءة والتعديل. | تُكشف التعارضات متأخرة، ربما بعد عمل كثير من المستخدم. |
| لا يمكن أن يتوقف توقفًا تامًا أو يترك أقفالًا قديمة خلفه. | يجب أن يتضمن كل تحديث وحذف فحص الإصدار، وإلا كان في الحماية ثغرات. |
| رخيص: عمود إضافي وعبارة `WHERE`. | تحتاج القراءات غير المتسقة جهدًا إضافيًا لكشفها. |
| يتلاءم مع HTTP عديم الحالة جيدًا عبر `ETag` و`If-Match`. | تحت التنافس الشديد، يخفق المستخدمون ويعيدون المحاولة مرارًا. |
| يتوسع مع القرّاء ومع عناقيد خوادم التطبيقات. | يجب تصميم تجربة المستخدم لحل التعارض (دمج، أو إعادة تحميل). |

التوتر المحوري بين الحيوية وكلفة الإخفاق. يُبقي القفل المتفائل النظام متاحًا كليًا ولا يجعل أحدًا ينتظر، بثمن إخبار أحدهم، بعد الحدث، أن عمله لا يمكن حفظه كما هو. وحين تكون التعارضات نادرة ورخيصة الحل، تكون تلك الصفقة ممتازة، ولهذا هو الافتراضي في أغلب أطر العمل. وحين تكون شائعة أو مؤلمة، يصبح الإخفاق المتأخر مشكلة قابلية استخدام، ويصبح «أحد آخر يعدّل هذا» الأبكر والأفظ في القفل المتشائم الإجابة الألطف.

## ملاحظات التنفيذ

- **فضّل الإصدارات الصحيحة.** قد تتصادم الطوابع الزمنية بدقة ساعة خشنة وتعتمد على اتفاق الساعات عبر الخوادم. والعداد دقيق.
- **افحص الحذوفات أيضًا.** قد يزيل حذف بلا فحص إصدار سجلًا حدّثه أحدهم للتو.
- **اجعل الفحص مستحيل النسيان.** ضعه في [النوع الأعلى للطبقة](../النوع-الأعلى-للطبقة/) للمخطِّطات، أو دع إطار العمل يفعله [القفل الضمني](../القفل-الضمني/). فالتحديثات المكتوبة يدويًا في أماكن مبعثرة حيث تعود التحديثات الضائعة.
- **أبقِ الإصدار مع البيانات التي رآها المستخدم.** لا تعِد قراءة الإصدار وقت الحفظ أبدًا؛ فذلك يُبطل الفحص كله.
- **سجّل من غيّره.** تخزين `modified_by` و`modified_at` يتيح لرسالة التعارض قول «غيّرت Alice هذا الساعة 10:03»، وهو ما يجده المستخدمون أسهل بكثير للتصرف بناءً عليه.
- **القراءات غير المتسقة.** إن اعتمد قرار على سجلات تقرؤها فقط (قائمة أسعار مستخدمة لتسعير طلب)، أعد فحص إصداراتها في معاملة التثبيت، أو امنح المجموعة إصدارًا مشتركًا واحدًا بـ[القفل الخشن](../القفل-الخشن/).
- **استخدم وحدة العمل.** تستطيع [وحدة العمل](../وحدة-العمل/) تشغيل كل فحص إصدار عند التثبيت وإخفاق معاملة العمل كلها ذريًا إن أخفق أيٌّ منها.
- **الاختبار.** اكتب اختبارًا يحمّل السجل نفسه مرتين، ويحفظ النسخة الأولى، ويؤكد أن حفظ الثانية يرفع تعارضًا. إنه أرخص اختبار ستكتبه يلتقط خطأ فقدان بيانات حقيقيًا.

## استخدامات معروفة

- Jakarta Persistence (JPA) وHibernate: تجعل سمة `@Version` كل تحديث وحذف مفحوص الإصدار وترفع `OptimisticLockException` عند التعارض.
- Entity Framework Core: ترمي رموز التزامن وإصدارات الصفوف `DbUpdateConcurrencyException` حين لا يؤثر تحديث في أي صفوف.
- Ruby on Rails: يشغّل عمود `lock_version` القفل المتفائل، رافعًا `ActiveRecord::StaleObjectError`.
- Kubernetes: لكل كائن `resourceVersion`، وتُرفض التحديثات بإصدار قديم بتعارض.
- Azure Cosmos DB وكثير من واجهات HTTP البرمجية: `ETag` مع `If-Match` للكتابات الشرطية.
- Amazon DynamoDB: الكتابات الشرطية، وتوصيف `@DynamoDBVersionAttribute` في مخطِّط Java.

## أنماط ذات صلة

- [القفل المتشائم دون اتصال](../القفل-المتشائم-دون-اتصال/): يمنع التعارضات مقدمًا بدلًا من كشفها عند التثبيت؛ استخدمه حيث التعارضات متكررة أو مكلفة.
- [القفل الخشن](../القفل-الخشن/): إصدار مشترك واحد لمجموعة من الكائنات المترابطة، فيكون فحص المجموعة فحصًا واحدًا.
- [القفل الضمني](../القفل-الضمني/): يتيح لإطار العمل تطبيق فحوص الإصدار تلقائيًا فلا يستطيع المطورون النسيان.
- [وحدة العمل](../وحدة-العمل/): المكان الطبيعي لتشغيل كل فحص إصدار عند التثبيت.
- [الطلب الشرطي](../الطلب-الشرطي/): شكل HTTP للفحص نفسه، باستخدام `ETag` و`If-Match`.
- [مُخطِّط البيانات](../مُخطِّط-البيانات/): حيث يعيش SQL مفحوص الإصدار عادةً.
- [النوع الأعلى للطبقة](../النوع-الأعلى-للطبقة/): أساس مشترك لحقل الإصدار والفحص.
- [مجموعة السجلات](../مجموعة-السجلات/): تحتفظ بالقيم الأصلية، التي تستطيع قيادة فحوص الإصدار عند الحفظ.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. الفصل 5، «Concurrency»، والفصل 16، «Offline Concurrency Patterns»، حيث يصف David Rice وفاولر القفل المتفائل دون اتصال. <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Optimistic Offline Lock»، Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/optimisticOfflineLock.html>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly Media، 2017. يناقش الفصل 7 التحديثات الضائعة والمقارنة والضبط.
- R. Fielding وM. Nottingham وJ. Reschke (محررون)، RFC 9110، «HTTP Semantics»، 2022، القسم 13، «Conditional Requests». <https://www.rfc-editor.org/rfc/rfc9110#name-conditional-requests>
- M. Nottingham وR. Fielding، RFC 6585، «Additional HTTP Status Codes»، 2012، الذي يعرّف 428 Precondition Required. <https://www.rfc-editor.org/rfc/rfc6585>
- Microsoft، «Handling Concurrency Conflicts»، توثيق Entity Framework Core. <https://learn.microsoft.com/en-us/ef/core/saving/concurrency>
- Ruby on Rails API، «ActiveRecord::Locking::Optimistic». <https://api.rubyonrails.org/classes/ActiveRecord/Locking/Optimistic.html>
- توثيق Kubernetes، «Kubernetes API Concepts»، عن إصدارات الموارد والتعارضات. <https://kubernetes.io/docs/reference/using-api/api-concepts/>
- H. T. Kung وJohn T. Robinson، «On Optimistic Methods for Concurrency Control»، *ACM Transactions on Database Systems* 6(2)، 1981. أصل التحكم المتفائل في التزامن.
- ويكيبيديا، «Optimistic concurrency control». <https://en.wikipedia.org/wiki/Optimistic_concurrency_control>
