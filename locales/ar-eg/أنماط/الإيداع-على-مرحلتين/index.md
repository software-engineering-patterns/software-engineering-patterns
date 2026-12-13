---
title: الإيداع على مرحلتين
slug: الإيداع-على-مرحلتين
category: distributed-systems
kind: pattern
summary: اجعل معاملة تمتد عبر عدة موارد ذرية بأن تطلب أولًا من كل مشارك التحضير والتعهد، ثم تطلب منهم جميعًا التثبيت فقط إن قال كلٌّ منهم نعم.
aliases:
  - التثبيت على مرحلتين
  - بروتوكول التثبيت الذري
  - Two-Phase Commit
  - 2PC
  - Atomic Commitment Protocol
tags:
  - distributed-systems
  - transactions
  - atomicity
  - consistency
related:
  - الملحمة
  - المعاملة-التعويضية
  - صندوق-الصادر-المعاملاتي
  - سجل-الكتابة-المسبقة
  - باكسوس
  - مفتاح-عدم-التكرار
  - المهلة
  - القفل-الموزع
---
# الإيداع على مرحلتين

## ملخص

يتيح التثبيت على مرحلتين (2PC) لعدة موارد مستقلة، مثل قاعدتي بيانات أو قاعدة بيانات ووسيط رسائل، تثبيت معاملة واحدة ذريًا: إما يطبّق كل مشارك التغيير أو لا يطبّقه أحد. يطلب المنسّق أولًا من كل مشارك التحضير، ما يعني جعل التغيير دائمًا لكن غير مرئي بعد والتعهد بالتثبيت إن طُلب منه. وفقط حين يصوّت كل مشارك بنعم يسجّل المنسّق قرار تثبيت ويطلب من الجميع الإنهاء.

## أسماء أخرى

2PC، وبروتوكول التثبيت الذري (atomic commitment protocol). ومعيار X/Open XA الواجهة الأوسع انتشارًا له، فيعرفه كثير من المطورين باسم «معاملات XA».

## الغرض

ضمان [التثبيت الذري](https://en.wikipedia.org/wiki/Atomic_commit) عبر عدة مشاركين يتحكم كلٌّ منهم في بياناته، حتى يترك الإخفاق في أي نقطة النظام إما مثبتًا كليًا أو مُتراجعًا عنه كليًا، لا نصفًا ونصفًا أبدًا.

## المشكلة

تكتب خدمة طلبات صف طلب في قاعدة بيانات الطلبات وتنقص المخزون في قاعدة بيانات مخزون منفصلة. يجب أن يحدث الاثنان، أو لا شيء. فإن ثبّتت الخدمة الطلب ثم انهارت قبل تحديث المخزون، تكون قد بعت مخزونًا قد لا تملكه. وإن حدّثت المخزون أولًا ثم أخفق إدراج الطلب، تكون لديك حجوزات وهمية لن يشحنها أحد أبدًا.

كل قاعدة بيانات سعيدة بتوفير معاملة محلية. المشكلة الفجوة بين التثبيتين. لا تستطيع تثبيت الاثنين في اللحظة نفسها بالضبط، وأي عملية، أو رابط شبكة، أو قرص قد يخفق في تلك الفجوة. ومحاولة أكثر (أعد محاولة التثبيت الثاني، أضف مهمة تنظيف) تضيّق النافذة لكنها لا تغلقها، وكل مهمة تنظيف مكان جديد للعلل.

ما تريده طريقة لإدخال كل مشارك في حالة لا يزال يستطيع فيها الذهاب في أي اتجاه لكنه ضمن ألا يخفق في التثبيت، ثم اتخاذ قرار واحد دائم يتبعه الجميع.

## السياق والقوى المؤثرة

- **يفرض كل مورد ذريته.** تستطيع قاعدة بيانات التراجع عن تغييراتها، لكنها لا تعرف شيئًا عن حالة قاعدة البيانات الأخرى.
- **يستطيع أي مشارك النقض.** انتهاك قيد، أو جمود، أو قرص ممتلئ قد يجعل مشاركًا عاجزًا عن التثبيت.
- **تحدث الإخفاقات بين الخطوات.** قد تقع الانهيارات وانقسامات الشبكة بعد أن تصرف بعض المشاركين وقبل أن يتصرف آخرون.
- **الأقفال مكلفة.** الإمساك بأقفال الصفوف أثناء انتظار أنظمة أخرى يحجب المعاملات المتزامنة.
- **يجب أن تكون الاستعادة تلقائية.** بعد انهيار، يجب أن يستطيع مشارك معرفة ما تقرر بلا إنسان.
- **يتنافس التوفر مع الاتساق.** البروتوكول الذي ينتظر كل مشارك يتوقف عن التقدم حين يتعذر الوصول إلى أي واحد.

## الحل

قدّم **منسّقًا** (يُسمى أيضًا مدير المعاملات) وقسّم التثبيت إلى مرحلتين.

**المرحلة 1، التحضير (التصويت).** يرسل المنسّق `prepare` إلى كل مشارك. ويؤدي كل مشارك كل العمل الذي قد يخفق: يفحص القيود، ويكتسب الأقفال، ويكتب التغييرات وسجل «مُحضَّر» إلى [سجل الكتابة المسبقة](../سجل-الكتابة-المسبقة/) لديه. فإن نجح ذلك، يصوّت بنعم، وهو تعهد: من الآن سيثبّت إن طُلب منه، حتى بعد انهيار. وإن أخفق أي شيء، يصوّت بلا ويتراجع.

**القرار.** إن كانت كل الأصوات نعم، يسجّل المنسّق بشكل دائم «تثبيت» لهذه المعاملة. وإن كان أي صوت لا، أو لم يجب مشارك خلال [المهلة](../المهلة/)، يسجّل «إجهاض». وكتابة هذا السجل هي لحظة تثبيت المعاملة؛ وكل ما قبلها لا يزال قابلًا للتراجع.

**المرحلة 2، التثبيت أو الإجهاض (الإتمام).** يرسل المنسّق القرار إلى كل مشارك ويواصل إعادة الإرسال حتى يُقرّ كلٌّ منهم. ويطبّق المشاركون تغييراتهم المحضّرة أو يتجاهلونها، ويحررون الأقفال، ويُقرّون. وحين يُقرّ الجميع، يستطيع المنسّق نسيان المعاملة.

المشاركون:

- **المنسّق**: يقود البروتوكول، ويحتفظ بسجل قرارات دائم، ويعيد قيادة القرارات بعد انهيار.
- **المشاركون (مديرو الموارد)**: قواعد بيانات، أو وسطاء، أو خدمات تستطيع تحضير معاملة يحددها معرّف معاملة عام وتثبيتها وإجهاضها.
- **سجل المعاملات**: سجلات دائمة للحالات المحضّرة (على المشاركين) والقرارات (على المنسّق).
- **التطبيق**: يبدأ المعاملة العامة، ويؤدي العمل مقابل كل مشارك، ويطلب من المنسّق التثبيت.

نقطة الضعف النافذة بعد أن يصوّت مشارك بنعم وقبل أن يسمع القرار. في تلك النافذة يكون **في شك**: لا يستطيع التثبيت وحده (ربما صوّت أحد آخر بلا) ولا يستطيع الإجهاض وحده (ربما سجّل المنسّق التثبيت مسبقًا). فإن كان المنسّق معطلًا، يجب أن ينتظر المشارك، ممسكًا بأقفاله. ولهذا يُسمى 2PC بروتوكولًا [حاجبًا](https://en.wikipedia.org/wiki/Blocking_(computing)).

## البنية

```mermaid
sequenceDiagram
    participant App as Order service
    participant C as Coordinator
    participant O as Orders DB
    participant I as Inventory DB
    App->>C: commit(tx-81)
    C->>O: prepare(tx-81)
    C->>I: prepare(tx-81)
    O-->>C: yes (prepared, locks held)
    I-->>C: yes (prepared, locks held)
    Note over C: durably log COMMIT tx-81
    C->>O: commit(tx-81)
    C->>I: commit(tx-81)
    O-->>C: ack
    I-->>C: ack
    Note over C: forget tx-81
```

أدى التطبيق كتاباته مسبقًا داخل المعاملة المحلية لكل مشارك، موسومة بـ`tx-81`. وتحوّل المرحلة 1 كل واحدة من تلك المعاملات المحلية إلى حالة محضّرة دائمة. وكتابة سجل المنسّق هي نقطة التثبيت. والمرحلة 2 مجرد توصيل قرار لم يعد قابلًا للتغيير، ولهذا يُعاد حتى ينجح.

## مثال

تعتمد الأنظمة الحقيقية عادةً على دعم XA في مشغّل قاعدة بيانات أو مدير معاملات. ويبيّن المثال أدناه البروتوكول نفسه، ما يساعد حين تدمج مشاركين لا يكشفون إلا عمليات التحضير والتثبيت والإجهاض، مثل قاعدتي بيانات PostgreSQL تستخدمان `PREPARE TRANSACTION`.

```typescript
type TxId = string;
type Decision = "commit" | "abort";

interface Participant {
  readonly name: string;
  prepare(txId: TxId): Promise<boolean>; // true = vote yes, durably prepared
  commit(txId: TxId): Promise<void>;     // must be idempotent
  abort(txId: TxId): Promise<void>;      // must be idempotent
}

interface DecisionLog {
  record(txId: TxId, decision: Decision, participants: string[]): Promise<void>;
  markDone(txId: TxId): Promise<void>;
  pending(): Promise<{ txId: TxId; decision: Decision; participants: string[] }[]>;
}

const withTimeout = <T>(work: Promise<T>, ms: number): Promise<T> =>
  Promise.race([
    work,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`timed out after ${ms} ms`)), ms)),
  ]);

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class TwoPhaseCoordinator {
  constructor(
    private readonly participants: ReadonlyMap<string, Participant>,
    private readonly log: DecisionLog,
    private readonly prepareTimeoutMs = 5_000,
  ) {}

  async commit(txId: TxId, names: string[]): Promise<Decision> {
    const votes = await Promise.allSettled(
      names.map((n) => withTimeout(this.participant(n).prepare(txId), this.prepareTimeoutMs)),
    );
    const allYes = votes.every((v) => v.status === "fulfilled" && v.value);
    const decision: Decision = allYes ? "commit" : "abort";

    // The commit point: once this write is durable, the outcome is fixed.
    await this.log.record(txId, decision, names);
    await this.complete(txId, decision, names);
    return decision;
  }

  // Run on startup: finish every transaction that was decided but not fully delivered.
  async recover(): Promise<void> {
    for (const { txId, decision, participants } of await this.log.pending()) {
      await this.complete(txId, decision, participants);
    }
  }

  private async complete(txId: TxId, decision: Decision, names: string[]): Promise<void> {
    await Promise.all(names.map((n) => this.deliver(this.participant(n), txId, decision)));
    await this.log.markDone(txId);
  }

  private async deliver(p: Participant, txId: TxId, decision: Decision): Promise<void> {
    for (let attempt = 0; ; attempt++) {
      try {
        await (decision === "commit" ? p.commit(txId) : p.abort(txId));
        return;
      } catch (error) {
        // Phase 2 cannot give up: the decision is final. Back off and try again.
        console.warn(`${decision} ${txId} on ${p.name} failed (attempt ${attempt + 1})`, error);
        await sleep(Math.min(30_000, 200 * 2 ** attempt));
      }
    }
  }

  private participant(name: string): Participant {
    const p = this.participants.get(name);
    if (!p) throw new Error(`unknown participant ${name}`);
    return p;
  }
}
```

مشارك مدعوم بـPostgreSQL يرتبط مباشرة بالبروتوكول. يؤدي التطبيق أولًا كتاباته على اتصال مخصص داخل `BEGIN`، ثم يقود المنسّق الباقي:

```typescript
interface SqlConnection { query(sql: string, params?: unknown[]): Promise<{ rowCount: number }> }

class PostgresParticipant implements Participant {
  constructor(readonly name: string, private readonly db: SqlConnection) {}

  async prepare(txId: TxId): Promise<boolean> {
    try {
      await this.db.query(`PREPARE TRANSACTION '${txId}'`); // txId is generated by us, never user input
      return true;
    } catch {
      return false; // PostgreSQL has already rolled the transaction back
    }
  }

  async commit(txId: TxId): Promise<void> {
    await this.ignoreMissing(`COMMIT PREPARED '${txId}'`);
  }

  async abort(txId: TxId): Promise<void> {
    await this.ignoreMissing(`ROLLBACK PREPARED '${txId}'`);
  }

  // A retried commit after a lost ack finds nothing to do; treat that as success.
  private async ignoreMissing(sql: string): Promise<void> {
    try {
      await this.db.query(sql);
    } catch (error) {
      if ((error as { code?: string }).code !== "42704") throw error; // undefined_object
    }
  }
}

// Usage inside the order service
async function placeOrder(orderId: string, sku: string, qty: number, orders: SqlConnection, inventory: SqlConnection) {
  const txId = `order-${orderId}`;
  await orders.query("BEGIN");
  await inventory.query("BEGIN");
  try {
    await orders.query("INSERT INTO orders (id, sku, qty) VALUES ($1, $2, $3)", [orderId, sku, qty]);
    const { rowCount } = await inventory.query(
      "UPDATE stock SET on_hand = on_hand - $2 WHERE sku = $1 AND on_hand >= $2", [sku, qty]);
    if (rowCount === 0) throw new Error("insufficient stock");
  } catch (error) {
    await Promise.all([orders.query("ROLLBACK"), inventory.query("ROLLBACK")]);
    throw error;
  }
  return coordinator.commit(txId, ["orders", "inventory"]);
}

declare const coordinator: TwoPhaseCoordinator;
```

تفصيلتان تحملان الصحة. يكتب المنسّق قراره قبل إرسال المرحلة 2 ويعيد تشغيل القرارات المعلقة عند البدء، فلا يستطيع انهيار المنسّق ترك المشاركين بنتائج متعارضة. والتثبيت والإجهاض [متساويا القوى](https://en.wikipedia.org/wiki/Idempotence)، فإعادة توصيل قرار بعد إقرار ضائع آمنة.

## متى تستخدمه

- حين يجب أن تحدّث عملية عمل واحدة عدة موارد معاملاتية ذريًا، وحالة وسيطة مرئية للآخرين غير مقبولة.
- حين يكون كل المشاركين تحت تحكمك، ويقبعون متقاربين على شبكة موثوقة، ويدعمون التحضير والتثبيت والإجهاض (قواعد بيانات XA، والمعاملات المحضّرة في PostgreSQL، والوسطاء المعاملاتيون).
- حين تكون المعاملات قصيرة، فيكون الإمساك بالأقفال عبر رحلتي الذهاب والإياب محتملًا.
- حين تبني الأجزاء الداخلية لقاعدة بيانات موزعة، حيث كل شظية هي نفسها مجموعة منسوخة متحملة للأعطال وحالة المنسّق منسوخة أيضًا.

## متى لا تستخدمه

- حين يكون المشاركون خدمات مستقلة تملكها فرق مختلفة، أو واجهات برمجية لأطراف ثالثة. فنادرًا ما تدعم التحضير، وربط توفرها صفقة سيئة. استخدم [الملحمة](../الملحمة/) بخطوات [المعاملة التعويضية](../المعاملة-التعويضية/).
- حين لا تحتاج إلا تحديث قاعدة بيانات ونشر حدث. فـ[صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/) يمنحك الذرية بمعاملة محلية واحدة.
- حين تكون المعاملات طويلة التشغيل (دقائق، أو موافقة بشرية). فالإمساك بالأقفال تلك المدة يجمّد النظام.
- حين يكون التوفر العالي أهم من الاتساق الفوري. فمشارك واحد يتعذر الوصول إليه يحجب كل معاملة هو جزء منها.
- حين تحتاج أن تتفق العقد على قيمة رغم الإخفاقات، بدلًا من قبول تغيير بالإجماع. فذلك الإجماع، مهمة [باكسوس](../باكسوس/).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| ذرية قوية عبر موارد مستقلة | الحجب: يمسك المشاركون في الشك بالأقفال حتى يعود المنسّق |
| تبدو شيفرة التطبيق كمعاملات عادية | رحلتا ذهاب وإياب على الأقل وعدة كتابات سجل قسرية لكل تثبيت |
| معياري جيدًا (XA) ومدعوم من قواعد بيانات ناضجة | الإنتاجية محدودة بأبطأ مشارك |
| دلالات استعادة واضحة من السجلات الدائمة | التوفر حاصل ضرب توفر كل مشارك |
| لا منطق تعويضي لكتابته أو اختباره | القرارات الاستدلالية من المشغّلين قد تكسر الذرية |

التوتر المحوري بين الذرية والتوفر. يعطيك 2PC نتائج الكل أو لا شيء بجعل كل مشارك ينتظر كل مشارك آخر والمنسّق. وداخل مركز بيانات واحد وقواعد بيانات فريق واحد، كثيرًا ما تكون تلك صفقة جيدة. وعبر الخدمات، أو المؤسسات، أو المناطق، يكلف الربط والحجب عادةً أكثر مما يستحقه الاتساق، وتفوز الأنماط التي تقبل عدم الاتساق المؤقت، مثل الملاحم وصناديق الصادر.

## ملاحظات التنفيذ

- **سجّل قبل أن ترسل.** يجب أن يكون قرار المنسّق دائمًا قبل أن يسمعه أي مشارك. ويجب أن يسجل المشاركون «مُحضَّر» بشكل دائم قبل التصويت بنعم.
- **اجعل المرحلة 2 متساوية القوى ولا تكلّ.** تُعاد القرارات حتى يُقرّ بها؛ ويجب أن يعامل المشاركون التثبيت أو الإجهاض المكرر كعملية فارغة. ومعرّف معاملة بأسلوب [مفتاح عدم التكرار](../مفتاح-عدم-التكرار/) يجعل هذا طبيعيًا.
- **الإجهاض المفترض.** إن لم يكن لدى المنسّق سجل لمعاملة، فالإجابة إجهاض. وهذا التحسين، من نظام R*، يتيح للمنسّق تخطي تسجيل الإجهاضات.
- **احترس من المعاملات المحضّرة اليتيمة.** المعاملة المحضّرة التي اختفى منسّقها تمسك بالأقفال إلى الأبد. راقبها (يسردها PostgreSQL في `pg_prepared_xacts`) وامتلك دليل تشغيل.
- **تجنب النتائج الاستدلالية.** تتيح بعض مديري المعاملات لمشغّل إجبار معاملة في شك على التثبيت أو الإجهاض. وهذا يكسر الذرية إن كان التخمين خاطئًا؛ لا تستخدمه إلا بمعرفة كاملة بسجل المنسّق.
- **اجعل المنسّق متحملًا للأعطال.** المنسّق نقطة الحجب الوحيدة. تنسخ قواعد البيانات الموزعة حالته بالإجماع؛ ويزيل Paxos Commit من Gray وLamport نافذة الحجب كليًا.
- **التثبيت على ثلاث مراحل ليس إصلاحًا عمليًا.** يتجنب [التثبيت على ثلاث مراحل](https://en.wikipedia.org/wiki/Three-phase_commit_protocol) الحجب فقط تحت افتراضات (تأخيرات محدودة، بلا انقسامات) تنتهكها الشبكات الحقيقية.

## استخدامات معروفة

- مواصفة X/Open XA، التي تنفذها مديرو معاملات JTA في Java وMicrosoft Distributed Transaction Coordinator (MSDTC).
- يكشف PostgreSQL عمليات المشارك مباشرة عبر `PREPARE TRANSACTION`، و`COMMIT PREPARED`، و`ROLLBACK PREPARED`؛ ويقدّم MySQL عبارات `XA`.
- يشغّل Google Spanner التثبيت على مرحلتين عبر مجموعات منسوخة بـPaxos للمعاملات التي تمتد عبر الشظايا.
- تستخدم معاملات Apache Kafka منسّق معاملات وعلامات تثبيت في مخطط على مرحلتين لجعل الكتابات عبر الأقسام ذرية.
- يستخدم CockroachDB صيغة من التثبيت على مرحلتين (التثبيتات المتوازية) فوق نطاقات منسوخة بـRaft.

## أنماط ذات صلة

- [الملحمة](../الملحمة/): تقسّم معاملة طويلة إلى خطوات محلية بتعويضات؛ وتتخلى عن العزل والذرية لتجنب الحجب.
- [المعاملة التعويضية](../المعاملة-التعويضية/): خطوة التراجع التي تشغّلها الملحمة بدلًا من تراجع 2PC.
- [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/): يتجنب 2PC بين قاعدة بيانات ووسيط بكتابة الرسالة في المعاملة المحلية نفسها.
- [سجل الكتابة المسبقة](../سجل-الكتابة-المسبقة/): كيف يجعل المشاركون والمنسّقون الحالات المحضّرة والقرارات دائمة.
- [باكسوس](../باكسوس/): يتحمل الإجماع إخفاقات الأقلية؛ ويتطلب 2PC الإجماع التام. ويجتمعان في Paxos Commit وفي Spanner.
- [مفتاح عدم التكرار](../مفتاح-عدم-التكرار/): يجعل رسائل المرحلة 2 المعادة آمنة.
- [المهلة](../المهلة/): تحوّل مشاركًا صامتًا إلى صوت إجهاض في المرحلة 1.
- [القفل الموزع](../القفل-الموزع/): يمسك المشاركون المحضّرون فعليًا بأقفال نيابة عن منسّق بعيد، بمخاطر حيوية مشابهة.

## المراجع وقراءات إضافية

- Jim Gray، «Notes on Data Base Operating Systems»، في *Operating Systems: An Advanced Course*، Lecture Notes in Computer Science 60، Springer، 1978. الوصف الكلاسيكي للتثبيت على مرحلتين. <https://doi.org/10.1007/3-540-08755-9_9>
- Jim Gray وAndreas Reuter، *Transaction Processing: Concepts and Techniques*، Morgan Kaufmann، 1992.
- Jim Gray وLeslie Lamport، «Consensus on Transaction Commit»، *ACM Transactions on Database Systems*، 2006. <https://doi.org/10.1145/1132863.1132867>
- C. Mohan وBruce Lindsay وRon Obermarck، «Transaction Management in the R* Distributed Database Management System»، *ACM Transactions on Database Systems*، 1986. يقدّم الإجهاض المفترض والتثبيت المفترض. <https://doi.org/10.1145/7239.7266>
- Unmesh Joshi، *Patterns of Distributed Systems*، Addison-Wesley، 2023. يتضمن نمط Two-Phase Commit. <https://martinfowler.com/articles/patterns-of-distributed-systems/two-phase-commit.html>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly Media، 2017، الفصل 9، «Consistency and Consensus». <https://dataintensive.net/>
- توثيق PostgreSQL، «PREPARE TRANSACTION». <https://www.postgresql.org/docs/current/sql-prepare-transaction.html>
- Chris Richardson، «Pattern: Saga»، microservices.io. <https://microservices.io/patterns/data/saga.html>
- ويكيبيديا، «Two-phase commit protocol». <https://en.wikipedia.org/wiki/Two-phase_commit_protocol>
