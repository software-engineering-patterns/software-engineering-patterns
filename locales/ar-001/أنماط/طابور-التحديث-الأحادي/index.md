---
title: طابور التحديث الأحادي
slug: طابور-التحديث-الأحادي
category: distributed-systems
kind: pattern
summary: مرّر كل تغيير في جزء من الحالة عبر طابور واحد يعالجه عامل واحد، فتحدث التحديثات واحدًا تلو الآخر، بالترتيب، بلا أقفال.
aliases:
  - طابور التحديث المفرد
  - طابور التحديث أحادي الخيط
  - الكاتب الواحد
  - Singular Update Queue
  - Single-threaded update queue
  - Single writer
tags:
  - distributed-systems
  - concurrency
  - ordering
  - state-management
related:
  - نموذج-الممثلين
  - حلقة-الأحداث
  - الكائن-النشط
  - المنتج-والمستهلك
  - سجل-الكتابة-المسبقة
  - دفعة-الطلبات
  - قائمة-انتظار-الطلبات
  - الضغط-العكسي
---
# طابور التحديث الأحادي

## ملخص

يسلسل طابور التحديث المفرد كل التغييرات في حالة ما بوضعها في طابور يستهلكه عامل واحد بالضبط. يستطيع عملاء كثيرون تقديم التحديثات بتزامن، لكن العامل يطبّقها واحدًا تلو الآخر، بترتيب التقديم، ويُكمل المستقبَل الخاص بكل عميل حين ينتهي تحديثه. فتحصل على أمان القفل وترتيب قابل للتنبؤ، دون حجب المستدعين ودون تنازع على الأقفال.

## أسماء أخرى

طابور التحديث أحادي الخيط (Single-threaded update queue)، والكاتب الواحد (single writer). ويسميه فهرس Joshi طابور التحديث المفرد (Singular Update Queue). ومبدأ الكاتب الواحد، كما يصفه Martin Thompson، الفكرة نفسها منظورًا إليها من جانب الأداء.

## الغرض

جعل التحديثات على الحالة المشتركة آمنة ومرتبة بمعالجتها تتابعيًا على مسار تنفيذ واحد، مع ترك المستدعين يقدّمون العمل لا تزامنيًا وإبقاء الخيوط المستدعية (أو حلقة الأحداث) حرة.

## المشكلة

تحتفظ خدمة محافظ بأرصدة العملاء في الذاكرة وتجعل كل تغيير دائمًا بإلحاقه بـ[سجل الكتابة المسبقة](../سجل-الكتابة-المسبقة/) قبل الإقرار به. ويبدو معالج الخصم هكذا: اقرأ الرصيد، وتحقق من أنه يغطي المبلغ، وألحِق سجل «مخصوم» بالسجل، ثم حدّث الرصيد.

تعمل الخدمة على Node.js، الأحادي الخيط، فافترض الفريق أنه لا يمكن أن يوجد سباق. لكن يوجد واحد. إلحاق السجل لا تزامني، وبينما ينتظر خصم كتابة القرص، تشغّل حلقة الأحداث خصمًا آخر للمحفظة نفسها. فيقرأ كلاهما رصيد 100، ويقرر كلاهما أن خصم 80 مقبول، ويُلحق كلاهما، وتنتهي المحفظة عند سالب 60. وفي خادم متعدد الخيوط تظهر العلة نفسها بلا أي `await`، فقط من تداخل خيطين.

الإصلاح المعتاد قفل لكل محفظة. والأقفال تنجح، لكنها تجلب متاعبها: يُحجب المستدعون أو يجب أن يصطفوا بأنفسهم، والإمساك بقفل عبر إدخال وإخراج القرص يمدد التنازع، وقفلان يؤخذان بترتيبين مختلفين يتجمدان، والترتيب الذي يكتسب به المستدعون المنتظرون القفل كثيرًا ما يكون غير محدد. والسجل، في الأثناء، يحتاج الإدخالات بترتيب واحد محدد جيدًا حتى تعيد إعادة تشغيله بعد انهيار بناء الأرصدة نفسها بالضبط.

## السياق والقوى المؤثرة

- **منتجون متزامنون.** تصل الطلبات على اتصالات، أو خيوط، أو مهام لا تزامنية كثيرة في آن.
- **تمتد الثوابت عبر القراءات والكتابات.** «الرصيد لا يصبح سالبًا أبدًا» يتطلب حدوث الفحص والكتابة بلا شيء آخر بينهما.
- **يجب أن يكون الترتيب حتميًا.** يحتاج سجل كتابة مسبقة، أو آلة حالة منسوخة، أو مسار تدقيق ترتيبًا كليًا واحدًا للتحديثات.
- **ينبغي ألا يُحجب المستدعون.** في حلقة أحداث، يعطّل الحجب كل شيء؛ وفي مجمع خيوط، الخيوط المحجوبة سعة مهدرة.
- **يصعب إتقان الأقفال.** ترتيب الأقفال، ودقتها، ونطاقها عبر الحدود اللاتزامنية مصادر كلاسيكية للعلل.
- **العامل الواحد سقف إنتاجية.** المعالجة التتابعية تحد الإنتاجية بما يستطيعه عامل واحد، فيجب أن يكون كل تحديث قصيرًا، أو يجب تجميع الجزء البطيء.

## الحل

أعطِ الحالة مالكًا واحدًا: عاملًا هو الشيفرة الوحيدة المسموح لها بتعديلها. كل مستدعٍ يريد تغيير الحالة يغلّف التغيير طلبًا، ويضعه في طابور المالك، ويتلقى مستقبَلًا (في TypeScript، `Promise`) للنتيجة. ويأخذ العامل الطلبات من الطابور واحدًا تلو الآخر، ويطبّق كلًّا منها على الحالة، ويُكمل مستقبَله.

المشاركون:

- **العملاء**: يقدّمون طلبات التحديث وينتظرون نتائجها. ولا يلمسون الحالة مباشرة أبدًا.
- **الطابور**: مخزن مؤقت للطلبات بمبدأ الداخل أولًا يخرج أولًا، محدود حتى يصبح فيض الطلبات [الضغط العكسي](../الضغط-العكسي/) بدلًا من نمو ذاكرة بلا حد.
- **العامل**: المستهلك الوحيد. يشغّل معالج التحديث لكل طلب بالترتيب. والعامل وحده يغيّر الحالة.
- **الحالة**: البيانات المحمية، مثل الأرصدة في الذاكرة، أو سجل، أو البيانات الوصفية للعنقود.
- **الإكمال**: مستقبَل أو رد نداء لكل طلب، يحله العامل بالنتيجة.

لأن عاملًا واحدًا فقط يلمس الحالة، لا يستطيع أي تحديث رصد تحديث آخر نصف منتهٍ، وترتيب الطابور هو ترتيب التحديثات. وهذا ترتيب [المنتج والمستهلك](https://en.wikipedia.org/wiki/Producer%E2%80%93consumer_problem) بمستهلك واحد بالضبط، والفكرة نفسها أساس صندوق بريد [نموذج الممثلين](../نموذج-الممثلين/) و[حلقة الأحداث](../حلقة-الأحداث/).

تحسين مفيد أن تدع العامل يُفرغ كل ما في الطابور حاليًا، ويطبّقه، ثم يؤدي خطوة مكلفة واحدة (تفريغ سجل واحد) للمجموعة كلها قبل إكمال كل مستقبَلاتها. وذلك [دفعة الطلبات](../دفعة-الطلبات/) في جانب الخادم، المعروف أيضًا بالتثبيت الجماعي.

## البنية

```mermaid
flowchart LR
    C1[Client 1] -->|submit| Q[(Bounded FIFO queue)]
    C2[Client 2] -->|submit| Q
    C3[Client 3] -->|submit| Q
    Q -->|take one at a time| W[Single worker]
    W -->|apply| S[(State and write-ahead log)]
    W -.->|resolve future| C1
    W -.->|resolve future| C2
    W -.->|resolve future| C3
```

يقدّم العملاء بتزامن ويحصلون فورًا على مستقبَل. ويثبّت الطابور ترتيبًا. ويطبّق العامل الواحد كل طلب على الحالة، بما في ذلك أي كتابة دائمة، ثم يحل المستقبَل المطابق. ولا يتنازع العملاء مع بعضهم أبدًا، لأنه لا أحد منهم يلمس الحالة.

## مثال

يسلسل الطابور أدناه معالجات لا تزامنية. وهو عام، ومحدود، ويُفرغ الطلبات في مجموعات حتى يستطيع المعالج تفريغ السجل مرة واحدة لكل مجموعة.

```typescript
export class QueueFullError extends Error {
  constructor() {
    super("update queue is full");
    this.name = "QueueFullError";
  }
}

interface Item<Req, Res> {
  request: Req;
  resolve: (result: Res) => void;
  reject: (error: Error) => void;
}

export class SingularUpdateQueue<Req, Res> {
  private readonly items: Item<Req, Res>[] = [];
  private running = false;

  constructor(
    // Applies a group of requests in order and returns one outcome per request.
    private readonly handleGroup: (requests: Req[]) => Promise<(Res | Error)[]>,
    private readonly capacity = 10_000,
    private readonly maxGroupSize = 256,
  ) {}

  submit(request: Req): Promise<Res> {
    if (this.items.length >= this.capacity) return Promise.reject(new QueueFullError());
    return new Promise<Res>((resolve, reject) => {
      this.items.push({ request, resolve, reject });
      if (!this.running) void this.run();
    });
  }

  private async run(): Promise<void> {
    this.running = true;
    try {
      while (this.items.length > 0) {
        const group = this.items.splice(0, this.maxGroupSize);
        try {
          const outcomes = await this.handleGroup(group.map((i) => i.request));
          group.forEach((item, n) => {
            const outcome = outcomes[n];
            if (outcome instanceof Error) item.reject(outcome);
            else item.resolve(outcome as Res);
          });
        } catch (error) {
          const reason = error instanceof Error ? error : new Error(String(error));
          for (const item of group) item.reject(reason);
        }
      }
    } finally {
      this.running = false;
    }
  }
}
```

تملك خدمة المحافظ أرصدتها عبر الطابور. ويفحص المعالج كل خصم مقابل الرصيد كما غيّرته الطلبات السابقة في المجموعة نفسها، ويُلحق كل السجلات المقبولة، ويفرّغ مرة واحدة، وعندها فقط ينشر الأرصدة الجديدة.

```typescript
type WalletCommand =
  | { type: "credit"; walletId: string; amountCents: number }
  | { type: "debit"; walletId: string; amountCents: number };

interface LedgerRecord { walletId: string; deltaCents: number; at: string }

interface DurableLog {
  append(records: LedgerRecord[]): Promise<void>; // writes and fsyncs
}

class InsufficientFundsError extends Error {}

export class WalletService {
  private readonly balances = new Map<string, number>();
  private readonly updates: SingularUpdateQueue<WalletCommand, number>;

  constructor(private readonly log: DurableLog) {
    this.updates = new SingularUpdateQueue((commands) => this.apply(commands));
  }

  credit(walletId: string, amountCents: number): Promise<number> {
    return this.updates.submit({ type: "credit", walletId, amountCents });
  }

  debit(walletId: string, amountCents: number): Promise<number> {
    return this.updates.submit({ type: "debit", walletId, amountCents });
  }

  balanceOf(walletId: string): number {
    return this.balances.get(walletId) ?? 0;
  }

  private async apply(commands: WalletCommand[]): Promise<(number | Error)[]> {
    const working = new Map<string, number>();
    const records: LedgerRecord[] = [];
    const outcomes: (number | Error)[] = [];
    const at = new Date().toISOString();

    for (const command of commands) {
      const current = working.get(command.walletId) ?? this.balanceOf(command.walletId);
      const delta = command.type === "credit" ? command.amountCents : -command.amountCents;
      if (current + delta < 0) {
        outcomes.push(new InsufficientFundsError(`wallet ${command.walletId} has ${current}`));
        continue;
      }
      working.set(command.walletId, current + delta);
      records.push({ walletId: command.walletId, deltaCents: delta, at });
      outcomes.push(current + delta);
    }

    await this.log.append(records); // one flush for the whole group
    for (const [walletId, balance] of working) this.balances.set(walletId, balance);
    return outcomes;
  }
}

declare const ledgerLog: DurableLog;
const wallets = new WalletService(ledgerLog);
await wallets.credit("w-17", 100_00);

const results = await Promise.allSettled([
  wallets.debit("w-17", 80_00),
  wallets.debit("w-17", 80_00), // rejected: the first debit already took the funds
]);
console.log(results.map((r) => r.status)); // [ "fulfilled", "rejected" ]
```

يتسابق الخصمان تمامًا كما في المشكلة، لكنهما الآن لا يستطيعان التداخل. فيرى الثاني الرصيد الذي تركه الأول، ويحمل السجل السجلات بالترتيب الذي طُبّقت به. وإن رمى إلحاق السجل خطأً، لا يتغير أي رصيد ويُرفض كل طلب في المجموعة، فلا تختلف الذاكرة والقرص أبدًا.

## متى تستخدمه

- حين تعدّل طلبات متزامنة كثيرة الحالة نفسها، وتتضمن الثوابت قراءتها ثم كتابتها.
- حين يجب تطبيق التحديثات وتسجيلها بترتيب حتمي واحد، كما في سجل كتابة مسبقة أو آلة حالة منسوخة.
- حين تريد تجنب الأقفال الدقيقة، خاصة عبر الإدخال والإخراج اللاتزامني حيث الإمساك بقفل محرج.
- حين يكون كل تحديث قصيرًا، أو يمكن أن تتشارك مجموعة من التحديثات الجزء البطيء (تفريغ قرص، أو إرسال شبكة).
- حين تبني إدارة البيانات الوصفية للعنقود، أو ملحِق سجل، أو آلة حالة إجماع، أو فاعلًا لكل كيان.

## متى لا تستخدمه

- حين تكون التحديثات مستقلة وتلمس بيانات منفصلة، فتكون المعالجة المتوازية آمنة وأسرع. قسّم الحالة وأعطِ كل قسم طابوره بدلًا من طابور واحد لكل شيء.
- حين تكون التحديثات المنفردة بطيئة ولا يمكن تجميعها، فيصبح عامل واحد عنق زجاجة وينفجر تأخير الطابور.
- حين يكون العمل قراءة في الغالب. فتمرير القراءات عبر الكاتب يضيف تأخيرًا بلا مكسب أمان؛ دع القرّاء يرون لقطة غير قابلة للتغيير ينشرها العامل.
- حين توفر معاملة قاعدة بيانات أصلًا العزل الذي تحتاجه، وتعيش الحالة في تلك القاعدة، لا في عمليتك.
- حين تحتاج أولوية أو عدالة بين المستدعين. فطابور بسيط بمبدأ الداخل أولًا يخرج أولًا لا يقدّم أيًّا منهما.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا أقفال، ولا جمود، ولا تحديثات ضائعة على الحالة المحمية | الإنتاجية محدودة بعامل واحد |
| ترتيب واحد حتمي للتحديثات | تحديث بطيء واحد يؤخر كل تحديث خلفه |
| يبقى المستدعون غير محجوبين ويحصلون على مستقبَل | يضيف عمق الطابور تأخيرًا تحت الحمل؛ ويحتاج حدودًا ومراقبة |
| نقطة طبيعية للتثبيت الجماعي والتجميع | يؤثر خطأ في العامل في كل ما في الطابور خلفه ما لم يُعالج لكل عنصر |
| سهل الاستدلال والاختبار الحتمي | القراءات التي تحتاج أحدث حالة يجب أن تصطف أو تقبل لقطة بائتة قليلًا |

التوتر المحوري البساطة والترتيب مقابل التوازي. عامل واحد يجعل الصحة سهلة الرؤية ويعطيك الترتيب الذي تحتاجه السجلات والنسخ المتماثلة، لكنه يضع سقفًا على الإنتاجية. والمخرج المعتاد التشظية: طابور واحد لكل قسم، أو لكل حساب، أو لكل نطاق مفاتيح، فيبقى كل طابور بسيطًا ويعمل النظام ككل بالتوازي. وداخل طابور، أبقِ كل خطوة قصيرة وانقل العمل البطيء (الإدخال والإخراج) إلى خطوة مجمّعة تعمل مرة لكل دفعة.

## ملاحظات التنفيذ

- **طابور التحديث المفرد مقابل الأقفال.** يحمي [كائن المراقب](../كائن-المراقب/) الحالة بجعل المستدعين ينتظرون قفلًا. ويحمي الطابور الحالة بجعل المستدعين يسلّمون العمل. والثاني يتجنب علل ترتيب الأقفال ويناسب الشيفرة اللاتزامنية.
- **طابور التحديث المفرد مقابل نموذج الفاعلين والكائن النشط.** فاعل [نموذج الممثلين](../نموذج-الممثلين/) طابور تحديث مفرد بهوية وصندوق بريد، موسّع إلى ملايين النسخ. ويضع [الكائن النشط](../الكائن-النشط/) الطابور نفسه خلف واجهة استدعاء دوال. وهذا النمط الآلية الدنيا التي يعتمد عليها كلاهما.
- **احصر الطابور.** الطابور بلا حد يخفي الحمل الزائد حتى تنفد الذاكرة. ارفض بخطأ واضح، أو احجب المنتج، حين يمتلئ الطابور.
- **لا تنتظر عقدًا أخرى داخل العامل.** إن احتاج تحديث ردودًا من التابعين، سجّله، وأعد العامل إلى الطابور، وأوقف مستقبَل العميل في [قائمة انتظار الطلبات](../قائمة-انتظار-الطلبات/). وإلا يعطّل تابع بطيء واحد كل تحديث.
- **انشر لقطات غير قابلة للتغيير للقرّاء.** بعد كل مجموعة، يستطيع العامل نشر نسخة مجمدة (أو بنية بيانات دائمة) يستخدمها القرّاء بلا اصطفاف.
- **خطوط أنابيب من الطوابير.** تسلسل الأنظمة الأكبر عدة مراحل أحادية العامل، لكلٍّ طابورها: التحليل، والتطبيق، والحفظ، والاستجابة. وتتبع سلسلة معالجات الطلبات في ZooKeeper هذا الشكل.
- **الاختبار.** لأن العامل هو المعدِّل الوحيد، تستطيع اختباره بإطعامه تسلسل طلبات والتحقق من النتائج والحالة الناتجة، بلا سباقات أو انتظارات.

## استخدامات معروفة

- تشغّل معمارية LMAX منطق عملها على خيط واحد يغذيه المخزن الحلقي Disruptor، كما يصف Martin Fowler.
- ينفذ Redis الأوامر على خيط رئيسي واحد، ولهذا كل أمر ذري.
- يعالج Apache ZooKeeper الطلبات عبر سلسلة من معالجات الطلبات، لكلٍّ طابوره وخيطه.
- يعالج متحكم Apache Kafka، منذ إعادة التصميم في Kafka 1.1، أحداث المتحكم من طابور أحداث أحادي الخيط.
- يقود تنفيذ Raft في etcd آلة حالة Raft من goroutine واحد يتلقى الاقتراحات والرسائل عبر القنوات.
- حلقة أحداث Node.js نفسها طابور تحديث مفرد لشيفرة JavaScript؛ وتبيّن العلة في المشكلة لماذا لا تكفي حالما تنتظر المعالجات الإدخال والإخراج.

## أنماط ذات صلة

- [نموذج الممثلين](../نموذج-الممثلين/): يعمّم الفكرة على فاعلين مستقلين كثيرين أحاديي الخيط بصناديق بريد.
- [الكائن النشط](../الكائن-النشط/): يخفي طابور تحديث مفردًا خلف واجهة كائن عادية.
- [حلقة الأحداث](../حلقة-الأحداث/): موزّع أحادي الخيط؛ وكثيرًا ما يُبنى طابور التحديث المفرد على واحدة.
- [المنتج والمستهلك](../المنتج-والمستهلك/): ترتيب الاصطفاف العام؛ هنا بمستهلك واحد بالضبط.
- [سجل الكتابة المسبقة](../سجل-الكتابة-المسبقة/): يحتاج ترتيبًا واحدًا للإدخالات، يوفره الطابور.
- [دفعة الطلبات](../دفعة-الطلبات/): إفراغ العامل لمجموعة وتفريغه مرة واحدة هو التجميع في جانب الخادم.
- [قائمة انتظار الطلبات](../قائمة-انتظار-الطلبات/): توقف الاستجابات المعتمدة على عقد أخرى حتى لا ينتظر العامل أبدًا.
- [الضغط العكسي](../الضغط-العكسي/): الطابور المحدود هو كيف يدفع العامل المنتجين إلى الخلف.

## المراجع وقراءات إضافية

- Unmesh Joshi، *Patterns of Distributed Systems*، Addison-Wesley، 2023. <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi، «Singular Update Queue»، martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/singular-update-queue.html>
- Martin Fowler، «The LMAX Architecture»، martinfowler.com، 2011. <https://martinfowler.com/articles/lmax.html>
- LMAX، توثيق Disruptor. <https://lmax-exchange.github.io/disruptor/>
- Martin Thompson، «Single Writer Principle»، مدونة Mechanical Sympathy، 2011.
- Douglas C. Schmidt وMichael Stal وHans Rohnert وFrank Buschmann، *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*، Wiley، 2000.
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017. <https://dataintensive.net/>
- ويكيبيديا، «Producer-consumer problem». <https://en.wikipedia.org/wiki/Producer%E2%80%93consumer_problem>
