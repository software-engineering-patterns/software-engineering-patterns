---
title: التطوير القائم على الجذع
slug: التطوير-القائم-على-الجذع
category: devops
kind: pattern
summary: يدمج كل المطورين تغييرات صغيرة في فرع مشترك واحد، الجذع، يوميًا على الأقل، ويتجنبون الفروع طويلة العمر، حتى لا تتباعد قاعدة الكود كثيرًا عن حالة قابلة للإصدار.
aliases:
  - التطوير القائم على الجذع
  - TBD
  - التطوير على الخط الرئيسي
  - Trunk-Based Development
  - Mainline Development
tags:
  - devops
  - version-control
  - branching
  - collaboration
related:
  - التكامل-المستمر
  - فرع-الميزة-طويل-العمر
  - مفتاح-الميزة
  - التفرع-بالتجريد
  - التسليم-المستمر
  - المستودع-الأحادي
  - خط-أنابيب-النشر
  - النشر-المستمر
---
# التطوير القائم على الجذع

## ملخص

التطوير القائم على الجذع نموذج تفرع في التحكم بالمصدر يودع فيه كل مطور إلى فرع مشترك واحد (الجذع، كثيرًا ما يُسمّى `main`) مرة يوميًا على الأقل، إما مباشرة أو عبر فروع قصيرة العمر جدًا تعيش ساعات، لا أسابيع. ويُخفى العمل غير المنتهي في الكود، لا في الفروع. وتأتي الإصدارات من الجذع، أو من فروع إصدار مقطوعة منه لا تستلم إلا إصلاحات منتقاة.

## أسماء أخرى

TBD، والتطوير على الخط الرئيسي (Mainline Development). تسمّي بعض الفرق الجذع «main»، أو «master»، أو «mainline»؛ والاسم لا يهم، المهم أن يكون هناك فرع واحد بالضبط يدمج فيه الجميع.

## الغرض

إزالة ألم الدمج، والتعارضات الخفية، والتغذية الراجعة المتأخرة الناتجة عن الفروع المتوازية طويلة العمر، بإبقاء عمل الجميع على خط تاريخ واحد يُبنى، ويُختبر، ويكون قابلًا للإصدار باستمرار.

## المشكلة

يستخدم فريق مدفوعات سير عمل تفرع شائعًا: تحصل كل ميزة على فرعها الخاص، ويجمع فرع `develop` الميزات المنتهية، وتثبّتها فروع `release` قبل الدمج في `main`. يبدأ مطور فرعًا لإضافة جدول صرف جديد. وبعد تعليقات مراجعة، وعطلة، وتغيير نطاق، يصبح عمر الفرع أربعة أسابيع ومتأخرًا 180 إيداعًا عن `develop`.

في الأثناء، أعاد مطور آخر هيكلة وحدة دفتر الأستاذ التي يعتمد عليها كود الصرف. ينتج الدمج 23 تعارضًا. بعضها نصي وسهل. وأخرى دلالية: يندمج الكود بنظافة، ويُترجم، ويستخدم بصمت قاعدة تقريب قديمة. ولا يلاحظ أحد ذلك حتى يخطئ تقرير تسوية ببضعة سنتات لكل معاملة بعد أسبوع من الإصدار.

يتفاعل الفريق كما تفعل الفرق عادةً: يجدولون «تجميد دمج» قبل الإصدارات، ويتجنبون إعادة الهيكلة لأنها تسبب تعارضات على فروع الجميع، ويضيفون إجراءات أكثر حول الدمج. وكل من تلك التفاعلات يجعل الفروع تعيش أطول، ما يجعل الدمج التالي أسوأ. ويسمّي مقال Fowler عن أنماط التفرع هذا خوف التكامل، ويصفه مدخل [فرع الميزة طويل العمر](../فرع-الميزة-طويل-العمر/) نمطًا مضادًا.

## السياق والقوى المؤثرة

- **يتضاعف التباعد.** تنمو كلفة [الدمج](https://en.wikipedia.org/wiki/Merge_(version_control)) مع عدد التغييرات على الجانبين ومع مدة الانفصال.
- **التعارضات الدلالية غير مرئية لـGit.** يستطيع تغييران الاندماج دون تعارض نصي ومع ذلك يكسر أحدهما افتراضات الآخر.
- **تحتاج إعادة الهيكلة قاعدة كود مشتركة.** إعادة تسمية الكود أو إعادة هيكلته رخيصة على فرع واحد ومكلفة عبر عشرة.
- **يريد المطورون إيداع العمل غير المنتهي.** الإيداعات الصغيرة ممارسة جيدة، لكن لا يمكن كشف الميزات نصف المبنية للمستخدمين.
- **تستغرق مراجعة الكود وقتًا.** يحتاج المراجعون النظر في التغييرات، وانتظار المراجعة سبب شائع لشيخوخة الفروع.
- **تحتاج الإصدارات استقرارًا.** أحيانًا يجب أن تشحن إصلاحًا دون شحن كل ما هو قيد التقدم.

## الحل

اجعل الجذع المكان الوحيد الذي يحدث فيه التكامل، وأبقِه قابلًا للإصدار.

- **فرع مشترك واحد.** يدمج الجميع في الجذع. لا يوجد `develop` طويل العمر أو فرع تكامل لكل فريق.
- **ادمج يوميًا على الأقل.** أودع مباشرة في الجذع (شائع في الفرق الصغيرة، كثيرًا مع البرمجة الثنائية) أو استخدم فروع ميزات قصيرة العمر تدوم يومًا أو اثنين على الأكثر، تُراجع وتُدمج بسرعة.
- **تغييرات صغيرة.** قسّم العمل إلى قطع يمكن دمج كلٍّ منها بأمان، حتى لو استغرقت الميزة أسابيع إجمالًا.
- **أخفِ العمل غير المنتهي في الكود، لا في الفروع.** استخدم [مفتاح الميزة](../مفتاح-الميزة/) لإبقاء الميزات غير المكتملة مطفأة للمستخدمين، و[التفرع بالتجريد](../التفرع-بالتجريد/) لاستبدال مكوّن كبير تدريجيًا خلف واجهة.
- **أبقِ الجذع أخضر.** يشغّل كل إيداع بناء [التكامل المستمر](../التكامل-المستمر/)، ويُصلح الجذع المكسور أو يُتراجع عنه فورًا.
- **أصدر من الجذع.** إما انشر عمليات بناء الجذع مباشرة، أو اقطع فرع إصدار في اللحظة الأخيرة ولا تطبّق عليه إلا إصلاحات منتقاة. تصل الإصلاحات إلى الجذع أولًا، ثم تُنتقى إلى فرع الإصدار، لا العكس أبدًا.

المشاركون:

- **الجذع**: خط التطوير المشترك الوحيد.
- **فروع الميزات قصيرة العمر**: اختيارية، خاصة بمطور واحد أو ثنائي، تُدمج خلال يوم أو اثنين.
- **فروع الإصدار**: اختيارية، مقطوعة من الجذع، لا تستلم إلا الإصلاحات، وتُحذف بعد تقاعد الإصدار.
- **بناء CI**: يتحقق من كل تغيير على الجذع.
- **المفاتيح والتجريدات**: الآليات داخل الكود التي تستبدل الفروع لإخفاء العمل غير المنتهي.

## البنية

```mermaid
gitGraph
    commit id: "orders: add field"
    branch fix-rounding
    commit id: "fix rounding"
    checkout main
    merge fix-rounding
    commit id: "payouts: schedule (toggle off)"
    commit id: "ledger: extract interface"
    branch release-2026.12
    commit id: "cherry-pick hotfix"
    checkout main
    commit id: "payouts: weekly option"
    commit id: "ledger: new impl behind interface"
```

يستلم الجذع (`main`) إيداعات صغيرة من الجميع. ويوجد فرع قصير العمر مثل `fix-rounding` لبضع ساعات، ويُراجع، ويُدمج عائدًا. وتصل ميزة الصرف عدة إيداعات على مدى عدة أيام، كلها على الجذع، ومفتاحها مطفأ حتى تكتمل. ويُقطع فرع إصدار عند الحاجة ولا يستلم إلا إصلاحًا منتقى أُودع في الجذع أولًا. وفي أي لحظة لا يتباعد خطا تطوير لمدة طويلة.

## مثال

التطوير القائم على الجذع في الغالب عادة، لكن بضعة أسطر كود تساعد على إبقائه صادقًا. القطعة الأولى فحص يجري في CI على كل طلب سحب ويرفض الفروع التي عاشت طويلًا جدًا أو انجرفت بعيدًا جدًا عن الجذع. يستخدم أوامر Git عادية، فيعمل مع أي خدمة استضافة.

```typescript
// scripts/check-branch-freshness.ts
import { execFileSync } from "node:child_process";

const MAX_AGE_HOURS = 48;
const MAX_BEHIND = 50;
const MAX_CHANGED_LINES = 400;

function git(...args: string[]): string {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

interface BranchReport {
  ageHours: number;
  behind: number;
  changedLines: number;
}

function inspect(trunk: string): BranchReport {
  const mergeBase = git("merge-base", "HEAD", trunk);
  const firstCommitTime = git("log", "--format=%ct", "--reverse", `${mergeBase}..HEAD`).split("\n")[0];
  const ageHours = firstCommitTime ? (Date.now() / 1000 - Number(firstCommitTime)) / 3600 : 0;
  const behind = Number(git("rev-list", "--count", `HEAD..${trunk}`));
  const shortstat = git("diff", "--shortstat", `${mergeBase}...HEAD`);
  const changedLines = [...shortstat.matchAll(/(\d+) (?:insertion|deletion)/g)]
    .reduce((sum, m) => sum + Number(m[1]), 0);
  return { ageHours, behind, changedLines };
}

const trunk = process.env.TRUNK_REF ?? "origin/main";
git("fetch", "origin", "main");
const report = inspect(trunk);
const problems: string[] = [];

if (report.ageHours > MAX_AGE_HOURS) {
  problems.push(`branch is ${report.ageHours.toFixed(0)} h old (limit ${MAX_AGE_HOURS} h): merge what is done, toggle off the rest`);
}
if (report.behind > MAX_BEHIND) {
  problems.push(`branch is ${report.behind} commits behind the trunk: rebase and rerun the build`);
}
if (report.changedLines > MAX_CHANGED_LINES) {
  problems.push(`${report.changedLines} changed lines (limit ${MAX_CHANGED_LINES}): split into smaller changes`);
}

console.log(report);
if (problems.length > 0) {
  console.error(problems.map((p) => `- ${p}`).join("\n"));
  process.exitCode = 1;
}
```

تُظهر القطعة الثانية كيف يصل عمل يستغرق أسابيع إلى الجذع يوميًا رغم ذلك. تُبنى ميزة جدولة الصرف تدريجيًا. يُشحن مسار الكود الجديد في كل نشر، لكنه لا يجري للتجار إلا حين يكون مفتاحه مشغلًا، ويبقى المسار القديم الافتراضي حتى تكتمل الميزة.

```typescript
// src/payouts/payout-planner.ts
export interface Merchant {
  id: string;
  country: string;
  balanceCents: number;
}

export interface PayoutPlan {
  merchantId: string;
  dates: string[]; // ISO dates
}

export interface Toggles {
  isEnabled(name: "payouts.flexible-schedule", context: { merchantId: string }): boolean;
}

// Old behavior: daily payouts. Kept intact until the new schedule is finished.
function dailyPlan(merchant: Merchant, from: Date, days: number): PayoutPlan {
  const dates = Array.from({ length: days }, (_, i) =>
    new Date(from.getTime() + i * 86_400_000).toISOString().slice(0, 10),
  );
  return { merchantId: merchant.id, dates };
}

// New behavior, landing on the trunk in small commits. Weekly works today; monthly comes next week.
function flexiblePlan(merchant: Merchant, from: Date, days: number, cadence: "daily" | "weekly"): PayoutPlan {
  if (cadence === "daily") return dailyPlan(merchant, from, days);
  const dates: string[] = [];
  for (let i = 0; i < days; i++) {
    const day = new Date(from.getTime() + i * 86_400_000);
    if (day.getUTCDay() === 1) dates.push(day.toISOString().slice(0, 10)); // Mondays
  }
  return { merchantId: merchant.id, dates };
}

export function planPayouts(
  merchant: Merchant,
  preferredCadence: "daily" | "weekly",
  toggles: Toggles,
  from = new Date(),
  days = 28,
): PayoutPlan {
  return toggles.isEnabled("payouts.flexible-schedule", { merchantId: merchant.id })
    ? flexiblePlan(merchant, from, days, preferredCadence)
    : dailyPlan(merchant, from, days);
}
```

يُترجم المساران كلاهما، ويُفحصان نوعيًا، ويُختبران في كل إيداع. وحين يعيد فريق دفتر الأستاذ هيكلة `Merchant`، يحدّثون المسارين في الإيداع نفسه، ولا أحد يكتشف تعارضًا بعد شهر.

## متى تستخدمه

- يعمل فريق (أو عدة فرق) على قاعدة الكود نفسها ويريد التوقف عن دفع ثمن الدمجات المؤلمة المتأخرة.
- تمارس أو تريد تبني [التكامل المستمر](../التكامل-المستمر/) و[التسليم المستمر](../التسليم-المستمر/). التكامل اليومي في فرع واحد هو ما يجعلهما ممكنين.
- إعادات الهيكلة الكبيرة محجوبة اليوم لأنها ستتعارض مع فروع الجميع المفتوحة.
- لديك، أو تستطيع بناء، مجموعة اختبارات آلية موثوقة تجري مع كل إيداع.
- الخدمات التي تُنشر من إصدار واحد في كل مرة، حيث لا سبب لصيانة خطوط تطوير متوازية.

## متى لا تستخدمه

- مشاريع المصدر المفتوح التي تقبل مساهمات من أشخاص لا تعرفهم ولا تستطيع التنسيق معهم يوميًا. تلائم التفريعات وطلبات السحب، المراجعة وفق جدول المشرفين، أفضل، وإن كان إبقاء طلبات السحب صغيرة يساعد رغم ذلك.
- حين يجب أن تصون عدة إصدارات منشورة بالتوازي لمدة طويلة (مثلًا، منتج محلي التثبيت بعملاء على الإصدارات 4، و5، و6). لا تزال تريد جذعًا للعمل الجديد، لكن فروع الصيانة طويلة العمر متطلب حقيقي.
- الفرق بلا اختبارات آلية. الإيداع إلى فرع مشترك دون تحقق ينشر الكسر فورًا؛ ابنِ شبكة أمان الاختبارات أولًا.
- السياقات شديدة التنظيم حيث تتطلب السياسة أن يجتاز كل تغيير مراجعة رسمية بطيئة قبل وصوله إلى الفرع المشترك. لا تزال الفروع قصيرة العمر بتلك المراجعة قادرة على العمل، لكن فقط إن كانت المراجعة سريعة بما يكفي لإبقائها قصيرة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تبقى تعارضات الدمج صغيرة ويحلها من سببها | يتطلب بناء CI سريعًا وموثوقًا؛ يحجب الجذع المكسور الجميع |
| تظهر التعارضات الدلالية خلال يوم، لا وقت الإصدار | يجب إخفاء العمل غير المنتهي بمفاتيح أو تجريدات، ما يضيف كودًا وانضباطًا |
| تبقى إعادة الهيكلة عبر قاعدة الكود رخيصة | يحتاج مراجعة كود سريعة، أو برمجة ثنائية، لإبقاء الفروع قصيرة |
| يمكّن التسليم المستمر والإصدارات المتكررة | قد يجده المطورون المعتادون على الفروع المعزولة غير مريح في البداية |
| مصدر حقيقة واحد واضح لما هو الكود الآن | تصبح المفاتيح المتروكة طويلًا جدًا دينًا تقنيًا بحد ذاتها |

التوتر المحوري بين العزلة الفردية وتكامل الفريق. تبدو الفروع آمنة لمن يعمل عليها، لكن الأمان مستعار: يسدده أحد بفائدة وقت الدمج. ويرفض التطوير القائم على الجذع الاستدانة. يطلب من كل مطور دمج تغييرات صغيرة باستمرار وإدارة العمل غير المنتهي في الكود، ما يكلّف قليلًا كل يوم ويتجنب التكاليف الكبيرة غير المتوقعة للدمجات المتأخرة. وهو أيضًا، وفق بحث DORA، إحدى القدرات التي تتنبأ بأداء تسليم برمجيات أعلى.

## ملاحظات التنفيذ

- **ميّز هذا عن التكامل المستمر.** التطوير القائم على الجذع نموذج التفرع؛ والتكامل المستمر ممارسة بناء كل تكامل واختباره. تحتاج الاثنين: الجذع بلا CI فوضى، وCI على فروع طويلة العمر ليس مستمرًا.
- **اجعل المراجعة سريعة.** تُراجع طلبات السحب الصغيرة في دقائق. اتفقوا على هدف لزمن إنجاز المراجعة، أو برمجوا ثنائيًا أو جماعيًا حتى تحدث المراجعة أثناء كتابة الكود.
- **استخدم طوابير الدمج في المستودعات المزدحمة.** حين تُدمج تغييرات كثيرة في الساعة، يختبر طابور الدمج كل تغيير مقابل أحدث جذع ويبقي الجذع أخضر.
- **نظّف المفاتيح.** يحتاج كل مفتاح إصدار مالكًا وتاريخ إزالة، وإلا تمتلئ قاعدة الكود بفروع ميتة من نوع آخر.
- **اقطع فروع الإصدار متأخرًا، إن قطعتها أصلًا.** إن احتجتها، اقطعها قرب الإصدار وأصلح العلل على الجذع أولًا. ولا تدمج فرع إصدار عائدًا أبدًا.
- **اجمعه مع [المستودع الأحادي](../المستودع-الأحادي/)** حين تتغير عدة خدمات أو مكتبات معًا؛ يجعل جذع واحد لكل شيء التغييرات الشاملة ذرية.
- **تتبّع عمر الفروع وحجمها.** فحص الحداثة أعلاه طريقة واحدة. وجعل الأرقام مرئية يغير العادات أكثر مما تفعل القواعد.

## استخدامات معروفة

- تطوّر Google تقريبًا كل كودها على جذع واحد في مستودع كبير واحد، كما يصف Potvin وLevenberg (2016) وفي *Software Engineering at Google*.
- وصفت Facebook (الآن Meta) تطويرها للويب على جذع واحد بدفعات متكررة في «Rapid release at massive scale» (2017).
- يجمع trunkbaseddevelopment.com لـPaul Hammant أوصاف النموذج وتاريخه، بما في ذلك استخدامه في الشركات الكبيرة.
- يسرد برنامج بحث DORA التطوير القائم على الجذع قدرةً تقود أداء تسليم البرمجيات.

## أنماط ذات صلة

- [التكامل المستمر](../التكامل-المستمر/): ممارسة التحقق التي تجعل الجذع المشترك آمنًا.
- [فرع الميزة طويل العمر](../فرع-الميزة-طويل-العمر/): النمط المضاد الذي يستبدله التطوير القائم على الجذع.
- [مفتاح الميزة](../مفتاح-الميزة/): يخفي الميزات غير المكتملة على الجذع.
- [التفرع بالتجريد](../التفرع-بالتجريد/): يدع الاستبدالات الكبيرة تحدث على الجذع بخطوات صغيرة.
- [التسليم المستمر](../التسليم-المستمر/): يعتمد على جذع قابل للإصدار دائمًا.
- [النشر المستمر](../النشر-المستمر/): ينشر كل إيداع أخضر على الجذع آليًا.
- [خط أنابيب النشر](../خط-أنابيب-النشر/): يأخذ كل إيداع على الجذع نحو الإنتاج.
- [المستودع الأحادي](../المستودع-الأحادي/): مستودع واحد، كثيرًا ما يُقرن بجذع واحد.

## المراجع وقراءات إضافية

- Paul Hammant ومساهمون، «Trunk Based Development». <https://trunkbaseddevelopment.com/>
- Paul Hammant ومساهمون، «Short-Lived Feature Branches»، trunkbaseddevelopment.com. <https://trunkbaseddevelopment.com/short-lived-feature-branches/>
- Martin Fowler، «Patterns for Managing Source Code Branches»، martinfowler.com، 2020. <https://martinfowler.com/articles/branching-patterns.html>
- Martin Fowler، «FeatureBranch»، martinfowler.com. <https://martinfowler.com/bliki/FeatureBranch.html>
- DORA، «Capabilities: Trunk-based development». <https://dora.dev/capabilities/trunk-based-development/>
- Nicole Forsgren وJez Humble وGene Kim، *Accelerate: The Science of Lean Software and DevOps*، IT Revolution، 2018. <https://itrevolution.com/product/accelerate/>
- Rachel Potvin وJosh Levenberg، «Why Google Stores Billions of Lines of Code in a Single Repository»، *Communications of the ACM*، المجلد 59، العدد 7، 2016.
- Jez Humble وDavid Farley، *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*، Addison-Wesley، 2010، الفصل 14، «Advanced Version Control». <https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- ويكيبيديا، «Branching (version control)»، التي تغطي التطوير القائم على الجذع. <https://en.wikipedia.org/wiki/Branching_(version_control)>
