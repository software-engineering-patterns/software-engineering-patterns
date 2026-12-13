---
title: الجدولة والوكيل والمشرف
slug: الجدولة-والوكيل-والمشرف
category: cloud
kind: pattern
summary: نسّق عملية موزعة متعددة الخطوات بمجدول يقود الخطوات، ووكلاء يستدعون كل خدمة بعيدة، ومشرف يكشف الخطوات العالقة أو المخفقة ويستعيدها.
aliases:
  - المجدول والوكيل والمشرف
  - Scheduler Agent Supervisor
tags:
  - workflow
  - orchestration
  - resilience
  - distributed-systems
related:
  - الملحمة
  - المعاملة-التعويضية
  - مدير-العمليات
  - التنسيق-المركزي
  - انتخاب-القائد
  - إعادة-المحاولة
  - شجرة-المشرفين
  - عقد-الإيجار
---
# الجدولة والوكيل والمشرف

## ملخص

يقسّم نمط المجدول والوكيل والمشرف مهمة تشغيل عملية موزعة طويلة متعددة الخطوات إلى ثلاثة أدوار. يعمل المجدول عبر الخطوات ويسجل التقدم في مخزن حالة دائم. ويغلّف الوكلاء الاستدعاءات إلى كل خدمة بعيدة. ويعمل المشرف باستقلال، ويمسح مخزن الحالة بحثًا عن خطوات أخفقت أو تعطلت، ويقرر إن كان سيعيد محاولتها، أو يتراجع عن العمل المنجز حتى الآن، أو يصعّد إلى شخص.

## الغرض

جعل سير عمل يمتد عبر عدة خدمات وموارد بعيدة يتعافى تلقائيًا من الإخفاقات العابرة، والعمال المنهارين، والاستدعاءات المعلقة، وينتهي باتساق إما بالإتمام أو بالتراجع النظيف عن عمله.

## المشكلة

تبيع شركة سفر باقات تجمع رحلة جوية، وغرفة فندق، وسيارة مستأجرة. وحجز باقة يعني استدعاء ثلاث واجهات برمجية لشركاء، لكلٍّ منها تأخيره، وأنماط أخطائه، ونوافذ صيانته، ثم تحصيل بطاقة العميل.

شغّلت النسخة الأولى الحجز كله داخل معالج طلب HTTP واحد. ونجح ذلك معظم الوقت. ثم وصلت المشكلات. كانت واجهة الفندق تستغرق أحيانًا 90 ثانية فيقطع موازن الحمل الطلب عند 60، تاركًا رحلة محجوزة دون أن يعلم أحد. وأعاد نشر تشغيل خدمة الحجز في منتصف بضع مئات من الحجوزات؛ فانتهى أولئك العملاء برحلة وفندق لكن بلا سيارة، وبلا سجل لأي خطوة بُلغت. وأرجع شريك خطأ خادم، فرمت الشيفرة استثناءً، وبقيت الرحلة التي حُجزت أصلًا محجوزة حتى ألغاها وكيل دعم يدويًا بعد أيام.

لكل إخفاق الجذر نفسه: عاش التقدم فقط في ذاكرة عملية واحدة، فحين ماتت تلك العملية أو استسلمت، لم يعرف أحد ما حدث، ولم يكن أحد مسؤولًا عن إنهاء المهمة أو التراجع عنها.

## السياق والقوى المؤثرة

- **تخفق الخطوات البعيدة باستقلال.** قد يكون أي شريك بطيئًا، أو معطلًا، أو يُرجع خطأً في أي وقت.
- **تموت العمليات.** تقتل النشرات، والانهيارات، وأحداث التوسع العمال في منتصف مهمة.
- **بعض الإخفاقات عابرة، وبعضها لا.** المهلة تستحق إعادة محاولة؛ و«الغرفة لم تعد متاحة» لا تستحق.
- **الإتمام الجزئي مكلف.** الرحلة المحجوزة بلا فندق تكلف العمل مالًا وتربك العميل.
- **لا توجد معاملة موزعة.** لا تستطيع واجهات الشركاء البرمجية المشاركة في [الالتزام على مرحلتين](https://en.wikipedia.org/wiki/Two-phase_commit_protocol)؛ فكل خطوة تلتزم وحدها.
- **يجب ألا يكرر منطق التعافي العمل.** إن فُقدت نتيجة خطوة، يجب ألا تحجز إعادة محاولتها رحلة ثانية.

## الحل

افصل «أداء العمل» عن «ملاحظة أن العمل ساء»، وأبقِ كل التقدم في مخزن حالة دائم يستطيع كلاهما رؤيته.

- **المجدول.** يتلقى طلبًا، وينشئ سجل حالة له، ويشغّل خطواته بالترتيب. وقبل كل خطوة يكتب حالة الخطوة (مثلًا «قيد المعالجة») وموعدًا نهائيًا، يُسمى كثيرًا وقت الإتمام المطلوب. وبعد كل خطوة يسجل النتيجة. وإن انهار المجدول، ينجو سجل حالته.
- **الوكيل.** يغلّف الاستدعاء إلى خدمة أو مورد بعيد واحد: البروتوكول، والمصادقة، و[المهلة](../المهلة/)، ومفتاح تساوي قوى حتى لا يكون للاستدعاء المكرر أثر إضافي. وعادةً يوجد وكيل واحد لكل اعتمادية خارجية. ويبلّغ الوكلاء النجاح أو الإخفاق إلى المجدول، مباشرة أو عبر رسائل.
- **المشرف.** يعمل على مؤقت، منفصلًا عن المجدول. يبحث عن سجلات الحالة التي أخفقت خطوتها الحالية أو تجاوزت موعدها النهائي. ولكلٍّ منها يقرر ما يفعل: إعادة تشغيل الخطوة (بإعادتها إلى المجدول)، أو الاستسلام وبدء التراجع عن الخطوات المكتملة عبر [المعاملة التعويضية](../المعاملة-التعويضية/)، أو تعليم المهمة لانتباه بشري حين تُستنفد إعادات المحاولة.
- **مخزن الحالة.** سجل دائم لكل مهمة: الخطوة الحالية، وحالة كل خطوة، وموعدها النهائي، وعدد المحاولات، وأي بيانات لازمة للتراجع عنها.

يحوّل الموعد النهائي التعليق الصامت إلى شيء يستطيع المشرف رؤيته، ويمنع عدد المحاولات المشرف من إعادة المحاولة إلى الأبد. ولأن المجدول والمشرف قد يلمسان كلاهما السجل نفسه، تستخدم التحديثات [التحكم المتفائل في التزامن](https://en.wikipedia.org/wiki/Optimistic_concurrency_control) أو [عقد الإيجار](../عقد-الإيجار/) على السجل، فلا يعمل على مهمة إلا فاعل واحد في آن. وإن شغّلت عدة نسخ من المشرف للإتاحة، استخدم [انتخاب القائد](../انتخاب-القائد/) أو قسّم السجلات حتى لا يستعيد مشرفان المهمة نفسها أبدًا.

## البنية

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Scheduler
    participant DB as State store
    participant A as Agent (hotel)
    participant H as Hotel API
    participant SV as Supervisor
    C->>S: Book package
    S->>DB: step=hotel, status=processing, completeBy=now+2m
    S->>A: Reserve room (idempotency key)
    A->>H: POST /reservations
    Note over S,A: Scheduler process crashes
    loop every 30 s
        SV->>DB: find processing steps past completeBy
    end
    SV->>DB: attempts+1, status=pending
    SV->>S: resume booking
    S->>A: Reserve room (same key)
    A->>H: POST /reservations (deduplicated)
    S->>DB: step=hotel, status=succeeded
```

يعلّم المجدول خطوة قيد المعالجة بموعد نهائي قبل استدعاء الوكيل. وإن مات المجدول، يبقى السجل في «قيد المعالجة» بعد موعده النهائي. فيجده كنس المشرف التالي، ويزيد عدد المحاولات، ويعيد المهمة إلى نسخة مجدول. ولأن الوكيل يرسل مفتاح تساوي القوى نفسه، يتعرف الشريك على الحجز المكرر ويُرجع النتيجة الأصلية بدلًا من حجز غرفة ثانية. وإن بُلغ حد المحاولات، يحوّل المشرف المهمة بدلًا من ذلك إلى وضع التعويض ويتراجع المجدول عن الخطوات المكتملة بترتيب عكسي.

## مثال

يُبقي هذا المخطط بـTypeScript الأدوار منفصلة. ومخزن الحالة والوكلاء واجهات؛ وفي نظام حقيقي سيكون المخزن جدول قاعدة بيانات وسيغلّف الوكلاء عملاء HTTP.

```typescript
type StepName = "flight" | "hotel" | "car" | "payment";
type StepStatus = "pending" | "processing" | "succeeded" | "failed" | "compensation-failed" | "compensated";
type TaskMode = "forward" | "compensating" | "completed" | "aborted" | "needs-attention";

interface StepState { status: StepStatus; attempts: number; completeBy?: number; result?: string; error?: string }

interface BookingTask {
  id: string;
  mode: TaskMode;
  steps: Record<StepName, StepState>;
  version: number;
}

interface TaskStore {
  get(id: string): Promise<BookingTask>;
  save(task: BookingTask): Promise<boolean>; // false if version changed underneath us
  findStalled(now: number): Promise<BookingTask[]>; // processing past completeBy, failed, or compensation-failed
}

interface Agent {
  execute(taskId: string, idempotencyKey: string): Promise<string>; // returns a confirmation reference
  compensate(taskId: string, reference: string): Promise<void>;
}

class PermanentFailure extends Error {}

const ORDER: StepName[] = ["flight", "hotel", "car", "payment"];

export class Scheduler {
  constructor(
    private readonly store: TaskStore,
    private readonly agents: Record<StepName, Agent>,
    private readonly stepTimeoutMs = 120_000,
    private readonly now: () => number = Date.now,
  ) {}

  async run(taskId: string): Promise<void> {
    let task = await this.store.get(taskId);
    if (task.mode === "compensating") return this.compensate(task);

    for (const step of ORDER) {
      if (task.steps[step].status === "succeeded") continue;

      task.steps[step] = { ...task.steps[step], status: "processing", completeBy: this.now() + this.stepTimeoutMs };
      if (!(await this.commit(task))) return; // someone else owns the task now
      task = await this.store.get(taskId);

      try {
        const ref = await this.agents[step].execute(task.id, `${task.id}:${step}`);
        task.steps[step] = { ...task.steps[step], status: "succeeded", result: ref };
      } catch (error) {
        task.steps[step] = { ...task.steps[step], status: "failed", error: String(error) };
        if (error instanceof PermanentFailure) task.mode = "compensating";
        await this.commit(task);
        if (task.mode === "compensating") return this.compensate(await this.store.get(taskId));
        return; // transient: leave it for the supervisor
      }
      if (!(await this.commit(task))) return;
      task = await this.store.get(taskId);
    }
    task.mode = "completed";
    await this.commit(task);
  }

  private async compensate(task: BookingTask): Promise<void> {
    for (const step of [...ORDER].reverse()) {
      const state = task.steps[step];
      if (!["succeeded", "compensation-failed"].includes(state.status) || !state.result) continue;
      try {
        await this.agents[step].compensate(task.id, state.result); // must be idempotent too
      } catch (error) {
        task.steps[step] = { ...state, status: "compensation-failed", error: String(error) };
        await this.commit(task);
        return; // still compensating: the supervisor will resume it
      }
      task.steps[step] = { ...state, status: "compensated" };
      await this.commit(task);
      task = await this.store.get(task.id);
    }
    task.mode = "aborted";
    await this.commit(task);
  }

  private async commit(task: BookingTask): Promise<boolean> {
    const saved = await this.store.save({ ...task, version: task.version + 1 });
    return saved;
  }
}
```

لا يستدعي المشرف شريكًا أبدًا. إنه فقط يقرأ الحالة، ويقرر، ويعيد العمل:

```typescript
export class Supervisor {
  constructor(
    private readonly store: TaskStore,
    private readonly resume: (taskId: string) => Promise<void>, // for example, enqueue a "resume" message
    private readonly maxAttempts = 3,
    private readonly now: () => number = Date.now,
  ) {}

  async sweep(): Promise<void> {
    for (const task of await this.store.findStalled(this.now())) {
      if (task.mode !== "forward" && task.mode !== "compensating") continue; // finished or escalated
      const step = ORDER.find((s) => ["processing", "failed", "compensation-failed"].includes(task.steps[s].status));
      if (!step) continue;
      const state = task.steps[step];
      const attempts = state.attempts + 1;

      if (task.mode === "compensating") {
        // Compensation itself stalled: retry it, then ask a human.
        if (attempts > this.maxAttempts) task.mode = "needs-attention";
      } else if (attempts > this.maxAttempts) {
        task.mode = "compensating";
      }
      // A step awaiting compensation keeps its status so the scheduler knows to undo it.
      task.steps[step] = { ...state, status: state.status === "compensation-failed" ? state.status : "pending", attempts };

      const saved = await this.store.save({ ...task, version: task.version + 1 });
      if (saved && task.mode !== "needs-attention") await this.resume(task.id);
      if (saved && task.mode === "needs-attention") console.error(`booking ${task.id} needs manual recovery at step ${step}`);
    }
  }
}

declare const store: TaskStore;
declare const agents: Record<StepName, Agent>;
declare function enqueueResume(taskId: string): Promise<void>;
declare function isLeader(): Promise<boolean>; // see Leader Election

const scheduler = new Scheduler(store, agents);
const supervisor = new Supervisor(store, enqueueResume);

// Scheduler instances consume "start" and "resume" messages.
export const onBookingMessage = (taskId: string) => scheduler.run(taskId);

// Only the elected leader sweeps, every 30 seconds.
setInterval(async () => {
  if (await isLeader()) await supervisor.sweep();
}, 30_000);
```

الخاصية المهمة أن كل مسار تعافٍ يمر عبر مخزن الحالة. لا شيء يعتمد على بقاء العملية الأصلية حية، ويحمل كل استدعاء وكيل مفتاح تساوي قوى ثابتًا، فيستطيع المشرف استئناف أي مهمة بقدر ما يحتاج بلا حجز مزدوج.

## متى تستخدمه

- حين تمتد عملية عمل عبر عدة خدمات أو موارد بعيدة لا تستطيع تشارك معاملة.
- حين قد تخفق الخطوات عابرًا، وتريد إعادات محاولة تلقائية بلا شخص يراقب.
- حين قد ينهار العمال أو يُعاد نشرهم في المنتصف، ويجب أن تنجو العملية من ذلك.
- حين يكون الإتمام الجزئي غير مقبول، فيجب التراجع عن العمليات المخفقة عبر التعويض.
- حين تحتاج رؤية أين تقف كل عملية طويلة التشغيل ولماذا هي عالقة.

## متى لا تستخدمه

- حين يكون العمل استدعاءً واحدًا أو تسلسلًا قصيرًا داخل معاملة قاعدة بيانات واحدة. فـ[إعادة المحاولة](../إعادة-المحاولة/) حوله يكفي.
- حين يكون محرك سير عمل دائم متاحًا لك. فالمنتجات في ذلك المجال تنفذ المجدول، ومخزن الحالة، والمؤقتات، والتعافي لك؛ وكتابة نسختك نادرًا ما تستحق.
- حين تكون الخطوات تفاعلات مستقلة طبيعيًا مع الأحداث، بلا منسّق مركزي. فقد يلائم [تصميم الرقصات](../تصميم-الرقصات/) أفضل.
- حين لا يمكن جعل الخطوات متساوية القوى ولا يمكن تعويضها. فستسبب إعادات محاولة المشرف تكرارات، ولا شيء يستطيع إصلاحها.
- حين تكون ميزانية التأخير ضيقة وتزامنية. فكنسات المشرف تضيف ثوانٍ أو دقائق إلى التعافي.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| ينجو من انهيارات العمال، لأن التقدم يعيش في مخزن دائم | ثلاثة أدوار، ومخزن حالة، ومؤقتات للبناء، والنشر، والمراقبة |
| يحوّل التعليقات إلى مهل قابلة للكشف بتعافٍ صريح | يتأخر التعافي بفاصل كنس المشرف |
| يفصل سياسة إعادة المحاولة والتعويض عن خطوات العمل | يجب أن يكون كل استدعاء وكيل وكل تعويض متساوي القوى |
| يعطي سجلًا واضحًا قابلًا للاستعلام عن تقدم كل مهمة | يجب جعل المشرف نفسه عالي الإتاحة دون تعافٍ مزدوج |
| يحد إعادات المحاولة ويصعّد إلى البشر حين تستسلم الأتمتة | معقد الاختبار: إخفاقات عند كل خطوة، في كل وضع، مع سباقات |

التوتر المحوري بين الاستقلالية والسيطرة. ترك كل مجدول يعمل بحرية يُبقي المسار السعيد بسيطًا وسريعًا؛ وإضافة مشرف يستطيع التدخل في أي وقت تعطيك تعافيًا موثوقًا لكنها تُدخل فاعلًا ثانيًا يلمس الحالة نفسها، بما يستتبعه ذلك من سباقات وتنسيق. أبقِ مهمة المشرف ضيقة: ينبغي أن يكشف، ويقرر، ويعيد فقط، ولا يؤدي خطوات العمل بنفسه أبدًا. استخدم كتابات مُصدَرة أو إيجارات على كل تغيير حالة، واجعل فاصل الكنس ومواعيد الخطوات النهائية تعكس كم يستغرق كل شريك عادةً.

## ملاحظات التنفيذ

- **اكتب قبل أن تستدعي.** سجّل «قيد المعالجة» بموعد نهائي قبل استدعاء وكيل. فالكتابة بعد الاستدعاء تترك نافذة يفقد فيها انهيار كل أثر للمحاولة.
- **اختر المواعيد النهائية لكل خطوة.** لتفويض الدفع وحجز الفندق مدد عادية مختلفة جدًا. ومهلة عامة واحدة إما تعطّل التعافي أو تطلقه مبكرًا جدًا.
- **استخدم مفاتيح تساوي قوى ثابتة.** اشتقها من معرّف المهمة واسم الخطوة، كما يفعل المثال، حتى تكون إعادات المحاولة والاستئنافات آمنة. انظر [مفتاح عدم التكرار](../مفتاح-عدم-التكرار/).
- **صنّف الإخفاقات.** تعود الأخطاء العابرة إلى المشرف لإعادة المحاولة؛ وتذهب الدائمة (بطاقة غير صالحة، ولا إتاحة) مباشرة إلى التعويض.
- **قد تخفق التعويضات أيضًا.** عاملها خطوات بإعادات محاولتها وتصعيد نهائي إلى شخص.
- **شغّل المشرف بتكرار لكن منفردًا.** استخدم انتخاب القائد أو إيجارًا، أو قسّم المهام بين المشرفين بالمعرّف.
- **فضّل الرسائل على الاستدعاءات المباشرة.** جعل المشرف ينشر رسالة «استئناف»، بدلًا من استدعاء نسخة مجدول، يتيح لأي نسخة سليمة التقاط المهمة.
- **اختبر بحقن الأعطال.** اقتل المجدول بين كل زوج من الخطوات في الاختبارات، واجعل الوكلاء يخفقون ويتعلقون، ثم تحقق من أن كل مهمة تنتهي مكتملة أو مُجهضة.

## استخدامات معروفة

- قدّم إرشاد *Cloud Design Patterns* من Microsoft (2014) النمط، ويصونه Azure Architecture Center.
- تحزم محركات سير العمل الدائمة مثل Azure Durable Functions وAWS Step Functions وTemporal الأدوار نفسها: سجل دائم للتقدم، ومؤقتات لمواعيد الخطوات النهائية، وإعادات محاولة تلقائية، وخطافات للتعويض.
- تطبق مشرفات Erlang/OTP فكرة المشرف على العمليات: يراقب مشرف العمال ويعيد تشغيلهم بحسب سياسة، كما وُصف في عمل Joe Armstrong عن الأنظمة الموثوقة.

## أنماط ذات صلة

- [الملحمة](../الملحمة/): نموذج المعاملات الذي ينفذه هذا النمط كثيرًا؛ والمجدول والوكيل والمشرف طريقة ملموسة منسّقة لتشغيل ملحمة واستعادتها.
- [المعاملة التعويضية](../المعاملة-التعويضية/): ما يشغّله المجدول حين يجب التراجع عن مهمة.
- [مدير العمليات](../مدير-العمليات/): نمط مراسلة للتوجيه عبر خطوات متعددة بحالة مركزية؛ ويفتقد دور المشرف المنفصل.
- [التنسيق المركزي](../التنسيق-المركزي/): الأسلوب العام لمنسّق مركزي؛ ويضيف هذا النمط كشف الإخفاق والتعافي صراحة.
- [انتخاب القائد](../انتخاب-القائد/): يضمن ألا تستعيد مهمة معينة إلا نسخة مشرف واحدة.
- [إعادة المحاولة](../إعادة-المحاولة/): يعالج إعادات المحاولة السريعة داخل الاستدعاء؛ ويعالج المشرف البطيئة خارج النطاق بعد أن تستسلم عملية أو تموت.
- [شجرة المشرفين](../شجرة-المشرفين/): يعيد تشغيل العمليات المنهارة في هرم؛ ويشرف هذا النمط على مهام العمل بدلًا من العمليات.
- [عقد الإيجار](../عقد-الإيجار/): ملكية محدودة الوقت لسجل مهمة، حتى يمكن تولي عمل مالك منهار بأمان.

## المراجع وقراءات إضافية

- Microsoft، «Scheduler Agent Supervisor pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/scheduler-agent-supervisor>
- Alex Homer وJohn Sharp وLarry Brader وMasashi Narumoto وTrent Swanson، *Cloud Design Patterns: Prescriptive Architecture Guidance for Cloud Applications*، Microsoft patterns & practices، 2014. <https://learn.microsoft.com/en-us/previous-versions/msp-n-p/dn568099(v=pandp.10)>
- Microsoft، «Compensating Transaction pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/compensating-transaction>
- Microsoft، «Leader Election pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/leader-election>
- Hector Garcia-Molina وKenneth Salem، «Sagas»، *Proceedings of the 1987 ACM SIGMOD International Conference on Management of Data*، ACM، 1987. <https://doi.org/10.1145/38713.38742>
- Gregor Hohpe وBobby Woolf، «Process Manager»، في *Enterprise Integration Patterns*، Addison-Wesley، 2003. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ProcessManager.html>
- Chris Richardson، «Pattern: Saga»، microservices.io. <https://microservices.io/patterns/data/saga.html>
- Joe Armstrong، *Making Reliable Distributed Systems in the Presence of Software Errors*، أطروحة دكتوراه، Royal Institute of Technology (KTH)، ستوكهولم، 2003.
- توثيق Erlang/OTP، «Supervisor Behaviour». <https://www.erlang.org/doc/system/sup_princ.html>
