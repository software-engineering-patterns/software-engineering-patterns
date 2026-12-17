---
title: الأنظمة التفاعلية
slug: الأنظمة-التفاعلية
category: architecture
kind: pattern
summary: ابنِ الأنظمة من مكوّنات تتواصل برسائل غير متزامنة، فيبقى الكل مستجيبًا تحت الحمل والإخفاق بكونه مرنًا أمام الأعطال، ومطّاطًا، وموجهًا بالرسائل.
aliases:
  - الأنظمة التفاعلية
  - المعمارية التفاعلية
  - البيان التفاعلي
  - Reactive Systems
  - Reactive architecture
  - Reactive Manifesto
tags:
  - distributed-systems
  - resilience
  - scalability
  - messaging
related:
  - نموذج-الممثلين
  - الضغط-العكسي
  - شجرة-المشرفين
  - دعه-ينهار
  - الحاجز-المانع
  - قاطع-الدائرة
  - المعمارية-الموجهة-بالأحداث
  - موازنة-الحمل-عبر-الطوابير
---
# الأنظمة التفاعلية

## ملخص

النظام التفاعلي معمارية لا تتحدث مكوّناتها إلا عبر رسائل غير متزامنة، وتحتوي إخفاقاتها، وتضيف السعة أو تزيلها مع تغير الحمل، حتى يواصل النظام ككل الإجابة على المستخدمين بسرعة. ويسمّي البيان التفاعلي أربع خصائص: الاستجابة، والمرونة أمام الأعطال، والمطاطية، والتوجه بالرسائل. وتمرير الرسائل الوسيلة، والمطاطية والمرونة الشكلان، والاستجابة القيمة التي يراها المستخدم.

## أسماء أخرى

المعمارية التفاعلية. وكثيرًا ما يُشار إلى الأسلوب بوثيقته المؤسسة، البيان التفاعلي.

## الغرض

إبقاء النظام مستجيبًا، أي يجيب ضمن زمن محدود، حتى حين تخفق أجزاء منه وحين يرتفع الحمل أو ينخفض بحدة، بتصميم كل مكوّن ليكون معزولًا، وغير متزامن، ومراقَبًا، وقادرًا على دفع مستدعيه إلى الخلف.

## المشكلة

تخوّل منصة مدفوعات معاملات البطاقات للمتاجر الإلكترونية. بُنيت بالأسلوب المتزامن المعتاد: يأخذ كل طلب HTTP وارد خيطًا، ويستدعي خدمة الاحتيال، ويستدعي بوابة شبكة البطاقات، ويكتب إلى قاعدة البيانات، ويعود. وتحت الحمل العادي، تجيب في 150 ميلي ثانية.

في المساء الأول من تخفيضات كبيرة، تتضاعف الحركة ثلاث مرات. وتتباطأ بوابة شبكة البطاقات، التي يتشاركها كل التجار، من 80 ميلي ثانية إلى ثانيتين لكل استدعاء. والآن ينتظر كل خيط طلب ثانيتين، وتمتلئ مجموعة الخيوط، وتصطف الطلبات أمامها، وينمو الطابور بلا حد. ويتسلق زمن الاستجابة متجاوزًا مهل المتاجر البالغة 10 ثوانٍ، فتعيد المتاجر المحاولة، ما يضيف حملًا أكثر. وتبدأ خدمة الاحتيال، التي كانت سليمة، بانتهاء مهلها أيضًا، لأن مستدعيها كلهم عالقون. ويضيف التوسع التلقائي نسخًا، لكن كل نسخة جديدة تُحجب أيضًا على البوابة البطيئة نفسها وتنضم إلى الكومة. وتصطدم عملية عامل واحدة بخطأ نفاد الذاكرة من الطابور غير المحدود وتُسقط معها 4,000 طلب قيد المعالجة.

لا شيء هنا خلل غريب. صُمم النظام ليعمل حين يكون كل شيء سريعًا وسليمًا، وحوّلت بنيته المتزامنة، المقترنة بإحكام، غير المحدودة تبعية بطيئة واحدة إلى توقف على مستوى المنصة.

## السياق والقوى المؤثرة

- **المستخدمون يحكمون بالاستجابة.** الإجابة البطيئة كثيرًا ما تكون أسوأ من «حاول مجددًا بعد قليل» سريعة وصادقة.
- **الإخفاق طبيعي.** تنقسم الشبكات، وتتباطأ التبعيات، وتنهار العمليات. والتصميم الذي يفترض خلاف ذلك يخفق بشكل سيئ.
- **الحمل غير متساوٍ.** تنتج التخفيضات، والمهام الدفعية، واللحظات الفيروسية قممًا بأضعاف المتوسط.
- **الحجب يقيّد الموارد.** الخيوط، والاتصالات، والذاكرة المحجوزة أثناء الانتظار لا تستطيع خدمة أحد آخر.
- **الطوابير غير المحدودة تخفي الحمل الزائد** حتى تنفد الذاكرة، ثم تخفق دفعة واحدة.
- **اللاتزامن أصعب برمجةً وتصحيحًا** من الاستدعاءات المستقيمة، ويحتاج ترتيب الرسائل، وتسليمها، وتتبعها كلها إلى تصميم متعمد.

## الحل

يصف البيان التفاعلي، الذي نشره جوناس بونير، وديف فارلي، ورولاند كون، ومارتن طومسون عام 2014، أربع خصائص يعزز بعضها بعضًا:

- **مستجيب.** يستجيب النظام في الوقت المناسب حين يمكن، بحدود زمن استجابة متسقة. وهذا الهدف.
- **مرن أمام الأعطال.** يبقى النظام مستجيبًا في وجه الإخفاق. تُحتوى الإخفاقات داخل المكوّنات، وتُعزل بعضها عن بعض، ويستعيدها المشرفون لا المستدعي.
- **مطّاط.** يبقى النظام مستجيبًا تحت حمل متغير بإضافة الموارد وإزالتها، ما يتطلب ألا يكون للمكوّنات عنق زجاجة مركزي وأن تكون قابلة للنسخ.
- **موجه بالرسائل.** تتفاعل المكوّنات عبر [تمرير الرسائل](https://en.wikipedia.org/wiki/Message_passing) غير المتزامن. وهذا يمنح الاقتران الفضفاض، وشفافية الموقع، والعزل، والقدرة على تطبيق [الضغط العكسي](../الضغط-العكسي/) بمراقبة طوابير الرسائل وتحديدها.

عمليًا، المشاركون:

- **المكوّنات** (كثيرًا ممثلون أو خدمات) تملك حالتها وتعالج رسالة واحدة في كل مرة من صندوق بريد محدود، كما في [نموذج الممثلين](../نموذج-الممثلين/).
- **صناديق البريد أو الطوابير المحدودة** تجعل الحمل الزائد مرئيًا وتتيح لمكوّن رفض العمل الوارد أو إبطاءه.
- **المشرفون** يراقبون المكوّنات ويعيدون تشغيلها إلى حالة جيدة معروفة حين تخفق، وفق [دعه ينهار](../دعه-ينهار/) ومنظمين في [شجرة المشرفين](../شجرة-المشرفين/).
- **المهل والاستجابات سريعة الإخفاق**، حتى يكتمل كل طلب في وقته أو يحصل على إجابة صريحة.
- **المجموعات المطاطة** من العمال المنسوخين التي تنمو وتنكمش مع عمق الطابور.

لا تخلط الأنظمة التفاعلية بـ[البرمجة التفاعلية](https://en.wikipedia.org/wiki/Reactive_programming). البرمجة التفاعلية أسلوب لكتابة الشيفرة بتيارات بيانات غير متزامنة، كما في RxJS أو Project Reactor. وهي أداة مفيدة *داخل* مكوّن، لكن خدمة واحدة مكتوبة بالمراقَبات ليست نظامًا تفاعليًا إن كانت لها مخازن مؤقتة غير محدودة، ولا إشراف، وقاعدة بيانات مشتركة يُحجب عليها كل شيء. والنظام التفاعلي أيضًا أكثر تحديدًا من [المعمارية الموجهة بالأحداث](../المعمارية-الموجهة-بالأحداث/): الأحداث نوع واحد من الرسائل، لكن التصميم التفاعلي يضيف مطالب صريحة عن الموارد المحدودة، واحتواء الإخفاق، والمطاطية.

## البنية

```mermaid
flowchart LR
    Client -->|request| Edge[Edge: timeout, admission]
    Edge -->|message| MB[[Bounded mailbox]]
    MB --> W1[Worker 1]
    MB --> W2[Worker 2]
    MB -.->|scale out on depth| W3[Worker n]
    SUP[Supervisor] -. restarts .-> W1
    SUP -. restarts .-> W2
    W1 --> GW[Card gateway, behind circuit breaker]
    W2 --> GW
    Edge -->|full: reject fast| Client
```

تحوّل الحافة كل طلب إلى رسالة بمهلة نهائية وتعرضها على صندوق بريد محدود. فإن كان صندوق البريد ممتلئًا، ترفض الحافة فورًا باستجابة «مشغول» واضحة، وهذا ضغط عكسي يصل إلى العميل. ويأخذ العمال الرسائل، ويعالجونها، ويردون بشكل غير متزامن. وحين يتعمق صندوق البريد، تضيف المجموعة عمالًا حتى حد؛ وحين يُفرَّغ، يتقاعد العمال الزائدون. ويستبدل مشرف أي عامل ينهار، فلا تسمم رسالة سيئة واحدة أو اتصال تالف البقية. وتجلس الاستدعاءات إلى التبعية البطيئة خلف [قاطع الدائرة](../قاطع-الدائرة/)، فتنتج بوابة مخفقة إخفاقات سريعة صريحة بدلًا من انتظارات متراكمة.

## مثال

يجمع هذا المكوّن الخصائص الأربع في عملية واحدة: صندوق بريد محدود للضغط العكسي، ومهل نهائية لكل رسالة للاستجابة، ومجموعة عمال مطاطة، وعمال مراقَبون يُستبدلون بعد الانهيار. وفي نظام إنتاج سيأتي كل جزء عادةً من بيئة تشغيل مثل Akka أو Erlang/OTP، أو من بنية تحتية مثل وسيط رسائل وموسّع تلقائي؛ ويبقى شكل الشيفرة نفسه.

```typescript
export class OverloadedError extends Error {}
export class DeadlineExceededError extends Error {}
export class EscalatedError extends Error {}

interface Envelope<T, R> {
  message: T;
  deadline: number;
  resolve: (result: R) => void;
  reject: (error: Error) => void;
}

interface Worker<T, R> {
  handle(message: T): Promise<R>;
}

interface ComponentOptions<T, R> {
  name: string;
  mailboxCapacity: number;
  minWorkers: number;
  maxWorkers: number;
  maxRestartsPerMinute: number;
  createWorker: () => Worker<T, R>; // a fresh worker has clean state
  onEscalate: (name: string, error: Error) => void;
}

export class ReactiveComponent<T, R> {
  private readonly mailbox: Envelope<T, R>[] = [];
  private readonly idle: Array<() => void> = [];
  private liveWorkers = 0;
  private restarts: number[] = [];
  private escalated = false;

  constructor(private readonly options: ComponentOptions<T, R>) {
    for (let i = 0; i < options.minWorkers; i++) this.spawn();
  }

  ask(message: T, timeoutMs: number): Promise<R> {
    if (this.escalated) return Promise.reject(new EscalatedError(`${this.options.name} is down`));
    if (this.mailbox.length >= this.options.mailboxCapacity) {
      return Promise.reject(new OverloadedError(`${this.options.name} is busy`)); // backpressure
    }
    return new Promise<R>((resolve, reject) => {
      const timer = setTimeout(() => reject(new DeadlineExceededError(`${this.options.name} timed out`)), timeoutMs);
      this.mailbox.push({
        message,
        deadline: Date.now() + timeoutMs,
        resolve: (r) => { clearTimeout(timer); resolve(r); },
        reject: (e) => { clearTimeout(timer); reject(e); },
      });
      if (this.mailbox.length > this.liveWorkers && this.liveWorkers < this.options.maxWorkers) this.spawn();
      this.idle.shift()?.();
    });
  }

  private spawn(): void {
    this.liveWorkers++;
    void this.run(this.options.createWorker());
  }

  private async run(initialWorker: Worker<T, R>): Promise<void> {
    let worker = initialWorker;
    for (;;) {
      const envelope = this.mailbox.shift();
      if (!envelope) {
        if (this.liveWorkers > this.options.minWorkers) { this.liveWorkers--; return; } // scale in
        await new Promise<void>((wake) => this.idle.push(wake));
        continue;
      }
      if (Date.now() > envelope.deadline) continue; // the caller has given up; skip the work
      try {
        envelope.resolve(await worker.handle(envelope.message));
      } catch (error) {
        const failure = error instanceof Error ? error : new Error(String(error));
        envelope.reject(failure);
        if (!this.recordRestart()) { this.escalate(failure); return; }
        worker = this.options.createWorker(); // let it crash: replace, do not repair
      }
    }
  }

  private recordRestart(): boolean {
    const now = Date.now();
    this.restarts = this.restarts.filter((t) => now - t < 60_000);
    this.restarts.push(now);
    return this.restarts.length <= this.options.maxRestartsPerMinute;
  }

  private escalate(error: Error): void {
    this.escalated = true;
    for (const envelope of this.mailbox.splice(0)) envelope.reject(new EscalatedError(error.message));
    this.options.onEscalate(this.options.name, error);
  }
}
```

هنا يحمي تخويل البطاقات. تترجم طبقة HTTP إخفاقات المكوّن الصريحة إلى استجابات سريعة صادقة، فتحصل المتاجر على `503` مع `Retry-After` في أجزاء من الثانية بدلًا من التعليق.

```typescript
interface AuthorizationRequest { merchantId: string; paymentId: string; amountCents: number; cardToken: string }
interface AuthorizationResult { paymentId: string; approved: boolean; authCode?: string }

declare function connectToCardGateway(): {
  authorize(req: AuthorizationRequest): Promise<AuthorizationResult>;
};
declare function alertOnCall(message: string): void;

const authorizer = new ReactiveComponent<AuthorizationRequest, AuthorizationResult>({
  name: "card-authorizer",
  mailboxCapacity: 500,
  minWorkers: 4,
  maxWorkers: 32,
  maxRestartsPerMinute: 20,
  createWorker: () => {
    const gateway = connectToCardGateway(); // each worker owns its connection
    return { handle: (req) => gateway.authorize(req) };
  },
  onEscalate: (name, error) => alertOnCall(`${name} escalated: ${error.message}`),
});

async function handleAuthorize(req: AuthorizationRequest): Promise<{ status: number; body: unknown; headers?: Record<string, string> }> {
  try {
    return { status: 200, body: await authorizer.ask(req, 3_000) };
  } catch (error) {
    if (error instanceof OverloadedError) return { status: 503, body: { error: "busy" }, headers: { "retry-after": "1" } };
    if (error instanceof DeadlineExceededError) return { status: 504, body: { error: "timeout", paymentId: req.paymentId } };
    if (error instanceof EscalatedError) return { status: 503, body: { error: "unavailable" }, headers: { "retry-after": "30" } };
    return { status: 502, body: { error: "gateway error" } };
  }
}
```

قارن هذا بسيناريو المشكلة. صندوق البريد محدود، فينتج الحمل الزائد رفضًا سريعًا بدلًا من استنفاد الذاكرة. ولكل طلب مهلة نهائية، ويُتخطى العمل للمستدعين الذين استسلموا مسبقًا. وتنمو المجموعة نحو 32 عاملًا تحت الحمل وتنكمش عائدة إلى 4. والعامل الذي ينكسر اتصاله يُستبدل بدلًا من إصلاحه، وإن استمرت البدائل في الإخفاق، يتوقف المكوّن عن قبول العمل ويصعّد إلى إنسان بدلًا من التخبط. وعبر أسطول، تظهر الأفكار نفسها طوابير مدعومة بسمسار، وتوسعًا تلقائيًا للمستهلكين، ومنسّقات تعيد تشغيل الحاويات المخفقة.

## متى تستخدمه

- للخدمات التي يجب أن تبقى مستجيبة تحت قمم غير قابلة للتنبؤ، مثل المدفوعات، والتذاكر، والمراسلة، والألعاب، واستيعاب بيانات إنترنت الأشياء.
- للأنظمة ذات التبعيات البطيئة أو غير الموثوقة الكثيرة، حيث سيستنفد الحجب عليها الخيوط والاتصالات.
- لأحمال العمل عالية التزامن حيث يكون خيط لكل طلب مكلفًا جدًا.
- للمنصات التي تحتاج إلى التوسع عبر آلات كثيرة دون منسّق مركزي في مسار الطلب.
- للأنظمة طويلة التشغيل حيث يكون الإصلاح الذاتي (إعادات التشغيل المراقَبة، والتحويل التلقائي عند الإخفاق) أرخص من التدخل البشري.

## متى لا تستخدمه

- للأدوات الداخلية الصغيرة قليلة الحركة حيث يكون التصميم المتزامن البسيط أسهل بناءً، وقراءةً، وتصحيحًا.
- لسير العمل الذي يحتاج حقًا إلى اتساق قوي فوري عبر مكوّنات كثيرة في معاملة واحدة.
- للفرق التي لا تملك أدوات الأنظمة غير المتزامنة: التتبع الموزع، ومعرّفات الارتباط، ومراقبة الطوابير. فدونها، تصبح الإخفاقات ألغازًا.
- بوصفه تسمية لتبني مكتبة برمجة تفاعلية في خدمة واحدة. فالمكتبة لا تمنحك موارد محدودة، أو إشرافًا، أو مطاطية.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| زمن استجابة قابل للتنبؤ تحت الحمل والإخفاق الجزئي | الشيفرة غير المتزامنة وتدفقات الرسائل أصعب تتبعًا وتصحيحًا |
| تُحتوى الإخفاقات ويعالجها المشرفون | أجزاء متحركة أكثر: صناديق بريد، ومشرفون، وسماسرة، وموسّعات تلقائية |
| يجعل الضغط العكسي الحمل الزائد صريحًا وقابلًا للنجاة | يجب أن يعالج المستدعون الرفض والمهل نتائجَ عادية |
| يتوسع للخارج بإضافة نسخ، دون أعناق زجاجة مشتركة | الاتساق النهائي بين المكوّنات هو القاعدة |
| يتيح الاقتران الفضفاض النشر المستقل وشفافية الموقع | يحتاج الترتيب، والتسليم المكرر، وتساوي القوة إلى تصميم متعمد |

التوتر المحوري بين السلوك القابل للتنبؤ تحت الضغط والبساطة في الظروف العادية. التصميم المتزامن أسهل في يوم هادئ ويخفق بشكل سيئ في يوم مزدحم؛ ويطلب منك التصميم التفاعلي معاملة الحمل الزائد، والإخفاق، والتأخير مدخلاتٍ عادية في كل مكان، ما يكلّف جهدًا في كل ميزة. ويؤتي الاستثمار ثماره حيث تكون قمم الحمل وإخفاقات التبعيات حقيقية ومتكررة، وينبغي أن يذهب الجهد أولًا إلى الأساسيات: الطوابير المحدودة، والمهل، والرفض الصريح.

## ملاحظات التنفيذ

- **حدّد كل شيء.** تحتاج صناديق البريد، والطوابير، ومجموعات الاتصالات، وميزانيات إعادة المحاولة كلها إلى حدود. فالمخزن المؤقت غير المحدود لا يفعل إلا تأجيل الإخفاق وجعله أسوأ.
- **امنح كل رسالة مهلة نهائية** وانشرها لاحقًا، حتى تتوقف المكوّنات عن العمل على طلبات لا ينتظرها أحد.
- **فضّل الرفض الصريح على البطء الصامت.** يتيح `503` سريع مع `Retry-After` للعملاء التراجع؛ انظر [التخلص من الحمل](../التخلص-من-الحمل/).
- **أشرف، ولا تلتقط كل شيء.** دع المكوّن يخفق، ودع مشرفه يعيد تشغيله في حالة نظيفة بميزانية إعادة تشغيل. وصعّد حين تنفد الميزانية.
- **اعزل الموارد** بـ[الحاجز المانع](../الحاجز-المانع/) حتى لا تستطيع تبعية بطيئة واحدة استهلاك كل عامل.
- **سطّح القمم بالطوابير** حيث يمكن أن يكون العمل غير متزامن، كما في [موازنة الحمل عبر الطوابير](../موازنة-الحمل-عبر-الطوابير/).
- **تتبّع عبر الرسائل.** احمل معرّفات الارتباط في كل رسالة واستخدم التتبع الموزع، وإلا سيكون التصحيح تخمينًا.
- **اختبر تحت الإخفاق.** احقن زمن الاستجابة والانهيارات في الاختبارات وبيئة التجهيز، وراقب أن حدود زمن الاستجابة صامدة.

## استخدامات معروفة

- تجسّد Erlang/OTP، المستخدمة في مقاسم الاتصالات وأنظمة المراسلة، الإشراف، والعمليات المعزولة، وتمرير الرسائل.
- توفّر Akka (Scala وJava) الممثلين، والإشراف، والعنقدة، وAkka Streams، التي تطبّق مواصفة Reactive Streams للضغط العكسي.
- وحّدت مواصفة Reactive Streams معالجة التيارات غير المتزامنة بضغط عكسي غير حاجب لـJVM، واعتُمدت في Java 9 باسم `java.util.concurrent.Flow`.
- يقدّم Project Reactor وSpring WebFlux، وVert.x، بيئات تشغيل غير حاجبة لبناء خدمات تفاعلية على JVM.

## أنماط ذات صلة

- [نموذج الممثلين](../نموذج-الممثلين/): النموذج الحسابي وراء كثير من بيئات التشغيل التفاعلية، بحالة معزولة وصناديق بريد.
- [الضغط العكسي](../الضغط-العكسي/): كيف يشير المستهلكون إلى المنتجين بالإبطاء؛ أساسي للأنظمة الموجهة بالرسائل.
- [شجرة المشرفين](../شجرة-المشرفين/): إشراف هرمي يبني المرونة أمام الأعطال.
- [دعه ينهار](../دعه-ينهار/): فلسفة إعادة التشغيل إلى حالة نظيفة بدلًا من الإصلاح الدفاعي.
- [الحاجز المانع](../الحاجز-المانع/): يعزل الموارد حتى تبقى الإخفاقات محتواة.
- [قاطع الدائرة](../قاطع-الدائرة/): يحوّل تبعية مخفقة إلى إخفاقات سريعة صريحة.
- [المعمارية الموجهة بالأحداث](../المعمارية-الموجهة-بالأحداث/): أسلوب أوسع مبني على الأحداث؛ وتضيف الأنظمة التفاعلية الموارد المحدودة، والإشراف، والمطاطية.
- [موازنة الحمل عبر الطوابير](../موازنة-الحمل-عبر-الطوابير/): يمتص القمم بطابور بين المنتجين والمستهلكين.

## المراجع وقراءات إضافية

- Jonas Bonér وDave Farley وRoland Kuhn وMartin Thompson، «The Reactive Manifesto»، الإصدار 2.0، 2014. <https://www.reactivemanifesto.org/>
- Roland Kuhn مع Brian Hanafee وJamie Allen، *Reactive Design Patterns*، Manning، 2017. <https://www.manning.com/books/reactive-design-patterns>
- مواصفة Reactive Streams. <https://www.reactive-streams.org/>
- Joe Armstrong، «Making reliable distributed systems in the presence of software errors»، أطروحة دكتوراه، Royal Institute of Technology (KTH)، ستوكهولم، 2003. أصل نهج «دعه ينهار» في Erlang.
- توثيق Akka. <https://akka.io/>
- Michael T. Nygard، *Release It! Design and Deploy Production-Ready Software*، الطبعة الثانية، Pragmatic Bookshelf، 2018. أنماط الاستقرار التي تعتمد عليها الأنظمة التفاعلية.
- ويكيبيديا، «Reactive programming»، للمعنى المتمايز بوصفه أسلوب برمجة. <https://en.wikipedia.org/wiki/Reactive_programming>
