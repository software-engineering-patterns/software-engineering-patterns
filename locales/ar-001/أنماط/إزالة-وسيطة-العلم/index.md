---
title: إزالة وسيطة العلم
slug: إزالة-وسيطة-العلم
category: refactorings
kind: refactoring
summary: استبدل بوسيطة منطقية أو تعدادية يمررها المستدعون لاختيار المنطق الذي تشغّله دالة دالةً منفصلة مسماة صراحة لكل خيار.
aliases:
  - إزالة وسيطة العلم
  - استبدال المعامل بدوال صريحة
  - Remove Flag Argument
  - Replace Parameter with Explicit Methods
tags:
  - refactoring
  - api-design
  - functions
  - readability
related:
  - وسيطة-العلم
  - إضافة-معاملات-إلى-الدالة
  - تفكيك-الشرط
  - تغيير-تصريح-الدالة
  - فصل-الاستعلام-عن-المعدِّل
  - مفتاح-الميزة
  - الانفجار-التوافقي
---
# إزالة وسيطة العلم

## ملخص

تأخذ إزالة وسيطة العلم دالة يمرر مستدعيها قيمة حرفية، عادةً `true` أو `false`، ليخبرها أيًّا من سلوكين (أو أكثر) تشغّل، وتستبدل بها دالة مسماة صراحة لكل سلوك. تصبح `cancelSubscription(sub, true)` `cancelImmediately(sub)`، وتصبح `cancelSubscription(sub, false)` `cancelAtPeriodEnd(sub)`. وتبدأ مواضع الاستدعاء بقول ما تعنيه. ويضمّنها Martin Fowler في فصل «Refactoring APIs» من الطبعة الثانية من *Refactoring*؛ وفي الطبعة الأولى كانت Replace Parameter with Explicit Methods (استبدال المعامل بدوال صريحة).

## الدافع

وسيطة [منطقية](https://en.wikipedia.org/wiki/Boolean_data_type) في موضع استدعاء لا تخبر القارئ بشيء تقريبًا. انظر إلى هذا:

```typescript
await cancelSubscription(sub, true);
```

صحيح ماذا؟ فورًا؟ مع استرداد؟ إشعار العميل؟ عليك فتح الدالة لتعرف، وكذلك المراجع التالي. ويشتكي مدخل Fowler في مدونته «FlagArgument» الشكوى نفسها: معنى العلم مخفي عن الكود الذي يختاره.

مشكلة القارئ هي النصف المرئي. والنصف الآخر بنيوي. وسيطة العلم تعني أن الدالة تحتوي سلوكين مختلفين مربوطين بـ`if`. وكل مستدعٍ يريد واحدًا بالضبط منهما، ودائمًا الواحد نفسه، لأنه يمرر قيمة حرفية. والواجهة الحقيقية للدالة دالتان تتظاهران بأنهما واحدة. وتغطي صفحة رائحة [وسيطة العلم](../وسيطة-العلم/) الأعراض بعمق أكبر؛ وهذه الصفحة عن الإصلاح.

تساعد الدوال الصريحة بعدة طرق:

- **توثّق مواضع الاستدعاء نفسها.** `cancelAtPeriodEnd(sub)` لا تحتاج شرحًا.
- **لكل دالة مهمة واحدة،** ويمكن أن تكون معاملاتها بالضبط ما تحتاجه تلك المهمة. يحتاج الإلغاء الفوري حساب استرداد؛ ويحتاج الإلغاء في نهاية الفترة تاريخًا مجدولًا. ومع دالة واحدة، تتسرب مجموعتا المعاملات إلى المسارين.
- **تعمل الأدوات أفضل.** «جد كل الإشارات» على `cancelImmediately` تسرد كل مكان يلغي فورًا. و«جد كل الإشارات» على `cancelSubscription` تسرد كل شيء، وعليك قراءة كل علم.
- **تتضاعف الأعلام بشكل سيئ.** علمان يصنعان أربعة مسارات، وثلاثة ثمانية، لا يختبر أحد معظمها. انظر [الانفجار التوافقي](../الانفجار-التوافقي/).

يعرّف Fowler وسيطة العلم تعريفًا ضيقًا: يمرر المستدعي *قيمة حرفية* لاختيار الكود الذي يعمل. وإن جاءت القيمة من بيانات (مربع اختيار في نموذج إداري، أو حقل في طلب)، فالمعامل يحمل معلومات، لا يختار مسار كود وقت التصميم، وتتغير المفاضلة. وذلك التمييز يوجّه الخطوات أدناه.

## الخطوات

1. **أنشئ دالة صريحة لكل قيمة للعلم.** إن كان للدالة الأصلية شرط توزيع واضح في الأعلى، فطبّق [تفكيك الشرط](../تفكيك-الشرط/) لتحويل كل فرع إلى دالته الخاصة. وإن كان العلم منسوجًا عبر الجسم، فابدأ بإنشاء دوال تغليف تستدعي الأصلية بكل قيمة حرفية؛ ويمكنك فك تشابك الجسم لاحقًا.
2. **لكل مستدعٍ يمرر قيمة حرفية، استبدل بالاستدعاء الدالة الصريحة المطابقة.** واختبر بعد كل واحد.
3. **عالج المستدعين الذين يمررون قيمة محسوبة.** إما اجعلهم يختارون الدالة الصريحة بشرطهم الخاص، أو أبقِ الدالة الأصلية موزّعًا رقيقًا لأولئك المستدعين فقط.
4. **حين لا يعود أي مستدعٍ يمرر العلم، أزل الدالة الأصلية،** أو اجعلها خاصة إن كانت ما زالت تحمل المنطق المشترك.
5. **نظّف الدوال الصريحة.** أزل المعاملات التي لم تعد كلٌّ منها تحتاجها، باستخدام [تغيير تصريح الدالة](../تغيير-تصريح-الدالة/).

## مثال

**قبل.** تلغي خدمة فوترة الاشتراكات إما فورًا (مع استرداد تناسبي) أو في نهاية فترة الفوترة الحالية.

```typescript
interface Subscription {
  id: string;
  customerId: string;
  priceCents: number;
  periodStart: Date;
  periodEnd: Date;
  status: "active" | "canceling" | "canceled";
  cancelAt?: Date;
}

interface BillingGateway {
  refund(customerId: string, amountCents: number, reason: string): Promise<void>;
}

interface SubscriptionStore {
  save(sub: Subscription): Promise<void>;
}

const DAY_MS = 86_400_000;

export async function cancelSubscription(
  sub: Subscription,
  immediate: boolean,
  deps: { gateway: BillingGateway; store: SubscriptionStore; now: Date },
): Promise<Subscription> {
  if (immediate) {
    const totalDays = (sub.periodEnd.getTime() - sub.periodStart.getTime()) / DAY_MS;
    const unusedDays = Math.max(0, (sub.periodEnd.getTime() - deps.now.getTime()) / DAY_MS);
    const refundCents = Math.floor((sub.priceCents * unusedDays) / totalDays);
    if (refundCents > 0) {
      await deps.gateway.refund(sub.customerId, refundCents, `Prorated refund for ${sub.id}`);
    }
    const canceled: Subscription = { ...sub, status: "canceled", cancelAt: deps.now };
    await deps.store.save(canceled);
    return canceled;
  } else {
    const canceling: Subscription = { ...sub, status: "canceling", cancelAt: sub.periodEnd };
    await deps.store.save(canceling);
    return canceling;
  }
}
```

يبدو المستدعون هكذا:

```typescript
// Customer clicked "Cancel" in account settings
await cancelSubscription(sub, false, deps);

// Fraud team blocks an account
await cancelSubscription(sub, true, deps);
```

مسار نهاية الفترة لا يلمس أبدًا `gateway` أو `now`، ومع ذلك عليه استلامهما.

**الخطوة 1: فكّك الشرط إلى دالتين صريحتين.** تأخذ كلٌّ منهما فقط ما تستخدمه.

```typescript
export async function cancelImmediately(
  sub: Subscription,
  deps: { gateway: BillingGateway; store: SubscriptionStore; now: Date },
): Promise<Subscription> {
  const refundCents = proratedRefundCents(sub, deps.now);
  if (refundCents > 0) {
    await deps.gateway.refund(sub.customerId, refundCents, `Prorated refund for ${sub.id}`);
  }
  const canceled: Subscription = { ...sub, status: "canceled", cancelAt: deps.now };
  await deps.store.save(canceled);
  return canceled;
}

export async function cancelAtPeriodEnd(
  sub: Subscription,
  store: SubscriptionStore,
): Promise<Subscription> {
  const canceling: Subscription = { ...sub, status: "canceling", cancelAt: sub.periodEnd };
  await store.save(canceling);
  return canceling;
}

function proratedRefundCents(sub: Subscription, now: Date): number {
  const totalDays = (sub.periodEnd.getTime() - sub.periodStart.getTime()) / DAY_MS;
  const unusedDays = Math.max(0, (sub.periodEnd.getTime() - now.getTime()) / DAY_MS);
  return Math.floor((sub.priceCents * unusedDays) / totalDays);
}
```

**الخطوة 2: استبدل بالمستدعين الحرفيين.** يربط التطبيق اعتماداته مرة:

```typescript
declare const gateway: BillingGateway;
declare const store: SubscriptionStore;
declare const subscriptions: { get(id: string): Promise<Subscription> };

// Customer clicked "Cancel" in account settings
await cancelAtPeriodEnd(sub, store);

// Fraud team blocks an account
await cancelImmediately(sub, { gateway, store, now: new Date() });
```

**الخطوة 3: مستدعٍ بقيمة محسوبة.** لوحة الدعم فيها مربع اختيار، «ألغِ فورًا واسترد». وهناك العلم حقًا بيانات من شخص. دع الحد يتخذ الاختيار صراحة:

```typescript
async function handleSupportCancel(request: { subscriptionId: string; immediate: boolean }): Promise<Subscription> {
  const sub = await subscriptions.get(request.subscriptionId);
  return request.immediate
    ? cancelImmediately(sub, { gateway, store, now: new Date() })
    : cancelAtPeriodEnd(sub, store);
}
```

لم يختفِ الشرط، ولا ينبغي أن يختفي: القرار حقيقي. لقد انتقل إلى المكان الوحيد الذي لديه سبب لاتخاذه، بجانب مدخل المستخدم، بدلًا من الاختباء داخل منطق الفوترة حيث يدفع كل مستدعٍ ثمنه.

**الخطوة 4.** مع عدم بقاء مستدعين، احذف `cancelSubscription`. وصار حساب التناسب الآن [دالة نقية](../الدالة-النقية/) يمكنك اختبارها بالتواريخ وحدها.

### ماذا عن كائن خيارات؟

إصلاح شائع في منتصف الطريق استبدال خاصية مسماة بالقيمة المنطقية الموضعية: `cancelSubscription(sub, { immediate: true })`. يحل ذلك مشكلة القراءة في موضع الاستدعاء، ولاختيار موجه بالبيانات حقًا، أو لخيارات مستقلة كثيرة تعدّل سلوكًا واحدًا (`{ includeArchived: true, limit: 50 }`)، فهو تصميم جيد. ولا يصلح المشكلة البنيوية حين يختار الخيار بين خوارزميتين مختلفتين. فالدالة ما زالت تحتوي الاثنتين، وما زالت تحتاج مجموعتي الاعتمادات، وما زالت تجعل «جد كل الإشارات» عديمة الفائدة. استخدم الخيارات المسماة للإعدادات؛ واستخدم دوالًا منفصلة للسلوكيات المنفصلة.

## متى تستخدمه

- **حين يمرر المستدعون قيمة حرفية `true` أو `false` أو تعدادية.** تلك القيمة الحرفية اختيار وقت التصميم، واسم الدالة يعبّر عنه أفضل.
- **حين ينقسم جسم الدالة إلى فروع منفصلة على العلم.** سلوكان في دالة واحدة هي البنية التي تفكّها عملية إعادة الهيكلة هذه.
- **حين تحتاج الفروع اعتمادات أو معاملات مختلفة.** يتيح التقسيم لكل دالة طلب ما تستخدمه بالضبط.
- **حين تكون هناك عدة أعلام.** كل قيمة منطقية إضافية تضاعف المسارات. والدوال الصريحة للتركيبات المستخدمة فعلًا تقلّص السطح إلى ما يحتاجه المستدعون.
- **حين تصمم واجهة برمجية عامة جديدة.** تجنب علم في واجهة منشورة أرخص بكثير من إزالته لاحقًا.

## متى لا تستخدمه

- **حين تأتي القيمة من بيانات في معظم مواضع الاستدعاء.** إن كان كل مستدعٍ تقريبًا يمرر متغيرًا من مدخل مستخدم أو إعدادات، فيجب أن يوجد موزّع في مكان ما. أبقِ المعامل، ويُفضّل خيارًا مسمى أو تعدادًا وصفيًا بدلًا من قيمة منطقية مجردة.
- **حين يعدّل العلم قيمة واحدة بدلًا من اختيار مسار.** `formatPrice(cents, { showCurrency: true })` تغيّر تفصيلة في الخوارزمية نفسها. وهذه إعدادات؛ و[إضافة معاملات إلى الدالة](../إضافة-معاملات-إلى-الدالة/) عملية إعادة الهيكلة ذات الصلة، في الاتجاه الآخر.
- **حين تكون التركيبات كلها مستخدمة فعلًا.** ثلاثة خيارات مستقلة مستخدمة في التركيبات الثماني كلها ستحتاج ثماني دوال. والخيارات المسماة في دالة واحدة أوضح هناك.
- **حين يكون [مفتاح ميزة](../مفتاح-الميزة/) وقت التشغيل.** المفتاح المقروء من الإعدادات للتبديل بين الكود القديم والجديد مقصود أن يكون مؤقتًا وموجهًا بالبيانات. أزل المفتاح والمسار القديم حين ينتهي الطرح، بدلًا من التقسيم إلى دوال دائمة.
- **حين تكون الدالة واجهة برمجية منشورة لا تستطيع تغييرها.** أضف الدوال الصريحة بجانبها، وعلّم النسخة ذات العلم مهملة، ورحّل المستدعين مع الوقت.

## إعادة الهيكلة العكسية

ليس هناك عكس مسمى في الطبعة الثانية لـFowler. والاتجاه المعاكس، دمج عدة دوال في واحدة بمعامل، هو [إضافة معاملات إلى الدالة](../إضافة-معاملات-إلى-الدالة/)، وهو الحركة الصحيحة حين تتشارك الدوال خوارزمية واحدة وتختلف فقط في البيانات. وفي الطبعة الأولى، جلست Parameterize Method وReplace Parameter with Explicit Methods جنبًا إلى جنب نظيرتين. وإن وجدت نفسك يومًا تريد دمج دوال صريحة عائدة خلف قيمة منطقية، فتحقق أولًا هل الأجسام هي نفسها حقًا؛ وإن كانت تتفرع، فأبقها منفصلة.

## أنماط ذات صلة

- [وسيطة العلم](../وسيطة-العلم/): رائحة الكود التي تزيلها عملية إعادة الهيكلة هذه.
- [إضافة معاملات إلى الدالة](../إضافة-معاملات-إلى-الدالة/): الحركة المعاكسة، للمعاملات التي تحمل بيانات بدلًا من اختيار سلوك.
- [تفكيك الشرط](../تفكيك-الشرط/): الخطوة الآلية الأولى حين توزّع الدالة على العلم في الأعلى.
- [تغيير تصريح الدالة](../تغيير-تصريح-الدالة/): يقلّم معاملات كل دالة صريحة بعد ذلك.
- [فصل الاستعلام عن المعدِّل](../فصل-الاستعلام-عن-المعدِّل/): عملية إعادة هيكلة أخرى للواجهات تقسم دالة واحدة إلى اثنتين بغرضين أوضح.
- [مفتاح الميزة](../مفتاح-الميزة/): علم وقت التشغيل بغرض ودورة حياة مختلفين، ليس مرشحًا لعملية إعادة الهيكلة هذه.
- [الانفجار التوافقي](../الانفجار-التوافقي/): ما تنمو إليه الأعلام المتعددة في دالة واحدة.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يقدم الفصل 11، «Refactoring APIs»، إزالة وسيطة العلم. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Remove Flag Argument»، كتالوج Refactoring، refactoring.com. <https://refactoring.com/catalog/removeFlagArgument.html>
- Martin Fowler، «FlagArgument»، martinfowler.com، 2011. المقال القصير وراء عملية إعادة الهيكلة، بما فيه التمييز بين الأعلام الحرفية والموجهة بالبيانات. <https://martinfowler.com/bliki/FlagArgument.html>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الأولى، Addison-Wesley، 1999. مدخل Replace Parameter with Explicit Methods.
- Robert C. Martin، *Clean Code: A Handbook of Agile Software Craftsmanship*، Prentice Hall، 2008. يجادل الفصل 3، «Functions»، ضد وسائط العلم لأنها تعلن أن الدالة تفعل أكثر من شيء واحد.
- Steve McConnell، *Code Complete*، الطبعة الثانية، Microsoft Press، 2004. الفصل 7، «High-Quality Routines»، عن معاملات الروتينات والتماسك.
- Pete Hodgson، «Feature Toggles (aka Feature Flags)»، martinfowler.com، 2017. لحالة علم وقت التشغيل التي هي اهتمام مختلف. <https://martinfowler.com/articles/feature-toggles.html>
- Wikipedia، «Boolean data type». <https://en.wikipedia.org/wiki/Boolean_data_type>
