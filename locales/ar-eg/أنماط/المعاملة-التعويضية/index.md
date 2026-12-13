---
title: المعاملة التعويضية
slug: المعاملة-التعويضية
category: resilience
kind: pattern
summary: تراجع عن آثار الخطوات التي ثُبّتت أصلًا بتشغيل عمليات جديدة تعكسها دلاليًا، حين لا يمكن التراجع عن عملية متعددة الخطوات ذريًا.
aliases:
  - المعاملة التعويضية
  - التعويض
  - الإجراء التعويضي
  - التراجع الدلالي
  - Compensating Transaction
  - Compensation
  - Compensating Action
tags:
  - distributed-systems
  - transactions
  - consistency
  - microservices
related:
  - الملحمة
  - الإيداع-على-مرحلتين
  - مفتاح-عدم-التكرار
  - إعادة-المحاولة
  - صندوق-الصادر-المعاملاتي
  - التنسيق-المركزي
  - تصميم-الرقصات
  - مدير-العمليات
---
# المعاملة التعويضية

## ملخص

تعكس المعاملة التعويضية أثر العمل للعمل الذي ثُبّت أصلًا. فحين تمتد عملية متعددة الخطوات عبر خدمات أو مخازن بيانات لا تستطيع تشارك معاملة ذرية واحدة، وتخفق خطوة لاحقة، لا تستطيع التراجع عن الخطوات الأسبق. بل تشغّل عمليات جديدة تتراجع عنها بمصطلحات العمل: ردّ التحصيل، وتحرير الحجز، وإلغاء الشحنة. فينتهي النظام متسقًا، وإن لم يكن كأن شيئًا لم يحدث.

## أسماء أخرى

التعويض (Compensation)، والإجراء التعويضي (compensating action)، والتراجع الدلالي (semantic undo).

## الغرض

إعادة نظام إلى حالة متسقة بعد إخفاق عملية مكتملة جزئيًا ومتسقة نهائيًا، بتسجيل كل خطوة مكتملة وتنفيذ إجراء عكسي معرّف لكلٍّ منها.

## المشكلة

يضع متجر إلكتروني طلبًا في ثلاث خطوات، تملك كلًّا منها خدمة مختلفة بقاعدة بياناتها: حجز المخزون في خدمة المخزون، وتحصيل البطاقة عبر خدمة الدفع، وحجز مندوب عبر خدمة الشحن. وتثبّت كل خطوة محليًا بمجرد نجاحها.

ذات ظهيرة، ينجح الدفع ويُحجز المخزون، لكن خدمة الشحن ترفض الحجز لأن عنوان التسليم خارج منطقة كل مندوب. لا يمكن تنفيذ الطلب. ومع ذلك حُصّلت من بطاقة العميل 84.00 دولارًا، وثلاث وحدات من المخزون محجوزة لطلب لن يُشحن أبدًا.

تراجع قاعدة البيانات غير متاح. فقد ثُبّت التحصيل في نظام مختلف قبل ساعة في بعض الحالات، ويظهر أصلًا في تطبيق العميل البنكي. وأُغلقت معاملة المخزون منذ زمن. و[التثبيت على مرحلتين](https://en.wikipedia.org/wiki/Two-phase_commit_protocol) عبر ثلاث خدمات ومزوّد دفع خارجي غير واقعي: فالمزوّد لا يدعمه، وحمل الأقفال عبر الخدمات لثوانٍ أو دقائق سيشل الإنتاجية.

ما يحتاجه المتجر طريقة ليقول، لكل خطوة حدثت فعلًا، ما إجراء العمل المعاكس، وطريقة موثوقة لتشغيل تلك الإجراءات حتى إن انهارت العملية في منتصف التنظيف.

## السياق والقوى المؤثرة

- **لا معاملة عامة.** تملك الخدمات بياناتها، والأنظمة الخارجية لا تنضم إلى معاملاتك. وتنتهي ضمانات [ACID](https://en.wikipedia.org/wiki/ACID) عند حد كل خدمة.
- **الآثار مرئية فورًا.** قد يكون مستخدمون وأنظمة أخرى رأوا الحالة الوسيطة أو تصرفوا بناءً عليها: نقص عدد المخزون، وأُرسل التحصيل بالبريد.
- **التراجع ليس دقيقًا دائمًا.** بعض الإجراءات لا يمكن عكسها حرفيًا. فالبريد المرسل لا يمكن إلغاء إرساله؛ والاسترداد معاملة جديدة، لا حذف للقديمة؛ والحجز الملغى قد يحمل رسومًا.
- **قد يخفق التعويض أيضًا.** قد تنتهي مهلة استدعاء الاسترداد. وقد تنهار العملية التي تشغّل التعويض.
- **الترتيب مهم.** كثيرًا ما تعتمد الخطوات على أسبق منها، فتعمل العكوس عادةً بترتيب عكسي.
- **تستغرق العمليات وقتًا.** قد تمتد عملية عمل طويلة الأمد دقائق أو أيامًا، أطول بكثير مما ينبغي أن يُحمل أي قفل.

## الحل

لكل خطوة في العملية متعددة الخطوات، عرّف إجراءً تعويضيًا بجانب الإجراء الأمامي. وسجّل كل خطوة بشكل دائم حين تكتمل. فإن أخفقت خطوة لاحقة، امشِ إلى الخلف عبر السجل وشغّل التعويضات للخطوات المكتملة، عادةً بترتيب عكسي.

الإجراء التعويضي معكوس دلالي، لا فيزيائي:

| الإجراء الأمامي | الإجراء التعويضي |
| --- | --- |
| احجز 3 وحدات من SKU-123 | حرر الحجز |
| حصّل 84.00 دولارًا | ردّ 84.00 دولارًا (معاملة جديدة تشير إلى التحصيل) |
| احجز استلام المندوب | ألغِ الحجز (ربما برسوم) |
| أرسل بريد «تأكيد الطلب» | أرسل بريد «إلغاء الطلب» |

المشاركون:

- **المنسّق**: يشغّل الخطوات الأمامية، ويسجل التقدم، ويكشف الإخفاق، ويقود التعويض. وقد يكون منسّقًا مركزيًا أو المشاركين أنفسهم يتفاعلون مع الأحداث.
- **سجل التعويض**: سجل دائم لأي الخطوات اكتملت، مع البيانات التي يحتاجها كل تعويض، مثل معرّف التحصيل أو معرّف الحجز.
- **معالجات الخطوات**: الخدمات التي تؤدي الإجراءات الأمامية والتعويضية.
- **التعويضات**: عمليات متساوية القوى قابلة لإعادة المحاولة تعكس أثر العمل لكل خطوة.

يمضي العمل بلا أقفال تمتد عبر الخطوات، وهذا ما يجعل النهج قابلًا للتوسع، وما يجعل الحالات الوسيطة مرئية. وقد صاغ Hector Garcia-Molina وKenneth Salem هذه الفكرة رسميًا في ورقتهما عام 1987 عن الملاحم: تُقسم المعاملة طويلة العمر إلى تسلسل من معاملات أقصر، يُقرن كلٌّ منها بمعاملة تعويضية. واليوم [الملحمة](../الملحمة/) اسم التسلسل كله وتنسيقه؛ والمعاملة التعويضية آلية العكس داخله. وتستطيع استخدام التعويض بلا إطار ملحمة كامل (مثلًا، للتراجع عن أثر جانبي واحد في عملية محلية فيما عدا ذلك)، وكل ملحمة قد تخفق بعد خطوتها الأولى تعتمد على التعويض.

## البنية

```mermaid
sequenceDiagram
    participant C as Coordinator
    participant L as Compensation log
    participant I as Inventory
    participant P as Payments
    participant S as Shipping
    C->>I: reserve stock
    I-->>C: reservation r-91
    C->>L: record step 1 (r-91)
    C->>P: charge card
    P-->>C: charge ch-55
    C->>L: record step 2 (ch-55)
    C->>S: book courier
    S-->>C: rejected
    C->>L: mark compensating
    C->>P: refund ch-55
    C->>L: step 2 compensated
    C->>I: release r-91
    C->>L: step 1 compensated, order failed
```

يكتب المنسّق في السجل بعد كل خطوة أمامية وبعد كل تعويض، فيترك الانهيار عند أي نقطة معلومات كافية للاستئناف. وعند الإخفاق، يعوّض الخطوات المكتملة بترتيب عكسي. وإن أخفق تعويض، يعيد المحاولة؛ وإن واصل الإخفاق، تُركن العملية لعناية بشرية بدلًا من التخلي عنها.

## مثال

يشغّل المنسّق أدناه الخطوات بالترتيب، ويحفظ التقدم بعد كل خطوة، ويعوّض بترتيب عكسي عند الإخفاق، ويعيد محاولة التعويضات بتراجع، ويستطيع الاستئناف من السجل بعد انهيار. ويتلقى كل تعويض مخرجات خطوته الأمامية، مثل معرّف التحصيل.

```typescript
export interface Step<Ctx, Out> {
  name: string;
  execute: (ctx: Ctx) => Promise<Out>;
  compensate: (ctx: Ctx, output: Out) => Promise<void>;
}

type StepRecord = { name: string; output: unknown; compensated: boolean };

export interface OperationLog {
  id: string;
  status: "running" | "compensating" | "completed" | "compensated" | "needs-attention";
  steps: StepRecord[];
  failure?: string;
}

export interface LogStore {
  save(log: OperationLog): Promise<void>;
  load(id: string): Promise<OperationLog | undefined>;
}

export class CompensationFailedError extends Error {
  constructor(public readonly operationId: string, public readonly step: string, cause: unknown) {
    super(`Compensation of "${step}" failed for ${operationId}`, { cause });
    this.name = "CompensationFailedError";
  }
}

export class CompensatingOrchestrator<Ctx> {
  constructor(
    private readonly steps: ReadonlyArray<Step<Ctx, any>>,
    private readonly store: LogStore,
    private readonly maxCompensationAttempts = 5,
  ) {}

  async run(id: string, ctx: Ctx): Promise<OperationLog> {
    const log: OperationLog = (await this.store.load(id)) ?? { id, status: "running", steps: [] };
    if (log.status === "compensating") return this.compensate(log, ctx);
    if (log.status !== "running") return log; // already finished; running twice is safe

    for (const step of this.steps.slice(log.steps.length)) {
      try {
        const output = await step.execute(ctx);
        log.steps.push({ name: step.name, output, compensated: false });
        await this.store.save(log);
      } catch (error) {
        log.status = "compensating";
        log.failure = `${step.name}: ${String(error)}`;
        await this.store.save(log);
        return this.compensate(log, ctx);
      }
    }
    log.status = "completed";
    await this.store.save(log);
    return log;
  }

  private async compensate(log: OperationLog, ctx: Ctx): Promise<OperationLog> {
    for (const record of [...log.steps].reverse()) {
      if (record.compensated) continue;
      const step = this.steps.find((s) => s.name === record.name);
      if (!step) throw new Error(`Unknown step ${record.name}`);

      for (let attempt = 1; ; attempt++) {
        try {
          await step.compensate(ctx, record.output);
          record.compensated = true;
          await this.store.save(log);
          break;
        } catch (error) {
          if (attempt >= this.maxCompensationAttempts) {
            log.status = "needs-attention";
            await this.store.save(log);
            throw new CompensationFailedError(log.id, record.name, error);
          }
          await new Promise((r) => setTimeout(r, 2 ** attempt * 200 + Math.random() * 200));
        }
      }
    }
    log.status = "compensated";
    await this.store.save(log);
    return log;
  }
}
```

هذه خطوات الطلب. يمرر كل استدعاء مفتاح عدم تكرار مشتقًا من معرّف الطلب والخطوة، فلا تحصّل أو تردّ خطوة أمامية أو تعويض معاد محاولتهما مرتين أبدًا.

```typescript
interface PlaceOrder {
  orderId: string;
  customerId: string;
  lines: { sku: string; quantity: number }[];
  totalCents: number;
  currency: string;
  address: { postalCode: string; country: string };
}

const placeOrderSteps = [
  {
    name: "reserve-stock",
    execute: (o: PlaceOrder) => inventory.reserve(o.lines, { idempotencyKey: `${o.orderId}:reserve` }),
    compensate: (o: PlaceOrder, r: { reservationId: string }) =>
      inventory.release(r.reservationId, { idempotencyKey: `${o.orderId}:release` }),
  } satisfies Step<PlaceOrder, { reservationId: string }>,
  {
    name: "charge-card",
    execute: (o: PlaceOrder) =>
      payments.charge(o.customerId, o.totalCents, o.currency, { idempotencyKey: `${o.orderId}:charge` }),
    // A refund is a new transaction that references the original charge.
    compensate: (o: PlaceOrder, c: { chargeId: string }) =>
      payments.refund(c.chargeId, { reason: "order_failed", idempotencyKey: `${o.orderId}:refund` }),
  } satisfies Step<PlaceOrder, { chargeId: string }>,
  {
    name: "book-courier",
    execute: (o: PlaceOrder) => shipping.book(o.orderId, o.address, { idempotencyKey: `${o.orderId}:book` }),
    compensate: (o: PlaceOrder, b: { bookingId: string }) =>
      shipping.cancel(b.bookingId, { idempotencyKey: `${o.orderId}:cancel` }),
  } satisfies Step<PlaceOrder, { bookingId: string }>,
];

const orchestrator = new CompensatingOrchestrator<PlaceOrder>(placeOrderSteps, postgresLogStore);

const order: PlaceOrder = {
  orderId: "ord_2024_0611_7731",
  customerId: "cus_4410",
  lines: [{ sku: "SKU-123", quantity: 3 }],
  totalCents: 8_400,
  currency: "USD",
  address: { postalCode: "99723", country: "US" },
};

const result = await orchestrator.run(order.orderId, order);
if (result.status === "compensated") {
  await notifications.send(order.customerId, "order-could-not-ship", { orderId: order.orderId, reason: result.failure });
}

type Opts = { idempotencyKey: string };
declare const inventory: {
  reserve(lines: PlaceOrder["lines"], opts: Opts): Promise<{ reservationId: string }>;
  release(reservationId: string, opts: Opts): Promise<void>;
};
declare const payments: {
  charge(customerId: string, cents: number, currency: string, opts: Opts): Promise<{ chargeId: string }>;
  refund(chargeId: string, opts: Opts & { reason: string }): Promise<void>;
};
declare const shipping: {
  book(orderId: string, address: PlaceOrder["address"], opts: Opts): Promise<{ bookingId: string }>;
  cancel(bookingId: string, opts: Opts): Promise<void>;
};
declare const notifications: { send(customerId: string, template: string, data: object): Promise<void> };
declare const postgresLogStore: LogStore;
```

ينتهي التدفق في المشكلة الآن بنظافة: يرفض الشحن الحجز، فيرد المنسّق التحصيل ويحرر المخزون، ويتلقى العميل رسالة واضحة بدلًا من تحصيل صامت. وإن انهارت العملية بعد الاسترداد، تجد مهمة استعادة تستدعي `run` بمعرّف الطلب نفسه السجل في حالة `compensating`، فتتخطى الاسترداد المعلَّم منتهيًا، وتحرر المخزون. وينتمي الإخطار الموجه للعميل خارج التعويضات، لأن «تعذر شحن طلبك» حدث عمل جديد، لا عكس لحدث أسبق.

## متى تستخدمه

- حين تمتد عملية عمل عبر عدة خدمات، أو قواعد بيانات، أو أنظمة خارجية لا تستطيع الانضمام إلى معاملة ذرية واحدة.
- حين يكون لكل خطوة عكس ذو معنى في العمل: تحرير، أو استرداد، أو إلغاء، أو رصيد دائن.
- حين يكون حمل الأقفال عبر كل الخطوات بطيئًا جدًا، أو مستحيلًا لأن مشاركًا واجهة برمجية خارجية.
- حين تستطيع العملية تحمّل أن تكون غير متسقة مؤقتًا ومرئية في حالات وسيطة.
- حين تحتاج سجلًا يمكن الاعتماد عليه لما حدث وما تُراجع عنه، للدعم والتدقيق.

## متى لا تستخدمه

- حين تعيش كل البيانات في قاعدة بيانات واحدة تدعم المعاملات. استخدم معاملة محلية؛ فهي أبسط وأقوى.
- حين لا يمكن عكس خطوة بأي طريقة مقبولة، مثل إطلاق شحنة مادية أو نشر معلومات. أعد ترتيب الخطوات بحيث تأتي غير القابلة للعكس أخيرًا، بعد كل خطوة قد تخفق، وعاملها نقطة اللاعودة.
- حين يجب ألا تكون الحالات الوسيطة مرئية لأي أحد أبدًا، مثلًا في دفتر أستاذ يجب أن يتوازن دائمًا. استخدم معاملة أو تصميمًا يتجنب الحالة الوسيطة.
- حين تكون الخطوات مقترنة بإحكام لدرجة أن كل إخفاق يحتاج استعادة مختلفة مصنوعة يدويًا. صِغ العملية صراحة بـ[مدير العمليات](../مدير-العمليات/) بدلًا من التظاهر بأن لكل خطوة معكوسًا عامًا واحدًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تعمل عبر الخدمات والأنظمة الخارجية بلا مدير معاملات مشترك | اتساق نهائي فقط؛ يستطيع آخرون رصد الحالات الوسيطة والتصرف بناءً عليها |
| لا أقفال موزعة طويلة الحمل، فتتوسع الخطوات باستقلال | تحتاج كل خطوة تعويضًا مصممًا ومختبرًا، ما يضاعف العمل تقريبًا |
| تلائم العكوس ذات المعنى في العمل قواعد العالم الحقيقي (الاستردادات، ورسوم الإلغاء) | لبعض الإجراءات لا معكوس حقيقي، أو لها آثار جانبية تبقى |
| يعطي السجل الدائم أثر تدقيق واستعادة من الانهيار | قد تخفق التعويضات وتحتاج إعادات محاولة، وتنبيهات، ومسارات تدخل يدوي |
| تستطيع صياغة عمليات طويلة الأمد تدوم دقائق أو أيامًا | قد تتعارض العمليات المتزامنة على البيانات نفسها مع العمل المطبّق جزئيًا |

التوتر المحوري بين الاستقلالية والعزل. تتيح المعاملات التعويضية لكل خدمة التثبيت باستقلال ومواصلة العمل بلا أقفال عامة، والثمن أن عمليات أخرى تستطيع رؤية عمل يُتراجع عنه لاحقًا والاعتماد عليه. فقد يُعرض منتج نافدًا لبضع ثوانٍ بسبب حجز على وشك التحرير. قلل الضرر بترتيب الخطوات بعناية (القابلة للعكس والمرجح إخفاقها أولًا، وغير القابلة للعكس أخيرًا)، وباستخدام حالات معلّقة أو مؤقتة يستطيع القراء الآخرون التعرف عليها، وبجعل كل خطوة أمامية وتعويض متساويي القوى.

## ملاحظات التنفيذ

- **اجعل التعويضات [متساوية القوى](https://en.wikipedia.org/wiki/Idempotence).** قد يعمل تعويض أكثر من مرة بعد الانهيارات وإعادات المحاولة. استخدم [مفتاح عدم التكرار](../مفتاح-عدم-التكرار/) لكل خطوة، كما في المثال.
- **احفظ قبل التصرف بناءً على النتيجة.** سجّل كل خطوة مكتملة قبل بدء التالية. واستخدم [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/) حين يجب أن تُثبَّت الكتابة المحلية لخطوة ورسالتها الصادرة معًا.
- **عالج تعويض النتائج المجهولة.** إن انتهت مهلة استدعاء أمامي، فأنت لا تعرف إن كان قد حدث. وينبغي أن تتحمل التعويضات «لا شيء للتراجع عنه»، مثلًا استرداد تحصيل غير موجود.
- **ضع الخطوات المحورية أخيرًا.** حدد الخطوة التي يجب بعدها أن تكتمل العملية (مثل تحصيل الدفع أو إرسال البضائع)، وتأكد من أن كل ما بعدها لا يمكن إلا إعادة محاولته، لا تعويضه أبدًا.
- **خطط للحل اليدوي.** ستخفق بعض التعويضات نهائيًا. وجّهها إلى طابور يراجعه المشغّلون، بسياق كافٍ في السجل للتصرف.
- **فكّر في الأقفال الدلالية.** علّم السجلات معلّقة (طلب في حالة `PENDING`، وحجز ينتهي) حتى تستطيع العمليات الأخرى تمييز العمل المؤقت من النهائي.
- **اختر أسلوب تنسيق.** يجعل المنسّق المركزي ([التنسيق المركزي](../التنسيق-المركزي/)) ترتيب التعويض صريحًا وسهل المتابعة؛ ويفصل المشاركون المدفوعون بالأحداث ([تصميم الرقصات](../تصميم-الرقصات/)) الخدمات لكنهم ينشرون المنطق.

## استخدامات معروفة

- تصوغ منصات الدفع الاستردادات والإبطالات عمليات منفصلة تشير إلى التحصيل الأصلي، وهذا تعويض بالتصميم.
- تدعم محركات سير العمل مثل Temporal وCamunda وAWS Step Functions خطوات التعويض في سير العمل طويل الأمد.
- يتضمن معيار Business Process Model and Notation (BPMN) أحداث التعويض ومعالجات التعويض.
- يوثق Azure Architecture Center من Microsoft نمط المعاملة التعويضية لسير العمل السحابي، ويوفر Axon Framework وEventuate Tram دعم الملاحم في Java.
- تلغي أنظمة حجز السفر التي تحجز الرحلات، والفنادق، والسيارات من مزوّدين مختلفين الحجوزات المكتملة حين يخفق حجز لاحق.

## أنماط ذات صلة

- [الملحمة](../الملحمة/): تسلسل المعاملات المحلية والتعويضات، والتنسيق حوله.
- [الإيداع على مرحلتين](../الإيداع-على-مرحلتين/): البديل الذري، القابل للتطبيق فقط حين يدعمه كل المشاركين ويكون الحجب مقبولًا.
- [مفتاح عدم التكرار](../مفتاح-عدم-التكرار/): يجعل الخطوات الأمامية والتعويضات آمنة لإعادة المحاولة.
- [إعادة المحاولة](../إعادة-المحاولة/): الاستجابة الأولى لإخفاق عابر، قبل تقرير التعويض.
- [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/): يسجل التقدم وينشر أحداث الخطوات معًا بموثوقية.
- [التنسيق المركزي](../التنسيق-المركزي/): منسّق مركزي يقود الخطوات والتعويضات.
- [تصميم الرقصات](../تصميم-الرقصات/): يتفاعل المشاركون مع الأحداث، بما فيها أحداث الإخفاق التي تطلق التعويض.
- [مدير العمليات](../مدير-العمليات/): يصوغ عملية متعددة الخطوات بحالة صريحة حين يكون منطق الاستعادة معقدًا.

## المراجع وقراءات إضافية

- Hector Garcia-Molina وKenneth Salem، «Sagas»، *Proceedings of the 1987 ACM SIGMOD International Conference on Management of Data*، ACM، 1987. <https://doi.org/10.1145/38713.38742>
- Jim Gray وAndreas Reuter، *Transaction Processing: Concepts and Techniques*، Morgan Kaufmann، 1992.
- Microsoft، «Compensating Transaction pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/compensating-transaction>
- Microsoft، «Saga design pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/saga>
- Chris Richardson، «Pattern: Saga»، microservices.io. <https://microservices.io/patterns/data/saga.html>
- Chris Richardson، *Microservices Patterns*، Manning، 2018، الفصل 4، «Managing transactions with sagas». <https://www.manning.com/books/microservices-patterns>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017.
- ويكيبيديا، «Compensating transaction». <https://en.wikipedia.org/wiki/Compensating_transaction>
