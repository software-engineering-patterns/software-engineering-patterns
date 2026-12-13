---
title: اكتساب المورد هو التهيئة
slug: اكتساب-المورد-هو-التهيئة
category: object-oriented-design
kind: pattern
summary: اربط كل مورد بعمر كائن يكتسبه عند الإنشاء ويحرّره تلقائيًا حين يخرج من النطاق، فيحدث التنظيف على كل مسار خروج.
aliases:
  - اكتساب المورد هو التهيئة
  - إدارة الموارد المرتبطة بالنطاق
  - Resource Acquisition Is Initialization
  - RAII
  - Scope-Bound Resource Management
  - SBRM
tags:
  - resource-management
  - exception-safety
  - idiom
  - cpp
related:
  - القفل-المحدود-النطاق
  - مجمّع-الاتصالات
  - مجمّع-الكائنات
  - عقد-الإيجار
  - التزامن-المهيكل
  - وحدة-العمل
---
# اكتساب المورد هو التهيئة

## ملخص

يربط نمط اكتساب المورد هو التهيئة (RAII) موردًا، مثل مقبض ملف، أو قفل، أو اتصال قاعدة بيانات من مجمّع، أو معاملة مفتوحة، بكائن. إنشاء الكائن يكتسب المورد؛ ونهاية نطاق الكائن تحرّره، تلقائيًا، سواء انتهى النطاق طبيعيًا، أو عبر `return` مبكرة، أو لأن استثناءً يفك المكدس. وينحدر الأسلوب من C++، حيث تجعله المدمِّرات الأسلوب الافتراضي. وصارت TypeScript وJavaScript الحديثة تدعمه مباشرة بتصريحات `using` و`await using`.

## أسماء أخرى

RAII؛ وإدارة الموارد المرتبطة بالنطاق (Scope-Bound Resource Management، SBRM)، وهو اسم يجده كثيرون أكثر وصفًا. وتحمل ميزات لغوية وثيقة الصلة أسماء أخرى: `using` في C#، وtry-with-resources في Java، و`with` في Python، و`defer` في Go وSwift، والسمة `Drop` في Rust.

## الغرض

جعل نسيان تحرير مورد مستحيلًا بربط التحرير بشيء تضمن اللغة حدوثه: نهاية نطاق. فيُكتب تنظيف كل نوع من الموارد مرة واحدة، في صنف واحد، بدلًا من مرة لكل موضع استخدام.

## المشكلة

تنقل خدمة مخزون البضائع بين المستودعات. يستعير كل نقل اتصالًا من مجمّع قاعدة بيانات، ويفتح معاملة، ويقفل صفي مخزون، ويفحص الكميات، ويحدّث الصفين. ومكتوبًا بالأسلوب الكلاسيكي، يبدو هكذا:

```typescript
async function transferStock(pool: Pool, sku: string, from: string, to: string, qty: number) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    try {
      const onHand = await readOnHand(client, sku, from);
      if (onHand < qty) return { ok: false as const, reason: "insufficient" };
      await move(client, sku, from, to, qty);
      await client.query("COMMIT");
      return { ok: true as const };
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    }
  } finally {
    client.release();
  }
}
```

انظر إلى `return` المبكرة عند عدم كفاية المخزون. إنها تتخطى `COMMIT` و`ROLLBACK` كليهما، فيعود الاتصال إلى المجمّع بمعاملة مفتوحة تحتجز أقفال الصفوف. والطلب التالي الذي يستعير ذلك الاتصال يرث معاملة شخص آخر. وفي الإنتاج يظهر هذا انتظارات أقفال غامضة، ثم في النهاية استنفادًا للمجمّع أثناء طفرة حركة، ما يُسقط الخدمة كلها.

الخطأ ليس غريبًا. كل دالة تلمس المجمّع تكرر رقصة `try`/`finally` المتداخلة نفسها، وكل تكرار فرصة أخرى لإخطاء مسار خروج واحد. ولا يساعد جمع المهملات، لأنه يستعيد الذاكرة في وقت لاحق غير محدد ولا يعرف شيئًا عن اتصالات قواعد البيانات أو الأقفال.

## السياق والقوى المؤثرة

- **الموارد نادرة وخارجية.** الاتصالات وواصفات الملفات والأقفال والمقابس محدودة، والاحتفاظ بها طويلًا يضر بالطلبات الأخرى.
- **للدوال مسارات خروج كثيرة.** العودات المبكرة، والأخطاء المرمية، والوعود المرفوضة كلها تحتاج إلى التنظيف نفسه.
- **ترتيب التنظيف مهم.** يجب أن تتراجع المعاملة قبل أن يعود اتصالها إلى المجمّع؛ وتُحرَّر الأقفال بعكس ترتيب اكتسابها.
- **جمع المهملات غير حتمي.** قد تعمل المُنهيات متأخرة أو لا تعمل أبدًا، فلا يمكن ائتمانها على شيء سوى الذاكرة.
- **شيفرة التنظيف المكررة تتعفن.** كلما كثرت الأماكن التي تكتب `finally { release() }`، كثرت الأماكن التي ستخطئ فيها يومًا.
- **التنظيف قد يفشل أيضًا.** قد يرمي التراجع استثناءً بينما خطأ سابق ينتشر أصلًا، وتريد الاحتفاظ بالاثنين.

## الحل

غلّف كل نوع من الموارد في صنف صغير. يكتسب المُنشئ (أو مصنع ساكن غير متزامن، لأن المُنشئات لا يمكن أن تكون غير متزامنة) المورد ويفشل إن لم يستطع. وتحرّره طريقة تخلص، ويكون استدعاؤها أكثر من مرة آمنًا. ثم صرّح بالنسخ ببنية مرتبطة بالنطاق فتستدعي اللغة طريقة التخلص عند كل خروج من النطاق، بعكس ترتيب التصريح.

في C++، تلك البنية هي مدمِّر المتغير المحلي. وفي TypeScript 5.2 وما بعدها، هي تصريح `using`، الذي يستدعي `[Symbol.dispose]()`، أو `await using`، الذي ينتظر `[Symbol.asyncDispose]()`. وتأتي هذه من اقتراح ECMAScript لإدارة الموارد الصريحة.

المشاركون:

- **المورد**: الشيء الخارجي النادر (اتصال، أو معاملة، أو قفل، أو ملف).
- **مقبض المورد**: الكائن الذي يملك المورد. يكتسب عند الإنشاء، ويحرّر عند التخلص، وكثيرًا ما يكون الطريقة الوحيدة لاستخدام المورد.
- **النطاق**: الكتلة التي تطلق نهايتها التخلص. ويحدد بالضبط كم يُحتجز المورد.
- **العميل**: يصرّح بالمقابض في النطاق ويستخدمها، دون شيفرة تنظيف خاصة به.

يطبّق النمط فكرة «اكتب مرة واحدة» على المستوى الصحيح: يعرف كل صنف مورد كيف يحرّر مورده، وتعرف اللغة متى.

## البنية

```mermaid
sequenceDiagram
    participant F as transferStock
    participant C as LeasedConnection
    participant T as Transaction
    F->>C: acquire(pool)
    F->>T: begin(connection)
    F->>T: query, query
    alt success
        F->>T: commit()
    else error or early return
        Note over F: no explicit cleanup code
    end
    Note over F: scope ends
    F->>T: [Symbol.asyncDispose]() rolls back if not committed
    F->>C: [Symbol.dispose]() releases to pool
```

تكتسب الدالة اتصالًا، ثم معاملة عليه. ومهما حدث في الجسم، يتخلص مغادرة الكتلة من المعاملة أولًا (متراجعًا إن لم تُعتمد) ومن الاتصال ثانيًا (معيدًا إياه إلى المجمّع). والترتيب عكس التصريح، وهو يطابق التبعية بينهما.

## مثال

تغلّف المقابض واجهة مجمّع دنيا على شكل مشغّل `pg` الشائع لـPostgreSQL.

```typescript
interface QueryResult { rows: Record<string, unknown>[] }
interface PoolClient {
  query(sql: string, params?: unknown[]): Promise<QueryResult>;
  release(): void;
}
interface Pool { connect(): Promise<PoolClient> }

class LeasedConnection implements Disposable {
  #released = false;
  private constructor(readonly client: PoolClient) {}

  static async acquire(pool: Pool): Promise<LeasedConnection> {
    return new LeasedConnection(await pool.connect());
  }

  [Symbol.dispose](): void {
    if (this.#released) return;
    this.#released = true;
    this.client.release();
  }
}

class Transaction implements AsyncDisposable {
  #finished = false;
  private constructor(private readonly client: PoolClient) {}

  static async begin(client: PoolClient): Promise<Transaction> {
    await client.query("BEGIN");
    return new Transaction(client);
  }

  query(sql: string, params: unknown[] = []): Promise<QueryResult> {
    if (this.#finished) throw new Error("transaction already finished");
    return this.client.query(sql, params);
  }

  async commit(): Promise<void> {
    await this.client.query("COMMIT");
    this.#finished = true;
  }

  async [Symbol.asyncDispose](): Promise<void> {
    if (this.#finished) return;
    this.#finished = true;
    await this.client.query("ROLLBACK");
  }
}
```

صارت دالة الأعمال لا تحتوي إلا منطق الأعمال. وكل مسار خروج، بما فيه العودة المبكرة، يتراجع ويحرّر:

```typescript
type TransferResult = { ok: true } | { ok: false; reason: "insufficient-stock"; onHand: number };

async function transferStock(pool: Pool, sku: string, from: string, to: string, qty: number): Promise<TransferResult> {
  using conn = await LeasedConnection.acquire(pool);
  await using tx = await Transaction.begin(conn.client);

  const { rows } = await tx.query(
    "SELECT on_hand FROM stock WHERE sku = $1 AND warehouse = $2 FOR UPDATE",
    [sku, from],
  );
  const onHand = Number(rows[0]?.on_hand ?? 0);
  if (onHand < qty) return { ok: false, reason: "insufficient-stock", onHand };

  await tx.query("UPDATE stock SET on_hand = on_hand - $1 WHERE sku = $2 AND warehouse = $3", [qty, sku, from]);
  await tx.query(
    "INSERT INTO stock (sku, warehouse, on_hand) VALUES ($1, $2, $3) " +
      "ON CONFLICT (sku, warehouse) DO UPDATE SET on_hand = stock.on_hand + EXCLUDED.on_hand",
    [sku, to, qty],
  );
  await tx.commit();
  return { ok: true };
}

const result = await transferStock(pool, "PUMP-220V", "DAL-1", "PHX-2", 12);
if (!result.ok) console.warn(`Only ${result.onHand} on hand in DAL-1`);
```

للتنظيف لمرة واحدة الذي لا يستحق صنفًا، يعمل `DisposableStack` حارس نطاق، وأي كائن له طريقة `[Symbol.dispose]` يعمل مع `using`:

```typescript
function timed(metric: string, record: (name: string, ms: number) => void): Disposable {
  const started = performance.now();
  return { [Symbol.dispose]: () => record(metric, performance.now() - started) };
}

async function nightlyReorderReport(pool: Pool, record: (name: string, ms: number) => void) {
  using _timer = timed("reports.reorder.duration_ms", record);
  using cleanup = new DisposableStack();
  const conn = cleanup.use(await LeasedConnection.acquire(pool));
  cleanup.defer(() => console.info("reorder report finished"));

  const { rows } = await conn.client.query("SELECT sku FROM stock WHERE on_hand < reorder_point");
  return rows.map((r) => String(r.sku));
}
```

لترجمة هذا، استهدف بيئة تشغيل تدعم إدارة الموارد الصريحة أو ضمّن `esnext.disposable` في إعداد `lib` ووفّر ترقيعًا لـ`Symbol.dispose` و`Symbol.asyncDispose` و`DisposableStack`، كما تصف ملاحظات إصدار TypeScript 5.2.

## متى تستخدمه

- لأي مورد يجب تحريره بشكل حتمي: الاتصالات المجمّعة، والمعاملات، ومقابض الملفات، والمقابس، والأقفال، والمجلدات المؤقتة، والاشتراكات، والعمليات الفرعية.
- للدوال ذات مسارات الخروج المتعددة، خاصة العودات المبكرة والأخطاء المرمية.
- لعدة موارد تُكتسب بالتتابع ويجب تحريرها بالترتيب العكسي.
- لواجهات المكتبات البرمجية التي تريد ألا يستطيع مستدعوها نسيان التنظيف؛ أعِد مقبضًا قابلًا للتخلص.
- للاختبارات التي تنشئ تجهيزات (ملفات مؤقتة، وخوادم، ومخططات قواعد بيانات) يجب تفكيكها حتى حين يفشل تأكيد.

## متى لا تستخدمه

- حين يكون المورد ذاكرة عادية في لغة بجمع مهملات. دع الجامع يؤدي عمله.
- حين لا يطابق عمر المورد أي نطاق معجمي، مثل اتصال تحتجزه كائن خدمة طويل العمر أو جلسة تمتد عبر طلبات كثيرة. استخدم ملكية صريحة، أو [مجمّع الاتصالات](../مجمّع-الاتصالات/)، أو [عقد الإيجار](../عقد-الإيجار/) بانتهاء صلاحية بدلًا من ذلك.
- حين يجب أن يحدث التنظيف عبر عمليات أو أجهزة. فالخروج من نطاق في عملية واحدة لا يستطيع تحرير قفل موزع إن انهارت تلك العملية؛ فذلك يحتاج إلى عقود إيجار ومهل.
- حين لا تدعم بيئة تشغيلك وسلسلة أدواتك `using` بعد ولا تستطيع الترقيع. فأداة مساعدة تنفّذ حول الكتلة، مثل `withConnection(pool, async (conn) => ...)`، تعطي الضمان نفسه عبر استدعاء رد.
- حين سيفلت المقبض من النطاق، مثل أن يُعاد أو يُخزَّن. فالمقبض المتخلَّص منه الذي ما زال مُشارًا إليه خطأ استخدام بعد التحرير ينتظر الوقوع.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يعمل التنظيف على كل مسار خروج، بما فيها الأخطاء والعودات المبكرة | يتطلب دعمًا لغويًا (المدمِّرات، و`using`، و`with`) أو أغلفة منضبطة |
| يُكتب منطق التحرير مرة واحدة لكل نوع مورد | يرتبط العمر بنطاق، وهذا لا يناسب كل مورد |
| يطابق التخلص بالترتيب العكسي التبعيات طبيعيًا | العمل المخفي عند نهاية النطاق قد يفاجئ القرّاء، خاصة التخلص غير المتزامن |
| يجعل ملكية الموارد صريحة في الشيفرة | الأخطاء أثناء التخلص تحتاج إلى معالجة متأنية (تغلّفها TypeScript في `SuppressedError`) |
| يتركب مع المجمّعات والأقفال والمعاملات | المقبض الذي يفلت من نطاقه يُتخلص منه وهو ما زال مُشارًا إليه |

التوتر المحوري بين التحكم التلقائي والصريح. ينقل اكتساب المورد هو التهيئة التنظيف بعيدًا عن النظر فلا تستطيع نسيانه، وهذا بالضبط ما يجعل الشيفرة أقصر وأكثر أمانًا، وهو أيضًا ما يجعل نهاية كتلة تؤدي عملًا حقيقيًا، ربما بطيئًا أو فاشلًا. أبقِ طرق التخلص سريعة، ومتساوية القوى، وهادئة، فتكون المقايضة في صالحك بأغلبية ساحقة لأي مورد له عمر على شكل نطاق.

## ملاحظات التنفيذ

- **اجعل التخلص متساوي القوى.** تتبّع علمًا حتى يكون التخلص المزدوج (تحرير صريح يليه الخروج من النطاق) غير ضار.
- **اكتسب في المصنع، لا بعده.** المقبض نصف المبني الذي لم يكتسب مورده بعد، أو اكتسبه لكنه فشل لاحقًا في الإنشاء، هو خطأ RAII الكلاسيكي. استخدم مصنعًا ساكنًا غير متزامن ولا تبنِ المقبض إلا بعد نجاح الاكتساب.
- **لا ترمِ من التخلص باستخفاف.** حين يكون الجسم قد رمى أصلًا، يُغلَّف خطأ ثانٍ من التخلص في `SuppressedError` في JavaScript؛ وفي C++، الرمي من مدمِّر أثناء فك المكدس يُنهي البرنامج.
- **استخدم `await using` للتنظيف غير المتزامن.** `using` العادية على كائن لا يملك إلا `Symbol.asyncDispose` خطأ نوع، وهذا حاجز مفيد.
- **حرّاس الأقفال هم الحالة القانونية.** `std::lock_guard` في C++ ونمط [القفل المحدود النطاق](../القفل-المحدود-النطاق/) اكتساب المورد هو التهيئة متخصصًا في الإقصاء المتبادل.
- **اعتمد صراحةً، وتراجع ضمنيًا.** للمعاملات، الافتراض الآمن عند الخروج من النطاق هو التراجع؛ ويجب أن يكون النجاح فعلًا متعمدًا.
- **الاختبار.** استخدم مجمّعًا مزيفًا يعدّ الاتصالات المعلقة وتحقق من أنها صفر بعد كل اختبار، بما فيها الاختبارات التي تمارس مسارات الأخطاء.

## استخدامات معروفة

- المكتبة القياسية في C++: `std::unique_ptr` و`std::shared_ptr` و`std::lock_guard` و`std::scoped_lock` و`std::fstream` والحاويات كلها تحرّر مواردها في المدمِّرات.
- تطبّق Rust الفكرة على كل قيمة مملوكة عبر السمة `Drop`؛ ويحرّر `MutexGuard` قفله حين يُسقط.
- تستدعي عبارات `using` وتصريحاتها في C# الطريقة `IDisposable.Dispose`؛ ويستدعي try-with-resources في Java الطريقة `AutoCloseable.close`؛ وتستدعي عبارة `with` في Python طرق مدير السياق.
- أضافت TypeScript 5.2 تصريحي `using` و`await using`، وتضيف Node.js والمتصفحات الحديثة دعمًا أصيلًا لـ`Symbol.dispose` و`DisposableStack`.

## أنماط ذات صلة

- [القفل المحدود النطاق](../القفل-المحدود-النطاق/): اكتساب المورد هو التهيئة مطبّقًا على الأقفال، فينتهي القسم الحرج بالضبط حيث ينتهي نطاقه.
- [مجمّع الاتصالات](../مجمّع-الاتصالات/) و[مجمّع الكائنات](../مجمّع-الكائنات/): مقابض RAII هي الطريقة الآمنة للاستعارة من مجمّع وضمان الإعادة.
- [عقد الإيجار](../عقد-الإيجار/): ملكية محدودة بزمن للموارد الموزعة حيث لا يمكن الاعتماد على الخروج من النطاق.
- [التزامن المهيكل](../التزامن-المهيكل/): فكرة الارتباط بالنطاق نفسها مطبّقة على المهام المتزامنة، التي لا يمكن أن تعيش أطول من كتلتها.
- [وحدة العمل](../وحدة-العمل/): كثيرًا ما تُغلَّف في مقبض قابل للتخلص فتُهمل الوحدة غير المعتمدة عند الخروج من النطاق.

## المراجع وقراءات إضافية

- Bjarne Stroustrup، *The Design and Evolution of C++*، Addison-Wesley، 1994. يناقش أصل الأسلوب والاسم.
- Bjarne Stroustrup، *The C++ Programming Language*، الطبعة الرابعة، Addison-Wesley، 2013.
- Bjarne Stroustrup، «Why doesn't C++ provide a 'finally' construct?»، الأسئلة الشائعة عن أسلوب C++ وتقنياتها. <https://www.stroustrup.com/bs_faq2.html#finally>
- cppreference.com، «RAII». <https://en.cppreference.com/w/cpp/language/raii>
- TC39، اقتراح «ECMAScript Explicit Resource Management». <https://github.com/tc39/proposal-explicit-resource-management>
- توثيق TypeScript، ملاحظات إصدار «TypeScript 5.2»، «using Declarations and Explicit Resource Management». <https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-2.html>
- MDN Web Docs، «using». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/using>
- Microsoft Learn، «using statement: ensure the correct use of disposable objects». <https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/statements/using>
- Steve Klabnik وCarol Nichols، *The Rust Programming Language*، «Running Code on Cleanup with the Drop Trait». <https://doc.rust-lang.org/book/ch15-03-drop.html>
- Douglas Schmidt وMichael Stal وHans Rohnert وFrank Buschmann، *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*، Wiley، 2000. يتضمن Scoped Locking.
- ويكيبيديا، «Resource acquisition is initialization». <https://en.wikipedia.org/wiki/Resource_acquisition_is_initialization>
