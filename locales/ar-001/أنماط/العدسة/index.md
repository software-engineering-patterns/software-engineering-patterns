---
title: العدسة
slug: العدسة
category: functional
kind: pattern
summary: زوج قارئ وضابط من الدرجة الأولى قابل للتركيب يركّز على جزء واحد من بنية غير قابلة للتغيير، فتستطيع قراءة الحقول العميقة وتحديثها بلا نسخ مكتوب يدويًا.
aliases:
  - العدسة
  - المرجع الوظيفي
  - البصريات
  - Lens
  - Functional reference
  - Optic
tags:
  - immutability
  - composition
  - functional-programming
  - state-management
related:
  - الكائن-غير-القابل-للتغيير
  - النسخ-عند-الكتابة
  - تركيب-الدوال
  - الدالة-عالية-الرتبة
  - المُختزِل
  - نوع-البيانات-الجبري
  - الدالة-النقية
---
# العدسة

## ملخص

العدسة قيمة تعرف كيف تستخرج جزءًا واحدًا من بنية أكبر وكيف تنتج بنية جديدة بذلك الجزء مستبدلًا. ولأن العدسات قيم عادية، تستطيع تركيبها: عدسة من طلب إلى عنوان شحنه، مركبة مع عدسة من عنوان إلى رمزه البريدي، هي عدسة من طلب إلى رمزه البريدي. وتجعل العدسات التحديثات العميقة لـ[الكائنات غير القابلة للتغيير](https://en.wikipedia.org/wiki/Immutable_object) قصيرة، وآمنة، وقابلة لإعادة الاستخدام.

## أسماء أخرى

المرجع الوظيفي (functional reference). تنتمي العدسات إلى عائلة أوسع تُسمى البصريات (optics)، تتضمن أيضًا المواشير (prisms، لحالة واحدة من نوع مجموع)، والاختياريات (optionals، لجزء قد يغيب)، والاجتيازات (traversals، لأجزاء كثيرة دفعة واحدة).

## الغرض

فصل سؤال «أين في هذه البنية؟» عن سؤال «أي تغيير؟»، وجعل «أين» قيمة قابلة لإعادة الاستخدام وقابلة للتركيب تخضع لقوانين بسيطة.

## المشكلة

تحتفظ واجهة الدفع الأمامية لديك بحالتها بيانات غير قابلة للتغيير، كما تشجع Redux والمكتبات المشابهة. تبدو الحالة هكذا: يحمل الدفع طلبًا؛ ويحمل الطلب عميلًا، وكتلة شحن، وأسطر عناصر؛ وتحمل كتلة الشحن عنوانًا؛ ويحمل العنوان رمزًا بريديًا.

يصحح المستخدم الرمز البريدي. في عالم قابل للتغيير هذا سطر واحد، `state.order.shipping.address.postalCode = "94107"`. وفي عالم غير قابل للتغيير يجب أن تعيد بناء كل كائن على المسار:

```text
{ ...state, order: { ...state.order, shipping: { ...state.order.shipping,
  address: { ...state.order.shipping.address, postalCode: "94107" } } } }
```

هذه أربعة مستويات من الانتشار لحقل واحد، ويتكرر شكل المسار مرتين: مرة للقراءة ومرة للكتابة. والآن اضرب في كل حقل يستطيع المستخدم تعديله، وكل مختزل يلمس الشحن، وكل إعادة هيكلة تنقل `address` مستوى للأعلى أو للأسفل. وكل نسخة فرصة لنشر الأصل الخاطئ، أو إسقاط شقيق، أو التعديل عرضًا. وتُلطّخ المعرفة «يعيش الرمز البريدي عند الطلب، فالشحن، فالعنوان» عبر عشرات المختزلات بدلًا من أن تعيش في مكان واحد.

## السياق والقوى المؤثرة

- **عدم القابلية للتغيير قيّمة.** تعطيك اكتشاف تغيير رخيصًا، وتصحيحًا بالسفر عبر الزمن، ومشاركة آمنة بين الخيوط أو المكونات.
- **تجعل عدم القابلية للتغيير التحديثات العميقة مسهبة.** يجب نسخ كل مستوى على المسار يدويًا.
- **المسارات معرفة.** مكان عيش الحقل حقيقة عن نموذج بياناتك ينبغي أن يُنص عليها مرة.
- **ينبغي أن تتركب التحديثات.** إن استطعت تحديث عنوان، واستطعت الوصول إلى عنوان من طلب، فينبغي أن تحصل على «حدّث عنوان طلب» مجانًا.
- **أمان الأنواع مهم.** المسارات النصية مثل `"order.shipping.address.postalCode"` قصيرة لكنها غير مفحوصة.
- **ألفة الفريق محدودة.** تحمل مكتبات البصريات الكاملة مفردات كثيرة.

## الحل

مثّل التركيز على جزء `A` من كلٍّ `S` زوجَ دوال:

- `get: (s: S) => A` تقرأ الجزء.
- `set: (a: A) => (s: S) => S` تُرجع كلًّا جديدًا بالجزء مستبدلًا، تاركةً الأصل دون مساس.

ومن هاتين تشتق `modify` (وتُسمى أيضًا `over`)، التي تطبّق دالة على الجزء المركّز عليه. وتتركب العدسات: بمعطى `Lens<S, A>` و`Lens<A, B>` تبني `Lens<S, B>` تقرأ `get` فيها عبر الاثنتين وتعيد `set` فيها بناء المستويين.

تخضع العدسة حسنة السلوك لثلاثة قوانين، سمّاها Foster وزملاؤه في عملهم على التحويلات ثنائية الاتجاه:

- **GetPut**: ضبط ما حصلت عليه للتو لا يغيّر شيئًا. `set(get(s))(s)` تساوي `s`.
- **PutGet**: تحصل على ما ضبطته. `get(set(a)(s))` تساوي `a`.
- **PutPut**: الضبط الثاني يكتب فوق الأول. `set(b)(set(a)(s))` تساوي `set(b)(s)`.

المشاركون:

- **الكل** (`S`): بنية غير قابلة للتغيير، مثل حالة الدفع.
- **الجزء** (`A`): الحقل المركّز عليه أو الرؤية المشتقة.
- **العدسة**: زوج القراءة والضبط.
- **المُجمِّعات**: `compose` و`modify`، وبوانٍ مثل `prop` تبني عدسات لمفاتيح الكائنات.
- **العملاء**: المختزلات، ومعالجات النماذج، والاختبارات التي تستخدم العدسات بدلًا من النسخ المكتوبة يدويًا.

## البنية

```mermaid
flowchart LR
    S[Checkout] -->|orderL| O[Order]
    O -->|shippingL| SH[Shipping]
    SH -->|addressL| A[Address]
    A -->|postalCodeL| P[postalCode]
    S -.->|"compose(orderL, shippingL, addressL, postalCodeL)"| P
```

كل سهم مصمت عدسة صغيرة تعرف مستوى واحدًا. والسهم المتقطع تركيبها: عدسة واحدة تقرأ الرمز البريدي وتكتبه من أعلى الحالة. وتسافر التحديثات صعودًا عبر السلسلة، وكل مستوى ينسخ نفسه فقط، فالفروع غير ذات الصلة من الشجرة تُتشارك، لا تُستنسخ.

## مثال

عدة عدسات دنيا:

```typescript
interface Lens<S, A> {
  readonly get: (whole: S) => A;
  readonly set: (part: A) => (whole: S) => S;
}

const lens = <S, A>(get: (s: S) => A, set: (a: A) => (s: S) => S): Lens<S, A> => ({ get, set });

const prop = <S, K extends keyof S>(key: K): Lens<S, S[K]> =>
  lens(
    (s) => s[key],
    (a) => (s) => ({ ...s, [key]: a }),
  );

function compose<S, A, B>(ab: Lens<S, A>, bc: Lens<A, B>): Lens<S, B>;
function compose<S, A, B, C>(ab: Lens<S, A>, bc: Lens<A, B>, cd: Lens<B, C>): Lens<S, C>;
function compose<S, A, B, C, D>(ab: Lens<S, A>, bc: Lens<A, B>, cd: Lens<B, C>, de: Lens<C, D>): Lens<S, D>;
function compose(...lenses: Lens<any, any>[]): Lens<any, any> {
  return lenses.reduce((outer, inner) =>
    lens(
      (s) => inner.get(outer.get(s)),
      (b) => (s) => outer.set(inner.set(b)(outer.get(s)))(s),
    ),
  );
}

const modify =
  <S, A>(l: Lens<S, A>) =>
  (f: (a: A) => A) =>
  (s: S): S =>
    l.set(f(l.get(s)))(s);
```

نموذج المجال وعدساته، مصرّح بها مرة بجانب الأنواع:

```typescript
interface Address { readonly line1: string; readonly city: string; readonly postalCode: string; readonly country: string }
interface Shipping { readonly method: "standard" | "express"; readonly address: Address }
interface LineItem { readonly sku: string; readonly quantity: number; readonly unitPriceCents: number }
interface Order { readonly id: string; readonly shipping: Shipping; readonly items: readonly LineItem[] }
interface Checkout { readonly order: Order; readonly step: "cart" | "shipping" | "payment" }

const orderL = prop<Checkout, "order">("order");
const shippingL = prop<Order, "shipping">("shipping");
const addressL = prop<Shipping, "address">("address");
const methodL = prop<Shipping, "method">("method");
const itemsL = prop<Order, "items">("items");

const shippingAddressL = compose(orderL, shippingL, addressL);
const postalCodeL = compose(shippingAddressL, prop<Address, "postalCode">("postalCode"));
const shippingMethodL = compose(orderL, shippingL, methodL);
const orderItemsL = compose(orderL, itemsL);

// A lens to the item with a given SKU, for items known to be present.
const itemBySku = (sku: string): Lens<readonly LineItem[], LineItem> =>
  lens(
    (items) => {
      const found = items.find((i) => i.sku === sku);
      if (!found) throw new Error(`no line item ${sku}`);
      return found;
    },
    (item) => (items) => items.map((i) => (i.sku === sku ? item : i)),
  );
```

تصبح المختزلات أسطرًا مفردة تنص على النية، لا التمديدات:

```typescript
type CheckoutAction =
  | { type: "postalCodeChanged"; postalCode: string }
  | { type: "expressSelected" }
  | { type: "quantityChanged"; sku: string; quantity: number };

function checkoutReducer(state: Checkout, action: CheckoutAction): Checkout {
  switch (action.type) {
    case "postalCodeChanged":
      return postalCodeL.set(action.postalCode.trim().toUpperCase())(state);
    case "expressSelected":
      return shippingMethodL.set("express")(state);
    case "quantityChanged": {
      const quantityL = compose(orderItemsL, itemBySku(action.sku), prop<LineItem, "quantity">("quantity"));
      return modify(quantityL)(() => Math.max(0, action.quantity))(state);
    }
  }
}

const initial: Checkout = {
  step: "shipping",
  order: {
    id: "ord_1042",
    shipping: { method: "standard", address: { line1: "1 Market St", city: "San Francisco", postalCode: "94105", country: "US" } },
    items: [{ sku: "MUG-01", quantity: 1, unitPriceCents: 1200 }],
  },
};

const next = checkoutReducer(initial, { type: "postalCodeChanged", postalCode: " 94107 " });
console.log(postalCodeL.get(next)); // "94107"
console.log(next.order.items === initial.order.items); // true: untouched branches are shared
```

تصنع القوانين اختبار خصائص جيدًا لكل عدسة تكتبها يدويًا:

```typescript
function checkLensLaws<S, A>(l: Lens<S, A>, s: S, a: A, b: A, eq: (x: unknown, y: unknown) => boolean): boolean {
  const getPut = eq(l.set(l.get(s))(s), s);
  const putGet = eq(l.get(l.set(a)(s)), a);
  const putPut = eq(l.set(b)(l.set(a)(s)), l.set(b)(s));
  return getPut && putGet && putPut;
}
```

## متى تستخدمه

- حين تبقي حالة التطبيق غير قابلة للتغيير (Redux، ومعماريات بأسلوب Elm، والإسقاطات المبنية على مصادر الأحداث) وتحدّث حقولًا أعمق من مستوى أو مستويين.
- حين تلمس عدة مختزلات أو معالجات المسار المتداخل نفسه، وتريد التصريح بذلك المسار مرة.
- حين تريد كتابة شيفرة عامة على «حقل ما من بنية ما»، مثل مكتبة نماذج تربط المدخلات بحقول اعتباطية.
- حين تعمل في لغة بدعم بصريات جيد (lens في Haskell، وMonocle في Scala، وmonocle-ts في TypeScript) ويعرف الفريق المفردات أصلًا.
- حين تحتاج رؤى ثنائية الاتجاه: اعرض بنية بشكل واكتب التعديلات عائدةً إلى الأصل، وهي المشكلة التي شرع Foster وزملاؤه في حلها.

## متى لا تستخدمه

- حين تكون البنية مسطحة أو ضحلة. فانتشار الكائن لمستوى واحد أوضح من عدسة.
- حين تعدّل في المكان على أي حال، أو تستخدم مساعد نسخ عند الكتابة مثل Immer يتيح لك كتابة «تعديلات» على مسودة. فخلط ذلك مع العدسات يعطي طريقتين لفعل الشيء نفسه.
- حين لا يكون التركيز حاضرًا دائمًا (حقل اختياري، أو فرع واحد من اتحاد). فالعدسة العادية يجب أن ترمي أو تكذب؛ استخدم اختياريًا أو موشورًا، أو شيفرة عادية.
- حين يكون الفريق غير مألوف بالبصريات وفي قاعدة الشيفرة تحديثات عميقة قليلة فقط. فكلفة التجريد تفوق التوفير.
- حين يكون الأداء حرجًا في حلقة ساخنة. تخصص العدسات المركبة إغلاقات وكائنات وسيطة؛ نمّط قبل أن تمد يدك إليها هناك.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تصبح التحديثات العميقة غير القابلة للتغيير تعبيرًا واحدًا. | تجريد آخر للتعلم، خاصةً حين تظهر المواشير والاجتيازات. |
| تُسمى المسارات إلى نموذج البيانات وتُعاد استخدامها. | قد تكون رسائل الخطأ من مكتبات البصريات كثيفة العمومية صعبة القراءة. |
| التركيب آلي ومفحوص الأنواع. | تحتاج التركيزات الجزئية (الحقول الغائبة، وحالات الاتحاد) بصريات أخرى، وإلا كسرت العدسة قوانينها. |
| العدسات الملتزمة بالقوانين سهلة الاختبار بالخصائص. | عبء وقت تشغيل صغير من الإغلاقات والنسخ. |
| تُتشارك الفروع غير المتغيرة بنيويًا. | قد تنتهك دوال `set` المكتوبة يدويًا القوانين بصمت. |

التوتر المحوري بين أداة صغيرة حادة ونظرية عميقة عامة. حفنة عدسات مكتوبة يدويًا على نموذج معروف سهلة الشرح وتزيل معظم ألم التحديثات المتداخلة. والتسلسل الهرمي الكامل للبصريات (العدسات، والمواشير، والاجتيازات، والتماثلات، وترميزاتها المبنية على profunctor أو van Laarhoven) أقوى بكثير، لكنه أيضًا مفردات يجب أن يتشاركها الفريق كله. ابدأ صغيرًا ولا تنمُ إلا حين تجهد النسخة البسيطة بوضوح.

## ملاحظات التنفيذ

- **الترميزات.** زوج القارئ والضابط المعروض هنا الأبسط. تستخدم مكتبة lens في Haskell ترميز van Laarhoven، حيث العدسة دالة واحدة متعددة الأشكال على دالّي، فيركّب تركيب الدوال العادي العدسات. وتعمم بصريات profunctor هذا أكثر. ولا تحتاج أيًّا منهما للحصول على الفائدة العملية.
- **العدسات المشتقة.** تستطيع العدسة التركيز على رؤية محسوبة (مثلًا سعر بالدولار مدعوم بالسنتات)، ما دامت القوانين صامدة. افحصها؛ فالتقريب كثيرًا ما يكسر PutGet.
- **التركيزات الجزئية.** ترمي `itemBySku` أعلاه حين يكون العنصر مفقودًا، وهذا يكسر الكلية. ينبغي أن تستخدم شيفرة الإنتاج اختياريًا (عدسة قد تخطئ) أو تُرجع البنية دون تغيير، بحسب دلالاتك.
- **تجنب النسخ غير الضرورية.** تستطيع `set` التي تكتب القيمة نفسها إرجاع الكائن الأصلي، ما يبقي فحوص المساواة المرجعية في أطر واجهات المستخدم رخيصة.
- **ضع العدسات بجانب الأنواع.** التصريح بالعدسات بجانب النموذج يجعلها جزءًا من واجهته العامة، وتخفق إعادة تسمية حقل في الترجمة في مكان واحد.
- **المكتبات.** توفر monocle-ts عدسات، ومواشير، واختياريات، واجتيازات لـTypeScript، بمساعدات تبني عدسة من مسار خصائص وتزيل معظم الشيفرة المتكررة.

## استخدامات معروفة

- حزمة lens في Haskell من Edward Kmett أشمل مكتبة بصريات وروّجت ترميز van Laarhoven.
- يوفر Monocle بصريات لـScala.
- تجلب monocle-ts النموذج نفسه إلى TypeScript.
- استخدمت لغة Boomerang ومُزامِن Harmony، من University of Pennsylvania، العدسات للتحويلات ثنائية الاتجاه على السلاسل والأشجار.
- كثيرًا ما تقرن مكتبات حالة الواجهات الأمامية في تقاليد Redux وElm محددًا بمحدّث للمسار نفسه، وهذه عدسة إلا في الاسم.

## أنماط ذات صلة

- [الكائن غير القابل للتغيير](../الكائن-غير-القابل-للتغيير/): توجد العدسات لجعل البيانات غير القابلة للتغيير لطيفة التحديث.
- [النسخ عند الكتابة](../النسخ-عند-الكتابة/): الأسلوب البديل (مسودات Immer، والمجموعات الدائمة) للمشكلة نفسها، مقايضًا المسارات الصريحة بشيفرة على شكل تعديلات.
- [تركيب الدوال](../تركيب-الدوال/): تركيب العدسات تركيب للتركيز، وفي ترميز van Laarhoven هو حرفيًا تركيب دوال.
- [الدالة عالية الرتبة](../الدالة-عالية-الرتبة/): تأخذ `modify` دالة وتُرجع دالة؛ وتُبنى العدسات من مثل هذه المُجمِّعات.
- [المُختزِل](../المُختزِل/): العميل الرئيسي للعدسات في إدارة حالة الواجهات الأمامية.
- [نوع البيانات الجبري](../نوع-البيانات-الجبري/): تركّز العدسات على حقول أنواع الضرب، بينما تركّز المواشير على حالات أنواع المجموع.
- [الدالة النقية](../الدالة-النقية/): `get` و`set` نقيتان، وهذا ما يجعل القوانين ذات معنى.

## المراجع وقراءات إضافية

- J. Nathan Foster وMichael B. Greenwald وJonathan T. Moore وBenjamin C. Pierce وAlan Schmitt، «Combinators for bidirectional tree transformations: A linguistic approach to the view-update problem»، *ACM Transactions on Programming Languages and Systems* 29(3)، 2007.
- Edward Kmett، توثيق حزمة lens، Hackage. <https://hackage.haskell.org/package/lens>
- Twan van Laarhoven، «CPS based functional references»، 2009. الترميز وراء مكتبة lens في Haskell. <https://www.twanvl.nl/blog/haskell/cps-functional-references>
- Matthew Pickering وJeremy Gibbons وNicolas Wu، «Profunctor Optics: Modular Data Accessors»، *The Art, Science, and Engineering of Programming* 1(2)، 2017.
- Chris Penner، *Optics By Example*، Leanpub. <https://leanpub.com/optics-by-example>
- monocle-ts، بصريات وظيفية لـTypeScript. <https://github.com/gcanti/monocle-ts>
- Monocle، مكتبة بصريات لـScala. <https://www.optics.dev/Monocle/>
- توثيق Redux، «Immutable Update Patterns». المشكلة التي تحلها العدسات، موصوفة من الجانب الآخر. <https://redux.js.org/usage/structuring-reducers/immutable-update-patterns>
- ويكيبيديا، «Bidirectional transformation». <https://en.wikipedia.org/wiki/Bidirectional_transformation>
