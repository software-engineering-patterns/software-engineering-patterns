---
title: رمز الإكمال غير المتزامن
slug: رمز-الإكمال-غير-المتزامن
category: concurrency
kind: pattern
summary: أرسل رمزًا معتمًا مع كل طلب لاتزامني، واجعل الخدمة تُرجعه دون تغيير مع النتيجة، واستخدمه لإيجاد الحالة والمعالج بالضبط اللذين ينبغي أن يعالجا ذلك الإتمام.
aliases:
  - رمز الإتمام اللاتزامني
  - فك التعدد النشط
  - Asynchronous Completion Token
  - Active Demultiplexing
  - ACT
tags:
  - posa2
  - asynchronous-io
  - demultiplexing
  - request-response
related:
  - المبادر
  - معرّف-الارتباط
  - المستقبل-والوعد
  - عنوان-الرد
  - الطلب-والرد-غير-المتزامن
  - المفاعل
  - الطلب-والرد
---
# رمز الإكمال غير المتزامن

## ملخص

حين يطلق عميل طلبات لاتزامنية كثيرة، تعود النتائج لاحقًا، بأي ترتيب، كثيرًا عبر استدعاء راجع أو قناة مشتركة واحدة. ورمز الإتمام اللاتزامني (ACT) قيمة صغيرة يرفقها العميل بكل طلب وتعيدها الخدمة دون مساس مع النتيجة. واختار العميل الرمز بحيث يقود مباشرة إلى الحالة والمعالج لذلك الطلب، ما يجعل معالجة كل إتمام رخيصة وغير ملتبسة.

## أسماء أخرى

فك التعدد النشط (Active Demultiplexing)، وACT. وتستخدم الواجهات البرمجية لأنظمة التشغيل أسماء مثل «مفتاح الإتمام» (completion key)، أو «بيانات المستخدم» (user data)، أو «الكعكة» (cookie) للفكرة نفسها.

## الغرض

السماح لعميل بربط إتمام عملية لاتزامنية بالسياق الذي بدأت فيه، بكفاءة ودون حاجة الخدمة إلى فهم ذلك السياق.

## المشكلة

يفحص متجر إلكتروني كل طلب بخدمة خارجية لتقييم الاحتيال قبل خصم البطاقة. وللإبقاء على الدفع سريعًا، تحتفظ خدمة الطلبات باتصال واحد طويل العمر متعدد الإرسال بخدمة التقييم وترسل الطلبات حين تصل، دون انتظار الإجابات السابقة. وتشغّل خدمة التقييم نماذجها بالتوازي، فتعود الأحكام خارج الترتيب: قد يُقيّم طلب بسيط في 40 ملي ثانية، بينما يستغرق طلب يستدعي بحثًا عن بصمة الجهاز 900 ملي ثانية.

تصل كل الأحكام عبر استدعاء راجع واحد «استُلمت رسالة». ويجب أن يجيب الاستدعاء الراجع عن سؤال واحد بسرعة: *لأي طلب هذا الحكم، وماذا ينبغي أن يحدث بعد ذلك؟* طابقت المحاولة الأولى على صدى الاستجابة لإجمالي الطلب وبصمة البطاقة، وانكسر ذلك يوم كان لطلبين من العميل نفسه الإجمالي نفسه. وأرسلت المحاولة الثانية معرّف الطلب وبحثت عنه في خريطة الطلبات المعلقة، وهذا يعمل لكنه يسرّب معرّفًا داخليًا إلى طرف ثالث، ولا يميز بين محاولتي فحص للطلب نفسه (إعادة محاولة بعد مهلة)، ويخفق بصمت حين يصل حكم متأخر للمحاولة الأولى بعد أن أُجيبت الثانية أصلًا.

ما يحتاجه العميل قيمة يتحكم فيها كليًا، تعرّف *محاولة* واحدة، لا كيان عمل واحدًا، وتحملها الخدمة دون تفسيرها، وتقود إلى المتابعة الصحيحة في زمن ثابت.

## السياق والقوى المؤثرة

- **الإتمامات منفصلة عن البدء.** تصل النتائج على مكدس استدعاءات مختلف، كثيرًا عبر معالج مشترك واحد، وربما بترتيب مختلف.
- **لكل طلب متابعته.** يجب أن يستأنف العميل قطعة العمل الصحيحة بالحالة المحلية الصحيحة: الطلب، وجلسة العميل، وعدد إعادات المحاولة.
- **ينبغي ألا تعرف الخدمة دواخل العميل.** كشف المعرّفات أو بنى البيانات الداخلية يقرن الخدمة بالعميل وقد يسرّب المعلومات.
- **يجب أن يكون فك التعدد سريعًا.** يعالج العميل المشغول آلاف الإتمامات في الثانية؛ والبحث في قائمة أو تحليل الاستجابة لتعريفها بطيء جدًا وهش.
- **تحدث الإتمامات البائتة.** المهل، والإلغاءات، وإعادات المحاولة تعني أن نتيجة قد تصل لطلب تخلى عنه العميل أصلًا.
- **يعبر الرمز حدًا.** أيًّا كان ما يرسله العميل، قد تُرجع الخدمة، أو مهاجم، شيئًا آخر.

## الحل

قبل بدء عملية لاتزامنية، ينشئ العميل رمز إتمام يعرّف الحالة والإجراء اللازمين لمعالجة النتيجة. ويمرر الرمز مع الطلب. وتخزن الخدمة الرمز بجوار العمل، ولا تفسره أبدًا، وتُرجعه دون تغيير مع النتيجة. وحين يصل الإتمام، يستخدم العميل الرمز لتحديد الحالة والإجراء مباشرة ويشغّلهما.

المشاركون:

- **الخدمة**: تقدم عمليات لاتزامنية وتعد بإرجاع الرمز مع كل إتمام.
- **العميل (البادئ)**: يبدأ العمليات، وينشئ رمزًا لكل عملية، ويعالج الإتمامات.
- **رمز الإتمام اللاتزامني**: قيمة معتمة للخدمة. يمكن أن يكون مؤشرًا، أو فهرسًا في جدول، أو سلسلة قصيرة، أو قيمة مهيكلة بفحص سلامة.
- **معالج الإتمام**: الحالة والإجراء على جانب العميل اللذان يقود إليهما الرمز.

الرمز هو النصف [المعتم](https://en.wikipedia.org/wiki/Opaque_data_type) من عقد: قد يضع العميل فيه أي شيء، ولا تفعل الخدمة به شيئًا إلا إعادته. قارن هذا بـ[مفتاح عدم التكرار](../مفتاح-عدم-التكرار/)، الذي *تفسره* الخدمة لاكتشاف التكرارات، وبعنوان URL للحالة في [الطلب والرد غير المتزامن](../الطلب-والرد-غير-المتزامن/)، الذي تصدره *الخدمة* ليستطلعه العميل. ويتدفق ACT في الاتجاه الآخر: يصدره العميل لمنفعته.

## البنية

```mermaid
sequenceDiagram
    participant C as Client
    participant T as Completion table
    participant S as Service
    C->>T: register(handler for order A) returns token "3.7"
    C->>S: request(payload A, token "3.7")
    C->>T: register(handler for order B) returns token "4.2"
    C->>S: request(payload B, token "4.2")
    S-->>C: result(verdict B, token "4.2")
    C->>T: complete("4.2") runs handler for B
    S-->>C: result(verdict A, token "3.7")
    C->>T: complete("3.7") runs handler for A
```

يسجّل العميل معالجًا قبل أن يرسل كل طلب ويحصل على رمز. وتجيب الخدمة عن B قبل A، لكن كل استجابة تحمل رمزها، فيبحث مسار الاستلام الوحيد للعميل عن كلٍّ منها ويشغّل المعالج الصحيح. ولا شيء في الخدمة يعتمد على ما تعنيه الرموز.

## مثال

يرمّز المثال كل رمز فهرسَ خانة زائد رقم جيل. يعطي الفهرس بحثًا في زمن ثابت، وهذا ما يعنيه «فك التعدد النشط». ويجعل الجيل الرمز أحادي الاستخدام، فلا يستطيع رد متأخر لمحاولة انتهت مهلتها أصلًا إتمام طلب أحدث أعاد استخدام الخانة نفسها.

```typescript
type Outcome<T> = { ok: true; value: T } | { ok: false; error: Error };
type CompletionHandler<T> = (outcome: Outcome<T>) => void;

interface Slot<T> {
  generation: number;
  handler: CompletionHandler<T> | null;
  timer: ReturnType<typeof setTimeout> | undefined;
}

export class CompletionTable<T> {
  private readonly slots: Slot<T>[] = [];
  private readonly free: number[] = [];

  register(handler: CompletionHandler<T>, timeoutMs: number): string {
    const index = this.free.pop() ?? this.slots.push({ generation: 0, handler: null, timer: undefined }) - 1;
    const slot = this.slots[index]!;
    slot.generation++;
    slot.handler = handler;
    const token = `${index}.${slot.generation}`;
    slot.timer = setTimeout(
      () => this.complete(token, { ok: false, error: new Error(`no reply within ${timeoutMs} ms`) }),
      timeoutMs,
    );
    return token;
  }

  // Returns false for stale, duplicate, or malformed tokens.
  complete(token: string, outcome: Outcome<T>): boolean {
    const match = /^(\d+)\.(\d+)$/.exec(token);
    if (!match) return false;
    const slot = this.slots[Number(match[1])];
    if (!slot || slot.generation !== Number(match[2]) || !slot.handler) return false;

    const handler = slot.handler;
    slot.handler = null;
    clearTimeout(slot.timer);
    this.free.push(Number(match[1]));
    handler(outcome);
    return true;
  }

  get inFlight(): number {
    return this.slots.length - this.free.length;
  }
}
```

يستخدم عميل فحص الاحتيال الجدول. لا ترى الخدمة إلا الرمز وحمولة التقييم؛ ويبقى معرّف الطلب وكل ما يحتاجه العميل الآخر على جانب العميل، مأسورًا في المعالج:

```typescript
interface ScoreRequest {
  clientToken: string; // opaque to the service, echoed back verbatim
  amountCents: number;
  currency: string;
  cardFingerprint: string;
  ipAddress: string;
}

interface ScoreResponse {
  clientToken: string;
  status: "scored" | "error";
  riskScore?: number; // 0..1
  reason?: string;
}

export interface ScoringChannel {
  send(request: ScoreRequest): void;
  onResponse(listener: (response: ScoreResponse) => void): void;
}

interface Order {
  id: string;
  amountCents: number;
  currency: string;
  cardFingerprint: string;
  ipAddress: string;
}

export type Verdict = { orderId: string; decision: "approve" | "review" | "decline"; riskScore: number };

export class FraudScreeningClient {
  private readonly pending = new CompletionTable<number>();

  constructor(private readonly channel: ScoringChannel, private readonly timeoutMs = 2_000) {
    channel.onResponse((response) => {
      const outcome: Outcome<number> =
        response.status === "scored" && typeof response.riskScore === "number"
          ? { ok: true, value: response.riskScore }
          : { ok: false, error: new Error(response.reason ?? "scoring failed") };
      if (!this.pending.complete(response.clientToken, outcome)) {
        console.warn(`ignored reply with stale or unknown token ${response.clientToken}`);
      }
    });
  }

  screen(order: Order): Promise<Verdict> {
    return new Promise((resolve, reject) => {
      const token = this.pending.register((outcome) => {
        if (!outcome.ok) return reject(outcome.error);
        const riskScore = outcome.value;
        const decision = riskScore < 0.3 ? "approve" : riskScore < 0.8 ? "review" : "decline";
        resolve({ orderId: order.id, decision, riskScore });
      }, this.timeoutMs);

      this.channel.send({
        clientToken: token,
        amountCents: order.amountCents,
        currency: order.currency,
        cardFingerprint: order.cardFingerprint,
        ipAddress: order.ipAddress,
      });
    });
  }
}
```

لرؤيته يعمل بلا شبكة، إليك قناة في الذاكرة تجيب بعد تأخير عشوائي، فتعود الردود خارج الترتيب:

```typescript
class SimulatedScoringService implements ScoringChannel {
  private listener: ((response: ScoreResponse) => void) | null = null;

  send(request: ScoreRequest): void {
    const riskScore = Math.min(1, request.amountCents / 200_000);
    setTimeout(
      () => this.listener?.({ clientToken: request.clientToken, status: "scored", riskScore }),
      Math.random() * 300,
    );
  }

  onResponse(listener: (response: ScoreResponse) => void): void {
    this.listener = listener;
  }
}

const client = new FraudScreeningClient(new SimulatedScoringService());
const orders: Order[] = [
  { id: "ord-1001", amountCents: 4_500, currency: "USD", cardFingerprint: "fp-a", ipAddress: "203.0.113.7" },
  { id: "ord-1002", amountCents: 95_000, currency: "USD", cardFingerprint: "fp-b", ipAddress: "198.51.100.4" },
  { id: "ord-1003", amountCents: 180_000, currency: "USD", cardFingerprint: "fp-c", ipAddress: "192.0.2.15" },
];

const verdicts = await Promise.all(orders.map((order) => client.screen(order)));
console.table(verdicts); // each verdict carries the right orderId, whatever the reply order
```

تُرجع الطريقة العامة `screen` وعدًا، وهكذا يريد معظم مستدعي TypeScript استهلاك العمل اللاتزامني. وتحت الوعد، يؤدي ACT فك التعدد. وتلك الطبقات شائعة: تحتفظ تنفيذات [المستقبل والوعد](../المستقبل-والوعد/) في مكتبات RPC دائمًا تقريبًا بجدول مفهرس بمعرّف طلب يعيد الخادم صداه.

## متى تستخدمه

- حين يصدر عميل طلبات لاتزامنية متزامنة كثيرة ويتلقى الإتمامات عبر استدعاء راجع، أو طابور، أو اتصال مشترك واحد.
- حين قد تصل الإتمامات خارج الترتيب، أو تُجري الخدمة تعدد إرسال لطلبات كثيرة عبر قناة واحدة.
- حين يجب أن يستأنف كل إتمام قطعة محددة من حالة العميل، وإيجاد تلك الحالة بفحص الاستجابة سيكون بطيئًا أو ملتبسًا.
- حين لا تريد أن تعتمد الخدمة على معرّفاتك وبنى بياناتك الداخلية، أو تراها.
- حين تكون الإتمامات المتأخرة أو المكررة ممكنة ويجب اكتشافها وتجاهلها بأمان.
- حين تصمم واجهة برمجية لاتزامنية وتريد أن يستطيع المستدعون إرفاق سياقهم بالطلبات.

## متى لا تستخدمه

- حين يكون لكل طلب أصلًا مسار إتمام مخصص، مثل وعد واحد لكل طلب HTTP على اتصاله. فبيئة التشغيل تفك التعدد عنك.
- حين تكتمل العمليات تزامنيًا أو بترتيب صارم، فيخص الإتمام التالي دائمًا أقدم طلب معلق.
- حين يجب أن يكون المعرّف ذا معنى عبر أنظمة كثيرة، للتتبع، أو التدقيق، أو توجيه الرسائل. فذلك [معرّف الارتباط](../معرّف-الارتباط/)، الذي تقرؤه عدة أطراف، لا رمز خاص لا يفسره إلا البادئ.
- حين تحتاج الخدمة تفسير القيمة، مثلًا لإزالة تكرار إعادات المحاولة. استخدم [مفتاح عدم التكرار](../مفتاح-عدم-التكرار/)، بعقد تفهمه الخدمة.
- حين تكون الخدمة غير موثوقة وسيشير الرمز إلى الذاكرة. لا تدع أبدًا مؤشرًا خامًا أو فهرسًا غير مفحوص يعبر حد ثقة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| بحث في زمن ثابت عن حالة الإتمام، بلا بحث أو تحليل للاستجابة | يجب أن يدير العميل عمر الرمز، بما فيه المهل والتنظيف |
| تبقى الخدمة جاهلة ببنى بيانات العميل | قد تُرجع خدمة معيبة أو معادية رموزًا خاطئة أو مزورة |
| يمكن أن تقود الرموز الصغيرة إلى حالة عميل غنية بلا حد | الرموز التي هي مؤشرات أو فهارس خام خطرة إن لم يُتحقق منها |
| محاولة واحدة، رمز واحد: إعادات المحاولة والردود المتأخرة قابلة للتمييز | التصحيح أصعب لأن الرموز بلا معنى في سجلات الخدمة |
| يعمل مع أي وسيلة نقل: استدعاءات النظام، والمقابس، والطوابير، وحتى النماذج الورقية | لا تنجو الرموز المرتبطة بحالة في الذاكرة من إعادة تشغيل العميل |

التوتر المحوري بين الكفاءة والأمان. أسرع رمز مؤشر مباشر إلى المعالج، وهو ما استخدمته تنفيذات C وC++ الأصلية. وهو أيضًا الأخطر: إن أفسدته الخدمة أو وصل رد بعد تحرير الحالة، يتبع العميل مؤشرًا معلقًا. ويحتفظ تصميم عداد الأجيال في المثال ببحث في زمن ثابت مع جعل كل رمز أحادي الاستخدام وقابلًا للفحص. وحين تكون الخدمة خارج حد ثقتك، اذهب أبعد واجعل الرموز غير قابلة للتخمين أو وقّعها.

## ملاحظات التنفيذ

- **اختر تمثيلًا يناسب حد الثقة.** داخل عملية واحدة أو مع النواة، المؤشر أو الفهرس مقبول. وعبر شبكة، استخدم فهرسًا زائد جيل، أو سلسلة عشوائية، أو قيمة موقّعة، وتحقق منها قبل الاستخدام.
- **اجعل الرموز أحادية الاستخدام.** أزل المدخل أو أبطله حين يُعالج الإتمام، حتى تُكتشف التكرارات والردود المتأخرة بدلًا من توجيهها خطأً.
- **ضع مهلة لكل مدخل.** الخدمة التي لا ترد أبدًا تسرّب مدخلات الجدول إلى الأبد. اقرن كل تسجيل بمهلة، وعامل المهلة إتمامًا.
- **احتجز الحالة في المعالج، لا في الرمز.** أبقِ الرمز صغيرًا ودعه يقود إلى إغلاق أو كائن يحمل الطلب، والجلسة، وعدد إعادات المحاولة.
- **حرّر الموارد في كل مسار.** يجب أن يحرر النجاح، والخطأ، والمهلة، والإلغاء كلها الخانة وأي مخازن مؤقتة مرتبطة بالعملية.
- **سجّل الرموز على الجانبين.** مع أن الخدمة لا تفسر الرمز، فتسجيله على الجانبين يجعل التصحيح عبر الأنظمة ممكنًا.
- **اختبر إعادة الترتيب والفقد.** خدمة زائفة تجيب خارج الترتيب، أو مرتين، أو متأخرة، أو لا تجيب أبدًا تلتقط معظم علل معالجة الرموز بسرعة.

## استخدامات معروفة

- تُرجع منافذ إتمام الإدخال والإخراج في Windows مفتاح إتمام لكل مقبض ومؤشر `OVERLAPPED` الذي مُرر حين بدأت العملية؛ وتضمّن التطبيقات عادةً بنية `OVERLAPPED` في كائن أكبر لكل عملية.
- يحمل io_uring في Linux حقل `user_data` بطول 64 بت من كل مدخل في طابور التقديم إلى مدخله في طابور الإتمام، ويُرجع `epoll` قيمة `epoll_data` المسجلة مع كل واصف ملف.
- يتطلب JSON-RPC 2.0 أن يُرجع الخادم `id` الذي اختاره العميل لطلب في استجابته، ما يتيح للعملاء مطابقة الردود عبر اتصال واحد.
- يستخدم ORB لـCORBA المسمى TAO أرقام تسلسل الطلبات رموزًا ACT لتوجيه الردود على اتصال متعدد الإرسال إلى خيط العميل المنتظر.
- تتيح شركات نقل الطرود للمرسلين ملء حقل مرجع نصي حر يعود على الفاتورة؛ ويستشهد مؤلفو النمط بهذا رمزًا ACT ورقيًا.

## أنماط ذات صلة

- [المبادر](../المبادر/): تُوجّه أحداث الإتمام في المبادِر إلى المعالجات باستخدام رموز ACT.
- [معرّف الارتباط](../معرّف-الارتباط/): النظير في المراسلة؛ يطابق الردود بالطلبات أيضًا، لكنه عادةً مشترك وذو معنى لعدة أنظمة، بينما ACT خاص بالبادئ.
- [المستقبل والوعد](../المستقبل-والوعد/): التجريد على جانب العميل الذي يُبنى غالبًا على جدول رموز ACT.
- [عنوان الرد](../عنوان-الرد/): يخبر الخدمة *أين* ترسل الرد؛ ويخبر ACT العميل *لماذا* الرد.
- [الطلب والرد غير المتزامن](../الطلب-والرد-غير-المتزامن/): تصدر الخدمة رمز حالة ليستطلعه العميل، الاتجاه المعاكس لـACT.
- [المفاعل](../المفاعل/): تحمل موزعات الجاهزية أيضًا بيانات مستخدم مع كل تسجيل، صورة بسيطة من ACT.
- [الطلب والرد](../الطلب-والرد/): تبادل المراسلة الذي تلزم فيه رموز ACT أو معرّفات الارتباط.

## المراجع وقراءات إضافية

- Douglas C. Schmidt وMichael Stal وHans Rohnert وFrank Buschmann، *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*، Wiley، 2000. المدخل المرجعي في الفهرس. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Irfan Pyarali وTim Harrison وDouglas C. Schmidt، «Asynchronous Completion Token: An Object Behavioral Pattern for Efficient Asynchronous Event Handling»، في Robert Martin وDirk Riehle وFrank Buschmann (محررون)، *Pattern Languages of Program Design 3*، Addison-Wesley، 1997. نسخة لاحقة متاحة من المؤلف. <https://www.dre.vanderbilt.edu/~schmidt/PDF/ACT.pdf>
- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns*، Addison-Wesley، 2003. انظر «Correlation Identifier». <https://www.enterpriseintegrationpatterns.com/patterns/messaging/CorrelationIdentifier.html>
- Microsoft، «I/O Completion Ports»، توثيق Win32. <https://learn.microsoft.com/en-us/windows/win32/fileio/i-o-completion-ports>
- Microsoft، «OVERLAPPED structure»، توثيق Win32. <https://learn.microsoft.com/en-us/windows/win32/api/minwinbase/ns-minwinbase-overlapped>
- Linux man-pages، «io_uring(7)». <https://man7.org/linux/man-pages/man7/io_uring.7.html>
- JSON-RPC Working Group، «JSON-RPC 2.0 Specification». <https://www.jsonrpc.org/specification>
