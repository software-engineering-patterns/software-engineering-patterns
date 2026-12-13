---
title: بوابة المراسلة
slug: بوابة-المراسلة
category: enterprise-integration
kind: pattern
summary: لفّ كل شيفرة المراسلة خلف واجهة صغيرة خاصة بالنطاق حتى يستدعي باقي التطبيق طرقًا عادية ولا يلمس أبدًا القنوات، أو الرسائل، أو الارتباط.
aliases:
  - بوابة المراسلة
  - واجهة المراسلة
  - Messaging Gateway
  - Messaging Facade
tags:
  - messaging
  - endpoints
  - encapsulation
  - integration
related:
  - البوابة
  - مُخطِّط-المراسلة
  - مُنشِّط-الخدمة
  - الطلب-والرد
  - معرّف-الارتباط
  - محوّل-القناة
  - نقطة-نهاية-الرسائل
  - الواجهة
---
# بوابة المراسلة

## ملخص

بوابة المراسلة صنف يخفي نظام المراسلة عن شيفرة التطبيق. يكشف طرقًا بلغة النطاق، مثل `requestCreditScore(applicant)`، وداخليًا يبني الرسائل، ويرسلها إلى القنوات الصحيحة، وينتظر الردود أو يوجّهها. ويعتمد باقي التطبيق على واجهة البوابة ولا يعرف هل خلفها وسيط رسائل، أو استدعاء HTTP، أو بديل اختبار.

## أسماء أخرى

واجهة المراسلة (Messaging Facade). ويسمّي Spring Integration تنفيذه ببساطة «بوابة»، ويوفر Apache Camel الفكرة نفسها عبر وكلاء مولدة من واجهة.

## الغرض

تغليف الوصول إلى نظام المراسلة عن باقي التطبيق، حتى تستدعي شيفرة العمل طرقًا خاصة بالنطاق وتبقى خالية من الواجهات البرمجية للمراسلة، وصيغ الرسائل، وأسماء القنوات.

## المشكلة

تحتاج منصة إقراض درجة ائتمان قبل اعتماد قرض. ويعمل تكامل مكتب الائتمان خدمةً منفصلة لا يمكن الوصول إليها إلا عبر [وسيط رسائل](https://en.wikipedia.org/wiki/Message_broker): ترسل رسالة طلب إلى `credit.score.requests` بعنوان رد ومعرّف ارتباط، ويصل رد بعد وقت على طابور ردك.

يضع التنفيذ الأول هذا المنطق مباشرة في خدمة اعتماد القروض. تنشئ دالة `approveLoan` اتصال وسيط، وتولّد معرّف ارتباط، وتسلسل المتقدم إلى صيغة JSON للمكتب، وتضبط ترويسة `reply-to`، وتنشر، وتشترك في طابور الرد، وترشح الردود بمعرّف الارتباط، وتحلل الاستجابة، وتعالج انتهاء مهلة. أربعون سطر سباكة تحيط بأربعة أسطر من سياسة الإقراض.

ثم يُحتاج فحص الائتمان نفسه في تدفق الاعتماد المسبق، فتُنسخ السباكة. ويحتاج اختبار وحدة لقاعدة الاعتماد الآن وسيطًا مزيفًا. وحين يبدّل فريق المنصة الوسطاء، يجد استدعاءات عميل وسيط في تسعة ملفات عبر ثلاث خدمات. وحين يغيّر المكتب صيغة رسائله، تحتاج كل نسخة تحديثًا. ولا يستطيع أحد قراءة قواعد الإقراض دون قراءة شيفرة المراسلة أولًا.

## السياق والقوى المؤثرة

- **الواجهات البرمجية للمراسلة عامة ومنخفضة المستوى.** الاتصالات، والجلسات، والقنوات، والترويسات، والإقرارات، والتسلسل لا علاقة لها بسؤال العمل المطروح.
- **ينبغي أن تعبّر شيفرة العمل عن النية.** «احصل على درجة الائتمان لهذا المتقدم» هي الفكرة؛ وينبغي أن تبدو الشيفرة كذلك.
- **اللاتزامن يتسرب.** يتطلب الطلب والرد عبر المراسلة ارتباطًا، ومهلًا، ومعالجة ردود ينبغي ألا يعيد المستدعون تنفيذها.
- **قابلية الاختبار مهمة.** ينبغي أن يكون منطق العمل قابلًا للاختبار بلا وسيط.
- **تتغير البنية التحتية.** تتغير الوسطاء، وأسماء القنوات، وصيغ الرسائل بجدول مختلف عن قواعد العمل.
- **إخفاء الكثير خطر.** استدعاءات المراسلة بعيدة وقد تكون بطيئة أو تخفق. والواجهة التي تبدو كاستدعاء محلي قد تضلل مستدعيها.

## الحل

أنشئ بوابة: صنفًا بواجهة خاصة بالنطاق هو المكان الوحيد في التطبيق الذي يلمس الواجهة البرمجية للمراسلة لتفاعل معين. تأخذ طرقه كائنات نطاق وتعيدها. وداخليًا، يقوم بما يلي:

1. يحوّل كائنات النطاق إلى رسائل، عادةً بالتفويض إلى [مُخطِّط المراسلة](../مُخطِّط-المراسلة/).
2. يرسلها إلى القناة الصحيحة بالترويسات الصحيحة.
3. لتفاعلات الطلب والرد، يعيّن [معرّف الارتباط](../معرّف-الارتباط/)، ويضبط [عنوان الرد](../عنوان-الرد/)، وينتظر الرد المطابق، ويحوّله عائدًا إلى كائن نطاق.
4. يترجم إخفاقات المراسلة (انتهاءات المهل، وأخطاء الوسيط، وردود الأخطاء) إلى استثناءات ذات معنى في النطاق.

المشاركون:

- **واجهة البوابة**: طرق خاصة بالنطاق، معرّفة بمصطلحات يفهمها التطبيق. وتعريفها واجهةً (أو نوع TypeScript) يتيح لك تبديل التنفيذات.
- **تنفيذ المراسلة**: الصنف الذي ينفذ الواجهة باستخدام عميل المراسلة.
- **نظام المراسلة**: القنوات والوسيط خلفها.
- **شيفرة التطبيق**: تعتمد على الواجهة فقط.

تأتي البوابات بنكهتين. **البوابة المتزامنة** تعيد الرد إلى المستدعي، حاجبةً أو، في TypeScript، معيدةً وعدًا يُحل حين يصل الرد. و**البوابة اللاتزامنية** تعود فورًا بعد الإرسال وتسلّم الرد لاحقًا عبر استدعاء راجع، أو حدث، أو معالج منفصل. وتطمس وعود TypeScript هذا الخط، لكن التمييز لا يزال مهمًا للمهل ولما يحدث حين يكون المستدعي قد غادر قبل وصول الرد.

بوابة المراسلة الجانب الصادر المواجه للتطبيق من [نقطة نهاية الرسائل](../نقطة-نهاية-الرسائل/). وصورتها المرآوية [مُنشِّط الخدمة](../مُنشِّط-الخدمة/)، الذي يتلقى الرسائل ويستدعي طريقة خدمة عادية. وهي تخصيص لـ[البوابة](../البوابة/) لدى Fowler للمراسلة، وقريبة لـ[الواجهة](../الواجهة/): تبسّط نظامًا فرعيًا معقدًا. وتختلف عن [محوّل القناة](../محوّل-القناة/)، الذي يصل تطبيقًا لا يعرف شيئًا عن المراسلة (كثيرًا لا تستطيع تعديله) بقناة من الخارج، وعن [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/)، وهي نقطة دخول على مستوى الشبكة للعملاء الخارجيين.

## البنية

```mermaid
classDiagram
    class LoanApprovalService {
        +approve(application) Decision
    }
    class CreditBureauGateway {
        <<interface>>
        +getCreditScore(applicant) Promise~CreditScore~
    }
    class MessagingCreditBureauGateway {
        -bus MessageBus
        -pending Map
        +getCreditScore(applicant) Promise~CreditScore~
        -onReply(message)
    }
    class InMemoryCreditBureauGateway {
        +getCreditScore(applicant) Promise~CreditScore~
    }
    class MessageBus {
        <<interface>>
        +send(channel, message)
        +subscribe(channel, handler)
    }
    LoanApprovalService --> CreditBureauGateway
    CreditBureauGateway <|.. MessagingCreditBureauGateway
    CreditBureauGateway <|.. InMemoryCreditBureauGateway
    MessagingCreditBureauGateway --> MessageBus
```

لا تعرف خدمة اعتماد القروض إلا `CreditBureauGateway`. وفي الإنتاج تتلقى تنفيذ المراسلة، الذي يستخدم الحافلة ويحتفظ بجدول من الطلبات المعلقة مفهرس بمعرّف الارتباط. وفي الاختبارات تتلقى كعبًا في الذاكرة. ولا يستورد شيئًا متعلقًا بالوسيط إلا تنفيذ المراسلة.

## مثال

تبيّن شيفرة TypeScript أدناه بوابة طلب ورد متزامنة. تشترك مرة واحدة في قناة رد خاصة، وتطابق الردود بالطلبات المعلقة بمعرّف الارتباط، وتفرض مهلة حتى لا ينتظر المستدعون إلى الأبد.

```typescript
import { randomUUID } from "node:crypto";

// Messaging abstraction, implemented elsewhere for the actual broker.
export interface BusMessage {
  body: string;
  headers: Record<string, string>;
}
export interface MessageBus {
  send(channel: string, message: BusMessage): Promise<void>;
  subscribe(channel: string, handler: (message: BusMessage) => void): Promise<void>;
}

// Domain types and the gateway interface the application depends on.
export interface Applicant { applicantId: string; nationalId: string; dateOfBirth: string }
export interface CreditScore { score: number; band: "A" | "B" | "C" | "D"; retrievedAt: Date }

export class CreditBureauUnavailableError extends Error {}
export class ApplicantNotFoundError extends Error {}

export interface CreditBureauGateway {
  getCreditScore(applicant: Applicant): Promise<CreditScore>;
}

interface Pending {
  resolve: (score: CreditScore) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class MessagingCreditBureauGateway implements CreditBureauGateway {
  private readonly pending = new Map<string, Pending>();

  private constructor(
    private readonly bus: MessageBus,
    private readonly replyChannel: string,
    private readonly timeoutMs: number,
  ) {}

  static async create(bus: MessageBus, instanceId: string, timeoutMs = 5_000): Promise<MessagingCreditBureauGateway> {
    const gateway = new MessagingCreditBureauGateway(bus, `credit.score.replies.${instanceId}`, timeoutMs);
    await bus.subscribe(gateway.replyChannel, (m) => gateway.onReply(m));
    return gateway;
  }

  getCreditScore(applicant: Applicant): Promise<CreditScore> {
    const correlationId = randomUUID();
    return new Promise<CreditScore>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(correlationId);
        reject(new CreditBureauUnavailableError(`No credit score reply within ${this.timeoutMs} ms`));
      }, this.timeoutMs);
      this.pending.set(correlationId, { resolve, reject, timer });

      const request = {
        subject: { id: applicant.nationalId, dob: applicant.dateOfBirth },
        product: "consumer-loan",
      };
      this.bus
        .send("credit.score.requests", {
          body: JSON.stringify(request),
          headers: {
            "correlation-id": correlationId,
            "reply-to": this.replyChannel,
            "message-type": "CreditScoreRequest.v1",
          },
        })
        .catch((error: unknown) => {
          clearTimeout(timer);
          this.pending.delete(correlationId);
          reject(new CreditBureauUnavailableError(`Could not send request: ${String(error)}`));
        });
    });
  }

  private onReply(message: BusMessage): void {
    const correlationId = message.headers["correlation-id"];
    const entry = correlationId ? this.pending.get(correlationId) : undefined;
    if (!correlationId || !entry) return; // late or unknown reply; the caller already gave up
    clearTimeout(entry.timer);
    this.pending.delete(correlationId);

    const reply = JSON.parse(message.body) as
      | { status: "ok"; score: number; band: CreditScore["band"] }
      | { status: "not-found" }
      | { status: "error"; reason: string };

    if (reply.status === "ok") entry.resolve({ score: reply.score, band: reply.band, retrievedAt: new Date() });
    else if (reply.status === "not-found") entry.reject(new ApplicantNotFoundError("Bureau has no record"));
    else entry.reject(new CreditBureauUnavailableError(reply.reason));
  }
}
```

تُقرأ شيفرة العمل كشيفرة عمل:

```typescript
type Decision = { outcome: "approved" | "declined" | "manual-review"; reason: string };

export class LoanApprovalService {
  constructor(private readonly creditBureau: CreditBureauGateway) {}

  async approve(applicant: Applicant, amountCents: number): Promise<Decision> {
    try {
      const { band } = await this.creditBureau.getCreditScore(applicant);
      if (band === "A" || (band === "B" && amountCents <= 2_000_000)) return { outcome: "approved", reason: `band ${band}` };
      if (band === "D") return { outcome: "declined", reason: "band D" };
      return { outcome: "manual-review", reason: `band ${band}` };
    } catch (error) {
      if (error instanceof ApplicantNotFoundError) return { outcome: "manual-review", reason: "no credit file" };
      if (error instanceof CreditBureauUnavailableError) return { outcome: "manual-review", reason: "bureau unavailable" };
      throw error;
    }
  }
}

// In a unit test, no broker is needed.
const stubBureau: CreditBureauGateway = {
  getCreditScore: async () => ({ score: 780, band: "A", retrievedAt: new Date() }),
};
const decision = await new LoanApprovalService(stubBureau).approve(
  { applicantId: "a-1", nationalId: "123-45-6789", dateOfBirth: "1990-04-01" },
  1_500_000,
);
```

تحوّل البوابة النتائج على مستوى المراسلة إلى استثناءات نطاق. ولا ترى `LoanApprovalService` أبدًا معرّف ارتباط، أو اسم قناة، أو جسم JSON، وصيغة رسائل المكتب محصورة في صنف واحد. ويُتجاهل رد متأخر بعد انتهاء مهلة بدلًا من الانهيار، لأن المستدعي أُخبر مسبقًا أن المكتب غير متاح.

## متى تستخدمه

- حين تحتاج شيفرة التطبيق إرسال رسائل أو أداء طلب ورد عبر نظام مراسلة، وتريد منطق العمل خاليًا من الواجهات البرمجية للمراسلة.
- حين يُستخدم تفاعل المراسلة نفسه من عدة أماكن في الشيفرة.
- حين تريد اختبار منطق العمل وحدويًا بلا وسيط.
- حين قد تغيّر الوسيط، أو تخطيط القنوات، أو صيغة الرسائل دون تغيير شيفرة العمل.
- حين تريد تقديم واجهة برمجية تبدو متزامنة فوق تبادل طلب ورد لا تزامني، بمعالجة المهل في مكان واحد.

## متى لا تستخدمه

- حين يكون التطبيق نفسه خط معالجة من معالِجات الرسائل (موجّهات، ومرشحات، ومترجمات)، حيث الرسائل هي النطاق. فإخفاؤها يضيف لا مباشرة بلا فائدة.
- حين لا تستطيع تعديل التطبيق، أو ينبغي أن يبقى غير مدرك للمراسلة كليًا. فـ[محوّل القناة](../محوّل-القناة/) يصله من الخارج.
- حين تحتاج تلقي الرسائل واستدعاء منطق التطبيق. فتلك مهمة [مُنشِّط الخدمة](../مُنشِّط-الخدمة/)، النظير الداخل للبوابة.
- حين ستخفي البوابة التأخير وأنماط الإخفاق التي يجب أن يعالجها المستدعون. فإن احتاج المستدعون معرفة أن عملية لا تزامنية وقد تكتمل بعد ساعات، انمذج ذلك صراحة بدلًا من تنكيره استدعاء طريقة يعيد قيمة.
- حين يولّد إطار عمل البوابة مسبقًا من واجهة، كما يستطيع Spring Integration وApache Camel. فاستخدمه بدلًا من كتابة السباكة يدويًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تُقرأ شيفرة العمل منطقَ نطاق، خالية من سباكة المراسلة | طبقة إضافية للكتابة، والتسمية، والصيانة |
| تعيش شيفرة المراسلة في مكان واحد وتتغير في مكان واحد | قد تخفي واجهة استدعاء الطرق التأخير البعيد والإخفاق الجزئي |
| منطق العمل قابل للاختبار بكعب بسيط | تحتجز البوابات المتزامنة الموارد أثناء انتظار الردود |
| تبقى تغييرات الوسيط، والقنوات، والصيغ محلية | تعيش حالة الطلبات المعلقة في الذاكرة وتضيع عند إعادة التشغيل |
| تصبح أخطاء المراسلة استثناءات نطاق ذات معنى | البوابة التي تنمو لتغطي كل تفاعل تصبح كائن إله |

التوتر المحوري التغليف مقابل الصدق. البوابة قيّمة بالضبط لأنها تخفي تفاصيل المراسلة، وخطرة حين تخفي حقيقة أن الاستدعاء بعيد، ولا تزامني، وقابل للإخفاق. أبقِ الواجهة بشكل النطاق وأعد الوعود؛ واجعل أنماط الإخفاق جزءًا من الواجهة عبر أنواع أخطاء محددة؛ وأعطِ كل طريقة طلب ورد مهلة. الغاية إخفاء كيف تحدث المحادثة، لا أنها تحدث.

## ملاحظات التنفيذ

- **بوابة واحدة لكل متعاون.** جمّع الطرق بالخدمة البعيدة أو القدرة التي تتحدث إليها (`CreditBureauGateway`، `InventoryGateway`)، لا بوابة واحدة لكل المراسلة.
- **فوّض التحويل.** أبقِ الربط بين كائنات النطاق وأجسام الرسائل في [مُخطِّط المراسلة](../مُخطِّط-المراسلة/) حتى تركز البوابة على التبادل نفسه.
- **استخدم قناة رد خاصة لكل نسخة**، أو مشتركة باستهلاك انتقائي، وطابق الردود دائمًا بـ[معرّف الارتباط](../معرّف-الارتباط/).
- **خطط لإعادات التشغيل.** تختفي جداول الطلبات المعلقة في الذاكرة حين تموت عملية. فإن وجب ألا تضيع الردود، احفظ الطلب وعالج الردود بمعالج لا يعتمد على المستدعي الأصلي، بأسلوب [مدير العمليات](../مدير-العمليات/).
- **اجمعها مع أنماط المرونة.** [المهلة](../المهلة/) إلزامية للطلب والرد، و[قاطع الدائرة](../قاطع-الدائرة/) حول طريقة البوابة يمنع مكتبًا ميتًا من ربط المستدعين.
- **ينبغي أن تعيد طرق الإرسال دون انتظار** مع ذلك وعدًا يستقر حين يقبل الوسيط الرسالة، حتى يعرف المستدعون هل نجح الإرسال.
- **اختبر البوابة نفسها** مقابل حافلة في الذاكرة تستطيع تسليم الردود متأخرة، أو خارج الترتيب، أو عدم تسليمها أصلًا.

## استخدامات معروفة

- تولّد بوابة المراسلة في Spring Integration وكيلًا من واجهة Java؛ فتصبح استدعاءات الطرق رسائل على قنوات مهيأة، بقنوات رد ومهل اختيارية.
- يدعم Apache Camel نمط بوابة المراسلة عبر تكامل الحبوب (bean integration) والوكلاء التي تحوّل استدعاءات الواجهة إلى استدعاءات مسارات.
- تكتب فرق كثيرة أصناف بوابات يدويًا حول عملاء RabbitMQ، أو Apache Kafka، أو Amazon SQS، أو Azure Service Bus، كما في المثال أعلاه، كثيرًا جزءًا من معمارية سداسية (المنافذ والمحوّلات) حيث واجهة البوابة منفذ.

## أنماط ذات صلة

- [البوابة](../البوابة/): نمط Fowler العام لتغليف الوصول إلى نظام خارجي؛ وبوابة المراسلة شكله الخاص بالمراسلة.
- [مُخطِّط المراسلة](../مُخطِّط-المراسلة/): يحوّل كائنات النطاق إلى رسائل ومنها؛ وتفوّض البوابات عادةً إلى واحد.
- [مُنشِّط الخدمة](../مُنشِّط-الخدمة/): النظير الداخل الذي يتلقى الرسائل ويستدعي خدمات التطبيق.
- [الطلب والرد](../الطلب-والرد/): تبادل الرسائل الذي تخفيه البوابة المتزامنة.
- [معرّف الارتباط](../معرّف-الارتباط/): كيف تطابق البوابة الردود بالطلبات.
- [محوّل القناة](../محوّل-القناة/): يصل تطبيقًا بالمراسلة من الخارج، دون علم التطبيق.
- [نقطة نهاية الرسائل](../نقطة-نهاية-الرسائل/): المفهوم العام لاتصال تطبيق بقناة؛ والبوابة نوع من نقاط النهاية.
- [الواجهة](../الواجهة/): النمط الكائني لتبسيط نظام فرعي؛ والبوابة واجهة فوق الواجهة البرمجية للمراسلة.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. يقدّم الفصل 10، «Messaging Endpoints»، بوابة المراسلة.
- Gregor Hohpe وBobby Woolf، «Messaging Gateway»، موقع Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessagingGateway.html>
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002، «Gateway». <https://martinfowler.com/eaaCatalog/gateway.html>
- توثيق مرجع Spring Integration، «Messaging Gateways». <https://docs.spring.io/spring-integration/reference/gateway.html>
- توثيق Apache Camel، «Messaging Gateway». <https://camel.apache.org/components/latest/eips/messaging-gateway.html>
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. نمط الواجهة.
- Alistair Cockburn، «Hexagonal Architecture»، 2005. <https://alistair.cockburn.us/hexagonal-architecture/>
- ويكيبيديا، «Facade pattern». <https://en.wikipedia.org/wiki/Facade_pattern>
