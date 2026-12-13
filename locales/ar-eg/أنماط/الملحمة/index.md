---
title: الملحمة
slug: الملحمة
category: distributed-systems
kind: pattern
summary: نفّذ معاملة عمل تمتد عبر عدة خدمات تسلسلًا من المعاملات المحلية، متراجعًا عن الخطوات المكتملة بإجراءات تعويضية حين تخفق خطوة لاحقة.
aliases:
  - الملحمة
  - المعاملة طويلة الأمد
  - المعاملة طويلة العمر
  - Saga
  - Long-running transaction
  - Long-lived transaction
tags:
  - distributed-systems
  - microservices
  - consistency
  - transactions
  - workflow
related:
  - المعاملة-التعويضية
  - الإيداع-على-مرحلتين
  - صندوق-الصادر-المعاملاتي
  - التنسيق-المركزي
  - تصميم-الرقصات
  - مدير-العمليات
  - المستقبِل-متساوي-القوى
  - قسيمة-التوجيه
---
# الملحمة

## ملخص

تقسّم الملحمة معاملة عمل واحدة إلى تسلسل من المعاملات المحلية، تثبّت كلًّا منها خدمة واحدة على قاعدة بياناتها. فإن أخفقت خطوة، تشغّل الملحمة معاملات تعويضية للخطوات التي ثُبّتت أصلًا، بترتيب عكسي، فينتهي النظام في حالة متسقة دون أن يحمل قفلًا عبر الخدمات أبدًا. وأنت تقايض الذرية الفورية الكل أو لا شيء للمعاملة الموزعة بـ[الاتساق النهائي](https://en.wikipedia.org/wiki/Eventual_consistency) ومنطق تراجع صريح.

## أسماء أخرى

المعاملة طويلة الأمد (Long-running transaction)، والمعاملة طويلة العمر (long-lived transaction، LLT). وقد صاغ Hector Garcia-Molina وKenneth Salem مصطلح «saga» عام 1987 للمعاملات طويلة العمر داخل قاعدة بيانات واحدة؛ واستعار مجتمع الخدمات المصغرة المصطلح لاحقًا لسير العمل الذي يعبر حدود الخدمات.

## الغرض

إبقاء البيانات متسقة عبر عدة خدمات، تملك كلٌّ منها قاعدة بياناتها، لعملية عمل يجب إما أن تكتمل كلها أو يُتراجع عنها دلاليًا، دون استخدام قفل موزع أو بروتوكول تثبيت عام.

## المشكلة

تخيّل متجرًا إلكترونيًا مقسمًا إلى خدمة طلبات، وخدمة مخزون، وخدمة دفع، وخدمة شحن، لكلٍّ قاعدة بياناتها (انظر [قاعدة بيانات لكل خدمة](../قاعدة-بيانات-لكل-خدمة/)). ووضع طلب عليه أن يفعل أربعة أشياء: إنشاء الطلب، وحجز المخزون، وتحصيل بطاقة العميل، وحجز مندوب توصيل. وفي كتلة واحدة بقاعدة بيانات علائقية واحدة كنت ستغلف الكتابات الأربع في معاملة [ACID](https://en.wikipedia.org/wiki/ACID) واحدة وتدع قاعدة البيانات تتراجع عن كل شيء إن أخفق حجز المندوب.

ومع أربع قواعد بيانات، لا توجد معاملة واحدة تغلفها فيها. وإجابة الكتب المدرسية [الإيداع على مرحلتين](../الإيداع-على-مرحلتين/) (2PC)، لكنها لا تلائم هنا. فمزوّد الدفع واجهة HTTP برمجية لطرف ثالث لن تنضم أبدًا إلى منسّق معاملاتك. وقد لا يدعم وسيط رسائلك ومخزن مخزونك NoSQL بروتوكول XA إطلاقًا. والتثبيت على مرحلتين يحمل الأقفال في كل مشارك حتى يصوّت أبطؤهم، فخدمة متكاسلة واحدة تحجب صفوف المخزون والدفع عن الجميع.

بلا انضباط ما، تترك الإخفاقات فوضى. تُحصَّل البطاقة، ويخفق حجز المندوب، والآن دفع عميل ثمن مخزون لا يزال محجوزًا وطلب لن يُشحن أبدًا. ولا بد أن يلاحظ أحد، ويرد المبلغ، ويحرر المخزون. وتجعل الملحمة ذلك «الأحد» جزءًا مصممًا ومختبرًا من النظام بدلًا من تذكرة دعم.

## السياق والقوى المؤثرة

- **تملك كل خدمة بياناتها.** لا يجوز لخدمة الكتابة مباشرة في جداول أخرى، فيجب بناء الذرية عبر الخدمات من الرسائل أو الاستدعاءات.
- **لا تتوسع الأقفال العامة.** حمل الأقفال عبر الخدمات طوال استدعاء بعيد يضر الإتاحة والإنتاجية، وبعض المشاركين (الواجهات البرمجية الخارجية) لا يستطيعون حمل الأقفال إطلاقًا.
- **بعض الخطوات لا يمكن التراجع عنها.** البريد المرسل أو البطاقة المحصَّلة تبقى منجزة. وأفضل ما تستطيعه تراجع دلالي: بريد متابعة، أو استرداد.
- **تستغرق عمليات العمل كثيرًا وقتًا طويلًا.** انتظار فحص احتيال، أو موافقة بشرية، أو مستودع قد يستغرق دقائق أو أيامًا، أطول بكثير مما ينبغي أن تبقى أي معاملة قاعدة بيانات مفتوحة.
- **تحدث الإخفاقات أثناء التنفيذ.** قد تنهار العملية التي تشغّل سير العمل بين الخطوات، فيجب تسجيل التقدم بشكل دائم ويجب أن يستأنف سير العمل.
- **الحالات الوسيطة مرئية.** بلا عزل، تستطيع طلبات أخرى رؤية طلب «بانتظار الدفع» ويجب أن تتصرف بشكل معقول.

## الحل

صِغ معاملة العمل قائمة مرتبة من الخطوات. كل خطوة معاملة محلية في خدمة واحدة، ولكل خطوة قد تحتاج تراجعًا معاملة تعويضية مقابلة تعكسها دلاليًا. شغّل الخطوات واحدة تلو أخرى. فإن نجحت كل خطوة، تكتمل الملحمة. وإن أخفقت الخطوة *n*، شغّل التعويضات للخطوات من *n - 1* نزولًا إلى 1، فتنتهي الملحمة في حالة متسقة، وإن كانت غير ناجحة.

تصنيف Chris Richardson للخطوات أنفع أداة لتصميم ملحمة:

- **المعاملات القابلة للتعويض** يمكن التراجع عنها بتعويض: حجز المخزون (التعويض: تحريره)، وإنشاء طلب في حالة معلّقة (التعويض: تعليمه مرفوضًا).
- **المعاملة المحورية** نقطة المضي أو التوقف. فحالما تُثبَّت، تلتزم الملحمة بالإنهاء. وتفويض الدفع محور نموذجي.
- **المعاملات القابلة لإعادة المحاولة** تتبع المحور ومضمون أن تنجح في النهاية، بإعادات محاولة كافية: تأكيد الطلب، وحجز الشحن بمندوب احتياطي.

رتّب الخطوات بحيث يأتي العمل الخطر سهل التراجع أولًا، ويقبع المحور في المنتصف، ولا يأتي بعده إلا العمل الذي يمكن دائمًا إعادة محاولته حتى النجاح.

هناك طريقتان لتنسيق الخطوات:

- **[التنسيق المركزي](../التنسيق-المركزي/):** يخبر منسّق الملحمة كل مشارك بما يفعل ويتفاعل مع رده. ويعيش التدفق في مكان واحد، ما يجعله سهل القراءة، والاختبار، والمراقبة.
- **[تصميم الرقصات](../تصميم-الرقصات/):** لا يوجد منسّق. تستمع كل خدمة لأحداث الخطوة السابقة وتنشر أحداثها. وهذا يُبقي الخدمات منفصلة لكنه يبعثر التدفق عبر قواعد شيفرة كثيرة.

المشاركون:

- **تعريف الملحمة**: الخطوات المرتبة، وتعويضاتها، وتصنيفها.
- **منسّق الملحمة** (المنسّق المركزي، أو معالجات الأحداث مجتمعة في التصميم الراقص): يقود الخطوات ويقرر متى يعوّض.
- **سجل الملحمة**: حالة دائمة تسجل أي الخطوات ثُبّتت، فيستطيع منسّق منهار الاستئناف.
- **المشاركون**: الخدمات التي تنفذ المعاملات المحلية والتعويضات، بتساوي قوى.

## البنية

```mermaid
sequenceDiagram
    participant O as Order saga orchestrator
    participant I as Inventory service
    participant P as Payment service
    participant S as Shipping service
    O->>I: reserveStock(orderId)
    I-->>O: reserved
    O->>P: authorizePayment(orderId) (pivot)
    P-->>O: declined
    Note over O: payment failed, compensate
    O->>I: releaseStock(orderId)
    I-->>O: released
    Note over O: saga ends as "compensated", order rejected
```

يحفظ المنسّق تقدمه بعد كل خطوة. هنا يثبّت المخزون حجزًا، ثم يخفق الدفع (المحور). فيمشي المنسّق إلى الخلف عبر الخطوات المثبتة ويشغّل تعويضاتها، فيعود المخزون إلى الرف. ولو نجح الدفع، لتجاوزت الملحمة المحور ولأُعيدت محاولة خطوة الشحن حتى تنجح بدلًا من إطلاق تراجع.

## مثال

يشغّل هذا المنسّق الخطوات بالترتيب، ويحفظ التقدم في سجل ملحمة، ويعوّض بترتيب عكسي عند الإخفاق قبل المحور، ويعيد محاولة الخطوات بعد المحور بدلًا من التعويض. ويعمل معرّف الملحمة أيضًا [مفتاح عدم التكرار](../مفتاح-عدم-التكرار/) لكل استدعاء مشارك، فتكون إعادات المحاولة وإعادات التشغيل بعد الانهيار آمنة.

```typescript
type StepKind = "compensatable" | "pivot" | "retriable";
type SagaStatus = "running" | "compensating" | "completed" | "compensated" | "stuck";

interface SagaStep<C> {
  name: string;
  kind: StepKind;
  execute(ctx: C): Promise<void>;
  compensate?(ctx: C): Promise<void>; // required for compensatable steps
}

interface SagaRecord {
  sagaId: string;
  sagaType: string;
  status: SagaStatus;
  completedSteps: string[];
  failure?: string;
  updatedAt: Date;
}

interface SagaLog {
  save(record: SagaRecord): Promise<void>;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function withRetries(action: () => Promise<void>, attempts: number): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await action();
    } catch (error) {
      if (attempt >= attempts) throw error;
      await sleep(Math.min(30_000, 200 * 2 ** attempt) * Math.random());
    }
  }
}

export class SagaOrchestrator<C extends { sagaId: string }> {
  constructor(
    private readonly sagaType: string,
    private readonly steps: readonly SagaStep<C>[],
    private readonly log: SagaLog,
  ) {
    for (const step of steps) {
      if (step.kind === "compensatable" && !step.compensate) {
        throw new Error(`Step "${step.name}" is compensatable but has no compensation`);
      }
    }
  }

  async run(ctx: C): Promise<SagaRecord> {
    const record: SagaRecord = {
      sagaId: ctx.sagaId,
      sagaType: this.sagaType,
      status: "running",
      completedSteps: [],
      updatedAt: new Date(),
    };
    await this.persist(record);

    let pastPivot = false;
    for (const step of this.steps) {
      try {
        // After the pivot there is no going back: retry hard instead of compensating.
        await withRetries(() => step.execute(ctx), pastPivot ? 10 : 1);
      } catch (error) {
        record.failure = `${step.name}: ${String(error)}`;
        if (pastPivot) {
          record.status = "stuck"; // needs an operator; never silently compensate past the pivot
          await this.persist(record);
          return record;
        }
        return this.compensate(ctx, record);
      }
      record.completedSteps.push(step.name);
      if (step.kind === "pivot") pastPivot = true;
      await this.persist(record);
    }

    record.status = "completed";
    await this.persist(record);
    return record;
  }

  private async compensate(ctx: C, record: SagaRecord): Promise<SagaRecord> {
    record.status = "compensating";
    await this.persist(record);
    for (const name of [...record.completedSteps].reverse()) {
      const step = this.steps.find((s) => s.name === name);
      if (!step?.compensate) continue;
      // Compensations must eventually succeed, so they get generous retries.
      await withRetries(() => step.compensate!(ctx), 20);
    }
    record.status = "compensated";
    await this.persist(record);
    return record;
  }

  private persist(record: SagaRecord): Promise<void> {
    record.updatedAt = new Date();
    return this.log.save({ ...record, completedSteps: [...record.completedSteps] });
  }
}
```

هذه ملحمة وضع الطلب. إنشاء الطلب في حالة معلّقة وحجز المخزون قابلان للتعويض، وتفويض الدفع هو المحور، وتأكيد الطلب وحجز الشحن قابلان لإعادة المحاولة.

```typescript
interface PlaceOrderContext {
  sagaId: string;
  orderId: string;
  customerId: string;
  lines: { sku: string; quantity: number }[];
  totalCents: number;
}

declare const orders: {
  createPending(orderId: string, customerId: string): Promise<void>;
  reject(orderId: string, reason: string): Promise<void>;
  confirm(orderId: string): Promise<void>;
};
declare const inventory: {
  reserve(key: string, lines: PlaceOrderContext["lines"]): Promise<void>;
  release(key: string): Promise<void>;
};
declare const payments: {
  authorize(key: string, customerId: string, amountCents: number): Promise<void>;
};
declare const shipping: { book(key: string, orderId: string): Promise<void> };
declare const sagaLog: SagaLog;

const placeOrder = new SagaOrchestrator<PlaceOrderContext>(
  "place-order",
  [
    {
      name: "create-order",
      kind: "compensatable",
      execute: (c) => orders.createPending(c.orderId, c.customerId),
      compensate: (c) => orders.reject(c.orderId, "saga compensated"),
    },
    {
      name: "reserve-stock",
      kind: "compensatable",
      execute: (c) => inventory.reserve(c.sagaId, c.lines),
      compensate: (c) => inventory.release(c.sagaId),
    },
    {
      name: "authorize-payment",
      kind: "pivot",
      execute: (c) => payments.authorize(c.sagaId, c.customerId, c.totalCents),
    },
    { name: "confirm-order", kind: "retriable", execute: (c) => orders.confirm(c.orderId) },
    { name: "book-shipping", kind: "retriable", execute: (c) => shipping.book(c.sagaId, c.orderId) },
  ],
  sagaLog,
);

const result = await placeOrder.run({
  sagaId: crypto.randomUUID(),
  orderId: "ord-10482",
  customerId: "cus-311",
  lines: [{ sku: "KB-TKL-RED", quantity: 1 }],
  totalCents: 12_900,
});
console.log(`Saga ${result.sagaId} finished as ${result.status}`);
```

ثلاث تفاصيل تحمل أغلب الثقل. يُنشأ الطلب «معلّقًا» أولًا، فيرى العملاء والخدمات الأخرى حالة وسيطة صادقة بدلًا من طلب مؤكد قد يختفي. ويتلقى كل مشارك معرّف الملحمة مفتاح عدم تكرار، ما يجعل الاستدعاءات المتكررة غير ضارة. ولا تعوّض الملحمة أبدًا بعد المحور: يُعاد محاولة إخفاق الحجز هناك، وإن نفدت إعادات المحاولة تُركن الملحمة «عالقة» لإنسان بدلًا من رد المبلغ لعميل نجح دفعه.

في الإنتاج لن تشغّل هذا في الذاكرة وحدها. فسيُستدعى المشاركون عبر رسائل مكتوبة بـ[صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/)، وستعيد مهمة استعادة تحميل السجلات المتروكة في «running» أو «compensating» بعد انهيار وتواصلها من `completedSteps`.

## متى تستخدمه

- حين يجب أن تحدّث عملية عمل بيانات تملكها خدمتان أو أكثر، ولكل خدمة قاعدة بياناتها.
- حين لا يستطيع مشارك أو أكثر المشاركة في معاملة موزعة: واجهات برمجية لأطراف ثالثة، أو وسطاء رسائل، أو مخازن NoSQL بلا دعم XA.
- حين قد تستغرق العملية من ثوانٍ إلى أيام (موافقات، وفحوص احتيال، وانتقاء في المستودع)، فيستحيل حمل الأقفال طوال مدتها.
- حين يكون لكل خطوة قد تحتاج تراجعًا عكس ذو معنى على مستوى العمل: تحرير، أو إلغاء، أو استرداد، أو رصيد دائن.
- حين تستطيع تحمّل حالات وسيطة مثل «معلّق» أو «قيد المعالجة»، وتصميم تجربة المستخدم حولها.

## متى لا تستخدمه

- حين تعيش كل البيانات في قاعدة بيانات واحدة. استخدم معاملة ACID محلية؛ فهي أبسط وأقوى.
- حين تحتاج عزلًا صارمًا، مثل دفتر أستاذ بنكي لا يجوز فيه لأي قارئ أن يرى تحويلًا نصف مطبّق. لا تستطيع الملحمة إعطاءك ذلك.
- حين لا يكون لخطوة تعويض معقول ولا يمكن وضعها بعد محور. أعد تصميم التدفق، أو أبقِ ذلك العمل داخل خدمة واحدة.
- حين تكون «الخدمات» في الحقيقة وحدة نشر واحدة مقسمة لأسباب تنظيمية. فدمج البيانات قد يكون أرخص من بناء ملاحم بينها.
- حين تكون العملية استدعاءً واحدًا لخدمة واحدة تعيد المحاولة داخليًا. فـ[إعادة المحاولة](../إعادة-المحاولة/) مع مفتاح عدم تكرار يكفي.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا أقفال موزعة، فتبقى الخدمات متاحة ومستقلة | لا عزل: ترى المعاملات الأخرى الحالات الوسيطة |
| تعمل مع مشاركين لا يستطيعون الانضمام إلى 2PC، مثل الواجهات البرمجية الخارجية | تحتاج كل خطوة قابلة للتعويض تعويضًا مكتوبًا يدويًا ومختبرًا |
| تدعم عمليات العمل طويلة الأمد لدقائق أو أيام | التعويض دلالي، لا دقيق: الاسترداد ليس تحصيلًا لم يُرسل |
| التقدم صريح وقابل للرصد في سجل الملحمة | أجزاء متحركة أكثر: منسّق أو سلسلة أحداث، وسجل، ومهام استعادة |
| تصبح معالجة الإخفاق جزءًا مصممًا من النطاق | تنقيح ملحمة راقصة يعني ربط الأحداث عبر الخدمات |

التوتر المحوري بين الاستقلالية والعزل. تشتري الملاحم لكل خدمة حرية التثبيت محليًا والمضي، وتدفع بحرف «I» في ACID. فبين الخطوة الأولى والأخيرة، يستطيع العالم رؤية طلب محجوز غير مدفوع، وتستطيع ملحمة متزامنة التصرف بناءً على تلك الحالة. عامل هذا مشكلة تصميم، لا علة. استخدم تدابير مضادة مثل الأقفال الدلالية (علم «معلّق» تحترمه العمليات الأخرى)، والتحديثات التبديلية، وإعادة قراءة القيم قبل المحور، وترتيب الخطوات بحيث يحدث العمل الأخطر قبل تثبيت أي شيء مرئي.

## ملاحظات التنفيذ

- **اجعل كل خطوة وكل تعويض متساوي القوى.** تُسلَّم الرسائل مرة واحدة على الأقل وقد يعيد المنسّق تشغيل خطوة بعد انهيار. وينبغي أن يزيل المشاركون التكرار، مثلًا بـ[صندوق الوارد المعاملاتي](../صندوق-الوارد-المعاملاتي/) أو [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/).
- **يجب ألا تخفق التعويضات نهائيًا.** أعد محاولتها بتراجع، ونبّه حين تواصل الإخفاق، وأعطِ المشغّلين طريقة لإنهائها يدويًا.
- **عالج سباق «التعويض قبل التنفيذ».** مع المراسلة اللاتزامنية، قد يصل طلب إلغاء قبل طلب الحجز الأصلي. وينبغي أن يسجل المشاركون شاهد قبر حتى يصبح الحجز المتأخر بلا أثر.
- **انشر بموثوقية.** الخطوة التي تحدّث قاعدة بياناتها ثم ترسل رسالة يجب ألا تفقد الرسالة إن انهارت بينهما. اقرن الملاحم بـ[صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/).
- **اربط كل شيء.** ضع معرّف الملحمة على كل رسالة وسطر سجل (انظر [معرّف الارتباط](../معرّف-الارتباط/))؛ فهو الطريقة الوحيدة لتتبع ملحمة عبر الخدمات.
- **اختر الأسلوب بحسب التعقيد.** التصميم الراقص جيد لثلاث أو أربع خطوات يملكها فريق واحد. وما زاد على ذلك، يُبقي المنسّق التدفق مفهومًا. والملحمة المنسّقة استخدام محدد لنمط [مدير العمليات](../مدير-العمليات/) من تكامل المؤسسات.
- **ميّزها عن جيرانها.** يصف [المعاملة التعويضية](../المعاملة-التعويضية/) كيف تتراجع عن جزء واحد من العمل؛ والملحمة التسلسل الكامل الذي يقرر متى تُستدعى تلك التراجعات. ويمرر [قسيمة التوجيه](../قسيمة-التوجيه/) قائمة خطوات مع الرسالة، ما يناسب التدفقات الخطية بلا حالة مركزية لكنه يجعل التعويض أصعب.
- **اختبر الإخفاق عند كل خطوة.** اجعل اختبارًا بمعاملات يُخفق الخطوة 1، ثم الخطوة 2، وهكذا، وتأكد من الحالة النهائية لكل مشارك.

## استخدامات معروفة

- Temporal وCadence محركا سير عمل يُستخدمان كثيرًا لتنفيذ الملاحم المنسّقة، مع التنفيذ الدائم بديلًا عن سجل الملحمة.
- يصف توثيق AWS Step Functions تنفيذ الملاحم بآلات حالة وفروع الالتقاط والتعويض.
- ينفذ إطار Eventuate Tram Sagas، من Chris Richardson، الملاحم المنسّقة لـJava وSpring.
- يوفر NServiceBus وMassTransit دعمًا للملاحم (يسمي MassTransit منسّقاته «state machine sagas»).
- يوفر Axon Framework دعم الملاحم لتطبيقات Java المدفوعة بالأحداث.

## أنماط ذات صلة

- [المعاملة التعويضية](../المعاملة-التعويضية/): إجراء التراجع لخطوة واحدة؛ وتركّب الملاحم كثيرًا منها.
- [الإيداع على مرحلتين](../الإيداع-على-مرحلتين/): البديل الذري القائم على الأقفال الذي تحل الملاحم محله حين يكون المشاركون مستقلين.
- [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/): يتيح لكل خطوة ملحمة تثبيت حالتها ورسالتها الصادرة ذريًا.
- [صندوق الوارد المعاملاتي](../صندوق-الوارد-المعاملاتي/): يجعل المشاركين آمنين ضد أوامر الملحمة المعاد تسليمها.
- [التنسيق المركزي](../التنسيق-المركزي/): أسلوب التنسيق المركزي للملاحم.
- [تصميم الرقصات](../تصميم-الرقصات/): أسلوب التنسيق المدفوع بالأحداث للملاحم.
- [مدير العمليات](../مدير-العمليات/): نمط المراسلة الذي تُبنى عليه الملحمة المنسّقة.
- [قسيمة التوجيه](../قسيمة-التوجيه/): طريقة أخف لتسلسل الخطوات، بمعالجة إخفاق أضعف.

## المراجع وقراءات إضافية

- Hector Garcia-Molina وKenneth Salem، «Sagas»، *Proceedings of the 1987 ACM SIGMOD International Conference on Management of Data*، 1987. الورقة الأصلية. <https://doi.org/10.1145/38713.38742>
- Chris Richardson، *Microservices Patterns*، Manning، 2018، الفصل 4، «Managing transactions with sagas». <https://www.manning.com/books/microservices-patterns>
- Chris Richardson، «Pattern: Saga»، microservices.io. <https://microservices.io/patterns/data/saga.html>
- Microsoft، «Saga design pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/saga>
- Microsoft، «Compensating Transaction pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/compensating-transaction>
- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns*، Addison-Wesley، 2003، «Process Manager». <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ProcessManager.html>
- Pat Helland، «Life beyond Distributed Transactions: an Apostate's Opinion»، Conference on Innovative Data Systems Research (CIDR)، 2007.
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017، الفصل 9، «Consistency and Consensus».
- ويكيبيديا، «Long-running transaction». <https://en.wikipedia.org/wiki/Long-running_transaction>
- ويكيبيديا، «Compensating transaction». <https://en.wikipedia.org/wiki/Compensating_transaction>
