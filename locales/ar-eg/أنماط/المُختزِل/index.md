---
title: المُختزِل
slug: المُختزِل
category: functional
kind: pattern
summary: احسب الحالة التالية لقطعة بيانات دالةً نقية من الحالة الحالية وفعل واحد، فيكون كل تغيير صريحًا، وقابلًا لإعادة التشغيل، وسهل الاختبار.
aliases:
  - المُختزِل
  - دالة الاختزال
  - دالة التحديث
  - دالة انتقال الحالة
  - Reducer
  - Reducer function
  - Update function
  - State transition function
tags:
  - functional-programming
  - state-management
  - immutability
  - redux
related:
  - الطي
  - فلَكس
  - النموذج-والعرض-والتحديث
  - مصادر-الأحداث
  - الدالة-النقية
  - آلة-الحالات-المحدودة
  - نوع-البيانات-الجبري
  - الكائن-غير-القابل-للتغيير
---
# المُختزِل

## ملخص

المختزِل دالة بالشكل `(state, action) => nextState`. تأخذ الحالة الحالية ووصفًا واحدًا لشيء حدث، وتُرجع حالة جديدة دون تعديل القديمة أو لمس العالم الخارجي. ولأنها نقية، تستطيع إعادة تشغيل قائمة أفعال عبرها، واختبارها بقيم عادية، والاستدلال على كل تغيير حالة في مكان واحد.

## أسماء أخرى

دالة الاختزال (reducer function)، ودالة التحديث (update function، الاسم الذي تستخدمه Elm Architecture)، ودالة انتقال الحالة. وفي الأنظمة المبنية على مصادر الأحداث كثيرًا ما تُسمى الدالة نفسها `apply` أو `evolve` أو `when`.

## الغرض

مركزة كل تغيير لقطعة حالة في [الدالة النقية](../الدالة-النقية/) واحدة تعيّن الحالة القديمة وفعلًا إلى الحالة الجديدة، حتى تكون تغييرات الحالة صريحة، ومرتبة، وحتمية، وقابلة لإعادة التشغيل.

## المشكلة

تخيّل شاشة الطلبات في أداة إدارة مستودعات. يمكن أن تُضاف بنود إلى طلب وتُزال، ويُطبق رمز خصم، ويُضبط عنوان شحن، ثم ينتقل عبر `draft` و`submitted` و`picking` و`shipped` و`canceled`. أبقت النسخة الأولى الطلب في كائن قابل للتغيير، وغيّره كل معالج زر، ومستمع websocket، واستدعاء راجع لإعادة المحاولة مباشرة:

```typescript
order.lines.push(line);
order.totalCents += line.unitPriceCents * line.quantity;
if (socketMessage.type === "picked") order.status = "picking";
```

بعد ستة أشهر يصعب تحديد العلل. يصل تحديث websocket بينما يحرر مستخدم بندًا، فلا يعود الإجمالي مطابقًا للبنود. ويظهر طلب `shipped` بتغيير خصم معلق. ويسأل الدعم «كيف وصل هذا الطلب إلى هذه الحالة؟» ولا أحد يستطيع القول، لأن التغييرات منتشرة عبر خمسة عشر ملفًا ولا يترك أيٌّ منها أثرًا. وتحتاج الاختبارات DOM مزيفًا، وsocket مزيفًا، وتوقيتًا دقيقًا، لأن المنطق الذي يقرر الحالة التالية متشابك مع الشيفرة التي تتفاعل مع الأحداث.

ما تريده مكان واحد يجيب عن السؤال «بمعطى هذا الطلب وهذا الحدث، ما الطلب الآن؟»، بلا مدخلات مخفية ولا آثار جانبية.

## السياق والقوى المؤثرة

- **تأتي تغييرات الحالة من مصادر كثيرة.** يريد إدخال المستخدم، ودفعات الخادم، والمؤقتات، وإعادات المحاولة كلها تغيير البيانات نفسها.
- **الترتيب مهم.** تطبيق «أزل بندًا» قبل «أضف بندًا» يعطي نتيجة مختلفة عن العكس، فيجب تسلسل التغييرات.
- **تحتاج شرح الحالة الحالية.** يستفيد التصحيح، والتدقيق، والدعم كلها من معرفة أي التغييرات أنتجتها.
- **تمتد الثوابت عبر الحقول.** يجب أن يطابق الإجمالي البنود؛ ويجب ألا يقبل الطلب المشحون بنودًا جديدة. وتكسر التعديلات المبعثرة القواعد عبر الحقول.
- **ينبغي أن تكون الاختبارات رخيصة.** قواعد تغيير الحالة أثمن منطق للاختبار وينبغي ألا تحتاج بنية تحتية.
- **الآثار الجانبية لا مفر منها في مكان ما.** لا يزال عليك استدعاء الواجهات البرمجية، والكتابة إلى التخزين، وتحديث الشاشة.
- **لنسخ البيانات كلفة.** إرجاع حالة جديدة بدلًا من تعديلها يكلّف تخصيصات وبعض الشيفرة الإضافية.

## الحل

صِف كل تغيير **فعلًا**: قيمة بيانات عادية، عادةً كائن بحقل `type` وحمولة، مثل `{ type: "lineAdded", line }`. واكتب **مختزلًا** واحدًا يقبل الحالة الحالية وفعلًا ويُرجع الحالة التالية. يجب أن يكون المختزل نقيًا: لا إدخال وإخراج، ولا عشوائية، ولا قراءات ساعة، ولا تعديل لوسائطه. وكل ما يحتاجه، مثل طابع زمني أو معرّف مولّد، يصل داخل الفعل.

يأتي الاسم من [الطي](https://en.wikipedia.org/wiki/Fold_(higher-order_function))، الذي تسميه لغات كثيرة `reduce`. والمختزل بالضبط دالة الخطوة التي ستمررها إلى `Array.prototype.reduce`: طي قائمة أفعال على حالة أولية بالمختزل يعطي الحالة النهائية. وتلك الهوية مصدر معظم قوة النمط. فإعادة تشغيل التاريخ، وإعادة بناء الحالة من سجل أحداث، والتصحيح بالسفر عبر الزمن كلها استدعاء `reduce` نفسه.

المشاركون:

- **الحالة**: قيمة غير قابلة للتغيير (انظر [الكائن غير القابل للتغيير](../الكائن-غير-القابل-للتغيير/)) تحمل كل ما يحكمه المختزل.
- **الفعل**: وصف لما حدث، يُنمذج أفضل [نوع البيانات الجبري](../نوع-البيانات-الجبري/) (في TypeScript، اتحادًا مميَّزًا) حتى يعرف المترجم كل حالة.
- **المختزل**: الدالة النقية `(state, action) => state`. عادةً `switch` على نوع الفعل، يفوّض إلى مساعدات صغيرة.
- **المخزن أو المشغّل** (اختياري): الغلاف غير النقي الذي يحمل الحالة الحالية، ويقبل الأفعال المرسلة، ويشغّل المختزل، ويخطر المشتركين. وفي الشيفرة المبنية على مصادر الأحداث، المشغّل حلقة على الأحداث المخزنة.
- **معالجات الآثار** (خارج المختزل): الشيفرة التي تتحدث إلى الشبكة، أو التخزين، أو الشاشة، متفاعلةً مع تغييرات الحالة أو مرسلةً أفعالًا جديدة.

هذا التقسيم نسخة صغيرة من [نواة وظيفية، غلاف أمري](../نواة-وظيفية-غلاف-أمري/): المختزل النواة، والمخزن ومعالجات الآثار الغلاف.

## البنية

```mermaid
flowchart LR
    UI[UI events] --> D[dispatch action]
    WS[Server push] --> D
    T[Timers] --> D
    D --> R["reducer(state, action)"]
    S[(Current state)] --> R
    R --> N[(Next state)]
    N --> S
    N --> V[Subscribers: view, persistence, effects]
    V -.->|may dispatch| D
```

ينتج كل مصدر تغيير فعلًا ويرسله. ويمرر المشغّل الحالة الحالية والفعل إلى المختزل، ويخزّن القيمة المُرجعة حالةً حالية جديدة، ويخطر المشتركين. ويعرض المشتركون، أو يحفظون، أو يبدؤون آثارًا جانبية، وأي نتيجة ينتجونها تعود فعلًا آخر. فتتدفق التغييرات لذلك في اتجاه واحد، والمختزل المكان الوحيد الذي يُقرر فيه شكل الحالة.

## مثال

المجال هو الطلب من المشكلة. الأفعال اتحاد مميَّز، وتستخدم الحالة اتحادًا للحالة الإجرائية حتى يستطيع المختزل رفض الانتقالات غير القانونية.

```typescript
type OrderStatus = "draft" | "submitted" | "picking" | "shipped" | "canceled";

interface OrderLine {
  readonly sku: string;
  readonly quantity: number;
  readonly unitPriceCents: number;
}

interface OrderState {
  readonly id: string;
  readonly status: OrderStatus;
  readonly lines: readonly OrderLine[];
  readonly discountPercent: number;
  readonly submittedAt: string | null;
  readonly trackingNumber: string | null;
}

type OrderAction =
  | { type: "lineAdded"; line: OrderLine }
  | { type: "lineRemoved"; sku: string }
  | { type: "discountApplied"; code: string; percent: number }
  | { type: "submitted"; at: string }
  | { type: "pickingStarted" }
  | { type: "shipped"; trackingNumber: string }
  | { type: "canceled"; reason: string };

export const initialOrder = (id: string): OrderState => ({
  id,
  status: "draft",
  lines: [],
  discountPercent: 0,
  submittedAt: null,
  trackingNumber: null,
});

function assertNever(value: never): never {
  throw new Error(`Unhandled action: ${JSON.stringify(value)}`);
}

export function orderReducer(state: OrderState, action: OrderAction): OrderState {
  switch (action.type) {
    case "lineAdded": {
      if (state.status !== "draft") return state;
      const existing = state.lines.find((l) => l.sku === action.line.sku);
      const lines = existing
        ? state.lines.map((l) =>
            l.sku === action.line.sku ? { ...l, quantity: l.quantity + action.line.quantity } : l,
          )
        : [...state.lines, action.line];
      return { ...state, lines };
    }
    case "lineRemoved":
      if (state.status !== "draft") return state;
      return { ...state, lines: state.lines.filter((l) => l.sku !== action.sku) };
    case "discountApplied":
      if (state.status !== "draft") return state;
      return { ...state, discountPercent: Math.min(Math.max(action.percent, 0), 50) };
    case "submitted":
      if (state.status !== "draft" || state.lines.length === 0) return state;
      return { ...state, status: "submitted", submittedAt: action.at };
    case "pickingStarted":
      return state.status === "submitted" ? { ...state, status: "picking" } : state;
    case "shipped":
      return state.status === "picking"
        ? { ...state, status: "shipped", trackingNumber: action.trackingNumber }
        : state;
    case "canceled":
      return state.status === "shipped" ? state : { ...state, status: "canceled" };
    default:
      return assertNever(action);
  }
}

// Derived data is computed from state, never stored beside it.
export const orderTotalCents = (order: OrderState): number => {
  const gross = order.lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
  return Math.round(gross * (1 - order.discountPercent / 100));
};
```

بعض التفاصيل مهمة. يُرجع المختزل مرجع `state` نفسه حين لا ينطبق فعل، ما يتيح للمشتركين تخطي العمل بفحص هوية رخيص. ويصل الطابع الزمني لـ`submitted` في الفعل، فلا يستدعي المختزل `Date.now()` أبدًا. ويمرر فرع `default` الفعل إلى `assertNever`، فإضافة نوع فعل جديد دون معالجته خطأ ترجمة. والإجمالي مشتق، ما يزيل فئة علة «الإجمالي لا يطابق البنود» تمامًا.

لأن المختزل خطوة طي، فإعادة بناء طلب من تاريخ مخزن سطر واحد:

```typescript
const history: OrderAction[] = [
  { type: "lineAdded", line: { sku: "MUG-RED", quantity: 2, unitPriceCents: 1_250 } },
  { type: "lineAdded", line: { sku: "TEA-EARL", quantity: 1, unitPriceCents: 899 } },
  { type: "discountApplied", code: "SPRING10", percent: 10 },
  { type: "submitted", at: "2026-03-14T09:30:00Z" },
  { type: "pickingStarted" },
];

const order = history.reduce(orderReducer, initialOrder("ord-1042"));
console.log(order.status, orderTotalCents(order)); // "picking" 3059
```

لتطبيق حي، يحمل مخزن صغير القيمة الحالية ويشغّل المختزل عند كل إرسال. هذا هو الغلاف غير النقي؛ نحو عشرين سطرًا ولا قواعد عمل فيه.

```typescript
type Listener<S> = (state: S, previous: S) => void;

export function createStore<S, A>(reducer: (state: S, action: A) => S, initial: S) {
  let state = initial;
  const listeners = new Set<Listener<S>>();

  return {
    getState: (): S => state,
    dispatch(action: A): void {
      const previous = state;
      state = reducer(state, action);
      if (state !== previous) listeners.forEach((listen) => listen(state, previous));
    },
    subscribe(listener: Listener<S>): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

const store = createStore(orderReducer, initialOrder("ord-2001"));

store.subscribe((next, prev) => {
  if (next.status === "submitted" && prev.status === "draft") {
    // Side effect lives outside the reducer.
    void fetch(`/api/orders/${next.id}/submit`, { method: "POST" });
  }
});

store.dispatch({ type: "lineAdded", line: { sku: "KETTLE-01", quantity: 1, unitPriceCents: 4_999 } });
store.dispatch({ type: "submitted", at: new Date().toISOString() });
store.dispatch({ type: "lineAdded", line: { sku: "MUG-RED", quantity: 1, unitPriceCents: 1_250 } }); // ignored
```

لا يحتاج اختبار القواعد مخزنًا، ولا شبكة، ولا ساعة:

```typescript
import assert from "node:assert/strict";

const shipped = [
  { type: "lineAdded", line: { sku: "A", quantity: 1, unitPriceCents: 100 } },
  { type: "submitted", at: "2026-01-01T00:00:00Z" },
  { type: "pickingStarted" },
  { type: "shipped", trackingNumber: "1Z999" },
] satisfies OrderAction[];

const finalState = shipped.reduce(orderReducer, initialOrder("t-1"));
assert.equal(finalState.status, "shipped");
assert.equal(orderReducer(finalState, { type: "canceled", reason: "late" }), finalState);
```

مع نمو الحالة، قسّمها. تحصل كل شريحة على مختزلها الخاص، ويفوّض مختزل أب، وهذا ما تفعله `combineReducers` في Redux:

```typescript
interface WarehouseState { readonly orders: Readonly<Record<string, OrderState>> }
type WarehouseAction = { type: "order"; orderId: string; action: OrderAction };

function warehouseReducer(state: WarehouseState, wa: WarehouseAction): WarehouseState {
  const current = state.orders[wa.orderId] ?? initialOrder(wa.orderId);
  const next = orderReducer(current, wa.action);
  return next === current ? state : { ...state, orders: { ...state.orders, [wa.orderId]: next } };
}
```

## متى تستخدمه

- حين تغيّر عدة مصادر (إدخال المستخدم، ودفعات الخادم، والمؤقتات) قطعة الحالة نفسها وتحتاج مكانًا موثوقًا واحدًا للقواعد.
- حين تحتاج شرح كيفية الوصول إلى الحالة، أو تدقيقها، أو إعادة تشغيلها، مثلًا لإعادة إنتاج علة من سجل أفعال مسجّل.
- حين تكون للحالة ثوابت تمتد عبر الحقول أو دورة حياة بانتقالات قانونية وغير قانونية.
- حين تستخدم [مصادر الأحداث](../مصادر-الأحداث/) وتحتاج إعادة بناء تجميعة أو إسقاط من أحداثها.
- حين تبني واجهة مستخدم بتدفق بيانات أحادي الاتجاه، مثل [فلَكس](../فلَكس/)، أو Redux، أو `useReducer` في React، أو [النموذج والعرض والتحديث](../النموذج-والعرض-والتحديث/).
- حين تريد أن يغطي المنطق الأهم اختبارات وحدة سريعة حتمية على قيم عادية.

## متى لا تستخدمه

- حين تكون الحالة محلية وتافهة، مثل مفتاح تبديل واحد أو حقل نص. فالمتغير العادي أو `useState` أوضح من نوع فعل و`switch`.
- حين يكون معظم العمل آثارًا جانبية (استدعاء الواجهات البرمجية، وتدفق الملفات) بقليل من منطق الحالة. فسيكون المختزل ممرًا فارغًا وسيجلس التعقيد الحقيقي في مكان آخر.
- حين تكون الحالة كبيرة جدًا وتتغير بتردد عالٍ، مثل محاكاة فيزيائية أو شبكة كبيرة قابلة للتحرير، حيث النسخ عند كل تغيير بطيء جدًا بشكل قابل للقياس ولا تسد مكتبات المشاركة البنيوية الفجوة.
- حين سيمرر الفريق كل تغيير تافه عبر أفعال عامة، منتجًا شيفرة متكررة و[كائن الإله](../كائن-الإله/) من الحالة. أبقِ المختزلات محصورة في البيانات التي تحتاج حقًا قواعد مركزية.
- حين تحتاج سلوكًا يختلف حسب هوية الكائن وحالة قابلة للتغيير مغلّفة، وهذا ملعب نمط [الحالة](../الحالة/) الكائني التوجه.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تعيش كل انتقالات الحالة في دالة نقية واحدة، سهلة القراءة والمراجعة | يحتاج كل تغيير نوع فعل، وحالة، وكثيرًا مساعدًا: مراسم أكثر من التعديل المباشر |
| حتمي وتافه الاختبار وحدةً بقيم عادية | التحديثات غير القابلة للتغيير للبنى العميقة مسهبة بلا مساعدات |
| تمكّن سجلات الأفعال إعادة التشغيل، والتصحيح بالسفر عبر الزمن، والتدقيق | يكلّف نسخ الحالة تخصيصات؛ وتحتاج الحالات الكبيرة مشاركة بنيوية |
| يمكن رفض الانتقالات غير القانونية مركزيًا، ويفحص المترجم الشمول | يجب تصميم الآثار الجانبية منفصلة (برمجيات وسيطة، وآثار، ومشتركون)، ما يضيف مفاهيم |
| يتركب: تجتمع مختزلات الشرائح في أكبر | قد يصبح المخزن العام الواحد مكبًا لحالة غير مترابطة |

التوتر المحوري بين الصراحة والمباشرة. كتابة `order.lines.push(line)` أقصر وأوضح من إرسال فعل ومعالجته في `switch`. ولا يؤتي المختزل ثماره إلا حين تكون قواعد تغيير الحالة كثيرة، أو مشتركة عبر المصادر، أو تحتاج شرحًا بعد الحدث. استخدمه حيث تصمد تلك الشروط، وأبقِ كل مختزل صغيرًا ومركّزًا على شريحة حالة واحدة، ودع الحالة المحلية البسيطة حالة محلية بسيطة.

## ملاحظات التنفيذ

- **أبقِ المختزلات نقية.** لا `fetch`، ولا `Date.now()`، ولا `Math.random()`، ولا تسجيل ذا أهمية. مرر الطوابع الزمنية والمعرّفات في الفعل. والاختبار الذي يشغّل الفعل نفسه مرتين ويحصل على نتائج مختلفة يعني أن للمختزل مدخلًا مخفيًا.
- **لا تعدّل أبدًا.** أرجع كائنات جديدة لكل مسار متغير وأعد استخدام المراجع للمسارات غير المتغيرة. يكسر تعديل الحالة الواردة فحوص الهوية، والمحددات المذكّرة، وإعادة التشغيل. وتتيح لك مكتبات مثل Immer كتابة شيفرة تبدو معدِّلة تنتج نتائج غير قابلة للتغيير.
- **سمِّ الأفعال حقائق.** يصف `lineAdded` و`submitted` ما حدث؛ ويقرر المختزل ما يعنيه ذلك. والأوامر مثل `addLine` تنتمي إلى ما قبل المختزل، حيث يحدث التحقق والآثار (انظر [الأمر](../الأمر/)). وفي الشيفرة المبنية على مصادر الأحداث هذا التمييز إلزامي: الأحداث حقائق وقعت أصلًا، فيجب ألا يرفضها المختزل.
- **قرر كيف تعالج الأفعال غير الصالحة.** في مخزن واجهة مستخدم، تجاهل فعل لا ينطبق (إرجاع `state`) صحيح عادةً. وفي نموذج مجال، تحقق من الأوامر قبل تحويلها إلى أحداث، وأبقِ مختزل الأحداث كليًا.
- **نمذج الحالة الإجرائية اتحادًا.** تجتمع المختزلات طبيعيًا مع [آلة الحالات المحدودة](../آلة-الحالات-المحدودة/) ومع [اجعل الحالات غير القانونية غير قابلة للتمثيل](../اجعل-الحالات-غير-القانونية-غير-قابلة-للتمثيل/): يجعل نوع الحالة الموسوم الانتقالات غير القانونية أصعب تعبيرًا.
- **اشتق، لا تكرر.** خزّن الحالة الدنيا واحسب المجاميع، والأعداد، والقوائم المرشحة بدوال محددات، مذكّرة إن كانت مكلفة.
- **عالج الآثار خارجًا.** الأشكال الشائعة مشتركون يتفاعلون مع تغييرات الحالة (كما في المثال)، وبرمجيات وسيطة تعترض الأفعال (thunks وsagas في Redux)، ومختزلات تُرجع أزواج `[state, effects]` لبيئة تشغيل تنفذها (`Cmd` في Elm). ويبقي الأخير المختزل نقيًا بينما يجعل الآثار بيانات قابلة للاختبار.
- **التقط لقطات للتواريخ الطويلة.** إعادة تشغيل آلاف الأحداث عند كل تحميل بطيئة. احفظ الحالة المطوية دوريًا وأعد تشغيل الذيل فقط، كما وُصف في [اللقطة](../اللقطة/).
- **ضع إصدارات لشكل الحالة.** إن حُفظت الحالات أو سجلات الأفعال، فخطط للترحيلات، لأن سجلًا قديمًا يُعاد تشغيله عبر مختزل جديد قد ينتج مفاجآت.

## استخدامات معروفة

- Redux، حاوية حالة JavaScript، مبنية حول المختزلات وتوثّق قواعد النقاء وعدم القابلية للتغيير في دليل أسلوبها.
- توفر React الخطاف `useReducer` لحالة المكونات التي يديرها مختزل.
- تستخدم Elm Architecture دالة `update` تعيّن رسالة ونموذجًا إلى نموذج جديد (زائد أوامر)، النمط نفسه مع إرجاع الآثار بيانات.
- تتبع NgRx (لـAngular) وmutations في Vuex النموذج نفسه، وتولّد `createSlice` في Redux Toolkit مختزلات بـImmer.
- تعيد أطر مصادر الأحداث بناء التجميعات بطي الأحداث: يستخدم Axon Framework معالجات مصادر الأحداث، ويعرّف أسلوب «المقرِّر» (decider) الذي نشره مجتمع F# دالة `evolve` بشكل المختزل بالضبط.
- تأخذ `Array.prototype.reduce` في JavaScript، و`foldl` في Haskell، و`Iterator::fold` في Rust كلها مختزلًا دالةَ خطوتها.

## أنماط ذات صلة

- [الطي](../الطي/): مخطط التكرار العام؛ والمختزل دالة الخطوة التي تسلّمها لطي، مطبقة عبر الزمن بدلًا من عبر قائمة.
- [فلَكس](../فلَكس/): المعمارية أحادية الاتجاه التي أعادت Redux تخيّل مخازنها مختزلًا واحدًا، بلا موزّع منفصل.
- [النموذج والعرض والتحديث](../النموذج-والعرض-والتحديث/): Elm Architecture، التي تكون فيها دالة التحديث مختزلًا يستطيع أيضًا إرجاع آثار.
- [مصادر الأحداث](../مصادر-الأحداث/): يخزّن الأحداث بدلًا من الحالة؛ والحالة الحالية هي المختزل مطويًا على تدفق الأحداث.
- [الدالة النقية](../الدالة-النقية/): الخاصية التي تجعل المختزل قابلًا لإعادة التشغيل والاختبار.
- [آلة الحالات المحدودة](../آلة-الحالات-المحدودة/): المختزل على حالة إجرائية موسومة دالة انتقال؛ ويساعدك منظور الآلة على تعداد الانتقالات القانونية.
- [الحالة](../الحالة/): البديل الكائني التوجه، حيث يغيّر كائن سلوكه الخاص بتبديل كائنات الحالة، بدلًا من دالة تحسب القيمة التالية.
- [الأمر](../الأمر/): تطلب الأوامر تغييرًا وقد تُرفض؛ ويطبق المختزل الحقائق الناتجة.
- [نوع البيانات الجبري](../نوع-البيانات-الجبري/): الطريقة الطبيعية لتحديد أنواع الأفعال والحالة حتى يفحص المترجم كل حالة.

## المراجع وقراءات إضافية

- توثيق Redux، «Redux Fundamentals, Part 3: State, Actions, and Reducers». <https://redux.js.org/tutorials/fundamentals/part-3-state-actions-reducers>
- توثيق Redux، «Redux Style Guide». <https://redux.js.org/style-guide/>
- توثيق React، «useReducer». <https://react.dev/reference/react/useReducer>
- Evan Czaplicki ومساهمون، «The Elm Architecture»، An Introduction to Elm. <https://guide.elm-lang.org/architecture/>
- Graham Hutton، «A tutorial on the universality and expressiveness of fold»، *Journal of Functional Programming*، المجلد 9، العدد 4، 1999.
- Martin Fowler، «Event Sourcing»، martinfowler.com، 2005. <https://martinfowler.com/eaaDev/EventSourcing.html>
- MDN Web Docs، «Array.prototype.reduce()». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/reduce>
- Gary Bernhardt، «Boundaries»، محاضرة، 2012. تقدّم تقسيم النواة الوظيفية والغلاف الأمري الذي تجسده المختزلات. <https://www.destroyallsoftware.com/talks/boundaries>
- ويكيبيديا، «Fold (higher-order function)». <https://en.wikipedia.org/wiki/Fold_(higher-order_function)>
