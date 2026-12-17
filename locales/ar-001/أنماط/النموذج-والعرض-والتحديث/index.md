---
title: النموذج والعرض والتحديث
slug: النموذج-والعرض-والتحديث
category: user-interface
kind: pattern
summary: صف الواجهة حالةً غير قابلة للتغيير، ودالة عرض نقية تعرضها، ودالة تحديث نقية تحوّل الرسائل إلى الحالة التالية، مع إعادة الآثار الجانبية بيانات.
aliases:
  - النموذج والعرض والتحديث
  - MVU
  - معمارية Elm
  - Model-View-Update
  - The Elm Architecture
  - TEA
tags:
  - user-interface
  - unidirectional-data-flow
  - functional-programming
  - state-management
related:
  - النموذج-والعرض-والمتحكم
  - النموذج-والعرض-ونموذج-العرض
  - فلَكس
  - المُختزِل
  - الدالة-النقية
  - نوع-البيانات-الجبري
  - نواة-وظيفية-غلاف-أمري
  - مصادر-الأحداث
---
# النموذج والعرض والتحديث

## ملخص

يبني النموذج-العرض-التحديث (MVU) الواجهة من ثلاثة أجزاء. النموذج قيمة واحدة غير قابلة للتغيير تحمل كل الحالة. والعرض [دالة نقية](https://en.wikipedia.org/wiki/Pure_function) من ذلك النموذج إلى وصف للشاشة. وتأخذ دالة التحديث النموذج الحالي ورسالة (شيئًا حدث) وتعيد النموذج التالي، إضافة إلى أي آثار جانبية للتشغيل، موصوفة بيانات. وتوصل بيئة تشغيل صغيرة هذه الأجزاء في حلقة، فتتدفق البيانات في اتجاه واحد فقط.

## أسماء أخرى

MVU، أو معمارية Elm (The Elm Architecture أو TEA)، نسبة إلى [لغة البرمجة Elm](https://en.wikipedia.org/wiki/Elm_(programming_language)) حيث نشأت. وتستخدم مكتبات في منظومات أخرى (Elmish لـF#، وBubble Tea لـGo، وIced لـRust) الأسماء نفسها.

## الغرض

جعل كل تغيير حالة في الواجهة صريحًا، ومركزيًا، وقابلًا للتكرار، حتى تكون الشاشة دائمًا دالة متوقعة لقيمة واحدة، وحتى يمكن اختبار المنطق دون عرض أي شيء.

## المشكلة

تأمل صفحة سلة تسوق. تحمّل المنتجات من واجهة برمجية، وتدع المستخدم يضيف بنودًا، ويغير الكميات، ويزيل أسطرًا، وتقبل رمز قسيمة يجب أن يفحصه الخادم. ويعتمد المجموع الفرعي، والخصم، وشريط «الشحن المجاني» على كل ذلك.

مبنية بكائنات قابلة للتغيير ومراقبين، تعمل الصفحة في البداية. ثم تصل العلل. يعود فحص القسيمة بعد أن أفرغ المستخدم السلة، فيظهر الخصم على سلة فارغة. ويحدّث تغيير كمية إجمالي السطر لكن ليس الشريط، لأن الشريط اشترك في حدث مختلف. ويقول تقرير علة «بعد فعل بضعة أشياء، كان الإجمالي خاطئًا»، ولا يستطيع أحد إعادة إنتاجه لأن الحالة تعيش في دزينة كائنات تغير كلٌّ منها استجابةً للأخرى.

السبب الجذري أن الحالة مبعثرة والتغييرات تصل من اتجاهات كثيرة. وللإجابة عن «ما الحالة الآن، وكيف وصلت إلى هنا؟» يجب أن تعيد تشغيل شبكة من الاستدعاءات الراجعة في رأسك.

## السياق والقوى المؤثرة

- **مصدر حقيقة واحد.** يجب ألا تختلف القيم المشتقة (المجموع الفرعي، والخصم، والشريط) مع بعضها أبدًا.
- **قابلية التكرار.** تريد إعادة إنشاء علة من تسلسل إجراءات مستخدم، ويُفضّل إعادة تشغيلها في اختبار.
- **تصل النتائج غير المتزامنة متأخرة.** قد تهبط استجابات الخادم بعد أن ينتقل المستخدم، ويجب معالجتها عمدًا.
- **الآثار الجانبية صعبة الاختبار.** الكود الذي يجلب، أو يخزن، أو يسجل أثناء الحساب يحتاج محاكيات في كل مكان.
- **عرض كل شيء من الصفر يبدو بطيئًا.** يحتاج «أعد بناء الشاشة مع كل تغيير» الساذج عارضًا فعالًا (مقارنة DOM الافتراضي، والتحديثات الدقيقة) ليكون عمليًا.
- **تنمو المراسم مع التطبيق.** يحتاج كل تفاعل نوع رسالة وفرعًا في دالة التحديث.

## الحل

حوّل الواجهة إلى حلقة حول قيمة واحدة:

1. تحمل بيئة التشغيل **النموذج** الحالي.
2. تستدعي **view(model)** وتعرض النتيجة. والعرض نقي: لا حالة، ولا جلب، فقط وصف لما يُظهر وأي **رسالة** ينبغي أن ينتجها كل تفاعل.
3. حين يتفاعل المستخدم، ترسل بيئة التشغيل تلك الرسالة.
4. تستدعي **update(message, model)**، التي تعيد نموذجًا جديدًا وقائمة **أوامر** (أوصاف لآثار جانبية مثل «اجلب المنتجات» أو «تحقق من القسيمة SUMMER10»).
5. تخزن بيئة التشغيل النموذج الجديد، وتعرض مجددًا، وتنفذ الأوامر. وينتج كل أمر في النهاية رسالة أخرى، تعيد الدخول إلى الحلقة في الخطوة 3.

المشاركون:

- **النموذج**: سجل غير قابل للتغيير لكل ما تحتاجه الشاشة. وفضّل الأنواع التي تجعل الحالات غير الصالحة غير قابلة للتمثيل (المورد البعيد `loading`، أو `loaded`، أو `failed`، لا «يحمّل وفشل» أبدًا).
- **الرسالة**: [اتحاد موسوم](https://en.wikipedia.org/wiki/Tagged_union) لكل حدث تفهمه الشاشة، إجراءات المستخدم ونتائج الآثار معًا.
- **التحديث**: دالة نقية `(msg, model) => [model, commands]`. وكل انتقالات الحالة تعيش هنا.
- **العرض**: دالة نقية من النموذج إلى وصف افتراضي للواجهة، مع رسائل مرفقة بالتفاعلات.
- **الأمر**: بيانات تصف أثرًا جانبيًا. لا تنفذ دالة التحديث الآثار أبدًا؛ بل تطلب من بيئة التشغيل ذلك.
- **بيئة التشغيل**: الغلاف الأمري الصغير الذي يعرض، ويرسل، ويشغّل الأوامر. في Elm هي مدمجة في اللغة؛ وفي غيرها مكتبة أو بضع عشرات من الأسطر.

قارن هذا بـ[النموذج والعرض ونموذج العرض](../النموذج-والعرض-ونموذج-العرض/)، حيث نموذج العرض كائن قابل للتغيير بخصائص قابلة للمراقبة وروابط ثنائية الاتجاه. في MVU لا شيء ثنائي الاتجاه: لا يصدر العرض إلا رسائل، ولا ينتج الحالة إلا التحديث. وهو الانضباط نفسه لـ[نواة وظيفية، غلاف أمري](../نواة-وظيفية-غلاف-أمري/)، مطبقًا على واجهة مستخدم.

## البنية

```mermaid
flowchart LR
    Model[(Model)] -- view --> Html[Virtual view]
    Html -- user interaction --> Msg[Message]
    Msg -- update --> Model
    Msg -- update --> Cmd[Commands]
    Cmd -- runtime performs effect --> Msg
```

لا تذهب الأسهم إلا في اتجاه واحد حول الحلقة. لا يستطيع العرض تغيير النموذج، ولا تستطيع دالة التحديث لمس الشاشة أو الشبكة. وبيئة التشغيل الجزء الوحيد الذي يقوم بالإدخال والإخراج، وهذا ما يدع كل ما عداها يكون نقيًا.

## مثال

النموذج، والرسائل، والأوامر للسلة. لاحظ كيف تحمل نتيجة القسيمة الرمز الذي فُحصت له، فيمكن التعرف على إجابة قديمة.

```typescript
export interface Product { sku: string; name: string; priceCents: number }
export interface CartLine { sku: string; quantity: number }

type Remote<T> = { status: "loading" } | { status: "loaded"; data: T } | { status: "failed"; error: string };
type Coupon = { code: string; state: "editing" | "checking" } | { code: string; state: "valid"; percentOff: number } | { code: string; state: "invalid" };

export interface Model {
  readonly products: Remote<readonly Product[]>;
  readonly lines: readonly CartLine[];
  readonly coupon: Coupon;
}

export type Msg =
  | { type: "ProductsLoaded"; products: Product[] }
  | { type: "ProductsFailed"; error: string }
  | { type: "AddToCart"; sku: string }
  | { type: "SetQuantity"; sku: string; quantity: number }
  | { type: "CouponTyped"; code: string }
  | { type: "ApplyCoupon" }
  | { type: "CouponChecked"; code: string; percentOff: number | null };

export type Cmd =
  | { type: "FetchProducts" }
  | { type: "CheckCoupon"; code: string };

export const init: [Model, Cmd[]] = [
  { products: { status: "loading" }, lines: [], coupon: { code: "", state: "editing" } },
  [{ type: "FetchProducts" }],
];
```

دالة التحديث هي سلوك الصفحة كاملًا. وهي نقية، فكل حالة اختبار من سطر واحد.

```typescript
export function update(msg: Msg, model: Model): [Model, Cmd[]] {
  switch (msg.type) {
    case "ProductsLoaded":
      return [{ ...model, products: { status: "loaded", data: msg.products } }, []];
    case "ProductsFailed":
      return [{ ...model, products: { status: "failed", error: msg.error } }, []];
    case "AddToCart": {
      const existing = model.lines.find((l) => l.sku === msg.sku);
      const lines = existing
        ? model.lines.map((l) => (l.sku === msg.sku ? { ...l, quantity: l.quantity + 1 } : l))
        : [...model.lines, { sku: msg.sku, quantity: 1 }];
      return [{ ...model, lines }, []];
    }
    case "SetQuantity": {
      const lines = model.lines
        .map((l) => (l.sku === msg.sku ? { ...l, quantity: Math.max(0, Math.floor(msg.quantity)) } : l))
        .filter((l) => l.quantity > 0);
      return [{ ...model, lines }, []];
    }
    case "CouponTyped":
      return [{ ...model, coupon: { code: msg.code.toUpperCase(), state: "editing" } }, []];
    case "ApplyCoupon":
      if (model.coupon.code === "" || model.lines.length === 0) return [model, []];
      return [{ ...model, coupon: { code: model.coupon.code, state: "checking" } }, [{ type: "CheckCoupon", code: model.coupon.code }]];
    case "CouponChecked":
      if (msg.code !== model.coupon.code || model.coupon.state !== "checking") return [model, []]; // stale reply
      return [
        { ...model, coupon: msg.percentOff === null ? { code: msg.code, state: "invalid" } : { code: msg.code, state: "valid", percentOff: msg.percentOff } },
        [],
      ];
  }
}

export function totals(model: Model): { subtotalCents: number; discountCents: number; freeShipping: boolean } {
  const catalog = model.products.status === "loaded" ? model.products.data : [];
  const subtotalCents = model.lines.reduce((sum, line) => {
    const product = catalog.find((p) => p.sku === line.sku);
    return sum + (product ? product.priceCents * line.quantity : 0);
  }, 0);
  const discountCents = model.coupon.state === "valid" ? Math.round((subtotalCents * model.coupon.percentOff) / 100) : 0;
  return { subtotalCents, discountCents, freeShipping: subtotalCents - discountCents >= 50_00 };
}
```

يصف العرض الشاشة بيانات، مع رسائل مرفقة بالأحداث. ويحل مساعد `h` أدنى وبيئة تشغيل محل DOM الافتراضي في Elm؛ وسيستخدم مشروع حقيقي عارضًا فعالًا بالمقارنة.

```typescript
type VNode = { tag: string; text?: string; attrs?: Record<string, string>; on?: Partial<Record<"click" | "input", (value: string) => Msg>>; children?: VNode[] };
const h = (tag: string, props: Omit<VNode, "tag" | "children"> = {}, children: VNode[] = []): VNode => ({ tag, ...props, children });
const usd = (cents: number) => (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });

export function view(model: Model): VNode {
  if (model.products.status === "loading") return h("p", { text: "Loading products..." });
  if (model.products.status === "failed") return h("p", { text: `Could not load products: ${model.products.error}` });

  const t = totals(model);
  return h("main", {}, [
    h("ul", {}, model.products.data.map((p) =>
      h("li", {}, [h("span", { text: `${p.name} ${usd(p.priceCents)}` }), h("button", { text: "Add", on: { click: () => ({ type: "AddToCart", sku: p.sku }) } })]))),
    h("ul", {}, model.lines.map((line) =>
      h("li", {}, [
        h("span", { text: line.sku }),
        h("input", { attrs: { type: "number", value: String(line.quantity) }, on: { input: (v) => ({ type: "SetQuantity", sku: line.sku, quantity: Number(v) }) } }),
      ]))),
    h("input", { attrs: { value: model.coupon.code, placeholder: "Coupon" }, on: { input: (v) => ({ type: "CouponTyped", code: v }) } }),
    h("button", { text: model.coupon.state === "checking" ? "Checking..." : "Apply", on: { click: () => ({ type: "ApplyCoupon" }) } }),
    ...(model.coupon.state === "invalid" ? [h("p", { text: "That coupon is not valid." })] : []),
    h("p", { text: `Subtotal ${usd(t.subtotalCents)}, discount ${usd(t.discountCents)}` }),
    ...(t.freeShipping ? [h("p", { text: "You qualify for free shipping." })] : []),
  ]);
}
```

بيئة التشغيل الجزء غير النقي الوحيد: تعرض، وترسل، وتحوّل الأوامر إلى طلبات حقيقية.

```typescript
function render(node: VNode, dispatch: (msg: Msg) => void): HTMLElement {
  const el = document.createElement(node.tag);
  if (node.text !== undefined) el.textContent = node.text;
  for (const [name, value] of Object.entries(node.attrs ?? {})) el.setAttribute(name, value);
  if (node.on?.click) { const toMsg = node.on.click; el.addEventListener("click", () => dispatch(toMsg(""))); }
  if (node.on?.input) { const toMsg = node.on.input; el.addEventListener("change", () => dispatch(toMsg((el as HTMLInputElement).value))); }
  for (const child of node.children ?? []) el.append(render(child, dispatch));
  return el;
}

async function perform(cmd: Cmd): Promise<Msg> {
  switch (cmd.type) {
    case "FetchProducts":
      try {
        const res = await fetch("/api/products");
        if (!res.ok) return { type: "ProductsFailed", error: `HTTP ${res.status}` };
        return { type: "ProductsLoaded", products: (await res.json()) as Product[] };
      } catch (e) {
        return { type: "ProductsFailed", error: String(e) };
      }
    case "CheckCoupon": {
      const res = await fetch(`/api/coupons/${encodeURIComponent(cmd.code)}`).catch(() => null);
      const body = res?.ok ? ((await res.json()) as { percentOff: number }) : null;
      return { type: "CouponChecked", code: cmd.code, percentOff: body?.percentOff ?? null };
    }
  }
}

export function start(root: HTMLElement): void {
  let [model, initialCmds] = init;
  const dispatch = (msg: Msg): void => {
    const [next, cmds] = update(msg, model);
    model = next;
    root.replaceChildren(render(view(model), dispatch));
    for (const cmd of cmds) void perform(cmd).then(dispatch);
  };
  root.replaceChildren(render(view(model), dispatch));
  for (const cmd of initialCmds) void perform(cmd).then(dispatch);
}

start(document.getElementById("cart")!);
```

أصبح السباق من بيان المشكلة قاعدة من سطر واحد في `update`: تُتجاهل رسالة `CouponChecked` لرمز لم يعد قيد الفحص. وتُختبر دون متصفح:

```typescript
const [checking] = update({ type: "ApplyCoupon" }, { ...init[0], lines: [{ sku: "TEA-01", quantity: 1 }], coupon: { code: "SUMMER10", state: "editing" } });
const [retyped] = update({ type: "CouponTyped", code: "WINTER5" }, checking);
const [after] = update({ type: "CouponChecked", code: "SUMMER10", percentOff: 10 }, retyped);
console.assert(after.coupon.state === "editing" && after.coupon.code === "WINTER5");
```

## متى تستخدمه

- الحالة مشتركة عبر أجزاء كثيرة من الشاشة ويجب ألا تختلف القيم المشتقة أبدًا.
- تحتاج سلوكًا قابلًا للتكرار: تسجيل الرسائل، وإعادة تشغيل الجلسات، أو التصحيح بالسفر عبر الزمن.
- قد تتسابق النتائج غير المتزامنة مع إجراءات المستخدم وتريد معالجة تلك السباقات في مكان مرئي واحد.
- للغتك دعم جيد للاتحادات الموسومة والمطابقة الشاملة (Elm، وF#، وRust، وTypeScript، وSwift).
- تستطيع طبقة العرض لديك إعادة العرض من الحالة بكفاءة (DOM افتراضي، أو عارض طرفية بالمقارنة، أو واجهة رسومية فورية الوضع).

## متى لا تستخدمه

- عارض منصتك محتفظ بالوضع وأمري، بلا مقارنة. ستكون إعادة بناء عناصر الواجهة مع كل رسالة بطيئة وستفقد التركيز وموضع التمرير؛ يلائم [النموذج والعرض ونموذج العرض](../النموذج-والعرض-ونموذج-العرض/) أو [النموذج والعرض والمقدِّم](../النموذج-والعرض-والمقدِّم/) أفضل.
- الواجهة ثابتة في الغالب ببضعة عناصر تفاعلية معزولة. الحالة المحلية للمكوّن أبسط.
- التحديثات عالية التردد (مقابض السحب، والرسوم المتحركة بستين إطارًا في الثانية) حيث توجيه كل تغيير بكسل عبر دالة تحديث عامة مهدر. أبقِ تلك في حالة محلية.
- فريقك غير مألوف بالبيانات غير القابلة للتغيير والاتحادات الموسومة والتطبيق صغير؛ سيهيمن منحنى التعلم.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| مصدر حقيقة واحد؛ لا تستطيع القيم المشتقة الاختلاف | يحتاج كل تفاعل نوع رسالة وفرع تحديث |
| التحديث والعرض نقيان وتافها الاختبار | يحتاج العرض من الصفر عارضًا فعالًا |
| يجعل سجل الرسائل العلل قابلة للتكرار والتصحيح | تحتاج التطبيقات الكبيرة تفكيكًا متعمدًا للنموذج والرسائل |
| الآثار الجانبية صريحة، بيانات معادة | الحالة المحلية العابرة (التحويم، والتركيز) محرجة التوجيه عامًا |
| تُعالج السباقات في دالة مرئية واحدة | التحديثات غير القابلة للتغيير للبنى العميقة مطولة دون مساعدات |

التوتر المحوري بين المركزية والمحلية. توجيه كل شيء عبر دالة تحديث واحدة هو ما يجعل السلوك متوقعًا وقابلًا لإعادة التشغيل، وهو أيضًا ما يجعل تطبيقًا كبيرًا يبدو عبارة switch عملاقة واحدة. احسمه بالتداخل: قسّم النموذج والرسائل حسب الميزة، وأعطِ كل ميزة تحديثها وعرضها الخاصين، وركّبها في أب، مع ترك الحالة المحلية العابرة حقًا (قائمة منسدلة مفتوحة) في طبقة العرض.

## ملاحظات التنفيذ

- **مذج البيانات البعيدة اتحادًا.** يتفوق `loading | loaded | failed` على ثلاث قيم منطقية قد تتناقض.
- **اجعل الرسائل حقائق بصيغة الماضي أو نوايا واضحة.** تُقرأ `CouponChecked` و`AddToCart` جيدًا في سجل؛ ولا تخبرك `SetState` بشيء.
- **وسّم النتائج غير المتزامنة** بما يعرّف الطلب (رمز القسيمة أعلاه، أو عداد طلبات)، حتى يمكن إسقاط الإجابات القديمة.
- **أبقِ الأوامر بيانات.** لحظة تستدعي دالة التحديث `fetch` مباشرة، تفقد النقاء وقابلية الاختبار.
- **الاشتراكات** (المؤقتات، ورسائل WebSocket، وتغيير حجم النافذة) نوع ثالث من المدخلات في Elm؛ مذجها مصادر رسائل تسجلها بيئة التشغيل.
- **اختبر التحديث جدولًا.** بإعطاء نموذج ورسالة، أكّد النموذج التالي والأوامر. ولا حاجة لمحاكيات.
- **استخدم عبارات switch شاملة.** مع الوضع الصارم في TypeScript ونوع إعادة اتحادي، تكون الحالة المفقودة خطأ ترجمة.

## استخدامات معروفة

- Elm، حيث نشأ النمط وحيث تفرضه بيئة التشغيل.
- Redux، التي تنسب Elm مؤثرًا في توثيقها؛ والمختزِل في Redux دالة تحديث بلا أوامر مدمجة.
- Elmish لـF#، وFabulous، التي تطبقه على تطبيقات الهاتف وسطح المكتب.
- Bubble Tea، إطار Go لواجهات مستخدم الطرفية قائم على معمارية Elm.
- Iced، مكتبة واجهات رسومية في Rust مستلهمة من Elm.
- The Composable Architecture لـSwift، التي تستقي من Elm وRedux.

## أنماط ذات صلة

- [المُختزِل](../المُختزِل/): الدالة النقية `(state, action) => state` في قلب تحديث MVU.
- [فلَكس](../فلَكس/): المعمارية أحادية الاتجاه لدى Facebook بمرسل ومخازن؛ لدى MVU مخزن واحد ولا مرسل منفصل.
- [النموذج والعرض والمتحكم](../النموذج-والعرض-والمتحكم/): نموذج قابل للتغيير بمراقبين، بدلًا من حالة غير قابلة للتغيير ورسائل.
- [النموذج والعرض ونموذج العرض](../النموذج-والعرض-ونموذج-العرض/): نموذج عرض قابل للتغيير بروابط ثنائية الاتجاه؛ وMVU أحادي الاتجاه بصرامة.
- [نواة وظيفية، غلاف أمري](../نواة-وظيفية-غلاف-أمري/): التصميم العام الذي يطبقه MVU، مع بيئة التشغيل غلافًا.
- [الدالة النقية](../الدالة-النقية/): ما يجب أن يكونه العرض والتحديث.
- [نوع البيانات الجبري](../نوع-البيانات-الجبري/): الطريقة الطبيعية لتنميط الرسائل وحالات النموذج.
- [مصادر الأحداث](../مصادر-الأحداث/): سجل الرسائل في MVU قريب صغير في الذاكرة لمخزن الأحداث.

## المراجع وقراءات إضافية

- Evan Czaplicki والمساهمون، «The Elm Architecture»، *An Introduction to Elm*. <https://guide.elm-lang.org/architecture/>
- «Commands and Subscriptions»، *An Introduction to Elm*. <https://guide.elm-lang.org/effects/>
- Evan Czaplicki، «A Farewell to FRP»، elm-lang.org، 2016. <https://elm-lang.org/news/farewell-to-frp>
- توثيق Redux، «Prior Art». <https://redux.js.org/understanding/history-and-design/prior-art>
- توثيق Redux، «Three Principles». <https://redux.js.org/understanding/thinking-in-redux/three-principles>
- توثيق Elmish. <https://elmish.github.io/elmish/>
- Bubble Tea، Charm. <https://github.com/charmbracelet/bubbletea>
- Point-Free، «The Composable Architecture». <https://github.com/pointfreeco/swift-composable-architecture>
- ويكيبيديا، «Elm (programming language)». <https://en.wikipedia.org/wiki/Elm_(programming_language)>
