---
title: المطوّر البطل
slug: المطوّر-البطل
category: anti-patterns
kind: anti-pattern
summary: يعتمد فريق على شخص واحد يعرف كل شيء وينقذ كل أزمة، فتختنق المعرفة، والقرارات، والتسليم كلها عنده.
aliases:
  - المطوّر البطل
  - ثقافة البطل
  - الذئب الوحيد
  - نقطة المعرفة الوحيدة
  - Hero Developer
  - Hero culture
  - Lone wolf
  - Single point of knowledge
tags:
  - team-dynamics
  - knowledge-sharing
  - bus-factor
  - operations
related:
  - الملكية-الجماعية-للشيفرة
  - البرمجة-الثنائية
  - البرمجة-الجماعية
  - دليل-التشغيل
  - المراجعة-اللاحقة-دون-لوم
  - إضافة-أشخاص-إلى-مشروع-متأخر
  - مسيرة-الموت
  - إدارة-الفطر
---
# المطوّر البطل

## ملخص

المطوّر البطل هو الشخص الوحيد الذي لا يستطيع الفريق العمل بدونه: الوحيد الذي يفهم محرك الفوترة، والذي يُستدعى لكل حادث جدي، والذي يعيد كتابة الأشياء بهدوء في الثانية صباحًا حتى يخرج الإصدار. يمدحه الفريق ويتكئ عليه، ويصبح ذلك الاعتماد ضعفًا بنيويًا. يصطف العمل خلف البطل، وتبقى المعرفة في رأس واحد، وينخفض [عامل الحافلة](https://en.wikipedia.org/wiki/Bus_factor) لدى الفريق إلى واحد. والإصلاح نشر المعرفة والملكية عن عمد، والكف عن مكافأة الإنقاذ على حساب الوقاية.

## أسماء أخرى

ثقافة البطل (Hero culture)، أو الذئب الوحيد (Lone wolf)، أو نقطة المعرفة الوحيدة (Single point of knowledge)، أو «مشكلة Brent»، نسبةً إلى Brent، المهندس المثقل في *[The Phoenix Project](https://en.wikipedia.org/wiki/The_Phoenix_Project)* لـGene Kim وKevin Behr وGeorge Spafford، الذي يبدو أن كل تغيير وانقطاع يتطلب مشاركته. والمقياس ذو الصلة يُسمى «عامل الحافلة» أو «عامل الشاحنة»: عدد الأشخاص الذين يجب أن يختفوا قبل أن يتعطل المشروع.

## الأعراض

- **اسم واحد على كل مسار حرج.** تنتظر التذاكر «حين يكون لدى Sam وقت». وتُظهر الجداول الزمنية للحوادث الشخص نفسه ينضم إلى كل انقطاع كبير.
- **تاريخ تحكم في الإصدارات متمركز.** للوحدات المهمة، كتب مؤلف واحد الكود كله تقريبًا ويراجع كل تغيير تقريبًا.
- **معرفة قبلية.** خطوات النشر، وغرائب الإنتاج، ومعنى الثوابت السحرية غير مكتوبة؛ «فقط اسأل Sam».
- **تُجدول الإجازات حول الإصدارات.** أو يجيب البطل عن الرسائل من إجازته، لأن شيئًا ما ينكسر دائمًا.
- **يُحتفى بعمليات الإنقاذ الليلية.** تشكر تقارير الحالة والاجتماعات العامة البطل على إنقاذ الإطلاق، ولا أحد يسأل لماذا احتاج الإطلاق إلى إنقاذ.
- **يكف الآخرون عن التعلم.** يتجنب المطورون المبتدئون مناطق البطل، ويجد البطل إصلاح الأشياء أسرع من شرحها.

## الأسباب

- **مكافأة إطفاء الحرائق.** تلاحظ المؤسسات عمليات الإنقاذ الدرامية ونادرًا ما تلاحظ العمل الهادئ الذي يمنع الحرائق. ويستجيب الناس لما يُعترف به.
- **السرعة على حساب المرونة.** تحت ضغط المواعيد النهائية، توجيه كل مشكلة صعبة إلى الشخص الأسرع أمثل محليًا وهش كليًا.
- **ملكية كود قوية.** حين «تنتمي» كل وحدة إلى شخص واحد، لا أحد غيره يراجعها بعمق أو يغيّرها بثقة.
- **حوافز البطل نفسه.** أن تكون لا غنى عنك يبدو أمانًا وظيفيًا ويكسب مكانة. وبعض الأبطال يتمسكون بالمعرفة دون قصد؛ وقلة يفعلونها عن قصد.
- **توثيق وأتمتة مفقودان.** إن كان النشر يتطلب اثنتي عشرة خطوة يدوية لا يعرفها إلا شخص واحد، فذلك الشخص هو نظام النشر.
- **نقص الموظفين والمقاطعة.** البطل المقاطَع دائمًا لا يملك أبدًا وقتًا للتعليم، ما يبقيه مقاطَعًا.

## العواقب

- **اختناق في الإنتاجية.** العمل الذي يحتاج البطل ينتظر في طابور. وفي *The Phoenix Project*، العمل الموجه عبر Brent سبب مركزي لعجز مؤسسة تقنية المعلومات عن التسليم.
- **الهشاشة.** المرض، أو الاستقالة، أو الإجازة قد توقف التسليم أو تطيل الانقطاعات.
- **الاحتراق.** المقاطعات المستمرة، والاستدعاءات، وعمليات الإنقاذ تستنزف البطل، والمغادرة التي تتبع هي الخطر الذي خشيه الجميع.
- **دين تصميم مخفي.** الأنظمة التي يبنيها ويصونها شخص واحد تعكس النموذج الذهني لشخص واحد، كثيرًا غير موثق وغير متسق مع باقي قاعدة الكود.
- **نمو فريق متعثر.** لا يكتسب الآخرون أبدًا خبرة معالجة المشكلات الصعبة، فيتعمق الاعتماد مع الوقت.
- **تقديرات منحرفة.** تفترض الخطط سرعة البطل؛ وحين يذهب العمل إلى شخص آخر، يستغرق وقتًا أطول بكثير.

## مثال

هذا نص نشر من فريق مدفوعات. إنه يعمل، لكن فقط لأن مهندسًا واحدًا يعرف متى وكيف يستخدم منافذ الهروب فيه.

```typescript
import { execSync } from "node:child_process";

// Ask Sam before running. Do NOT run on Fridays.
export function deploy(env: string, skipMigrations = false, force = false): void {
  if (env === "prod" && !force) {
    // Sam checks the ledger reconciliation dashboard by hand first.
    throw new Error("Check with Sam");
  }
  if (!skipMigrations) {
    execSync(`./migrate.sh ${env}`, { stdio: "inherit" });
  }
  // The 90-second sleep works around a cache warm-up race only Sam has debugged.
  execSync("sleep 90");
  execSync(`kubectl rollout restart deployment/payments -n ${env}`, { stdio: "inherit" });
  // If settlement-worker lags, Sam bumps BATCH_SIZE in the console and restarts it.
}
```

كل تعليق يعلّم قطعة معرفة تعيش في رأس Sam: ماذا يعني «تحقق من لوحة المعلومات»، ومتى يكون `skipMigrations` آمنًا، ولماذا يوجد التوقف، وماذا تفعل حين يتأخر العامل. وحين كان Sam مريضًا أثناء حادث تسوية، قضى المهندس المناوب أربع ساعات يقرأ تاريخ المحادثات لإعادة بناء تلك الخطوات.

## الحل بعد إعادة الهيكلة

لا تصلح هذا بإزالة البطل. بل تصلحه بتحويل معرفة البطل إلى ممارسة مشتركة، ومفحوصة، وقابلة للتكرار، وبتغيير ما تكافئه المؤسسة. وفي *The Phoenix Project*، يبدأ التحول حين يُحمى Brent من المقاطعات وتُلتقط معرفته حتى يستطيع الآخرون أداء العمل.

1. **قِس التمركز.** انظر في بيانات التأليف والمراجعة، وتاريخ المناوبة، ومن يُشار إليه في قنوات الحوادث.
2. **رمّز المعرفة في الكود.** استبدل بفحوص «اسأل Sam» شروطًا مسبقة مؤتمتة تشرح نفسها.
3. **اكتب [دليل التشغيل](../دليل-التشغيل/)** للخطوات البشرية المتبقية، واجعل شخصًا غير البطل يتبعه.
4. **زاوج واعمل جماعيًا على المناطق التي يملكها البطل.** تنقل [البرمجة الثنائية](../البرمجة-الثنائية/) و[البرمجة الجماعية](../البرمجة-الجماعية/) معرفة ضمنية لا يستطيع التوثيق نقلها.
5. **دوّر المناوبة والمراجعات.** يصبح البطل مراجعًا ومدربًا، لا المستجيب الأول.
6. **تبنَّ [الملكية الجماعية للشيفرة](../الملكية-الجماعية-للشيفرة/).** يستطيع أي فرد في الفريق تغيير أي وحدة، مع المراجعة.
7. **كافئ الوقاية.** اعترف بالشخص الذي أتمت الخطوة الهشة، لا فقط بالشخص الذي أصلحها في منتصف الليل. وتساعد [المراجعة اللاحقة دون لوم](../المراجعة-اللاحقة-دون-لوم/) في نقل القصة من «من أنقذنا» إلى «لماذا احتجنا إلى إنقاذ».

نص النشر، بعد بضعة أسابيع من البرمجة الثنائية مع Sam:

```typescript
interface PreflightCheck { name: string; run(env: string): Promise<{ ok: boolean; detail: string }> }
interface Deployer { migrate(env: string): Promise<void>; waitForCacheWarm(env: string): Promise<void>; rollout(env: string): Promise<void> }

const runbook = "https://wiki.example.com/runbooks/payments-deploy";

export async function deploy(env: "staging" | "prod", checks: PreflightCheck[], deployer: Deployer): Promise<void> {
  for (const check of checks) {
    const result = await check.run(env);
    if (!result.ok) {
      throw new Error(`Preflight "${check.name}" failed: ${result.detail}. See ${runbook}#${check.name}`);
    }
  }
  await deployer.migrate(env);           // migrations are backward compatible, so always safe to run
  await deployer.waitForCacheWarm(env);  // polls the readiness endpoint instead of sleeping 90 seconds
  await deployer.rollout(env);
}

// What Sam used to check by eye, as code anyone can read and run.
export const ledgerReconciled = (fetchUnmatched: (env: string) => Promise<number>): PreflightCheck => ({
  name: "ledger-reconciled",
  async run(env) {
    const unmatched = await fetchUnmatched(env);
    return { ok: unmatched === 0, detail: `${unmatched} unmatched ledger entries` };
  },
});

export const noOpenSettlementBatch = (openBatches: (env: string) => Promise<string[]>): PreflightCheck => ({
  name: "no-open-settlement-batch",
  async run(env) {
    const open = await openBatches(env);
    return { ok: open.length === 0, detail: open.length ? `open batches: ${open.join(", ")}` : "none" };
  },
});

// Usage in the CI pipeline, run by whoever is on the release rotation.
await deploy("prod", [ledgerReconciled(async () => 0), noOpenSettlementBatch(async () => [])], {
  migrate: async (env) => console.log(`migrating ${env}`),
  waitForCacheWarm: async (env) => console.log(`cache warm in ${env}`),
  rollout: async (env) => console.log(`rolled out ${env}`),
});
```

تقول الفحوص الآن ما كان Sam يعرفه، وترتبط الإخفاقات بدليل التشغيل، ويُعالج سباق الذاكرة المؤقتة باستطلاع إشارة جاهزية بدلًا من تأخير سحري. وصار ضبط عامل التسوية قاعدة توسع تلقائي مع مدخل في دليل التشغيل. ما زال Sam يعرف النظام أفضل من غيره، لكن النشر لم يعد يتطلب Sam، ويستطيع أي مناوب معالجة الحادث التالي.

## متى تستخدمه

الاعتماد على خبير واحد قد يكون خيارًا معقولًا مؤقتًا حين:

- **يكون الفريق صغيرًا جدًا**، مثل شركة ناشئة مبكرة بمهندسين اثنين، حيث التخصص لا مفر منه. وحتى حينها، دوّن الإجراءات الحرجة.
- **تحتاج حالة طوارئ حقيقية أكثر الأشخاص تأهيلًا الآن.** دع الخبير يقود الحادث، مع شخص ثانٍ يرافقه ويدوّن الملاحظات.
- **يكون العمل قصير العمر ومعزولًا**، مثل ترحيل لمرة واحدة أو نموذج أولي سيُتخلص منه، فلا تحتاج المعرفة أن تعيش بعد المهمة.
- **تُحضر متخصصًا عن عمد** (خبير تشفير أو قواعد بيانات) لتكليف محدود، مع نقل المعرفة جزءًا من المخرجات.

## متى لا تستخدمه

- **حين يكون النظام حرجًا للعمل وطويل العمر.** عامل حافلة يساوي واحدًا على المدفوعات، أو المصادقة، أو خطوط أنابيب البيانات خطر تشغيلي.
- **حين يستمر استدعاء الشخص نفسه.** تلك مشكلة توظيف وتصميم، لا قوة شخصية.
- **حين يصطف العمل خلف شخص واحد.** إنتاجية الفريق محدودة بتقويم واحد.
- **حين تظهر على البطل علامات الاحتراق** أو ذكر المغادرة.
- **حين يكون الإدماج بطيئًا لأن «Sam وحده يعرف».** يدفع كل موظف جديد الكلفة.

## أنماط ذات صلة

- [الملكية الجماعية للشيفرة](../الملكية-الجماعية-للشيفرة/): الممارسة التي تعاكس الملكية الفردية مباشرة.
- [البرمجة الثنائية](../البرمجة-الثنائية/) و[البرمجة الجماعية](../البرمجة-الجماعية/): أكثر الطرق فعالية لنقل المعرفة الضمنية.
- [دليل التشغيل](../دليل-التشغيل/): يحوّل الدراية التشغيلية إلى خطوات يستطيع أي أحد اتباعها.
- [المراجعة اللاحقة دون لوم](../المراجعة-اللاحقة-دون-لوم/): تنقل الانتباه من التعافي البطولي إلى الأسباب النظامية.
- [إضافة أشخاص إلى مشروع متأخر](../إضافة-أشخاص-إلى-مشروع-متأخر/): القادمون الجدد إلى مشروع متأخر يتكئون على البطل أكثر من غيرهم، فيتعمق الاختناق.
- [مسيرة الموت](../مسيرة-الموت/): كثيرًا ما تظهر ثقافة البطل داخل مشاريع مسيرة الموت وتبقيها مستمرة بعد نقطة المعقول.
- [إدارة الفطر](../إدارة-الفطر/): إبقاء الناس غير مطلعين عن قصد؛ وتنتج ثقافة البطل اختلال معلومات مشابهًا بالصدفة.

## المراجع وقراءات إضافية

- Gene Kim وKevin Behr وGeorge Spafford، *The Phoenix Project: A Novel About IT, DevOps, and Helping Your Business Win*، IT Revolution Press، 2013. قصة Brent، المهندس الذي لا غنى عنه. <https://itrevolution.com/product/the-phoenix-project/>
- Gene Kim وJez Humble وPatrick Debois وJohn Willis، *The DevOps Handbook*، IT Revolution Press، 2016. عن نشر المعرفة، وأتمتة الأعمال الرتيبة، وتقليل الاعتماد على الأفراد.
- Wikipedia، «Bus factor». <https://en.wikipedia.org/wiki/Bus_factor>
- Kent Beck، *Extreme Programming Explained: Embrace Change*، Addison-Wesley، 1999؛ الطبعة الثانية مع Cynthia Andres، 2004. يقدّم الملكية الجماعية للكود والبرمجة الثنائية ممارساتِ فريق.
- Betsy Beyer وChris Jones وJennifer Petoff وNiall Richard Murphy (محررون)، *Site Reliability Engineering: How Google Runs Production Systems*، O'Reilly Media، 2016. فصول عن الأعمال الرتيبة وعبء المناوبة. <https://sre.google/sre-book/eliminating-toil/>
- Matthew Skelton وManuel Pais، *Team Topologies*، IT Revolution، 2019. عن الحمل المعرفي للفريق وتصميم الفرق حتى لا يمر العمل عبر أفراد. <https://teamtopologies.com/book>
- Tom DeMarco وTimothy Lister، *Peopleware: Productive Projects and Teams*، Dorset House، 1987. عن الإيقاع المستدام وكلفة ثقافات العمل الإضافي.
