---
title: الاستثناءات كتحكم في التدفق
slug: الاستثناءات-كتحكم-في-التدفق
category: anti-patterns
kind: anti-pattern
summary: يرمي الكود الاستثناءات ويلتقطها لتوجيه نتائج عادية متوقعة مثل «غير موجود»، أو «مدخل غير صالح»، أو «انتهت الحلقة»، مستخدمًا إياها goto مكلفًا غير مرئي.
aliases:
  - الاستثناءات كتحكم في التدفق
  - الاستثناءات للتحكم في التدفق
  - استخدام الاستثناءات كـgoto
  - الاستثناءات المتوقعة
  - Exceptions as Control Flow
  - Exceptions for flow control
  - Using exceptions as goto
  - Expected exceptions
tags:
  - error-handling
  - exceptions
  - control-flow
  - performance
  - readability
related:
  - إخفاء-الأخطاء
  - نوع-النتيجة
  - نوع-الخيار
  - استبدال-رمز-الخطأ-باستثناء
  - الحالة-الخاصة
  - حلّل-لا-تتحقق
  - الفشل-السريع
  - شيفرة-السباغيتي
---
# الاستثناءات كتحكم في التدفق

## ملخص

الاستثناءات كتحكم في التدفق تعني استخدام `throw` و`catch` لمعالجة مواقف جزء عادي من عمل البرنامج: بحث لا يجد شيئًا، أو حقل نموذج يفشل في التحقق، أو حلقة بلغت نهايتها. فيصبح الاستثناء قفزة مخفية من حيث رُمي إلى حيث يصادف أن يلتقطه أحد. والكود أصعب قراءة لأن المسار السعيد والبدائل المتوقعة مقسومة عبر كتل متباعدة، وأبطأ في المسارات الساخنة، ويدرّب الجميع على معاملة الاستثناءات ضجيجًا، ما يسهّل تفويت الأعطال الحقيقية.

## أسماء أخرى

الاستثناءات للتحكم في التدفق (Exceptions for flow control)، العبارة المستخدمة في معظم أدلة الأسلوب. و«استخدام الاستثناءات كـgoto» (Using exceptions as goto)، نسبةً إلى حجة Joel Spolsky عام 2003 بأن الاستثناءات تتصرف كتعليمات [goto](https://en.wikipedia.org/wiki/Goto) بنقاط خروج غير مرئية. ويصوغ *Effective Java* لـJoshua Bloch القاعدة بصيغتها الإيجابية: استخدم الاستثناءات للحالات الاستثنائية فقط.

## الأعراض

- **كتل catch تحوي منطق عمل.** الـ`catch` هو حيث يعيش مسار «العميل جديد» أو مسار «استخدم الخطة الافتراضية».
- **استثناءات مخصصة لنتائج عادية.** `UserNotFoundException`، أو `InvalidCouponException`، أو `EndOfPageException`، تُرمى وتُلتقط على بعد أسطر قليلة من بعضها، كثيرًا في الوحدة نفسها.
- **الرمي للخروج من الحلقات أو الاستدعاءات الراجعة.** `throw` داخل `forEach` أو بحث تعاودي، يُلتقط خارجه مباشرة، لأن المؤلف أراد خروجًا مبكرًا.
- **حاول ثم التقط بدلًا من افحص ثم تصرّف** في مواقف يكون فيها الفحص رخيصًا وموثوقًا، مثل اختبار وجود مفتاح في خريطة.
- **تحقق يتوقف عند أول مشكلة.** يبلّغ نموذج عن خطأ واحد في كل مرة لأن كل فحص يرمي، فيصلح المستخدم حقلًا واحدًا، ويرسل، ويكتشف التالي.
- **ملفات تحليل أداء يهيمن عليها التقاط تتبع المكدس.** في الحلقات الساخنة، يظهر إنشاء كائنات الاستثناءات (الذي يسجّل المكدس) كلفة قابلة للقياس.
- **مصححات تتوقف باستمرار.** «توقف عند كل الاستثناءات» غير قابل للاستخدام لأن البرنامج يرمي آلاف المرات أثناء التشغيل العادي.

## الأسباب

- **واجهات برمجية ترمي للنتائج العادية.** إن كانت طريقة البحث الوحيدة ترمي حين يكون العنصر مفقودًا، فعلى كل مستدعٍ الالتقاط، وتنتشر العادة.
- **الإفراط في تعلّم «لا تُعِد رموز أخطاء».** [استبدال رمز الخطأ باستثناء](../استبدال-رمز-الخطأ-باستثناء/) نصيحة جيدة للإخفاقات الحقيقية. ومطبقةً على كل نتيجة غير سعيدة، تحوّل النتائج المتوقعة إلى استثناءات.
- **راحة الخروج غير المحلي.** يهرب `throw` من أي عدد من الاستدعاءات المتداخلة دفعة واحدة، وهو مغرٍ حين تريد إيقاف تعاود عميق أو تحقق متعدد الخطوات.
- **تعابير لغوية محمولة عبر اللغات.** تشجع Python على «الأسهل أن تطلب الصفح من أن تطلب الإذن» ([EAFP](https://docs.python.org/3/glossary.html#term-EAFP))، والاستثناءات رخيصة نسبيًا هناك. ومحمولًا إلى لغات أخرى، قد يكون الأسلوب نفسه أبطأ وأقل اصطلاحية.
- **لا طريقة جيدة للتعبير عن «واحدة من عدة نتائج».** دون أنواع الاتحاد أو [نوع النتيجة](../نوع-النتيجة/)، يبدو الرمي الطريقة الوحيدة لإعادة شيء غير قيمة النجاح.

## العواقب

- **تدفق تحكم مخفي.** لا يستطيع القارئ أن يرى من توقيع دالة أي النتائج تستطيع إنتاجها، أو أين سيهبط التحكم حين تحدث. فقد يُلتقط `throw` بعد إطار واحد إلى الأعلى أو عشرة.
- **منطق مبعثر.** يعيش المسار المتوقع وبدائله في كتل مختلفة، أحيانًا ملفات مختلفة، ففهم ميزة يعني قراءة كليهما ومعرفة كيف يتصلان.
- **كلفة أداء في المسارات الساخنة.** تلتقط معظم بيئات التشغيل تتبع مكدس حين يُنشأ استثناء، والرمي يهزم عدة تحسينات. وفي حلقة على ملايين السجلات، هذا كبير. وتنبّه إرشادات تصميم .NET من Microsoft إلى هذا بالضبط، وتوصي بنمطي Tester-Doer وTry-Parse بدلًا من ذلك.
- **تختبئ الأعطال بين الاستثناءات المتوقعة.** حين يوجد `catch (e)` لمعالجة «غير موجود»، فإنه يلتقط أيضًا `TypeError` الناتج عن خطأ برمجي، ما يحوّل هذا النمط المضاد إلى [إخفاء الأخطاء](../إخفاء-الأخطاء/).
- **تجربة مستخدم أسوأ.** التحقق بخطأ واحد في كل مرة يفرض رحلات ذهاب وإياب متكررة.
- **قابلية ملاحظة صاخبة.** تمتلئ متتبعات الأخطاء والسجلات بـ«استثناءات» ليست مشكلات، فتُتجاهل التنبيهات الحقيقية.

## مثال

تطبّق خدمة قسائم رموز الخصم عند الدفع. يرمي المستودع حين تكون قسيمة مفقودة، ويرمي المدقق لكل قاعدة يفحصها.

```typescript
class CouponNotFoundError extends Error {}
class CouponInvalidError extends Error {
  constructor(readonly reason: "expired" | "minimum-not-met" | "already-used") { super(reason); }
}

interface Coupon { code: string; percentOff: number; expiresAt: Date; minimumCents: number; singleUse: boolean }
interface Cart { customerId: string; subtotalCents: number }

declare const coupons: { findByCode(code: string): Promise<Coupon | undefined> };
declare const redemptions: { hasRedeemed(customerId: string, code: string): Promise<boolean> };

async function getCoupon(code: string): Promise<Coupon> {
  const coupon = await coupons.findByCode(code);
  if (!coupon) throw new CouponNotFoundError(code);
  return coupon;
}

async function validate(coupon: Coupon, cart: Cart, now: Date): Promise<void> {
  if (coupon.expiresAt < now) throw new CouponInvalidError("expired");
  if (cart.subtotalCents < coupon.minimumCents) throw new CouponInvalidError("minimum-not-met");
  if (coupon.singleUse && (await redemptions.hasRedeemed(cart.customerId, coupon.code))) {
    throw new CouponInvalidError("already-used");
  }
}

export async function applyCoupon(code: string, cart: Cart): Promise<{ totalCents: number; message: string }> {
  try {
    const coupon = await getCoupon(code.trim().toUpperCase());
    await validate(coupon, cart, new Date());
    const discount = Math.round((cart.subtotalCents * coupon.percentOff) / 100);
    return { totalCents: cart.subtotalCents - discount, message: `${coupon.percentOff}% off applied` };
  } catch (e) {
    if (e instanceof CouponNotFoundError) return { totalCents: cart.subtotalCents, message: "Unknown code" };
    if (e instanceof CouponInvalidError) return { totalCents: cart.subtotalCents, message: `Code not valid: ${e.reason}` };
    return { totalCents: cart.subtotalCents, message: "Could not apply code" }; // and a bug vanishes here
  }
}
```

القسائم المجهولة وغير الصالحة ليست استثنائية: أثناء حملة تسويقية، حصة كبيرة من الرموز المقدمة مكتوبة خطأً أو منتهية الصلاحية. ومع ذلك فالنتائج غير مرئية في توقيعي `getCoupon` و`validate`، اللتين تدعيان كلتاهما العودة بشكل عادي. ويمتص البديل الأخير في `catch` أيضًا انقطاع قاعدة بيانات أو خطأً مطبعيًا في حساب الخصم، ويبلّغ عنه العميل بـ«تعذّر تطبيق الرمز». والمطور الذي يقرأ `applyCoupon` عليه أن يعرف أي المساعدات ترمي أي الأصناف، ولا شيء في نظام الأنواع يخبره.

## الحل بعد إعادة الهيكلة

اجعل النتائج المتوقعة جزءًا من نوع الإرجاع واحتفظ بالاستثناءات للأعطال التي لا يستطيع المستدعي معالجتها بشكل معقول. وفي TypeScript، [الاتحاد المميّز](https://www.typescriptlang.org/docs/handbook/2/narrowing.html#discriminated-unions) الأداة الطبيعية: فيجبر المترجم كل مستدعٍ على التعامل مع كل نتيجة.

```typescript
type CouponCheck =
  | { ok: true; coupon: Coupon }
  | { ok: false; reason: "unknown" | "expired" | "minimum-not-met" | "already-used" };

async function checkCoupon(rawCode: string, cart: Cart, now: Date): Promise<CouponCheck> {
  const coupon = await coupons.findByCode(rawCode.trim().toUpperCase());
  if (!coupon) return { ok: false, reason: "unknown" };
  if (coupon.expiresAt < now) return { ok: false, reason: "expired" };
  if (cart.subtotalCents < coupon.minimumCents) return { ok: false, reason: "minimum-not-met" };
  if (coupon.singleUse && (await redemptions.hasRedeemed(cart.customerId, coupon.code))) {
    return { ok: false, reason: "already-used" };
  }
  return { ok: true, coupon };
}

const messages: Record<Exclude<CouponCheck, { ok: true }>["reason"], string> = {
  unknown: "We don't recognize that code.",
  expired: "That code has expired.",
  "minimum-not-met": "Add a little more to your cart to use this code.",
  "already-used": "You've already used this code.",
};

export async function applyCoupon(code: string, cart: Cart): Promise<{ totalCents: number; message: string }> {
  // Database or network faults still throw and reach the request handler's error middleware.
  const check = await checkCoupon(code, cart, new Date());
  if (!check.ok) return { totalCents: cart.subtotalCents, message: messages[check.reason] };

  const discount = Math.round((cart.subtotalCents * check.coupon.percentOff) / 100);
  return { totalCents: cart.subtotalCents - discount, message: `${check.coupon.percentOff}% off applied` };
}

// Usage
const result = await applyCoupon("spring25", { customerId: "cus_481", subtotalCents: 8_400 });
console.log(result.message);
```

تروي تواقيع الدوال الآن القصة كاملة. وإضافة سبب جديد، لنقل «مقيّد بالمنطقة»، يجعل سجل `messages` يفشل في الترجمة حتى يكتب أحدهم النص. ولم يعد انقطاع قاعدة البيانات يُترجم إلى «تعذّر تطبيق الرمز»؛ بل ينتشر ويُبلَّغ عنه بوصفه العطل الذي هو.

بدائل شائعة أخرى:

- **افحص قبل التصرف حين يكون الفحص موثوقًا.** `map.has(key)`، أو `Number.isFinite(x)`، أو `array.length` بدلًا من المحاولة والالتقاط. ويسمي كتالوج إعادة الهيكلة لـFowler هذا [Replace Exception with Precheck](https://refactoring.com/catalog/replaceExceptionWithPrecheck.html) (استبدال الاستثناء بفحص مسبق).
- **أعد قيم «ربما» لعمليات البحث.** `T | undefined` أو [نوع الخيار](../نوع-الخيار/) لـ«قد لا يوجد»، أو كائن [الحالة الخاصة](../الحالة-الخاصة/) حين يريد المستدعون قيمة افتراضية قابلة للاستخدام.
- **اجمع أخطاء التحقق بدلًا من رمي الأول.** يُظهر مقال Fowler عن استبدال رمي الاستثناءات بإشعار كيف تجمع كل مشكلة وتبلّغ عنها معًا. والأفضل من ذلك، [حلّل، لا تتحقق](../حلّل-لا-تتحقق/): حوّل المدخل غير الموثوق إلى قيمة بنوع مرة واحدة، معيدًا إما القيمة أو قائمة بالمشكلات.
- **استخدم مخارج اللغة نفسها.** `for...of` مع `break` أو `return`، أو `Array.prototype.some`، أو `find`، أو `break` موسوم بدلًا من الرمي خارج `forEach`.

احذر من التأرجح إلى الطرف المعاكس. الأعطال الحقيقية (ثابت مكسور، أو قاعدة بيانات غير قابلة للوصول، أو خطأ برمجي) ينبغي أن ترمي ما زالت. وإعادة كائن نتيجة لها يعيد إنشاء رموز الأخطاء فقط، وسيتجاهلها المستدعون.

## متى تستخدمه

الاستثناءات للنتائج غير القاتلة خيار معقول متعمد في بضع حالات:

- **حين يتوقعه تعبير اللغة الاصطلاحي.** ينتهي بروتوكول التكرار في Python بـ`StopIteration`، وأسلوب EAFP اصطلاحي ورخيص هناك. اتبع اللغة التي تكتب بها.
- **حين يُدخل الفحص أولًا سباقًا.** اختبار وجود ملف ثم فتحه خطأ من نوع وقت الفحص إلى وقت الاستخدام؛ وفتحه والتقاط «غير موجود» صحيح.
- **حين تكون النتيجة نادرة والمستدعي بعيدًا.** إجهاض محلل متداخل بعمق أو حساب طويل عند أول خطأ صياغي قاتل برمية واحدة، تُلتقط في المستوى الأعلى، قد يكون أوضح من تمرير نتيجة عبر كل إطار.
- **عند الحدود مع واجهات برمجية ترمي.** يرمي `JSON.parse` على المدخلات المشوهة؛ ولفّه مرة واحدة في دالة تعيد نتيجة هو الحركة الصحيحة، والـ`try` داخل ذلك الغلاف لا بأس به.
- **حين يستخدم إطار العمل الاستثناءات للتدفق بالتصميم.** تستخدم بعض أطر الويب الاستجابات أو إعادات التوجيه المرمية لاختصار معالجة الطلبات. اعمل مع إطار العمل، وأبقِ النمط محصورًا.

## متى لا تستخدمه

- **للنتائج التي تحدث روتينيًا**، مثل السجلات المفقودة، أو مدخلات المستخدم غير الصالحة، أو المدفوعات المرفوضة.
- **في الحلقات الساخنة أو المسارات عالية الإنتاجية**، حيث تتراكم كلف إنشاء الاستثناءات وفك المكدس.
- **للخروج من الحلقات، أو الاستدعاءات الراجعة، أو التعاود مبكرًا** حين توفر اللغة `break`، أو `return`، أو طرقًا قاطعة.
- **حين يكون موقع الالتقاط واسعًا.** الـcatch الذي يعالج استثناءك المتوقع سيلتقط أيضًا غير المتوقعة.
- **حين ينبغي أن تكون النتيجة مرئية في النوع.** إن كان على المستدعين معالجتها، فضعها في نوع الإرجاع حتى يستطيع المترجم إجبارهم.
- **للتحقق حيث يستفيد المستخدمون من رؤية كل المشكلات دفعة واحدة.**

## أنماط ذات صلة

- [إخفاء الأخطاء](../إخفاء-الأخطاء/): الرفيق المتكرر. كتل الالتقاط الواسعة المكتوبة لمعالجة الاستثناءات المتوقعة تبتلع أيضًا الأعطال الحقيقية.
- [نوع النتيجة](../نوع-النتيجة/) و[نوع الخيار](../نوع-الخيار/): أنواع تجعل النتائج المتوقعة صريحة في التواقيع.
- [استبدال رمز الخطأ باستثناء](../استبدال-رمز-الخطأ-باستثناء/): إعادة الهيكلة في الاتجاه المعاكس، صحيحة للإخفاقات الحقيقية ومفرطة الاستخدام حين تُطبق على النتائج العادية.
- [الحالة الخاصة](../الحالة-الخاصة/): كائن متعدد الأشكال لـ«مفقود» أو «مجهول» يتجنب القيم الفارغة والاستثناءات كليهما.
- [حلّل، لا تتحقق](../حلّل-لا-تتحقق/): طريقة لمعالجة المدخلات غير الصالحة بياناتٍ عند الحد.
- [الفشل السريع](../الفشل-السريع/): الاستثناءات الأداة الصحيحة لهذا، التوقف عند الأعطال الحقيقية فورًا.
- [شيفرة السباغيتي](../شيفرة-السباغيتي/): القفزات المدفوعة بالاستثناءات عبر الإطارات تنتج تدفقًا متشابكًا كـgoto غير المهيكل.

## المراجع وقراءات إضافية

- Joshua Bloch، *Effective Java*، الطبعة الثالثة، Addison-Wesley، 2018. البند «Use exceptions only for exceptional conditions» الصياغة المرجعية لهذه القاعدة، موضحةً بحلقة مصفوفة تنتهي بالتقاط استثناء تجاوز الحدود.
- Andrew Hunt وDavid Thomas، *The Pragmatic Programmer*، Addison-Wesley، 1999. ينصح باستخدام الاستثناءات للمشكلات الاستثنائية.
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يتضمن Replace Exception with Precheck وReplace Error Code with Exception. <https://refactoring.com/catalog/replaceExceptionWithPrecheck.html>
- Martin Fowler، «Replacing Throwing Exceptions with Notification in Validations»، martinfowler.com، 2014. <https://martinfowler.com/articles/replaceThrowWithNotification.html>
- Microsoft Learn، «Exceptions and Performance»، إرشادات تصميم .NET Framework. يصف نمطي Tester-Doer وTry-Parse. <https://learn.microsoft.com/en-us/dotnet/standard/design-guidelines/exceptions-and-performance>
- Joel Spolsky، «Exceptions»، Joel on Software، 13 أكتوبر 2003. <https://www.joelonsoftware.com/2003/10/13/13/>
- توثيق Python، مدخل المسرد «EAFP». <https://docs.python.org/3/glossary.html>
- Alexis King، «Parse, don't validate»، 2019. <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- Wikipedia، «Exception handling». <https://en.wikipedia.org/wiki/Exception_handling>
