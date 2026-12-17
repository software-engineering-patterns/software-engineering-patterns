---
title: نوع الخيار
slug: نوع-الخيار
category: functional
kind: pattern
summary: مثّل قيمة قد تغيب بنوع صريح، إما Some(value) أو None، فيجعل المترجم كل مستدعٍ يعالج الحالة المفقودة بدلًا من ترك null يتسلل.
aliases:
  - نوع الخيار
  - ربما
  - الاختياري
  - Option Type
  - Maybe
  - Optional
tags:
  - functional-programming
  - type-safety
  - null-safety
  - error-handling
related:
  - نوع-النتيجة
  - الكائن-الفارغ
  - الدالّي
  - الموناد
  - نوع-البيانات-الجبري
  - اجعل-الحالات-غير-القانونية-غير-قابلة-للتمثيل
  - الحالة-الخاصة
  - حلّل-لا-تتحقق
---
# نوع الخيار

## ملخص

يغلّف نوع الخيار قيمة قد لا توجد. القيمة من النوع `Option<A>` إما `Some(a)` أو `None`، ولا تستطيع استخدام `a` بالداخل دون أن تقول أولًا ماذا يحدث حين لا توجد. ينتقل الغياب من احتمال غير مرئي في كل مرجع ([المؤشر الفارغ](https://en.wikipedia.org/wiki/Null_pointer)) إلى توقيع النوع، حيث يفحصه المترجم. وفي TypeScript، يعطيك `T | undefined` تحت `strictNullChecks` معظم هذا أصلًا؛ ويستحق `Option` الصريح مكانه حين يجب أن يتداخل الغياب، أو يسافر عبر الشيفرة العامة، أو يُسلسل مع قيم مغلفة أخرى.

## أسماء أخرى

ربما (Maybe، في Haskell وElm)، والاختياري (Optional، في Java وSwift)، وOption (في Rust وScala وF# وOCaml). و`T?` في Swift و`T?` في Kotlin [أنواع قابلة للفراغ](https://en.wikipedia.org/wiki/Nullable_type) يفحصها المترجم، وهو تصميم وثيق الصلة.

## الغرض

جعل «قد لا تكون هنا قيمة» جزءًا من النوع، حتى يكون الغياب مرئيًا عند كل استخدام، ومعالجًا بالضبط حيث يهم، ومستحيل النسيان.

## المشكلة

تشحن خدمة تجارة إلكترونية الطلبات. قد يكون لكل طلب عنوان شحنه الخاص؛ وإن لم يكن، يُستخدم العنوان الافتراضي للعميل؛ وإن لم يكن للعميل أيٌّ منهما، يجب أن ينتظر الطلب حتى يضيف العميل واحدًا. تبدو الشيفرة التي تختار العنوان غير مؤذية:

```typescript
function shippingAddressFor(order: Order): Address {
  return order.shippingAddress || customers.get(order.customerId).defaultAddress;
}
```

هناك ثلاث طرق ليخفق هذا وقت التشغيل، ولا تلميح لأيٍّ منها في التوقيع. قد يُرجع البحث عن العميل `undefined` لحساب محذوف، و`.defaultAddress` على `undefined` يرمي خطأً. وقد يكون العنوان الافتراضي نفسه `null`، فتعد الدالة بـ`Address` وتُرجع `null`، ويحدث الانهيار بعد ثلاثة استدعاءات في طابعة الملصقات. ويعامل `||` حقل السلسلة الفارغة مفقودًا، وهذا قد يكون أو لا يكون ما قصده أحد.

سمّى Tony Hoare، الذي قدّم المراجع الفارغة في ALGOL W في 1965، القرار لاحقًا «خطأ المليار دولار»، لأن كل نوع مرجعي يتضمن بهدوء قيمة ليست حقًا من ذلك النوع. والمشكلة الأعمق ليست null نفسه؛ بل أن النوع `Address` لا يقول شيئًا عما إذا كنت ستحصل على واحد فعلًا.

تظهر مشكلة ثانية أدق في الذاكرة المؤقتة للخدمة نفسها. تُخزّن ملفات العملاء مؤقتًا، بما في ذلك حقيقة أن عميلًا غير موجود (التخزين المؤقت السلبي)، حتى لا تصيب عمليات البحث المتكررة عن حساب محذوف قاعدة البيانات. ومع `Map<string, Profile | undefined>`، يُرجع `cache.get(id)` القيمة `undefined` لـ«غير مخزّن» و«مخزّن مفقودًا» معًا. فينهار نوعان مختلفان من الغياب في واحد.

## السياق والقوى المؤثرة

- **الغياب طبيعي.** تخطئ عمليات البحث، وتُحذف الحقول الاختيارية، ولا تجد عمليات البحث شيئًا. هذه ليست أخطاءً.
- **الغياب سهل النسيان.** إن لم يُظهره النوع، فعلى كل مستدعٍ أن يتذكره، وبعضهم لن يفعل.
- **يعتمد البديل الصحيح على المستدعي.** يستخدم مستدعٍ قيمة افتراضية، ويطالب آخر المستخدم، ويتخطى ثالث العنصر.
- **قد يتداخل الغياب.** «لم يُبحث عنه بعد» و«بُحث عنه ولم يوجد» حالتان مختلفتان.
- **يجب ألا تبتلع الشيفرة العامة الغياب.** لا يستطيع `find<T>` على قائمة من `T | undefined` تمييز عنصر مفقود من عنصر هو `undefined`.
- **الراحة مهمة.** إن كانت معالجة الحالة المفقودة خرقاء، فسيتخلص منها المطورون بالتحويل القسري.

## الحل

أعطِ الغياب نوعه الخاص، [اتحادًا موسومًا](https://en.wikipedia.org/wiki/Tagged_union) من حالتين، `Some` تحمل قيمة و`None` لا تحمل شيئًا. تُرجع الدوال التي قد لا تنتج قيمة `Option<A>` بدلًا من `A`. ولا يستطيع المستدعون الوصول إلى القيمة دون معالجة `None`، إما بالمطابقة على الحالتين أو باستخدام المُجمِّعات:

- `map(f)` تحوّل القيمة إن حضرت (Option [الدالّي](../الدالّي/)).
- `flatMap(f)` تسلسل بحثًا آخر قد يغيب أيضًا (Option [الموناد](../الموناد/)).
- `getOrElse(default)` توفر بديلًا عند النقطة التي يعرف فيها المستدعي ما ينبغي أن يكون.
- `orElse(alternative)` تجرب مصدرًا آخر.
- `match({ some, none })` تعالج الحالتين صراحةً.

المشاركون:

- **`Option<A>`**: نوع الاتحاد.
- **`Some<A>`** و**`None`**: حالتاه.
- **البواني**: `some(a)` و`none` و`fromNullable(x)`، التي تحوّل `null` و`undefined` من العالم الخارجي عند الحد.
- **المُجمِّعات**: `map` و`flatMap` و`getOrElse` و`orElse` و`match`.

يتعلق Option بالغياب بلا سبب. وإن احتاج المستدعي معرفة لماذا لا توجد قيمة (لم توجد، أو ممنوعة، أو انتهت مهلتها)، فاستخدم [نوع النتيجة](../نوع-النتيجة/) بدلًا من ذلك. وإن كان ينبغي ألا يضطر المستدعي للتفكير في الغياب إطلاقًا لوجود سلوك محايد، فقد يناسب [الكائن الفارغ](../الكائن-الفارغ/) أو [الحالة الخاصة](../الحالة-الخاصة/) أفضل.

## البنية

```mermaid
classDiagram
    class Option~A~ {
        <<union>>
        +map(f) Option~B~
        +flatMap(f) Option~B~
        +getOrElse(fallback) A
    }
    class Some~A~ {
        +kind: "some"
        +value: A
    }
    class None {
        +kind: "none"
    }
    Option <|-- Some
    Option <|-- None
```

`Option<A>` واحد بالضبط من شكلين. تحمل `Some` القيمة؛ ولا تحمل `None` شيئًا. تنظر المُجمِّعات إلى الوسم: على `Some` تطبّق الدالة، وعلى `None` تمرر `None` دون مساس، فتتوقف سلسلة عمليات البحث بهدوء عند أول إخفاق. ولا يقرر ما يُفعل بـ`None` إلا المستهلك الأخير.

## مثال

تنفيذ `Option` صغير. في TypeScript يكفي اتحاد مميَّز زائد بضع دوال؛ لا حاجة إلى تسلسل فئات هرمي.

```typescript
type Option<A> = { readonly kind: "some"; readonly value: A } | { readonly kind: "none" };

const some = <A>(value: A): Option<A> => ({ kind: "some", value });
const none: Option<never> = { kind: "none" };
const fromNullable = <A>(a: A | null | undefined): Option<A> => (a == null ? none : some(a));

const Option = {
  map: <A, B>(oa: Option<A>, f: (a: A) => B): Option<B> => (oa.kind === "some" ? some(f(oa.value)) : none),
  flatMap: <A, B>(oa: Option<A>, f: (a: A) => Option<B>): Option<B> => (oa.kind === "some" ? f(oa.value) : none),
  orElse: <A>(oa: Option<A>, alternative: () => Option<A>): Option<A> => (oa.kind === "some" ? oa : alternative()),
  getOrElse: <A>(oa: Option<A>, fallback: () => A): A => (oa.kind === "some" ? oa.value : fallback()),
  match: <A, R>(oa: Option<A>, cases: { some: (a: A) => R; none: () => R }): R =>
    oa.kind === "some" ? cases.some(oa.value) : cases.none(),
};
```

تقول دوال المجال في توقيعاتها إنها قد لا تجد شيئًا:

```typescript
interface Address { line1: string; city: string; postalCode: string; country: string }
interface Customer { id: string; email: string; defaultAddress: Address | null }
interface Order { id: string; customerId: string; shippingAddress?: Address }

const customers = new Map<string, Customer>();

const findCustomer = (id: string): Option<Customer> => fromNullable(customers.get(id));
const defaultAddressOf = (c: Customer): Option<Address> => fromNullable(c.defaultAddress);

function shippingAddressFor(order: Order): Option<Address> {
  return Option.orElse(fromNullable(order.shippingAddress), () =>
    Option.flatMap(findCustomer(order.customerId), defaultAddressOf),
  );
}
```

يقرر المستدعي ما يعنيه الغياب له. تحجز مهمة التنفيذ الطلب؛ وتُظهر صفحة الطلب مطالبة:

```typescript
type FulfillmentStep = { action: "print-label"; address: Address } | { action: "hold"; reason: string };

const nextStep = (order: Order): FulfillmentStep =>
  Option.match<Address, FulfillmentStep>(shippingAddressFor(order), {
    some: (address) => ({ action: "print-label", address }),
    none: () => ({ action: "hold", reason: "Waiting for the customer to add a shipping address" }),
  });

const addressLine = (order: Order): string =>
  Option.getOrElse(
    Option.map(shippingAddressFor(order), (a) => `${a.line1}, ${a.city} ${a.postalCode}`),
    () => "No shipping address yet",
  );
```

مشكلة الذاكرة المؤقتة هي حيث يتفوق `Option` الصريح على `T | undefined`، لأن الخيارات تتداخل والاتحادات لا. تعني `undefined` من الخريطة «غير مخزّن»؛ وتعني `none` مخزّنة «تحققنا، ولا يوجد مثل هذا العميل»:

```typescript
interface Profile { customerId: string; displayName: string }
declare function loadProfile(id: string): Promise<Profile | null>;

const profileCache = new Map<string, Option<Profile>>();

async function getProfile(id: string): Promise<Option<Profile>> {
  const cached = profileCache.get(id);
  if (cached !== undefined) return cached; // a hit, possibly a cached "not found"
  const loaded = fromNullable(await loadProfile(id));
  profileCache.set(id, loaded);
  return loaded;
}
```

للحالات البسيطة، تحصل TypeScript الاصطلاحية على معظم الفائدة بلا غلاف إطلاقًا. مع تفعيل `strictNullChecks`، `Address | undefined` نوع خيار يفرضه المترجم، والتسلسل الاختياري ودمج القيم الفارغة هما `flatMap` و`getOrElse` فيه:

```typescript
function shippingAddressLite(order: Order): Address | undefined {
  return order.shippingAddress ?? customers.get(order.customerId)?.defaultAddress ?? undefined;
}
```

## متى تستخدمه

- حين تستطيع دالة مشروعًا إرجاع لا شيء: بحث بالمعرّف، أو بحث عام، أو العنصر الأول من قائمة قد تكون فارغة، أو تحليل ترويسة اختيارية.
- حين يكون حقل أو معامل اختياريًا حقًا في المجال، وتريد أن يرى كل قارئ ذلك.
- حين تحتاج تمييز طبقات الغياب، مثل «غير محمّل» مقابل «محمّل وفارغ»، أو تخزين الغياب في حاوية عامة.
- حين تسلسل عدة عمليات بحث، قد تخطئ كلٌّ منها، وتريد أن تتوقف السلسلة بهدوء عند أول إخفاق.
- حين تفتقر لغتك إلى أمان من null يفحصه المترجم، فالنوع الصريح الطريقة الوحيدة لجعل الغياب مرئيًا.

## متى لا تستخدمه

- حين يحتاج المستدعي معرفة لماذا القيمة مفقودة. استخدم [نوع النتيجة](../نوع-النتيجة/) بخطأ يصف السبب.
- في TypeScript مع `strictNullChecks`، لحقل اختياري عادي أو قيمة إرجاع عادية. فـ`T | undefined` مع `?.` و`??` نوع الخيار الاصطلاحي عديم الكلفة؛ والغلاف يضيف احتكاكًا مع كل مكتبة تستدعيها.
- حين يوجد سلوك افتراضي محايد كان كل مستدعٍ سيختاره على أي حال، مثل «لا خصم» أو «مستخدم ضيف». يزيل [الكائن الفارغ](../الكائن-الفارغ/) التفرع كليًا.
- حين يجب أن تحضر القيمة دائمًا، وغيابها علة. اجعل الحقل مطلوبًا وأخفق سريعًا عند الحد بدلًا من نشر خيار.
- تغليف المجموعات: القائمة الفارغة تمثّل «لا شيء» أصلًا؛ و`Option<Order[]>` يدعو عادةً إلى الخلط بين «لا قائمة» و«قائمة فارغة».

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| الغياب مرئي في التوقيعات ويفحصه المترجم | نوع غلاف آخر للتعلم، والاستيراد، والتحويل عند الحدود |
| يختار المستدعون البديل حيث يملكون السياق لاختياره جيدًا | في TypeScript، يتداخل كثيرًا مع `T \| undefined`، فعلى الفرق اختيار اصطلاح |
| تتوقف سلاسل عمليات البحث بنظافة عند أول إخفاق | لا يقول شيئًا عن سبب فقد القيمة |
| تتداخل الخيارات، فتبقى أنواع الغياب المختلفة مختلفة | ينشر الإفراط الخيارات عميقًا في شيفرة ينبغي أن تتطلب قيمة ببساطة |
| يعمل بتجانس في الشيفرة العامة | تخصيص لكل قيمة مغلفة، وهذا لا يهم إلا في المسارات الساخنة |

التوتر المحوري بين الصراحة والاحتكاك. كل مكان قد يفتقر إلى قيمة ينبغي أن يقول ذلك، لكن كل غلاف يكلف أيضًا تحويلًا، واستيرادًا، وقرارًا عند موضع الاستدعاء. والجواب العملي في TypeScript ترك فحوص null في المترجم تؤدي معظم العمل، والتحويل إلى `Option` صريح فقط حين يتداخل الغياب أو يسافر عبر الشيفرة العامة، ودفع معالجة الغياب إلى الحواف حتى تعمل نواة البرنامج بقيم موجودة يقينًا.

## ملاحظات التنفيذ

- **حوّل عند الحد.** استخدم `fromNullable` حيث تدخل البيانات من JSON، أو قواعد البيانات، أو المكتبات، وأبقِ `null` خارج النواة.
- **لا تُرجع `null` أبدًا من دالة نوعها `Option`.** فذلك يعيد إدخال المشكلة بخطوات إضافية. والأمر نفسه لـ`Optional` في Java، الذي ينبغي ألا يكون `null` نفسه أبدًا.
- **لا تستخدم الخيارات لحقول التنسيقات المحفوظة أو المنقولة** ما لم يفهمها المسلسِل. خزّن القيمة القابلة للفراغ العادية وحوّل عند القراءة.
- **تجنب `get()` أو `unwrap()` في شيفرة التطبيقات.** يرمي `unwrap` في Rust و`Optional.get` في Java عند الغياب؛ وكل استدعاء ادعاء صغير بأنك تعرف أفضل من النوع.
- **فضّل `??` على `||`** في TypeScript العادية، حتى لا تُعامل `0` و`""` و`false` مفقودةً.
- **اجمع الخيارات المستقلة تطبيقيًا.** بناء كائن من ثلاثة أجزاء اختيارية يجب أن تحضر كلها عملية [الدالّي التطبيقي](../الدالّي-التطبيقي/)، لا ثلاثة فحوص متداخلة.

## استخدامات معروفة

- `Maybe` في Haskell و`Maybe` في Elm، اللتان لا null فيهما إطلاقًا.
- `Option<T>` في Rust، مع `map` و`and_then` و`unwrap_or` والمؤثر `?` للعودة المبكرة عند `None`.
- `java.util.Optional` في Java، المقدم في Java 8 نوعَ إرجاع للاستعلامات التي قد لا تكون لها نتيجة.
- `Optional` في Swift (`T?`) مع `if let` والتسلسل الاختياري؛ والأنواع القابلة للفراغ في Kotlin مع `?.` و`?:`.
- `Option` في Scala، و`option` في OCaml وF#.
- `strictNullChecks` في TypeScript، والتسلسل الاختياري (`?.`)، ودمج القيم الفارغة (`??`)؛ وتوفر fp-ts وEffect أنواع `Option` صريحة.

## أنماط ذات صلة

- [نوع النتيجة](../نوع-النتيجة/): كـOption، لكن حالة الإخفاق تحمل خطأً يشرح ما الذي ساء.
- [الكائن الفارغ](../الكائن-الفارغ/): يستبدل الغياب بكائن لا يفعل شيئًا، فلا يحتاج المستدعون الفحص إطلاقًا.
- [الحالة الخاصة](../الحالة-الخاصة/): كائن خاص بالمجال لحالة غير عادية (عميل غير معروف)، قريب أغنى للكائن الفارغ.
- [الدالّي](../الدالّي/) و[الموناد](../الموناد/): Option من أبسط نسخ كلٍّ منهما، وأسهل مكان لتعلمهما.
- [نوع البيانات الجبري](../نوع-البيانات-الجبري/): Option نوع مجموع بحالتين، المثال القانوني.
- [اجعل الحالات غير القانونية غير قابلة للتمثيل](../اجعل-الحالات-غير-القانونية-غير-قابلة-للتمثيل/): يجعل Option «استخدام قيمة مفقودة» خطأ ترجمة بدلًا من انهيار وقت التشغيل.
- [حلّل، لا تتحقق](../حلّل-لا-تتحقق/): يحوّل التحليل عند الحد المدخل القابل للفراغ إلى خيارات أو قيم مطلوبة، مرة واحدة.

## المراجع وقراءات إضافية

- Tony Hoare، «Null References: The Billion Dollar Mistake»، محاضرة في QCon London، 2009. <https://www.infoq.com/presentations/Null-References-The-Billion-Dollar-Mistake-Tony-Hoare/>
- Yaron Minsky، «OCaml for the Masses»، *ACM Queue*، 9(9)، 2011. يناقش أنواع الخيار وكيف يستبعد نظام الأنواع فئات كاملة من الأخطاء.
- توثيق *The Rust Standard Library*، «Module std::option». <https://doc.rust-lang.org/std/option/>
- Oracle، توثيق Java SE 8 API، «Class Optional<T>». <https://docs.oracle.com/javase/8/docs/api/java/util/Optional.html>
- توثيق مكتبة `base` في Haskell، «Data.Maybe». <https://hackage.haskell.org/package/base/docs/Data-Maybe.html>
- توثيق TypeScript، مرجع TSConfig، «strictNullChecks». <https://www.typescriptlang.org/tsconfig#strictNullChecks>
- Scott Wlaschin، *Domain Modeling Made Functional*، Pragmatic Bookshelf، 2018. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- ويكيبيديا، «Option type». <https://en.wikipedia.org/wiki/Option_type>
