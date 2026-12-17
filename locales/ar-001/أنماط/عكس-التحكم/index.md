---
title: عكس التحكم
slug: عكس-التحكم
category: object-oriented-design
kind: pattern
summary: دع إطار عمل أو حاوية يملك تدفق التحكم ويستدعي شيفرتك في اللحظات المناسبة، بدلًا من أن تستدعي شيفرتك مكتبة خطوة بخطوة.
aliases:
  - عكس التحكم
  - IoC
  - مبدأ هوليوود
  - Inversion of Control
  - Hollywood Principle
tags:
  - frameworks
  - callbacks
  - extensibility
  - decoupling
related:
  - حقن-التبعيات
  - مبدأ-هوليوود
  - طريقة-القالب
  - محدّد-موقع-الخدمات
  - المراقب
  - الإضافة
  - حلقة-الأحداث
  - مبدأ-عكس-التبعية
---
# عكس التحكم

## ملخص

يقلب عكس التحكم (IoC) مَن يمسك بالزمام. في الشيفرة العادية، يستدعي برنامجك دوال المكتبة بالترتيب الذي يختاره. وتحت عكس التحكم، يشغّل إطار العمل الحلقة الرئيسية ويستدعي شيفرتك عبر استدعاءات الرد، أو الطرق القابلة لإعادة التعريف، أو المعالجات المسجّلة حين يحدث شيء. توفّر شيفرتك الأجزاء التي تتغير؛ ويوفّر إطار العمل التدفق الذي لا يتغير.

## أسماء أخرى

IoC، و[مبدأ هوليوود](../مبدأ-هوليوود/) («لا تتصل بنا، سنتصل بك»). يتتبع مارتن فاولر المصطلح إلى ورقة رالف جونسون (Ralph Johnson) وبرايان فوت (Brian Foote) عام 1988 «Designing Reusable Classes»، وصياغة هوليوود إلى ورقة لريتشارد سويت (Richard Sweet) عن بيئة البرمجة Mesa.

## الغرض

نقل التدفق العام للتطبيق (متى يبدأ، وماذا يفعل بعد ذلك، وكيف يعالج الإخفاق، ومتى يتوقف) إلى شيفرة قابلة لإعادة الاستخدام، وترك الشيفرة الخاصة بالتطبيق تنضم إلى ذلك التدفق عند نقاط توسيع محددة.

## المشكلة

يشغّل فريقك دزينة من العمّال في الخلفية. كلٌّ منهم يرسل الفواتير، أو يزامن المخزون، أو يُنهي صلاحية السلال. وكُتب كلٌّ منهم سكربتًا بحلقته الخاصة:

```typescript
while (true) {
  const msg = await queue.receive("invoices");
  if (!msg) { await sleep(1_000); continue; }
  try {
    await sendInvoice(JSON.parse(msg.body));
    await queue.ack(msg);
  } catch (err) {
    console.error(err);
    // retry? dead-letter? nobody remembers what this worker does
  }
}
```

كل نسخة مختلفة قليلًا. واحدة تعيد المحاولة إلى الأبد، وواحدة لا تعيد المحاولة أبدًا، وواحدة تنسى الإقرار بعد النجاح فتعيد معالجة كل رسالة. ولا يتوقف أيٌّ منها بنظافة عند `SIGTERM`، فتُسقط عمليات النشر العمل الجاري. وإضافة المقاييس تعني تحرير اثنتي عشرة حلقة. والجزء المثير من كل عامل (ماذا يفعل برسالة فاتورة واحدة) خمسة أسطر، مدفونة في خمسين سطرًا من السباكة يعيد الجميع كتابتها ولا يتقنها أحد تمامًا.

ينبغي أن تُكتب السباكة مرة واحدة. والسؤال هو كيف تصل الأسطر الخمسة المثيرة إلى التشغيل داخلها.

## السياق والقوى المؤثرة

- **التدفق واحد، والخطوات تختلف.** الاستقبال، وفك الترميز، والمعالجة، والإقرار، وإعادة المحاولة، والإيقاف متطابقة عبر العمّال؛ ولا يتغير إلا «المعالجة».
- **تدفق التحكم هو حيث تختبئ الأخطاء.** إعادة المحاولة والمهل والترتيب والإيقاف دقيقة. وجعلها مركزية يصلحها في كل مكان.
- **ينبغي أن يركّز مطوّرو التطبيقات على منطق المجال.** ينبغي ألا يحتاجوا إلى فهم بروتوكول الطابور لإرسال فاتورة.
- **يجب أن تكون نقاط التوسيع مستقرة.** حين تنضم فرق كثيرة إلى إطار عمل، يصبح تغيير عقد استدعاء الرد مكلفًا.
- **التدفق المعكوس أصعب في التتبع.** حين يستدعيك إطار العمل، لا تستطيع قراءة البرنامج من أعلاه إلى أسفله؛ وتحتاج إلى معرفة دورة حياة إطار العمل.
- **تصحيح الأخطاء يعبر حدودًا.** تبدأ تتبعات المكدس داخل إطار العمل، وترتيب الاستدعاءات موثّق لا مرئي.

## الحل

اكتب التدفق مرة واحدة، إطارَ عمل، وعرّف نقاط توسيع تُستدعى عندها شيفرة التطبيق. يسجّل التطبيق شيفرته أو يوفّرها؛ ويقرر إطار العمل متى يستدعيها. وهذا هو الفرق الجوهري بين المكتبة و[إطار عمل البرمجيات](https://en.wikipedia.org/wiki/Software_framework): أنت تستدعي المكتبة، وإطار العمل يستدعيك.

هناك عدة آليات للعكس، وعكس التحكم هو اسم ما تشترك فيه:

- **استدعاءات الرد والمعالجات**: تمرر دالة أو كائنًا يطبّق واجهة، ويستدعيه إطار العمل عند الأحداث. وهذا الشكل الأكثر شيوعًا في TypeScript، من `addEventListener` إلى معالجات مسارات HTTP. انظر [استدعاء الرد](https://en.wikipedia.org/wiki/Callback_(computer_programming)).
- **نقاط ارتكاز الاشتقاق**: يعرّف إطار العمل خوارزمية في صنف أساسي وتعيد أنت تعريف الخطوات، وهذه [طريقة القالب](../طريقة-القالب/).
- **حلقات الأحداث والمراقبون**: يملك إطار العمل [حلقة الأحداث](../حلقة-الأحداث/) ويوزّع الأحداث على [المراقبين](../المراقب/) المسجّلين.
- **حقن التبعيات**: تتحكم حاوية في إنشاء كائناتك وتوصيلها بدلًا من أن تنشئ كائناتك متعاونيها. وهذا [حقن التبعيات](../حقن-التبعيات/)، شكل أضيق من عكس التحكم مطبّق على الحصول على التبعيات.
- **الإضافات**: يكتشف المضيف وحدتك ويحمّلها ويستدعي نقاط دخولها، كما في نمط [الإضافة](../الإضافة/).

المشاركون هم:

- **إطار العمل (المضيف)**: يملك الحلقة الرئيسية أو دورة الحياة والسياسات المحيطة بها.
- **نقطة التوسيع**: العقد الذي يستدعيه إطار العمل، مثل واجهة، أو نوع استدعاء رد، أو طريقة مجردة.
- **مكوّن التطبيق**: شيفرتك، التي تطبّق نقطة التوسيع.
- **التسجيل**: كيف يصل المكوّن إلى إطار العمل (معامل مُنشئ، أو استدعاء `register()`، أو مزخرف، أو تهيئة، أو اكتشاف).

## البنية

```mermaid
sequenceDiagram
    participant Main as Application main
    participant Runner as JobRunner (framework)
    participant Queue
    participant Handler as InvoiceHandler (your code)
    Main->>Runner: register("invoices", handler)
    Main->>Runner: start()
    loop until stopped
        Runner->>Queue: receive()
        Queue-->>Runner: message
        Runner->>Handler: handle(payload, context)
        Handler-->>Runner: resolved or thrown
        Runner->>Queue: ack() or retry / dead-letter
    end
    Main->>Runner: stop() on SIGTERM
    Runner->>Runner: drain in-flight jobs
```

يجري التطبيق استدعاءين إلى إطار العمل: التسجيل والبدء. وبعد ذلك تتجه الأسهم في الاتجاه الآخر. يملك المشغّل الحلقة، ويقرر متى يستدعي المعالج، ويفسّر النتيجة، ويطبّق سياسة إعادة المحاولة والإقرار. ولا يرى المعالج الطابور أبدًا ولا يقرر أبدًا ما يحدث بعد أن يعود.

## مثال

يعرّف جانب إطار العمل نقطة التوسيع ودورة الحياة. تتلقى المعالجات حمولة مفكوكة الترميز وسياقًا صغيرًا؛ وكل ما عدا ذلك مهمة المشغّل.

```typescript
interface QueueMessage { id: string; body: string; attempt: number }

interface Queue {
  receive(topic: string, waitMs: number): Promise<QueueMessage | undefined>;
  ack(topic: string, id: string): Promise<void>;
  retryLater(topic: string, id: string, delayMs: number): Promise<void>;
  deadLetter(topic: string, id: string, reason: string): Promise<void>;
}

export interface JobContext {
  attempt: number;
  signal: AbortSignal;
  log(message: string): void;
}

export interface JobHandler<T> {
  decode(body: string): T;
  handle(payload: T, ctx: JobContext): Promise<void>;
  maxAttempts?: number;
}

export class JobRunner {
  readonly #handlers = new Map<string, JobHandler<unknown>>();
  readonly #stop = new AbortController();
  readonly #loops: Promise<void>[] = [];

  constructor(private readonly queue: Queue) {}

  register<T>(topic: string, handler: JobHandler<T>): this {
    this.#handlers.set(topic, handler as JobHandler<unknown>);
    return this;
  }

  start(): void {
    for (const [topic, handler] of this.#handlers) {
      this.#loops.push(this.#run(topic, handler));
    }
  }

  async stop(): Promise<void> {
    this.#stop.abort();
    await Promise.all(this.#loops); // let in-flight jobs finish
  }

  async #run(topic: string, handler: JobHandler<unknown>): Promise<void> {
    const signal = this.#stop.signal;
    while (!signal.aborted) {
      const msg = await this.queue.receive(topic, 5_000);
      if (!msg) continue;

      const ctx: JobContext = {
        attempt: msg.attempt,
        signal,
        log: (m) => console.log(`[${topic}:${msg.id}] ${m}`),
      };
      try {
        await handler.handle(handler.decode(msg.body), ctx);
        await this.queue.ack(topic, msg.id);
      } catch (err) {
        const reason = err instanceof Error ? err.message : String(err);
        if (msg.attempt >= (handler.maxAttempts ?? 5)) {
          await this.queue.deadLetter(topic, msg.id, reason);
        } else {
          await this.queue.retryLater(topic, msg.id, 2 ** msg.attempt * 1_000);
        }
      }
    }
  }
}
```

صار جانب التطبيق الآن منطق مجال فقط. يطبّق نقطة التوسيع ويسلّمها إلى إطار العمل:

```typescript
interface InvoiceRequested { orderId: string; customerEmail: string; totalCents: number }

interface InvoiceService {
  render(orderId: string, totalCents: number): Promise<Uint8Array>;
  email(to: string, pdf: Uint8Array, signal: AbortSignal): Promise<void>;
}

class SendInvoiceHandler implements JobHandler<InvoiceRequested> {
  readonly maxAttempts = 3;
  constructor(private readonly invoices: InvoiceService) {}

  decode(body: string): InvoiceRequested {
    const data = JSON.parse(body) as Partial<InvoiceRequested>;
    if (!data.orderId || !data.customerEmail || typeof data.totalCents !== "number") {
      throw new Error("malformed InvoiceRequested message");
    }
    return data as InvoiceRequested;
  }

  async handle(msg: InvoiceRequested, ctx: JobContext): Promise<void> {
    const pdf = await this.invoices.render(msg.orderId, msg.totalCents);
    await this.invoices.email(msg.customerEmail, pdf, ctx.signal);
    ctx.log(`invoice sent for ${msg.orderId} (attempt ${ctx.attempt})`);
  }
}

// main.ts
declare const queue: Queue;
declare const invoiceService: InvoiceService;

const runner = new JobRunner(queue)
  .register("invoices", new SendInvoiceHandler(invoiceService));

runner.start();
process.once("SIGTERM", () => void runner.stop().then(() => process.exit(0)));
```

لاحظ ما انتقل. إعادة المحاولة مع التراجع، والإرسال إلى طابور الرسائل الميتة، والإقرار، والإيقاف المنظّم صارت موجودة في مكان واحد وصحيحة لكل عامل. ويمكن اختبار المعالج وحدةً باستدعاء `handle` مباشرة بسياق مزيف. ولأن `SendInvoiceHandler` تتلقى `InvoiceService` عبر مُنشئها، يُظهر المثال أيضًا الشكل الأضيق من عكس التحكم، حقن التبعيات، يعيش مرتاحًا داخل الشكل الأوسع.

## متى تستخدمه

- حين تتشارك مكوّنات كثيرة دورة الحياة نفسها أو تدفق التحكم نفسه (معالجة الطلبات، ومعالجة المهام، وأحداث الواجهة، وتنفيذ الاختبارات) ولا تختلف إلا في خطوات قليلة.
- حين يتضمن التدفق سياسات دقيقة مثل إعادة المحاولة، والترتيب، وحدود التزامن، والمعاملات، أو الإيقاف، ينبغي تطبيقها مرة واحدة وبشكل صحيح.
- حين تبني إطار عمل أو حزمة تطوير أو منصة توسّعها فرق أخرى دون تعديلها.
- حين يكون البرنامج تفاعليًا بطبيعته: ينتظر الأحداث (طلبات HTTP، والرسائل، والنقرات، والمؤقتات) ويستجيب لها.
- حين تريد أن تكون شيفرة التطبيق قابلة للاختبار بمعزل عن البنية التحتية التي تقودها.

## متى لا تستخدمه

- حين يكون التدفق فريدًا لبرنامج واحد ويُستبعد أن يُعاد استخدامه. فالسكربت البسيط من أعلى إلى أسفل أسهل في القراءة وتصحيح الأخطاء من إطار عمل منزلي الصنع.
- حين يكون تدفق التحكم نفسه هو منطق الأعمال (مطابقة محددة متعددة الخطوات بقواعد متفرعة). فإخفاؤه داخل إطار عمل يحجب ما يحتاج القرّاء أكثر شيء إلى رؤيته؛ اكتبه [نص المعاملة](../نص-المعاملة/) مباشرًا أو سير عمل صريحًا.
- حين لا تحتاج إلا إلى الحصول على التبعيات بطريقة مختلفة. فذلك [حقن التبعيات](../حقن-التبعيات/) أو [محدّد موقع الخدمات](../محدّد-موقع-الخدمات/)؛ ولا تحتاج إلى عكس التدفق كله.
- حين لا يتحكم فريقك في دورة حياة إطار العمل ولا يفهمها. فإطار عمل غير مألوف يستدعي شيفرتك بترتيبات غير موثقة ينتج أخطاء «سحرية».
- حين يتطلب الأداء تحكمًا محكمًا في الجدولة والتخصيص سيسلبه إطار عمل عام.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يُكتب التدفق العام وسياساته الصعبة ويُصلح مرة واحدة | تدفق البرنامج ضمني؛ يجب أن تتعلم دورة حياة إطار العمل لتتبعه |
| شيفرة التطبيق صغيرة، ومركّزة على المجال، وسهلة الاختبار | تبدأ تتبعات المكدس وتصحيح الأخطاء داخل شيفرة لم تكتبها |
| اتساق عبر المكوّنات (كل عامل يعيد المحاولة بالطريقة نفسها) | تقيّدك نقاط التوسيع؛ وكل ما لم يتوقعه إطار العمل يصبح محرجًا |
| تنضم المكوّنات الجديدة دون تغيير إطار العمل | تغيير عقد نقطة توسيع يؤثر في كل إضافة وكل فريق |
| يتيح إعادة الاستخدام على مستوى المعمارية، لا الدوال فقط | يسهل الإفراط في الهندسة: «إطار عمل» مبني لحالة استخدام واحدة |

التوتر المحوري بين إعادة استخدام التحكم ورؤية التحكم. يجعل إطار العمل الشيء الصحيح تلقائيًا بانتزاع التدفق منك، وهذا بالضبط ما يجعل البرنامج أصعب في التتبع حين يسوء شيء. اعكس التحكم حيث يكون التدفق عامًا حقًا ومفهومًا جيدًا، وأبقِ نقاط التوسيع قليلة وموثقة، وأبقِ قرارات المجال في شيفرتك لا في تهيئة إطار العمل.

## ملاحظات التنفيذ

- **أبقِ نقاط التوسيع ضيقة.** طريقة `handle(payload, ctx)` واحدة أسهل في إبقائها مستقرة من صنف أساسي بعشر نقاط ارتكاز قابلة لإعادة التعريف.
- **فضّل التركيب على الوراثة لنقاط الارتكاز.** واجهات استدعاء الرد والمعالجات المحقونة أسهل في الاختبار والجمع من تسلسل [طريقة القالب](../طريقة-القالب/) عميق. واستخدم نقاط ارتكاز الاشتقاق حين يحتاج إطار العمل فعلًا إلى هيكل خوارزمية ثابت.
- **مرّر كائن سياق.** امنح المعالجات ما تحتاجه من إطار العمل (رقم المحاولة، وإشارة الإلغاء، والمسجّل) عبر معامل صريح بدلًا من المتغيرات العامة. وأضف حقولًا إلى السياق دون كسر تواقيع المعالجات.
- **عرّف العقد للأخطاء والإلغاء.** قل ماذا يحدث حين يرمي معالج استثناءً، أو يتعلق، أو يتجاهل `AbortSignal`. فأغلب أخطاء أطر العمل أخطاء دورة حياة.
- **وثّق دورة الحياة تسلسلًا.** مخطط لما يُستدعى، وبأي ترتيب، وعلى أي مسار إخفاق يفيد المستخدمين أكثر من صفحات مرجع الواجهة البرمجية.
- **لا تساوِ عكس التحكم بحاويات حقن التبعيات.** كتب فاولر مقالة 2004 التي سمّت حقن التبعيات تحديدًا لأن «حاوية IoC» كانت مبهمة جدًا: كل إطار عمل يعكس التحكم بطريقة ما. استخدم عكس التحكم للفكرة العامة وحقن التبعيات لحالة توصيل التبعيات.
- **اختبر الجانبين.** اختبر المعالجات مباشرة كائنات عادية. واختبر إطار العمل بمعالجات مزيفة ترمي استثناءات وتتعلق وتنجح، لإثبات سياساته.

## استخدامات معروفة

- تملك أطر الويب مثل Express وASP.NET Core وSpring MVC حلقة خادم HTTP وتستدعي معالجات مساراتك والبرمجيات الوسيطة.
- تشغّل أدوات الواجهات وDOM المتصفح حلقة أحداث وتستدعي المستمعين المسجّلين؛ ويستدعي React مكوّناتك حين يقرر العرض.
- تكتشف مشغّلات الاختبار (JUnit وxUnit وJest و`node:test`) دوال اختبارك وتستدعيها، مع نقاط ارتكاز الإعداد والتفكيك حول كلٍّ منها.
- تدير حاويات Servlet دورة حياة الـservlets عبر استدعاءات الرد `init` و`service` و`destroy`.
- تجمع Spring وAngular وNestJS والمضيف العام في .NET دورات حياة يقودها إطار العمل مع حاويات حقن التبعيات.
- تعكس أنظمة التشغيل التحكم لمعالجات الإشارات وإجراءات خدمة المقاطعات.

## أنماط ذات صلة

- [حقن التبعيات](../حقن-التبعيات/): عكس التحكم مطبّقًا على إنشاء التبعيات وتوصيلها.
- [مبدأ هوليوود](../مبدأ-هوليوود/): مبدأ التصميم «لا تتصل بنا، سنتصل بك»، الصيغة الشعارية لعكس التحكم.
- [طريقة القالب](../طريقة-القالب/): عكس التحكم عبر الوراثة؛ يستدعي الصنف الأساسي خطواتك المعاد تعريفها.
- [محدّد موقع الخدمات](../محدّد-موقع-الخدمات/): بديل لحقن التبعيات للحصول على التبعيات؛ يعكس أقل، لأن شيفرتك ما زالت تطلب.
- [المراقب](../المراقب/): آلية شائعة لعكس التحكم؛ يستدعي الموضوع المراقبين المسجّلين حين تقع الأحداث.
- [الإضافة](../الإضافة/): يحمّل المضيف شيفرتك ويستدعيها عبر نقطة توسيع محددة.
- [حلقة الأحداث](../حلقة-الأحداث/): بنية وقت التشغيل الكامنة خلف أغلب عكس التحكم في JavaScript وأطر الواجهات.
- [مبدأ عكس التبعية](../مبدأ-عكس-التبعية/): فكرة مختلفة باسم مشابه؛ تتعلق باتجاه تبعيات الشيفرة المصدرية، لا باتجاه تدفق التحكم.

## المراجع وقراءات إضافية

- Ralph E. Johnson وBrian Foote، «Designing Reusable Classes»، *Journal of Object-Oriented Programming*، 1(2)، 1988. النقاش المبكر لأطر العمل التي تستدعي شيفرة التطبيق.
- Martin Fowler، «InversionOfControl»، مدونة martinfowler.com، 2005. تاريخ قصير للمصطلح ولمبدأ هوليوود. <https://martinfowler.com/bliki/InversionOfControl.html>
- Martin Fowler، «Inversion of Control Containers and the Dependency Injection pattern»، martinfowler.com، 2004. <https://martinfowler.com/articles/injection.html>
- Richard E. Sweet، «The Mesa Programming Environment»، *ACM SIGPLAN Notices*، 1985. يستشهد بها فاولر مصدرًا لـ«قانون هوليوود».
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. الطريقة القالبية ونقاش أطر العمل مقابل أطقم الأدوات.
- Mark Seemann وSteven van Deursen، *Dependency Injection Principles, Practices, and Patterns*، Manning، 2019. <https://www.manning.com/books/dependency-injection-principles-practices-patterns>
- ويكيبيديا، «Inversion of control». <https://en.wikipedia.org/wiki/Inversion_of_control>
- التوثيق المرجعي لـSpring Framework، «Introduction to the Spring IoC Container and Beans». <https://docs.spring.io/spring-framework/reference/core/beans/introduction.html>
