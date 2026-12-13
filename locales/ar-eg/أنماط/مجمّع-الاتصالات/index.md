---
title: مجمّع الاتصالات
slug: مجمّع-الاتصالات
category: data
kind: pattern
summary: احفظ مجموعة محدودة من اتصالات قاعدة البيانات أو الشبكة المفتوحة وأعرها للطلبات، بدلًا من فتح اتصال وإغلاقه لكل وحدة عمل.
aliases:
  - مجمّع الاتصالات
  - مجمّع اتصالات قاعدة البيانات
  - تجميع الاتصالات
  - Connection Pool
  - Database Connection Pool
  - Connection Pooling
tags:
  - performance
  - resource-management
  - databases
  - concurrency
related:
  - مجمّع-الكائنات
  - مجمّع-الخيوط
  - الحاجز-المانع
  - المهلة
  - اكتساب-المورد-هو-التهيئة
  - الضغط-العكسي
  - قاطع-الدائرة
  - عقد-الإيجار
---
# مجمّع الاتصالات

## ملخص

يحمل مجمّع الاتصالات عددًا صغيرًا من الاتصالات المفتوحة أصلًا بقاعدة بيانات أو خادم آخر ويعيرها للمستدعين طوال وحدة عمل واحدة. وحين ينتهي المستدعي، يعود الاتصال إلى المجمّع بدلًا من إغلاقه. ويحدّ المجمّع عدد الاتصالات الموجودة، ويجعل المستدعين ينتظرون (بمهلة) حين تكون كلها مشغولة، ويستبدل بهدوء الاتصالات التي فسدت.

## أسماء أخرى

مجمّع اتصالات قاعدة البيانات (Database connection pool)، وتجميع الاتصالات (connection pooling). وتُسمى المجمّعات التي تعيش في عملية منفصلة، مثل PgBouncer لـPostgreSQL أو ProxySQL لـMySQL، مجمّعات خارجية أو وكلاء اتصالات.

## الغرض

توزيع الكلفة العالية لإنشاء الاتصالات، وتسقيف عدد الاتصالات المتزامنة التي يستطيع عميل فتحها، حتى يُحمى الخادم من الحمل الزائد ولا يدفع كل طلب إلا مقابل الاستعلام الذي يشغّله.

## المشكلة

تعمل خدمة الطلبات لديك على Node.js وتتحدث إلى PostgreSQL. يفتح الإصدار الأول اتصالًا عند بداية كل طلب HTTP ويغلقه عند النهاية. وتحت حمل خفيف لا يلاحظ أحد.

ثم تضاعف حملة تسويقية الحركة ثلاث مرات. يعني كل اتصال PostgreSQL جديد مصافحة TCP، ومصافحة TLS، ومصادقة، وتفرّع الخادم لعملية خلفية جديدة: عدة مللي ثوانٍ بسهولة، وأكثر عبر المناطق. والطلبات التي تحتاج استعلامًا بمللي ثانية واحدة تقضي الآن معظم وقتها في الاتصال. والأسوأ، لا يوجد حد. عند 800 طلب متزامن تحاول الخدمة حمل 800 اتصال؛ و`max_connections` لقاعدة البيانات 200، فيخفق الباقي بـ«too many clients». ولكل من نسخ الخدمة الثماني السلوك نفسه، وتتنافس على الخانات الـ200 نفسها. وتتباطأ قاعدة البيانات، التي تشغّل الآن مئات العمليات المنتظرة في معظمها، للجميع، بما فيهم مهام التقارير التي لا علاقة لها بالحملة.

تتشابك هنا مشكلتان: الاتصال مكلف، والاتصال غير المحدود خطر. ويعالج مجمّع الاتصالات كلتيهما.

## السياق والقوى المؤثرة

- **الاتصالات مكلفة الإنشاء.** تتراكم رحلات الشبكة، والتشفير، والمصادقة، وتخصيص العمليات أو الذاكرة في جانب الخادم.
- **الاتصالات مكلفة الحمل أيضًا.** يستهلك كل اتصال مفتوح ذاكرة على الخادم؛ ويخصص PostgreSQL عملية لكلٍّ منها.
- **للخوادم حدود صارمة.** ترفض قاعدة البيانات الاتصالات فوق حدها الأقصى المضبوط، وتتدهور قبل ذلك بكثير.
- **الطلب متقطع.** ينبغي أن تصطف دفقات الحركة لفترة وجيزة، لا أن تخفق فورًا أو تضاعف الاتصالات.
- **تتقادم الاتصالات.** تُسقط الجدران النارية الاتصالات الخاملة، وتُعاد تشغيل الخوادم، وتنقل عمليات تجاوز الفشل الأساسي.
- **تحمل الاتصالات حالة.** قد تتسرب إعدادات الجلسة، والجداول المؤقتة، والمعاملات المفتوحة، والعبارات المُعدّة من مستعير إلى التالي.

## الحل

أنشئ الاتصالات مسبقًا (أو بكسل، حتى حد) واحفظها في مجمّع. **يحصل** المستدعون على اتصال، ويستخدمونه، و**يحررونه**. ويفرض المجمّع:

- **حجمًا أقصى.** لا يوجد أكثر من `max` اتصال في وقت واحد.
- **طابور انتظار بمهلة.** حين تكون كل الاتصالات مشغولة، ينتظر المستدعون بترتيب الوارد أولًا يخرج أولًا؛ وإن لم يتحرر أحدها خلال `acquireTimeoutMs`، يحصل المستدعي على خطأ بدلًا من الانتظار للأبد.
- **التحقق.** قبل الإعارة أو دوريًا، يتحقق المجمّع من أن الاتصال لا يزال حيًّا، ويتخلص منه إن لم يكن.
- **إخلاء الخاملين والعمر الأقصى.** تُغلق الاتصالات الخاملة طويلًا، أو الأقدم من عمر محدد، وتُستبدل، فيتقلص المجمّع بعد الدفقات ويلتقط تغييرات DNS أو تجاوز الفشل.
- **إعادة الضبط عند الإرجاع.** يُعاد الاتصال إلى حالة نظيفة، مثلًا بالتراجع عن معاملة مفتوحة.

المشاركون:

- **المجمّع**: يملك الاتصالات، والحدود، وطابور الانتظار.
- **مصنع الاتصالات**: ينشئ الاتصالات، ويتحقق منها، ويدمرها.
- **الاتصال المجمَّع**: الاتصال الحقيقي، زائد بيانات وصفية مثل زمن الإنشاء وآخر استخدام.
- **المستعير**: معالج الطلب أو المهمة التي تحتاج اتصالًا لوحدة عمل واحدة.

مجمّع الاتصالات تخصيص لنمط [مجمّع الكائنات](../مجمّع-الكائنات/) لنوع واحد من الكائنات بخصائص معينة: مكلف الإنشاء، وهش، وذو حالة، ومحدود بخادم بعيد. وهو أيضًا نوع من [الحاجز المانع](../الحاجز-المانع/)، لأن حجمه الأقصى يسقّف كم من قاعدة البيانات تستطيع خدمة واحدة استهلاكه. ويختلف عن [مجمّع الخيوط](../مجمّع-الخيوط/)، الذي يجمّع عمّالًا ينفذون المهام؛ أما مجمّع الاتصالات فيجمّع القنوات التي يتحدث عبرها أولئك العمّال.

## البنية

```mermaid
sequenceDiagram
    participant H as Request handler
    participant P as Pool
    participant F as Connection factory
    participant DB as Database
    H->>P: acquire()
    alt idle connection available
        P-->>H: connection
    else below max size
        P->>F: create()
        F->>DB: connect, authenticate
        F-->>P: new connection
        P-->>H: connection
    else pool exhausted
        P-->>P: enqueue waiter (with timeout)
    end
    H->>DB: query
    H->>P: release(connection)
    P-->>P: hand to next waiter or mark idle
```

لا يفتح المعالج اتصالًا أو يغلقه مباشرة أبدًا. إن وُجد اتصال خامل، يحصل عليه بكلفة شبه معدومة. وإن كان المجمّع تحت حده، ينشئ المجمّع واحدًا جديدًا. وإن كان المجمّع ممتلئًا، ينتظر المعالج في الطابور، فإما يتلقى الاتصال المحرر التالي أو تنتهي مهلته. ويسلّم التحرير الاتصال مباشرة إلى المنتظر التالي أو يعلّمه خاملًا.

## مثال

تشحن معظم المشغّلات مجمّعًا، وينبغي أن تستخدمه. وكتابة واحد صغير تُظهر أين القرارات المهمة. يعمل هذا المجمّع العام مع أي نوع اتصال عبر مصنع.

```typescript
export interface ConnectionFactory<C> {
  create(): Promise<C>;
  destroy(conn: C): Promise<void>;
  validate(conn: C): Promise<boolean>;
}

export interface PoolOptions {
  max: number;
  acquireTimeoutMs: number;
  idleTimeoutMs: number;
  maxLifetimeMs: number;
}

export class PoolTimeoutError extends Error {
  constructor(waitedMs: number) {
    super(`Timed out after ${waitedMs} ms waiting for a connection`);
    this.name = "PoolTimeoutError";
  }
}

interface Entry<C> { conn: C; createdAt: number; lastUsedAt: number }
interface Waiter<C> { resolve: (e: Entry<C>) => void; reject: (err: Error) => void; timer: ReturnType<typeof setTimeout> }

export class ConnectionPool<C> {
  private readonly idle: Entry<C>[] = [];
  private readonly waiters: Waiter<C>[] = [];
  private total = 0; // idle + in use + being created
  private readonly reaper: ReturnType<typeof setInterval>;

  constructor(private readonly factory: ConnectionFactory<C>, private readonly options: PoolOptions) {
    this.reaper = setInterval(() => void this.evictIdle(), Math.min(options.idleTimeoutMs, 30_000));
    this.reaper.unref?.();
  }

  async use<T>(work: (conn: C) => Promise<T>): Promise<T> {
    const entry = await this.acquire();
    let healthy = true;
    try {
      return await work(entry.conn);
    } catch (error) {
      healthy = await this.factory.validate(entry.conn).catch(() => false);
      throw error;
    } finally {
      if (healthy) this.release(entry);
      else void this.discard(entry);
    }
  }

  private async acquire(): Promise<Entry<C>> {
    while (this.idle.length > 0) {
      const entry = this.idle.pop()!; // most recently used first keeps hot connections warm
      if (this.expired(entry)) { void this.discard(entry); continue; }
      return entry;
    }
    if (this.total < this.options.max) {
      this.total++;
      try {
        const now = Date.now();
        return { conn: await this.factory.create(), createdAt: now, lastUsedAt: now };
      } catch (error) {
        this.total--;
        throw error;
      }
    }
    return new Promise<Entry<C>>((resolve, reject) => {
      const waiter: Waiter<C> = {
        resolve,
        reject,
        timer: setTimeout(() => {
          const index = this.waiters.indexOf(waiter);
          if (index < 0) return; // already served
          this.waiters.splice(index, 1);
          reject(new PoolTimeoutError(this.options.acquireTimeoutMs));
        }, this.options.acquireTimeoutMs),
      };
      this.waiters.push(waiter);
    });
  }

  private release(entry: Entry<C>): void {
    entry.lastUsedAt = Date.now();
    const waiter = this.waiters.shift();
    if (waiter) {
      clearTimeout(waiter.timer);
      waiter.resolve(entry);
    } else {
      this.idle.push(entry);
    }
  }

  private async discard(entry: Entry<C>): Promise<void> {
    this.total--;
    await this.factory.destroy(entry.conn).catch(() => undefined);
    if (this.waiters.length > 0 && this.total < this.options.max) {
      // Capacity freed while callers wait: create a replacement and hand it over.
      this.total++;
      this.factory.create().then(
        (conn) => { const now = Date.now(); this.release({ conn, createdAt: now, lastUsedAt: now }); },
        () => { this.total--; },
      );
    }
  }

  private expired(entry: Entry<C>): boolean {
    const now = Date.now();
    return now - entry.createdAt > this.options.maxLifetimeMs || now - entry.lastUsedAt > this.options.idleTimeoutMs;
  }

  private async evictIdle(): Promise<void> {
    const keep = this.idle.filter((e) => !this.expired(e));
    const drop = this.idle.filter((e) => this.expired(e));
    this.idle.splice(0, this.idle.length, ...keep);
    await Promise.all(drop.map((e) => this.discard(e)));
  }

  async close(): Promise<void> {
    clearInterval(this.reaper);
    for (const w of this.waiters.splice(0)) { clearTimeout(w.timer); w.reject(new Error("Pool closed")); }
    await Promise.all(this.idle.splice(0).map((e) => this.discard(e)));
  }
}
```

هنا يغلّف الاتصال الخام لمشغّل قاعدة بيانات في خدمة طلبات. ويضمن المساعد `use` التحرير حتى حين يرمي العمل استثناءً، وهي أهم خاصية منفردة في أي واجهة مجمّع.

```typescript
interface DbConnection {
  query<R>(sql: string, params?: unknown[]): Promise<{ rows: R[] }>;
  end(): Promise<void>;
}
declare function openConnection(url: string): Promise<DbConnection>;

const pool = new ConnectionPool<DbConnection>(
  {
    create: () => openConnection(process.env.DATABASE_URL!),
    destroy: (c) => c.end(),
    validate: async (c) => {
      try { await c.query("SELECT 1"); return true; } catch { return false; }
    },
  },
  { max: 10, acquireTimeoutMs: 2_000, idleTimeoutMs: 60_000, maxLifetimeMs: 30 * 60_000 },
);

export async function getOrderTotal(orderId: string): Promise<number> {
  return pool.use(async (db) => {
    const { rows } = await db.query<{ total_cents: string }>(
      "SELECT sum(quantity * unit_price_cents) AS total_cents FROM order_lines WHERE order_id = $1",
      [orderId],
    );
    return Number(rows[0]?.total_cents ?? 0);
  });
}

export async function placeOrder(orderId: string, customerId: string): Promise<void> {
  await pool.use(async (db) => {
    await db.query("BEGIN");
    try {
      await db.query("INSERT INTO orders (id, customer_id) VALUES ($1, $2)", [orderId, customerId]);
      await db.query("COMMIT");
    } catch (error) {
      await db.query("ROLLBACK"); // never return a connection mid-transaction
      throw error;
    }
  });
}
```

لاحظ الحجم: 10، لا 100. مع ثماني نسخ، ذلك 80 اتصالًا، تحت حد قاعدة البيانات براحة، وكافٍ لإشباع قاعدة بيانات بعدد متواضع من الأنوية. وتحوّل مهلة الحصول البالغة ثانيتين استنفاد المجمّع إلى خطأ سريع مرئي يستطيع مستدعٍ تعيينه إلى استجابة «503 Service Unavailable»، بدلًا من تراكم الطلبات إلى أجل غير مسمى.

## متى تستخدمه

- أي خدمة تتحدث إلى قاعدة بيانات علائقية، أو خادم ذاكرة مؤقتة، أو بروتوكول آخر بإعداد اتصال مكلف، تحت حمل متزامن.
- حين تحتاج تسقيف عدد الاتصالات التي تفتحها كل نسخة، حتى يبقى الإجمالي عبر كل النسخ تحت حد الخادم.
- حين يهم كمون الطلبات ويكون إعداد الاتصال جزءًا ملحوظًا منه.
- حين تحتاج وحدات عمل قصيرة كثيرة (طلبات الويب، ورسائل الطوابير) كلٌّ منها اتصالًا لفترة وجيزة.
- أمام قاعدة بيانات يتشاركها عملاء كثيرون، مجمّعًا خارجيًا، لتعدد آلاف اتصالات العملاء على بضع مئات من اتصالات الخادم.

## متى لا تستخدمه

- السكربتات قصيرة العمر وأدوات سطر الأوامر التي تشغّل استعلامًا واحدًا وتخرج؛ فاتصال واحد أبسط.
- الدوال بلا خوادم بنسخ كثيرة قصيرة العمر: يضاعف مجمّع داخل العملية لكل نسخة الاتصالات؛ استخدم مجمّعًا خارجيًا أو واجهة بيانات برمجية بدلًا من ذلك.
- البروتوكولات التي تعدد طلبات كثيرة على اتصال واحد، مثل HTTP/2 أو gRPC؛ فاتصال واحد أو بضعة اتصالات طويلة العمر تكفي عادةً، وتديرها مكتبات العملاء.
- أعباء العمل التي تحتاج حالة جلسة مخصصة لوقت طويل، مثل ترحيل طويل التشغيل أو اشتراك `LISTEN`؛ استخدم اتصالًا مخصصًا خارج المجمّع.
- إصلاحًا للاستعلامات البطيئة. فمجمّع أكبر أمام قاعدة بيانات مشبعة يجعل كل شيء أبطأ؛ أصلح الاستعلامات أو وسّع قاعدة البيانات.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يزيل إعداد الاتصال من مسار الطلب | تحمل الاتصالات الخاملة موارد الخادم حتى حين لا تُستخدم |
| يسقّف الحمل على الخادم لكل نسخة عميل | المجمّع سيئ الحجم إما يجوّع المستدعين أو يثقل الخادم |
| يصفّ الدفقات لفترة وجيزة بدلًا من إخفاقها | يضيف الانتظار كمونًا قد يصعب رؤيته دون مقاييس |
| يستبدل الاتصالات المكسورة بشفافية | قد تتسرب حالة الجلسة بين المستعيرين إن لم تُعد ضبطها |
| يعطي نقطة طبيعية للمقاييس والضغط العكسي | تستنفد الاتصالات المسرّبة (التي لا تُحرر أبدًا) المجمّع ببطء وبصمت |

التوتر المحوري حجم المجمّع. صغير جدًا فتصطف الطلبات بينما قاعدة البيانات خاملة؛ وكبير جدًا فتقضي قاعدة البيانات وقتها في تبديل السياق بين مئات الجلسات المنتظرة في معظمها، ما يجعل كل استعلام أبطأ. والدرس غير البديهي، المشروح جيدًا في مقال «About Pool Sizing» لمشروع HikariCP، أن قاعدة البيانات محدودة بأنوية معالجها وأقراصها، فالعدد الإجمالي الأمثل للاتصالات النشطة صغير، كثيرًا بضعة أضعاف عدد الأنوية. استخدم [قانون Little](https://en.wikipedia.org/wiki/Little%27s_law) لتقدير أول (الاتصالات المطلوبة تقريبًا معدل الطلبات مضروبًا في متوسط الوقت الذي يحمل فيه كل طلب اتصالًا)، ثم قِس زمن انتظار الحصول وحمل قاعدة البيانات واضبط.

## ملاحظات التنفيذ

- **حرّر دائمًا في `finally`.** تمنع واجهة `use(fn)` أو بأسلوب الاستدعاء الراجع، بروح [اكتساب المورد هو التهيئة](../اكتساب-المورد-هو-التهيئة/)، التسريبات أفضل من `acquire` و`release` المجردتين. وفعّل كشف التسريب (تحذير حين يُحمل اتصال أطول من حد) في التطوير.
- **اضبط مهلة حصول.** يحوّل الانتظار للأبد مشكلات قاعدة البيانات إلى استنفاد خيوط أو ذاكرة في خدمتك. واقرنها بـ[المهلة](../المهلة/) للاستعلام.
- **ضع ميزانية للاتصالات عمومًا.** اجمع `max` عبر كل النسخ، والعمّال، والمهام الخلفية، وأبقه تحت حد الخادم بهامش للإدارة والترحيلات.
- **اضبط عمرًا أقصى أقصر من مهل البنية التحتية.** تُسقط موازنات الحمل، وبوابات NAT، والجدران النارية الاتصالات الخاملة بصمت. وإحالة الاتصالات للتقاعد قبل ذلك، وبعد تجاوزات الفشل، تتجنب أخطاء «connection reset» في أول استعلام.
- **أعد ضبط حالة الجلسة.** تراجع عن المعاملات المفتوحة وأعد ضبط إعدادات الجلسة عند الإرجاع. ولا تستطيع المجمّعات الخارجية في وضع المعاملات حفظ ميزات الجلسة مثل العبارات المُعدّة على مستوى الجلسة أو الأقفال الاستشارية، وهذا يفاجئ فرقًا كثيرة.
- **راقب المقاييس.** تتبّع أعداد النشطة، والخاملة، والمعلقة، وزمن انتظار الحصول، والمهل المنتهية. وزمن انتظار متصاعد مع قاعدة بيانات خاملة يعني أن المجمّع صغير جدًا؛ وزمن انتظار متصاعد مع قاعدة بيانات مشغولة يعني أن المجمّع ليس المشكلة.
- **احمِ المجمّع من اعتمادية بطيئة واحدة.** تعمل المجمّعات المنفصلة لقواعد بيانات أو أعباء عمل مختلفة حواجز مانعة؛ ويمنع [قاطع الدائرة](../قاطع-الدائرة/) المستدعين من الاصطفاف لقاعدة بيانات معطلة.
- **استخدم المجمّع إشارة ضغط عكسي.** حين تنتهي مهلة الحصول، تخلّص من الحمل في المنبع بدلًا من إعادة المحاولة فورًا، كما يُوصف في [الضغط العكسي](../الضغط-العكسي/).

## استخدامات معروفة

- HikariCP مجمّع الاتصالات الافتراضي في Spring Boot لـJDBC.
- يوفر node-postgres الصنف `pg.Pool` بإعدادات `max`، ومهلة الخمول، ومهلة الاتصال.
- يجمّع ADO.NET الاتصالات تلقائيًا لكل سلسلة اتصال في SQL Server ومزودين آخرين.
- يجمّع PgBouncer وAmazon RDS Proxy اتصالات PostgreSQL ويعددانها خارج التطبيق.
- تدير حزمة `database/sql` في Go مجمّعًا داخل كل مقبض `sql.DB`، يُضبط بـ`SetMaxOpenConns` و`SetConnMaxLifetime`.

## أنماط ذات صلة

- [مجمّع الكائنات](../مجمّع-الكائنات/): النمط العام؛ ويضيف مجمّع الاتصالات التحقق، والأعمار، وحدود جانب الخادم.
- [مجمّع الخيوط](../مجمّع-الخيوط/): يجمّع العمّال بدلًا من الاتصالات؛ حدد حجم الاثنين معًا، إذ قد يحمل كل عامل مشغول اتصالًا.
- [الحاجز المانع](../الحاجز-المانع/): تعزل المجمّعات المنفصلة لكل عبء عمل الإخفاقات والتنافس.
- [المهلة](../المهلة/): تحدّ انتظار الاتصال والاستعلام الذي يعمل عليه كليهما.
- [اكتساب المورد هو التهيئة](../اكتساب-المورد-هو-التهيئة/): يربط تحرير الاتصال بالنطاق، مانعًا التسريبات.
- [الضغط العكسي](../الضغط-العكسي/): المجمّع المستنفد إشارة لإبطاء المنتجين.
- [قاطع الدائرة](../قاطع-الدائرة/): يوقف الانتظار على قاعدة بيانات تخفق.
- [عقد الإيجار](../عقد-الإيجار/): إعارة محدودة زمنيًا، وهو ما يصبحه فعليًا اتصال مستعار مع كشف التسريب.

## المراجع وقراءات إضافية

- Brian Goetz وTim Peierls وJoshua Bloch وJoseph Bowbeer وDavid Holmes وDoug Lea، *Java Concurrency in Practice*، Addison-Wesley، 2006. يُظهر الفصل 5 كيف تحدّ الإشارات العدّادة مجمّعات الموارد مثل مجمّعات الاتصالات.
- Brett Wooldridge، «About Pool Sizing»، ويكي HikariCP. <https://github.com/brettwooldridge/HikariCP/wiki/About-Pool-Sizing>
- توثيق node-postgres، «Pooling». <https://node-postgres.com/features/pooling>
- توثيق PgBouncer. <https://www.pgbouncer.org/>
- Microsoft، «SQL Server connection pooling (ADO.NET)». <https://learn.microsoft.com/en-us/dotnet/framework/data/adonet/sql-server-connection-pooling>
- Michael T. Nygard، *Release It! Design and Deploy Production-Ready Software*، الطبعة الثانية، Pragmatic Bookshelf، 2018. يناقش الخيوط المحجوبة واستنفاد مجمّعات الموارد أنماطًا مضادة للاستقرار. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- توثيق PostgreSQL، «Connections and Authentication» (`max_connections`). <https://www.postgresql.org/docs/current/runtime-config-connection.html>
- ويكيبيديا، «Connection pool». <https://en.wikipedia.org/wiki/Connection_pool>
