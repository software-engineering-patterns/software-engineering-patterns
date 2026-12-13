---
title: مفتاح عدم التكرار
slug: مفتاح-عدم-التكرار
category: resilience
kind: pattern
summary: يرفق العميل مفتاحًا فريدًا بكل طلب منطقي حتى يستطيع الخادم التعرف على إعادة المحاولة وإرجاع النتيجة الأصلية بدلًا من تنفيذ العملية مرتين.
aliases:
  - مفتاح عدم التكرار
  - مفتاح التساوي في القوى
  - الطلب متساوي القوى
  - مفتاح إزالة تكرار الطلبات
  - Idempotency Key
  - Idempotent Request
  - Request Deduplication Key
tags:
  - idempotence
  - retries
  - http-api
  - distributed-systems
  - payments
related:
  - إعادة-المحاولة
  - المستقبِل-متساوي-القوى
  - التراجع-الأسي-مع-الارتعاش
  - المهلة
  - معرّف-الارتباط
  - صندوق-الصادر-المعاملاتي
  - قاطع-الدائرة
  - عاصفة-إعادة-المحاولة
---
# مفتاح عدم التكرار

## ملخص

مفتاح عدم التكرار قيمة فريدة يولّدها العميل مرة واحدة لكل عملية منطقية ويرسلها مع كل محاولة لتلك العملية، عادةً في ترويسة HTTP باسم `Idempotency-Key`. ويتذكر الخادم كل مفتاح مع نتيجة المحاولة الأولى، وحين يصل المفتاح نفسه مجددًا يعيد تشغيل تلك النتيجة بدلًا من تحصيل البطاقة، أو إنشاء الطلب، أو إرسال البريد مرة ثانية. ويحوّل النمط عملية غير آمنة وغير متساوية القوى إلى عملية يستطيع العملاء إعادة محاولتها بحرية.

## أسماء أخرى

الطلب متساوي القوى (Idempotent Request)، ومفتاح إزالة تكرار الطلبات (Request Deduplication Key). وتسمي بعض الواجهات البرمجية القيمة «معرّف الطلب» أو «رمز العميل» (مثلًا، المعامل `ClientToken` في عدة واجهات برمجية من AWS)، وإن كان «معرّف الطلب» مستخدمًا على نطاق واسع أيضًا للتتبع، وهي وظيفة مختلفة.

## الغرض

جعل إعادة محاولة العميل لطلب يغيّر الحالة آمنة بعد إخفاق ملتبس، بتمكين الخادم من كشف تكرارات عملية منطقية والإجابة عنها بنتيجة العملية التي حدثت أصلًا.

## المشكلة

يرسل تطبيقك الجوال `POST /payments` لتحصيل 42.00 دولارًا من عميل. يصل الطلب الخادم، فيحصّل الخادم البطاقة عبر مزوّد الدفع، ويكتب صف الدفع، ويبدأ بإرسال استجابة `201 Created`. وفي تلك اللحظة يدخل الهاتف نفقًا. فينقطع الاتصال، ويرى التطبيق خطأ شبكة.

ماذا ينبغي أن يفعل التطبيق؟ لا يستطيع معرفة أي من ثلاثة أشياء حدث:

1. لم يصل الطلب الخادم أبدًا. إعادة المحاولة صحيحة.
2. أخفق الخادم في المنتصف. قد تكون إعادة المحاولة صحيحة أو لا.
3. نجح الخادم وضاعت الاستجابة فقط. إعادة المحاولة تحصّل من العميل مرتين.

هذا هو الالتباس الجوهري لأي استدعاء بعيد، الذي اشتهر بـ[مشكلة الجنرالين](https://en.wikipedia.org/wiki/Two_Generals%27_Problem): المرسل الذي لا يرى إقرارًا لا يستطيع معرفة إن كان الإجراء قد نفذ. و`GET` أو `PUT` تعيّن قيمة [متساويا القوى](https://en.wikipedia.org/wiki/Idempotence)، فتكرارهما غير مؤذٍ. أما `POST` التي تنشئ دفعة فليست كذلك. وبلا مساعدة من الخادم، يعلق العميل بين «ربما لا يُحصَّل من العميل أبدًا» و«ربما يُحصَّل مرتين»، وتتبع تذاكر الدعم في الحالتين.

وتظهر المشكلة نفسها بلا أي مستخدم: يعيد موازن حمل محاولة طلب أعلى بعد انتهاء مهلة، أو يعيد مشغّل مهام تنفيذ مهمة بعد انهيار عامل، أو تطلق سياسة [إعادة المحاولة](../إعادة-المحاولة/) في شبكة خدمات محاولة ثانية تتداخل مع أولى بطيئة.

## السياق والقوى المؤثرة

- **تفقد الشبكات الاستجابات، لا الطلبات فقط.** تترك المهل والاتصالات المنقطعة العميل غير متأكد من النتيجة.
- **إعادات المحاولة أساسية للموثوقية.** الأعطال العابرة شائعة، ورفض إعادة المحاولة يجعل النظام هشًا.
- **بعض العمليات يجب أن تحدث مرة واحدة على الأكثر.** تحصيل المال، وشحن البضائع، وإصدار الاستردادات، وإرسال الإشعارات خاطئة بوضوح حين تتكرر.
- **مفاتيح إزالة التكرار الطبيعية نادرة.** دفعتان متطابقتان بـ42.00 دولارًا من العميل نفسه بفارق دقيقة قد تكونان مشروعتين، فلا يستطيع الخادم إزالة التكرار بالحمولة وحدها.
- **يجب أن يخزّن الخادم شيئًا.** تذكّر النتائج يكلف تخزينًا ويضيف كتابة على المسار الساخن.
- **التزامن حقيقي.** قد تصل إعادة محاولة بينما المحاولة الأولى لا تزال جارية، ففحص «هل رأيت هذا؟» البسيط لا يكفي.
- **الآثار الجانبية ليست محلية دائمًا.** إن استدعت العملية طرفًا ثالثًا، لا تستطيع معاملة قاعدة بيانات الخادم تغطيتها.

## الحل

انقل معرفة «هل هذه العملية نفسها؟» إلى الطرف الوحيد الذي يملكها: العميل. يولّد العميل مفتاحًا، عادةً [UUID](https://en.wikipedia.org/wiki/Universally_unique_identifier) عشوائيًا، حين يقرر المستخدم الدفع، ويعيد استخدام ذلك المفتاح بالضبط لكل إعادة محاولة لتلك الدفعة. ويحتفظ الخادم بجدول مفاتيح. ومع كل طلب يفعل ما يلي:

1. **ابحث عن المفتاح** ضمن نطاق المستدعي (مثلًا، لكل حساب أو لكل بيانات اعتماد واجهة برمجية، فلا يتصادم مستأجران).
2. **إن كان المفتاح جديدًا**، سجّله «قيد التنفيذ» مع بصمة للطلب (الطريقة، والمسار، وتجزئة الجسم)، ونفّذ العملية، ثم خزّن الاستجابة وعلّم المفتاح «مكتملًا».
3. **إن كان المفتاح موجودًا ومكتملًا**، تحقق من تطابق البصمة وأرجع الاستجابة المخزنة دون تشغيل العملية مجددًا.
4. **إن كان المفتاح موجودًا ولا يزال قيد التنفيذ**، ارفض التكرار بخطأ تعارض حتى يتراجع العميل ويحاول لاحقًا.
5. **إن كان المفتاح موجودًا ببصمة مختلفة**، ارفض الطلب: أعاد العميل استخدام مفتاح لعملية مختلفة، وهذه علة.
6. **أنهِ المفاتيح** بعد نافذة احتفاظ طويلة بما يكفي لتغطية كل إعادة محاولة واقعية (كثيرًا 24 ساعة).

المشاركون:

- **العميل**: يولّد المفتاح مرة واحدة لكل عملية منطقية ويعيد إرساله مع إعادات المحاولة.
- **مخزن عدم التكرار**: جدول دائم للمفاتيح، والبصمات، والحالات، والاستجابات المسجلة، بقيد تفرد على المفتاح المحصور.
- **المعالج متساوي القوى**: يغلّف عملية العمل، ويستشير المخزن، وإما ينفذ أو يعيد التشغيل.
- **عملية العمل**: العمل غير متساوي القوى نفسه، مثل تحصيل بطاقة.
- **الخدمات اللاحقة**: تقبل مثاليًا مفتاح عدم تكرار أيضًا، فيستطيع الخادم تمرير مفتاحه حين يعيد محاولتها.

توحّد مسودة الإنترنت لمجموعة عمل HTTPAPI في IETF، «The Idempotency-Key HTTP Header Field»، اسم الترويسة وتقترح رموز حالة: `400 Bad Request` حين يكون المفتاح المطلوب مفقودًا، و`409 Conflict` حين يكون طلب بالمفتاح نفسه لا يزال قيد المعالجة، و`422 Unprocessable Content` حين يُعاد استخدام مفتاح بحمولة مختلفة.

## البنية

```mermaid
sequenceDiagram
    participant C as Client
    participant H as Idempotent handler
    participant S as Idempotency store
    participant P as Payment provider
    C->>H: POST /payments (Idempotency-Key: k1)
    H->>S: insert k1 as in-progress (unique)
    S-->>H: inserted
    H->>P: charge (idempotency key k1)
    P-->>H: charge ch_123
    H->>S: save response for k1, mark completed
    H--xC: 201 Created (response lost)
    C->>H: retry POST /payments (Idempotency-Key: k1)
    H->>S: insert k1 as in-progress
    S-->>H: already exists, completed
    H-->>C: 201 Created (replayed, same body)
```

تطالب المحاولة الأولى بالمفتاح ذريًا، وتؤدي العمل، وتسجل النتيجة. وتضيع الاستجابة في طريق العودة. وتحمل إعادة المحاولة المفتاح نفسه، فتجد السجل المكتمل، وتحصل على الاستجابة المطابقة، فلا يستطيع العميل معرفة (ولا يحتاج أن يعرف) إن كان قد رأى الإجابة الأولى أو إعادة تشغيل. ويمرر المعالج المفتاح أيضًا إلى مزوّد الدفع، فإن أعاد المعالج نفسه محاولة استدعاء المزوّد، يزيل المزوّد التكرار أيضًا.

## مثال

جانب الخادم أدناه مستقل عن الأطر: واجهة `IdempotencyStore`، ومخطط تنفيذ بنكهة PostgreSQL، ومغلّف `withIdempotency` حول عملية العمل.

```typescript
import { createHash } from "node:crypto";

type RecordState = "in_progress" | "completed";

interface StoredResponse {
  status: number;
  body: unknown;
}

interface IdempotencyRecord {
  scope: string;          // for example the API account id
  key: string;
  fingerprint: string;
  state: RecordState;
  response?: StoredResponse;
  lockedUntil: number;    // epoch ms; lets a crashed attempt be taken over
}

interface IdempotencyStore {
  /** Inserts a new in-progress record, or returns the existing one. Must be atomic. */
  claim(record: IdempotencyRecord): Promise<{ claimed: true } | { claimed: false; existing: IdempotencyRecord }>;
  /** Takes over an in-progress record whose lock has expired. Returns false if someone else won. */
  reclaim(scope: string, key: string, expectedLockedUntil: number, newLockedUntil: number): Promise<boolean>;
  complete(scope: string, key: string, response: StoredResponse): Promise<void>;
  release(scope: string, key: string): Promise<void>;
}

export class IdempotencyError extends Error {
  constructor(public readonly status: 400 | 409 | 422, message: string) {
    super(message);
    this.name = "IdempotencyError";
  }
}

export interface IncomingRequest {
  method: string;
  path: string;
  scope: string;
  idempotencyKey: string | undefined;
  body: unknown;
}

const LOCK_MS = 30_000;

function fingerprint(req: IncomingRequest): string {
  return createHash("sha256")
    .update(`${req.method} ${req.path}\n${JSON.stringify(req.body)}`)
    .digest("hex");
}

export async function withIdempotency(
  store: IdempotencyStore,
  req: IncomingRequest,
  operation: (key: string) => Promise<StoredResponse>,
  now: () => number = Date.now,
): Promise<StoredResponse & { replayed: boolean }> {
  const key = req.idempotencyKey?.trim();
  if (!key || key.length > 255) {
    throw new IdempotencyError(400, "A valid Idempotency-Key header is required");
  }

  const fp = fingerprint(req);
  const lockedUntil = now() + LOCK_MS;
  const result = await store.claim({ scope: req.scope, key, fingerprint: fp, state: "in_progress", lockedUntil });

  if (!result.claimed) {
    const existing = result.existing;
    if (existing.fingerprint !== fp) {
      throw new IdempotencyError(422, "Idempotency-Key was already used with a different request");
    }
    if (existing.state === "completed" && existing.response) {
      return { ...existing.response, replayed: true };
    }
    const stale = existing.lockedUntil < now();
    if (!stale || !(await store.reclaim(req.scope, key, existing.lockedUntil, lockedUntil))) {
      throw new IdempotencyError(409, "A request with this Idempotency-Key is still in progress");
    }
  }

  try {
    const response = await operation(key);
    // Record 2xx and deterministic 4xx outcomes; retrying those would give the same answer.
    if (response.status < 500) {
      await store.complete(req.scope, key, response);
    } else {
      await store.release(req.scope, key);
    }
    return { ...response, replayed: false };
  } catch (error) {
    await store.release(req.scope, key); // unexpected failure: let the client retry
    throw error;
  }
}
```

تعتمد `claim` في المخزن على قيد تفرد، فلا تستطيع محاولتان متزامنتان الفوز معًا. ومع PostgreSQL يمكن أن تكون عبارة واحدة:

```typescript
interface Db {
  query<T>(sql: string, params: unknown[]): Promise<{ rows: T[] }>;
}

export class PostgresIdempotencyStore implements IdempotencyStore {
  constructor(private readonly db: Db) {}

  async claim(r: IdempotencyRecord) {
    const inserted = await this.db.query<{ key: string }>(
      `INSERT INTO idempotency_keys (scope, key, fingerprint, state, locked_until, created_at)
       VALUES ($1, $2, $3, 'in_progress', to_timestamp($4 / 1000.0), now())
       ON CONFLICT (scope, key) DO NOTHING
       RETURNING key`,
      [r.scope, r.key, r.fingerprint, r.lockedUntil],
    );
    if (inserted.rows.length === 1) return { claimed: true as const };

    const { rows } = await this.db.query<IdempotencyRecord>(
      `SELECT scope, key, fingerprint, state, response,
              (extract(epoch FROM locked_until) * 1000)::bigint AS "lockedUntil"
       FROM idempotency_keys WHERE scope = $1 AND key = $2`,
      [r.scope, r.key],
    );
    return { claimed: false as const, existing: rows[0]! };
  }

  async reclaim(scope: string, key: string, expected: number, next: number) {
    const { rows } = await this.db.query(
      `UPDATE idempotency_keys SET locked_until = to_timestamp($4 / 1000.0)
       WHERE scope = $1 AND key = $2 AND state = 'in_progress'
         AND (extract(epoch FROM locked_until) * 1000)::bigint = $3
       RETURNING key`,
      [scope, key, expected, next],
    );
    return rows.length === 1;
  }

  async complete(scope: string, key: string, response: StoredResponse) {
    await this.db.query(
      `UPDATE idempotency_keys SET state = 'completed', response = $3 WHERE scope = $1 AND key = $2`,
      [scope, key, JSON.stringify(response)],
    );
  }

  async release(scope: string, key: string) {
    await this.db.query(
      `DELETE FROM idempotency_keys WHERE scope = $1 AND key = $2 AND state = 'in_progress'`,
      [scope, key],
    );
  }
}
```

هذه نقطة نهاية الدفع باستخدام المغلّف. لاحظ أنها تمرر مفتاحها إلى المزوّد، فيُزال تكرار التحصيل الخارجي أيضًا.

```typescript
interface PaymentRequest { orderId: string; amountCents: number; currency: string }

declare const store: IdempotencyStore;
declare const provider: {
  charge(p: PaymentRequest, opts: { idempotencyKey: string }): Promise<{ id: string }>;
};
declare const payments: { insert(orderId: string, chargeId: string): Promise<{ paymentId: string }> };

export async function handleCreatePayment(req: IncomingRequest): Promise<StoredResponse> {
  try {
    const result = await withIdempotency(store, req, async (key) => {
      const body = req.body as PaymentRequest;
      if (!Number.isInteger(body.amountCents) || body.amountCents <= 0) {
        return { status: 422, body: { error: "amountCents must be a positive integer" } };
      }
      const charge = await provider.charge(body, { idempotencyKey: `${req.scope}:${key}` });
      const { paymentId } = await payments.insert(body.orderId, charge.id);
      return { status: 201, body: { paymentId, chargeId: charge.id } };
    });
    return { status: result.status, body: result.body };
  } catch (error) {
    if (error instanceof IdempotencyError) return { status: error.status, body: { error: error.message } };
    throw error;
  }
}
```

وجانب العميل، حيث يبدأ النمط. يُنشأ المفتاح مرة واحدة، خارج حلقة إعادة المحاولة:

```typescript
export async function payForOrder(orderId: string, amountCents: number): Promise<{ paymentId: string }> {
  const idempotencyKey = crypto.randomUUID(); // one key per logical payment
  const body = JSON.stringify({ orderId, amountCents, currency: "USD" });

  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch("https://api.example.com/payments", {
        method: "POST",
        headers: { "content-type": "application/json", "idempotency-key": idempotencyKey },
        body,
        signal: AbortSignal.timeout(5_000),
      });
      if (res.status === 201) return (await res.json()) as { paymentId: string };
      if (res.status !== 409 && res.status < 500) throw new Error(`Payment rejected: ${res.status}`);
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("Payment rejected")) throw error;
      // network error or timeout: outcome unknown, so retrying with the same key is safe
    }
    if (attempt === 5) throw new Error("Payment outcome unknown after 5 attempts");
    const delay = Math.random() * Math.min(8_000, 250 * 2 ** attempt);
    await new Promise((resolve) => setTimeout(resolve, delay));
  }
}
```

بضع تفاصيل مهمة. يُولَّد المفتاح قبل الحلقة، لا داخلها أبدًا؛ فتوليد مفتاح جديد لكل محاولة يُفشل النمط كله بصمت. وتُعامل استجابة 409 على أنها «حاول لاحقًا»، لأن المحاولة الأولى لا تزال جارية. ويستخدم التأخير [التراجع الأسي مع الارتعاش](../التراجع-الأسي-مع-الارتعاش/) حتى لا يتزامن عملاء كثيرون يتعافون معًا. ونتائج 5xx على جانب الخادم تحرر المفتاح، فتنفذ المحاولة التالية العملية مجددًا فعلًا.

## متى تستخدمه

- حين تكشف واجهة برمجية عامة أو داخلية عمليات غير متساوية القوى (`POST` تنشئ، أو تحوّل، أو تحصّل، أو ترسل) ويعيد العملاء المحاولة عند المهل.
- حين يكون للتكرارات كلفة حقيقية: مال نُقل مرتين، أو شحنتان، أو بريدا ترحيب، أو مخزون محجوز مرتين.
- حين يكون العملاء على شبكات غير موثوقة، مثل تطبيقات الجوال، أو المتصفحات، أو أجهزة إنترنت الأشياء.
- حين قد يعيد الوسطاء (البوابات، وشبكات الخدمات، ومجدولو المهام) المحاولة نيابة عنك دون معرفة الدلالات.
- حين تستدعي طرفًا ثالثًا يدعم مفاتيح عدم التكرار وتريد أن تكون إعادات محاولتك آمنة من طرف إلى طرف.

## متى لا تستخدمه

- حين تكون العملية متساوية القوى طبيعيًا أصلًا، مثل `PUT /users/42/email` بقيمة كاملة، أو `DELETE /carts/17`. اجعل العملية متساوية القوى بالتصميم بدلًا من إضافة جدول مفاتيح.
- حين يعرّف مفتاح عمل طبيعي العملية تفرديًا أصلًا، مثل «فاتورة واحدة لكل طلب وشهر فوترة». فقيد تفرد على ذلك المفتاح أبسط وأقوى.
- حين تستهلك رسائل من طابور. استخدم [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/)، مفتاحه معرّف الرسالة، وهو صورة الفكرة نفسها على جانب المراسلة.
- حين تكون التكرارات رخيصة وغير مؤذية، مثل حدث تحليلات يُعد تقريبيًا على أي حال.
- القراءات. ينبغي أن تكون طلبات `GET` آمنة أصلًا؛ وتخزينها مؤقتًا شأن مختلف.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يستطيع العملاء إعادة محاولة الطلبات المغيّرة للحالة بلا خوف من التكرارات | يضيف كتابة دائمة، وكثيرًا قفلًا، مع كل طلب محمي |
| تُرجع إعادات المحاولة النتيجة الأصلية، فيرى العملاء نتيجة واحدة متسقة | ينمو التخزين مع الحركة ويحتاج سياسة احتفاظ وتنظيف |
| ينجح للعمليات بلا مفتاح إزالة تكرار طبيعي | تعتمد الصحة على إعادة العملاء استخدام المفاتيح بشكل صحيح، وهو ما لا تستطيع فرضه |
| يتركب من طرف إلى طرف حين تقبل الخدمات اللاحقة المفاتيح أيضًا | الذرية بين سجل المفتاح والآثار الجانبية الخارجية صعبة |
| تظهر ترويسة ورموز حالة قياسية، فيعرف العملاء ما يتوقعون | قد تكون الاستجابات المعاد تشغيلها بائتة إن تغير المورد بعد الاستدعاء الأول |

التوتر المحوري بين ما يستطيع الخادم جعله ذريًا وما تلمسه العملية فعلًا. حين يعيش تغيير العمل وسجل المفتاح في قاعدة البيانات نفسها، تستطيع تثبيتهما في معاملة واحدة ويكون النمط محكمًا. وحين تستدعي العملية مزوّد دفع، أو ترسل بريدًا، أو تنشر حدثًا، توجد نافذة يكون فيها الأثر الجانبي قد حدث لكن المفتاح لم يُعلَّم مكتملًا بعد. وتغلق تلك النافذة بدفع عدم التكرار للخارج (تمرير مفتاح مشتق إلى المزوّد)، أو بتسجيل التقدم على خطوات فتستأنف محاولة مُطالَب بها من جديد بدلًا من أن تعيد البدء، أو بتأجيل الآثار الجانبية عبر [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/). فالمفتاح وحده لا يضمن شيئًا؛ إنه الخطاف الذي يتعلق عليه باقي التصميم.

## ملاحظات التنفيذ

- **احصر المفاتيح في المستدعي.** ينبغي أن يكون تفرد المفتاح لكل حساب أو لكل بيانات اعتماد. فالنطاق العام يتيح لعلة مستأجر أن تتصادم مع طلب آخر.
- **ابصم الطلب.** تخزين تجزئة الطريقة، والمسار، والجسم يلتقط العملاء الذين يعيدون استخدام مفتاح لعملية مختلفة. أرجع 422 بدلًا من إعادة تشغيل استجابة تنتمي لطلب مختلف.
- **قرر أي النتائج تُسجَّل.** النجاحات وأخطاء العميل الحتمية (إخفاقات التحقق) آمنة الإعادة. أما أخطاء الخادم العابرة فعادةً لا: حرر المفتاح حتى تعمل إعادة المحاولة مجددًا.
- **عالج الانهيارات في منتصف العملية.** يتيح قفل بانتهاء (`lockedUntil` في المثال) لإعادة محاولة لاحقة تولّي محاولة ماتت عمليتها. ويذهب شرح Brandur Leach لمفاتيح على طراز Stripe أبعد بـ«المراحل الذرية» ونقاط الاستعادة، فتتخطى محاولة مستأنفة الخطوات التي ثُبّتت أصلًا.
- **اختر نافذة احتفاظ.** توثق Stripe أن المفاتيح يمكن تقليمها بعد 24 ساعة على الأقل. ويجب أن تتجاوز نافذتك أطول أفق إعادة محاولة لدى عملائك، بما فيه طوابير الجوال غير المتصلة.
- **أشِر إلى إعادات التشغيل.** تضيف بعض الواجهات البرمجية ترويسة استجابة تشير إلى نتيجة معاد تشغيلها. وهذا يساعد التنقيح دون تغيير منطق العميل.
- **لا تخلطه بالتتبع.** يربط [معرّف الارتباط](../معرّف-الارتباط/) الرسائل أو أسطر السجلات المرتبطة ويُتوقع أن يتكرر عبر قفزات كثيرة؛ ويعرّف مفتاح عدم التكرار عملية منطقية واحدة ويتغير كلما قصد المستخدم عملية جديدة.
- **اختبر المسارات القبيحة.** حاكِ استجابة مفقودة بعد التثبيت، وطلبين متزامنين بالمفتاح نفسه، ومفتاحًا معاد استخدامه بجسم مختلف، وانهيار عملية بين استدعاء المزوّد و`complete`. وتجعل ساعة قابلة للحقن انتهاء القفل قابلًا للاختبار بلا نوم.

## استخدامات معروفة

- تقبل واجهة Stripe البرمجية ترويسة `Idempotency-Key` على طلبات `POST` وتعيد تشغيل النتيجة المحفوظة، بما فيها الأخطاء، لإعادات المحاولة بالمفتاح نفسه.
- توفر واجهات دفع برمجية كثيرة، منها واجهات Adyen وPayPal وSquare، آليات مفاتيح عدم تكرار مماثلة على الاستدعاءات المنشئة للمدفوعات.
- تقبل عدة واجهات برمجية من AWS، مثل `RunInstances` في Amazon EC2، معامل `ClientToken` لجعل طلبات الإنشاء متساوية القوى، كما تصف Amazon Builders' Library.
- توحّد مجموعة عمل HTTPAPI في IETF ترويسة الطلب `Idempotency-Key` في مسودة إنترنت.

## أنماط ذات صلة

- [إعادة المحاولة](../إعادة-المحاولة/): سبب وجود هذا النمط؛ فمفتاح عدم التكرار هو ما يجعل إعادة محاولة طلب غير متساوي القوى آمنة.
- [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/): النظير في المراسلة، حيث يزيل المستهلك التكرار بمعرّف الرسالة؛ ومفتاح عدم التكرار صورة الطلب والاستجابة المدفوعة بمفتاح يختاره العميل.
- [التراجع الأسي مع الارتعاش](../التراجع-الأسي-مع-الارتعاش/): يباعد إعادات المحاولة التي يجعلها المفتاح آمنة.
- [المهلة](../المهلة/): تخلق إخفاقات «هل حدث؟» الملتبسة التي تحسمها مفاتيح عدم التكرار.
- [معرّف الارتباط](../معرّف-الارتباط/): يبدو مشابهًا (معرّف في ترويسة) لكنه يربط الرسائل المرتبطة بدلًا من إزالة تكرار العمليات.
- [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/): يجعل الآثار الجانبية مثل نشر الأحداث تُثبَّت ذريًا مع سجل المفتاح.
- [قاطع الدائرة](../قاطع-الدائرة/): يوقف إعادات المحاولة أثناء الانقطاعات المستمرة؛ وتُبقي المفاتيح إعادات المحاولة التي تحدث غير مؤذية.
- [عاصفة إعادة المحاولة](../عاصفة-إعادة-المحاولة/): النمط المضاد لإعادات المحاولة غير المضبوطة؛ تمنع المفاتيح الآثار المكررة لكنها لا تقلل الحمل.

## المراجع وقراءات إضافية

- Jayadeba Jena وSanjay Dalal، «The Idempotency-Key HTTP Header Field»، مسودة إنترنت IETF، مجموعة عمل HTTPAPI. <https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/>
- Stripe، «Idempotent requests»، مرجع Stripe API. <https://docs.stripe.com/api/idempotent_requests>
- Brandur Leach، «Designing robust and predictable APIs with idempotency»، مدونة Stripe، 2017. <https://stripe.com/blog/idempotency>
- Brandur Leach، «Implementing Stripe-like Idempotency Keys in Postgres»، brandur.org، 2017. <https://brandur.org/idempotency-keys>
- Malcolm Featonby، «Making retries safe with idempotent APIs»، Amazon Builders' Library. <https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/>
- R. Fielding وM. Nottingham وJ. Reschke (محررون)، RFC 9110، «HTTP Semantics»، IETF، 2022، القسم 9.2.2، «Idempotent Methods». <https://www.rfc-editor.org/rfc/rfc9110#section-9.2.2>
- Chris Richardson، «Pattern: Idempotent Consumer»، microservices.io. <https://microservices.io/patterns/communication-style/idempotent-consumer.html>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017، الفصل 12، الذي يناقش معرّفات الطلبات من طرف إلى طرف لآثار مرة واحدة بالضبط.
- ويكيبيديا، «Idempotence». <https://en.wikipedia.org/wiki/Idempotence>
