---
title: التنسيق المركزي
slug: التنسيق-المركزي
category: cloud
kind: pattern
summary: ضع منسّقًا واحدًا مسؤولًا عن عملية متعددة الخطوات، فيخبر كل خدمة بما تفعل، ويتتبع التقدم، ويقرر ما يحدث بعد ذلك، بما فيه التعويض.
aliases:
  - التنسيق المركزي
  - تنسيق الخدمات
  - تنسيق سير العمل
  - ملحمة قائمة على التنسيق المركزي
  - Orchestration
  - Service orchestration
  - Workflow orchestration
  - Orchestration-based saga
tags:
  - microservices
  - workflow
  - distributed-systems
  - messaging
related:
  - تصميم-الرقصات
  - الملحمة
  - مدير-العمليات
  - الجدولة-والوكيل-والمشرف
  - المعاملة-التعويضية
  - قسيمة-التوجيه
  - معرّف-الارتباط
  - المستقبِل-متساوي-القوى
---
# التنسيق المركزي

## ملخص

في التنسيق المركزي، يملك منسّق مخصص تعريف عملية عمل متعددة الخطوات. يرسل الأوامر إلى الخدمات المشاركة خطوة بخطوة، ويسجل كل نتيجة، ويقرر ما يفعل بعد ذلك، بما فيه كيفية التراجع عن الخطوات الأسبق حين تخفق خطوة لاحقة. ويؤدي المشاركون عملهم ويبلّغون؛ ولا يحتاجون معرفة أن عملية أكبر موجودة.

## أسماء أخرى

تنسيق الخدمات (Service orchestration)، وتنسيق سير العمل (workflow orchestration). وحين يُطبق على المعاملات الموزعة، يكون ملحمة قائمة على التنسيق المركزي (orchestration-based saga). ويُسمى المنسّق بأسماء متنوعة: المنسّق (orchestrator)، أو سير العمل (workflow)، أو [مدير العمليات](../مدير-العمليات/).

## الغرض

جعل عملية طويلة التشغيل عابرة للخدمات صريحة، ومقروءة، وقابلة للتحكم في مكان واحد، حتى يمكن فهم تسلسلها، وتفرعها، ومهلها، وإعادات محاولتها، وتعويضاتها، ومراقبتها، وتغييرها دون تعديل كل مشارك.

## المشكلة

تعالج شركة تأمين مطالبة في خطوات كثيرة. تصل مطالبة؛ فيفحص النظام الوثيقة، ويشغّل درجة احتيال، وبحسب المبلغ، إما يدفع تلقائيًا أو ينتظر موافقة مسوّي خسائر، قد تستغرق ثلاثة أيام. وإن رفض المسوّي المطالبة، يُرسل خطاب. وإن أخفق الدفع لأن الحساب البنكي مغلق، يُطلب من العميل تفاصيل جديدة ويُعاد الدفع. ويشترط المنظمون أن تستطيع الشركة أن تُظهر، لأي مطالبة، أي الخطوات عملت، ومتى، وبأي نتيجة.

بنى الفريق هذا أولًا بجعل كل خدمة تتفاعل مع أحداث سابقتها. ونجح ذلك للمسار السعيد. ثم وصلت الفروع. فصار على خدمة الاحتيال معرفة عتبات الموافقة لتقرر أي حدث تصدر؛ وصار على خدمة الدفع الاستماع إلى «موافق تلقائيًا» و«موافق من المسوّي» كليهما؛ ولم يستطع أحد قول أين تعيش مهلة الأيام الثلاثة. وحين طلب مدقق تاريخ المطالبة 88213، قضى مهندس ظهيرة كاملة يربط سجلات من ست خدمات.

كانت العملية حقيقية ومهمة، لكنها لم توجد في أي مكان في الشيفرة شيئًا واحدًا.

## السياق والقوى المؤثرة

- **تعقيد العملية.** يصعب التعبير عن الفروع، والحلقات، والمهل، وانتظار البشر، والتعويضات بمعالجات أحداث مبعثرة.
- **الرؤية والتدقيق.** يريد العمل حالة لكل نسخة عملية وتاريخًا لكل خطوة.
- **تكرار التغيير.** يتغير ترتيب الخطوات والقواعد أكثر من الخدمات التي تؤدي الخطوات.
- **بساطة المشاركين.** ينبغي ألا تضطر الخدمات التي تؤدي خطوة إلى فهم العملية كلها.
- **الاقتران بالمنسّق.** المكوّن المركزي الذي يعرف الجميع نقطة اقتران وعنق زجاجة محتمل.
- **المتانة.** يجب أن تنجو العمليات التي تعمل ساعات أو أيامًا من إعادات تشغيل المنسّق نفسه ونشراته.

## الحل

أدخل منسّقًا يملك تعريف العملية وحالة كل نسخة عاملة. فلكل نسخة، يرسل المنسّق أمرًا إلى مشارك («احسب درجة احتيال هذه المطالبة»)، وينتظر الرد، ويخزّن النتيجة، ويقيّم الخطوة التالية، ويرسل الأمر التالي. وحين تخفق خطوة بطريقة لا يمكن إعادة محاولتها، يشغّل المنسّق إجراءات تعويضية للخطوات التي نجحت أصلًا، بترتيب عكسي.

المشاركون:

- **المنسّق**: يحمل تعريف العملية ويقود كل نسخة. ويحفظ حالة النسخة بعد كل خطوة حتى يستطيع الاستئناف بعد انهيار.
- **المشاركون**: خدمات تكشف أوامر (عبر واجهات برمجية أو قنوات أوامر) وتبلّغ النتائج. ولا تعرف الخطوة التالية.
- **حالة نسخة العملية**: الخطوة الحالية، والبيانات المجمّعة، والتاريخ، والمواعيد النهائية، مفتاحها [معرّف الارتباط](../معرّف-الارتباط/).
- **التعويضات**: لكل خطوة تغيّر شيئًا، إجراء يتراجع عنها دلاليًا (انظر [المعاملة التعويضية](../المعاملة-التعويضية/)).
- **المؤقتات**: مواعيد نهائية دائمة توقظ المنسّق حين لا يصل رد أو قرار بشري في الوقت.

الخاصية المعرّفة، مقارنةً بـ[تصميم الرقصات](../تصميم-الرقصات/)، أن التدفق مكتوب في مكان واحد. فيتفاعل المشاركون مع الأوامر، لا مع أحداث بعضهم. وهذا يجعل المنسّق المكان لقراءة العملية، واختبارها، وتغييرها، ومكوّنًا يعتمد عليه الجميع أيضًا.

والتنسيق المركزي (orchestration) أيضًا مصطلح لمنصات الحاويات (Kubernetes «ينسّق» الحاويات). وتلك جدولة بنية تحتية، موضوع مختلف. وهذا المدخل عن تنسيق عمليات العمل.

## البنية

```mermaid
sequenceDiagram
    participant C as Client
    participant O as Claim orchestrator
    participant P as Policy service
    participant F as Fraud service
    participant A as Adjuster inbox
    participant Pay as Payment service
    C->>O: Submit claim
    O->>P: VerifyCoverage
    P-->>O: Covered
    O->>F: ScoreClaim
    F-->>O: Score 0.12
    alt amount above threshold
        O->>A: RequestApproval (timeout 3 days)
        A-->>O: Approved
    end
    O->>Pay: PayOut
    Pay-->>O: Paid
    O-->>C: Claim settled
```

كل سهم يبدأ أو ينتهي عند المنسّق. ولا يتحدث المشاركون إلى بعضهم أبدًا. ويعيش التفرع (خطوة الموافقة) والمواعيد النهائية في المنسّق، الذي يسجل كل رد قبل اختيار الأمر التالي. وإن أخفق الدفع نهائيًا، سيشغّل المنسّق تعويضات للخطوات الأسبق التي غيّرت الحالة، مثلًا تحرير احتياطي محتجز على الوثيقة.

## مثال

يشغّل المنسّق أدناه ملحمة تنفيذ طلبات. يحفظ الحالة بعد كل خطوة، ويعيد محاولة الإخفاقات العابرة، ويعوّض بترتيب عكسي عند الإخفاق النهائي. والمشاركون عملاء لاتزامنيون عاديون؛ وفي الإنتاج قد يكونون استدعاءات HTTP أو رسائل طلب ورد.

```typescript
class PermanentStepError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PermanentStepError";
  }
}

interface OrderContext {
  orderId: string;
  customerId: string;
  sku: string;
  quantity: number;
  amountCents: number;
  reservationId?: string;
  paymentId?: string;
  shipmentId?: string;
}

interface Step {
  name: string;
  run(ctx: OrderContext): Promise<Partial<OrderContext>>;
  compensate?(ctx: OrderContext): Promise<void>;
}

type InstanceStatus = "running" | "completed" | "compensating" | "failed";

interface InstanceState {
  ctx: OrderContext;
  status: InstanceStatus;
  completedSteps: string[];
  history: { at: string; step: string; outcome: string }[];
}

interface StateStore {
  load(orderId: string): Promise<InstanceState | undefined>;
  save(state: InstanceState): Promise<void>;
}

class OrderFulfillmentOrchestrator {
  constructor(
    private readonly steps: Step[],
    private readonly store: StateStore,
    private readonly maxAttempts = 3,
  ) {}

  // Start or resume. Safe to call again after a crash: completed steps are skipped.
  async run(initial: OrderContext): Promise<InstanceState> {
    const state: InstanceState = (await this.store.load(initial.orderId)) ?? {
      ctx: initial,
      status: "running",
      completedSteps: [],
      history: [],
    };
    if (state.status === "completed" || state.status === "failed") return state;

    for (const step of this.steps) {
      if (state.completedSteps.includes(step.name)) continue;
      try {
        const output = await this.withRetries(() => step.run(state.ctx));
        state.ctx = { ...state.ctx, ...output };
        state.completedSteps.push(step.name);
        this.record(state, step.name, "succeeded");
        await this.store.save(state);
      } catch (error) {
        this.record(state, step.name, `failed: ${(error as Error).message}`);
        await this.compensate(state);
        return state;
      }
    }
    state.status = "completed";
    await this.store.save(state);
    return state;
  }

  private async compensate(state: InstanceState): Promise<void> {
    state.status = "compensating";
    await this.store.save(state);
    for (const name of [...state.completedSteps].reverse()) {
      const step = this.steps.find((s) => s.name === name);
      if (!step?.compensate) continue;
      await this.withRetries(() => step.compensate!(state.ctx)); // compensations must eventually succeed
      state.completedSteps = state.completedSteps.filter((s) => s !== name);
      this.record(state, name, "compensated");
      await this.store.save(state);
    }
    state.status = "failed";
    await this.store.save(state);
  }

  private async withRetries<T>(action: () => Promise<T>): Promise<T> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await action();
      } catch (error) {
        if (error instanceof PermanentStepError || attempt >= this.maxAttempts) throw error;
        await new Promise((r) => setTimeout(r, 100 * 2 ** attempt));
      }
    }
  }

  private record(state: InstanceState, step: string, outcome: string): void {
    state.history.push({ at: new Date().toISOString(), step, outcome });
  }
}
```

تعريف العملية الآن قائمة تستطيع قراءتها من الأعلى إلى الأسفل. وكل عميل مشارك جاهل بالآخرين.

```typescript
interface InventoryClient {
  reserve(orderId: string, sku: string, qty: number): Promise<string>;
  release(reservationId: string): Promise<void>;
}
interface PaymentClient {
  capture(orderId: string, customerId: string, cents: number): Promise<string>;
  refund(paymentId: string): Promise<void>;
}
interface ShippingClient {
  book(orderId: string, sku: string, qty: number): Promise<string>;
}

function fulfillmentSteps(inventory: InventoryClient, payments: PaymentClient, shipping: ShippingClient): Step[] {
  return [
    {
      name: "reserve-stock",
      run: async (ctx) => ({ reservationId: await inventory.reserve(ctx.orderId, ctx.sku, ctx.quantity) }),
      compensate: async (ctx) => inventory.release(ctx.reservationId!),
    },
    {
      name: "capture-payment",
      run: async (ctx) => ({ paymentId: await payments.capture(ctx.orderId, ctx.customerId, ctx.amountCents) }),
      compensate: async (ctx) => payments.refund(ctx.paymentId!),
    },
    {
      name: "book-shipment",
      run: async (ctx) => ({ shipmentId: await shipping.book(ctx.orderId, ctx.sku, ctx.quantity) }),
    },
  ];
}

class InMemoryStateStore implements StateStore {
  private readonly data = new Map<string, string>();
  async load(orderId: string) {
    const raw = this.data.get(orderId);
    return raw ? (JSON.parse(raw) as InstanceState) : undefined;
  }
  async save(state: InstanceState) {
    this.data.set(state.ctx.orderId, JSON.stringify(state));
  }
}

const orchestrator = new OrderFulfillmentOrchestrator(
  fulfillmentSteps(
    { reserve: async (id) => `res-${id}`, release: async (r) => console.log("released", r) },
    { capture: async (id) => `pay-${id}`, refund: async (p) => console.log("refunded", p) },
    { book: async () => { throw new PermanentStepError("no courier serves this postcode"); } },
  ),
  new InMemoryStateStore(),
);

const result = await orchestrator.run({ orderId: "ord-4711", customerId: "cust-9", sku: "KB-101", quantity: 1, amountCents: 12_900 });
console.log(result.status); // "failed", after "refunded pay-ord-4711" and "released res-ord-4711"
console.table(result.history);
```

تفصيلان مهمان. يستخدم كل استدعاء مشارك معرّف الطلب مفتاحًا طبيعيًا، فلا تحجز خطوة معاد محاولتها بعد انهيار أو تحصّل مرتين؛ ويجب أن يكون المشاركون [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/). ومصفوفة التاريخ هي مسار التدقيق الذي كان ينقص فريق المطالبات في بيان المشكلة. ويضيف محرك سير عمل إنتاجي المؤقتات الدائمة، وتعريفات العمليات المُصدَرة، وواجهة مستخدم فوق الفكرة نفسها.

## متى تستخدمه

- حين تكون للعملية خطوات كثيرة، أو فروع شرطية، أو حلقات، أو انقسامات متوازية يجب أن تلتقي مجددًا.
- حين تنتظر الخطوات بشرًا أو أطرافًا خارجية لساعات أو أيام، فتحتاج مؤقتات دائمة وتصعيدًا.
- حين يحتاج العمل، أو المدققون، أو فريق الدعم الحالة الحالية والتاريخ الكامل لكل نسخة عملية.
- حين يتغير ترتيب الخطوات أو قواعد العمل أكثر من الخدمات المشاركة.
- حين يملك فريق واحد العملية من طرف إلى طرف ويريد تغييرها في مكان واحد.
- حين يكون منطق التعويض معقدًا ويجب أن يعمل بترتيب دقيق.

## متى لا تستخدمه

- حين تكون العملية خطوتين أو ثلاثًا نادرًا ما تتغير. فـ[تصميم الرقصات](../تصميم-الرقصات/) من الأحداث، أو حتى استدعاء مباشر، أبسط.
- حين تريد فرق مستقلة كثيرة التفاعل مع حقائق العمل نفسها بطريقتها. فالمنسّق الذي يجب أن يعرفها كلها يصبح عنق زجاجة مشتركًا للتغيير.
- حين تُغرى بوضع قواعد عمل تنتمي إلى مشارك في المنسّق. فذلك ينتج مجموعة خدمات هزيلة ومنسّقًا «إلهيًا»؛ انظر [كائن الإله](../كائن-الإله/).
- حين لا تستطيع تشغيل منسّق دائم عالي الإتاحة. فالمنسّق المتقلب يوقف كل عملية يشغّلها.
- حين لا تحتاج إلا جدولة الحاويات أو مهام الدفعات. فذلك تنسيق بنية تحتية، لا هذا النمط.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| العملية صريحة، ومقروءة، وقابلة للاختبار في مكان واحد | المنسّق اعتمادية مركزية يجب أن تكون عالية الإتاحة |
| حالة وتاريخ تدقيق واضحان لكل نسخة | تقترن الواجهات البرمجية للمشاركين بأوامر المنسّق |
| التعبير عن الفروع، والمهل، وإعادات المحاولة، والتعويضات مباشر | خطر امتصاص المنسّق لمنطق نطاق ينتمي لمكان آخر |
| يبقى المشاركون بسطاء وغير واعين بالتدفق الأكبر | إضافة تفاعل تعني تغيير المنسّق، لا مجرد الاشتراك |
| تغيير ترتيب الخطوات تغيير واحد | إصدار النسخ طويلة التشغيل عبر تغييرات التعريف صعب |
| أسهل استدلالًا على معالجة الإخفاق | مكوّن آخر (أو محرك سير عمل) للتشغيل، والتوسيع، والتأمين |

التوتر المحوري بين المقروئية والاقتران. يجعل التنسيق المركزي العملية أداة أصيلة مرئية، وهذا بالضبط ما تحتاجه سير العمل المعقدة والمنظمة. والثمن مكوّن يعرف كل مشارك ويصبح محور تغيير. أبقِ المنسّق رقيقًا: يقرر *ما* يحدث و*متى*، بينما يقرر المشاركون *كيف*. وحين تريد أجزاء مختلفة من المؤسسة التفاعل مع النتيجة نفسها، دع المنسّق ينشر حدثًا في النهاية ودع أولئك المستهلكين يتبعون تصميم الرقصات من هناك.

## ملاحظات التنفيذ

- **احفظ قبل أن تتصرف، وبعده.** احفظ حالة النسخة بعد كل خطوة. وعند إعادة التشغيل، استأنف من آخر خطوة محفوظة. وهكذا تنجو محركات سير العمل من النشرات في منتصف العملية.
- **اشترط مشاركين متساويي القوى.** سيعيد المنسّق أحيانًا إرسال أمر لأنه انهار بعد الإرسال وقبل الحفظ. مرّر مفتاحًا ثابتًا (معرّف الطلب زائد اسم الخطوة) مع كل أمر.
- **افصل الإخفاقات القابلة لإعادة المحاولة عن النهائية.** تذهب المهل واستجابات `503` إلى [إعادة المحاولة](../إعادة-المحاولة/) بتراجع؛ وتذهب رفوض العمل («رُفضت البطاقة») مباشرة إلى التعويض.
- **يجب أن تنجح التعويضات في النهاية.** أعد محاولتها إلى أجل غير مسمى مع تنبيه، أو وجّهها إلى طابور يدوي. فالاسترداد المخفق أسوأ من التحصيل المخفق.
- **أصدِر تعريفات العمليات.** النسخ التي بدأت تحت الإصدار 3 ينبغي عادةً أن تنتهي تحت الإصدار 3. وتوفر محركات مثل Temporal وCamunda آليات إصدار صريحة لهذا.
- **لا تصنع يدويًا للعمليات الطويلة.** المثال يكفي للتدفقات ذات الدقائق. وللعمليات متعددة الأيام بمؤقتات ومهام بشرية، استخدم محرك سير عمل.
- **استخدم الأوامر اللاتزامنية حيث يمكن.** إرسال الأوامر عبر الطوابير وتلقي الردود رسائل يُبقي المنسّق مستجيبًا ويتيح للمشاركين التعطل لفترة وجيزة.

## استخدامات معروفة

- يشغّل Temporal (وسلفه Cadence من Uber) سير عمل مكتوبة شيفرة عادية بحالة ومؤقتات دائمة.
- ينسّق AWS Step Functions الخدمات ودوال Lambda باستخدام آلات حالة معرّفة بلغة Amazon States Language.
- تنفذ Azure Durable Functions دوال منسّقة تعيد التشغيل من تاريخ أحداث لإعادة بناء الحالة.
- ينفذ Camunda عمليات مصاغة بـ[BPMN](https://en.wikipedia.org/wiki/Business_Process_Model_and_Notation) (Business Process Model and Notation).
- بُني Netflix Conductor، الذي يُصان الآن باسم Conductor OSS، لتنسيق سير عمل الخدمات المصغرة في Netflix.

## أنماط ذات صلة

- [تصميم الرقصات](../تصميم-الرقصات/): البديل اللامركزي، حيث تتفاعل الخدمات مع أحداث بعضها بلا منسّق.
- [الملحمة](../الملحمة/): معاملة موزعة مكونة من معاملات محلية وتعويضات؛ والتنسيق المركزي إحدى طرق قيادتها.
- [مدير العمليات](../مدير-العمليات/): صياغة Enterprise Integration Patterns لمنسّق مركزي ذي حالة.
- [الجدولة والوكيل والمشرف](../الجدولة-والوكيل-والمشرف/): يضيف مشرفًا يكشف الخطوات العالقة أو المخفقة ويستعيدها.
- [المعاملة التعويضية](../المعاملة-التعويضية/): كيف يتراجع المنسّق عن الخطوات المكتملة.
- [قسيمة التوجيه](../قسيمة-التوجيه/): خيار أخف يسافر فيه خط السير مع الرسالة بدلًا من أن يعيش في منسّق.
- [معرّف الارتباط](../معرّف-الارتباط/): يربط الردود بنسخة العملية الصحيحة.
- [الوسيط](../الوسيط/): السلف على مستوى الكائنات، يمركز التفاعل بين الزملاء.

## المراجع وقراءات إضافية

- Chris Richardson، *Microservices Patterns*، Manning، 2018، الفصل 4، «Managing transactions with sagas». <https://www.manning.com/books/microservices-patterns>
- Chris Richardson، «Pattern: Saga»، microservices.io. <https://microservices.io/patterns/data/saga.html>
- Microsoft، «Saga distributed transactions pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/saga>
- Microsoft، «Choreography pattern»، Azure Architecture Center، الذي يقارن تصميم الرقصات بمنسّق مركزي. <https://learn.microsoft.com/en-us/azure/architecture/patterns/choreography>
- Microsoft، «Scheduler Agent Supervisor pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/scheduler-agent-supervisor>
- Sam Newman، *Building Microservices: Designing Fine-Grained Systems*، الطبعة الثانية، O'Reilly، 2021، الفصل 6، «Workflow».
- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns*، Addison-Wesley، 2003، «Process Manager». <https://www.enterpriseintegrationpatterns.com/>
- Bernd Ruecker، *Practical Process Automation*، O'Reilly، 2021.
- Hector Garcia-Molina وKenneth Salem، «Sagas»، Proceedings of the 1987 ACM SIGMOD International Conference on Management of Data، 1987. <https://doi.org/10.1145/38713.38742>
- توثيق Temporal. <https://docs.temporal.io/>
- AWS، «What is Step Functions?»، AWS Step Functions Developer Guide. <https://docs.aws.amazon.com/step-functions/latest/dg/welcome.html>
