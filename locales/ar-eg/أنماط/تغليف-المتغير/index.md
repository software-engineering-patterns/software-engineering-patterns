---
title: تغليف المتغير
slug: تغليف-المتغير
category: refactorings
kind: refactoring
summary: مرّر كل قراءة وكتابة لبيانات واسعة الاستخدام عبر زوج من الدوال، حتى يمكن التحكم في الوصول، ومراقبته، وتغييره في مكان واحد.
aliases:
  - تغليف المتغير
  - تغليف متغير
  - تغليف حقل
  - التغليف الذاتي للحقل
  - Encapsulate Variable
  - Encapsulate Field
  - Self-Encapsulate Field
tags:
  - refactoring
  - encapsulation
  - mutable-state
  - data
related:
  - تغليف-السجل
  - تغليف-المجموعة
  - البيانات-العامة
  - البيانات-القابلة-للتغيير
  - إعادة-تسمية-المتغير
  - إزالة-طريقة-التعيين
  - إخفاء-المعلومات
  - المفرد
---
# تغليف المتغير

## ملخص

يأخذ تغليف المتغير بيانات يقرؤها الكود ويكتبها مباشرة، مثل متغير على مستوى الوحدة، أو كائن إعداد مشترك، أو حقل عام، ويضع أمامها دالة قراءة ودالة تعيين. ثم يمر كل وصول عبر تلك الدوال. لا يتغير شيء في السلوك في اليوم الأول، لكنك حوّلت اعتمادًا مبعثرًا غير مرئي إلى نقطة اختناق واحدة تستطيع فيها التحقق من البيانات، أو تسجيلها، أو نسخها، أو إعادة هيكلتها. وفي الطبعة الأولى من *Refactoring* لـMartin Fowler كان أقرب المداخل Encapsulate Field (تغليف حقل) وSelf Encapsulate Field (التغليف الذاتي للحقل).

## الدافع

الدوال سهلة إعادة الهيكلة. إن أردت إعادة تسمية واحدة أو نقلها، تستطيع ترك القديمة خلفك ممرّرًا بينما يرحّل المستدعون. أما البيانات فأصعب. ليس للمتغير جسم يُمرَّر منه: كل قطعة كود تقرؤه أو تكتبه يجب أن تتغير في اللحظة نفسها التي تنقله فيها أو تعيد تسميته. ولمتغير محلي في دالة قصيرة هذا تافه. ولبيانات ذات نطاق واسع، إنه الفرق بين تغيير من خمس دقائق وأسبوع من التنسيق.

ولهذا يعامل Fowler البيانات القابلة للتغيير واسعة النطاق بوصفها إحدى العقبات الرئيسية أمام إعادة الهيكلة، ويدرج [البيانات العامة](../البيانات-العامة/) و[البيانات القابلة للتغيير](../البيانات-القابلة-للتغيير/) بين روائح الكود. والعلاج الذي يلجأ إليه أولًا [تغليف](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) البيانات خلف دوال، محوّلًا مشكلة صعبة (إعادة تنظيم البيانات) إلى سهلة (إعادة تنظيم الدوال).

حالما يتدفق كل وصول عبر دالة قراءة ودالة تعيين، تصبح عدة أشياء ممكنة:

- **تستطيع رؤية من يغيّر البيانات.** ضع نقطة توقف أو سطر تسجيل في دالة التعيين، فتظهر كل كتابة في النظام. ومع الوصول المباشر، يعني إيجاد الكود الذي كتب فوق قيمة البحث في قاعدة الكود كلها.
- **تستطيع التحقق من الكتابات.** تستطيع دالة التعيين رفض طول فترة سالب أو منطقة زمنية لا يدعمها النظام، لحظة الكتابة لا لاحقًا، بعيدًا عن السبب.
- **تستطيع التحكم في التعديل.** تستطيع دالة القراءة إعادة نسخة أو عرض للقراءة فقط حتى لا يستطيع المستدعون تغيير الحالة المشتركة من وراء ظهرك.
- **تستطيع تغيير التمثيل.** حالما لا يلمس أحد المتغير مباشرة، تستطيع إعادة تسميته، أو نقله إلى صنف، أو تقسيمه إلى حقلين، أو تحميله من قاعدة بيانات، ولا تتغير إلا دالتا الوصول.

هذا [إخفاء المعلومات](../إخفاء-المعلومات/)، الفكرة التي طرحها David Parnas في 1972: ضع كل قرار مرجح التغير خلف واجهة حتى لا يعتمد عليه باقي النظام. ويطبقه تغليف المتغير على أبسط قرار على الإطلاق، «أين تعيش هذه القيمة؟»

والتغليف أيضًا الخطوة الأولى للبيانات ذات البنية. حالما يصبح سجل خلف دوال وصول، يستطيع [تغليف السجل](../تغليف-السجل/) تحويله إلى صنف، ويستطيع [تغليف المجموعة](../تغليف-المجموعة/) منع المستدعين من تعديل قائمة مشتركة.

## الخطوات

1. **أنشئ دوال تغليف لقراءة المتغير وتحديثه.** في TypeScript، وحدة تصدّر دالة `get` ودالة `set` الشكل المعتاد للبيانات على مستوى الوحدة. ولحقل صنف، استخدم حقلًا خاصًا مع طرق أو مع دوال الوصول `get` و`set`.
2. **شغّل الفحوص الساكنة.** تُترجم الدوال الجديدة ولا تفعل شيئًا بعد.
3. **استبدل بكل إشارة مباشرة إلى المتغير استدعاءً للدالة المناسبة.** اختبر بعد كل استبدال، أو بعد كل ملف. تصبح القراءات استدعاءات لدالة القراءة؛ والإسنادات استدعاءات لدالة التعيين.
4. **قيّد ظهور المتغير.** توقف عن تصديره، أو علّم الحقل `private` (أو استخدم حقلًا خاصًا بـ`#`). وأي إشارة فاتتك تفشل الآن في الترجمة، وهذا مغزى هذه الخطوة. وإن لم تتح لك لغة أو مسار وصول ديناميكي تقييده، فأعد تسمية المتغير إلى شيء داخلي بوضوح وافحص ما ينكسر.
5. **اختبر.**
6. **إن كانت القيمة سجلًا أو مجموعة، فقرر كيف تحمي محتوياتها.** تغليف المتغير يمنع إعادة الإسناد، لكن المستدعي الذي يحصل على الكائن ما زال يستطيع تغيير حقوله. فإما أعد نسخة، أو أعد عرضًا للقراءة فقط، أو امضِ أبعد بـ[تغليف السجل](../تغليف-السجل/) أو [تغليف المجموعة](../تغليف-المجموعة/).

## مثال

يحتفظ نظام مواعيد عيادة بسياسة الجدولة في كائن مشترك قابل للتغيير. تغيّرها نقطة نهاية إدارية وقت التشغيل، وتقرؤها عدة وحدات.

```typescript
// scheduling-policy.ts
export interface SchedulingPolicy {
  slotMinutes: number;
  bufferMinutes: number;
  timeZone: string;
}

export const schedulingPolicy: SchedulingPolicy = {
  slotMinutes: 30,
  bufferMinutes: 10,
  timeZone: "America/Chicago",
};

// admin-routes.ts
schedulingPolicy.slotMinutes = body.slotMinutes;
schedulingPolicy.timeZone = body.timeZone;

// availability.ts
const step = schedulingPolicy.slotMinutes + schedulingPolicy.bufferMinutes;

// reminder-job.ts: a "temporary" tweak during a holiday week, never reverted
schedulingPolicy.bufferMinutes = 0;
```

يمنع نظام الوحدات في TypeScript أصلًا الملفات الأخرى من إعادة إسناد ربط مستورد، فلا يستطيع أحد كتابة `schedulingPolicy = ...` من الخارج. لكن أي أحد يستطيع تغيير حقوله. ويقول تقرير علة إن المواعيد تُحجز متتالية بلا هامش، وإيجاد الفاعل يعني البحث في كل ملف عن `bufferMinutes =`. ولا يوجد تحقق، فخطأ مطبعي في نموذج الإدارة قد يضبط `slotMinutes` على صفر ويكسر التوفر للجميع.

**الخطوة 1: أنشئ دوال الوصول.** أبقِ التصدير الحالي الآن حتى يظل الكود يُترجم بينما ترحّل.

```typescript
// scheduling-policy.ts
export interface SchedulingPolicy {
  slotMinutes: number;
  bufferMinutes: number;
  timeZone: string;
}

export const schedulingPolicy: SchedulingPolicy = {
  slotMinutes: 30,
  bufferMinutes: 10,
  timeZone: "America/Chicago",
};

export function getSchedulingPolicy(): SchedulingPolicy {
  return schedulingPolicy;
}

export function setSchedulingPolicy(next: SchedulingPolicy): void {
  Object.assign(schedulingPolicy, next);
}
```

**الخطوة 2: استبدل بالإشارات المباشرة، ملفًا تلو الآخر.**

```typescript
// admin-routes.ts
setSchedulingPolicy({ ...getSchedulingPolicy(), slotMinutes: body.slotMinutes, timeZone: body.timeZone });

// availability.ts
const policy = getSchedulingPolicy();
const step = policy.slotMinutes + policy.bufferMinutes;
```

تعديل العطلة في `reminder-job.ts` كتابة ما كان ينبغي أن تحدث أبدًا. وتحويلها إلى استدعاء لدالة التعيين يجعلها مرئية في المراجعة، حيث يمكن حذفها.

**الخطوة 3: قيّد الظهور واحمِ المحتويات.** توقف عن تصدير المتغير. الآن أي إشارة فائتة خطأ ترجمة. ثم اجعل دالة القراءة تعيد نسخة مجمّدة، وأضف تحققًا وخطاف تدقيق إلى دالة التعيين.

```typescript
// scheduling-policy.ts
export interface SchedulingPolicy {
  readonly slotMinutes: number;
  readonly bufferMinutes: number;
  readonly timeZone: string;
}

type PolicyListener = (previous: SchedulingPolicy, next: SchedulingPolicy) => void;

let current: SchedulingPolicy = Object.freeze({
  slotMinutes: 30,
  bufferMinutes: 10,
  timeZone: "America/Chicago",
});

const listeners: PolicyListener[] = [];

export function getSchedulingPolicy(): SchedulingPolicy {
  return current;
}

export function setSchedulingPolicy(next: SchedulingPolicy): void {
  if (!Number.isInteger(next.slotMinutes) || next.slotMinutes < 5 || next.slotMinutes > 240) {
    throw new RangeError(`slotMinutes must be an integer from 5 to 240, got ${next.slotMinutes}`);
  }
  if (!Number.isInteger(next.bufferMinutes) || next.bufferMinutes < 0) {
    throw new RangeError(`bufferMinutes must be a non-negative integer, got ${next.bufferMinutes}`);
  }
  if (!Intl.supportedValuesOf("timeZone").includes(next.timeZone)) {
    throw new RangeError(`Unsupported time zone: ${next.timeZone}`);
  }
  const previous = current;
  current = Object.freeze({ ...next });
  for (const listener of listeners) listener(previous, current);
}

export function onSchedulingPolicyChange(listener: PolicyListener): void {
  listeners.push(listener);
}
```

لأن الكائن المخزن مجمّد وكل تحديث يستبدل به كائنًا مجمّدًا جديدًا، تستطيع دالة القراءة إعادته مباشرة: لا يستطيع المستدعون تعديله، ومعدِّلات `readonly` تجعل المترجم يرفض محاولات ذلك. والمستدعي الذي يتمسك بسياسة قديمة يحتفظ بلقطة متسقة بدلًا من رؤية الحقول تتغير في منتصف حساب.

يبدو الاستخدام الآن هكذا:

```typescript
import {
  getSchedulingPolicy,
  onSchedulingPolicyChange,
  setSchedulingPolicy,
} from "./scheduling-policy.js";

onSchedulingPolicyChange((previous, next) => {
  console.info("scheduling policy changed", { previous, next });
});

setSchedulingPolicy({ ...getSchedulingPolicy(), bufferMinutes: 15 });

try {
  setSchedulingPolicy({ ...getSchedulingPolicy(), slotMinutes: 0 });
} catch (error) {
  console.error((error as Error).message); // slotMinutes must be an integer from 5 to 240, got 0
}
```

في المرة القادمة التي يسأل فيها أحدهم «من غيّر الهامش؟»، يجيب المستمع. وإن انتقلت السياسة لاحقًا إلى قاعدة بيانات أو صارت لكل عيادة، فلا تتغير إلا هذه الوحدة؛ فباقي النظام يستدعي `getSchedulingPolicy()` أصلًا.

**تنويع حقل الصنف.** لحقل عام على صنف، تتيح لك دوال الوصول `get` و`set` في TypeScript التغليف دون تغيير صياغة أي موضع استدعاء: `clinic.capacity = 12` تظل تُترجم، لكنها الآن تشغّل دالة التعيين خاصتك. وهذا مريح، ويخفي حقيقة أن الإسناد يؤدي عملًا. فضّل الطرق الصريحة حين تتحقق دالة التعيين أو لها آثار جانبية ينبغي أن يدركها المستدعون.

## متى تستخدمه

- **حين تُقرأ البيانات أو تُكتب من أكثر من وحدة.** كلما اتسع النطاق، ازدادت فائدة نقطة الوصول. المتغيرات على مستوى الوحدة، وكائنات الإعداد المشتركة، والحقول العامة هي المرشحات المعتادة.
- **حين تحتاج معرفة من يغيّر قيمة.** دالة التعيين مكان واحد للتسجيل، أو التتبع، أو التوقف.
- **حين تريد التحقق من الكتابات.** ارفض القيم غير الصالحة لحظة تعيينها، قريبًا من السبب.
- **حين تخطط لنقل البيانات، أو إعادة تسميتها، أو إعادة هيكلتها.** غلّف أولًا، ثم غيّر التمثيل خلف الدوال. انظر [إعادة تسمية المتغير](../إعادة-تسمية-المتغير/) لإعادات التسمية واسعة النطاق.
- **خطوةً أولى نحو تغليف السجل أو تغليف المجموعة.** تحكّم في المرجع قبل أن تتحكم في المحتويات.
- **حين تفك تشابك الحالة العامة من أجل الاختبار.** تعطي دالة التعيين الاختبارات طريقة متحكمًا بها لتثبيت قيمة معروفة واستعادة القديمة بعد ذلك.

## متى لا تستخدمه

- **للمتغيرات المحلية في الدوال القصيرة.** إن كان كل استخدام على الشاشة نفسها، فدوال الوصول تضيف مراسم بلا حماية.
- **للقيم غير القابلة للتغيير.** رقم `const` أو كائن مجمّد بعمق لا يستطيع المستدعون تغييره، فيذهب معظم الدافع. ويلاحظ Fowler أن البيانات غير القابلة للتغيير تحتاج التغليف أقل بكثير، وإن كان قد يظل مفيدًا إن توقعت نقلها أو إعادة تسميتها.
- **حين لا تفعل دالة قراءة ودالة تعيين إلا كشف الحقل تحت اسم مختلف.** دوال الوصول التي تمرر كل قراءة وكتابة دون أي فحوص أو نسخ أفضل من لا شيء أثناء الترحيل، لكنها وحدها تنكّر رقيق. الهدف نقل السلوك إلى جوار البيانات، لا توليد كود متكرر. انظر [إزالة طريقة التعيين](../إزالة-طريقة-التعيين/) حين لا ينبغي أن يكون الحقل قابلًا للكتابة إطلاقًا.
- **حين يكون الإصلاح الحقيقي التوقف عن مشاركة البيانات.** أحيانًا تغليف متغير عام لا يصنع إلا [المفرد](../المفرد/). وإن كان كل مستدعٍ يستطيع استقبال القيمة معاملًا، فتمريرها صراحة كثيرًا ما يكون أنظف وأسهل اختبارًا.
- **حين يكون الوصول على مسار ساخن وتنسخ دالة القراءة بيانات كبيرة.** إعادة نسخة دفاعية من مصفوفة كبيرة عند كل قراءة قد تكون مكلفة؛ جمّد وشارك، أو استخدم عرضًا للقراءة فقط، بدلًا من ذلك.

## أنماط ذات صلة

- [تغليف السجل](../تغليف-السجل/): يستبدل بسجل محفوظ في متغير مغلّف صنفًا يتحكم في حقوله.
- [تغليف المجموعة](../تغليف-المجموعة/): يمنع المستدعين من تعديل مجموعة مشتركة بكشف عمليات إضافة وإزالة بدلًا من ذلك.
- [البيانات العامة](../البيانات-العامة/): رائحة الكود التي تعالجها عملية إعادة الهيكلة هذه أولًا.
- [البيانات القابلة للتغيير](../البيانات-القابلة-للتغيير/): الرائحة الأوسع للبيانات التي تتغير بطرق يصعب تتبعها.
- [إعادة تسمية المتغير](../إعادة-تسمية-المتغير/): إعادة تسمية متغير واسع الاستخدام أكثر أمانًا بكثير حالما يُغلَّف.
- [إزالة طريقة التعيين](../إزالة-طريقة-التعيين/): يزيل دالة التعيين حين ينبغي أن تكون القيمة ثابتة بعد الإنشاء.
- [إخفاء المعلومات](../إخفاء-المعلومات/): مبدأ التصميم وراء وضع البيانات خلف واجهة.
- [المفرد](../المفرد/): نمط كثيرًا ما تتحول إليه المتغيرات العامة المغلّفة، للأفضل أو للأسوأ.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يقدم الفصل 6 تغليف المتغير، ويناقش الفصل 3 رائحتي Global Data وMutable Data. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Encapsulate Variable»، كتالوج Refactoring، refactoring.com. <https://refactoring.com/catalog/encapsulateVariable.html>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الأولى (مع Kent Beck وJohn Brant وWilliam Opdyke وDon Roberts)، Addison-Wesley، 1999. مدخلا «Encapsulate Field» و«Self Encapsulate Field».
- David L. Parnas، «On the Criteria To Be Used in Decomposing Systems into Modules»، *Communications of the ACM*، 15(12)، 1972. الصياغة الأصلية لإخفاء المعلومات. <https://doi.org/10.1145/361598.361623>
- William Wulf وMary Shaw، «Global Variable Considered Harmful»، *ACM SIGPLAN Notices*، 1973. حجة مبكرة ضد المتغيرات المشتركة غير المقيدة.
- Kent Beck، *Implementation Patterns*، Addison-Wesley، 2007. يناقش الحالة، ودوال الوصول، ومتى تكون دوال التعيين مناسبة.
- MDN Web Docs، «Object.freeze()». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/freeze>
- توثيق TypeScript، «Classes»، يغطي `readonly`، و`private`، والحقول الخاصة بـ`#`، ودوال الوصول `get` و`set`. <https://www.typescriptlang.org/docs/handbook/2/classes.html>
- Wikipedia، «Global variable». <https://en.wikipedia.org/wiki/Global_variable>
