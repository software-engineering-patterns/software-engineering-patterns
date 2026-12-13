---
title: المُجمِّع
slug: المُجمِّع
category: enterprise-integration
kind: pattern
summary: اجمع الرسائل المترابطة، وقرّر متى تكتمل المجموعة، وادمجها في رسالة واحدة.
aliases:
  - المجمّع
  - مجمّع الرسائل
  - الجمع
  - Aggregator
  - Message Aggregator
  - Gather
tags:
  - messaging
  - integration
  - stateful
  - correlation
related:
  - المُقسِّم
  - معرّف-الارتباط
  - التوزيع-والتجميع
  - معالج-الرسائل-المركّب
  - مُعيد-الترتيب
  - مدير-العمليات
  - النوافذ-الزمنية
  - المستقبِل-متساوي-القوى
---
# المُجمِّع

## ملخص

المجمّع مرشح ذو حالة يتلقى تدفقًا من الرسائل، ويجمّع المترابطة منها بمعرّف ارتباط، وحين تكتمل مجموعة، ينشر رسالة مدمجة واحدة مبنية من المجموعة. والأسئلة الثلاثة التي يجب أن يجيب عنها كل مجمّع: أي الرسائل تنتمي معًا، ومتى تنتهي المجموعة، وكيف تدمجها. وأغلب الصعوبة تعيش في السؤال الثاني.

## أسماء أخرى

مجمّع الرسائل. وفي إعدادات التوزيع والجمع تُسمّى خطوة التجميع كثيرًا ببساطة «الجمع» (gather) أو «الضم» (join).

لا تخلطه بـ[التجميعة](../التجميعة/) من التصميم الموجه بالنطاق، وهو حد اتساق حول كائنات النطاق، ولا بـ[التجميع في البوابة](../التجميع-في-البوابة/)، الذي يدمج استدعاءات واجهات برمجية متزامنة داخل طلب واحد.

## الغرض

تحويل عدة رسائل فردية لكن مترابطة عائدةً إلى رسالة واحدة يستطيع المستهلكون اللاحقون معالجتها كلًّا، دون حاجة أولئك المستهلكين إلى معرفة أن العمل قُسّم أصلًا.

## المشكلة

يقسم نظام الطلبات لديك كل طلب إلى أسطر حتى تستطيع المستودعات حجز المخزون بالتوازي (انظر [المُقسِّم](../المُقسِّم/)). وينشر كل عامل مستودع نتيجة: محجوز، أو مؤجل، أو مخفق. لكن العميل ينبغي أن يحصل على بريد واحد يقول «ثلاثة أصناف تُشحن اليوم، وواحد مؤجل»، لا أربع رسائل بريد منفصلة بترتيب عشوائي. وينبغي أن تخصم الفوترة مرة واحدة لما يُشحن فعلًا.

فيجب أن يستمع شيء إلى تدفق النتائج، الذي يخلط أسطرًا من آلاف الطلبات، ويستنتج أن هذه النتائج الأربع تنتمي إلى الطلب 81723 وأنه ينبغي أن يكون هناك أربع منها. ثم يجب أن ينتظر، لأن النتائج تصل في أوقات مختلفة. ويجب أن يتكيف مع الحالات المحرجة: مستودع متعطل ونتيجته لا تأتي أبدًا؛ ونتيجة تُسلّم مرتين؛ ونتيجة تصل بعد عشر دقائق من استسلامك وإرسالك البريد.

لا شيء من ذلك غريب. ففي أي نظام تسافر فيه الرسائل باستقلال، هي الحالة الطبيعية.

## السياق والقوى المؤثرة

- **تصل الرسائل المترابطة متداخلة وخارج الترتيب.** يرى المجمّع تدفقًا مختلطًا ويجب أن يفرزه بالارتباط.
- **الاكتمال قرار عمل.** «أجابت الأسطر الأربعة كلها» قاعدة؛ و«أفضل ثلاثة عروض خلال ثانيتين» أخرى؛ و«ما لدينا عند السادسة مساءً» ثالثة.
- **بعض الرسائل لا تصل أبدًا.** الانتظار إلى الأبد يسرّب الذاكرة ويترك العملاء بلا إجابة، فتحتاج مهلة وسياسة للنتائج الجزئية.
- **قد تتكرر الرسائل.** يعني التسليم مرة واحدة على الأقل أن الجزء نفسه قد يظهر مرتين ويجب ألا يُعد مرتين.
- **يجب أن تنجو الحالة من إعادات التشغيل.** المجمّع الذي يحفظ المجموعات في الذاكرة فقط يفقدها عند النشر.
- **تحتاج الوصولات المتأخرة إلى مأوى.** الجزء الذي يصل بعد إطلاق مجموعته يجب ألا يبدأ مجموعة جديدة لا تكتمل أبدًا.

## الحل

ضع مجمّعًا على القناة حيث تصل الرسائل المترابطة. يحتفظ بمخزن للمجموعات المفتوحة مفهرس بمعرّف الارتباط. ولكل رسالة واردة، المجمّع:

1. **يربط**: يقرأ [معرّف الارتباط](../معرّف-الارتباط/) ويجد المجموعة أو ينشئها. وإن كانت المجموعة مغلقة مسبقًا، يعالج الرسالة وصولًا متأخرًا (عادةً يسجّلها ويتجاهلها، أو يوجّهها إلى مكان آخر).
2. **يزيل التكرار**: يتجاهل جزءًا خزّن معرّف رسالته مسبقًا.
3. **يخزّن** الجزء في المجموعة ويحفظ المجموعة.
4. **يفحص الاكتمال** مستخدمًا الاستراتيجية المختارة.
5. **يطلق** المجموعة حين تكتمل: يدمج الأجزاء بخوارزمية التجميع، وينشر النتيجة، ويزيل المجموعة، ويسجّل معرّف الارتباط مغلقًا.

يفحص مؤقّت منفصل المجموعات المفتوحة ويطلق (أو يُخفق) تلك التي انتظرت أطول من اللازم.

يدرج Hohpe وWoolf عدة استراتيجيات اكتمال، وستقابلها كلها:

- **انتظر الكل**: تكتمل حين يصل العدد المتوقع من الأجزاء. ويأتي العدد المتوقع عادةً من بيانات التسلسل الوصفية للمقسّم.
- **المهلة**: تكتمل بعد وقت ثابت، بما وصل.
- **الأول الأفضل**: تكتمل حالما تصل أول استجابة مقبولة.
- **المهلة مع التجاوز**: انتظر حتى المهلة، لكن أطلق مبكرًا إن ظهرت إجابة جيدة بما يكفي.
- **الحدث الخارجي**: تكتمل حين تقول ذلك رسالة منفصلة، مثل إشارة نهاية اليوم.

وخوارزمية التجميع متنوعة بالقدر نفسه: اختر أفضل جزء (أقل عرض سعر)، أو كثّف الأجزاء في ملخص (المبلغ الإجمالي، والمتوسط)، أو اجمعها كلها في قائمة لتقييم لاحق.

المشاركون قناة الدخل، والمجمّع بمخزن مجموعاته، واستراتيجية الاكتمال، ودالة التجميع، ومؤقّت، وقناة الخرج.

## البنية

```mermaid
flowchart LR
    IN[(line-results)] --> A{{Aggregator}}
    A <--> ST[(Group store)]
    T[Timeout sweeper] --> A
    A -->|complete group| OUT[(order-confirmations)]
    A -->|timed-out group| OUT
    A -. late or duplicate .-> LOG[Discard and log]
```

تصل النتائج لطلبات كثيرة متداخلة على قناة واحدة. ويضع المجمّع كلًّا في مجموعة في مخزن دائم. وحين تستوفي مجموعة قاعدة اكتمالها، يدمجها المجمّع وينشر تأكيدًا واحدًا. ويطلق كانس دوريًا المجموعات التي انتظرت أطول من اللازم، معلّمًا إياها غير مكتملة. وتُسجّل الرسائل للمجموعات المغلقة مسبقًا، والتكرارات الدقيقة، وتُسقط.

## مثال

المجمّع أدناه عام على نوع الجزء ونوع الخرج. ويدعم محمول اكتمال، ومهلة بإطلاق جزئي، وإزالة التكرار بمعرّف الرسالة، وتتبع المجموعات المغلقة للوصولات المتأخرة. والمخزن واجهة؛ وتُعرض نسخة في الذاكرة للوضوح، لكن في الإنتاج ستدعمه بقاعدة بيانات أو بحالة الوسيط نفسه.

```typescript
export interface Part<T> {
  messageId: string;
  correlationId: string;
  sequence?: { position: number; size?: number; last: boolean };
  body: T;
}

export interface Group<T> {
  correlationId: string;
  parts: Map<string, Part<T>>;
  openedAt: number;
  expectedSize?: number;
}

export interface GroupStore<T> {
  load(correlationId: string): Promise<Group<T> | undefined>;
  save(group: Group<T>): Promise<void>;
  close(correlationId: string): Promise<void>; // removes the group and remembers it as closed
  isClosed(correlationId: string): Promise<boolean>;
  openedBefore(timestamp: number): Promise<Group<T>[]>;
}

export type IsComplete<T> = (group: Group<T>) => boolean;
export type Combine<T, R> = (correlationId: string, parts: T[], complete: boolean, expectedSize?: number) => R;

export const waitForAll = <T>(): IsComplete<T> => (group) =>
  group.expectedSize !== undefined && group.parts.size >= group.expectedSize;

export type AcceptOutcome = "pending" | "released" | "duplicate" | "late";

export class Aggregator<T, R> {
  private readonly now: () => number;

  constructor(
    private readonly options: {
      store: GroupStore<T>;
      isComplete: IsComplete<T>;
      combine: Combine<T, R>;
      emit: (result: R, correlationId: string) => Promise<void>;
      timeoutMs: number;
      now?: () => number;
    },
  ) {
    this.now = options.now ?? Date.now;
  }

  async accept(part: Part<T>): Promise<AcceptOutcome> {
    const { store } = this.options;
    if (await store.isClosed(part.correlationId)) return "late";

    const group = (await store.load(part.correlationId)) ?? {
      correlationId: part.correlationId,
      parts: new Map<string, Part<T>>(),
      openedAt: this.now(),
    };
    if (group.parts.has(part.messageId)) return "duplicate";

    group.parts.set(part.messageId, part);
    if (part.sequence?.size !== undefined) group.expectedSize = part.sequence.size;
    else if (part.sequence?.last) group.expectedSize = part.sequence.position;

    if (this.options.isComplete(group)) {
      await this.release(group, true);
      return "released";
    }
    await store.save(group);
    return "pending";
  }

  /** Call periodically; releases groups that waited longer than the timeout. */
  async sweep(): Promise<number> {
    const stale = await this.options.store.openedBefore(this.now() - this.options.timeoutMs);
    for (const group of stale) await this.release(group, false);
    return stale.length;
  }

  private async release(group: Group<T>, complete: boolean): Promise<void> {
    const ordered = [...group.parts.values()].sort(
      (a, b) => (a.sequence?.position ?? 0) - (b.sequence?.position ?? 0),
    );
    const result = this.options.combine(group.correlationId, ordered.map((p) => p.body), complete, group.expectedSize);
    await this.options.emit(result, group.correlationId);
    await this.options.store.close(group.correlationId);
  }
}

export class InMemoryGroupStore<T> implements GroupStore<T> {
  private readonly open = new Map<string, Group<T>>();
  private readonly closed = new Set<string>();

  async load(id: string) { return this.open.get(id); }
  async save(group: Group<T>) { this.open.set(group.correlationId, group); }
  async close(id: string) { this.open.delete(id); this.closed.add(id); }
  async isClosed(id: string) { return this.closed.has(id); }
  async openedBefore(ts: number) { return [...this.open.values()].filter((g) => g.openedAt < ts); }
}
```

هنا يجمّع نتائج المستودعات في تأكيد طلب واحد. وإن لم يجب مستودع خلال 15 دقيقة، يحصل العميل على تأكيد مع ذلك، معلّمًا جزئيًا حتى تتابع خدمة العملاء.

```typescript
interface LineResult {
  lineNumber: number;
  sku: string;
  status: "reserved" | "backordered" | "failed";
  warehouse?: string;
}

interface OrderConfirmation {
  orderId: string;
  complete: boolean;
  shipping: LineResult[];
  backordered: LineResult[];
  failed: LineResult[];
  missingLines: number;
}

declare function publish(channel: string, payload: unknown): Promise<void>;

const confirmations = new Aggregator<LineResult, OrderConfirmation>({
  store: new InMemoryGroupStore<LineResult>(),
  isComplete: waitForAll(),
  timeoutMs: 15 * 60_000,
  combine: (orderId, results, complete, expectedSize) => ({
    orderId,
    complete,
    shipping: results.filter((r) => r.status === "reserved"),
    backordered: results.filter((r) => r.status === "backordered"),
    failed: results.filter((r) => r.status === "failed"),
    missingLines: expectedSize === undefined ? 0 : Math.max(0, expectedSize - results.length),
  }),
  emit: (confirmation) => publish("order-confirmations", confirmation),
});

export async function onLineResult(message: Part<LineResult>): Promise<void> {
  const outcome = await confirmations.accept(message);
  if (outcome === "late") console.warn("late line result discarded", message.messageId);
}

setInterval(() => {
  confirmations.sweep().catch((error: unknown) => console.error("aggregator sweep failed", error));
}, 30_000);
```

ثلاثة تفاصيل أهم مما تبدو. يتعلم المجمّع الحجم المتوقع من الأجزاء نفسها، فلا يحتاج قناة جانبية إلى المقسّم. ويسجّل معرّفات الارتباط المغلقة، فلا يستطيع متأخر فتح مجموعة زومبي لا تكتمل أبدًا. ويرتّب الأجزاء بالموضع قبل الدمج، فيكون الخرج حتميًا رغم أن ترتيب الوصول لم يكن كذلك.

## متى تستخدمه

- حين قسّمت رسالة سابقًا وتحتاج نتيجة مدمجة واحدة بعد ذلك.
- حين أرسلت طلبًا واحدًا إلى عدة مجيبين وتحتاج دمج الردود أو الاختيار بينها، كما في [التوزيع والتجميع](../التوزيع-والتجميع/).
- حين تريد الأنظمة اللاحقة دفعات: مثلًا، ادمج أحداث الدفع الفردية في ملف تسوية واحد لكل تاجر لكل يوم.
- حين تحتاج دلالات «أول إجابة مقبولة» أو «أفضل إجابة قبل موعد نهائي» عبر مجيبين لا تزامنيين.
- حين تحمل الرسائل المترابطة معرّف ارتباط أو شيئًا يصلح لذلك.

## متى لا تستخدمه

- حين لا تحتاج إلا الرسائل بالترتيب الصحيح، لا مدمجة. فاستخدم [مُعيد الترتيب](../مُعيد-الترتيب/).
- حين تدمج تدفقات أحداث مستمرة غير محدودة في دلاء زمنية (مثلًا، النقرات لكل دقيقة). فنوافذ معالجة التدفقات، كما في [النوافذ الزمنية](../النوافذ-الزمنية/)، تعالج وقت الحدث، والعلامات المائية، والبيانات المتأخرة بمتانة أكبر.
- حين تعود الاستجابات داخل طلب متزامن واحد. فالاستدعاءات المتزامنة العادية، كما في [تركيب واجهات برمجة التطبيقات](../تركيب-واجهات-برمجة-التطبيقات/) أو [التجميع في البوابة](../التجميع-في-البوابة/)، أبسط من حالة تجميع دائمة.
- حين يجب بعد الدمج أن تقرر خطوات إضافية، أو تعوّض، أو تتفرع. فذلك [مدير العمليات](../مدير-العمليات/) أو [الملحمة](../الملحمة/)، والمجمّع حالة خاصة ضيقة منهما.
- حين لا يستطيع أحد إخبارك متى تكتمل مجموعة. فالمجمّع بلا قاعدة اكتمال يراكم الحالة فقط حتى مهلة، وهذه مهمة دفعية متنكرة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يستعيد نتيجة متماسكة واحدة بعد عمل متوازٍ أو موزع | ذو حالة: يحتاج مخزنًا دائمًا، وتنظيفًا، وتخطيط سعة |
| لا يرى المستهلكون اللاحقون التقسيم أبدًا | قواعد الاكتمال والمهل صعبة الضبط |
| يدعم سياسات مرنة: الكل، والأول، والأفضل، وبالموعد النهائي | يحتاج التزامن على المجموعة نفسها قفلًا أو تقسيمًا |
| تعيش إزالة التكرار ومعالجة الوصولات المتأخرة في مكان واحد | يُدخل تأخيرًا: تنتظر النتيجة أبطأ جزء |
| منطق الدمج دالة نقية وسهل الاختبار | تدفع النتائج الجزئية قرارات صعبة إلى العمل |

التوتر المحوري بين الاكتمال والحداثة. انتظار كل جزء يعطي النتيجة الأدق وأسوأ تأخير، وإن ضاع أي جزء لا يعطي نتيجة أصلًا. والإطلاق المبكر يعطي إجابات سريعة قد تكون خاطئة أو غير مكتملة. لا إجابة تقنية لهذا: اسأل العمل كم تساوي النتيجة الجزئية وكم يستطيع العميل الانتظار، ثم رمّز ذلك مهلةً وعلم «جزئي» يجب أن تعالجه الأنظمة اللاحقة صراحة.

## ملاحظات التنفيذ

- **احترس من التحديثات المتزامنة.** إن عالج مستهلكان أجزاء المجموعة نفسها في آن، قد يحمّل كلاهما، ويضيف، ويحفظ، فتفوز كتابة واحدة. قسّم قناة الدخل بمعرّف الارتباط حتى يملك مستهلك واحد كل مجموعة، أو استخدم التزامن المتفائل على سجل المجموعة.
- **احفظ الحالة، وحدّها.** استخدم مخزنًا ينجو من إعادات التشغيل. وأنهِ صلاحية علامات المعرّفات المغلقة بعد فترة معقولة، وإلا ستنمو بلا حد.
- **أطلق مرة واحدة بالضبط.** إصدار النتيجة وإغلاق المجموعة خطوتان. فإن انهرت بينهما، ستُطلق المجموعة مجددًا؛ اجعل الخرج متساوي القوى، مثلًا باستخدام معرّف الارتباط معرّفَ رسالة الخرج.
- **انتبه للمجموعة الفارغة.** إن أنتج مقسّم صفر أجزاء، لا يرى المجمّع شيئًا أبدًا ولا يُطلق أبدًا. عالج ذلك عند المقسّم.
- **اختر المهلة نسبةً إلى أبطأ مجيب سليم**، لا المتوسط، وقِس كم مرة تنتهي مهلة المجموعات. فالمعدل المرتفع يعني مجيبًا معطلًا، لا مشكلة ضبط.
- **أبقِ خطوة الدمج نقية.** بالأجزاء نفسها بالترتيب نفسه، ينبغي أن تنتج الخرج نفسه. وهذا يجعلها تافهة الاختبار وحدويًا، وإعادات التشغيل آمنة.
- **اختبر بساعة قابلة للحقن.** يتيح خيار `now` للاختبارات تقديم الوقت لإطلاق الكانس دون نوم.

## استخدامات معروفة

- يستخدم معالِج `aggregate` في Apache Camel `AggregationStrategy` قابلة للتوصيل، وشروط إكمال مثل الحجم، والمهلة، والفاصل، والمحمول، و`AggregationRepository` قابلًا للتوصيل للحالة الدائمة.
- يستخدم مجمّع Spring Integration `MessageGroupStore`، واستراتيجية إطلاق، واستراتيجية ارتباط، مع دعم مهل المجموعات وتجاهل الرسائل المتأخرة.
- يجمّع موجّه Scatter-Gather في MuleSoft نتائج مساراته المتوازية في رسالة واحدة.
- توفر معالِجات التدفقات مثل Apache Flink وKafka Streams التجميع بالنوافذ، قريبًا زمني التوجه لهذا النمط.

## أنماط ذات صلة

- [المُقسِّم](../المُقسِّم/): ينتج الأجزاء التي يعيد المجمّع تجميعها لاحقًا.
- [معرّف الارتباط](../معرّف-الارتباط/): كيف يعرف المجمّع أي الرسائل تنتمي معًا.
- [التوزيع والتجميع](../التوزيع-والتجميع/): يبث طلبًا ويستخدم مجمّعًا لجمع الردود.
- [معالج الرسائل المركّب](../معالج-الرسائل-المركّب/): مقسّم، وموجّه، ومجمّع تعمل معًا.
- [مُعيد الترتيب](../مُعيد-الترتيب/): ذو حالة وموجه بالارتباط أيضًا، لكنه يعيد ترتيب الرسائل بدلًا من دمجها.
- [مدير العمليات](../مدير-العمليات/): منسّق عام ذو حالة؛ والمجمّع منسّق متخصص لا ينتظر ويدمج إلا.
- [النوافذ الزمنية](../النوافذ-الزمنية/): التجميع على نوافذ زمنية في معالجة التدفقات.
- [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/): إزالة التكرار التي يؤديها المجمّع لكل جزء.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. نمط «Aggregator»، بما في ذلك شروط الاكتمال وخوارزميات التجميع. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe وBobby Woolf، «Aggregator»، موقع Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Aggregator.html>
- توثيق Apache Camel، «Aggregate». <https://camel.apache.org/components/latest/eips/aggregate-eip.html>
- مرجع Spring Integration، «Aggregator». <https://docs.spring.io/spring-integration/reference/aggregator.html>
- Claus Ibsen وJonathan Anstey، *Camel in Action*، الطبعة الثانية، Manning، 2018. <https://www.manning.com/books/camel-in-action-second-edition>
- توثيق Apache Flink، «Windows». <https://nightlies.apache.org/flink/flink-docs-stable/docs/dev/datastream/operators/windows/>
- Microsoft، «Gateway Aggregation pattern»، Azure Architecture Center. القريب المتزامن وقت الطلب. <https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-aggregation>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017. يغطي الفصل 11، «Stream Processing»، عمليات الضم، والنوافذ، وتحمّل الأعطال لمعاملات التدفقات ذات الحالة.
