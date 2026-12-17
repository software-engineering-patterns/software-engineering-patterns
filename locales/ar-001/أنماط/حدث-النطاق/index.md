---
title: حدث النطاق
slug: حدث-النطاق
category: domain-driven-design
kind: pattern
summary: سجل غير قابل للتعديل لشيء حدث في النطاق يهتم به خبراء النطاق، مسمى بصيغة الماضي ويطلقه النموذج حتى تتفاعل أجزاء أخرى من النظام.
aliases:
  - حدث النطاق
  - حدث العمل
  - Domain Event
  - Business Event
tags:
  - domain-driven-design
  - events
  - eventual-consistency
  - decoupling
related:
  - التجميعة
  - خدمة-التطبيق
  - صندوق-الصادر-المعاملاتي
  - مصادر-الأحداث
  - رسالة-الحدث
  - نقل-الحالة-المحمولة-بالأحداث
  - السياق-المحدود
  - المستقبِل-متساوي-القوى
---
# حدث النطاق

## ملخص

يلتقط حدث النطاق حقيقة يهتم بها العمل، مثل «دُفعت الفاتورة» أو «تأخرت الشحنة»، كائنًا في النموذج. تطلق التجميعة التي أجرت التغيير الحدث؛ وتتفاعل معه معالجات في مكان آخر، داخل السياق المحدود نفسه أو، بعد الترجمة، في سياقات أخرى. وتحوّل الأحداث الآثار الجانبية الخفية إلى أجزاء صريحة مسماة من اللغة المشتركة.

## أسماء أخرى

حدث العمل (Business Event). وداخل عملية واحدة تُسمى الآلية أحيانًا «إرسال أحداث النطاق»؛ وبمجرد أن يعبر حدث سياقًا محدودًا يُسمى عادةً حدث تكامل.

## الغرض

جعل الأشياء المهمة التي تحدث في نطاق صريحة ومن الدرجة الأولى، حتى يستطيع النموذج قول «حدث هذا» دون معرفة من يحتاج سماعه، وحتى يمكن إضافة التفاعلات مع تغيير، أو إزالتها، أو تأجيلها دون مس الكود الذي أجرى التغيير.

## المشكلة

يملك فريق فوترة تجميعة `Invoice`. حين تصل آخر دفعة، يجب أن تتبعها عدة أشياء: ينبغي أن تتوقف تذكيرات الدفع، وأن يُرفع تعليق ائتمان العميل، وأن يحرر المستودع شحنة محتجزة، وتريد المحاسبة قيدًا في الدفتر. يضع الإصدار الأول كل ذلك داخل `Invoice.recordPayment`، أو داخل الخدمة التي تستدعيها. وتعتمد الدالة الآن على مجدول التذكيرات، ونظام الائتمان، وعميل المستودع، والدفتر. ويعني كل تفاعل جديد تحرير كود الدفع. وتحتاج اختبارات «سجّل دفعة» أربعة بدائل. ولأن كل شيء يحدث في معاملة واحدة، يحمل استدعاء مستودع بطيء قفل قاعدة بيانات على الفاتورة.

والأسوأ، تضيع محادثة العمل. يتحدث أهل المالية عن «حين تُدفع فاتورة» لحظةً تطلق أشياء. وليس في الكود مثل تلك اللحظة؛ بل فيه مقارنة رقمية مدفونة في منتصف دالة، تتبعها قائمة استدعاءات.

## السياق والقوى المؤثرة

- **يتحدث الخبراء بالأحداث.** «حين يُشحن طلب»، و«بمجرد أن تنقضي الوثيقة»، و«بعد اعتماد المطالبة». والأحداث كثيرًا أوضح جزء من اللغة المشتركة، كما تُظهر ممارسات مثل [عصف الأحداث](../عصف-الأحداث/).
- **ينبغي أن تبقى التجميعات صغيرة ومركزة.** تحمي التجميعة ثوابتها الخاصة؛ وينبغي ألا تنسق تجميعات أو أنظمة أخرى.
- **يجب أن تكون بعض التفاعلات متسقة، ومعظمها يكفيه النهائي.** قد يتأخر إيقاف التذكيرات بضع ثوانٍ. وقليل من الأشياء يحتاج حقًا الإيداع في معاملة الدفع نفسها. و[الاتساق النهائي](https://en.wikipedia.org/wiki/Eventual_consistency) بين التجميعات مقبول عادةً وأرخص بكثير.
- **تحتاج سياقات محدودة أخرى أن تعرف.** يعيش الشحن والمحاسبة في مكان آخر، بنماذجهما وجداول إصدارهما الخاصة.
- **قد تضيع الرسائل أو تتكرر.** بمجرد أن تغادر الأحداث العملية، تواجه مشكلات الأنظمة الموزعة المعتادة.
- **للإحالة غير المباشرة كلفة.** يجعل كل حدث تدفق التحكم أصعب تتبعًا في مصحح الأخطاء.

## الحل

نمذج كل وقوع مهم كائنَ حدث غير قابل للتعديل باسم بصيغة الماضي من اللغة المشتركة، وطابع زمني، وهوية التجميعة التي أطلقته، والبيانات التي يحتاجها القارئ لفهم ما حدث. وتسجّل التجميعة الأحداث جزءًا من تغيرات حالتها. وبعد تخزين التغيير، ترسل طبقة التطبيق الأحداث إلى المعالجات.

المشاركون:

- **حدث النطاق**: قيمة صغيرة غير قابلة للتعديل، مسماة حقيقةً (`InvoicePaid`، لا `PayInvoice`). ويحمل معرّفًا حتى تكشف المعالجات التكرارات.
- **التجميعة المطلِقة**: [التجميعة](../التجميعة/) التي يشكّل تغيّر حالتها الحدث. وتقرر متى يحدث الحدث؛ وذلك القرار قاعدة عمل.
- **الجامع**: المكان الذي تنتظر فيه الأحداث حتى تُرسل، عادةً قائمة على التجميعة تفرغها [خدمة التطبيق](../خدمة-التطبيق/).
- **المُرسِل**: آلية [نشر واشتراك](https://en.wikipedia.org/wiki/Publish%E2%80%93subscribe_pattern) داخل العملية توجّه كل حدث إلى معالجاته.
- **المعالجات**: كود يتفاعل، عادةً بتشغيل حالة استخدام أخرى على تجميعة أخرى، أو بترجمة الحدث للعالم الخارجي.
- **صندوق الصادر والمترجم** (للتسليم عبر السياقات): مخزن يحفظ الرسائل الصادرة في معاملة التجميعة نفسها، زائد تعيين من أحداث النطاق الداخلية إلى رسائل تكامل مستقرة ذات إصدارات.

أحداث النطاق نمط نمذجة أولًا ونمط مراسلة ثانيًا. فعمل النمذجة (إيجاد الأحداث التي يهتم بها الخبراء وتسميتها جيدًا) يقدم قيمة حتى إن عمل كل معالج متزامنًا في العملية نفسها.

## البنية

```mermaid
sequenceDiagram
    participant AS as Application service
    participant Inv as Invoice aggregate
    participant DB as Database (aggregate + outbox)
    participant D as Dispatcher
    participant H as Local handler
    participant Relay as Outbox relay
    AS->>Inv: recordPayment(amount)
    Inv-->>Inv: record PaymentRecorded, InvoicePaid
    AS->>Inv: pullEvents()
    AS->>DB: save invoice, append integration events (one transaction)
    AS->>D: dispatch(events)
    D->>H: InvoicePaid
    Relay->>DB: read unpublished messages
    Relay-->>Relay: publish to broker for other contexts
```

تستدعي خدمة التطبيق التجميعة، التي تسجّل الأحداث مع تغيّر حالتها. وتجمع الخدمة تلك الأحداث، وتحفظ التجميعة مع أي رسائل تكامل صادرة، وترسل أحداث النطاق إلى المعالجات المحلية. وتمرر عملية ترحيل منفصلة صفوف صندوق الصادر إلى وسيط رسائل، حيث تستهلكها سياقات محدودة أخرى.

## مثال

سياق فوترة. تطلق `Invoice` الحدث `PaymentRecorded` لكل دفعة و`InvoicePaid` حين يصل الرصيد إلى صفر. وتقرير أن فاتورة مدفوعة عمل التجميعة؛ والتفاعل معه ليس كذلك.

```typescript
// ---- Domain events: immutable, past tense, self-describing ----
interface EventBase {
  readonly eventId: string;
  readonly occurredAt: Date;
  readonly invoiceId: string;
}
export interface PaymentRecorded extends EventBase {
  readonly type: "PaymentRecorded";
  readonly amountCents: number;
}
export interface InvoicePaid extends EventBase {
  readonly type: "InvoicePaid";
  readonly customerId: string;
  readonly totalCents: number;
}
export type InvoiceEvent = PaymentRecorded | InvoicePaid;

// ---- Aggregate: decides when events happen ----
export class Invoice {
  private pending: InvoiceEvent[] = [];

  constructor(
    readonly id: string,
    readonly customerId: string,
    readonly totalCents: number,
    private paidCents = 0,
  ) {}

  get isPaid(): boolean {
    return this.paidCents >= this.totalCents;
  }

  recordPayment(amountCents: number, now: Date): void {
    if (!Number.isInteger(amountCents) || amountCents <= 0) throw new Error("Payment must be a positive amount");
    if (this.isPaid) throw new Error(`Invoice ${this.id} is already paid`);

    this.paidCents += amountCents;
    this.pending.push({ type: "PaymentRecorded", eventId: crypto.randomUUID(), occurredAt: now, invoiceId: this.id, amountCents });

    if (this.isPaid) {
      this.pending.push({
        type: "InvoicePaid", eventId: crypto.randomUUID(), occurredAt: now,
        invoiceId: this.id, customerId: this.customerId, totalCents: this.totalCents,
      });
    }
  }

  pullEvents(): InvoiceEvent[] {
    const raised = this.pending;
    this.pending = [];
    return raised;
  }
}
```

يوجّه مُرسِل صغير ذو أنواع كل حدث إلى المعالجات المسجلة لنوعه. ويعطي المساعد `Extract` كل معالج نوع الحدث الدقيق الذي طلبه.

```typescript
type EventOfType<K extends InvoiceEvent["type"]> = Extract<InvoiceEvent, { type: K }>;
type AnyHandler = (event: InvoiceEvent) => Promise<void>;

export class DomainEventDispatcher {
  private readonly handlers = new Map<InvoiceEvent["type"], AnyHandler[]>();

  on<K extends InvoiceEvent["type"]>(type: K, handler: (event: EventOfType<K>) => Promise<void>): void {
    const list = this.handlers.get(type) ?? [];
    list.push((event) => handler(event as EventOfType<K>));
    this.handlers.set(type, list);
  }

  async dispatch(events: readonly InvoiceEvent[]): Promise<void> {
    for (const event of events) {
      for (const handler of this.handlers.get(event.type) ?? []) await handler(event);
    }
  }
}
```

تحفظ خدمة التطبيق الفاتورة، وتكتب رسالة تكامل مترجمة إلى صندوق الصادر في المعاملة نفسها، ثم ترسل أحداث النطاق إلى المعالجات المحلية. ولا يُنشر خارج السياق إلا `InvoicePaid`؛ ويبقى `PaymentRecorded` داخليًا.

```typescript
export interface IntegrationMessage {
  id: string;
  type: string;
  schemaVersion: number;
  occurredAt: string;
  payload: Record<string, unknown>;
}

interface InvoiceRepository { get(id: string): Promise<Invoice>; save(invoice: Invoice): Promise<void> }
interface Outbox { append(messages: readonly IntegrationMessage[]): Promise<void> }
interface TransactionRunner { inTransaction<T>(work: () => Promise<T>): Promise<T> }

// The published contract is separate from the internal event shape.
function toIntegrationMessage(event: InvoicePaid): IntegrationMessage {
  return {
    id: event.eventId,
    type: "billing.invoice-paid",
    schemaVersion: 1,
    occurredAt: event.occurredAt.toISOString(),
    payload: { invoiceId: event.invoiceId, customerId: event.customerId, amountCents: event.totalCents },
  };
}

export class PaymentsService {
  constructor(
    private readonly invoices: InvoiceRepository,
    private readonly outbox: Outbox,
    private readonly tx: TransactionRunner,
    private readonly dispatcher: DomainEventDispatcher,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async recordPayment(invoiceId: string, amountCents: number): Promise<void> {
    const events = await this.tx.inTransaction(async () => {
      const invoice = await this.invoices.get(invoiceId);
      invoice.recordPayment(amountCents, this.now());
      const raised = invoice.pullEvents();
      await this.invoices.save(invoice);
      const outgoing = raised.filter((e): e is InvoicePaid => e.type === "InvoicePaid").map(toIntegrationMessage);
      await this.outbox.append(outgoing);
      return raised;
    });
    await this.dispatcher.dispatch(events);
  }
}

// ---- Wiring: reactions are added without touching Invoice ----
interface ReminderSchedule { cancelFor(invoiceId: string): Promise<void> }
declare const reminders: ReminderSchedule;
declare const invoices: InvoiceRepository;
declare const outbox: Outbox;
declare const tx: TransactionRunner;

const dispatcher = new DomainEventDispatcher();
dispatcher.on("InvoicePaid", async (event) => {
  await reminders.cancelFor(event.invoiceId); // idempotent: canceling twice is fine
});
dispatcher.on("PaymentRecorded", async (event) => {
  console.info(`payment of ${event.amountCents} cents on ${event.invoiceId}`);
});

const payments = new PaymentsService(invoices, outbox, tx, dispatcher);
await payments.recordPayment("inv-2026-0042", 12_500);
```

خياران تصميميان مرئيان. أولًا، تعمل المعالجات المحلية بعد الإيداع، فلا يُتراجع عن الدفعة أبدًا لأن خدمة تذكير تعثرت؛ وإن انهارت العملية بين الإيداع والإرسال، يُلغى التذكير متأخرًا أو بمسح دوري، وهو ما يقبله هذا العمل. ثانيًا، يمر كل ما يعتمد عليه سياق آخر عبر صندوق الصادر، فلا يمكن أن يضيع حتى إن ماتت العملية.

## متى تستخدمه

- حين يصف خبراء النطاق العمل بدلالة أشياء تحدث، وتطلق تلك اللحظات عملًا إضافيًا.
- حين ينبغي أن يسبب تغيير في تجميعة تغييرات في تجميعات أخرى، ويكون الاتساق النهائي بينها مقبولًا.
- حين تحتاج سياقات محدودة أو خدمات أخرى معرفة التغييرات دون أن يستدعيها المصدر مباشرة.
- حين تريد سجلًا ملائمًا للتدقيق لما حدث ومتى، بمصطلحات العمل.
- حين تُضاف تفاعلات جديدة مع أحداث موجودة كثيرًا، وتريد إضافتها دون تحرير الكود الذي يطلق الحدث.

## متى لا تستخدمه

- للتطبيقات البسيطة حيث يكون استدعاء دالة مباشر واضحًا ولا يهتم أحد آخر بالتغيير. فالحدث بمعالج واحد بالضبط يجب أن يعمل متزامنًا استدعاء دالة غير مباشر.
- حين يجب أن يكون التفاعل ذريًا مع التغيير ويعيش في التجميعة نفسها. ضعه في دالة التجميعة بدلًا من ذلك.
- أمرًا متنكرًا. فـ«SendWelcomeEmail» المصاغ «WelcomeEmailRequested» لا يزال أمرًا؛ نمذجه أمرًا.
- حين لا يستطيع فريقك بعد تشغيل البنية التحتية للتسليم الموثوق عبر العمليات (ترحيل صندوق الصادر، والوسيط، والمستهلكون غير المتأثرين بالتكرار). ابدأ بأحداث داخل العملية.
- للتغييرات التقنية عالية التكرار (تحديث ذاكرة مؤقتة، أو تحديث صف) التي لا معنى عمل لها. فتلك إشعارات بنية تحتية، لا أحداث نطاق.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تجعل لحظات العمل صريحة في الكود والمحادثة | يصبح تدفق التحكم أصعب تتبعًا وتصحيحًا |
| تفصل مصدر التغيير عن تفاعلاته | يجب معالجة الترتيب، والتكرار، والضياع بمجرد مغادرة الأحداث العملية |
| تبقي التجميعات صغيرة والمعاملات قصيرة | يربك الاتساق النهائي المستخدمين والمطورين الذين يتوقعون آثارًا فورية |
| تمكّن التكامل بين السياقات المحدودة دون استدعاءات مباشرة | تصبح مخططات الأحداث عقودًا صعبة التغيير |
| تدعم مسارات التدقيق، والتحليلات، و[مصادر الأحداث](../مصادر-الأحداث/) لاحقًا | يسهل الإفراط في إنتاج أحداث لا يستخدمها أحد |

التوتر المحوري بين الفصل وقابلية التتبع. كل حدث تضيفه يرخي الصلة بين السبب والنتيجة، وهذا بالضبط ما يجعل النظام سهل التوسعة، وبالضبط ما يجعل الإجابة عن «لماذا حدث هذا؟» في الثالثة صباحًا صعبة. حافظ على التوازن بقصر الأحداث على الحقائق التي يعرفها الخبراء، وإبقاء تسجيل المعالجات في مكان مرئي واحد، ونشر معرّف ارتباط من الطلب المطلِق عبر كل حدث ومعالج حتى تبقى الآثار متصلة.

## ملاحظات التنفيذ

- **حدث النطاق مقابل حدث التكامل.** أحداث النطاق داخلية لـ[السياق المحدود](../السياق-المحدود/) وقد تتغير مع النموذج. وأحداث التكامل، المرسلة [رسالة الحدث](../رسالة-الحدث/) على وسيط، عقد عام. ترجم بينهما صراحة، كما يفعل المثال، بدلًا من نشر أصنافك الداخلية.
- **حدث النطاق مقابل مصادر الأحداث.** مع [مصادر الأحداث](../مصادر-الأحداث/)، الأحداث هي سجل النظام وتُشتق حالة التجميعة منها. ويمكنك استخدام أحداث النطاق دون مصادر الأحداث؛ ومعظم الأنظمة تفعل.
- **أحداث رقيقة أو سمينة.** يحمل الحدث الرقيق المعرّفات ويترك المستهلكين يستدعون عائدين للتفاصيل. ويحمل الحدث السمين الحالة التي يحتاجها المستهلكون، وهذا [نقل الحالة المحمولة بالأحداث](../نقل-الحالة-المحمولة-بالأحداث/). وتقلل الأحداث السمينة الاقتران وقت التشغيل وتزيد الاقتران بالمخطط.
- **متى ترسل.** الإرسال قبل الإيداع يتيح للمعالجات الانضمام إلى المعاملة نفسها، وهذا بسيط لكنه يقرن التجميعات ويطيل الأقفال. والإرسال بعد الإيداع أكثر أمانًا للمصدر لكنه قد يضيّع تفاعلات عند انهيار. ويسد [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/) تلك الفجوة لكل ما يهم.
- **معالجات غير متأثرة بالتكرار.** التسليم عبر العمليات مرة واحدة على الأقل. استخدم معرّف الحدث لجعل المستهلكين [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/).
- **سمِّ الأحداث بصيغة الماضي، من النطاق.** `InvoicePaid` حقيقة. و`InvoiceUpdated` لا يقول شيئًا؛ و`InvoiceStatusChangedToPaid` يسرّب التنفيذ.
- **الإرسال الساكن فخ.** استخدمت مقالات Udi Dahan المبكرة «Domain Events» استدعاء `DomainEvents.Raise` ساكنًا من داخل الكيانات. والإجماع اللاحق، المنعكس في إرشادات Microsoft، أن تُجمع الأحداث على التجميعة وتُرسل من طبقة التطبيق، وهذا أسهل اختبارًا واستدلالًا.
- **أصدر من اليوم الأول.** ضع إصدار مخطط على كل رسالة تكامل واتبع تغييرات إضافية متوافقة مع الإصدارات السابقة.

## استخدامات معروفة

- يدعم Spring Data أحداث النطاق عبر الوسم `@DomainEvents` والصنف الأساسي `AbstractAggregateRoot`، ناشرًا الأحداث حين تُحفظ تجميعة عبر مستودع.
- يطلق تطبيق Microsoft المرجعي eShopOnContainers أحداث النطاق على التجميعات ويرسلها عبر MediatR قبل الحفظ، كما هو موثق في دليل معمارية الخدمات المصغرة في .NET.
- يبني Axon Framework لـJava نموذجه البرمجي حول أحداث تطبقها التجميعات وتعالجها معالجات الأحداث.

## أنماط ذات صلة

- [التجميعة](../التجميعة/): تطلق أحداث النطاق حين تتغير حالتها بطريقة ذات معنى.
- [خدمة التطبيق](../خدمة-التطبيق/): تجمع الأحداث بعد حالة الاستخدام وترسلها أو تخزّنها.
- [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/): يجعل نشر الأحداث إلى خدمات أخرى موثوقًا.
- [مصادر الأحداث](../مصادر-الأحداث/): تخزّن تدفق الأحداث مصدرًا للحقيقة لا أثرًا جانبيًا.
- [رسالة الحدث](../رسالة-الحدث/): نمط المراسلة المستخدم لحمل أحداث التكامل بين السياقات.
- [نقل الحالة المحمولة بالأحداث](../نقل-الحالة-المحمولة-بالأحداث/): أسلوب حدث يحمل بيانات كافية لتجنب استدعاء المستهلكين عائدين.
- [السياق المحدود](../السياق-المحدود/): الحد الذي يفصل أحداث النطاق الداخلية عن أحداث التكامل المنشورة.
- [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/): كيف يتعامل المستهلكون مع عمليات التسليم المكررة.
- [المراقب](../المراقب/): النمط الكائني داخل العملية الذي يشبهه المُرسِل.

## المراجع وقراءات إضافية

- Eric Evans، *Domain-Driven Design Reference: Definitions and Pattern Summaries*، Dog Ear Publishing، 2015. يضيف أحداث النطاق إلى أنماط الكتاب الأصلي. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon، *Implementing Domain-Driven Design*، Addison-Wesley، 2013، الفصل 8، «Domain Events». <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Martin Fowler، «Domain Event»، martinfowler.com، 2005. <https://martinfowler.com/eaaDev/DomainEvent.html>
- Martin Fowler، «What do you mean by 'Event-Driven'?»، martinfowler.com، 2017. <https://martinfowler.com/articles/201701-event-driven.html>
- Microsoft، «Domain events: Design and implementation»، .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/domain-events-design-implementation>
- Chris Richardson، «Pattern: Domain event»، microservices.io. <https://microservices.io/patterns/data/domain-event.html>
- Udi Dahan، «Domain Events - Salvation»، udidahan.com، 2009. <https://udidahan.com/2009/06/14/domain-events-salvation/>
- Mathias Verraes، «Domain Events»، verraes.net، 2014. <https://verraes.net/2014/11/domain-events/>
- Harry Percival وBob Gregory، *Architecture Patterns with Python*، O'Reilly، 2020، الفصل 8، «Events and the Message Bus». <https://www.cosmicpython.com/book/chapter_08_events_and_message_bus.html>
- مرجع Spring Data Commons، «Publishing Events from Aggregate Roots». <https://docs.spring.io/spring-data/commons/reference/repositories/core-domain-events.html>
