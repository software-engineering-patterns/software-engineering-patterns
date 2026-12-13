---
title: مدير العمليات
slug: مدير-العمليات
category: enterprise-integration
kind: pattern
summary: نسّق عملية متعددة الخطوات موجهة بالرسائل من مكوّن واحد ذي حالة يتلقى كل نتيجة وسيطة ويقرر أي رسالة يرسل تاليًا.
aliases:
  - مدير العمليات
  - منسّق العمليات
  - منسّق تدفق العمل
  - Process Manager
  - Process coordinator
  - Workflow coordinator
tags:
  - messaging
  - workflow
  - orchestration
  - integration
  - state-machine
related:
  - قسيمة-التوجيه
  - الملحمة
  - التنسيق-المركزي
  - تصميم-الرقصات
  - معرّف-الارتباط
  - المُجمِّع
  - الوسيط
  - مخزن-الرسائل
---
# مدير العمليات

## ملخص

مدير العمليات مكوّن يشغّل عملية عمل مكونة من عدة تبادلات رسائل. يحتفظ بسجل حالة واحد لكل نسخة عملية جارية، ويتلقى كل رد وحدث ينتمي إلى تلك النسخة، ويقرر من الحالة الحالية والرسالة الجديدة ما يرسل تاليًا. وتبقى الخطوات خدمات بسيطة؛ ويحمل مدير العمليات التدفق.

## أسماء أخرى

منسّق العمليات، ومنسّق تدفق العمل. وفي أوساط التصميم الموجه بالنطاق وCQRS تُسمّى الفكرة نفسها كثيرًا «ملحمة» (saga)، وهي تتداخل مع نمط [الملحمة](../الملحمة/) للمعاملات الموزعة، لكنها ليست مثله.

## الغرض

توجيه رسالة عبر عدة خطوات معالجة حين لا تكون الخطوات معروفة وقت التصميم وليست تسلسلية صارمة: حين تعتمد الخطوة التالية على نتائج وسيطة، وحين تعمل الخطوات بالتوازي، وحين يجب أن تنتظر العملية، أو تنتهي مهلتها، أو تعوّض.

## المشكلة

تأمّل تنفيذ الطلبات في متجر إلكتروني. حين يوضع طلب:

1. يجب أن تحجز خدمة المخزون المخزون، ويجب أن تفوّض خدمة الدفع البطاقة. ويمكن أن يعمل هذان في الوقت نفسه.
2. إن نجح كلاهما، تحجز خدمة الشحن ناقلًا.
3. إن رُفض الدفع، يجب تحرير حجز المخزون وإخبار العميل.
4. إن نقص المخزون، قد يُقسم الطلب: اشحن المتاح الآن، وأجّل الباقي، والتقط الدفعة فقط لما يُشحن.
5. إن لم تجب خدمة الدفع خلال 15 دقيقة، يذهب الطلب إلى طابور مراجعة يدوية.

لا تستطيع [قسيمة التوجيه](../قسيمة-التوجيه/) التعبير عن هذا، لأنها تخطط المسار كاملًا في البداية والخطوات من 3 إلى 5 تعتمد على نتائج لا توجد بعد. وتستطيع ترك الخدمات تتفاعل مع أحداث بعضها (ينشر المخزون «محجوز»، ويستمع الدفع ويفوّض، ويستمع الشحن لـ«مفوّض»)، لكن قواعد العملية حينها ملطخة عبر أربع قواعد شيفرة. اسأل «ماذا يحدث حين تنتهي مهلة الدفع بعد حجز المخزون؟» فلا يستطيع أحد الإشارة إلى الإجابة.

للعملية قواعدها الخاصة، وتحتاج مأوى.

## السياق والقوى المؤثرة

- **تعتمد الخطوة التالية على ما حدث للتو.** تقود النتائج الوسيطة الفروع، وإعادات المحاولة، والمسارات البديلة.
- **تعمل بعض الخطوات بالتوازي ويجب ضمها.** ينتظر الشحن الحجز والتفويض كليهما.
- **تستغرق العمليات وقتًا.** قد تمر دقائق، أو أيام، أو أسابيع بين الخطوات، ويجب أن تنجو العملية من إعادات التشغيل وعمليات النشر.
- **تصل الرسائل خارج الترتيب وأكثر من مرة.** يجب أن يعالج المنسّق التكرارات والردود المتأخرة.
- **ينبغي أن تبقى الخدمات جاهلة بالتدفق.** تفوّض خدمة الدفع المدفوعات؛ وينبغي ألا تعرف أن الشحن يأتي تاليًا.
- **المنسّق المركزي تبعية.** يجب أن يكون متاحًا، وقابلًا للتوسع، وصحيحًا، وقد ينمو إلى كائن إله إن هبطت كل قاعدة فيه.

## الحل

أدخل مدير عمليات يقع في محور التدفق. تنشئ رسالة مُطلِقة (هنا `OrderPlaced`) نسخة عملية جديدة بسجل حالتها. ويرسل مدير العمليات رسائل أوامر إلى الخدمات ويطلب منها الرد على قناة دخله. ويحمل كل رد [معرّف الارتباط](../معرّف-الارتباط/) حتى يستطيع مدير العمليات تحميل النسخة الصحيحة. ولكل رسالة واردة يحمّل الحالة، ويطبّق قواعد العملية، ويحفظ الحالة الجديدة، ويرسل الأوامر التالية.

المشاركون:

- **الرسالة المُطلِقة**: تبدأ نسخة عملية جديدة.
- **مدير العمليات**: منطق المعالجة عديم الحالة إضافة إلى قواعد التوجيه. وكثيرًا ما يُنمذج [آلة حالات منتهية](https://en.wikipedia.org/wiki/Finite-state_machine).
- **حالة نسخة العملية**: سجل دائم واحد لكل عملية جارية، مفهرس بمعرّف الارتباط، يحمل الحالة الحالية وأي بيانات تحتاجها الخطوات المتبقية.
- **خطوات المعالجة**: الخدمات التي تؤدي العمل الفعلي، لكلٍّ قناة طلب وقناة رد.
- **المؤقتات**: رسائل مجدولة توقظ مدير العمليات حين لا يصل رد متوقع في الوقت.

مدير العمليات الشكل المراسلي لـ[التنسيق المركزي](../التنسيق-المركزي/). ونظيره [تصميم الرقصات](../تصميم-الرقصات/)، حيث لا محور وتتفاعل كل خدمة مع الأحداث. وهو أيضًا الطريقة المعتادة لتنفيذ [الملحمة](../الملحمة/) منسقة: تصف الملحمة كيف تُبقي البيانات متسقة عبر الخدمات بإجراءات تعويضية، ومدير العمليات المكوّن الذي يقود تلك الإجراءات. و[المُجمِّع](../المُجمِّع/) ذو حالة وموجه بالارتباط أيضًا، لكنه يجمع الرسائل المترابطة في واحدة فقط؛ أما مدير العمليات فيقرر ما يحدث تاليًا.

## البنية

```mermaid
sequenceDiagram
    participant Shop as Order service
    participant PM as Fulfillment process manager
    participant Store as Process state store
    participant Inv as Inventory
    participant Pay as Payments
    participant Ship as Shipping
    Shop->>PM: OrderPlaced(orderId)
    PM->>Store: create instance (Started)
    PM->>Inv: ReserveStock(orderId)
    PM->>Pay: AuthorizePayment(orderId)
    Inv-->>PM: StockReserved(orderId)
    PM->>Store: save (Reserved, awaiting payment)
    Pay-->>PM: PaymentAuthorized(orderId)
    PM->>Store: save (ReadyToShip)
    PM->>Ship: BookShipment(orderId)
    Ship-->>PM: ShipmentBooked(orderId)
    PM->>Store: save (Completed)
```

كل سهم داخل إلى مدير العمليات رد مربوط بمعرّف الطلب. وبعد كل رد يحمّل مدير العمليات النسخة، ويقرر، ويحفظ، ويرسل. ولا تتحدث الخدمات مع بعضها أبدًا. ولو وصل `PaymentDeclined` بدلًا من ذلك، لأرسل مدير العمليات `ReleaseStock` إلى المخزون و`NotifyCustomer` إلى خدمة الإشعارات.

## مثال

جوهر مدير العمليات الجيد دالة قرار نقية: بالحالة الحالية ورسالة واحدة، أعد الحالة الجديدة والأوامر المطلوب إرسالها. وإبقاؤها نقية يجعل القواعد سهلة القراءة والاختبار. ويتعامل المعالج المحيط مع التحميل، والحفظ، والإرسال.

```typescript
type FulfillmentEvent =
  | { type: "OrderPlaced"; orderId: string; amountCents: number; skus: string[] }
  | { type: "StockReserved"; orderId: string }
  | { type: "StockUnavailable"; orderId: string; missingSkus: string[] }
  | { type: "PaymentAuthorized"; orderId: string; authorizationId: string }
  | { type: "PaymentDeclined"; orderId: string; reason: string }
  | { type: "PaymentTimedOut"; orderId: string }
  | { type: "ShipmentBooked"; orderId: string; trackingNumber: string };

type Command =
  | { to: "inventory"; type: "ReserveStock" | "ReleaseStock"; orderId: string; skus: string[] }
  | { to: "payments"; type: "AuthorizePayment"; orderId: string; amountCents: number }
  | { to: "payments"; type: "VoidAuthorization"; orderId: string; authorizationId: string }
  | { to: "shipping"; type: "BookShipment"; orderId: string }
  | { to: "notifications"; type: "NotifyCustomer"; orderId: string; template: string }
  | { to: "review"; type: "OpenManualReview"; orderId: string; reason: string }
  | { to: "timer"; type: "ScheduleTimeout"; orderId: string; event: "PaymentTimedOut"; afterMs: number };

type Status = "Started" | "ReadyToShip" | "Shipping" | "Completed" | "Canceled" | "InReview";

interface FulfillmentState {
  orderId: string;
  status: Status;
  skus: string[];
  stockReserved: boolean;
  authorizationId?: string;
  version: number;
}

interface Decision { state: FulfillmentState; commands: Command[] }

const PAYMENT_TIMEOUT_MS = 15 * 60_000;

function decide(state: FulfillmentState | undefined, event: FulfillmentEvent): Decision | undefined {
  if (event.type === "OrderPlaced") {
    if (state) return undefined; // duplicate trigger
    return {
      state: { orderId: event.orderId, status: "Started", skus: event.skus, stockReserved: false, version: 0 },
      commands: [
        { to: "inventory", type: "ReserveStock", orderId: event.orderId, skus: event.skus },
        { to: "payments", type: "AuthorizePayment", orderId: event.orderId, amountCents: event.amountCents },
        { to: "timer", type: "ScheduleTimeout", orderId: event.orderId, event: "PaymentTimedOut", afterMs: PAYMENT_TIMEOUT_MS },
      ],
    };
  }
  if (!state || state.status !== "Started") {
    return state?.status === "Shipping" && event.type === "ShipmentBooked"
      ? { state: { ...state, status: "Completed" }, commands: [{ to: "notifications", type: "NotifyCustomer", orderId: state.orderId, template: "order-shipped" }] }
      : undefined; // late or duplicate message for a finished step: ignore
  }

  switch (event.type) {
    case "StockReserved":
      return advance({ ...state, stockReserved: true });
    case "PaymentAuthorized":
      return advance({ ...state, authorizationId: event.authorizationId });
    case "PaymentDeclined":
      return cancel(state, "payment-declined");
    case "StockUnavailable":
      return cancel(state, "out-of-stock");
    case "PaymentTimedOut":
      return state.authorizationId
        ? undefined // already authorized; the timer fired late
        : { state: { ...state, status: "InReview" }, commands: [{ to: "review", type: "OpenManualReview", orderId: state.orderId, reason: "payment timeout" }] };
    default:
      return undefined;
  }
}

// Join point: ship only when both parallel branches have succeeded.
function advance(state: FulfillmentState): Decision {
  if (state.stockReserved && state.authorizationId) {
    return { state: { ...state, status: "Shipping" }, commands: [{ to: "shipping", type: "BookShipment", orderId: state.orderId }] };
  }
  return { state, commands: [] };
}

// Compensate whatever already succeeded.
function cancel(state: FulfillmentState, template: string): Decision {
  const commands: Command[] = [{ to: "notifications", type: "NotifyCustomer", orderId: state.orderId, template }];
  if (state.stockReserved) commands.push({ to: "inventory", type: "ReleaseStock", orderId: state.orderId, skus: state.skus });
  if (state.authorizationId) commands.push({ to: "payments", type: "VoidAuthorization", orderId: state.orderId, authorizationId: state.authorizationId });
  return { state: { ...state, status: "Canceled" }, commands };
}
```

يلف المعالج القرار في الآليات: حمّل بمعرّف الارتباط، وقرّر، واحفظ بفحص إصدار متفائل، ثم أرسل. وينبغي أن يكون الحفظ والإرسال ذريين؛ و[صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/) الطريقة المعتادة للوصول إلى ذلك.

```typescript
class ConcurrencyError extends Error {}

interface ProcessStore {
  load(orderId: string): Promise<FulfillmentState | undefined>;
  // Writes the state and queues the commands in one transaction; throws ConcurrencyError on a stale version.
  saveAndQueue(state: FulfillmentState, expectedVersion: number | undefined, commands: Command[]): Promise<void>;
}

class FulfillmentProcessManager {
  constructor(private readonly store: ProcessStore) {}

  async handle(event: FulfillmentEvent): Promise<void> {
    for (let attempt = 1; attempt <= 3; attempt++) {
      const current = await this.store.load(event.orderId);
      const decision = decide(current, event);
      if (!decision) return;
      const next = { ...decision.state, version: (current?.version ?? -1) + 1 };
      try {
        await this.store.saveAndQueue(next, current?.version, decision.commands);
        return;
      } catch (error) {
        if (!(error instanceof ConcurrencyError) || attempt === 3) throw error;
        // Another reply for the same order won the race; reload and decide again.
      }
    }
  }
}
```

اختبار القواعد لا يحتاج بنية تحتية أصلًا:

```typescript
const placed = decide(undefined, { type: "OrderPlaced", orderId: "o-1", amountCents: 12_500, skus: ["PUMP-7"] })!;
const reserved = decide(placed.state, { type: "StockReserved", orderId: "o-1" })!;
const declined = decide(reserved.state, { type: "PaymentDeclined", orderId: "o-1", reason: "insufficient funds" })!;
console.log(declined.state.status, declined.commands.map((c) => c.type));
// Canceled [ 'NotifyCustomer', 'ReleaseStock' ]
```

## متى تستخدمه

- حين تمتد عملية عمل عبر عدة خدمات، وتعتمد الخطوة التالية على نتائج سابقة.
- حين تعمل الخطوات بالتوازي ويجب ضمها، أو يجب أن تنتظر العملية مؤقتات، أو مواعيد نهائية، أو قرارات بشرية.
- حين تتطلب الإخفاقات في الخطوات المتأخرة تعويض السابقة، وتريد تلك القواعد في مكان واحد.
- حين تحتاج الإجابة عن «أين الطلب 4711 الآن، ولماذا؟» من سجل واحد.
- حين تتغير العملية أكثر من الخدمات التي تؤدي العمل.

## متى لا تستخدمه

- حين يمكن تقرير المسار كاملًا في البداية وهو خطي. فـ[قسيمة التوجيه](../قسيمة-التوجيه/) أخف ولا تحتاج حالة مركزية.
- حين يكون التدفق تفاعلًا بسيطًا (وُضع طلب، فأرسل بريد تأكيد). فـ[تصميم الرقصات](../تصميم-الرقصات/) عبر الأحداث تكفي، والمنسّق يضيف قفزة فقط.
- حين يحدث كل العمل داخل خدمة واحدة وقاعدة بيانات واحدة. فمعاملة محلية أو [الوسيط](../الوسيط/) داخل العملية أبسط.
- حين ستنتهي بنقل منطق عمل الخدمات إلى مدير العمليات. فإن بدأ يحسب الأسعار بنفسه، ادفع ذلك المنطق عائدًا إلى الخدمات.
- حين يكون فريقك على وشك بناء آلية مؤقتات دائمة، وإعادات محاولة، وإصدارات خاصة به. ففكّر في محرك تدفق عمل موجود أولًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تعيش قواعد العملية في مكان واحد مقروء وقابل للاختبار | يضيف مكوّنًا ذا حالة يجب أن يكون دائمًا وعالي التوفر |
| يدعم التفرع، والخطوات المتوازية، والضم، والمهل، والتعويض | تكلف كل خطوة قفزة إضافية عبر المحور |
| تبقى الخدمات مركّزة وغير مدركة للتدفق | خطر كائن إله يمتص منطق النطاق من الخدمات |
| تجيب حالة كل نسخة عن «أين هو ولماذا؟» | يتطلب الارتباط، وتساوي القوى، والتحكم في التزامن |
| تغيير التدفق تغيير لمكوّن واحد | تجعل النسخ طويلة الأمد تغييرات العملية مشكلة إصدارات |

التوتر المحوري بين الوضوح والاقتران. وضع التدفق في مكان واحد يجعله سهل الفهم، والمراقبة، والتغيير، ولهذا تنتهي العمليات الحرجة للعمل عادةً بمنسّق. والمكان المركزي نفسه يصبح شيئًا تعتمد عليه كل خطوة، وبقعة مريحة لإلقاء منطق ينتمي إلى الخدمات. أبقِ مدير العمليات عن التسلسل والقرارات، وأبقِ قواعد النطاق في الخدمات، واجعل حالته دائمة من اليوم الأول.

## ملاحظات التنفيذ

- **انمذجه آلة حالات.** تجعل الحالات والانتقالات الصريحة واضحًا أي الرسائل صالحة متى، وما يُفعل بغير الصالحة.
- **توقّع التكرارات والمتأخرين.** المراسلة عادةً مرة واحدة على الأقل. تجاهل الرسائل التي لا تنطبق على الحالة الحالية بدلًا من الإخفاق عليها، واجعل الأوامر متساوية القوى حتى تكون إعادة الإرسال آمنة (انظر [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/)).
- **استخدم التزامن المتفائل.** قد يصل ردان للنسخة نفسها في آن. ويُبقي فحص إصدار إضافة إلى إعادة محاولة، كما أعلاه، الحالة متسقة.
- **احفظ وأرسل ذريًا.** إن حفظت الحالة ثم انهرت قبل الإرسال، تتوقف العملية؛ وإن أرسلت ثم أخفقت في الحفظ، ترسل مرتين. ويصلح جدول صندوق صادر كليهما.
- **أعطِ العمليات الجارية إصدارات.** حين تغيّر التدفق، قد تظل النسخ التي بدأت بالقواعد القديمة تعمل أيامًا. احمل إصدار عملية في الحالة واحتفظ بالفرع القديم حتى تنتهي تلك النسخ.
- **أبقِ المهل رسائلَ.** الرسالة المجدولة عبر القناة العادية تنجو من إعادات التشغيل؛ والمؤقت في الذاكرة لا ينجو.
- **فضّل محركًا للتدفقات المعقدة.** يعطيك Temporal، وAWS Step Functions، وCamunda، ودعم الملاحم في NServiceBus وMassTransit حالة دائمة، ومؤقتات، وإعادات محاولة. ولا يزال النمط يرشد كيف تصمم ما يعمل عليها.

## استخدامات معروفة

- ملاحم NServiceBus: معالجات رسائل بحالة محفوظة، وارتباط بخصائص الرسائل، وطلبات مهل.
- ملاحم آلات الحالة في MassTransit، التي نشأت من مكتبة آلات الحالة Automatonymous لديه.
- Temporal وسلفه Cadence، حيث دالة تدفق العمل مدير عمليات دائم مكتوب شيفرةً عادية.
- AWS Step Functions وAzure Logic Apps، اللتان تشغّلان تعريفات عمليات بفروع، وحالات متوازية، وانتظارات، وإعادات محاولة.
- محركات BPMN مثل Camunda، التي تنفذ عمليات عمل منمذجة.

## أنماط ذات صلة

- [قسيمة التوجيه](../قسيمة-التوجيه/): البديل اللامركزي للمسارات التي يمكن تخطيطها مقدمًا.
- [الملحمة](../الملحمة/): نمط الاتساق الذي ينفذه مدير العمليات كثيرًا، باستخدام إجراءات تعويضية.
- [التنسيق المركزي](../التنسيق-المركزي/): الأسلوب المعماري الأوسع؛ ومدير العمليات الشكل المراسلي للمنسّق.
- [تصميم الرقصات](../تصميم-الرقصات/): البديل بلا محور، حيث تتفاعل الخدمات مع أحداث بعضها.
- [معرّف الارتباط](../معرّف-الارتباط/): كيف تجد الردود نسخة العملية الصحيحة.
- [المُجمِّع](../المُجمِّع/): ذو حالة ومربوط أيضًا، لكنه يدمج الرسائل فقط بدلًا من توجيه عملية.
- [الوسيط](../الوسيط/): القريب الكائني داخل العملية الذي ينسّق المتعاونين دون أن يشير أحدهم إلى الآخر.
- [مخزن الرسائل](../مخزن-الرسائل/): مفيد بجانب مدير العمليات لتدقيق كل رسالة تلقتها نسخة.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. مدخل الفهرس الأصلي لمدير العمليات. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe وBobby Woolf، «Process Manager»، enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ProcessManager.html>
- Gregor Hohpe، «Starbucks Does Not Use Two-Phase Commit»، enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/ramblings/18_starbucks.html>
- Chris Richardson، *Microservices Patterns*، Manning، 2018. يغطي الفصل 4 الملاحم القائمة على التنسيق. <https://www.manning.com/books/microservices-patterns>
- Chris Richardson، «Pattern: Saga»، microservices.io. <https://microservices.io/patterns/data/saga.html>
- Microsoft، «Saga distributed transactions pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/saga>
- Particular Software، «Sagas»، توثيق NServiceBus. <https://docs.particular.net/nservicebus/sagas/>
- توثيق Temporal، «Workflows». <https://docs.temporal.io/workflows>
- Hector Garcia-Molina وKenneth Salem، «Sagas»، وقائع مؤتمر ACM SIGMOD الدولي لإدارة البيانات 1987، 1987. <https://doi.org/10.1145/38713.38742>
