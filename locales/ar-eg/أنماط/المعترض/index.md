---
title: المعترض
slug: المعترض
category: object-oriented-design
kind: pattern
summary: دع إطار عمل يستدعي امتدادات مسجّلة عند نقاط محددة جيدًا في معالجته، ممررًا إليها كائن سياق، حتى يمكن إضافة خدمات جديدة دون تغيير إطار العمل.
aliases:
  - المعترض
  - Interceptor
tags:
  - posa
  - frameworks
  - extensibility
  - cross-cutting-concerns
related:
  - سلسلة-المسؤولية
  - المزخرف
  - خط-أنابيب-الطلبات
  - الوكيل
  - المراقب
  - الإضافة
  - معمارية-النواة-المصغرة
  - مبدأ-المفتوح-المغلق
---
# المعترض

## ملخص

المعترض قطعة شيفرة يستدعيها إطار العمل تلقائيًا حين يقع حدث معيّن داخله: يصل طلب، أو توشك رسالة على الإرسال، أو يعود استدعاء. يعرّف إطار العمل نقاط الاعتراض والواجهة، ويسلّم كل معترض مسجّل كائن سياق يصف الحدث، ويتركه يراقب ما يحدث بعد ذلك أو يغيّره. فتُضاف المصادقة، والتدقيق، والمقاييس، والتتبع إلى إطار العمل دون أن يحرّر أحد شيفرة إطار العمل.

## الغرض

السماح بإضافة الخدمات إلى إطار عمل بشفافية وإطلاقها تلقائيًا حين تقع أحداث معيّنة، بتعريف نقاط اعتراض، وواجهة معترض، وموزِّع يستدعي المعترضين المسجّلين بكائن سياق. وهذا هو الغرض المذكور في *Pattern-Oriented Software Architecture, Volume 2* (POSA2)، بكلمات أقصر قليلًا.

## المشكلة

افترض أنك تصون ناقل الأوامر الداخلي الذي تستخدمه كل خدمة في منصة إدارة طلبات. ترسل الفرق أوامر مثل `PlaceOrder` و`CancelOrder` و`IssueRefund`، ويوجّه ناقلك كلًّا منها إلى معالجه. وهو يعمل، والفرق تحبه.

ثم تبدأ الطلبات. يريد فريق الأمن فحص كل أمر مقابل صلاحيات المستدعي. وتريد المالية سجل تدقيق لكل استرداد، بما في ذلك من أصدره وهل نجح. ويريد فريق المنصة مدرجات تكرارية لزمن الاستجابة لكل نوع أمر. ويريد فريق قابلية المراقبة امتداد تتبع حول كل معالج. ويريد فريق منتج رفض الأوامر خلال نافذة صيانة.

يمكنك إضافة كلٍّ من هذه إلى طريقة `dispatch` في الناقل. وخلال ربع سنة تصبح `dispatch` ثلاثمئة سطر من الشروط، ويحمل كل إصدار للناقل اهتمامات خمسة فرق، ويضطر فريق المنتج الذي أراد مفتاح الصيانة إلى انتظار قطار إصداراتك. والأسوأ أن الطلب التالي لا تستطيع التنبؤ به، والطريقة الوحيدة لتلبيته تغيير إطار العمل مرة أخرى.

مهمة الناقل نفسه التوجيه. وهذه [اهتمامات عابرة](https://en.wikipedia.org/wiki/Cross-cutting_concern): تنطبق على كل أمر، ولا تنتمي إلى أي منها. وما تحتاجه الفرق فعلًا طريقة معتمدة للارتباط بالناقل في لحظات محددة، ورؤية ما يحدث، وتغييره أحيانًا، دون تفريعه أو تحريره.

## السياق والقوى المؤثرة

- **أطر العمل تعيش أطول من متطلباتها.** يعيد استخدام إطار العمل تطبيقات كثيرة لا يستطيع مؤلفوه توقع حاجاتها.
- **ينبغي أن تبقى النواة صغيرة ومستقرة.** كل اهتمام يُضاف إلى النواة اهتمام يدفع ثمنه كل مستخدم ويجب أن يحمله كل إصدار.
- **الامتدادات تحتاج إلى معلومات حقيقية.** نقطة ارتكاز التدقيق عديمة الفائدة إن لم تستطع رؤية الأمر، والمستدعي، والنتيجة.
- **بعض الامتدادات يجب أن تستطيع التدخل.** يجب أن يستطيع التفويض إيقاف أمر؛ وقد يحتاج مرشح المستأجرين إلى إعادة كتابته.
- **يجب ألا تستطيع الامتدادات كسر كل شيء.** المعترض ذو الوصول الكامل إلى أحشاء إطار العمل يستطيع إفساده؛ فيجب ضبط الوصول.
- **الترتيب مهم.** ينبغي أن يعمل التفويض قبل أن يسجّل التدقيق «محاولة»، وينبغي أن يغلّف التتبع كل شيء.
- **الكلفة الإضافية مهمة.** تقع نقاط الاعتراض على المسار الساخن؛ وحين لا يستمع أحد، ينبغي ألا تكلّف شيئًا تقريبًا.

## الحل

حدّد الأحداث في إطار العمل التي ستهتم بها الامتدادات، وحوّل كلًّا منها إلى نقطة اعتراض. ولكل نقطة، عرّف واجهة معترض بطريقة استدعاء رد، وكائن سياق يكشف بيانات الحدث مع مجموعة مضبوطة من العمليات (اقرأ الأمر، واستبدل الحمولة، وانقض الاستدعاء). ووفّر عند كل نقطة موزِّعًا تسجّل التطبيقات عبره المعترضين وتزيلهم. وحين يصل إطار العمل إلى النقطة، يبني السياق ويطلب من الموزِّع استدعاء كل معترض مسجّل.

المشاركون هم:

- **إطار العمل الملموس**: البنية التحتية القابلة لإعادة الاستخدام (ناقل أوامر، أو وسيط طلبات كائنات، أو خادم HTTP) التي تشغّل التدفق الأساسي.
- **نقاط الاعتراض**: لحظات محددة جيدًا في التدفق، مثل «قبل التوزيع»، و«بعد التوزيع»، و«عند الخطأ».
- **المعترض**: الواجهة التي يطبّقها الامتداد، باستدعاء رد واحد لكل نقطة اعتراض يدعمها.
- **المعترضون الملموسون**: الخدمات نفسها: التفويض، والتدقيق، والمقاييس.
- **كائن السياق**: المعلومات والعمليات المتاحة عند نقطة اعتراض. ومنح المعترضين سياقًا، بدلًا من إطار العمل نفسه، هو ما يمنعهم من مد أيديهم إلى الأحشاء.
- **الموزِّع**: يحمل المعترضين المسجّلين لنقطة، ويرتبهم، ويستدعيهم.
- **التطبيق**: يسجّل المعترضين لدى الموزِّعين، غالبًا عند بدء التشغيل، وأحيانًا وقت التشغيل.

الفرق الجوهري عن استدعاء الرد البسيط هو التصميم: يقرر مؤلف إطار العمل مسبقًا أين يُسمح بالتوسيع، وما يجوز للامتداد رؤيته، وما يجوز له تغييره. فيجعل ذلك الاعتراض آلية توسيع مخططة لا فكرة لاحقة، ويُبقي إطار العمل مغلقًا للتعديل مع بقائه مفتوحًا للتوسيع، وهذا [مبدأ المفتوح المغلق](../مبدأ-المفتوح-المغلق/) مطبّقًا على البنية التحتية.

## البنية

```mermaid
sequenceDiagram
    participant App as Application
    participant Bus as CommandBus (framework)
    participant D as Dispatcher
    participant Auth as AuthorizationInterceptor
    participant Audit as AuditInterceptor
    participant H as Handler
    App->>D: register(Auth), register(Audit)
    App->>Bus: send(IssueRefund)
    Bus->>D: beforeDispatch(context)
    D->>Auth: beforeDispatch(context)
    Auth-->>D: ok (or context.reject)
    D->>Audit: beforeDispatch(context)
    Bus->>H: handle(command)
    H-->>Bus: result
    Bus->>D: afterDispatch(context with result)
    D->>Audit: afterDispatch(context)
    Bus-->>App: result
```

يسجّل التطبيق المعترضين مرة واحدة. ومع كل أمر، يصل الناقل إلى نقطة اعتراضه «قبل التوزيع»، ويبني سياقًا، ويسلّمه إلى الموزِّع، الذي يستدعي كل معترض بالترتيب. ويجوز لأي معترض نقض الأمر عبر السياق. وإن لم يفعل أحد، يستدعي الناقل المعالج، ثم يصل إلى نقطة «بعد التوزيع» ويكرر العملية مع إرفاق النتيجة. ولا يعرف المعالج أبدًا أن المعترضين موجودون.

## مثال

لناقل الأوامر أدناه ثلاث نقاط اعتراض وموزِّع يرتب المعترضين حسب الأولوية. ويتلقى المعترضون سياقًا يكشف الأمر والمستدعي، ويتيح لهم إرفاق سمات للمعترضين اللاحقين، ويقدّم طريقة مضبوطة واحدة لإيقاف المعالجة.

```typescript
interface Command {
  readonly type: string;
  readonly payload: Record<string, unknown>;
}

interface Caller {
  userId: string;
  roles: readonly string[];
}

export class CommandRejectedError extends Error {
  constructor(public readonly commandType: string, public readonly reason: string) {
    super(`${commandType} rejected: ${reason}`);
    this.name = "CommandRejectedError";
  }
}

export class DispatchContext {
  readonly startedAt = performance.now();
  readonly attributes = new Map<string, unknown>();
  result?: unknown;
  error?: unknown;

  constructor(readonly command: Command, readonly caller: Caller) {}

  reject(reason: string): never {
    throw new CommandRejectedError(this.command.type, reason);
  }
}

export interface CommandInterceptor {
  readonly name: string;
  readonly priority?: number; // lower runs first
  beforeDispatch?(context: DispatchContext): void | Promise<void>;
  afterDispatch?(context: DispatchContext): void | Promise<void>;
  onError?(context: DispatchContext): void | Promise<void>;
}

type InterceptionPoint = "beforeDispatch" | "afterDispatch" | "onError";

class InterceptorDispatcher {
  private interceptors: CommandInterceptor[] = [];

  register(interceptor: CommandInterceptor): () => void {
    this.interceptors = [...this.interceptors, interceptor].sort(
      (a, b) => (a.priority ?? 100) - (b.priority ?? 100),
    );
    return () => {
      this.interceptors = this.interceptors.filter((i) => i !== interceptor);
    };
  }

  async fire(point: InterceptionPoint, context: DispatchContext): Promise<void> {
    // "after" and "error" run in reverse order so outer interceptors see the final outcome.
    const ordered = point === "beforeDispatch" ? this.interceptors : this.interceptors.toReversed();
    for (const interceptor of ordered) {
      await interceptor[point]?.(context);
    }
  }
}

type Handler = (command: Command, caller: Caller) => Promise<unknown>;

export class CommandBus {
  private readonly handlers = new Map<string, Handler>();
  readonly interceptors = new InterceptorDispatcher();

  handle(type: string, handler: Handler): void {
    this.handlers.set(type, handler);
  }

  async send<T = unknown>(command: Command, caller: Caller): Promise<T> {
    const handler = this.handlers.get(command.type);
    if (!handler) throw new Error(`No handler for ${command.type}`);

    const context = new DispatchContext(command, caller);
    try {
      await this.interceptors.fire("beforeDispatch", context);
      context.result = await handler(command, caller);
      await this.interceptors.fire("afterDispatch", context);
      return context.result as T;
    } catch (error) {
      context.error = error;
      await this.interceptors.fire("onError", context);
      throw error;
    }
  }
}
```

والآن المعترضون الملموسون. كلٌّ منهم كائن صغير مركّز على اهتمام واحد، ولا يلمس أيٌّ منهم أحشاء الناقل:

```typescript
const permissions: Record<string, string> = {
  IssueRefund: "finance",
  CancelOrder: "support",
};

const authorization: CommandInterceptor = {
  name: "authorization",
  priority: 10,
  beforeDispatch(context) {
    const required = permissions[context.command.type];
    if (required && !context.caller.roles.includes(required)) {
      context.reject(`caller lacks role "${required}"`);
    }
  },
};

const audit = (log: AuditLog): CommandInterceptor => ({
  name: "audit",
  priority: 20,
  async afterDispatch(context) {
    await log.append({ type: context.command.type, userId: context.caller.userId, outcome: "succeeded" });
  },
  async onError(context) {
    const outcome = context.error instanceof CommandRejectedError ? "rejected" : "failed";
    await log.append({ type: context.command.type, userId: context.caller.userId, outcome });
  },
});

const metrics = (histogram: Histogram): CommandInterceptor => ({
  name: "metrics",
  priority: 0,
  afterDispatch: (context) => histogram.observe(context.command.type, performance.now() - context.startedAt),
  onError: (context) => histogram.observe(`${context.command.type}:error`, performance.now() - context.startedAt),
});

interface AuditLog { append(entry: { type: string; userId: string; outcome: string }): Promise<void> }
interface Histogram { observe(label: string, ms: number): void }
declare const auditLog: AuditLog;
declare const commandLatency: Histogram;

// Application wiring
const bus = new CommandBus();
bus.handle("IssueRefund", async (command) => ({ refundId: `rf_${command.payload.orderId}` }));

bus.interceptors.register(metrics(commandLatency));
bus.interceptors.register(authorization);
bus.interceptors.register(audit(auditLog));

// A maintenance window can be switched on and off at run time.
const stopMaintenance = bus.interceptors.register({
  name: "maintenance",
  priority: 5,
  beforeDispatch: (context) => context.reject("platform is in a maintenance window"),
});
stopMaintenance();

const refund = await bus.send<{ refundId: string }>(
  { type: "IssueRefund", payload: { orderId: "ord_1042", amountCents: 2_500 } },
  { userId: "u_17", roles: ["finance"] },
);
console.log(refund.refundId); // rf_ord_1042
```

لا يعرف الناقل شيئًا عن الأدوار، أو سجلات التدقيق، أو المدرجات التكرارية. وإضافة معترض تتبع الشهر القادم كائن جديد واستدعاء `register` واحد. وكائن السياق هو حارس البوابة: يستطيع المعترضون قراءة الأمر، وتسجيل السمات، والرفض، لكنهم لا يستطيعون تبديل المعالجات أو مسح السجل.

## متى تستخدمه

- حين تبني إطار عمل، أو برمجية وسيطة، أو منصة تستخدمها تطبيقات كثيرة لا تستطيع التنبؤ بحاجاتها العابرة.
- حين تحتاج عدة اهتمامات مستقلة (الأمن، والتدقيق، والمقاييس، والتتبع، وتعدد المستأجرين) إلى مراقبة التدفق الأساسي نفسه أو التأثير فيه.
- حين يجب إضافة الامتدادات، أو إزالتها، أو إعادة ترتيبها دون إعادة ترجمة إطار العمل أو إعادة نشره، وأحيانًا وقت التشغيل.
- حين تريد التحكم بدقة فيما تستطيع الامتدادات رؤيته وفعله، بدلًا من تركها تشتق النواة أو ترقّعها.
- حين تملك أصلًا بنية أحداث طبيعية (طلب يدخل، واستجابة تخرج، وخطأ) تقابل حفنة من نقاط الاعتراض.

## متى لا تستخدمه

- حين تكتب شيفرة تطبيق بتدفق واحد واهتمام أو اثنين. استدعِ الدوال مباشرة.
- حين تحتاج إلى تغليف كائن واحد، لا إطار عمل. فـ[المزخرف](../المزخرف/) أو [الوكيل](../الوكيل/) أبسط ولا يحتاج إلى تسجيل، أو أولويات، أو نوع سياق.
- حين ينبغي أن تقرر كل خطوة هل تمرر التحكم إلى التالية ويجوز لها الاختصار بحرية. فتلك [سلسلة المسؤولية](../سلسلة-المسؤولية/) أو [خط أنابيب الطلبات](../خط-أنابيب-الطلبات/) من البرمجيات الوسيطة، حيث يستدعي كل عنصر `next()` صراحةً.
- حين لا يحتاج المستمعون إلا إلى إخبارهم بأن شيئًا حدث ويجب ألا يؤثروا فيه أبدًا. فإشعارات [المراقب](../المراقب/) العادية تكفي.
- حين ستكون نقاط الاعتراض دقيقة جدًا (كل استدعاء طريقة) فتريد فعلًا البرمجة الموجهة بالجوانب أو وكيلًا على مستوى اللغة، بكل ما يعنيه ذلك من كلف في تصحيح الأخطاء.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تُضاف خدمات جديدة دون تغيير إطار العمل | يصبح تدفق التحكم ضمنيًا؛ وقراءة الناقل لا تخبرك بما يعمل |
| تنفصل الاهتمامات في كائنات صغيرة قابلة للاختبار باستقلال | ترتيب المعترضين مصدر أخطاء خفية |
| يمكن تسجيل المعترضين وإزالتهم وقت التشغيل | كل نقطة اعتراض تضيف كلفة، حتى حين نادرًا ما تُستخدم |
| يحد كائن السياق ما يجوز للامتدادات لمسه | تصميم النقاط والسياق الصحيحين مسبقًا صعب؛ فالقليل جدًا عديم الفائدة، والكثير جدًا عبء صيانة |
| تكتسب أطر العمل سطح توسيع مستقرًا موثقًا | المعترض سيئ السلوك (بطيء، أو يرمي استثناءات، أو يغيّر) يُضعف كل طلب |

التوتر المحوري بين الانفتاح والتحكم. كل نقطة اعتراض وكل حقل في السياق وعد لمؤلفي الامتدادات، والوعود صعبة الاسترداد. نقاط قليلة جدًا ويفرّع الناس إطار عملك؛ وكثيرة جدًا ولا تستطيع إعادة هيكلته أبدًا. ابدأ من الاهتمامات التي يطلبها الناس فعلًا، واكشف أضيق سياق يخدمها، ولا تضف نقاطًا إلا حين يحتاج معترض حقيقي إلى واحدة.

## ملاحظات التنفيذ

- **عرّف الترتيب صراحةً.** استخدم الأولويات أو المراحل المسمّاة بدلًا من ترتيب التسجيل. وشغّل استدعاءات «بعد» بالترتيب العكسي حتى يغلّف أول معترض كل الآخرين، كما يفعل المثال.
- **قرّر كيف تنتشر الأخطاء.** هل ينبغي أن يُفشل معترض تدقيق فاشل الأمر؟ عادةً لا؛ غلّف المعترضين غير الحرجين حتى تُسجَّل أخطاؤهم وتُبتلع، ودع حرّاس البوابة مثل التفويض وحدهم يرمون الاستثناءات.
- **أبقِ السياقات ضيقة.** اكشف البيانات وعمليات قليلة، لا نسخة إطار العمل. فالسياق الذي يكشف كل شيء يحوّل النمط إلى ترقيع عشوائي.
- **اجعل الحالة الفارغة رخيصة.** تخطَّ بناء السياقات أو التكرار حين لا يكون أي معترض مسجّلًا لنقطة.
- **فكّر في واجهة واحدة أو كثيرة.** يناقش POSA2 واجهة معترض واحدة باستدعاءات رد كثيرة وواجهة لكل نقطة اعتراض. وتجعل الطرق الاختيارية في TypeScript شكل الواجهة الواحدة مريحًا.
- **تجنّب مفاجآت إعادة الدخول.** المعترض الذي يرسل أمرًا آخر عبر الناقل نفسه قد يطلق نفسه تكراريًا؛ اكتشف هذا أو امنعه.
- **اختبر المعترضين وحدهم.** يمكن اختبار كل معترض ملموس ببناء سياق يدويًا؛ واختبر إطار العمل مرة واحدة بمعترض مسجِّل يتحقق من أن النقاط تنطلق بالترتيب.

## استخدامات معروفة

- المعترضون المحمولون في CORBA (Portable Interceptors)، التي تتيح لوسطاء طلبات الكائنات (ORBs) استدعاء معترضي الطلبات من جانبي العميل والخادم؛ ويستمد POSA2 كثيرًا من هذا النسب.
- معترضو Jakarta EE (سابقًا Java EE)، المطبّقون على المكوّنات المُدارة عبر `@AroundInvoke` والتعليقات التوضيحية ذات الصلة.
- معترضو gRPC للاستدعاءات الأحادية والمتدفقة، على العميل والخادم، في أغلب تطبيقات اللغات.
- معترضو الطلبات والاستجابات في Axios في عملاء HTTP لـJavaScript.
- `HandlerInterceptor` في Spring MVC، باستدعاءات الرد `preHandle` و`postHandle` و`afterCompletion`.
- يبني Apache CXF ونواقل خدمات مؤسسات كثيرة سلسلة معالجتها كلها من معترضين منظمين في مراحل.

## أنماط ذات صلة

- [سلسلة المسؤولية](../سلسلة-المسؤولية/): يمرر كل معالج التحكم صراحةً إلى الأمام؛ أما المعترضون فيستدعيهم موزِّع عند نقاط ثابتة ولا يقودون التدفق بأنفسهم.
- [خط أنابيب الطلبات](../خط-أنابيب-الطلبات/): برمجيات وسيطة تغلّف الطلب باستدعاءات `next()`؛ وتسمّي أطر عمل كثيرة برمجياتها الوسيطة «معترضين»، ويختلط الاثنان عمليًا.
- [المزخرف](../المزخرف/): يغلّف كائنًا واحدًا لإضافة سلوك؛ أما المعترض فيضيف سلوكًا إلى أحداث إطار العمل، لكل طلب يعالجه.
- [الوكيل](../الوكيل/): بديل يستطيع اعتراض الاستدعاءات إلى كائن واحد؛ والوكلاء الديناميكيون طريقة شائعة لتطبيق نقاط الاعتراض.
- [المراقب](../المراقب/): إشعار دون تأثير؛ أما المعترض فقد ينقض أو يعدّل أيضًا.
- [الإضافة](../الإضافة/) و[معمارية النواة المصغرة](../معمارية-النواة-المصغرة/): مناهج توسيع أوسع كثيرًا ما يكون المعترضون فيها آلية الارتباط.
- [مبدأ المفتوح المغلق](../مبدأ-المفتوح-المغلق/): المبدأ الذي تضعه نقاط الاعتراض موضع التطبيق لأطر العمل.

## المراجع وقراءات إضافية

- Douglas C. Schmidt وMichael Stal وHans Rohnert وFrank Buschmann، *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*، Wiley، 2000. الوصف الأصلي لنمط المعترض. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Frank Buschmann وKevlin Henney وDouglas C. Schmidt، *Pattern-Oriented Software Architecture, Volume 4: A Pattern Language for Distributed Computing*، Wiley، 2007. يضع المعترض ضمن لغة أنماط أكبر للبرمجيات الوسيطة.
- Jakarta EE، مواصفة «Jakarta Interceptors». <https://jakarta.ee/specifications/interceptors/>
- توثيق gRPC، «Interceptors». <https://grpc.io/docs/guides/interceptors/>
- توثيق Axios، «Interceptors». <https://axios-http.com/docs/interceptors>
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. لسلسلة المسؤولية والمزخرف والوكيل، الأنماط التي يُقارن بها المعترض أكثر.
- ويكيبيديا، «Interceptor pattern». <https://en.wikipedia.org/wiki/Interceptor_pattern>
