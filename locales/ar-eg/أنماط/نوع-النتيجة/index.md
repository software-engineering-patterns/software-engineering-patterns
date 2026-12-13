---
title: نوع النتيجة
slug: نوع-النتيجة
category: functional
kind: pattern
summary: أرجع من الدالة التي قد تخفق إما قيمة نجاح أو خطأً ذا نوع، فتظهر الإخفاقات المتوقعة في التوقيع ويجعل المترجم المستدعين يعالجونها، بدلًا من إخفائها في الاستثناءات.
aliases:
  - نوع النتيجة
  - إمّا
  - المتوقَّع
  - المآل
  - Result Type
  - Either
  - Expected
  - Outcome
tags:
  - functional-programming
  - error-handling
  - type-safety
  - domain-modeling
related:
  - نوع-الخيار
  - البرمجة-الموجهة-بالسكك
  - الموناد
  - الدالّي-التطبيقي
  - الاستثناءات-كتحكم-في-التدفق
  - استبدال-رمز-الخطأ-باستثناء
  - نوع-البيانات-الجبري
  - حلّل-لا-تتحقق
---
# نوع النتيجة

## ملخص

نوع النتيجة قيمة إما `Ok(value)` أو `Err(error)`. الدالة التي قد تخفق بطرق متوقعة تُرجع `Result<T, E>` بدلًا من الرمي، فيسرد توقيعها ما تنتجه وكيف قد تخفق معًا، ويجب على المستدعين النظر إلى المآل قبل أن يستطيعوا استخدام القيمة. ومع اتحاد مميَّز لـ`E`، يستطيع المترجم حتى فحص أن كل نوع إخفاق معالج. وتبقى الاستثناءات للعلل والأعطال غير المتوقعة حقًا؛ وتحمل النتائج الإخفاقات التي هي جزء من العمل.

## أسماء أخرى

إمّا (Either، في Haskell وScala وfp-ts)، حيث يحمل `Left` الخطأ و`Right` النجاح اصطلاحًا. و`std::expected` في C++23. والمآل (Outcome)، أو نوع «Try» في بعض المكتبات، الذي يغلّف تحديدًا استثناءً ملتقطًا.

## الغرض

جعل الإخفاقات المتوقعة جزءًا من نوع الدالة، قيمًا عادية، حتى لا يمكن تجاهلها بصمت، ويمكن معالجتها بشمول، وتركيبها بالأدوات نفسها كالنجاحات.

## المشكلة

لدى خدمة طلبات دالة `placeOrder`. قد تخفق بأربع طرق على الأقل هي جزء من العمل العادي: عنصر نفد من المخزون، أو عنوان شحن غير قابل للتوصيل، أو بطاقة مرفوضة، أو قسيمة منتهية. وترمي الشيفرة الحالية لها كلها:

```typescript
async function placeOrder(input: PlaceOrderInput): Promise<Order> {
  const items = await reserveStock(input.lines);          // throws OutOfStockError
  const address = validateAddress(input.address);          // throws AddressError
  await chargeCard(input.paymentToken, total(items));      // throws CardDeclinedError
  return saveOrder(items, address);
}
```

يقول التوقيع «تُرجع طلبًا». ولا يقول شيئًا عن الإخفاقات الأربعة، فيلتقط معالج HTTP `unknown`، ويفحص `instanceof` مقابل أي فئات أخطاء تذكرها المؤلف، ويسقط إلى 500 للباقي. وحين يضيف زميل إخفاقًا خامسًا (فحص احتيال)، لا شيء في المترجم يخبر المعالج، أو تطبيق الهاتف، أو المستورد الدفعي أن حالة جديدة موجودة. فيرى العملاء ذوو البطاقة المعلَّمة «حدث خطأ ما» بدلًا من «يُرجى التواصل مع مصرفك». وفي الأثناء، تسافر علة حقيقية، مثل `TypeError` من حقل مفقود، عبر كتل `catch` نفسها كالبطاقة المرفوضة، وتُسجّل بالمستوى نفسه.

[معالجة الاستثناءات](https://en.wikipedia.org/wiki/Exception_handling) ممتازة للأعطال التي لا يستطيع المستدعي المباشر فعل شيء حيالها. وهي ملاءمة ضعيفة للمآلات التي يُتوقع من المستدعي معالجتها، لأن الاستثناءات غير مرئية في توقيعات TypeScript وتسافر بشكل غير محلي.

## السياق والقوى المؤثرة

- **بعض الإخفاقات مآلات عمل.** البطاقة المرفوضة ليست انهيارًا؛ ويجب على كل مستدعٍ تقرير ما يعرضه أو يفعله.
- **ينبغي أن تقول التوقيعات الحقيقة.** إن كانت دالة قد تخفق بأربع طرق، فينبغي أن يراها القراء والمترجم.
- **ستُضاف أنواع إخفاق جديدة.** تريد أن يشير المترجم إلى كل مكان يجب أن يعالج حالة جديدة.
- **يجب أن تبقى العلل صاخبة.** ينبغي ألا تتحول الأعطال غير المتوقعة بهدوء إلى «أخطاء عمل» وتُبتلع.
- **ينبغي ألا تدفن معالجة الأخطاء المسار السعيد.** فحص كل خطوة يدويًا قد يُغرق المنطق.
- **النظام البيئي يرمي.** تستخدم المكتبات و`fetch` و`JSON.parse` الاستثناءات؛ وتحتاج حدًا تصبح فيه نتائج.

## الحل

عرّف `Result<T, E>` [اتحادًا موسومًا](https://en.wikipedia.org/wiki/Tagged_union) بحالتين، واجعل دوال المجال القابلة للإخفاق تُرجعه. نمذج `E` اتحادًا مميَّزًا خاصًا من الإخفاقات المحددة، يحمل كلٌّ منها البيانات التي يحتاجها المستدعي للاستجابة (أي SKU نفد، وأي سبب رفض أعطته شبكة البطاقات).

ثم يفعل المستدعون واحدًا من ثلاثة:

- **يعالجون** النتيجة بالتبديل عليها، ويُفضل بشمول.
- **ينشرونها**: إن كانت خطأً، أرجعها دون تغيير؛ وإلا تابع بالقيمة. يفعل المؤثر `?` في Rust هذا بحرف واحد؛ وفي TypeScript هو `return` مبكر.
- **يحوّلونها** بالمُجمِّعات: تغيّر `map` قيمة النجاح (Result [الدالّي](../الدالّي/))، وتغيّر `mapErr` الخطأ، وتسلسل `andThen` خطوة أخرى قابلة للإخفاق (Result [الموناد](../الموناد/)). وتسلسل النتائج من طرف إلى طرف هو الأسلوب الذي تصفه [البرمجة الموجهة بالسكك](../البرمجة-الموجهة-بالسكك/) وترسمه مسارين متوازيين.

المشاركون:

- **`Result<T, E>`**، بالحالتين `Ok<T>` و`Err<E>`.
- **أنواع أخطاء المجال**، اتحاد مغلق يصف الإخفاقات المتوقعة.
- **الدوال القابلة للإخفاق** التي تُرجع نتائج.
- **محوّلات الحدود** التي تحوّل الاستثناءات المرمية من المكتبات إلى نتائج، والنتائج عائدةً إلى استجابات HTTP، أو رسائل، أو رموز خروج.

أبقِ التقسيم واضحًا. النتائج للإخفاقات التي يستطيع المستدعي التصرف حيالها معقولًا. والاستثناءات (أو `panic!` في Rust) للثوابت المنتهكة والأعطال التي لا يستطيع أحد قريب إصلاحها. وخلط الاثنين، مثلًا التقاط كل استثناء وتغليفه نتيجةً، يمحو ذلك التمييز.

## البنية

```mermaid
flowchart LR
    I["PlaceOrderInput"] --> R["reserveStock"]
    R -- "Ok" --> A["validateAddress"]
    A -- "Ok" --> C["chargeCard"]
    C -- "Ok" --> S["Ok(Order)"]
    R -- "Err: out-of-stock" --> E["Err(PlaceOrderError)"]
    A -- "Err: undeliverable-address" --> E
    C -- "Err: card-declined" --> E
    E --> H["handler: exhaustive switch to HTTP response"]
    S --> H
```

تمرر كل خطوة نجاحًا إلى الخطوة التالية أو تنحرف إلى مسار الخطأ، وحين تكون على مسار الخطأ تُتخطى الخطوات المتبقية. ويتلقى المعالج في النهاية `Result` واحدة ويربط كل حالة، النجاح وكل نوع خطأ، باستجابة. وإضافة نوع خطأ جديد إلى الاتحاد تجعل المعالج يخفق في الترجمة حتى يعالج تلك الحالة.

## مثال

النوع الجوهري وبضعة مُجمِّعات:

```typescript
type Result<T, E> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: E };

const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

const Result = {
  map: <T, U, E>(r: Result<T, E>, f: (t: T) => U): Result<U, E> => (r.ok ? ok(f(r.value)) : r),
  mapErr: <T, E, F>(r: Result<T, E>, f: (e: E) => F): Result<T, F> => (r.ok ? r : err(f(r.error))),
  andThen: <T, U, E, F>(r: Result<T, E>, f: (t: T) => Result<U, F>): Result<U, E | F> => (r.ok ? f(r.value) : r),
};

// Boundary adapter: turn a throwing promise into a result, with a chosen error mapping.
async function fromPromise<T, E>(promise: Promise<T>, onError: (cause: unknown) => E): Promise<Result<T, E>> {
  try {
    return ok(await promise);
  } catch (cause) {
    return err(onError(cause));
  }
}
```

أخطاء المجال اتحاد مغلق، تحمل كل حالة ما يحتاجه المستدعي:

```typescript
type PlaceOrderError =
  | { kind: "out-of-stock"; sku: string; available: number }
  | { kind: "undeliverable-address"; reason: string }
  | { kind: "card-declined"; declineCode: string }
  | { kind: "payment-provider-unavailable" };

interface OrderLine { sku: string; quantity: number; unitPriceCents: number }
interface Address { line1: string; postalCode: string; country: string }
interface PlaceOrderInput { customerId: string; lines: OrderLine[]; address: Address; paymentToken: string }
interface Order { id: string; totalCents: number; chargeId: string }

declare function reserveStock(lines: OrderLine[]): Promise<Result<OrderLine[], PlaceOrderError>>;
declare function chargeCardApi(token: string, cents: number): Promise<{ chargeId: string }>;
declare function saveOrder(input: PlaceOrderInput, totalCents: number, chargeId: string): Promise<Order>;

const SHIPPABLE = new Set(["US", "CA"]);

function validateAddress(address: Address): Result<Address, PlaceOrderError> {
  if (!SHIPPABLE.has(address.country)) return err({ kind: "undeliverable-address", reason: `We do not ship to ${address.country}` });
  if (address.postalCode.trim() === "") return err({ kind: "undeliverable-address", reason: "Postal code is required" });
  return ok(address);
}

class CardDeclined extends Error {
  constructor(public readonly code: string) { super(`card declined: ${code}`); }
}
```

ينشر سير العمل الأخطاء بالعودات المبكرة، تهجئة TypeScript لـ`?` في Rust. ويقرر محوّل الدفع أي الاستثناءات مآلات عمل؛ وكل ما عداها يُعاد رميه بوصفه العلة التي هو عليها:

```typescript
async function chargeCard(token: string, cents: number): Promise<Result<string, PlaceOrderError>> {
  const charged = await fromPromise(chargeCardApi(token, cents), (cause): PlaceOrderError => {
    if (cause instanceof CardDeclined) return { kind: "card-declined", declineCode: cause.code };
    if (cause instanceof TypeError) throw cause; // a programming error, not a business outcome
    return { kind: "payment-provider-unavailable" };
  });
  return Result.map(charged, (c) => c.chargeId);
}

async function placeOrder(input: PlaceOrderInput): Promise<Result<Order, PlaceOrderError>> {
  const address = validateAddress(input.address);
  if (!address.ok) return address;

  const reserved = await reserveStock(input.lines);
  if (!reserved.ok) return reserved;

  const totalCents = reserved.value.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
  const charge = await chargeCard(input.paymentToken, totalCents);
  if (!charge.ok) return charge;

  return ok(await saveOrder(input, totalCents, charge.value));
}
```

عند الحافة، يربط تبديل شامل كل مآل باستجابة. ويجعل فحص `never` نوع خطأ جديدًا خطأ ترجمة هنا حتى يقرر أحد كيف يعرضه:

```typescript
interface HttpResponse { status: number; body: unknown }

function toHttp(result: Result<Order, PlaceOrderError>): HttpResponse {
  if (result.ok) return { status: 201, body: result.value };
  const e = result.error;
  switch (e.kind) {
    case "out-of-stock":
      return { status: 409, body: { message: `Only ${e.available} left of ${e.sku}`, sku: e.sku } };
    case "undeliverable-address":
      return { status: 422, body: { message: e.reason } };
    case "card-declined":
      return { status: 402, body: { message: "Your card was declined. Please contact your bank.", code: e.declineCode } };
    case "payment-provider-unavailable":
      return { status: 503, body: { message: "Payments are temporarily unavailable. Please try again." } };
    default: {
      const unhandled: never = e;
      throw new Error(`Unhandled error: ${JSON.stringify(unhandled)}`);
    }
  }
}
```

## متى تستخدمه

- حين تكون لدالة أنماط إخفاق يُتوقع من المستدعين معالجتها: التحقق، وانتهاكات قواعد العمل، وعدم الوجود مع سبب، والمدفوعات المرفوضة، والتعارضات.
- حين تريد مجموعة الإخفاقات مرئية في التوقيعات ومفحوصة بشمول، فتجبر إضافة نوع إخفاق كل مستهلك على الاستجابة.
- حين تحتاج الإخفاقات بيانات مهيكلة (أي SKU، وأي حقل، وأي رمز رفض)، لا مجرد رسالة.
- حين تركّب خطوات كثيرة قابلة للإخفاق وتريد طريقة موحدة لتسلسلها، كما في [البرمجة الموجهة بالسكك](../البرمجة-الموجهة-بالسكك/).
- حين تريد خطًا واضحًا بين المآلات المتوقعة (النتائج) والعلل (الاستثناءات) في السجلات، والمقاييس، والتنبيه.

## متى لا تستخدمه

- لأخطاء البرمجة والثوابت المكسورة: إلغاء مرجعية null، والحالات المستحيلة، والتأكيدات الفاشلة. ارمِ، وانهر بصخب، وأصلح الشيفرة.
- للأعطال التي لا يستطيع أي مستدعٍ في سلسلة الاستدعاءات معالجتها، مثل نفاد الذاكرة أو تهيئة تالفة عند بدء التشغيل. دعها تنتشر إلى معالج المستوى الأعلى.
- حين يكون الإخفاق الوحيد «لا قيمة» والسبب لا يهم. فـ[نوع الخيار](../نوع-الخيار/) أبسط.
- حين تحتاج جمع كل إخفاق، كما في التحقق من النماذج. تتوقف النتيجة قصيرة الدائرة عند أول خطأ؛ استخدم تحققًا مراكمًا، [الدالّي التطبيقي](../الدالّي-التطبيقي/).
- في قاعدة شيفرة صغيرة أو سكربت رقيق مبني حول الاستثناءات، حيث ستُحوّل النتائج فقط عائدةً إلى استثناءات بعد استدعاء واحد.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| الإخفاقات المتوقعة مرئية في التوقيعات | أكثر إسهابًا من الرمي؛ ويجب أن تفحص كل خطوة أو تنشر |
| معالجة شاملة، يفرضها المترجم | ليس لـTypeScript مؤثر `?`، فالنشر يعني عودات مبكرة أو سلاسل مُجمِّعات |
| الأخطاء قيم ذات أنواع تحمل بيانات مهيكلة | تخلط الشيفرة اللاتزامنية `Promise` و`Result`، والمزيج أخرق بلا مكتبة |
| فصل واضح لإخفاقات العمل عن العلل | تغليف كل استثناء نتيجةً يدمر ذلك الفصل |
| يتركب مع `map` و`andThen` ومطابقة الأنماط | تنمو اتحادات الأخطاء ويجب ربطها بين الطبقات |

التوتر المحوري بين الصراحة والضجيج. تجعل النتائج كل مسار إخفاق مرئيًا، وهذا بالضبط ما تريده للإخفاقات التي يراها مستخدموك، وبالضبط ما لا تريده للمئة عطل غير المرجح التي لا يستطيع التعامل معها إلا معالج المستوى الأعلى. ارسم الخط عن عمد: النتائج للمآلات التي للعمل سياسة لها، والاستثناءات لكل ما عداها، ومحوّلات عند الحد تترجم أحدهما إلى الآخر.

## ملاحظات التنفيذ

- **أبقِ اتحادات الأخطاء لكل عملية، لا عامة.** `PlaceOrderError` التي تسرد إخفاقات وضع طلب فقط أنفع من `AppError` بستين حالة. اربط بين الطبقات بـ`mapErr`.
- **حوّل عند الحدود.** غلّف المكتبات التي ترمي بمحوّل مثل `fromPromise`، لكن اربط فقط الاستثناءات التي تفهمها؛ وأعد رمي الباقي.
- **أرجع `Promise<Result<T, E>>`، لا وعدًا يُرفض بـ`E`.** الوعد المرفوض استثناء مجددًا، ونوعه `any`.
- **استخدم مكتبة للاستخدام الكثيف.** توفر neverthrow وEffect وfp-ts `ResultAsync`، أو صياغة قائمة على المولّدات، أو `Either`، ما يقلل الشيفرة المتكررة كثيرًا.
- **لا تتجاهل النتائج.** تعلّم Rust `Result` بـ`#[must_use]`؛ وفي TypeScript، لا تلتقط قاعدة الفحص التي تعلّم الوعود السائبة نتيجة غير مستخدمة، فتساعد مراجعة الشيفرة والتسمية.
- **تجنب `unwrap` خارج الاختبارات.** فهو يحوّل إخفاقًا متوقعًا عائدًا إلى انهيار.
- **فضّل هذا على رموز الأخطاء.** النتيجة رمز خطأ مهيكل ذو نوع يتتبعه المترجم. وتحل إعادة الهيكلة [استبدال رمز الخطأ باستثناء](../استبدال-رمز-الخطأ-باستثناء/) مشكلة «رمز الخطأ المتجاهل» نفسها في الاتجاه المعاكس؛ اختر لكل نوع إخفاق، لا لكل قاعدة شيفرة.

## استخدامات معروفة

- `Result<T, E>` في Rust، آلية الأخطاء الافتراضية للأخطاء القابلة للتعافي، مع المؤثر `?` للنشر.
- `Either` و`ExceptT` في Haskell؛ و`Either` في Scala و`EitherT` في Cats.
- `Result` في Swift، المضاف إلى المكتبة القياسية في Swift 5.
- `Result` في Kotlin و`Either` في Arrow؛ ونوع `Result` في F#، المستخدم بكثافة مع أسلوب السكك.
- `std::expected` في C++23.
- مكتبات TypeScript: neverthrow وEffect وfp-ts.
- اصطلاح Go بإرجاع أزواج `(value, error)` قريب وثيق بلا نوع مجموع، فلا شيء يمنع مستدعيًا من استخدام القيمة دون فحص الخطأ.

## أنماط ذات صلة

- [نوع الخيار](../نوع-الخيار/): الغياب بلا سبب؛ وتضيف Result السبب.
- [البرمجة الموجهة بالسكك](../البرمجة-الموجهة-بالسكك/): أسلوب لتركيب الدوال التي تُرجع نتائج في خطوط معالجة بمسارين.
- [الموناد](../الموناد/): `andThen` في Result هي `flatMap` الموناديّة، ولهذا تقصر الدائرة.
- [الدالّي التطبيقي](../الدالّي-التطبيقي/): البديل المراكم حين تحتاج كل خطأ، لا الأول.
- [الاستثناءات كتحكم في التدفق](../الاستثناءات-كتحكم-في-التدفق/): النمط المضاد الذي كثيرًا ما تستبدله النتائج.
- [استبدال رمز الخطأ باستثناء](../استبدال-رمز-الخطأ-باستثناء/): الحركة المعاكسة، المناسبة للإخفاقات التي لا يستطيع المستدعون معالجتها.
- [نوع البيانات الجبري](../نوع-البيانات-الجبري/): Result نوع مجموع بحالتين، وخطؤها عادةً نوع آخر.
- [حلّل، لا تتحقق](../حلّل-لا-تتحقق/): تُرجع المحللات طبيعيًا نتائج، محوّلةً المدخل الخام إلى قيم ذات أنواع أو إخفاقات مشروحة.

## المراجع وقراءات إضافية

- Steve Klabnik وCarol Nichols، *The Rust Programming Language*، الفصل 9.2، «Recoverable Errors with Result». <https://doc.rust-lang.org/book/ch09-02-recoverable-errors-with-result.html>
- توثيق *The Rust Standard Library*، «Module std::result». <https://doc.rust-lang.org/std/result/>
- Scott Wlaschin، «Railway Oriented Programming»، F# for Fun and Profit. <https://fsharpforfunandprofit.com/rop/>
- Scott Wlaschin، *Domain Modeling Made Functional*، Pragmatic Bookshelf، 2018. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Joe Duffy، «The Error Model»، 2016. مقارنة مفصلة لرموز الأخطاء، والاستثناءات، والنتائج ذات الأنواع من مشروع Midori. <https://joeduffyblog.com/2016/02/07/the-error-model/>
- Swift Evolution، «SE-0235: Add Result to the Standard Library». <https://github.com/swiftlang/swift-evolution/blob/main/proposals/0235-add-result.md>
- توثيق مكتبة `base` في Haskell، «Data.Either». <https://hackage.haskell.org/package/base/docs/Data-Either.html>
- neverthrow. <https://github.com/supermacro/neverthrow>
- ويكيبيديا، «Result type». <https://en.wikipedia.org/wiki/Result_type>
