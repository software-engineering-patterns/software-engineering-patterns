---
title: المزوّد
slug: المزوّد
category: user-interface
kind: pattern
summary: ضع قيمة في أعلى شجرة مكونات فرعية حتى يستطيع أي حفيد قراءتها مباشرة، دون تمريرها عبر كل مكوّن بينهما.
aliases:
  - المزوّد
  - مزوّد السياق
  - نمط المزوّد
  - Provider
  - Context Provider
  - Provider Pattern
tags:
  - react
  - state-management
  - dependency-injection
  - front-end
related:
  - حقن-التبعيات
  - محدّد-موقع-الخدمات
  - البيانات-العامة
  - المكوّنات-المركّبة
  - فلَكس
  - المراقب
  - التخزين-المحلي-للخيط
  - المكوّن-عالي-الرتبة
---
# المزوّد

## ملخص

يجعل نمط المزوّد قيمة متاحة لشجرة فرعية كاملة من شجرة المكونات. يجلس مكوّن مزوّد قرب الأعلى ويحمل القيمة؛ ويستطيع أي حفيد، على أي عمق، قراءتها بطلبها، دون أن تمررها المكونات الوسيطة خصائص. وواجهة Context البرمجية في React أشهر تنفيذ، وتظهر الفكرة نفسها في `provide`/`inject` لدى Vue، والسياق في Svelte، والحاقنات الهرمية في Angular، وحزمة `provider` في Flutter. إنها [حقن اعتماديات](https://en.wikipedia.org/wiki/Dependency_injection) محدد النطاق عبر شجرة واجهة المستخدم.

## أسماء أخرى

مزوّد السياق (Context Provider)، ونمط المزوّد (Provider Pattern). وكثيرًا ما يُسمّى الجانب المستهلك «مستهلكًا»، وتُسمّى المشكلة التي يحلها عادةً «حفر الخصائص».

## الغرض

مشاركة البيانات أو الخدمات مع مكونات كثيرة في شجرة فرعية دون تمريرها عبر خصائص كل مكوّن بينها، مع إبقاء القيمة محددة النطاق بتلك الشجرة الفرعية وقابلة للاستبدال للاختبار.

## المشكلة

تأمل واجهة متجر إلكتروني. تُحتاج سلة التسوق في أماكن كثيرة: تُظهر شارة الترويسة عدد البنود، وتُظهر بطاقات المنتجات «في السلة» وزر إضافة، ويسرد درج السلة المصغرة البنود، وتُظهر صفحة الدفع الإجماليات، ويخفي دوّار توصيات عميقًا داخل صفحة منتج البنود الموجودة أصلًا في السلة.

تعيش حالة السلة في مكوّن `App`، وكل مستهلك على عمق عدة مستويات. فيمرر `App` كلًّا من `cart` و`addToCart` إلى `Layout`، الذي يمررهما إلى `Header` وإلى `Page`. ويمررهما `Page` إلى `ProductPage`، الذي يمررهما إلى `ProductDetails` و`RecommendationsSection`، الذي يمررهما إلى `Carousel`، الذي يمررهما إلى كل `ProductCard`. ومعظم تلك المكونات لا تستخدم السلة أبدًا. إنها تمررها لأن شيئًا تحتها يفعل.

يؤلم حفر الخصائص هذا بثلاث طرق. تذكر واجهة خصائص كل مكوّن وسيط السلة، فإضافة إجراء سلة جديد تعني تحرير ست تواقيع. والمكونات التي ينبغي أن تكون قابلة لإعادة الاستخدام (`Carousel`، و`Layout`) مقترنة الآن بأنواع السلة. ونقل `RecommendationsSection` إلى صفحة أخرى يتكسر حتى يعيد أحدهم بناء سلسلة الخصائص على المسار الجديد.

متغير على مستوى الوحدة، `export const cart = ...`، سيتجنب السلسلة، لكن حينها تتشارك كل الاختبارات سلة واحدة، ويخلط الخادم الذي يعرض طلبين في آن سلتيهما، ولا تستطيع عرض معاينة بسلة مزيفة. تريد شيئًا يتصرف كمتغير عام للمكونات التي تحتاجه، لكنه محدد النطاق وقابل للاستبدال كخاصية.

## السياق والقوى المؤثرة

- **تُحتاج بعض البيانات على نطاق واسع وعميق.** المستخدم الحالي، والسمة، والإعدادات المحلية، والعملة، وأعلام الميزات، والسلة، وعميل جلب البيانات.
- **ينبغي ألا تهتم المكونات الوسيطة.** ينبغي أن تبقى مكونات التخطيط والقوائم عامة ولا تمرر بيانات لا تستخدمها أبدًا.
- **النطاق مهم.** يحتاج اختبار، أو معاينة storybook، أو نافذة منبثقة معروضة بسمة مختلفة، أو طلب خادم قيمته الخاصة.
- **المتغيرات العامة مغرية وخطيرة.** المفرد على مستوى الوحدة سهل البلوغ ومستحيل التجاوز لكل شجرة فرعية. انظر [البيانات العامة](../البيانات-العامة/).
- **ينبغي أن تظل الاعتماديات مرئية.** تجعل المدخلات المخفية المكونات أصعب فهمًا وإعادة استخدام.
- **للتحديثات كلفة.** حين تتغير قيمة مزوّدة، يعيد كل مكوّن يقرؤها العرض.

## الحل

أنشئ كائن سياق، واعرض مكوّن مزوّد بالقيمة عاليًا في الشجرة، واقرأ القيمة ببحث في أي حفيد. يمشي البحث صعودًا في الشجرة ويعيد القيمة من أقرب مزوّد.

المشاركون:

- **السياق**: مفتاح منمّط يعرّف نوعًا واحدًا من القيم المزوّدة، مثل `CartContext`. وقد يعرّف قيمة افتراضية لحين عدم وجود مزوّد، لكن المزوّد المفقود علة عادةً.
- **المكوّن المزوّد**: يملك القيمة أو يستقبلها ويعرض `<CartContext.Provider value={...}>` حول أبنائه. ويقرر النطاق: كل ما تحته يرى هذه القيمة.
- **المستهلك**: أي حفيد يقرأ القيمة، في React عبر `useContext`، مغلّفًا عادةً في خطاف مخصص مثل `useCart()` يضيف فحص المزوّد المفقود.
- **المزوّد المتداخل** (اختياري): مزوّد أدنى في الشجرة يتجاوز القيمة لشجرته الفرعية، مثل قسم بسمة داكنة داخل صفحة فاتحة.

التمييز المهم عن الجيران في هذا الفهرس:

- مقارنة بـ[حقن التبعيات](../حقن-التبعيات/)، المزوّد حقن اعتماديات «حاويته» شجرة المكونات ونطاقه شجرة فرعية. ولا يزال المستهلكون يطلبون الاعتمادية بالمفتاح، فيبدو الجانب المستهلك أشبه ببحث منه بحقن عبر الباني.
- مقارنة بـ[محدّد موقع الخدمات](../محدّد-موقع-الخدمات/)، البحث ليس عامًا. يُحل مقابل أقرب سلف، وهذا ما يجعل التجاوزات لكل شجرة فرعية والاختبارات المعزولة ممكنة.
- مقارنة بـ[البيانات العامة](../البيانات-العامة/)، للقيمة مالك ونطاق، وتستطيع استبدالها بعرض مزوّد آخر.
- مقارنة بـ[التخزين المحلي للخيط](../التخزين-المحلي-للخيط/)، النطاق موضع في شجرة واجهة المستخدم لا خيط تنفيذ، لكن الدافع واحد: سياق محيط دون تمرير المعاملات.

## البنية

```mermaid
flowchart TD
    App --> CP["CartProvider (value: cart, actions)"]
    CP --> Layout
    Layout --> Header
    Header --> Badge["CartBadge: useCart()"]
    Layout --> Page
    Page --> ProductPage
    ProductPage --> Recs[RecommendationsSection]
    Recs --> Carousel
    Carousel --> Card["ProductCard: useCart(), useCartActions()"]
    Page --> Checkout["CheckoutSummary: useCart()"]
```

يغلّف `CartProvider` التطبيق مرة واحدة. ولا تعرف `Layout`، و`Page`، و`ProductPage`، و`RecommendationsSection`، و`Carousel` شيئًا عن السلة. ويقرؤها المستهلكون الثلاثة مباشرة بالخطافات، ويعيد React عرضهم حين تتغير القيمة المزوّدة.

## مثال

منطق السلة [المُختزِل](../المُختزِل/)، فتغييرات الحالة نقية وسهلة الاختبار. ويملك المزوّد المختزِل، ويتزامن مع الخادم، ويقسم الحالة والإجراءات إلى سياقين حتى لا تعيد المكونات التي ترسل فقط العرض حين تتغير محتويات السلة.

```tsx
import { createContext, useContext, useEffect, useMemo, useReducer, type ReactNode } from "react";

export interface CartLine { sku: string; name: string; unitPriceCents: number; quantity: number }
export interface CartState {
  lines: CartLine[];
  status: "idle" | "syncing" | "error";
  revision: number; // bumped by local edits only, so loading never triggers a save
}

type CartAction =
  | { type: "added"; line: Omit<CartLine, "quantity">; quantity: number }
  | { type: "removed"; sku: string }
  | { type: "loaded"; lines: CartLine[] }
  | { type: "sync-started" }
  | { type: "sync-succeeded" }
  | { type: "sync-failed" };

function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case "added": {
      const existing = state.lines.find((l) => l.sku === action.line.sku);
      const lines = existing
        ? state.lines.map((l) => (l.sku === action.line.sku ? { ...l, quantity: l.quantity + action.quantity } : l))
        : [...state.lines, { ...action.line, quantity: action.quantity }];
      return { ...state, lines, revision: state.revision + 1 };
    }
    case "removed":
      return { ...state, lines: state.lines.filter((l) => l.sku !== action.sku), revision: state.revision + 1 };
    case "loaded":
      return { ...state, lines: action.lines, status: "idle" };
    case "sync-started":
      return { ...state, status: "syncing" };
    case "sync-succeeded":
      return { ...state, status: "idle" };
    case "sync-failed":
      return { ...state, status: "error" };
  }
}

export interface CartActions {
  add: (line: Omit<CartLine, "quantity">, quantity?: number) => void;
  remove: (sku: string) => void;
}

export interface CartApi {
  load(): Promise<CartLine[]>;
  save(lines: CartLine[]): Promise<void>;
}

const CartStateContext = createContext<CartState | null>(null);
const CartActionsContext = createContext<CartActions | null>(null);
```

المزوّد نفسه. لاحظ `api` المحقونة، التي تجعل عرض المزوّد بمزيف سهلًا في الاختبارات والمعاينات.

```tsx
export function CartProvider({ api, initial, children }: { api: CartApi; initial?: CartLine[]; children: ReactNode }) {
  const [state, dispatch] = useReducer(cartReducer, { lines: initial ?? [], status: "idle", revision: 0 });

  useEffect(() => {
    if (initial) return;
    let canceled = false;
    api.load().then((lines) => {
      if (!canceled) dispatch({ type: "loaded", lines });
    });
    return () => {
      canceled = true;
    };
  }, [api, initial]);

  useEffect(() => {
    if (state.revision === 0) return; // nothing edited locally yet
    const timer = setTimeout(() => {
      dispatch({ type: "sync-started" });
      api.save(state.lines).then(
        () => dispatch({ type: "sync-succeeded" }),
        () => dispatch({ type: "sync-failed" }),
      );
    }, 500); // debounce rapid clicks into one save
    return () => clearTimeout(timer);
  }, [api, state.revision, state.lines]);

  // dispatch is stable, so this object is created once and consumers of actions never re-render.
  const actions = useMemo<CartActions>(
    () => ({
      add: (line, quantity = 1) => dispatch({ type: "added", line, quantity }),
      remove: (sku) => dispatch({ type: "removed", sku }),
    }),
    [],
  );

  return (
    <CartActionsContext.Provider value={actions}>
      <CartStateContext.Provider value={state}>{children}</CartStateContext.Provider>
    </CartActionsContext.Provider>
  );
}

export function useCart(): CartState & { itemCount: number; subtotalCents: number } {
  const state = useContext(CartStateContext);
  if (!state) throw new Error("useCart must be used inside <CartProvider>");
  const itemCount = state.lines.reduce((n, l) => n + l.quantity, 0);
  const subtotalCents = state.lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
  return { ...state, itemCount, subtotalCents };
}

export function useCartActions(): CartActions {
  const actions = useContext(CartActionsContext);
  if (!actions) throw new Error("useCartActions must be used inside <CartProvider>");
  return actions;
}
```

المستهلكون في أي مكان من الشجرة. لا شيء بين `App` وهذه المكونات يذكر السلة.

```tsx
export function CartBadge() {
  const { itemCount, status } = useCart();
  return (
    <a href="/cart" aria-label={`Cart, ${itemCount} items`}>
      Cart ({itemCount}){status === "error" && " - not saved"}
    </a>
  );
}

export function ProductCard({ product }: { product: { sku: string; name: string; priceCents: number } }) {
  const { lines } = useCart();
  const { add } = useCartActions();
  const inCart = lines.some((l) => l.sku === product.sku);
  return (
    <article>
      <h3>{product.name}</h3>
      <button disabled={inCart} onClick={() => add({ sku: product.sku, name: product.name, unitPriceCents: product.priceCents })}>
        {inCart ? "In cart" : "Add to cart"}
      </button>
    </article>
  );
}

const httpCartApi: CartApi = {
  load: async () => (await (await fetch("/api/cart")).json()) as CartLine[],
  save: async (lines) => {
    const res = await fetch("/api/cart", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(lines) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  },
};

export function App({ children }: { children: ReactNode }) {
  return <CartProvider api={httpCartApi}>{children}</CartProvider>;
}
```

ويعرض اختبار المستهلك نفسه تحت مزوّده الخاص، بواجهة برمجية مزيفة وسلة معروفة. لا محاكاة وحدات، ولا حالة عامة مشتركة بين الاختبارات.

```tsx
import { render, screen } from "@testing-library/react";

test("badge shows the item count from the nearest provider", () => {
  const fakeApi: CartApi = { load: async () => [], save: async () => {} };
  render(
    <CartProvider api={fakeApi} initial={[{ sku: "MUG-01", name: "Mug", unitPriceCents: 1_200, quantity: 3 }]}>
      <CartBadge />
    </CartProvider>,
  );
  expect(screen.getByRole("link", { name: "Cart, 3 items" })).toBeTruthy();
});
```

## متى تستخدمه

- تحتاج مكونات كثيرة على أعماق مختلفة القيمة نفسها: المستخدم المسجل دخوله، أو السمة، أو الإعدادات المحلية، أو العملة، أو أعلام الميزات، أو كائن عميل.
- المكونات الوسيطة عامة (التخطيطات، والقوائم، والدوّارات) وينبغي ألا تمرر بيانات لا تستخدمها.
- يجب أن تكون القيمة محددة النطاق: لكل اختبار، أو لكل معاينة، أو لكل طلب خادم، أو لكل شجرة فرعية بتجاوز متداخل.
- تريد حقن خدمة (عميل واجهة برمجية، أو عميل تحليلات) في المكونات دون استيراد مفرد على مستوى الوحدة.
- تبني [المكوّنات المركّبة](../المكوّنات-المركّبة/)، التي تتشارك أجزاؤها الحالة عبر مزوّد خاص.

## متى لا تستخدمه

- لا تُحتاج البيانات إلا على عمق مستوى أو مستويين. الخصائص العادية أوضح وتجعل الاعتمادية مرئية.
- تتغير القيمة كثيرًا جدًا (موضع المؤشر، أو إزاحة التمرير، أو حقل نصي مع كل ضغطة مفتاح) وتقرؤها مكونات كثيرة. يعيد كل تغيير عرض كل مستهلك؛ استخدم مخزنًا باشتراكات قائمة على المنتقيات أو [الإشارات](../الإشارات/).
- تُغرى بوضع حالة التطبيق كاملة في مزوّد واحد. هذا يعيد إنشاء متغير عام بأداء تحديث أسوأ؛ قسّم حسب الاهتمام أو استخدم مكتبة مخازن مخصصة.
- القيمة ثابتة حقًا ولا سبب لاختلافها لكل شجرة فرعية أو اختبار، مثل دالة تنسيق نقية. استوردها.
- يستطيع تركيب المكونات حل الحفر: مرر العنصر المتداخل عميقًا بوصفه `children` من المكوّن الذي يملك البيانات، ولا تراه المكونات الوسيطة أبدًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يزيل حفر الخصائص عبر مكونات لا تستخدم البيانات | تصبح الاعتماديات ضمنية؛ لم تعد خصائص المكوّن تسرد كل ما يحتاجه |
| محدد النطاق: تستطيع الاختبارات، والمعاينات، والأشجار الفرعية توفير قيمتها الخاصة | يعيد كل مستهلك العرض حين تتغير القيمة، ما لم تقسم السياقات أو تذكّر |
| يدعم التجاوزات المتداخلة، مثل سمة مختلفة في قسم واحد | يفشل المزوّد المفقود وقت التشغيل، لا وقت الترجمة |
| يبقي المكونات الوسيطة عامة وقابلة لإعادة الاستخدام | سهل الإفراط في استخدامه وعاءً لحالة عامة |
| موطن طبيعي للخدمات المحقونة وحالة المكونات المركّبة | يحجب التداخل العميق للمزوّدات عند الجذر («جحيم المزوّدات») بنية التطبيق |

التوتر المحوري بين الراحة والصراحة. تجعل الخصائص كل اعتمادية مرئية في توقيع المكوّن، ما يساعد إعادة الاستخدام والقراءة، لكنها تجبر كل طبقة على حمل بيانات لا تستخدمها. ويزيل المزوّد ذلك العبء بجعل الاعتمادية محيطة، وهذا بالضبط ما يجعله مريحًا وبالضبط ما يجعل إخفاء الكثير سهلًا. استخدم المزوّدات للقيم الشاملة حقًا والتي تستفيد من تحديد النطاق، واستمر في استخدام الخصائص لكل ما عداها.

## ملاحظات التنفيذ

- **غلّف `useContext` في خطاف مخصص.** يعطي `useCart()` اسمًا أفضل، وخطأً واضحًا حين يفقد المزوّد، ومكانًا لإضافة القيم المشتقة.
- **اجعل الافتراضي `null` وارمِ.** تجعل قيمة افتراضية مزيفة المزوّد المفقود «يعمل» بصمت ببيانات خاطئة.
- **افصل الحالة عن الإجراءات.** ينبغي للمكونات التي ترسل فقط الاشتراك في سياق إجراءات مستقر، فتتخطى إعادات العرض حين تتغير الحالة.
- **ذكّر القيمة.** تمرير `value={{ state, add }}` ينشئ كائنًا جديدًا مع كل عرض للمزوّد، ما يعيد عرض كل مستهلك حتى لو لم يتغير شيء.
- **احقن الخدمات عبر المزوّد.** أخذ `api` خاصيةً، كما يفعل `CartProvider`، هو ما يجعل المزوّد قابلًا للاختبار. إنه [حقن التبعيات](../حقن-التبعيات/) عند حافة الشجرة.
- **ركّب مزوّدات الجذر.** يبقي مكوّن `AppProviders` صغير يداخل مزوّدات السمة، والمصادقة، وعميل الاستعلام، والسلة `App` مقروءًا.
- **فضّل التركيب أولًا.** توجيه React نفسه تجربة تمرير المكونات بوصفها `children` قبل اللجوء إلى السياق، لأن ذلك يبقي تدفق البيانات صريحًا.

## استخدامات معروفة

- واجهة Context البرمجية في React (`createContext`، و`useContext`، والمكوّن المزوّد) هي التنفيذ المرجعي.
- يجعل `<Provider store={store}>` في React Redux و`QueryClientProvider` في TanStack Query مخزنًا أو عميلًا متاحًا للشجرة كاملة.
- توفر مزوّدات السمات في MUI، وEmotion، وstyled-components رموز التصميم لكل مكوّن منسّق تحتها.
- تنفذ `provide` و`inject` في Vue، و`setContext` و`getContext` في Svelte، وحقن الاعتماديات الهرمي في Angular الفكرة نفسها.
- تغلّف حزمة `provider` في Flutter `InheritedWidget` وهي خيار شائع لإدارة الحالة في تطبيقات Flutter.

## أنماط ذات صلة

- [حقن التبعيات](../حقن-التبعيات/): المزوّد حقن اعتماديات محدد النطاق بشجرة المكونات.
- [محدّد موقع الخدمات](../محدّد-موقع-الخدمات/): يبحث المستهلكون بالمفتاح، لكن المزوّد يُحل مقابل أقرب سلف بدلًا من سجل عام.
- [البيانات العامة](../البيانات-العامة/): الرائحة التي يستبدلها المزوّد بقيمة محددة النطاق قابلة للاستبدال، والتي يستطيع مزوّد مفرط الاستخدام إعادة إنشائها.
- [التخزين المحلي للخيط](../التخزين-المحلي-للخيط/): سياق محيط محدد النطاق بخيط لا بشجرة فرعية.
- [المكوّنات المركّبة](../المكوّنات-المركّبة/): تستخدم مزوّدًا خاصًا لمشاركة الحالة بين أجزائها.
- [فلَكس](../فلَكس/): تُسلّم المخازن عادةً إلى الشجرة عبر مزوّد.
- [المراقب](../المراقب/): كيف يُخطر المستهلكون حين تتغير القيمة المزوّدة.
- [المكوّن عالي الرتبة](../المكوّن-عالي-الرتبة/): طريقة أقدم لقراءة سياق وحقنه خصائص.

## المراجع وقراءات إضافية

- توثيق React، «Passing Data Deeply with Context». <https://react.dev/learn/passing-data-deeply-with-context>
- توثيق React، «createContext». <https://react.dev/reference/react/createContext>
- توثيق React، «useContext». <https://react.dev/reference/react/useContext>
- توثيق React، «Scaling Up with Reducer and Context». <https://react.dev/learn/scaling-up-with-reducer-and-context>
- Lydia Hallie وAddy Osmani، «Provider Pattern»، في *Learning Patterns*، patterns.dev.
- Kent C. Dodds، «How to use React Context effectively»، kentcdodds.com. <https://kentcdodds.com/blog/how-to-use-react-context-effectively>
- توثيق Vue، «Provide / Inject». <https://vuejs.org/guide/components/provide-inject.html>
- توثيق Angular، «Dependency injection». <https://angular.dev/guide/di>
- حزمة `provider` لـFlutter، pub.dev. <https://pub.dev/packages/provider>
- Martin Fowler، «Inversion of Control Containers and the Dependency Injection pattern»، martinfowler.com، 2004. <https://martinfowler.com/articles/injection.html>
