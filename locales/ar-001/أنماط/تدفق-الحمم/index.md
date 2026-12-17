---
title: تدفق الحمم
slug: تدفق-الحمم
category: anti-patterns
kind: anti-pattern
summary: كود تجريبي أو نصف منجز يتصلب في الإنتاج، ولأن لا أحد يتذكر لماذا هو هناك، لا يجرؤ أحد على إزالته.
aliases:
  - تدفق الحمم
  - الشيفرة الميتة
  - الكود المتحجر
  - Lava Flow
  - Dead Code
  - Fossilized code
tags:
  - dead-code
  - technical-debt
  - legacy-code
  - maintainability
  - refactoring
related:
  - الشيفرة-الميتة
  - إزالة-الشيفرة-الميتة
  - مرساة-القارب
  - العمومية-التخمينية
  - مفتاح-الميزة
  - اختبار-التوصيف
  - سجل-القرارات-المعمارية
  - كرة-الطين-الكبيرة
---
# تدفق الحمم

## ملخص

تدفق الحمم هو ما يحدث حين يُشحن كود كُتب على عجل، أو تجربةً، أو لاتجاه تخلى عنه الفريق لاحقًا، إلى الإنتاج ثم يتصلب كالحمم المبردة. لا أحد يتذكر لماذا هو موجود، ولا أحد يستطيع إثبات أنه غير مستخدم، فيلتف حوله كل مطور جديد. ومع الوقت تصبح قاعدة الكود طبقات من كود متصلب نصف مفهوم يدفع الجميع ثمن صيانته ولا أحد مستعد للمسه.

## أسماء أخرى

يذكر Brown وآخرون «الشيفرة الميتة» (Dead Code) اسمًا بديلًا في *AntiPatterns* (1998). وفي هذا الفهرس، [الشيفرة الميتة](../الشيفرة-الميتة/) رائحة كود منفصلة: كود يُثبت أنه لا يعمل أبدًا. وتدفق الحمم أوسع وأكثر إزعاجًا. فهو يشمل كودًا قد يعمل، لأسباب لا يستطيع أحد تفسيرها، ويتعلق بالخوف وعدم اليقين حول ذلك الكود بقدر ما يتعلق بالكود نفسه. وستسمع أيضًا «الكود المتحجر» (fossilized code) أو «الطبقات الأثرية».

## الأعراض

- **عدة نسخ من الشيء نفسه.** توجد `calculateFee`، و`calculateFeeV2`، و`calculateFeeNew`، و`legacyFee` كلها، ولست متأكدًا أيها يستدعيه الدفع.
- **كتل معلّقة لا يحذفها أحد.** كثيرًا ما تحمل ملاحظة مثل «أبقِه حاليًا» من مؤلف غادر قبل سنوات.
- **تعليقات «لا تلمس».** تحذيرات دون شرح لما سينكسر.
- **معاملات وحقول وأعلام إعداد تبدو غير مستخدمة.** علم `useNewEngine` قيمته true دائمًا في كل بيئة، أو معامل دالة يمرره كل مستدعٍ `null`.
- **تجريدات مهجورة.** واجهة بتنفيذ واحد وتنفيذ ثانٍ نصف مكتوب، من ترحيل توقف في منتصفه.
- **كود بلا اختبارات وبلا مستدعين تستطيع إيجادهم**، لكنه مُصدَّر، أو يُتأمَّل فيه بالانعكاس، أو يمكن الوصول إليه عبر بحث قائم على النصوص، فلا تستطيع الأدوات الساكنة إثبات أنه ميت.
- **علامات TODO وTBD أقدم من الفريق الحالي.**
- **تأهيل يتضمن «تجاهل ذلك المجلد».**

## الأسباب

- **نماذج أولية رُقّيت إلى الإنتاج.** كُتب كود استكشافي لتعلّم شيء. نجح بما يكفي، وحل الموعد النهائي، وشُحن دون إعادة كتابة.
- **تغيّر الاتجاه دون تنظيف.** بدأ الفريق الانتقال إلى محرك تسعير جديد، ثم تبدلت الأولويات. فيبقى المحركان، يربطهما كود لاصق.
- **معرفة ضائعة.** انتقل المطورون الذين كانوا يعرفون أي كود حي وأيه تجريبي. ويشدد Brown وآخرون على هذا: تدفق الحمم عرض لتطوير مضى دون معمارية موثقة أو إدارة إعدادات.
- **خوف بلا دليل.** دون اختبارات أو قياس عن بُعد من الإنتاج، حذف الكود مقامرة، ومن يحذفه يتحمل اللوم إن انكسر شيء. وإبقاؤه لا يكلف شيئًا مرئيًا.
- **لا ملكية.** الكود المشترك الذي يخص «الجميع» لا ينظفه أحد.
- **النسخ والتعديل استراتيجيةً للتغيير.** بدلًا من تغيير دالة، ينسخها المطورون باسم جديد ويغيّرون النسخة، تاركين الأصل لمن قد يستدعيه.

## العواقب

- **كل قارئ يدفع ضريبة.** يقضي المطورون وقتًا في فهم كود قد لا يهم، ولا يستطيعون تمييز الكود الذي يهم.
- **تُصلح الأخطاء في المكان الخاطئ.** يرقّع مطور `calculateFeeV2` بينما يستدعي الإنتاج `calculateFee`، ويُغلق بلاغ الخلل بينما ما زال العملاء يرونه.
- **التغييرات تنتشر.** يجب أن تحدّث إعادات الهيكلة، وتغييرات الأنواع، وترقيات الاعتماديات الكود الميت والحي معًا، لأن المترجم لا يستطيع التمييز بينهما.
- **تعرّض أمني.** ما زالت نقاط النهاية والمعالجات المنسية تعمل في الإنتاج، دون ترقيع ودون مراقبة.
- **التدفق ينمو.** يُبنى كود جديد فوق حمم قديمة لأنها موجودة، وهو ما يجعل الكود القديم أصعب إزالة. وكل طبقة تجعل التالية أرجح.
- **ينجرف النظام نحو [كرة الطين الكبيرة](../كرة-الطين-الكبيرة/).** الطبقات المتصلبة ذات الغرض غير الواضح من المكونات الرئيسية للطين.

كثيرًا ما يُخلط تدفق الحمم بـ[مرساة القارب](../مرساة-القارب/). مرساة القارب مكون يعرف الفريق أنه عديم الفائدة (مكتبة باهظة، أو إطار عمل لم يتبنه أحد) ويبقيه بسبب ما كلّفه. وتدفق الحمم كود فائدته مجهولة، يُبقى بسبب ما قد تكلفه إزالته. وعلاج مرساة القارب قرار؛ وعلاج تدفق الحمم دليل.

## مثال

تحسب خدمة مدفوعات رسوم التجار. مرت بمشروعين لـ«محرك رسوم جديد»، لم يكتمل أيٌّ منهما.

```typescript
export interface Transaction {
  merchantId: string;
  amountCents: number;
  currency: string;
  cardPresent: boolean;
  batchId?: string;
}

// DO NOT REMOVE: used by reconciliation? (2019)
export function legacyFee(amountCents: number): number {
  return Math.round(amountCents * 0.029) + 30;
}

export function calculateFee(tx: Transaction, opts: { useNewEngine?: boolean; region?: string | null } = {}): number {
  if (opts.useNewEngine) return calculateFeeV2(tx);
  // const fee = legacyFee(tx.amountCents);
  // if (tx.currency !== "USD") return fee + fxSurcharge(tx);
  const rate = tx.cardPresent ? 0.026 : 0.029;
  return Math.round(tx.amountCents * rate) + 30;
}

// New engine, phase 1 of 3. TODO: tiers, FX, batches
export function calculateFeeV2(tx: Transaction): number {
  const base = tx.cardPresent ? 0.026 : 0.029;
  const fee = Math.round(tx.amountCents * base) + 30;
  return tx.batchId ? adjustForBatch(fee, tx.batchId) : fee;
}

// Not sure what this does, Priya wrote it for the Q3 pilot
function adjustForBatch(fee: number, batchId: string): number {
  return batchId.startsWith("PILOT-") ? Math.max(fee - 10, 0) : fee;
}

export const FEE_FLAGS = { useNewEngine: true, enableFxSurcharge: false, pilotBatches: true };

// Callers across the codebase, found by searching:
//   checkout:       calculateFee(tx, { useNewEngine: FEE_FLAGS.useNewEngine, region: null })
//   reconciliation: registry["legacyFee"](row.amount)   <- string lookup, invisible to "find references"
```

انظر ما يجب أن يستنتجه قادم جديد قبل تغيير سعر البطاقة الحاضرة. يضبط الإنتاج `useNewEngine` على true، فجسم `calculateFee` نفسه ميت عمليًا، ومع ذلك يظهر السعر في الدالتين، وإصلاح واحدة فقط خطر حقيقي. ويُقبل خيار `region` ويُتجاهل. هل ما زال خصم الدفعة التجريبية ساريًا على التجار الحقيقيين؟ هل تستخدم التسوية `legacyFee` فعلًا عبر بحث نصي، أم أُزيل ذلك البحث العام الماضي؟ لا شيء من هذا يمكن الإجابة عنه من الكود، فتكون الحركة التي تبدو آمنة إضافة دالة ثالثة. وهكذا ينمو التدفق.

## الحل بعد إعادة الهيكلة

لا تستطيع إعادة هيكلة ما لا تفهمه، ولا تستطيع فهم تدفق الحمم بقراءته. لذا لإعادة الهيكلة مرحلتان: اجمع الدليل، ثم أزل بثقة. وإعادة الهيكلة [إزالة الشيفرة الميتة](../إزالة-الشيفرة-الميتة/) لـFowler هي الخطوة الأخيرة، لا الأولى.

المرحلة الأولى: ضع شاهد قبر على كل مسار مشتبه به. وشاهد القبر استدعاء صغير يسجل، في الإنتاج، أن مسارًا عمل.

```typescript
interface Metrics { increment(name: string, tags: Record<string, string>): void }
declare const metrics: Metrics;

// Records that a suspect code path ran. Remove the path once the counter stays at zero.
export function tombstone(path: string, addedOn: string): void {
  metrics.increment("tombstone.hit", { path, addedOn });
}

export function legacyFee(amountCents: number): number {
  tombstone("fees.legacyFee", "2026-11-02");
  return Math.round(amountCents * 0.029) + 30;
}

function adjustForBatch(fee: number, batchId: string): number {
  tombstone("fees.adjustForBatch", "2026-11-02");
  return batchId.startsWith("PILOT-") ? Math.max(fee - 10, 0) : fee;
}
```

دعه يعمل دورة عمل كاملة: تسوية نهاية الشهر، والتقارير الفصلية، والمهمة السنوية التي لا يتذكرها أحد. واجمع العدادات مع بحث عن عمليات البحث القائمة على النصوص، والانعكاس، والمستدعين الخارجيين مثل الخدمات الأخرى أو المهام المجدولة. واسأل من قد يعرفون، وسجّل ما تتعلمه في [سجل القرارات المعمارية](../سجل-القرارات-المعمارية/) حتى تعيش المعرفة بعدك.

المرحلة الثانية: حالما يكتمل الدليل (لنقل إن `legacyFee` ما زالت تعمل شهريًا، والمسار التجريبي لا يعمل أبدًا)، شكّل الوحدة حول ما هو حي فعلًا.

```typescript
export interface Transaction {
  merchantId: string;
  amountCents: number;
  currency: string;
  cardPresent: boolean;
}

export interface FeeSchedule { cardPresentRate: number; cardNotPresentRate: number; fixedCents: number }

export const standardSchedule: FeeSchedule = { cardPresentRate: 0.026, cardNotPresentRate: 0.029, fixedCents: 30 };

// Reconciliation recomputes historic card-not-present fees; see ADR-0042.
export const reconciliationSchedule: FeeSchedule = { ...standardSchedule, cardPresentRate: 0.029 };

export function feeFor(tx: Transaction, schedule: FeeSchedule = standardSchedule): number {
  const rate = tx.cardPresent ? schedule.cardPresentRate : schedule.cardNotPresentRate;
  return Math.round(tx.amountCents * rate) + schedule.fixedCents;
}

// Usage
const tx: Transaction = { merchantId: "m-17", amountCents: 10_000, currency: "USD", cardPresent: true };
console.assert(feeFor(tx) === 290);
console.assert(feeFor(tx, reconciliationSchedule) === 320);
```

دالة واحدة، وجدول أسعار واحد، وجدول مسمّى لحالة التسوية التي كانت تختبئ خلف بحث نصي. وذهب المسار التجريبي الميت، وخيار `region` المتجاهَل، والعلم الصحيح دائمًا، وكود FX المعلّق. وهي ليست ضائعة: [التحكم بالإصدارات](https://en.wikipedia.org/wiki/Version_control) يتذكرها، وهذا هو الجواب عن «لكن ماذا لو احتجناه لاحقًا؟»

ممارسات تمنع تكوّن حمم جديدة:

- **علّم التجارب بوصفها تجارب.** ضع كود الاستكشاف في مكان مسمّى بوضوح، أو خلف [مفتاح الميزة](../مفتاح-الميزة/) بمالك وتاريخ انتهاء، واجعل تذكرة إزالة جزءًا من إنهاء التجربة.
- **احذف في التغيير نفسه الذي يستبدل.** حين تكتب `feeFor`، رحّل المستدعين واحذف الدالة القديمة في تغيير واحد مُراجَع، بدلًا من تركها «للأمان».
- **لا تلتزم بكود معلّق أبدًا.** التحكم بالإصدارات يحفظ التاريخ أصلًا.
- **اختبر ما هو حي.** مجموعات [اختبار التوصيف](../اختبار-التوصيف/) حول المسارات التي تبقيها تجعل حذف كل ما سواها أقل إخافة.
- **استخدم الأدوات.** المترجمات، وأدوات الفحص بفحوص التصديرات غير المستخدمة، والمجمّعات التي تجري [هز الشجرة](https://en.wikipedia.org/wiki/Tree_shaking) (tree shaking) تجد الكود الميت المثبت بتكلفة زهيدة، تاركةً انتباهك للحالات غير المؤكدة.

## متى تستخدمه

لا حجة لتدفق الحمم تصميمًا، لكن هناك أسباب لترك تدفق معين في مكانه حاليًا:

- **الكود يقبع خلف واجهة مستقرة ولا يتغير.** إن لم يحتج أحد لمسه، فضريبة القراءة صغيرة. دوّن ذلك وامضِ.
- **النظام قريب من التقاعد.** قضاء أسابيع في جمع الدليل على كود سيُطفأ في الربع القادم قيمة رديئة.
- **تفتقر إلى طريقة لمراقبة الإنتاج.** إلى أن تستطيع إضافة القياس عن بُعد، حذف الكود غير المؤكد تخمين. أصلح قابلية الرصد أولًا.
- **التزامات تعاقدية أو تنظيمية.** يجب أن يبقى بعض الكود قابلًا للاستدعاء لإعادة إنتاج نتائج تاريخية. وفي هذه الحالة، وسمه بوضوح واختبره، وهو ما يحوّل الحمم إلى إرث موثق.

## متى لا تستخدمه

- **حين يقبع الكود غير المؤكد على مسار تغيّره بنشاط.** حينها يسبب أكبر ارتباك وإصلاحات في المكان الخاطئ.
- **حين يحمل خطرًا أمنيًا.** نقاط النهاية غير المصانة، ومسارات المصادقة القديمة، والمعالجات غير المستخدمة ينبغي إثبات موتها وإزالتها، لا التسامح معها.
- **حين يعيق الترقيات.** إن ثبّت مسار ميت مكتبة قديمة أو إصدار بيئة تشغيل قديمًا، فلم تعد كلفته مخفية.
- **حين يبطئ التأهيل.** إن كان المطورون الجدد يسألون روتينيًا «هل هذا مستخدم؟»، فأجب عن السؤال مرة وإلى الأبد.

## أنماط ذات صلة

- [الشيفرة الميتة](../الشيفرة-الميتة/): رائحة الكود لكود يُثبت أنه لا يعمل أبدًا؛ وتدفق الحمم المشكلة الأكبر لكود حالته مجهولة.
- [إزالة الشيفرة الميتة](../إزالة-الشيفرة-الميتة/): إعادة الهيكلة التي تطبقها حالما يقول الدليل إن مسارًا ميت.
- [مرساة القارب](../مرساة-القارب/): مكون معروف أنه عديم الفائدة يُبقى لكلفته الغارقة، مقابل كود مجهول الغرض يُبقى خوفًا.
- [العمومية التخمينية](../العمومية-التخمينية/): خطافات وتجريدات بُنيت لمستقبل لم يأتِ قط، مصدر متكرر للحمم.
- [مفتاح الميزة](../مفتاح-الميزة/): مفيد للتجارب، ومصدر شائع للحمم حين لا تُزال المفاتيح أبدًا.
- [اختبار التوصيف](../اختبار-التوصيف/): يثبّت السلوك الذي تبقيه حتى يستطيع الباقي الرحيل.
- [سجل القرارات المعمارية](../سجل-القرارات-المعمارية/): يحفظ «لماذا» التي يفقدها تدفق الحمم.
- [كرة الطين الكبيرة](../كرة-الطين-الكبيرة/): ما يصير إليه النظام حين تتراكم طبقات الحمم دون رقابة.

## المراجع وقراءات إضافية

- William J. Brown وRaphael C. Malveau وHays W. McCormick III وThomas J. Mowbray، *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*، Wiley، 1998. الوصف الأصلي لـLava Flow نمطًا مضادًا في تطوير البرمجيات. <https://www.wiley.com/en-us/shop/general-introductory-computer-science/antipatterns-refactoring-software-architectures-and-projects-in-crisis-p-9780471197133>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. Remove Dead Code ورائحة Speculative Generality. <https://refactoring.com/>
- Michael C. Feathers، *Working Effectively with Legacy Code*، Prentice Hall، 2004. كيف تبني اختبارات كافية حول كود مجهول لتغييره بأمان.
- Andrew Hunt وDavid Thomas، *The Pragmatic Programmer*، Addison-Wesley، 1999. حجة «النوافذ المكسورة» لإصلاح التدهور الصغير قبل أن ينتشر.
- Martin Fowler، «Technical Debt»، martinfowler.com. <https://martinfowler.com/bliki/TechnicalDebt.html>
- Pete Hodgson، «Feature Toggles (aka Feature Flags)»، martinfowler.com، 2017. يتضمن نصائح لإبقاء عدد المفاتيح تحت السيطرة. <https://martinfowler.com/articles/feature-toggles.html>
- Wikipedia، «Lava flow (programming)». <https://en.wikipedia.org/wiki/Lava_flow_(programming)>
- Wikipedia، «Dead code». <https://en.wikipedia.org/wiki/Dead_code>
