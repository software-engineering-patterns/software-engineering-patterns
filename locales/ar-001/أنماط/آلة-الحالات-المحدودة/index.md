---
title: آلة الحالات المحدودة
slug: آلة-الحالات-المحدودة
category: object-oriented-design
kind: pattern
summary: نمذج دورة حياة مكوّن مجموعةً ثابتة من الحالات المسمّاة وانتقالات صريحة مدفوعة بالأحداث بينها، حتى يُصرَّح بكل تغيير مسموح ويُرفض كل تغيير آخر.
aliases:
  - آلة الحالات المحدودة
  - FSM
  - آلة الحالات
  - الأوتوماتا المحدودة
  - Finite-State Machine
  - State machine
  - Finite automaton
tags:
  - state
  - behavioral
  - modeling
  - workflow
related:
  - الحالة
  - حالة-النوع
  - اجعل-الحالات-غير-القانونية-غير-قابلة-للتمثيل
  - المُختزِل
  - الملحمة
  - مدير-العمليات
  - مصادر-الأحداث
  - نوع-البيانات-الجبري
---
# آلة الحالات المحدودة

## ملخص

تصف [آلة الحالات المحدودة](https://en.wikipedia.org/wiki/Finite-state_machine) (FSM) شيئًا يكون دائمًا في واحدة بالضبط من عدد محدود من الحالات ولا ينتقل بينها إلا استجابة لأحداث، على طول انتقالات سردتها مسبقًا. وبوصفها نمط تصميم، تستبدل الأعلام المنطقية المبعثرة وفحوص الحالة المرتجلة بنموذج صريح واحد: الحالات، والأحداث، والانتقالات المسموحة، وأي حراس عليها، والآثار الجانبية التي يطلقها كل انتقال. وكل ما ليس في النموذج خطأ تستطيع اكتشافه وتسجيله واختباره.

## أسماء أخرى

FSM، وآلة الحالات، والأوتوماتا المحدودة. والشكل الموسّع ذو الحالات المتداخلة والمناطق المتوازية والتاريخ هو مخطط الحالات (statechart)، الذي قدّمه ديفيد هاريل (David Harel) عام 1987 وتبنته UML (Unified Modeling Language) باسم [آلة حالات UML](https://en.wikipedia.org/wiki/UML_state_machine).

## الغرض

جعل دورة الحياة المشروعة لمكوّن صريحة وقابلة للفرض: سمِّ كل حالة، وسمِّ كل حدث، وعرّف بالضبط أي حدث ينقل أي حالة إلى أي حالة تالية، وارفض كل ما عدا ذلك.

## المشكلة

بدأت خدمة طلبات بسلسلة نصية `status` وبضعة أعلام منطقية. وعلى مدى سنتين نمت لها `isPaid` و`isShipped` و`isCanceled` و`refundIssued` و`trackingNumber` و`packedAt`. وتفحص كل نقطة نهاية تركيبة مختلفة:

```typescript
if (order.isPaid && !order.isCanceled && !order.isShipped) { /* allow cancel with refund */ }
if (order.status === "packed" || (order.isPaid && order.packedAt)) { /* allow ship */ }
```

مع ستة أعلام منطقية هناك 64 تركيبة، وتحتوي قاعدة البيانات عدة تركيبات ينبغي أن تكون مستحيلة: طلبات ملغاة ومشحونة معًا، واستردادات على طلبات لم تُدفع قط، ورقم تتبع على طلب ملغى. وخطاف ويب من المستودع يصل متأخرًا يشحن طلبًا ألغاه عميل قبل دقيقة. وإعادة محاولة لخطاف ويب الدفع تعلّم طلبًا مستردًا مدفوعًا مرة أخرى. ولا يستطيع أحد الإجابة عن السؤال البسيط «ماذا يمكن أن يحدث لطلب معبّأ؟» دون قراءة خمسة ملفات.

دورة الحياة الحقيقية صغيرة ومفهومة جيدًا لدى الأعمال: مقدَّم، ومدفوع، ومعبّأ، ومشحون، ومسلَّم، إضافة إلى ملغى ومسترد نهايتين. والشيفرة ببساطة لم تكتبها قط في مكان واحد.

## السياق والقوى المؤثرة

- **للمجال دورة حياة.** الطلبات، والمدفوعات، والتذاكر، والمستندات، والأجهزة، والاتصالات كلها تمر عبر مراحل يمكن تمييزها.
- **تصل الأحداث من مصادر كثيرة.** يمكن أن تصل إجراءات المستخدم، وخطافات الويب، والمؤقتات، وإعادات المحاولة متأخرة، أو مرتين، أو خارج الترتيب.
- **بعض التركيبات غير مشروعة.** ينبغي أن يجعلها النموذج مستحيلة لا مجرد غير محبذة.
- **يعتمد السلوك على المرحلة الحالية.** «الإلغاء» يعني تحرير المخزون في حالة، والاسترداد والتحرير في أخرى، وهو محظور في ثالثة.
- **تريد الأعمال رؤية القواعد.** المخطط الذي يستطيع ملّاك المنتج مراجعته قيّم، والانجراف بين المخطط والشيفرة مكلف.
- **الإفراط في الرسمية يضر.** المبدّل ذو الحالتين لا يحتاج إلى إطار عمل، والآلة المسطحة الضخمة ذات مئات الانتقالات تصبح غير مقروءة.

## الحل

نمذج دورة الحياة صراحةً:

1. **الحالات**: مجموعة مغلقة من الأسماء، لكلٍّ منها البيانات الصالحة فيها فقط (يوجد رقم التتبع فقط بعد الشحن).
2. **الأحداث**: مجموعة مغلقة من المدخلات، لكلٍّ منها حمولته.
3. **دالة الانتقال**: بمعطى الحالة الحالية وحدث، أعِد الحالة التالية، أو ارفض الحدث. واختياريًا، تقرر **الحراس** هل الانتقال مسموح بناءً على البيانات (الاستردادات فقط خلال 30 يومًا من التسليم).
4. **الآثار**: إجراءات ترافق الانتقال، مثل إرسال بريد إلكتروني أو تحرير المخزون. والآثار المرفقة بالانتقالات تصنع [آلة ميلي](https://en.wikipedia.org/wiki/Mealy_machine)؛ والآثار المرفقة بدخول حالة تصنع [آلة مور](https://en.wikipedia.org/wiki/Moore_machine). وكلتاهما جيدة عمليًا.
5. **الحالات النهائية**: حالات بلا انتقالات خارجة.

أبقِ دالة الانتقال خالصة: تقرر، ولا تفعل. أعِد الآثار بيانات ودع طبقة خارجية تؤديها. فهذا يُبقي الآلة بديهية الاختبار ويجعل إعادة تشغيل الأحداث آمنة.

المشاركون:

- **نوع الحالة**: المجموعة المغلقة من الحالات وبياناتها.
- **نوع الحدث**: المجموعة المغلقة من المدخلات.
- **دالة الانتقال** (أو الجدول): القواعد، في مكان واحد.
- **المشغّل**: يحمّل الحالة الحالية، ويطبّق حدثًا، ويحفظ النتيجة، وينفّذ الآثار المعادة.

كيف يرتبط هذا بنمط [الحالة](../الحالة/)؟ الحالة طريقة كائنية التوجه واحدة لتطبيق آلة الحالات المحدودة: صنف لكل حالة، مع تفويض السلوك إلى كائن الحالة الحالي. وهذه الصفحة عن النموذج نفسه، الذي يمكن تطبيقه بأصناف الحالة، أو جدول انتقالات، أو `switch`، أو مكتبة. وفي TypeScript، الاتحاد المميَّز مع دالة انتقال خالصة هو عادةً الخيار الأوضح.

## البنية

```mermaid
stateDiagram-v2
    [*] --> placed
    placed --> paid : PAYMENT_CAPTURED
    placed --> canceled : CANCEL
    paid --> packed : PACKED
    paid --> canceled : CANCEL / refund
    packed --> shipped : SHIPPED
    packed --> canceled : CANCEL / refund
    shipped --> delivered : DELIVERED
    delivered --> refunded : REFUND [within 30 days]
    canceled --> [*]
    refunded --> [*]
```

كل سهم انتقال موسوم بحدثه، ومع حارس بين أقواس معقوفة أو أثر بعد شرطة مائلة حيث يلزم. ولا يوجد سهم من `shipped` إلى `canceled`، فيُرفض طلب إلغاء متأخر بعد الشحن بحكم البناء لا بـ`if` منسية. و`canceled` و`refunded` نهائيتان.

## مثال

الحالات والأحداث اتحادات مميَّزة، فلا تحمل كل حالة إلا البيانات الصالحة فيها:

```typescript
interface OrderBase { orderId: string; amountCents: number }

type OrderState =
  | (OrderBase & { status: "placed" })
  | (OrderBase & { status: "paid"; paymentId: string })
  | (OrderBase & { status: "packed"; paymentId: string; parcelId: string })
  | (OrderBase & { status: "shipped"; paymentId: string; parcelId: string; trackingNumber: string })
  | (OrderBase & { status: "delivered"; paymentId: string; deliveredAt: string })
  | (OrderBase & { status: "canceled"; reason: string })
  | (OrderBase & { status: "refunded"; refundReason: string });

type OrderEvent =
  | { type: "PAYMENT_CAPTURED"; paymentId: string }
  | { type: "PACKED"; parcelId: string }
  | { type: "SHIPPED"; trackingNumber: string }
  | { type: "DELIVERED"; at: string }
  | { type: "CANCEL"; reason: string }
  | { type: "REFUND"; requestedAt: string; reason: string };

type Effect =
  | { kind: "email"; template: "order-confirmed" | "order-shipped" | "order-canceled" }
  | { kind: "releaseInventory" }
  | { kind: "refundPayment"; paymentId: string; amountCents: number };

class InvalidTransition extends Error {
  constructor(readonly from: OrderState["status"], readonly event: OrderEvent["type"], detail = "") {
    super(`cannot apply ${event} in state ${from}${detail ? `: ${detail}` : ""}`);
  }
}
```

دالة الانتقال خالصة وتحمل كل قاعدة. ويجعل فحص `never` في النهاية المترجمَ يعترض إن أضاف أحدهم حالة ونسي معالجتها:

```typescript
const REFUND_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

interface Step { next: OrderState; effects: Effect[] }

function transition(state: OrderState, event: OrderEvent): Step {
  const base: OrderBase = { orderId: state.orderId, amountCents: state.amountCents };
  const refund = (paymentId: string): Effect => ({ kind: "refundPayment", paymentId, amountCents: state.amountCents });

  switch (state.status) {
    case "placed":
      if (event.type === "PAYMENT_CAPTURED")
        return { next: { ...base, status: "paid", paymentId: event.paymentId }, effects: [{ kind: "email", template: "order-confirmed" }] };
      if (event.type === "CANCEL")
        return { next: { ...base, status: "canceled", reason: event.reason }, effects: [{ kind: "releaseInventory" }] };
      break;

    case "paid":
    case "packed":
      if (event.type === "PACKED" && state.status === "paid")
        return { next: { ...state, status: "packed", parcelId: event.parcelId }, effects: [] };
      if (event.type === "SHIPPED" && state.status === "packed")
        return { next: { ...state, status: "shipped", trackingNumber: event.trackingNumber }, effects: [{ kind: "email", template: "order-shipped" }] };
      if (event.type === "CANCEL")
        return {
          next: { ...base, status: "canceled", reason: event.reason },
          effects: [refund(state.paymentId), { kind: "releaseInventory" }, { kind: "email", template: "order-canceled" }],
        };
      break;

    case "shipped":
      if (event.type === "DELIVERED")
        return { next: { ...base, status: "delivered", paymentId: state.paymentId, deliveredAt: event.at }, effects: [] };
      break;

    case "delivered":
      if (event.type === "REFUND") {
        const age = Date.parse(event.requestedAt) - Date.parse(state.deliveredAt);
        if (age > REFUND_WINDOW_MS) throw new InvalidTransition(state.status, event.type, "refund window closed");
        return { next: { ...base, status: "refunded", refundReason: event.reason }, effects: [refund(state.paymentId)] };
      }
      break;

    case "canceled":
    case "refunded":
      break; // final states accept nothing

    default: {
      const unreachable: never = state;
      throw new Error(`unknown state ${JSON.stringify(unreachable)}`);
    }
  }
  throw new InvalidTransition(state.status, event.type);
}
```

المشغّل هو القشرة الأمرية. يحمّل، ويقرر، ويحفظ، ثم يتصرف:

```typescript
interface OrderRepository {
  load(orderId: string): Promise<{ state: OrderState; version: number }>;
  save(state: OrderState, expectedVersion: number): Promise<void>; // rejects on version conflict
}
interface EffectRunner { run(orderId: string, effect: Effect): Promise<void> }

async function handle(orderId: string, event: OrderEvent, repo: OrderRepository, effects: EffectRunner) {
  const { state, version } = await repo.load(orderId);
  try {
    const { next, effects: toRun } = transition(state, event);
    await repo.save(next, version);
    for (const effect of toRun) await effects.run(orderId, effect);
    return next.status;
  } catch (err) {
    if (err instanceof InvalidTransition) {
      console.warn(err.message); // e.g. a late warehouse webhook after cancellation
      return state.status;
    }
    throw err;
  }
}
```

لأن `transition` خالصة، فإعادة تشغيل تاريخ من الأحداث طيّ، ولا تحتاج الاختبارات إلى محاكيات:

```typescript
const history: OrderEvent[] = [
  { type: "PAYMENT_CAPTURED", paymentId: "pay_71" },
  { type: "PACKED", parcelId: "pcl_19" },
  { type: "SHIPPED", trackingNumber: "1Z999AA10123456784" },
  { type: "DELIVERED", at: "2026-11-20T15:04:00Z" },
];
const initial: OrderState = { orderId: "ord_8812", amountCents: 12_900, status: "placed" };
const current = history.reduce<OrderState>((s, e) => transition(s, e).next, initial);
console.log(current.status); // "delivered"

transition(current, { type: "REFUND", requestedAt: "2026-12-11T09:00:00Z", reason: "damaged" }); // allowed: 21 days
// transition(current, { type: "CANCEL", reason: "changed mind" }) throws InvalidTransition
```

## متى تستخدمه

- حين يكون لكيان دورة حياة يمكن تمييزها: الطلبات، والمدفوعات، والاشتراكات، وتذاكر الدعم، والمستندات قيد المراجعة، والأجهزة، والمهام، واتصالات الشبكة.
- حين يمكن أن تصل الأحداث متأخرة، أو مكررة، أو خارج الترتيب، ويجب أن ترفض التي لم تعد تنطبق.
- حين تراكم أعلامًا منطقية تتضمن تركيباتها تركيبات مستحيلة.
- حين تتكرر فحوص «في أي حالة نحن» نفسها عبر نقاط النهاية والمعالجات ومكوّنات الواجهة.
- لتدفقات الواجهة ذات الأنماط: المعالجات المتتابعة، وخطوات إتمام الشراء، ومشغّلات الوسائط، وتقديم النماذج مع التحميل والخطأ وإعادة المحاولة.
- للمحللات، والمحللات المعجمية، ومعالجات البروتوكولات، حيث يناسب النموذج الرسمي طبيعيًا.
- حين تحتاج الأعمال إلى مخطط قابل للمراجعة للقواعد، وتريد أن تكون الشيفرة مصدر الحقيقة للمخطط.

## متى لا تستخدمه

- حين توجد حالتان وانتقال واحد. فعلم منطقي أو حقل قابل للفراغ أوضح.
- حين يكون السلوك حر الشكل حقًا، مثل مستند يمكن تحرير حقوله بأي ترتيب دون مراحل.
- حين ستحتاج الآلة إلى مئات الحالات المسطحة للتعبير عن تركيبات اهتمامات مستقلة. استخدم مخطط حالات بمناطق متوازية، أو قسّمها إلى عدة آلات أصغر.
- حين يمتد التدفق عبر خدمات ويحتاج إلى تعويض عند الإخفاق. نمذج كل خدمة محليًا آلة حالات محدودة إن شئت، لكن نسّق عبرها بـ[الملحمة](../الملحمة/) أو [مدير العمليات](../مدير-العمليات/).
- حين لا تحتاج إلا إلى منع سوء الاستخدام وقت الترجمة لكائن قصير العمر (افتح، ثم اكتب، ثم أغلق). فـ[حالة النوع](../حالة-النوع/) تلتقط ذلك قبل أن تعمل الشيفرة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| كل الانتقالات المشروعة في مكان واحد؛ وكل ما عداها مرفوض | جهد نمذجة مسبق؛ ويجب أن يتفق الفريق على الحالات والأحداث |
| تصبح التركيبات المستحيلة غير قابلة للتمثيل | تنفجر الآلات المسطحة حجمًا حين تتكاثر الاهتمامات |
| دوال الانتقال الخالصة بديهية الاختبار وإعادة التشغيل | تغيير النموذج يحتاج إلى ترحيل بيانات للكيانات في الحالات المزالة |
| يمكن توليد المخططات من الشيفرة، أو فحصها مقابلها | ما زالت الآثار والاستمرارية تحتاج إلى معالجة متأنية منفصلة |
| تُعالج الأحداث المتأخرة والمكررة عن قصد | مبالغة للمبدّلات البسيطة؛ وتضيف أطر العمل كلفة تعلم |

التوتر المحوري بين الصراحة والمرونة. تقول آلة الحالات المحدودة لا لكل ما لم تتوقعه، وهذا بالضبط ما تريده للمدفوعات والطلبات وبالضبط ما يبدو مقيِّدًا في ميزة استكشافية. وكلما اعتمد على دورة الحياة مال أو سلامة أو تكاملات خارجية أكثر، كلما سدد النموذج الصريح ثمنه بنفسه.

## ملاحظات التنفيذ

- **أبقِ الانتقالات خالصة والآثار منفصلة.** أعِد الآثار بيانات. وتشغيلها بعد حفظ الحالة الجديدة، أو عبر [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/)، يتجنب إرسال بريد إلكتروني لانتقال لم يُحفظ قط.
- **احفظ الحالة، لا الأعلام المنطقية.** خزّن عمود `status` واحدًا مع حقول خاصة بالحالة، وأضف قيد فحص في قاعدة البيانات حتى لا تستطيع شيفرة أخرى كتابة حالات غير صالحة.
- **استخدم التزامن المتفائل.** قد يتسابق حدثان للكيان نفسه؛ وفحص إصدار عند الحفظ يجعل الخاسر يعيد المحاولة على الحالة الجديدة.
- **قرّر كيف تعامل الأحداث المرفوضة.** خطافات الويب المتأخرة طبيعية. سجّلها وأقرّ بها بدلًا من الفشل بصوت عالٍ، لكن نبّه على الرفض الذي يشير إلى أخطاء.
- **المتغيرات القائمة على الجداول.** للآلات الكبيرة، جدول `Record<Status, Partial<Record<EventType, Handler>>>` أسهل في المسح ويمكنه توليد المخطط. وتضيف مكتبات مثل XState ميزات مخططات الحالات (التداخل، والحالات المتوازية، والانتقالات المؤجلة) والتصوير.
- **مصادر الأحداث تناسب طبيعيًا.** إن كنت تخزّن الأحداث، فالحالة الحالية هي طيّ دالة الانتقال عليها؛ انظر [مصادر الأحداث](../مصادر-الأحداث/).
- **الاختبار.** اختبر كل انتقال، وكل حد حارس، وعينة من الأزواج غير المشروعة. ويمكن لاختبارات الخصائص توليد تسلسلات أحداث عشوائية والتحقق من صمود الثوابت في كل حالة قابلة للوصول.

## استخدامات معروفة

- دورة حياة اتصال TCP محددة آلةَ حالات (LISTEN وSYN-SENT وESTABLISHED وغيرها) في RFC 9293.
- تترجم محركات التعابير النمطية ومولّدات المحللات المعجمية مثل lex وflex الأنماطَ إلى أوتوماتا محدودة.
- تعرّف AWS Step Functions سير العمل آلات حالات في Amazon States Language.
- تطبّق XState مخططات الحالات لتطبيقات JavaScript وTypeScript، ويستمد تصميمها من مواصفة W3C SCXML (State Chart XML).
- يستخدم ذكاء الألعاب الاصطناعي عادةً آلات الحالات لسلوك الشخصيات، كما يصف كتاب *Game Programming Patterns* لروبرت نيستروم.

## أنماط ذات صلة

- [الحالة](../الحالة/): تطبيق كائني التوجه لآلة الحالات المحدودة، بصنف لكل حالة؛ آلة الحالات المحدودة هي النموذج، والحالة طريقة لبرمجتها.
- [حالة النوع](../حالة-النوع/): ترمّز آلة الحالات في نظام الأنواع فتفشل الاستدعاءات غير المشروعة في الترجمة.
- [اجعل الحالات غير القانونية غير قابلة للتمثيل](../اجعل-الحالات-غير-القانونية-غير-قابلة-للتمثيل/): المبدأ الكامن خلف منح كل حالة شكل بياناتها الخاص.
- [المُختزِل](../المُختزِل/): دالة خالصة `(state, event) => state`؛ ودالة انتقال آلة الحالات المحدودة مخفِّض بمجموعة مغلقة من الحالات.
- [الملحمة](../الملحمة/) و[مدير العمليات](../مدير-العمليات/): ينسّقان سير عمل طويل الأمد عابرًا للخدمات، وكثيرًا ما يُطبَّقان آلات حالات دائمة.
- [مصادر الأحداث](../مصادر-الأحداث/): تخزّن الأحداث، وتعيد تشغيلها عبر دالة الانتقال لإعادة بناء الحالة.
- [نوع البيانات الجبري](../نوع-البيانات-الجبري/): الاتحادات المميَّزة المستخدمة هنا لنمذجة الحالات والأحداث.

## المراجع وقراءات إضافية

- David Harel، «Statecharts: A Visual Formalism for Complex Systems»، *Science of Computer Programming*، 8(3)، 1987. <https://doi.org/10.1016/0167-6423(87)90035-9>
- John E. Hopcroft وRajeev Motwani وJeffrey D. Ullman، *Introduction to Automata Theory, Languages, and Computation*، الطبعة الثالثة، Addison-Wesley، 2006.
- Miro Samek، *Practical UML Statecharts in C/C++: Event-Driven Programming for Embedded Systems*، الطبعة الثانية، Newnes، 2008.
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. نمط الحالة.
- Robert Nystrom، *Game Programming Patterns*، Genever Benning، 2014. فصل «State». <https://gameprogrammingpatterns.com/state.html>
- W3C، «State Chart XML (SCXML): State Machine Notation for Control Abstraction»، توصية W3C، 2015. <https://www.w3.org/TR/scxml/>
- Stately، توثيق XState. <https://stately.ai/docs>
- ويكيبيديا، «Finite-state machine». <https://en.wikipedia.org/wiki/Finite-state_machine>
