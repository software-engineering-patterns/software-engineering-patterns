---
title: متحكم التطبيق
slug: متحكم-التطبيق
category: enterprise-application
kind: pattern
summary: مركِز التنقل بين الشاشات وتدفق التطبيق في كائن واحد يقرر أي منطق نطاق يُشغَّل وأي عرض يُظهر تاليًا، بناءً على الطلب والحالة الراهنة للتفاعل.
aliases:
  - متحكم التطبيق
  - متحكم التدفق
  - Application Controller
  - Flow Controller
tags:
  - web
  - presentation
  - navigation
  - workflow
  - poeaa
related:
  - المتحكم-الأمامي
  - متحكم-الصفحة
  - الحالة
  - آلة-الحالات-المحدودة
  - الأمر
  - النموذج-والعرض-والمتحكم
  - طبقة-الخدمة
  - عرض-القالب
---
# متحكم التطبيق

## ملخص

متحكم التطبيق كائن في طبقة العرض يملك تدفق التفاعل: بمعرفة ما فعله المستخدم للتو وأين هو في عملية، يقرر أي قطعة من منطق النطاق تُشغَّل وأي شاشة تُعرض تاليًا. وتعالج متحكمات المدخلات ([المتحكم الأمامي](../المتحكم-الأمامي/) أو [متحكم الصفحة](../متحكم-الصفحة/)) تفاصيل HTTP ثم تسأل متحكم التطبيق «ماذا الآن؟». فتكفّ قواعد التنقل عن التبعثر عبر المعالجات والقوالب وتصبح نموذجًا واحدًا تستطيع قراءته، واختباره، وتغييره.

## أسماء أخرى

متحكم التدفق. وكثيرًا ما تسمّي أطر العمل الشيء نفسه تدفقًا، أو معالجًا متعدد الخطوات، أو محادثة، أو تعريف عملية.

## الغرض

فصل المنطق الذي يقرر ترتيب الشاشات والإجراءات عن الشيفرة التي تحلّل الطلبات وعن الشيفرة التي تصيّر العروض، حتى يعيش التنقل المعقد أو المعتمد على الحالة في مكان واحد.

## المشكلة

فكّر في بوابة مرتجعات لبائع تجزئة إلكتروني. يبدأ العميل إرجاعًا، ويختار الأصناف، ويعطي سببًا. فإن كان السبب «تالف»، يجب أن يرفع صورًا قبل المتابعة. ثم يختار استردادًا أو استبدالًا. ويقود الاستبدال إلى شاشة لاختيار مقاس أو لون البديل؛ ويتخطى الاسترداد لطلب مدفوع ببطاقة هدية شاشة طريقة الدفع؛ وتحتاج الطلبات فوق قيمة معينة شاشة تأكيد بخيارات ملصق شحن الإرجاع. ويستطيع العملاء الرجوع، ويستطيع وكيل دعم يستخدم التدفق نفسه على الهاتف تخطي خطوة الصور.

في النسخة الأولى، يحتوي كل معالج صفحة منطق «إلى أين بعد ذلك؟» الخاص به: يفحص معالج السبب «تالف» ويعيد التوجيه إلى الصور، ويعيد معالج الصور التوجيه إلى صفحة الحل، ويفحص معالج الحل نوع الدفع، وهكذا. وتحتوي القوالب روابط «رجوع» بعناوين URL مكتوبة صراحةً. والآن يضيف العمل قاعدة: الأصناف الخطرة (البطاريات، والبخاخات) لا يمكن شحنها عائدة وتحتاج تأكيد تخلّص بدلًا من ذلك. ولتطبيقها تلمس خمسة معالجات وثلاثة قوالب، وما زلت غير متأكد أن كل مسار عبر التدفق صالح، لأن التدفق لا يوجد في أي مكان كاملًا. إنه خاصية ناشئة عن إعادات التوجيه.

## السياق والقوى المؤثرة

- **يعتمد ترتيب الشاشات على الحالة.** الإجابات السابقة، ودور المستخدم، وكائنات النطاق المعنية كلها تغيّر ما يأتي تاليًا.
- **منطق التدفق ليس HTTP ولا منطق نطاق.** لا ينتمي إلى تحليل الطلبات، وينبغي ألا يعرف نموذج النطاق عن الشاشات.
- **تتغير التدفقات كثيرًا.** تضيف فرق المنتج خطوات، وتعيد ترتيبها، وتُدخل تفرعات؛ وتريد أن تكون تلك التغييرات محلية.
- **الرؤية تساعد.** التدفق الذي تستطيع طباعته جدولًا أو مخططًا تدفق تستطيع مراجعته مع العمل واختباره بشمول.
- **لغير المباشرة كلفة.** للتنقل الخطي أو التافه، طبقة متحكم إضافية عبء خالص.
- **قد يكون للتدفق نفسه عدة واجهات أمامية.** قد يتشارك معالج ويب متعدد الخطوات ووحدة تحكم وكيل قواعد التنقل بينما يصيّران بشكل مختلف.

## الحل

أدخل متحكم تطبيق يحمل نوعين من المعرفة: أي أمر نطاق يُشغَّل استجابةً لحدث، وأي عرض يُقدَّم بعده. وتترجم متحكمات المدخلات الطلب إلى حدث (مثلًا «أُرسل السبب») مع بيانات، ثم تفوّض إلى متحكم التطبيق. فيستشير حالته الراهنة، ويشغّل الأمر المناسب، ويختار الحالة التالية، ويعيد العرض المراد تصييره. ثم يصيّر متحكم المدخلات ذلك العرض.

المشاركون:

- **متحكم المدخلات**: متحكم أمامي أو متحكم صفحة يعالج آليات الطلب والاستجابة.
- **متحكم التطبيق**: يحمل تعريف التدفق وحالة التفاعل الراهنة، ويقرر الأمر والعرض التاليين.
- **أوامر النطاق**: عمليات على النطاق أو [طبقة الخدمة](../طبقة-الخدمة/) (سجّل سببًا، وأرفق صورًا، وأنشئ استبدالًا). تتبع نمط [الأمر](../الأمر/).
- **العروض**: ما يراه المستخدم تاليًا، معرّفة بالاسم حتى لا يعتمد المتحكم على تقنية التصيير.
- **حالة التدفق**: أين المستخدم في التفاعل، مخزنة في الجلسة، أو قاعدة بيانات، أو رمز.

تُنمذج تدفقات كهذه طبيعيًا [آلةَ حالات محدودة](https://en.wikipedia.org/wiki/Finite-state_machine): الحالات شاشات، والأحداث إجراءات المستخدم، والحراس يختارون بين التفرعات. ويمكن أن يكون تعريف التدفق شيفرة عادية أو بيانات وصفية تُفسَّر وقت التشغيل، وللتطبيق الكبير عادةً عدة متحكمات تطبيق، واحد لكل حالة استخدام، بدلًا من واحد عملاق.

كيف يختلف هذا عن جيرانه؟ يجيب المتحكم الأمامي عن «أي معالج يستقبل هذا الطلب؟»؛ ويجيب متحكم التطبيق عن «بمعرفة ما حدث للتو، ما الذي يأتي تاليًا؟». ويتيح نمط [الحالة](../الحالة/) لكائن تغيير سلوكه بحالته؛ وقد يستخدم متحكم التطبيق الحالة أو جدول حالات داخليًا، لكن مهمته التنقل في طبقة العرض.

## البنية

```mermaid
flowchart LR
    U[Browser] --> IC[Input controller]
    IC -->|event + data| AC[Application controller]
    AC -->|lookup state + event| FD[(Flow definition)]
    AC -->|run| CMD[Domain command]
    CMD --> SVC[Service layer]
    AC -->|next view name| IC
    IC -->|render| V[View]
    V --> U
```

لا يقرر متحكم المدخلات التنقل أبدًا. يحوّل HTTP إلى حدث ويسلّمه. ويبحث متحكم التطبيق عن الانتقال للحالة والحدث الراهنين، ويشغّل الأمر المحروس، ويسجّل الحالة الجديدة، ويعيد اسم عرض مع نموذج. وتعريف التدفق بيانات يفسّرها المتحكم، فيمكن سرده، ورسمه مخططًا، واختباره دون متصفح.

## مثال

يُعرَّف تدفق المرتجعات جدولًا من الحالات. تسمّي كل حالة عرضها، ولكل حدث، إجراء نطاق اختياريًا مع قائمة مرتبة من الانتقالات المحروسة. والمتحكم عام ولا يعرف شيئًا عن المرتجعات.

```typescript
type ReturnState =
  | "selectItems" | "reason" | "photos" | "resolution"
  | "exchangeOptions" | "hazardousDisposal" | "confirm" | "done";

type ReturnEvent = "submit" | "back";

interface ReturnDraft {
  returnId: string;
  orderTotalCents: number;
  items: { sku: string; quantity: number; hazardous: boolean }[];
  reason?: "damaged" | "wrongSize" | "changedMind";
  resolution?: "refund" | "exchange";
  actorRole: "customer" | "agent";
}

interface Transition<S extends string, M> {
  to: S;
  when?: (model: M) => boolean; // first matching transition wins
}

interface EventHandler<S extends string, M> {
  action?: (model: M, input: unknown) => Promise<M>; // domain command
  next: Transition<S, M>[];
}

interface StateDef<S extends string, E extends string, M> {
  view: string;
  on: Partial<Record<E, EventHandler<S, M>>>;
}

type FlowDefinition<S extends string, E extends string, M> = Record<S, StateDef<S, E, M>>;

class ApplicationController<S extends string, E extends string, M> {
  constructor(private readonly flow: FlowDefinition<S, E, M>) {}

  async handle(current: S, event: E, model: M, input: unknown): Promise<{ state: S; view: string; model: M }> {
    const handler = this.flow[current].on[event];
    if (!handler) throw new Error(`Event "${event}" is not allowed in state "${current}"`);

    const updated = handler.action ? await handler.action(model, input) : model;
    const transition = handler.next.find((t) => t.when?.(updated) ?? true);
    if (!transition) throw new Error(`No transition from "${current}" on "${event}"`);

    return { state: transition.to, view: this.flow[transition.to].view, model: updated };
  }
}
```

تعمل الحراس بعد الإجراء، فترى الإجابة التي أعطاها المستخدم للتو. ويُقرأ تدفق المرتجعات نفسه تقريبًا كوصف العمل، ويفوّض كل إجراء إلى خدمة تؤدي العمل الحقيقي.

```typescript
declare const returns: {
  recordItems(id: string, input: unknown): Promise<ReturnDraft>;
  recordReason(id: string, input: unknown): Promise<ReturnDraft>;
  attachPhotos(id: string, input: unknown): Promise<ReturnDraft>;
  recordResolution(id: string, input: unknown): Promise<ReturnDraft>;
  chooseReplacement(id: string, input: unknown): Promise<ReturnDraft>;
  acknowledgeDisposal(id: string, input: unknown): Promise<ReturnDraft>;
  submit(id: string): Promise<ReturnDraft>;
};

const hasHazardous = (m: ReturnDraft) => m.items.some((i) => i.hazardous);
const needsPhotos = (m: ReturnDraft) => m.reason === "damaged" && m.actorRole === "customer";
const wantsExchange = (m: ReturnDraft) => m.resolution === "exchange";

const returnsFlow: FlowDefinition<ReturnState, ReturnEvent, ReturnDraft> = {
  selectItems: {
    view: "returns/select-items",
    on: { submit: { action: (m, i) => returns.recordItems(m.returnId, i), next: [{ to: "reason" }] } },
  },
  reason: {
    view: "returns/reason",
    on: {
      submit: {
        action: (m, i) => returns.recordReason(m.returnId, i),
        next: [{ to: "photos", when: needsPhotos }, { to: "resolution" }],
      },
      back: { next: [{ to: "selectItems" }] },
    },
  },
  photos: {
    view: "returns/photos",
    on: {
      submit: { action: (m, i) => returns.attachPhotos(m.returnId, i), next: [{ to: "resolution" }] },
      back: { next: [{ to: "reason" }] },
    },
  },
  resolution: {
    view: "returns/resolution",
    on: {
      submit: {
        action: (m, i) => returns.recordResolution(m.returnId, i),
        next: [
          { to: "hazardousDisposal", when: hasHazardous },
          { to: "exchangeOptions", when: wantsExchange },
          { to: "confirm" },
        ],
      },
      back: { next: [{ to: "photos", when: needsPhotos }, { to: "reason" }] },
    },
  },
  hazardousDisposal: {
    view: "returns/hazardous-disposal",
    on: {
      submit: {
        action: (m, i) => returns.acknowledgeDisposal(m.returnId, i),
        next: [{ to: "exchangeOptions", when: wantsExchange }, { to: "confirm" }],
      },
      back: { next: [{ to: "resolution" }] },
    },
  },
  exchangeOptions: {
    view: "returns/exchange-options",
    on: {
      submit: { action: (m, i) => returns.chooseReplacement(m.returnId, i), next: [{ to: "confirm" }] },
      back: { next: [{ to: "resolution" }] },
    },
  },
  confirm: {
    view: "returns/confirm",
    on: {
      submit: { action: (m) => returns.submit(m.returnId), next: [{ to: "done" }] },
      back: { next: [{ to: "resolution" }] },
    },
  },
  done: { view: "returns/done", on: {} },
};

export const returnsController = new ApplicationController(returnsFlow);
```

لا يفعل متحكم المدخلات، هنا أمر مسجّل لدى متحكم أمامي، إلا ترجمة HTTP إلى حدث وتصيير النتيجة. وتعيش حالة التدفق في تخزين على جانب الخادم مفهرس بمعرّف الإرجاع.

```typescript
declare const flowSessions: {
  load(returnId: string): Promise<{ state: ReturnState; model: ReturnDraft }>;
  save(returnId: string, state: ReturnState, model: ReturnDraft): Promise<void>;
};
declare function render(view: string, model: ReturnDraft): string;

async function postReturnStep(returnId: string, form: Record<string, unknown>): Promise<string> {
  const session = await flowSessions.load(returnId);
  const event: ReturnEvent = form.action === "back" ? "back" : "submit";
  const next = await returnsController.handle(session.state, event, session.model, form);
  await flowSessions.save(returnId, next.state, next.model);
  return render(next.view, next.model);
}
```

لمست إضافة قاعدة الأصناف الخطرة قائمتَي انتقالات وأضافت حالة واحدة. ولم يتغير المعالج ولا القوالب الموجودة. والأفضل من ذلك، تستطيع كتابة اختبار يمر على كل حالة وحدث في `returnsFlow` ويتحقق من أن `done` قابلة للوصول من `selectItems` عبر كل توليفة من الحراس، وأن لا حالة طريق مسدود. ولاحظ أيضًا أن «الرجوع» من شاشة الحل انتقال محروس أيضًا: الوكيل الذي تخطى خطوة الصور لا يُعاد إليها.

## متى تستخدمه

- حين تعتمد الشاشة التالية على حالة النطاق، أو الإجابات السابقة، أو دور المستخدم، وتلك القواعد تتغير.
- حين تكون العملية متعددة الخطوات نفسها قابلة للوصول من عدة نقاط دخول أو واجهات مستخدم (ويب العملاء، ووحدة تحكم الوكلاء، والجوال).
- حين تحتاج دعم «الرجوع»، أو «الاستئناف لاحقًا»، أو الروابط العميقة إلى منتصف عملية دون كسر الثوابت.
- حين تريد قواعد تنقل قابلة للمراجعة من غير المطورين، جدولًا أو مخططًا مولَّدًا.
- حين نمت لمعالجات الصفحات منطق إعادة توجيه يكرر شروطًا موجودة في معالجات أخرى.

## متى لا تستخدمه

- حين يكون التنقل بسيطًا وثابتًا في الغالب، مثل صفحة قائمة ترتبط بصفحات تفاصيل. فالروابط التشعبية آلية تدفق جيدة تمامًا مسبقًا.
- في تطبيقات الصفحة الواحدة حيث يملك العميل التنقل؛ ضع منطق التدفق في موجّه العميل أو آلة حالات على جانب العميل بدلًا من متحكم على جانب الخادم.
- حين يكون «التدفق» حقًا عملية عمل طويلة الأمد تشمل عدة أنظمة وأيامًا من الوقت المنقضي. فذلك شأن سير عمل أو [الملحمة](../الملحمة/)، لا تنقل عرض.
- بديلًا عن منطق النطاق. فإن بدأت الحراس ترمّز قواعد التسعير أو الأهلية، انقلها إلى النطاق ودع الحارس يسأل النطاق.
- حين يكفي [المتحكم الأمامي](../المتحكم-الأمامي/) وحده لأن كل طلب يرتبط بإجراء واحد وعرض واحد بلا تفرع.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| منطق التنقل في مكان واحد ويمكن مراجعته كاملًا | طبقة أخرى بين الطلب والنطاق |
| التدفقات قابلة للاختبار دون HTTP أو تصيير | قد تنحرف تعريفات التدفق في البيانات الوصفية عن الشيفرة وتفقد أمان الأنواع |
| تبقى متحكمات المدخلات والعروض بسيطة وقابلة لإعادة الاستخدام | تعقّد حالة التدفق المحفوظة على الخادم التوسّع، وأزرار الرجوع، والتبويبات المتعددة |
| تستطيع عدة واجهات أمامية مشاركة قواعد التدفق نفسها | تغري محركات التدفق العامة الفرق ببناء لغة برمجة في التهيئة |
| يدعم الرجوع، والاستئناف، والاختصارات الخاصة بالأدوار بنظافة | مبالغة للتنقل الخطي أو المدفوع بالروابط التشعبية |

التوتر المحوري بين التدفق الصريح المركزي والتنقل الطبيعي اللامركزي للويب. يتيح النص التشعبي مسبقًا لكل صفحة الربط بالتالية، وذلك يكفي كثيرًا. ويؤتي متحكم التطبيق ثماره حين تكفّ الروابط عن الثبات: حين تعتمد على الحالة وحين يكون للخطأ فيها كلفة. أبقِ التعريف في شيفرة محددة الأنواع، والحراس أسئلة بسيطة للنطاق، وقاوم تحويل المتحكم إلى محرك سير عمل عام.

## ملاحظات التنفيذ

- **اختر أين تعيش حالة التدفق.** تخزين جلسة الخادم بسيط لكنه ينكسر مع التبويبات المتعددة؛ ووضع الحالة في عنوان URL أو حقل نموذج موقّع يجعل التدفق ينجو من إعادات التشغيل ويتحمل زر الرجوع.
- **تحقق من الحالة الراهنة عند كل طلب.** يستطيع المستخدم إعادة إرسال نموذج قديم. ارفض الأحداث غير الصالحة من الحالة المخزنة بدلًا من الثقة بالحقول المخفية.
- **فضّل الشيفرة محددة الأنواع على XML أو YAML.** تلتقط تعريفات التدفق محددة الأنواع العروض المفقودة والحالات المكتوبة خطأً وقت الترجمة.
- **ولّد مخططًا.** المرور على التعريف لإصدار مخطط Mermaid أو Graphviz يُبقي التوثيق صادقًا.
- **اختبر بشمول.** التدفقات رسوم بيانية صغيرة؛ يستطيع اختبار تعداد كل حالة وحدث والتحقق من قابلية الوصول والانتهاء.
- **أرفق الإجراءات بالأحداث، لا بالحالات.** يمكن دخول حالة من عدة شاشات؛ وتشغيل الإجراء على الحدث الذي أرسل البيانات يُبقي كل إجراء مرتبطًا بالنموذج الذي أنتج مدخلاته.

## استخدامات معروفة

- يعرّف Spring Web Flow المحادثات الويبية متعددة الخطوات تدفقاتٍ من الحالات والانتقالات، منفصلة عن متحكمات Spring MVC.
- استخدم Struts 1 تهيئة `ActionMapping` بتوجيهات مسمّاة لتقرير أي عرض يلي كل إجراء، شكل خفيف من متحكم التطبيق.
- تربط قواعد التنقل في JavaServer Faces وميزة Faces Flows نتائج الإجراءات بالعرض التالي.
- كثيرًا ما تُستخدم XState ومكتبات مخططات الحالات المشابهة متحكماتِ تطبيق على جانب العميل للمعالجات متعددة الخطوات وتدفقات الدفع.

## أنماط ذات صلة

- [المتحكم الأمامي](../المتحكم-الأمامي/): نقطة الدخول الواحدة التي كثيرًا ما تفوّض قرارات التنقل إلى متحكم تطبيق.
- [متحكم الصفحة](../متحكم-الصفحة/): متحكم مدخلات بديل يستطيع أيضًا التفويض إلى متحكم تطبيق.
- [الحالة](../الحالة/): طريقة لتطبيق السلوك المعتمد على الحالة داخل المتحكم.
- [آلة الحالات المحدودة](../آلة-الحالات-المحدودة/): النموذج الذي تتبعه أغلب تعريفات التدفق.
- [الأمر](../الأمر/): شكل إجراءات النطاق التي يطلقها المتحكم.
- [النموذج والعرض والمتحكم](../النموذج-والعرض-والمتحكم/): يصقل متحكم التطبيق دور «المتحكم» إلى معالجة المدخلات والتدفق.
- [طبقة الخدمة](../طبقة-الخدمة/): حيث ينبغي أن ترسل الأوامر عملها الحقيقي.
- [عرض القالب](../عرض-القالب/): طريقة شائعة لتصيير العرض الذي يختاره المتحكم.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002، الفصل 14، «Web Presentation Patterns». <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Application Controller»، فهرس PoEAA. <https://martinfowler.com/eaaCatalog/applicationController.html>
- Deepak Alur وJohn Crupi وDan Malks، *Core J2EE Patterns: Best Practices and Design Strategies*، الطبعة الثانية، Prentice Hall، 2003، ويتضمن نمط Application Controller لـJ2EE.
- Martin Fowler، «GUI Architectures»، martinfowler.com، 2006. <https://martinfowler.com/eaaDev/uiArchs.html>
- صفحة مشروع Spring Web Flow. <https://spring.io/projects/spring-webflow>
- Stately، توثيق XState. <https://stately.ai/docs>
- David Harel، «Statecharts: A Visual Formalism for Complex Systems»، *Science of Computer Programming*، 8(3)، 1987.
- ويكيبيديا، «Finite-state machine». <https://en.wikipedia.org/wiki/Finite-state_machine>
