---
title: مُعيد الترتيب
slug: مُعيد-الترتيب
category: enterprise-integration
kind: pattern
summary: خزّن مؤقتًا الرسائل التي تصل خارج الترتيب وأطلقها بتسلسلها الصحيح.
aliases:
  - معيد الترتيب
  - مخزن إعادة الترتيب
  - Resequencer
  - Reorder Buffer
tags:
  - messaging
  - ordering
  - integration
  - stateful
related:
  - تسلسل-الرسائل
  - المُجمِّع
  - معرّف-الارتباط
  - القافلة-المتسلسلة
  - المستهلكون-المتنافسون
  - المُقسِّم
  - الضغط-العكسي
  - المستقبِل-متساوي-القوى
---
# مُعيد الترتيب

## ملخص

يقع معيد الترتيب على قناة قد تصل فيها الرسائل خارج الترتيب، ويحتجز الوصولات المبكرة في مخزن مؤقت، ويمرر الرسائل بالتسلسل الصارم. ويعتمد على أن تحمل كل رسالة رقم تسلسل، فيستطيع معرفة أي رسالة ينبغي أن تأتي تاليًا وهل شيء مفقود. ولا يغيّر شيئًا في الرسائل نفسها؛ بل يغيّر فقط متى تُسلّم.

## أسماء أخرى

مخزن إعادة الترتيب. ويسمّي Apache Camel المتغيرين الرئيسيين إعادة الترتيب الدفعية وإعادة الترتيب البثية. وتعيش الآلية نفسها داخل [TCP](https://en.wikipedia.org/wiki/Transmission_Control_Protocol)، الذي يعيد ترتيب المقاطع قبل تسليم البايتات إلى التطبيق.

## الغرض

استعادة ترتيب معروف لتدفق من الرسائل المترابطة بعد أن خلطته المعالجة المتوازية، أو مسارات التسليم المتعددة، أو إعادات المحاولة، حتى يرى المستهلكون الحساسون للترتيب الرسائل بالتسلسل الذي قصده المنتج.

## المشكلة

يرسل لك مزوّد مدفوعات أحداث الحسابات عبر خطافات الويب: `funds.deposited`، و`funds.reserved`، و`funds.captured`، و`funds.released`. ويحمل كل حدث معرّف الحساب ورقم تسلسل خاصًا بالحساب. ويجب أن يطبّقها إسقاط الرصيد لديك بالترتيب، لأن تطبيق «التُقط» قبل «حُجز» يجعل الرصيد المتاح سالبًا لحظيًا ويطلق تنبيه احتيال.

لكن خطافات الويب يسلّمها أسطول من المرسلين عبر اتصالات HTTP منفصلة، ويُعاد محاولتها عند الإخفاق، وتُعالج على جانبك بعدة نسخ خلف موازن حمل. فقد يصل الحدث 42 قبل الحدث 41. وقد يُعاد محاولة الحدث 40 ويصل مجددًا بعد 43. ولا شيء في الشبكة يضمن الترتيب، وقد أضفت التوازي عمدًا للإنتاجية.

تظهر المشكلة نفسها بعد [المُقسِّم](../المُقسِّم/) ومجموعة من [المستهلكون المتنافسون](../المستهلكون-المتنافسون/): تنتهي الأصناف بأي ترتيب صادف أن عالجها به العمال، ويرى نظام لاحق يتوقعها بترتيب المستند فوضى. وعمومًا، هذا [التسليم خارج الترتيب](https://en.wikipedia.org/wiki/Out-of-order_delivery)، وكلما استبدلت أنبوبًا واحدًا بعدة أنابيب متوازية تدعوه.

## السياق والقوى المؤثرة

- **التوازي والترتيب يشدان في اتجاهين متعاكسين.** ترفع المستهلكون المتنافسون، والأقسام المتعددة، وإعادات المحاولة الإنتاجية وتكسر الترتيب.
- **بعض المستهلكين يحتاجون الترتيب فعلًا.** إسقاطات الأرصدة، وآلات الحالة، والسجلات الملحقة فقط كثيرًا ما لا تتحمل إعادة الترتيب.
- **قد تضيع الرسائل أو تصل متأخرة جدًا.** إن لم تأتِ الرسالة 41 أبدًا، فانتظارها إلى الأبد يحجب كل رسالة لاحقة: [حجب رأس الصف](https://en.wikipedia.org/wiki/Head-of-line_blocking) الكلاسيكي.
- **المخازن المؤقتة محدودة.** إن استمرت الفجوة بينما يواصل المنتج الإرسال، ينمو المخزن حتى يستنفد الذاكرة.
- **يُحتاج الترتيب عادةً لكل مفتاح، لا عالميًا.** يجب ترتيب أحداث الحساب A؛ ولا يلزم ترتيب الحساب A والحساب B أحدهما بالنسبة للآخر.
- **تحدث التكرارات.** الرسالة المعاد محاولتها التي أُطلق رقم تسلسلها مسبقًا يجب ألا تُطلق مجددًا.

## الحل

أدخل معيد ترتيب أمام المستهلك الحساس للترتيب. ولكل مفتاح ترتيب (مثل معرّف الحساب)، يحتفظ برقم التسلسل المتوقع التالي ومخزن مؤقت للرسائل التي وصلت مبكرًا. ولكل رسالة واردة، يقوم بما يلي:

1. **يُسقط التكرارات والرسائل القديمة**: أي شيء برقم تسلسل أقل من المتوقع التالي، أو مخزّن مسبقًا.
2. **يخزّن مؤقتًا** الرسالة إن كانت متقدمة على الرقم المتوقع التالي.
3. **يطلق** الرسالة إن كانت بالضبط المتوقعة التالية، ثم يواصل الإطلاق من المخزن ما دامت الأرقام التالية حاضرة.
4. **يعالج الفجوات** بسياسة: إن انتظرت أقدم رسالة مخزنة أطول من مهلة الفجوة، فإما يتخطى الأرقام المفقودة ويواصل، أو يتوقف ويطلق إنذارًا، بحسب مدى ضرر الرسالة المتخطاة.
5. **يحمي نفسه** بتحديد المخزن المؤقت والدفع عكسيًا (رفض الإقرار أو تأخيره) حين يمتلئ.

المشاركون:

- **المنتج**: يعيّن أرقام تسلسل متزايدة رتيبًا بلا فجوات لكل مفتاح. وبدون هذا، لا يمكن أن يعمل النمط.
- **القناة غير المرتبة**: أي شيء يستطيع إعادة الترتيب، بما في ذلك العمال المتوازون وإعادات المحاولة.
- **معيد الترتيب**: يحفظ حالة لكل مفتاح (الرقم المتوقع التالي، والمخزن المؤقت، ووقت أقدم انتظار).
- **قناة الخرج المرتبة** و**المستهلك الحساس للترتيب**.

يوجد أسلوبان رئيسيان. **معيد الترتيب الدفعي** يجمع مجموعة من الرسائل المترابطة (مثل كل أجزاء طلب مقسّم واحد) ويرتّبها قبل الإطلاق؛ وهو قريب من [المُجمِّع](../المُجمِّع/) يصدر الأجزاء بدلًا من دمجها. و**معيد الترتيب البثي** يطلق باستمرار حالما يصل الرقم التالي، وهذا يناسب التدفقات غير المحدودة مثل أحداث الحسابات. والمثال أدناه معيد ترتيب بثي.

## البنية

```mermaid
sequenceDiagram
    participant P as Webhook handlers
    participant R as Resequencer (account 7)
    participant C as Balance projection
    Note over R: next expected = 40
    P->>R: event 41
    Note over R: buffer {41}
    P->>R: event 43
    Note over R: buffer {41, 43}
    P->>R: event 40
    R->>C: event 40
    R->>C: event 41
    Note over R: next expected = 42, buffer {43}
    P->>R: event 42
    R->>C: event 42
    R->>C: event 43
    P->>R: event 40 (retry)
    Note over R: stale, dropped
```

يصل الحدثان 41 و43 قبل 40، فينتظران في المخزن المؤقت. وحين يصل 40 يُطلق مع 41، التالي في الصف. ويبقى 43 مخزنًا حتى يظهر 42. وتُعرف إعادة محاولة متأخرة لـ40 أنها أُطلقت مسبقًا وتُسقط. ولو لم يصل 42 أبدًا، لقررت مهلة الفجوة هل تتخطاه أم تتوقف.

## مثال

يحتفظ معيد الترتيب بحالة لكل مفتاح وتقوده نقطتا دخول: `accept` لكل رسالة و`checkGaps` على مؤقّت. وسياسة الفجوة قابلة للتهيئة لأن الإجابة الصحيحة تختلف بالنطاق: لإسقاط رصيد، تخطي حدث أسوأ من التوقف، بينما لتغذية أسعار حية، تخطي نبضة قديمة لا بأس به.

```typescript
export interface Sequenced<T> {
  key: string;
  sequence: number;
  body: T;
}

export type GapPolicy = "skip" | "halt";

export class ResequencerBufferFullError extends Error {
  constructor(public readonly key: string, public readonly size: number) {
    super(`resequencer buffer for ${key} is full (${size} messages)`);
    this.name = "ResequencerBufferFullError";
  }
}

interface KeyState<T> {
  next: number;
  buffer: Map<number, Sequenced<T>>;
  waitingSince?: number;
  halted: boolean;
}

export interface ResequencerOptions<T> {
  firstSequence: (key: string) => Promise<number>; // e.g. last applied + 1, from the consumer's store
  deliver: (message: Sequenced<T>) => Promise<void>;
  onGap: (key: string, missingFrom: number, missingTo: number, policy: GapPolicy) => void;
  gapTimeoutMs: number;
  maxBufferPerKey: number;
  gapPolicy: GapPolicy;
  now?: () => number;
}

export class Resequencer<T> {
  private readonly states = new Map<string, KeyState<T>>();
  private readonly now: () => number;

  constructor(private readonly options: ResequencerOptions<T>) {
    this.now = options.now ?? Date.now;
  }

  async accept(message: Sequenced<T>): Promise<"delivered" | "buffered" | "stale"> {
    const state = await this.stateFor(message.key);
    if (message.sequence < state.next || state.buffer.has(message.sequence)) return "stale";

    if (message.sequence === state.next && !state.halted) {
      await this.options.deliver(message);
      state.next++;
      await this.drain(message.key, state);
      return "delivered";
    }

    if (state.buffer.size >= this.options.maxBufferPerKey) {
      throw new ResequencerBufferFullError(message.key, state.buffer.size); // caller should not ack
    }
    state.buffer.set(message.sequence, message);
    state.waitingSince ??= this.now();
    return "buffered";
  }

  /** Call on a timer. Applies the gap policy to keys that have waited too long. */
  async checkGaps(): Promise<void> {
    const deadline = this.now() - this.options.gapTimeoutMs;
    for (const [key, state] of this.states) {
      if (state.halted || state.waitingSince === undefined || state.waitingSince > deadline) continue;
      const lowestBuffered = Math.min(...state.buffer.keys());
      this.options.onGap(key, state.next, lowestBuffered - 1, this.options.gapPolicy);
      if (this.options.gapPolicy === "halt") {
        state.halted = true; // an operator must resolve the gap; messages keep buffering until full
        continue;
      }
      state.next = lowestBuffered;
      await this.drain(key, state);
    }
  }

  private async drain(key: string, state: KeyState<T>): Promise<void> {
    let candidate = state.buffer.get(state.next);
    while (candidate) {
      await this.options.deliver(candidate);
      state.buffer.delete(state.next);
      state.next++;
      candidate = state.buffer.get(state.next);
    }
    state.waitingSince = state.buffer.size > 0 ? this.now() : undefined;
    if (state.buffer.size === 0) this.states.delete(key); // reload from the consumer next time
  }

  private async stateFor(key: string): Promise<KeyState<T>> {
    let state = this.states.get(key);
    if (!state) {
      state = { next: await this.options.firstSequence(key), buffer: new Map(), halted: false };
      this.states.set(key, state);
    }
    return state;
  }
}
```

الاستخدام لأحداث الحسابات. يخزّن الإسقاط آخر تسلسل مطبق لكل حساب، وهذا يعمل أيضًا نقطة بدء معيد الترتيب بعد إعادة تشغيل. ولا يقرّ معالج خطاف الويب للمرسل إلا حين يكون الحدث إما مسلّمًا أو مخزنًا بأمان.

```typescript
type AccountEvent =
  | { type: "funds.deposited"; amountCents: number }
  | { type: "funds.reserved"; amountCents: number; reservationId: string }
  | { type: "funds.captured"; reservationId: string }
  | { type: "funds.released"; reservationId: string };

declare const projection: {
  lastAppliedSequence(accountId: string): Promise<number>;
  apply(accountId: string, sequence: number, event: AccountEvent): Promise<void>;
};
declare function alertOnCall(summary: string): void;

const accountResequencer = new Resequencer<AccountEvent>({
  firstSequence: async (accountId) => (await projection.lastAppliedSequence(accountId)) + 1,
  deliver: (m) => projection.apply(m.key, m.sequence, m.body),
  onGap: (accountId, from, to, policy) =>
    alertOnCall(`account ${accountId}: events ${from}-${to} missing, policy ${policy}`),
  gapTimeoutMs: 60_000,
  maxBufferPerKey: 500,
  gapPolicy: "halt", // a skipped ledger event corrupts the balance, so stop instead
});

export async function handleWebhook(accountId: string, sequence: number, event: AccountEvent): Promise<number> {
  try {
    await accountResequencer.accept({ key: accountId, sequence, body: event });
    return 200;
  } catch (error) {
    if (error instanceof ResequencerBufferFullError) return 503; // sender retries later
    throw error;
  }
}

setInterval(() => void accountResequencer.checkGaps().catch(console.error), 10_000);
```

تفترض هذه النسخة في الذاكرة أن كل أحداث حساب معين تصل إلى نسخة العملية نفسها، مثلًا عبر توجيه لاصق أو طابور مقسم مفهرس بالحساب، وأن الاستدعاءات لمفتاح واحد تُعالج واحدًا تلو الآخر. وإلا قد تجتاز نسختان متزامنتان من الحدث نفسه كلتاهما فحص «المتوقع التالي» بينما لا يزال التسليم الأول ينتظر؛ ويعطيك طابور لكل مفتاح أو مستهلك أقسام ذلك التسلسل مجانًا. ومع عدة نسخ بلا ألفة، ستنقل الحالة لكل مفتاح إلى مخزن مشترك وتقفل لكل مفتاح، وهذا سبب وجيه لتفضيل التسليم المقسم أصلًا.

## متى تستخدمه

- حين يحتاج مستهلك الرسائل بترتيب المنتج، وشيء في المنبع (عمال متوازون، أو إعادات محاولة، أو مسارات شبكة متعددة) يعيد ترتيبها.
- حين تحمل الرسائل، أو يمكن إعطاؤها، أرقام تسلسل بلا فجوات لكل مفتاح ترتيب.
- حين تريد إبقاء المعالجة المتوازية في المنبع للإنتاجية واستعادة الترتيب فقط عند النقطة الوحيدة التي تحتاجه.
- حين يجب بعد [المُقسِّم](../المُقسِّم/) ومعالجة متوازية أن تصل الأجزاء إلى نظام لاحق بترتيب مستندها الأصلي، دون دمجها.

## متى لا تستخدمه

- حين يستطيع وسيطك الحفاظ على الترتيب لكل مفتاح عنك، عبر مفاتيح الأقسام، أو جلسات الرسائل، أو مجموعات رسائل FIFO. فاستخدم ذلك، كما في نمط [القافلة المتسلسلة](../القافلة-المتسلسلة/)، بدلًا من إعادة بناء الترتيب في شيفرة التطبيق.
- حين لا تحمل الرسائل أرقام تسلسل موثوقة. فالطوابع الزمنية من آلات مختلفة ليست بديلًا؛ تنجرف الساعات وتحدث التعادلات.
- حين يمكن جعل المستهلك غير حساس للترتيب بدلًا من ذلك، مثلًا باستخدام عمليات تبادلية، أو فحوص إصدار، أو «يفوز آخر كاتب» على رقم إصدار. فذلك عادةً أرخص وأمتن.
- حين تحتاج دمج الرسائل المترابطة في واحدة. فذلك [المُجمِّع](../المُجمِّع/).
- حين يهم التأخير أكثر من الترتيب، ويمكن ببساطة إسقاط الرسائل القديمة. ففحص إصدار عند المستهلك يكفي.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يستعيد الترتيب دون التخلي عن التوازي في المنبع | يضيف تأخيرًا: رسالة متأخرة واحدة تؤخر كل ما خلفها |
| يُبقي المنطق الحساس للترتيب بسيطًا لاحقًا | ذو حالة، بمخازن مؤقتة تحتاج حدودًا وحفظًا |
| يكشف الرسائل المفقودة صراحة | معالجة الفجوات قرار عمل بلا افتراضي آمن |
| يُسقط التكرارات وإعادات المحاولة القديمة أثرًا جانبيًا | يتطلب أرقام تسلسل بلا فجوات من المنتج |
| يعمل لكل مفتاح، فلا تحجب التدفقات غير المترابطة بعضها | يحتاج التوسع ألفة مفاتيح أو حالة مشتركة مقفلة |

التوتر المحوري بين الترتيب والحيوية. معيد الترتيب الصارم لا يسلّم أبدًا خارج الترتيب، لكن رسالة ضائعة واحدة توقف مفتاحها إلى الأبد. والمتساهل يواصل التدفق بتخطي الفجوات، بكلفة تسليم تاريخ غير مكتمل أحيانًا. وتحتاج أغلب الأنظمة كليهما، مختارين لكل تدفق: توقف وأنذر لدفاتر الأستاذ المالية، وتخطَّ وسجّل للقياس عن بعد. وأيًا كان ما تختاره، اجعل الفجوات ظاهرة مقاييسَ وتنبيهات، لأن التوقف الصامت يبدو تمامًا كيوم هادئ.

## ملاحظات التنفيذ

- **أرقام التسلسل تأتي من المنتج.** يجب أن تُعيَّن حيث يُعرف الترتيب الحقيقي، عادةً عند مصدر الحقيقة، لكل مفتاح، بلا فجوات. وإن لم يستطع المنتج ضمان أرقام بلا فجوات، يصبح كشف الفجوات تخمينًا.
- **احفظ الرقم المتوقع التالي مع حالة المستهلك.** تخزينه بجانب الإسقاط، في المعاملة نفسها للحدث المطبق، يجعل إعادات التشغيل آمنة ويجعل حالة معيد الترتيب نفسها قابلة لإعادة البناء.
- **حدّ المخزن المؤقت وادفع عكسيًا.** حين يمتلئ مخزن مفتاح، توقف عن الإقرار بالرسائل الجديدة حتى يحتجزها الوسيط أو المرسل. ويقترح Hohpe وWoolf خنق المنتج عبر الإقرارات للسبب نفسه؛ انظر [الضغط العكسي](../الضغط-العكسي/).
- **اختر مفتاح الترتيب بعناية.** الخشن جدًا (تسلسل عالمي واحد) يسلسل كل شيء؛ والدقيق جدًا يفقد ترتيبًا كنت تحتاجه.
- **فضّل ترتيب البنية التحتية حيث يتوفر.** يحافظ Kafka على الترتيب داخل قسم، وتحافظ جلسات Azure Service Bus ومجموعات رسائل Amazon SQS FIFO على الترتيب لكل مجموعة. ومعيد الترتيب هو الاحتياطي حين لا يستطيع المسار بين المنتج والمستهلك الحفاظ على الترتيب.
- **اختبر الحالات البغيضة.** خارج الترتيب، ومكرر، وفجوة ثم وصول متأخر، ومخزن ممتلئ، وإعادة تشغيل في منتصف فجوة. وتجعل ساعة قابلة للحقن مهل الفجوات قابلة للاختبار دون نوم.

## استخدامات معروفة

- يقدّم معالِج `resequence` في Apache Camel إعادة ترتيب دفعية وبثية، بمهل وسعة قابلة للتهيئة.
- يوفر Spring Integration معيد ترتيب يستخدم ترويسة رقم التسلسل التي تضبطها مقسّماته، مع خيار لإطلاق التسلسلات الجزئية.
- يرقّم TCP كل بايت ويعيد ترتيب المقاطع المستلمة قبل تسليمها إلى التطبيق، كما يحدد RFC 9293.
- تحافظ جلسات رسائل Azure Service Bus وطوابير Amazon SQS FIFO على الترتيب لكل مجموعة في الوسيط، مزيلة الحاجة إلى معيد ترتيب في تصاميم كثيرة.

## أنماط ذات صلة

- [تسلسل الرسائل](../تسلسل-الرسائل/): يعرّف بيانات التسلسل الوصفية التي يعتمد عليها معيد الترتيب.
- [المُجمِّع](../المُجمِّع/): يربط ويخزّن مؤقتًا أيضًا، لكنه يدمج الرسائل في واحدة بدلًا من إطلاقها بالترتيب.
- [معرّف الارتباط](../معرّف-الارتباط/): يعرّف مفتاح الترتيب أو المجموعة التي تنتمي إليها رسالة.
- [القافلة المتسلسلة](../القافلة-المتسلسلة/): يحافظ على الترتيب لكل مجموعة في الوسيط، مزيلًا كثيرًا الحاجة إلى معيد ترتيب.
- [المستهلكون المتنافسون](../المستهلكون-المتنافسون/): المصدر المعتاد لإعادة الترتيب التي يصلحها معيد الترتيب.
- [المُقسِّم](../المُقسِّم/): يختم المواضع التي يرتّب بها معيد الترتيب الدفعي.
- [الضغط العكسي](../الضغط-العكسي/): ما يجب أن يطبقه مخزن معيد ترتيب ممتلئ على المنبع.
- [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/): إسقاط التكرارات الذي يفعله معيد الترتيب أثرًا جانبيًا.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. نمط «Resequencer». <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe وBobby Woolf، «Resequencer»، موقع Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Resequencer.html>
- توثيق Apache Camel، «Resequence». <https://camel.apache.org/components/latest/eips/resequence-eip.html>
- مرجع Spring Integration، «Resequencer». <https://docs.spring.io/spring-integration/reference/resequencer.html>
- Microsoft، «Sequential Convoy pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/sequential-convoy>
- Microsoft، «Message sessions»، توثيق Azure Service Bus. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/message-sessions>
- W. Eddy (محرر)، «Transmission Control Protocol (TCP)»، RFC 9293، IETF، 2022. <https://www.rfc-editor.org/rfc/rfc9293>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017. يناقش الفصل 9، «Consistency and Consensus»، ضمانات الترتيب والبث الكلي المرتب.
