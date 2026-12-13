---
title: القائد/الأتباع
slug: القائد-الأتباع
category: concurrency
kind: pattern
summary: يتناوب مجمّع خيوط على أن يكون القائد الوحيد الذي ينتظر الحدث التالي؛ ويسلّم القائد القيادة إلى تابع قبل معالجة الحدث بنفسه، فلا طابور ولا تسليم بين الخيوط.
aliases:
  - القائد والتابعون
  - القائد والتابع
  - Leader/Followers
  - Leader/Follower
tags:
  - concurrency
  - posa2
  - thread-pool
  - networking
  - performance
related:
  - نصف-متزامن-نصف-غير-متزامن
  - المفاعل
  - مجمّع-الخيوط
  - المبادر
  - المنتج-والمستهلك
  - سرقة-العمل
  - كائن-المراقب
---
# القائد/الأتباع

## ملخص

القائد والتابعون نموذج تزامن للخوادم التي تقرأ الأحداث من مجموعة مصادر مشتركة. يتناوب مجمّع خيوط: خيط واحد بالضبط، القائد، ينتظر على مصادر الأحداث. وحين يصل حدث، يرقّي القائد أحد التابعين المنتظرين ليكون القائد الجديد، ثم يعالج الحدث بنفسه. ولأن الخيط الذي يكتشف حدثًا هو أيضًا الخيط الذي يعالجه، لا طابور بينهما ولا تمر بيانات من خيط إلى خيط.

## أسماء أخرى

القائد والتابع (Leader/Follower). وفي هذا الفهرس يحمل المعرّف لاحقة `-concurrency` لتمييزه عن مخططات التكرار بالقائد والتابع المستخدمة في قواعد البيانات الموزعة، التي تتشارك الاسم لكنها تحل مشكلة مختلفة.

## الغرض

السماح لعدة خيوط بتشارك مجموعة من مصادر الأحداث بكفاءة بالتناوب على اكتشاف الأحداث، وفك تعددها، وتوزيعها، ومعالجتها، مع تجنب المزامنة، ونسخ البيانات، و[تبديلات السياق](https://en.wikipedia.org/wiki/Context_switch) الناتجة عن تسليم الأحداث من خيط إلى آخر.

## المشكلة

تتلقى بوابة طلبات في شركة وساطة الطلبات من مكاتب التداول عبر بضعة اتصالات TCP طويلة العمر. ويجب فك ترميز كل طلب، وفحصه مقابل حدود المخاطر، وتوجيهه إلى بورصة ضمن ميزانية تأخير صارمة تُقاس بالميكروثواني عند الوسيط وببضع ملي ثوانٍ عند الذيل.

كان التصميم الأول هو الطبيعي: يقرأ خيط إدخال وإخراج الإطارات من المقابس ويضعها في طابور، ويأخذها مجمّع خيوط عمال ويعالجها. وهذا [نصف متزامن/نصف غير متزامن](../نصف-متزامن-نصف-غير-متزامن/)، وهو يعمل. لكن التنميط أظهر أن حصة كبيرة من تأخير كل طلب تُقضى في الطابور نفسه: قفله، وتخصيص عقدة طابور، وإيقاظ عامل نائم، وتحويل المعالج إلى ذلك العامل، الذي يجلب بعدها بايتات الإطار إلى ذاكرة المعالج المؤقتة لديه لأنها قُرئت على نواة أخرى.

التصميم البديهي الآخر، ترك كل عامل يستدعي `read` على المقابس مباشرة، ينكسر بطريقة مختلفة. فخيطان يقرآن تيار TCP نفسه يداخلان البايتات، ومع خيوط كثيرة محجوبة على المقبض نفسه، قد يوقظ حدث واحد كلها ([مشكلة القطيع الهائج](https://en.wikipedia.org/wiki/Thundering_herd_problem)) لتعود كلها إلا واحدًا إلى النوم.

تحتاج طريقة لتتشارك خيوط كثيرة مجموعة من مصادر الأحداث بلا طابور بينها، ودون أن يدوس بعضها بعضًا.

## السياق والقوى المؤثرة

- **التسليمات تكلف تأخيرًا.** كل تمرير لحدث من خيط إلى آخر يضيف قفلًا، وتخصيصًا، وإيقاظًا، وفقدًا لمحلية [الذاكرة المؤقتة للمعالج](https://en.wikipedia.org/wiki/CPU_cache).
- **كثيرًا ما يجب ألا تُقرأ مصادر الأحداث بالتزامن.** قد لا يكون لتيار مؤطر، أو مفكك تعدد مثل `select` أو `epoll`، أو جلسة وسيط رسائل إلا قارئ واحد في كل مرة.
- **ينبغي أن تعمل المعالجة بالتوازي.** حين يُقرأ حدث، ينبغي ألا توقف معالجته قراءة الحدث التالي.
- **إيقاظ كل الخيوط لحدث واحد يهدر المعالج.** ينبغي ألا ينتظر على المصادر إلا خيط واحد في أي لحظة.
- **ينبغي أن يكون عدد الخيوط محدودًا،** مستقلًا عن عدد الاتصالات.

## الحل

احتفظ بمجمّع خيوط ثابت، وأعطِ كل خيط ثلاثة أدوار ممكنة:

- **القائد**: الخيط الوحيد المنتظر على مجموعة المقابض. حين يصل حدث، يأخذه، ويرقّي تابعًا إلى قائد، ويصبح معالجًا.
- **التابعون**: خيوط تنتظر أن تصبح القائد. ولا تلمس مصادر الأحداث.
- **المعالجة**: خيط يعالج حدثًا قرأه بصفته قائدًا. وحين ينتهي، يعود إلى التابعين (أو يصبح قائدًا فورًا إن لم يوجد قائد).

المشاركون الآخرون:

- **مجموعة المقابض**: مصادر الأحداث (المقابس، أو مفكك تعدد، أو قارئ إطارات) التي ينتظر عليها القائد.
- **معالج الحدث**: شيفرة التطبيق التي تعالج حدثًا واحدًا.
- **مجموعة الخيوط**: المزامنة التي تتتبع من القائد وتتيح للتابعين انتظار الترقية. وهي في جوهرها قفل على مجموعة المقابض يحرره القائد فور حصوله على حدث، لا بعد معالجته.

الحركة الأساسية ترتيب العمليات: اكتشف الحدث، ورقِّ القائد التالي، ثم عالج. والترقية قبل المعالجة هي ما يتيح قراءة الحدث التالي بينما يُعالج هذا، والمعالجة في الخيط نفسه هي ما يزيل الطابور.

## البنية

```mermaid
stateDiagram-v2
    [*] --> Follower
    Follower --> Leader: promoted
    Leader --> Processing: event detected, promote a follower
    Processing --> Follower: done, a leader exists
    Processing --> Leader: done, no leader exists
```

يدور كل خيط عبر الحالات الثلاث. وفي أي وقت يوجد قائد واحد على الأكثر. وينتظر التابعون في صف للترقية. وحين يرى القائد حدثًا، يرقّي التابع التالي ويبدأ المعالجة؛ وإن عولج الحدث ولم يكن أي خيط آخر قائدًا حاليًا، يستطيع الخيط أخذ القيادة مباشرة.

## مثال

ينفذ هذا المخطط بـTypeScript البروتوكول بعمال لاتزامنيين يتشاركون تغذية TCP واحدة مسبوقة بالطول. ويجب ألا يكون لقارئ الإطارات قارئان متزامنان أبدًا، وإلا ستتداخل الإطارات. وتحرس القيادة القارئ، وتُحرر لحظة قراءة إطار، حتى لا يؤخر توجيه طلب واحد قراءة التالي أبدًا.

```typescript
import { connect, type Socket } from "node:net";

interface FrameSource {
  readFrame(): Promise<Buffer | null>; // null means the stream ended
}

// Length-prefixed frames over TCP. Not safe for concurrent readers.
class SocketFrameSource implements FrameSource {
  private buffered = Buffer.alloc(0);
  private readonly chunks: AsyncIterator<Buffer>;

  constructor(socket: Socket) {
    this.chunks = socket[Symbol.asyncIterator]();
  }

  async readFrame(): Promise<Buffer | null> {
    for (;;) {
      if (this.buffered.length >= 4) {
        const length = this.buffered.readUInt32BE(0);
        if (this.buffered.length >= 4 + length) {
          const frame = this.buffered.subarray(4, 4 + length);
          this.buffered = this.buffered.subarray(4 + length);
          return frame;
        }
      }
      const { value, done } = await this.chunks.next();
      if (done) return null;
      this.buffered = Buffer.concat([this.buffered, value]);
    }
  }
}

type Handler<E> = (event: E, workerId: number) => Promise<void>;

export class LeaderFollowersPool {
  private leaderTaken = false;
  private readonly followers: Array<() => void> = [];
  private stopping = false;

  constructor(
    private readonly source: FrameSource,
    private readonly handler: Handler<Buffer>,
    private readonly size: number,
  ) {}

  run(): Promise<void> {
    const workers = Array.from({ length: this.size }, (_, id) => this.work(id));
    return Promise.all(workers).then(() => undefined);
  }

  private async becomeLeader(): Promise<void> {
    if (!this.leaderTaken) {
      this.leaderTaken = true;
      return;
    }
    await new Promise<void>((resolve) => this.followers.push(resolve)); // wait as a follower
  }

  // Hand leadership directly to the next follower so no one can slip in between.
  private promoteNewLeader(): void {
    const next = this.followers.shift();
    if (next) next();
    else this.leaderTaken = false;
  }

  private async work(workerId: number): Promise<void> {
    while (true) {
      await this.becomeLeader();
      if (this.stopping) {
        this.promoteNewLeader(); // pass the shutdown along the line
        return;
      }

      let frame: Buffer | null;
      try {
        frame = await this.source.readFrame();
      } catch (error) {
        console.error("feed read failed", error);
        frame = null;
      }
      if (frame === null) this.stopping = true;
      this.promoteNewLeader(); // before processing: the next frame can be read now
      if (frame === null) return;

      try {
        await this.handler(frame, workerId); // processed by the thread that read it
      } catch (error) {
        console.error(`worker ${workerId}: order failed`, error);
      }
    }
  }
}
```

استخدام المجمّع لبوابة الطلبات:

```typescript
interface Order { clientOrderId: string; symbol: string; side: "buy" | "sell"; quantity: number; limitPrice: number }

declare const riskLimits: { check(order: Order): Promise<void> };
declare const exchangeRouter: { route(order: Order): Promise<string> };

const feed = connect({ host: "desk-feed.internal", port: 9400 });
await new Promise<void>((resolve, reject) => feed.once("connect", resolve).once("error", reject));

const pool = new LeaderFollowersPool(
  new SocketFrameSource(feed),
  async (frame, workerId) => {
    const order = JSON.parse(frame.toString("utf8")) as Order;
    await riskLimits.check(order);
    const venueOrderId = await exchangeRouter.route(order);
    console.log(`worker ${workerId}: ${order.clientOrderId} -> ${venueOrderId}`);
  },
  8,
);

await pool.run(); // resolves when the feed closes and every worker has finished
```

ملاحظة عما يُظهره هذا المثال وما لا يُظهره. على حلقة أحداث JavaScript واحدة «الخيوط» مهام لاتزامنية، فالبروتوكول صحيح (قارئ واحد في كل مرة، ومعالجة متداخلة مع القراءة، ولا طابور إطارات) لكن الفائدة الرئيسية، تجنب التسليمات بين خيوط نظام التشغيل وإبقاء البيانات في الذاكرة المؤقتة لنواة واحدة، تحتاج خيوطًا حقيقية. وفي Java، أو C++، أو Rust، أو Go، تستخدم البنية نفسها قفل إقصاء ومتغير شرط لـ`becomeLeader` و`promoteNewLeader`، ويُحجب القائد في `epoll_wait` أو `select` بدلًا من `readFrame`.

## متى تستخدمه

- حين يعالج خادم بخيوط نظام تشغيل حقيقية طلبات قصيرة كثيرة، ويُظهر التنميط الطابور بين خيوط الإدخال والإخراج وخيوط العمال حصةً قابلة للقياس من التأخير.
- حين يجب أن تُقرأ مصادر الأحداث أو يُفك تعددها بخيط واحد في كل مرة، لكن المعالجة تستطيع العمل بالتوازي.
- حين تريد عددًا محدودًا من الخيوط بلا تخصيص لكل حدث على المسار الساخن.
- حين تكون الأحداث مستقلة ويمكن أن يعالجها حتى الإتمام أي خيط تلقاها.

## متى لا تستخدمه

- حين تكون الطلبات طويلة أو ثقيلة على المعالج. فتكلفة التسليم حينها ضوضاء، و[نصف متزامن/نصف غير متزامن](../نصف-متزامن-نصف-غير-متزامن/) أبسط بناءً، ورصدًا، وضبطًا.
- حين تحتاج تخزينًا مؤقتًا بين القراءة والمعالجة، مثلًا لامتصاص الدفقات أو لتطبيق الأولويات. فليس للقائد والتابعين طابور يُخزّن فيه.
- حين يجب معالجة الأحداث على اتصال واحد بالترتيب. فقد يعالج إطارين متتاليين خيطان مختلفان بالتزامن؛ وتحتاج تسلسلًا لكل اتصال فوق ذلك.
- حين تكون بيئة تشغيلك حلقة أحداث واحدة بإدخال وإخراج غير حاجب. فـ[المفاعل](../المفاعل/) يؤدي المهمة بآلية أقل.
- حين يسلّم نظام التشغيل أصلًا كل حدث إلى خيط منتظر واحد بالضبط، كما مع منافذ الإتمام. فـ[المبادر](../المبادر/) فوق تلك الإمكانية يحصل على الفائدة نفسها مجانًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا طابور، ولا تخصيص، ولا تسليم بين الخيوط لكل حدث | أصعب تنفيذًا بشكل صحيح من مجمّع يغذيه طابور |
| تبقى بيانات الحدث في الذاكرة المؤقتة لمعالج الخيط الذي قرأها | لا تخزين مؤقت، فلا ترتيب بالأولوية ولا تنعيم للدفقات |
| يتجنب القطيع الهائج: لا ينتظر على المصادر إلا القائد | يضيع الترتيب عبر الأحداث على مصدر واحد |
| عدد خيوط محدود مستقل عن عدد الاتصالات | تحتاج الترقية نفسها مزامنة، قد تصبح نقطة ساخنة |
| يعمل مع أي مفكك تعدد لا يسمح إلا بمنتظر واحد | أصعب رصدًا: لا عمق طابور لرسمه |

التوتر المحوري بين الكفاءة الخام والمرونة. إزالة الطابور تزيل تكاليفه وتزيل أيضًا فوائده: المخزن المؤقت الذي يمتص الدفقات، والمكان لقياس التراكم، والفصل الذي يتيح ضبط النصفين منفصلين. اختر القائد والتابعين حين تكون قد قست أن التسليم مهم، ونصف تزامني ونصف لاتزامني في غير ذلك.

## ملاحظات التنفيذ

- **رقِّ قبل المعالجة، دائمًا.** إن عالج القائد أولًا، ينهار النمط إلى خيط واحد يؤدي كل العمل.
- **سلّم القيادة مباشرة.** وسم القائد الجديد مختارًا داخل `promoteNewLeader`، كما يفعل المثال بترك `leaderTaken` مضبوطًا. وإلا قد يمسك خيط ينهي عمله القيادة في الفجوة فيصبح لديك قائدان.
- **عطّل المقبض أثناء المعالجة.** حين تكون مجموعة المقابض مفكك تعدد فوق مقابس كثيرة، يجب أن يعلّق القائد المقبس الذي يخدمه (مثلًا بـ`EPOLLONESHOT`) حتى لا يرى القائد الجديد حدث الجاهزية نفسه مجددًا، ثم يعيد تنشيطه بعد المعالجة.
- **أغلق بتمرير العصا.** علم إيقاف زائد الترقية يتيح لكل تابع منتظر الاستيقاظ، ورؤية العلم، وترقية التالي، والخروج.
- **قيّد المجمّع عن قصد.** إن كان كل خيط يعالج، فلا أحد يقود ولا تُقرأ أحداث. حجّم المجمّع بحيث يكون، في الذروة، خيط واحد على الأقل حرًا عادةً.

## استخدامات معروفة

- يوفر وسيط طلبات الكائنات CORBA للوقت الحقيقي TAO وإطار ACE مجمّعات خيوط بالقائد والتابعين؛ ويشحن ACE `ACE_TP_Reactor` الذي يطبق النمط على Reactor.
- يحفّز بحث القائد والتابعين الأصلي النمط بخوادم الاتصالات الأمامية لنظام معالجة معاملات عبر الإنترنت (OLTP) عالي الحجم، وهو الشكل نفسه لبوابة الطلبات أعلاه.
- تستخدم خوادم شبكية عالية الأداء كثيرة تشغّل نسخة `epoll` واحدة مشتركة عبر خيوط العمال تسليمًا بأسلوب القائد والتابعين، أحيانًا ضمنيًا عبر `EPOLLEXCLUSIVE` أو `EPOLLONESHOT`.

## أنماط ذات صلة

- [نصف متزامن/نصف غير متزامن](../نصف-متزامن-نصف-غير-متزامن/): البديل القائم على الطابور؛ أبسط وأكثر مرونة، بكلفة تسليم لكل حدث.
- [المفاعل](../المفاعل/): يفك تعدد الأحداث ويوزعها في خيط واحد؛ ويتيح القائد والتابعون لعدة خيوط تشارك مجموعة مقابض Reactor بالتناوب.
- [المبادر](../المبادر/): مع منافذ الإتمام، يؤدي نظام التشغيل مهمة القائد بتسليم كل إتمام إلى خيط واحد.
- [مجمّع الخيوط](../مجمّع-الخيوط/): القائد والتابعون مجمّع خيوط تجلب فيه الخيوط عملها بنفسها بدلًا من أخذه من طابور.
- [المنتج والمستهلك](../المنتج-والمستهلك/): الشكل الذي يتجنبه القائد والتابعون عمدًا.
- [سرقة العمل](../سرقة-العمل/): طريقة أخرى لتقليل تنافس الطوابير، بإعطاء كل خيط طابوره.
- [كائن المراقب](../كائن-المراقب/): الطريقة المعتادة لتنفيذ بروتوكول الترقية بخيوط حقيقية.

## المراجع وقراءات إضافية

- Douglas C. Schmidt وMichael Stal وHans Rohnert وFrank Buschmann، *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*، Wiley، 2000. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/> يغطي الفصل 5 القائد والتابعين.
- Douglas C. Schmidt وCarlos O'Ryan وMichael Kircher وIrfan Pyarali وFrank Buschmann، «Leader/Followers: A Design Pattern for Efficient Multi-threaded I/O Demultiplexing and Dispatching»، مؤتمر Pattern Languages of Programs (PLoP)، 2000. <https://www.dre.vanderbilt.edu/~schmidt/PDF/lf.pdf>
- Douglas C. Schmidt وStephen D. Huston، *C++ Network Programming, Volume 2: Systematic Reuse with ACE and Frameworks*، Addison-Wesley، 2002.
- Dan Kegel، «The C10K problem». <http://www.kegel.com/c10k.html>
- مشروع Linux man-pages، «epoll(7)». <https://man7.org/linux/man-pages/man7/epoll.7.html>
- ويكيبيديا، «Thundering herd problem». <https://en.wikipedia.org/wiki/Thundering_herd_problem>
