---
title: الحالة
slug: الحالة
category: object-oriented-design
kind: pattern
summary: دع الكائن يغيّر سلوكه حين تتغير حالته الداخلية بالتفويض إلى كائن حالة، فتعيش قواعد كل حالة معًا بدلًا من أن تتناثر على الجمل الشرطية.
aliases:
  - الحالة
  - كائنات للحالات
  - State
  - Objects for States
tags:
  - gof
  - behavioral
  - state-machines
  - polymorphism
related:
  - الاستراتيجية
  - آلة-الحالات-المحدودة
  - حالة-النوع
  - اجعل-الحالات-غير-القانونية-غير-قابلة-للتمثيل
  - استبدال-الشرط-بتعدد-الأشكال
  - التبديلات-المتكررة
  - وزن-الذبابة
---
# الحالة

## ملخص

ينقل نمط الحالة السلوك الذي يعتمد على الوضع الحالي للكائن إلى كائنات حالة منفصلة، واحد لكل وضع، ويجعل الكائن يفوّض إلى الحالة الحالية أيًّا كانت. وتغيير الوضع يعني استبدال كائن الحالة، فيبدو الكائن كأنه يغيّر صنفه وقت التشغيل. وهو الطريقة كائنية التوجه لتطبيق [آلة حالات منتهية](https://en.wikipedia.org/wiki/Finite-state_machine) لحالاتها سلوك حقيقي.

## أسماء أخرى

كائنات للحالات (Objects for States)، وهو الاسم البديل الوارد في كتاب [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns).

## الغرض

تمكين الكائن من تغيير سلوكه حين تتغير حالته الداخلية. سيبدو الكائن كأنه غيّر صنفه.

## المشكلة

يمر الطلب في متجر إلكتروني بدورة حياة: مسودة، وبانتظار الدفع، ومدفوع، وتم شحنه، وملغى. وما يمكنك فعله به يعتمد على موقعه. لا يمكنك إضافة عناصر إلا إلى المسودة. ويمكنك إلغاء طلب مدفوع (وتصبح مدينًا باسترداد) لكن لا طلبًا تم شحنه. ولا يمكنك تسجيل دفعة إلا ما دامت متوقعة.

تخزّن النسخة الأولى سلسلة نصية للحالة وتفحصها في كل طريقة:

```typescript
cancel(reason: string): void {
  if (this.status === "shipped") throw new Error("Cannot cancel a shipped order");
  if (this.status === "canceled") return;
  if (this.status === "paid") this.refundDueCents = this.paidCents;
  this.status = "canceled";
  this.cancelReason = reason;
}
```

والآن اضرب ذلك في ست عمليات. لكل طريقة سُلّمها الخاص من جمل `if` على القيم الخمس نفسها، وكل سُلّم يضع افتراضات مختلفة قليلًا. وحين تضيف الأعمال حالة «شُحن جزئيًا»، يجب أن تجد كل سُلّم وتحدّثه، ولا يستطيع المترجم أن يخبرك أيها فاتك. وقراءة قواعد «مدفوع» تعني قراءة كل طريقة والتصفية ذهنيًا. وتظهر الأخطاء انتقالاتٍ مستحيلة (طلب ملغى يُشحن) لأنه لا يوجد مكان واحد يملك السؤال «ما المسموح من هنا؟». هذه رائحة [التبديلات المتكررة](../التبديلات-المتكررة/)، منظّمة حول الزمن.

## السياق والقوى المؤثرة

- **السلوك يعتمد على الوضع.** الطلب نفسه يعني أشياء مختلفة، أو يكون غير مسموح، بحسب الحالة الحالية للكائن.
- **قواعد كل حالة كبيرة.** لكل حالة تحققها وآثارها الجانبية وانتقالاتها المسموحة، لا مجرد تسمية مختلفة.
- **مجموعة الحالات تتغير.** تظهر حالات جديدة مع تطور الأعمال، ويجب إضافة كل منها دون كسر الأخريات.
- **يجب التحكم في الانتقالات.** ينبغي أن تكون الانتقالات غير المسموحة مستحيلة أو على الأقل صاخبة، وأن تحدث المسموحة في مكان واحد.
- **يفكر القرّاء حالةً حالة.** يصف مالكو المنتج النظام بعبارة «حين يكون الطلب مدفوعًا، يمكنك...»، وينبغي أن تعكس الشيفرة ذلك.
- **الأصناف الصغيرة الكثيرة تضر أيضًا.** لحفنة من الحالات البسيطة، يكون الصنف لكل حالة مراسم.

## الحل

عرّف واجهة (أو صنفًا مجردًا) تصرّح بكل عملية تعتمد على الحالة. اكتب صنفًا لكل حالة يطبّق تلك العمليات كما تتطلب الحالة. ويحمل الكائن الذي يتغير سلوكه، المسمّى السياق، مرجعًا إلى كائن حالته الحالية ويمرّر إليه كل طلب يعتمد على الحالة. وحين تقرر حالةٌ أن على السياق المضي قدمًا، تخبره أي حالة تأتي بعدها.

المشاركون هم:

- **السياق**: الكائن الذي يستخدمه العملاء، مثل `Order`. يحمل الحالة الحالية والبيانات المشتركة بين الحالات، ويفوّض الطلبات المعتمدة على الحالة.
- **الحالة**: واجهة السلوك المعتمد على الحالة، مثل `OrderState`. ويمكن لصنف أساسي أن يوفّر السلوك الافتراضي «غير مسموح هنا».
- **الحالات الملموسة**: `Draft` و`AwaitingPayment` و`Paid` و`Shipped` و`Canceled`. يطبّق كلٌّ منها ما هو مسموح في تلك الحالة فقط ويُطلق الانتقالات.

من يقرر الحالة التالية خيار تصميمي. ترك كل حالة تختار خلَفها (كما أدناه) يُبقي القواعد محلية ويسهّل إضافة الحالات، على حساب أن تعرف الحالات بعضها بعضًا. وترك السياق يملك جدول انتقالات يمركز المخطط ويُبقي الحالات جاهلة بعضها ببعض، وهذا أقرب إلى [آلة الحالات المحدودة](../آلة-الحالات-المحدودة/) مدفوعة بجدول.

يبدو نمط الحالة تمامًا مثل [الاستراتيجية](../الاستراتيجية/) في مخطط الأصناف. والفرق في الغرض وفيمن يقود التغيير. يختار العميل الاستراتيجية، ونادرًا ما تتغير خلال حياة الكائن. أما كائنات الحالة فتفصيل داخلي يستبدله السياق بنفسه، وكثيرًا ما يفعل ذلك مرات عديدة، استجابة لأحداثه.

## البنية

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> AwaitingPayment : checkout
    Draft --> Canceled : cancel
    AwaitingPayment --> Paid : recordPayment
    AwaitingPayment --> Canceled : cancel
    Paid --> Shipped : ship
    Paid --> Canceled : cancel (refund due)
    Shipped --> [*]
    Canceled --> [*]
```

كل مربع صنف حالة ملموس، وكل سهم طريقة تطبّقها حالة ما باستدعاء `order.transitionTo(next)`. وأي طريقة لا تظهر بين الأسهم الخارجة من حالة تسقط إلى الصنف الأساسي وترمي استثناءً. ويبقى السياق `Order` الكائن نفسه طوال الوقت؛ ولا يتحرك إلا مرجعه الخاص `state`.

## مثال

يجعل الصنف الأساسي كل عملية غير مسموحة افتراضيًا، فلا تذكر كل حالة إلا ما تسمح به. ولا تحمل الحالات بيانات خاصة بها، فتكفي نسخة مشتركة واحدة من كلٍّ منها.

```typescript
type OrderStatus = "draft" | "awaiting-payment" | "paid" | "shipped" | "canceled";

interface LineItem {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

class InvalidTransition extends Error {
  constructor(readonly status: OrderStatus, readonly action: string) {
    super(`Cannot ${action} an order that is ${status}`);
    this.name = "InvalidTransition";
  }
}

abstract class OrderState {
  abstract readonly status: OrderStatus;

  addItem(_order: Order, _item: LineItem): void { this.reject("add items to"); }
  checkout(_order: Order): void { this.reject("check out"); }
  recordPayment(_order: Order, _amountCents: number): void { this.reject("pay for"); }
  ship(_order: Order, _trackingNumber: string): void { this.reject("ship"); }
  cancel(_order: Order, _reason: string): void { this.reject("cancel"); }

  protected reject(action: string): never {
    throw new InvalidTransition(this.status, action);
  }
}

class Draft extends OrderState {
  readonly status = "draft";
  addItem(order: Order, item: LineItem): void {
    if (item.quantity <= 0) throw new RangeError("Quantity must be positive");
    order.items.push(item);
  }
  checkout(order: Order): void {
    if (order.items.length === 0) throw new Error("Cannot check out an empty order");
    order.transitionTo(STATES.awaitingPayment);
  }
  cancel(order: Order, reason: string): void {
    order.cancelReason = reason;
    order.transitionTo(STATES.canceled);
  }
}

class AwaitingPayment extends OrderState {
  readonly status = "awaiting-payment";
  recordPayment(order: Order, amountCents: number): void {
    if (amountCents !== order.totalCents) {
      throw new Error(`Expected ${order.totalCents} cents, received ${amountCents}`);
    }
    order.paidCents = amountCents;
    order.transitionTo(STATES.paid);
  }
  cancel(order: Order, reason: string): void {
    order.cancelReason = reason;
    order.transitionTo(STATES.canceled);
  }
}

class Paid extends OrderState {
  readonly status = "paid";
  ship(order: Order, trackingNumber: string): void {
    order.trackingNumber = trackingNumber;
    order.transitionTo(STATES.shipped);
  }
  cancel(order: Order, reason: string): void {
    order.refundDueCents = order.paidCents;
    order.cancelReason = reason;
    order.transitionTo(STATES.canceled);
  }
}

class Shipped extends OrderState {
  readonly status = "shipped";
  // Every operation is rejected; returns are a separate process.
}

class Canceled extends OrderState {
  readonly status = "canceled";
  cancel(): void {
    // Canceling twice is harmless; make it idempotent.
  }
}

const STATES = {
  draft: new Draft(),
  awaitingPayment: new AwaitingPayment(),
  paid: new Paid(),
  shipped: new Shipped(),
  canceled: new Canceled(),
} as const;
```

يمرّر السياق كل استدعاء معتمد على الحالة ويسجّل كل انتقال:

```typescript
class Order {
  private state: OrderState = STATES.draft;
  readonly items: LineItem[] = [];
  readonly history: string[] = [];
  paidCents = 0;
  refundDueCents = 0;
  trackingNumber?: string;
  cancelReason?: string;

  constructor(readonly id: string) {}

  get status(): OrderStatus {
    return this.state.status;
  }

  get totalCents(): number {
    return this.items.reduce((sum, i) => sum + i.quantity * i.unitPriceCents, 0);
  }

  addItem(item: LineItem): void { this.state.addItem(this, item); }
  checkout(): void { this.state.checkout(this); }
  recordPayment(amountCents: number): void { this.state.recordPayment(this, amountCents); }
  ship(trackingNumber: string): void { this.state.ship(this, trackingNumber); }
  cancel(reason: string): void { this.state.cancel(this, reason); }

  /** For state objects only. */
  transitionTo(next: OrderState): void {
    this.history.push(`${this.state.status} -> ${next.status}`);
    this.state = next;
  }
}

const order = new Order("ord-1042");
order.addItem({ sku: "KETTLE-01", quantity: 1, unitPriceCents: 4_999 });
order.checkout();
order.recordPayment(4_999);
order.ship("1Z999AA10123456784");

try {
  order.cancel("customer changed their mind");
} catch (error) {
  if (error instanceof InvalidTransition) console.log(error.message);
  // "Cannot cancel an order that is shipped"
}

console.log(order.status);  // "shipped"
console.log(order.history); // ["draft -> awaiting-payment", "awaiting-payment -> paid", "paid -> shipped"]
```

لقراءة كل قاعدة لطلب مدفوع، تفتح صنفًا واحدًا. ولإضافة حالة «شُحن جزئيًا»، تكتب صنفًا جديدًا واحدًا وتغيّر الحالة أو الحالتين اللتين تقودان إليها. ولا يتحرك أي شيء آخر.

حين لا تحمل الحالات سلوكًا يتجاوز «أي الانتقالات مسموحة»، يكون الجدول المدفوع بالبيانات الأداة الأخف، ومن المفيد معرفة أين يقع الخط الفاصل:

```typescript
type OrderEvent = "checkout" | "pay" | "ship" | "cancel";

const transitions: Record<OrderStatus, Partial<Record<OrderEvent, OrderStatus>>> = {
  draft: { checkout: "awaiting-payment", cancel: "canceled" },
  "awaiting-payment": { pay: "paid", cancel: "canceled" },
  paid: { ship: "shipped", cancel: "canceled" },
  shipped: {},
  canceled: {},
};

function next(status: OrderStatus, event: OrderEvent): OrderStatus {
  const target = transitions[status][event];
  if (!target) throw new Error(`${event} is not allowed when ${status}`);
  return target;
}
```

يُظهر الجدول المخطط كله على شاشة واحدة. ويستحق نمط الحالة مكانه حين تحتاج كل حالة إلى تحققها وآثارها الجانبية الخاصة، مثل الاسترداد في `Paid.cancel`.

## متى تستخدمه

- حين يعتمد سلوك الكائن على وضعه، وتجد الشرط نفسه على حقل الحالة في طرق كثيرة.
- حين يكون لكل حالة سلوك ذو معنى ومميز: تحقق مختلف، وآثار جانبية مختلفة، وعمليات مسموحة مختلفة.
- حين يُرجَّح أن تنمو دورة الحياة بحالات جديدة، وتريد إضافتها دون تحرير كل طريقة.
- حين تحتاج إلى إجابة واضحة قابلة للمراجعة عن «ماذا يمكن أن يحدث من هنا؟» لكل حالة، مثلًا في الطلبات، والمدفوعات، والموافقة على المستندات، ومعالجة الاتصالات.
- معالجات البروتوكولات والمحللات، حيث يعتمد معنى المدخل التالي على ما سبقه.
- شخصيات الألعاب وأدوات واجهات المستخدم التي تتصرف عناصر تحكمها بشكل مختلف أثناء القفز أو السحب أو التحرير.

## متى لا تستخدمه

- حين توجد حالتان أو ثلاث بفروق بسيطة. فحقل حالة وجملة `switch` صغيرة أسهل قراءة.
- حين لا تختلف الحالات إلا في الانتقالات المسموحة. فجدول انتقالات أو مكتبة [آلة الحالات المحدودة](../آلة-الحالات-المحدودة/) يُبقي المخطط مرئيًا في مكان واحد.
- حين يختار المستدعي، لا الكائن، السلوك ويحتفظ به. فتلك [الاستراتيجية](../الاستراتيجية/).
- حين تستطيع جعل الحالات غير المسموحة مستحيلة وقت الترجمة بدلًا من ذلك. فمع [حالة النوع](../حالة-النوع/) أو [اجعل الحالات غير القانونية غير قابلة للتمثيل](../اجعل-الحالات-غير-القانونية-غير-قابلة-للتمثيل/)، لا يملك `ShippedOrder` ببساطة طريقة `cancel`، ولا يُترجم الخطأ أبدًا.
- حين تُحفظ دورة الحياة وتعالجها خدمات كثيرة. نمذجها بيانات حالة صريحة إضافة إلى أحداث؛ فتوزيعها على كائنات في الذاكرة في كل خدمة يدعو إلى الخلاف.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تعيش كل قواعد الحالة الواحدة في صنف واحد | يتوزع سلوك العملية الواحدة على أصناف كثيرة |
| إضافة حالة نادرًا ما تمس الحالات الموجودة | ينمو عدد الأصناف بنمو عدد الحالات |
| تفشل العمليات غير المسموحة بصوت عالٍ وباتساق | كثيرًا ما تحتاج الحالات الملموسة إلى الوصول إلى أحشاء السياق، ما يوسّع واجهته |
| الانتقالات صريحة ويسهل تسجيلها أو تدقيقها | حين تختار الحالات خلفاءها، لا يكون المخطط الكلي مرئيًا في أي مكان واحد |
| يزيل الجمل الشرطية الكبيرة على حقل الحالة | حفظ كائن الحالة واستعادته يحتاج إلى تحويل من قيمة حالة وإليها |

التوتر المحوري بين تنظيم الشيفرة حسب الحالة وتنظيمها حسب العملية. تجمع الجمل الشرطية كل ما يخص `cancel` في طريقة واحدة؛ ويجمع نمط الحالة كل ما يخص `Paid` في صنف واحد. ولا أحد منهما مجاني. اختر المحور الذي تصل عبره تغييراتك: إذا ظلت الأعمال تضيف حالات، فنظّم حسب الحالة؛ وإذا ظلت تضيف عمليات يجب أن تجيب عنها كل حالة، فقد يكون الشرط أو الجدول أقل إيلامًا.

## ملاحظات التنفيذ

- **شارك كائنات الحالة عديمة الحالة.** إذا لم تحمل الحالات بيانات لكل طلب، فنسخة واحدة من كلٍّ منها تخدم كل سياق، وهذه فكرة [وزن الذبابة](../وزن-الذبابة/). وإذا احتاجت حالة إلى بياناتها الخاصة (عدد محاولات، مؤقّت)، فأنشئ نسخة جديدة لكل انتقال.
- **أبقِ `transitionTo` ضيقة.** ليس في TypeScript أصناف صديقة، فالطريقة العامة شائعة. وثّقها داخلية، أو مرّر إلى الحالات استدعاء رد صغيرًا بدلًا من السياق كله.
- **احفظ الحالة قيمةً، لا الكائن.** خزّن `order.status` في قاعدة البيانات وحوّلها عائدة إلى نسخة حالة عند التحميل بجدول بحث. واجعل التحويل شاملًا بـ`Record<OrderStatus, OrderState>` حتى لا تُنسى حالة جديدة.
- **ضع إجراءات الدخول والخروج في مكان واحد.** إذا كان كل وصول إلى `Paid` يجب أن يرسل إيصالًا، فأضف نقطتي ارتكاز `onEnter` و`onExit` تستدعيهما `transitionTo` بدلًا من تكرار الاستدعاء في كل سابق.
- **سجّل الانتقالات.** سجل الانتقالات، مثل `history` أعلاه، رخيص ولا يقدّر بثمن في تذاكر الدعم.
- **احذر انفجار الحالات.** إذا تغيّر جانبان مستقلان (الدفع والتوصيل)، فصنف حالة واحد لكل تركيبة يتضاعف بسرعة. قسّم إلى آلتي حالات أو استخدم مخططات الحالات الهرمية.
- **اختبر حالةً حالة.** ضع السياق في حالة معيّنة، وجرّب كل عملية، وتحقق من النتيجة أو الرفض. واختبار مدفوع بالجداول على مخطط الانتقالات يلتقط التراجعات برخص.
- **الوصول بإعادة الهيكلة.** [استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/) هي الطريق التدريجي من فحوص الحالة إلى أصناف الحالة.

## استخدامات معروفة

- المثال المحفّز في كتاب Design Patterns اتصال TCP تتصرف طلباته `open` و`close` و`acknowledge` بشكل مختلف في حالات الاتصال القائم والاستماع والإغلاق.
- تنمذج محررات الرسوم الأداة النشطة (التحديد، وإنشاء شكل، والنص) بوصفها الحالة الحالية التي تفسّر أحداث الفأرة؛ ويستشهد الكتاب بإطاري HotDraw وUnidraw في ذلك.
- تنمذج محركات الألعاب عادةً سلوك الشخصيات والذكاء الاصطناعي كائناتِ حالة، كما يصف كتاب *Game Programming Patterns* لروبرت نيستروم.
- تطبّق مكتبات مخططات الحالات مثل XState لـJavaScript وSpring Statemachine لـJava الأقارب المدفوعين بالجداول والهرميين لهذا النمط.

## أنماط ذات صلة

- [الاستراتيجية](../الاستراتيجية/): البنية نفسها، لكن العميل يختار السلوك ونادرًا ما يتغير؛ أما مع الحالة، فيغيّر الكائن سلوكه بنفسه مع تغير حالته.
- [آلة الحالات المحدودة](../آلة-الحالات-المحدودة/): النموذج الأساسي؛ والحالة أحد تطبيقاته، وهو الأفضل حين يكون للحالات سلوك غني.
- [حالة النوع](../حالة-النوع/): يرمّز الحالات في الأنواع فلا تُترجم العمليات غير المسموحة، بدلًا من أن تفشل وقت التشغيل.
- [اجعل الحالات غير القانونية غير قابلة للتمثيل](../اجعل-الحالات-غير-القانونية-غير-قابلة-للتمثيل/): مبدأ التصميم الكامن وراء نمذجة بيانات كل حالة نوعًا خاصًا بها.
- [استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/): إعادة الهيكلة التي تحوّل شروط الحالة إلى أصناف حالة.
- [التبديلات المتكررة](../التبديلات-المتكررة/): الرائحة التي تشير في أغلب الأحيان إلى حالة مفقودة.
- [وزن الذبابة](../وزن-الذبابة/): كيف تُشارَك كائنات الحالة عديمة الحالة بين سياقات كثيرة.

## المراجع وقراءات إضافية

- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. المدخل الأصلي للحالة في الفهرس.
- Eric Freeman وElisabeth Robson، *Head First Design Patterns*، الطبعة الثانية، O'Reilly Media، 2020. يبني آلة حلوى بنمط الحالة.
- Robert Nystrom، *Game Programming Patterns*، Genever Benning، 2014، «State». <https://gameprogrammingpatterns.com/state.html>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. انظر «Replace Conditional with Polymorphism». <https://martinfowler.com/books/refactoring.html>
- Robert C. Martin، *Agile Software Development, Principles, Patterns, and Practices*، Prentice Hall، 2002. يقارن بين جمل switch المتداخلة وجداول الانتقالات ونمط الحالة لآلات الحالات المنتهية.
- David Harel، «Statecharts: A Visual Formalism for Complex Systems»، *Science of Computer Programming*، 1987. أصل آلات الحالات الهرمية.
- Refactoring.Guru، «State». <https://refactoring.guru/design-patterns/state>
- ويكيبيديا، «State pattern». <https://en.wikipedia.org/wiki/State_pattern>
