---
title: الدالّي التطبيقي
slug: الدالّي-التطبيقي
category: functional
kind: pattern
summary: دالّي يستطيع أيضًا رفع القيم العادية وجمع عدة قيم مغلفة مستقلة بدالة واحدة، فتستطيع التحقق من حقول كثيرة دفعة واحدة وجمع كل خطأ، أو تشغيل آثار مستقلة جنبًا إلى جنب.
aliases:
  - الدالّي التطبيقي
  - التطبيقي
  - المصطلح
  - Applicative Functor
  - Applicative
  - Idiom
tags:
  - functional-programming
  - type-classes
  - validation
  - composition
related:
  - الدالّي
  - الموناد
  - المونويد
  - نوع-النتيجة
  - نوع-الخيار
  - حلّل-لا-تتحقق
  - البرمجة-الموجهة-بالسكك
  - المستقبل-والوعد
---
# الدالّي التطبيقي

## ملخص

الدالّي التطبيقي [الدالّي](../الدالّي/) بقدرتين إضافيتين: يستطيع وضع قيمة عادية في سياقه (`of`، ويُسمى أيضًا `pure`)، ويستطيع تطبيق دالة على عدة قيم مغلفة دفعة واحدة (`ap`، أو صوره الأودّ `map2` و«اجمع سجلًا»). ولأن القيم المغلفة مستقلة عن بعضها، يستطيع التطبيقي النظر إليها كلها قبل تقرير النتيجة. وهذا ما يتيح لمتحقق نماذج الإبلاغ عن كل حقل غير صالح في مرور واحد، ويتيح لـ`Promise.all` بدء كل طلب في الوقت نفسه.

## أسماء أخرى

التطبيقي (Applicative)؛ والمصطلح (idiom، الاسم الذي استخدمه Conor McBride وRoss Paterson في ورقتهما الأصلية). وتُسمى العملية الجوهرية `ap` أو `<*>` أو `zip` أو `product` أو `map2` أو `liftA2` بحسب المكتبة.

## الغرض

جمع أي عدد من الحسابات المستقلة التي تعيش كلٌّ منها في سياق (قد تخفق، أو قد تغيب، أو تعمل لاتزامنيًا، أو تحتاج تهيئة) بدالة عادية واحدة، دون أن تحتاج الحسابات أن تعرف عن بعضها ودون إجبارها على تسلسل.

## المشكلة

تأمل نقطة نهاية التسجيل لمنتج برمجي بين الشركات. يقدم عميل جديد نموذجًا بعنوان بريد، واسم شركة، ومعرّف ضريبي، وعدد مقاعد. لكل حقل قواعد تحليله. يتحقق التنفيذ الأول منها واحدًا تلو الآخر ويعود عند أول مشكلة:

```typescript
function parseSignup(form: Record<string, string>) {
  const email = parseEmail(form.email);
  if (!email.ok) return email;
  const company = parseCompanyName(form.companyName);
  if (!company.ok) return company;
  const seats = parseSeats(form.seats);
  if (!seats.ok) return seats;
  // ...
}
```

يكتب العميل بريدًا سيئًا وعدد مقاعد صفرًا، ويقدم، ويرى «أدخل عنوان بريد صالحًا»، ويصلحه، ويقدم مجددًا، وعندها فقط يعلم بعدد المقاعد. وتتبع ذلك تذاكر الدعم والتسجيلات المتروكة. وسلسلة العودة المبكرة تسلسل خطوات لا تعتمد على بعضها: فحص عدد المقاعد لا يحتاج البريد. ومع ذلك يجب أن تتوقف سلسلة [نوع النتيجة](../نوع-النتيجة/) قصيرة الدائرة، أو [الموناد](../الموناد/) عمومًا، عند أول إخفاق، لأن الخطوة التالية قد تحتاج القيمة السابقة.

يظهر الخطأ نفسه مع الشيفرة اللاتزامنية. تنتظر صفحة دفع العربة، ثم ملف العميل، ثم خيارات الشحن، واحدًا تلو الآخر، مع أن أيًّا من تلك الطلبات لا يحتاج إجابات الأخرى. فيتراكم التأخير بلا سبب.

## السياق والقوى المؤثرة

- **مدخلات كثيرة، ومخرج واحد.** يُبنى التسجيل، أو الطلب، أو كائن التهيئة من عدة أجزاء، يُنتج كلٌّ منها في سياق.
- **الأجزاء مستقلة.** لا يحتاج أي جزء قيمة جزء آخر ليُحسب.
- **يريد المستخدمون كل الملاحظات دفعة واحدة.** الإبلاغ عن خطأ واحد لكل رحلة ذهاب وإياب بطيء ومحبط.
- **يمكن أن تتداخل الآثار المستقلة.** يمكن أن تعمل الطلبات المستقلة بالتزامن؛ ويمكن أن تعمل التحققات المستقلة كلها.
- **لا تزال الدائرة القصيرة صحيحة أحيانًا.** حين تحتاج الخطوة الثانية قيمة الأولى، يجب أن تسلسل، وتلك مهمة الموناد.
- **يجب أن تكون الأخطاء قابلة للجمع.** لجمع عدة إخفاقات، تحتاج طريقة لدمجها، عادةً بوصل القوائم، وهذا [المونويد](../المونويد/) (بدقة، نصف زمرة).

## الحل

وسّع دالّيًا بعمليتين:

- `of<A>(a: A): F<A>` تضع قيمة عادية في السياق بلا أثر: تحقق ناجح، أو وعد محلول، أو اختياري حاضر.
- `ap<A, B>(ff: F<(a: A) => B>, fa: F<A>): F<B>` تطبّق دالة مغلفة على قيمة مغلفة. والأهم أن الوسيطين كليهما محسوبان أصلًا قبل أن تعمل `ap`، فتستطيع `ap` فحص كليهما. و`ap` التحقق التي ترى إخفاقين تستطيع الاحتفاظ بكليهما.

من هاتين تشتق الصور المريحة. تجمع `map2(fa, fb, f)` قيمتين؛ ويحوّل مساعد «اجمع سجلًا» (يُسمى كثيرًا `sequenceS` أو `zipOrAccumulate` أو `mapN`) كائنًا من حقول مغلفة إلى كائن مغلف. و`Promise.all` هذا المساعد للوعود.

تختزل القوانين (الهوية، والتركيب، والتشاكل، والتبادل) إلى وعد عملي واحد: لا تضيف `of` آثارًا، والجمع تجميعي، فتجميع حقولك لا يغيّر النتيجة.

المشاركون:

- **النوع التطبيقي** `F<A>`، مثلًا `Validation<A>` أو `Promise<A>`.
- **`of`**، التي ترفع قيمة عادية.
- **`ap`** أو **`map2`**، التي تجمع قيمًا مغلفة مستقلة.
- **دالة الجمع**، كثيرًا باني عادي، تبني النتيجة من الأجزاء المفكوكة.
- **نصف زمرة الأخطاء** (للتحقق)، تقول كيف يندمج إخفاقان.

الفرق الجوهري عن الموناد أن بنية الحساب ثابتة قبل معرفة أي قيمة. وهذا قيد (لا تستطيع خطوة الاعتماد على نتيجة سابقة) وأيضًا مصدر كل ميزة: تراكم الأخطاء، والتوازي، والتحليل الساكن لما سيفعله الحساب.

## البنية

```mermaid
flowchart LR
    E["parseEmail(raw)"] --> C{"combine"}
    N["parseCompanyName(raw)"] --> C
    T["parseTaxId(raw)"] --> C
    S["parseSeats(raw)"] --> C
    C -- "all valid" --> OK["Validation of Signup: valid"]
    C -- "any invalid" --> ERR["Validation of Signup: every error, merged"]
```

يعمل كل محلل على مدخله وينتج نتيجة مغلفة. ولا يربط أي سهم محللًا بآخر. وتتلقى خطوة الجمع النتائج الأربع معًا؛ فإن نجحت كلها تطبّق الباني على القيم الأربع، وإن أخفق أيٌّ منها تدمج كل الإخفاقات. قارن هذا بسلسلة موناد، التي ستكون خطًا واحدًا من الصناديق ينتظر فيه كل صندوق السابق.

## مثال

نوع `Validation` بـ`ap` تطبيقية تراكم الأخطاء:

```typescript
interface FieldError {
  field: string;
  message: string;
}

type Validation<A> =
  | { readonly ok: true; readonly value: A }
  | { readonly ok: false; readonly errors: readonly FieldError[] };

const valid = <A>(value: A): Validation<A> => ({ ok: true, value });
const invalid = (field: string, message: string): Validation<never> => ({
  ok: false,
  errors: [{ field, message }],
});

const map = <A, B>(va: Validation<A>, f: (a: A) => B): Validation<B> =>
  va.ok ? valid(f(va.value)) : va;

// Both arguments are already evaluated, so ap can keep both sets of errors.
const ap = <A, B>(vf: Validation<(a: A) => B>, va: Validation<A>): Validation<B> => {
  if (vf.ok && va.ok) return valid(vf.value(va.value));
  return { ok: false, errors: [...(vf.ok ? [] : vf.errors), ...(va.ok ? [] : va.errors)] };
};
```

`ap` هي البدائية، لكن شيفرة التطبيقات نادرًا ما تستدعيها مباشرة. ومُجمِّع سجلات مبني على الفكرة نفسها أودّ بكثير:

```typescript
type Validated<R> = { [K in keyof R]: Validation<R[K]> };

function combine<R extends object>(fields: Validated<R>): Validation<R> {
  const errors: FieldError[] = [];
  const out: Partial<R> = {};
  for (const key of Object.keys(fields) as (keyof R)[]) {
    const field = fields[key];
    if (field.ok) out[key] = field.value;
    else errors.push(...field.errors);
  }
  return errors.length > 0 ? { ok: false, errors } : valid(out as R);
}
```

الآن محللات الحقول. كلٌّ منها صغير، ومستقل، وقابل للاختبار وحده، بروح [حلّل، لا تتحقق](../حلّل-لا-تتحقق/):

```typescript
interface Signup {
  email: string;
  companyName: string;
  taxId: string;
  seats: number;
}

const parseEmail = (raw: string): Validation<string> => {
  const email = raw.trim().toLowerCase();
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? valid(email) : invalid("email", "Enter a valid email address");
};

const parseCompanyName = (raw: string): Validation<string> => {
  const name = raw.trim();
  return name.length >= 2 && name.length <= 120 ? valid(name) : invalid("companyName", "Company name must be 2 to 120 characters");
};

const parseTaxId = (raw: string): Validation<string> => {
  const id = raw.replace(/[\s-]/g, "").toUpperCase();
  return /^[A-Z0-9]{8,15}$/.test(id) ? valid(id) : invalid("taxId", "Tax ID must be 8 to 15 letters or digits");
};

const parseSeats = (raw: string): Validation<number> => {
  const seats = Number(raw);
  return Number.isInteger(seats) && seats >= 1 && seats <= 500
    ? valid(seats)
    : invalid("seats", "Seats must be a whole number from 1 to 500");
};

function parseSignup(form: Record<string, string | undefined>): Validation<Signup> {
  return combine<Signup>({
    email: parseEmail(form.email ?? ""),
    companyName: parseCompanyName(form.companyName ?? ""),
    taxId: parseTaxId(form.taxId ?? ""),
    seats: parseSeats(form.seats ?? ""),
  });
}

const result = parseSignup({ email: "ana@", companyName: "Northwind Traders", taxId: "DE 123456789", seats: "0" });
// { ok: false, errors: [
//   { field: "email", message: "Enter a valid email address" },
//   { field: "seats", message: "Seats must be a whole number from 1 to 500" } ] }
```

يرى العميل المشكلتين دفعة واحدة. وللمقارنة، هنا الجمع نفسه بـ`ap` وباني مُكرين، وهكذا يبدو النمط في اللغات ذات المؤثر `<*>`:

```typescript
const makeSignup = (email: string) => (companyName: string) => (taxId: string) => (seats: number): Signup =>
  ({ email, companyName, taxId, seats });

const viaAp = ap(ap(ap(map(parseEmail("ana@northwind.example"), makeSignup), parseCompanyName("Northwind")), parseTaxId("DE123456789")), parseSeats("25"));
```

للوعود الشكل نفسه. `Promise.all` مُجمِّع السجلات للقيم اللاتزامنية: يبدأ كل طلب فورًا، ويعمل الباني مرة حين تصل كلها.

```typescript
interface CheckoutPage {
  cart: { lines: number };
  profile: { name: string };
  shippingOptions: string[];
}

declare function fetchCart(id: string): Promise<CheckoutPage["cart"]>;
declare function fetchProfile(id: string): Promise<CheckoutPage["profile"]>;
declare function fetchShippingOptions(country: string): Promise<string[]>;

async function loadCheckout(cartId: string, customerId: string, country: string): Promise<CheckoutPage> {
  const [cart, profile, shippingOptions] = await Promise.all([
    fetchCart(cartId),
    fetchProfile(customerId),
    fetchShippingOptions(country),
  ]);
  return { cart, profile, shippingOptions };
}
```

## متى تستخدمه

- حين تتحقق من عدة حقول أو مستندات مستقلة وتريد الإبلاغ عن كل خطأ دفعة واحدة (النماذج، واستيراد CSV، وملفات التهيئة، وأجسام طلبات الواجهات البرمجية).
- حين تحتاج عدة قيم لاتزامنية مستقلة وتريد جلبها بالتزامن بدلًا من واحدة تلو الأخرى.
- حين تريد بناء قيمة من أجزاء قد يغيب كلٌّ منها، وينبغي أن تكون النتيجة حاضرة فقط حين يحضر كل جزء.
- حين تريد حسابًا شكله معروف مسبقًا حتى تستطيع مكتبة تحليله، أو تجميعه دفعات، أو طباعة مساعدة له، كما تفعل محللات سطر الأوامر ومحمّلات البيانات.
- حين يكون لديك [الدالّي](../الدالّي/) أصلًا وتحتاج جمع قيمتين أو أكثر منه، لا مجرد تحويل واحدة.

## متى لا تستخدمه

- حين تحتاج خطوة لاحقة قيمة خطوة سابقة: ابحث عن العميل، ثم استخدم منطقة العميل لاختيار قاعدة ضريبية. هذا تسلسل؛ استخدم [الموناد](../الموناد/) (`flatMap`) أو [البرمجة الموجهة بالسكك](../البرمجة-الموجهة-بالسكك/).
- حين يكون الإخفاق السريع السلوك المرغوب، مثلًا حين يجعل الخطأ الأول بقية الفحوص مكلفة أو بلا معنى (رمز مصادقة مفقود يعني لا فائدة من التحقق من الحمولة).
- حين تتشارك الاستدعاءات اللاتزامنية «المستقلة» حد معدل أو مجمّع اتصالات لا يستطيع أخذها كلها دفعة واحدة. سيطلقها `Promise.all` معًا؛ وقد تحتاج حد تزامن بدلًا من ذلك.
- حين لا توجد إلا قيمة مغلفة واحدة. فـ`map` [الدالّي](../الدالّي/) العادية تكفي.
- حين لا يمكن دمج نوع الخطأ بمعنى. فالتراكم يحتاج طريقة معقولة لجمع إخفاقين.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يجمع كل خطأ في مرور واحد بدلًا من التوقف عند الأول | لا يستطيع التعبير عن خطوات تعتمد على نتائج سابقة |
| يمكن أن تعمل الآثار المستقلة بالتزامن | أسلوب `ap` المُكرين غير مألوف وصعب القراءة في TypeScript |
| شكل الحساب ساكن، فتستطيع الأدوات فحصه، أو تجميعه، أو توثيقه | يتطلب طريقة لجمع الأخطاء، ما يضيف عمل تصميم |
| تبقى المحللات صغيرة، ومستقلة، وقابلة لإعادة الاستخدام | يتطلب خلط الشيفرة المراكمة وقصيرة الدائرة عناية عند الحدود |
| تجمع البواني العادية الأجزاء المغلفة بلا شيفرة ربط جديدة | تفتقر أنواع التحقق عادةً إلى `flatMap` ملتزمة تتفق مع `ap` الخاصة بها |

التوتر المحوري بين القوة والبصيرة. يستطيع الموناد فعل المزيد، لأن كل خطوة تستطيع تقرير ما يحدث بعدها. ويستطيع التطبيقي فعل أقل، وهذا بالضبط لماذا يستطيع الوعد بالمزيد: يعمل كل جزء، ويظهر كل خطأ، ويمكن أن يتداخل كل طلب مستقل. والقاعدة الجيدة استخدام أقل التجريدات قوة مما يناسب. مد يدك إلى التطبيقي حين تكون الأجزاء مستقلة، وانتقل إلى الموناد عند النقطة الدقيقة التي يبدأ فيها جزء بالاعتماد على آخر.

## ملاحظات التنفيذ

- **التحقق تطبيقي، لا موناديّ.** النوع الذي يراكم الأخطاء في `ap` لا يمكن أن تكون له `flatMap` تتفق معها، لأن `flatMap` يجب أن تتوقف حين لا تكون لديها قيمة لتمريرها. وتعالج المكتبات ذلك بإبقاء `Validation` و`Result` نوعين منفصلين، أو بتقديم مُجمِّع مراكم منفصل على `Result`.
- **استخدم قائمة أخطاء غير فارغة.** تحديد نوع الإخفاقات مصفوفةً غير فارغة يجعل «غير صالح بصفر أخطاء» غير قابل للتمثيل. وتسمي Cats هذا `ValidatedNel`.
- **اخلط الأساليب عن عمد.** حلّل كل حقل تطبيقيًا، ثم شغّل القواعد عبر الحقول (تطابق تأكيد كلمة المرور، وتاريخ النهاية بعد تاريخ البداية) موناديًا على القيمة المجمّعة.
- **يخفق `Promise.all` سريعًا عند أول رفض.** إنه تطبيقي للوعود، لكنه لا يراكم الأخطاء؛ استخدم `Promise.allSettled` واطوِ النتائج إن احتجت كل إخفاق.
- **كل موناد يعطيك تطبيقيًا مجانًا**، لكن تلك `ap` المشتقة تسلسل الآثار وتتوقف عند أول إخفاق. ويأتي تراكم الأخطاء والتوازي من `ap` مختلفة عن عمد.
- **اختبر الاستقلال.** يغذي اختبار مفيد كل حقل قيمة غير صالحة ويؤكد أن قائمة الأخطاء فيها مدخل واحد لكل حقل.

## استخدامات معروفة

- فئة الأنواع `Applicative` في Haskell ضمن `base`، زائد امتداد اللغة `ApplicativeDo`، الذي يتيح ترجمة صيغة do إلى عمليات تطبيقية حين تكون الخطوات مستقلة.
- optparse-applicative، محلل سطر أوامر في Haskell تتيح له بنيته التطبيقية توليد نص المساعدة قبل تحليل أي شيء.
- `Validated` و`ValidatedNel` في Cats بـScala، و`zipOrAccumulate` في Arrow بـKotlin، للتحقق المراكم للأخطاء.
- `sequenceS` و`sequenceT` في fp-ts مع نسخة تحقق مراكمة.
- مكتبة Haxl من Facebook، التي تستخدم البنية التطبيقية لعمليات جلب البيانات لتجميعها وتوزيعها بالتوازي.
- `Promise.all` في JavaScript.

## أنماط ذات صلة

- [الدالّي](../الدالّي/): الأساس؛ والتطبيقي دالّي يستطيع أيضًا جمع عدة قيم.
- [الموناد](../الموناد/): تسلسل أقوى تستطيع فيه كل خطوة الاعتماد على السابقة، على حساب الدائرة القصيرة والتنفيذ التسلسلي.
- [المونويد](../المونويد/): الجبر المستخدم لدمج الأخطاء حين يراكمها التحقق.
- [نوع النتيجة](../نوع-النتيجة/): القريب الموناديّ قصير الدائرة للتحقق.
- [نوع الخيار](../نوع-الخيار/): جمع عدة اختياريات تطبيقيًا يعطي قيمة فقط حين تحضر كلها.
- [حلّل، لا تتحقق](../حلّل-لا-تتحقق/): الموقف التصميمي الذي يحوّل كل محلل حقل إلى وحدة مستقلة ذات نوع.
- [البرمجة الموجهة بالسكك](../البرمجة-الموجهة-بالسكك/): الأسلوب التسلسلي سريع الإخفاق الذي يكمّل التحقق التطبيقي.
- [المستقبل والوعد](../المستقبل-والوعد/): `Promise.all` المُجمِّع التطبيقي للمستقبليات.

## المراجع وقراءات إضافية

- Conor McBride وRoss Paterson، «Applicative programming with effects»، *Journal of Functional Programming*، 18(1)، Cambridge University Press، 2008. الورقة التي قدمت التجريد.
- Brent Yorgey، «The Typeclassopedia»، *The Monad.Reader*، العدد 13، 2009. <https://wiki.haskell.org/Typeclassopedia>
- Simon Marlow وLouis Brandy وJonathan Coens وJon Purdy، «There is no fork: an abstraction for efficient, concurrent, and concise data access»، *Proceedings of ICFP 2014*، ACM، 2014. ورقة Haxl.
- Andrey Mokhov وNeil Mitchell وSimon Peyton Jones، «Build systems à la carte»، *Proceedings of the ACM on Programming Languages*، 2(ICFP)، 2018. يقارن التبعيات التطبيقية (الساكنة) والموناديّة (الديناميكية).
- Scott Wlaschin، *Domain Modeling Made Functional*، Pragmatic Bookshelf، 2018. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- توثيق مكتبة `base` في Haskell، «Control.Applicative». <https://hackage.haskell.org/package/base/docs/Control-Applicative.html>
- توثيق Typelevel Cats، «Validated». <https://typelevel.org/cats/datatypes/validated.html>
- MDN Web Docs، «Promise.all()». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/all>
- ويكيبيديا، «Applicative functor». <https://en.wikipedia.org/wiki/Applicative_functor>
