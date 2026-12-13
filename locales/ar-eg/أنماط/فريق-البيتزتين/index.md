---
title: فريق البيتزتين
slug: فريق-البيتزتين
category: organizational
kind: pattern
summary: أبقِ كل فريق صغيرًا بما يكفي لتطعمه بيتزتان، وامنحه الملكية الكاملة لقطعة محددة جيدًا من المنتج حتى يستطيع التحرك دون طلب إذن.
aliases:
  - فريق البيتزتين
  - قاعدة البيتزتين
  - الفريق الصغير المستقل
  - Two-Pizza Team
  - Two-Pizza Rule
  - Small Autonomous Team
tags:
  - team-size
  - team-organization
  - autonomy
  - ownership
related:
  - الفريق-المتوافق-مع-التدفق
  - الفريق-متعدد-الوظائف
  - فريق-الميزة
  - قانون-كونواي
  - مناورة-كونواي-العكسية
  - خدمة-لكل-فريق
  - معمارية-الخدمات-المصغرة
  - إضافة-أشخاص-إلى-مشروع-متأخر
---
# فريق البيتزتين

## ملخص

فريق البيتزتين صغير بما يكفي لتطعمه بيتزتان، وهو ما يعني عمليًا بين خمسة وعشرة أشخاص. والحجم هو الجزء الذي يُتذكر، لكن النمط لا ينجح إلا حين يملك الفريق الصغير أيضًا شيئًا من الطرف إلى الطرف: خدمة، أو قدرة أعمال، أو شريحة من المنتج، مع سلطة تغييرها، وإصدارها، وتشغيلها. فالحجم الصغير يبقي التواصل رخيصًا؛ والملكية تُغني الفريق عن طلب الإذن.

## أسماء أخرى

قاعدة البيتزتين (Two-Pizza Rule)، والفريق الصغير المستقل (Small Autonomous Team). ووصفت Amazon لاحقًا تطورًا للفكرة باسم فرق «القائد أحادي الخيط» (single-threaded leader)، حيث انتقل التركيز من عدد الأفراد إلى وجود قائد واحد وفريق واحد مركزين بالكامل على شيء واحد.

## الغرض

تحديد حجم الفريق حتى يبقى التنسيق داخل الفريق ورخيصًا، وإقران ذلك الحد بحدود ملكية واضحة حتى يستطيع فريق واحد إنهاء معظم العمل دون انتظار غيره.

## المشكلة

تخيّل متجر تجزئة إلكترونيًا يعيش الدفع، والكتالوج، وسجل الطلبات فيه كلها في قاعدة كود واحدة يصونها «فريق ويب» واحد من 28 مهندسًا. وكل يوم اثنين هناك اجتماع تخطيط لساعتين يجلس معظم الناس فيه صامتين. ويحتاج تغيير في محرك العروض الترويجية موافقة ثلاثة مهندسين كبار محجوز كلٌّ منهم لأيام. ويقضي مطوران أسبوعًا في بناء نسختين متداخلتين من حساب الخصم نفسه لأن أيًّا منهما لم يعرف أن الآخر بدأ. وتحدث الإصدارات كل ثلاثة أسابيع لأن أحدًا لا يستطيع القول بثقة إن تغييرات الـ28 شخصًا لا يكسر بعضها بعضًا.

استجابة الإدارة هي التوظيف. ينضم ستة مهندسين جدد. فتنخفض السرعة. هذا [قانون Brooks](https://en.wikipedia.org/wiki/Brooks%27s_law) يعمل: كل شخص جديد يضيف مسارات تواصل، وكلفة تأهيل، وعبء تنسيق. مع 28 شخصًا هناك 378 محادثة ثنائية ممكنة؛ ومع 34 هناك 561. ولا أحد يجري تلك المحادثات، فتتفتت المعرفة ويتخذ الناس قرارات على افتراضات قديمة.

المشكلة ليست أن المهندسين بطيئون. بل أن وحدة العمل (الفريق) أكبر من أن تُنسَّق بشكل غير رسمي وأشد تشابكًا من أن تُنسَّق بشكل رسمي.

## السياق والقوى المؤثرة

- **كلفة التواصل تنمو أسرع من عدد الأفراد.** عدد القنوات الثنائية n(n-1)/2، فمضاعفة الفريق تضاعف المسارات أربع مرات تقريبًا.
- **الجهد الفردي ينخفض في المجموعات الكبيرة.** يصف [تأثير Ringelmann](https://en.wikipedia.org/wiki/Ringelmann_effect) و[التكاسل الاجتماعي](https://en.wikipedia.org/wiki/Social_loafing) كيف يساهم الناس أقل حين يصعب رؤية مساهمتهم.
- **الفرق الصغيرة لا تستطيع فعل كل شيء.** لا يستطيع فريق من ستة امتلاك منصة تجارة إلكترونية كاملة. يجب تقسيم شيء ما، والتقسيم ينشئ حدودًا.
- **الحدود تنشئ اعتماديات.** كل تقسيم يُدخل واجهات بين الفرق، والحدود الموضوعة بشكل سيئ تتحول إلى طوابير من الطلبات العابرة للفرق.
- **الاستقلالية تحتاج ملكية.** الفريق الصغير الذي يجب أن يسأل مجموعة قواعد بيانات، ومجموعة إصدارات، ومجلس معمارية قبل الشحن صغير لكنه ليس سريعًا.
- **الفرق تحتاج احتياطًا كافيًا.** إن كان صغيرًا جدًا، فإجازة واحدة أو استقالة واحدة توقف الفريق.

## الحل

حدّ حجم الفريق عند النقطة التي يستطيع فيها الجميع البقاء على اطلاع عبر الحديث: البيتزتان هما المقياس الشعبي، ومن خمسة إلى تسعة أشخاص هو النطاق العملي الشائع. ثم قسّم النظام بحيث يملك كل فريق جزءًا متماسكًا منه، بواجهة منشورة لبقية المؤسسة.

المشاركون:

- **الفريق**: من خمسة إلى تسعة أشخاص بالمهارات اللازمة لبناء ما يملكونه، واختباره، وإصداره، وتشغيله. وهذا يجعله عادةً [فريقًا متعدد الوظائف](../الفريق-متعدد-الوظائف/).
- **النطاق المملوك**: خدمة، أو مجموعة خدمات، أو قدرة أعمال مثل «التسعير» أو «الإرجاع». وتشمل الملكية المناوبة، وقائمة المهام، وخارطة الطريق.
- **الواجهة**: واجهة برمجية، أو تيار أحداث، أو عقد موثق تستهلك الفرق الأخرى النطاق من خلاله. وتتحدث الفرق عبر الواجهات أكثر بكثير مما تتحدث عبر الاجتماعات.
- **المالك الوحيد للأولويات**: قائد واحد أو مالك منتج يضع أولويات الفريق، حتى لا يخدم الفريق عدة سادة.
- **مقياس لياقة**: قياس لنتيجة الفريق نفسه (نسبة التحويل للدفع، وكمون الاسترداد للإرجاع) يستطيع الفريق تحريكه دون الآخرين.

الحركة البنيوية هي التقسيم على طول قدرات الأعمال، لا الطبقات التقنية. فـ«فريق قاعدة البيانات» أو «فريق الواجهة الأمامية» الصغير يظل معتمدًا على كل فريق آخر في كل ميزة. ويتنبأ [قانون كونواي](../قانون-كونواي/) بأن معماريتك ستعكس حدود الفرق هذه، فتقترح [مناورة كونواي العكسية](../مناورة-كونواي-العكسية/) رسم حدود الفرق حيث تريد أن تكون حدود المعمارية.

## البنية

```mermaid
flowchart LR
    subgraph Checkout["Checkout team (6)"]
        C[checkout-service]
    end
    subgraph Pricing["Pricing team (7)"]
        P[pricing-service]
        PR[promotions-service]
    end
    subgraph Catalog["Catalog team (5)"]
        CA[catalog-service]
    end
    C -- "GET /prices" --> P
    C -- "GET /products" --> CA
    PR -- "price-changed events" --> CA
```

كل صندوق فريق بعدد أفراد ضمن الحد، ويملك كلٌّ منها خدماته بالكامل. والأسهم واجهات، لا اجتماعات: يستهلك فريق الدفع التسعير عبر واجهة برمجية ويستطيع الشحن وفق جدوله ما دام يحترم العقد. وحين تثقل الأسهم بين فريقين (استدعاءات كثيرة، وتغييرات مشتركة متكررة)، فتلك علامة على أن الحد في المكان الخطأ.

## مثال

لا تُنفذ الأنماط التنظيمية في الكود، لكن يمكن فحصها في الكود. وتحتفظ شركات كثيرة بكتالوج خدمات (Backstage وأدوات مشابهة) يسجّل أي فريق يملك أي مكون. وكود TypeScript أدناه مدقق للكتالوج يعمل في التكامل المستمر. وينبّه إلى الفرق التي تتجاوز حد الحجم، والخدمات بلا مالك أو بعدة مالكين، والفرق التي صارت محاور للاعتماديات العابرة للفرق، وهو ما يعني عادةً أن حدًا في غير موضعه.

```typescript
interface Team {
  id: string;
  members: readonly string[];
  productOwner: string;
}

interface Service {
  name: string;
  owners: readonly string[];   // team ids
  dependsOn: readonly string[]; // service names
}

interface Finding {
  severity: "error" | "warning";
  subject: string;
  message: string;
}

interface CatalogPolicy {
  maxTeamSize: number;           // the two-pizza limit
  minTeamSize: number;           // below this, one absence stalls the team
  maxCrossTeamDependencies: number;
}

const pairwiseChannels = (size: number): number => (size * (size - 1)) / 2;

export function lintCatalog(
  teams: readonly Team[],
  services: readonly Service[],
  policy: CatalogPolicy,
): Finding[] {
  const findings: Finding[] = [];
  const teamById = new Map(teams.map((t) => [t.id, t]));
  const ownerOf = new Map<string, string>();

  for (const team of teams) {
    const size = team.members.length;
    if (size > policy.maxTeamSize) {
      findings.push({
        severity: "error",
        subject: team.id,
        message: `${size} members (${pairwiseChannels(size)} channels); split along a business capability`,
      });
    } else if (size < policy.minTeamSize) {
      findings.push({ severity: "warning", subject: team.id, message: `only ${size} members; fragile to absence` });
    }
  }

  for (const service of services) {
    const known = service.owners.filter((id) => teamById.has(id));
    if (known.length === 0) {
      findings.push({ severity: "error", subject: service.name, message: "no owning team" });
    } else if (known.length > 1) {
      findings.push({
        severity: "error",
        subject: service.name,
        message: `shared by ${known.join(", ")}; shared ownership means nobody owns it`,
      });
    } else {
      ownerOf.set(service.name, known[0]!);
    }
  }

  const crossTeamEdges = new Map<string, Set<string>>();
  for (const service of services) {
    const from = ownerOf.get(service.name);
    if (!from) continue;
    for (const dep of service.dependsOn) {
      const to = ownerOf.get(dep);
      if (to && to !== from) {
        const set = crossTeamEdges.get(from) ?? new Set<string>();
        set.add(to);
        crossTeamEdges.set(from, set);
      }
    }
  }
  for (const [teamId, others] of crossTeamEdges) {
    if (others.size > policy.maxCrossTeamDependencies) {
      findings.push({
        severity: "warning",
        subject: teamId,
        message: `depends on ${others.size} other teams (${[...others].join(", ")}); review boundaries`,
      });
    }
  }
  return findings;
}
```

وهنا هو قيد الاستخدام، خطوةً في خط الأنابيب الذي يملك مستودع الكتالوج:

```typescript
const teams: Team[] = [
  { id: "checkout", productOwner: "amara", members: ["amara", "li", "jo", "sam", "ravi", "eve"] },
  { id: "pricing", productOwner: "nico", members: ["nico", "ana", "tom", "kai", "mia", "ben", "zoe", "lee", "ida", "max", "ola"] },
  { id: "catalog", productOwner: "uma", members: ["uma", "raj", "ivy"] },
];

const services: Service[] = [
  { name: "checkout-service", owners: ["checkout"], dependsOn: ["pricing-service", "catalog-service", "tax-service"] },
  { name: "pricing-service", owners: ["pricing"], dependsOn: [] },
  { name: "promotions-service", owners: ["pricing", "catalog"], dependsOn: ["catalog-service"] },
  { name: "catalog-service", owners: ["catalog"], dependsOn: [] },
  { name: "tax-service", owners: [], dependsOn: [] },
];

const findings = lintCatalog(teams, services, { maxTeamSize: 9, minTeamSize: 4, maxCrossTeamDependencies: 3 });
for (const f of findings) console.log(`[${f.severity}] ${f.subject}: ${f.message}`);
// [error] pricing: 11 members (55 channels); split along a business capability
// [warning] catalog: only 3 members; fragile to absence
// [error] promotions-service: shared by pricing, catalog; shared ownership means nobody owns it
// [error] tax-service: no owning team
if (findings.some((f) => f.severity === "error")) throw new Error("catalog policy violated");
```

المخرجات بداية محادثة، لا حكم. قد ينقسم فريق تسعير من 11 شخصًا إلى «التسعير الأساسي» و«العروض الترويجية»، وهو ما يحل أيضًا الملكية المشتركة لـ`promotions-service`. والمقصود من وضع القاعدة في الكود أن تلاحظ المؤسسة الانجراف في الأسبوع الذي يحدث فيه بدلًا من بعد سنة.

## متى تستخدمه

- نما فريق متجاوزًا نحو عشرة أشخاص وصارت الاجتماعات، والتخطيط، ومراجعة الكود أبطأ بشكل ملحوظ.
- تتجه نحو خدمات قابلة للنشر باستقلال، وتحتاج أن يكون لكل خدمة مالك مسؤول واحد بالضبط.
- يمكن تقسيم المنتج إلى قدرات أعمال تتغير لأسباب مختلفة (البحث، والدفع، والإرجاع، والإشعارات).
- تريد أن تملك الفرق نتائج (مقياسًا) لا مخرجات (قائمة تذاكر).
- توسّع مؤسسة هندسية وتريد أن يضيف النمو فرقًا بدلًا من تكبير القائمة منها.

## متى لا تستخدمه

- المنتج كله صغير بما يكفي لفريق واحد. فتقسيم شركة من عشرة أشخاص إلى فريقين من خمسة يضيف حدًا ولا يشتري شيئًا.
- لا يمكن تقسيم العمل بعد، مثلًا في نموذج أولي مبكر يتغير فيه نموذج النطاق أسبوعيًا. أبقِ فريقًا واحدًا حتى تظهر فواصل مستقرة.
- تخطط لتصغير الفرق دون منحها الملكية، أو سلطة الإصدار، أو الوصول التشغيلي. فالفرق الصغيرة المعتمدة أسوأ من فريق كبير واحد، لأن كل ميزة تحتاج الآن تفاوضًا عابرًا للفرق.
- يتطلب العمل خبرة عميقة نادرة لا يمكن توزيعها على عدة فرق صغيرة. ففكر في [فريق النظام الفرعي المعقد](../فريق-النظام-الفرعي-المعقد/) بدلًا من إقحام تلك الخبرة في كل فريق.
- تستخدم حجم الفريق أداةً للتحكم في عدد الموظفين أو وسيلة لخفض التكاليف. فالنمط يتعلق بالتدفق، وتطبيقه قاعدة ميزانية ينتج فرقًا ناقصة الأفراد بنطاق كامل.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| قنوات تواصل قليلة؛ وتحدث القرارات في الحديث | فرق أكثر تعني واجهات أكثر لتصميمها، وإدارة إصداراتها، وصيانتها |
| ملكية ومساءلة واضحتان لكل مكون | العمل الذي يمتد عبر القدرات يتطلب تنسيقًا عابرًا للفرق |
| تستطيع الفرق الإصدار وفق جدولها | التكرار عبر الفرق (أدوات متشابهة، وكود متشابه) مرجح |
| يضيف النمو فرقًا بدلًا من إبطاء القائمة | الفرق الصغيرة حساسة للغياب ودوران الموظفين |
| يجعل مقياس الفريق أثره مرئيًا | الحدود السيئة ترسّخ معمارية سيئة، حسب قانون كونواي |

التوتر المحوري بين السرعة المحلية والتماسك العام. تتحرك الفرق الصغيرة المستقلة بسرعة داخل حدودها، ويُدفع الثمن عند الحدود: عمل التكامل، وعقود الواجهات البرمجية، وإغراء مستمر بالتكرار. ويؤتي النمط ثماره حين تطابق الحدود الطريقة التي تتغير بها الأعمال فعلًا، فيبقى معظم العمل داخل فريق واحد. وحين تعبر معظم الميزات ثلاثة فرق، تكون المؤسسة قد حسّنت كل فريق وأبطأت الكل، والإصلاح إعادة رسم الحدود، لا إضافة اجتماعات تنسيق.

## ملاحظات التنفيذ

- **الحجم سقف، لا هدف.** من خمسة إلى سبعة نطاق مريح. وتحت أربعة، لا يستطيع الفريق استيعاب الغياب؛ وفوق تسعة، تبدأ مجموعات فرعية في التشكل من تلقاء نفسها.
- **امتلك التشغيل، لا البناء فقط.** الفريق الذي يرمي الكود فوق جدار إلى العمليات ليس مستقلًا. امنح كل فريق خط أنابيب نشر خاصًا به، ولوحات، وجدول مناوبة.
- **قائمة مهام واحدة، ومالك أولويات واحد.** إن استطاع مديرا منتج اثنان كلٌّ منهما إضافة عمل ذي أولوية قصوى، فالفريق فعليًا نصفا فريق.
- **قسّم حسب القدرة، لا الطبقة.** فريق واجهة أمامية صغير وفريق خلفية صغير فريقان يجب أن ينسقا في كل ميزة. وفضّل حدود [فريق الميزة](../فريق-الميزة/) أو [الفريق المتوافق مع التدفق](../الفريق-المتوافق-مع-التدفق/).
- **راقب خرائط الاعتماديات.** تتبّع أي الفرق تعطّل غيرها. فالفريق الذي يظهر في كل سلسلة اعتماديات إما منصة (اجعله [فريق منصة](../فريق-المنصة/) بواجهات بالخدمة الذاتية) أو علامة على حد في غير موضعه.
- **أبقِ الفرق مستقرة.** نقل الناس بين الفرق كل ربع سنة يدمر السياق المشترك الذي يجعل الفرق الصغيرة فعالة. انقل العمل إلى الفرق، لا الفرق إلى العمل.
- **توقّع التكرار وأدره بخفة.** بعض التداخل ثمن الاستقلالية؛ وتقلله المكتبات المشتركة و[المسار الذهبي](../المسار-الذهبي/) دون إعادة إدخال الاعتماد المركزي.

## استخدامات معروفة

- نشرت Amazon القاعدة. وتقتبس ورقتها البيضاء في AWS «Introduction to DevOps on AWS» عن Jeff Bezos: «نحاول إنشاء فرق لا تكون أكبر مما تستطيع بيتزتان إطعامه». ويصف تاريخ Brad Stone للشركة وكتاب Working Backwards لاثنين من المسؤولين التنفيذيين السابقين في Amazon كيف تطورت القاعدة وكيف تطورت لاحقًا نحو القادة أحاديي الخيط.
- يوصي Scrum Guide بأن تضم فرق Scrum عادةً 10 أشخاص أو أقل.
- يوصي Team Topologies بفرق من نحو خمسة إلى تسعة أشخاص، مستندًا إلى أبحاث حجم المجموعات مثل [رقم Dunbar](https://en.wikipedia.org/wiki/Dunbar%27s_number).
- استخدم نموذج الأسراب (squads) في Spotify، الذي وصفه Henrik Kniberg وAnders Ivarsson عام 2012، أسرابًا صغيرة مستقلة بمسؤولية من الطرف إلى الطرف.

## أنماط ذات صلة

- [الفريق متعدد الوظائف](../الفريق-متعدد-الوظائف/): مزيج المهارات الذي يتيح للفريق الصغير إنهاء العمل دون تسليمات.
- [فريق الميزة](../فريق-الميزة/): طريقة لرسم الحد حتى يستطيع الفريق الصغير تسليم ميزات عملاء كاملة.
- [الفريق المتوافق مع التدفق](../الفريق-المتوافق-مع-التدفق/): اسم Team Topologies لفريق صغير متوافق مع تدفق من التغيير في الأعمال.
- [قانون كونواي](../قانون-كونواي/): يفسر لماذا تصبح حدود الفرق حدود الأنظمة.
- [مناورة كونواي العكسية](../مناورة-كونواي-العكسية/): تشكيل الفرق عمدًا للحصول على المعمارية التي تريدها.
- [خدمة لكل فريق](../خدمة-لكل-فريق/): النسخة من جهة الخدمات المصغرة لمالك واحد لكل مكون.
- [معمارية الخدمات المصغرة](../معمارية-الخدمات-المصغرة/): أسلوب المعمارية الذي يصاحب كثيرًا الفرق الصغيرة المستقلة.
- [إضافة أشخاص إلى مشروع متأخر](../إضافة-أشخاص-إلى-مشروع-متأخر/): النمط المضاد الذي يستدعيه تكبير فريق بدلًا من إضافة فرق.

## المراجع وقراءات إضافية

- Martin Fowler، «Two Pizza Team»، martinfowler.com، 2023. <https://martinfowler.com/bliki/TwoPizzaTeam.html>
- Amazon Web Services، «Introduction to DevOps on AWS»، ورقة AWS البيضاء، قسم «Communication and collaboration». <https://docs.aws.amazon.com/whitepapers/latest/introduction-devops-aws/communication-collaboration.html>
- Colin Bryar وBill Carr، *Working Backwards: Insights, Stories, and Secrets from Inside Amazon*، St. Martin's Press، 2021.
- Brad Stone، *The Everything Store: Jeff Bezos and the Age of Amazon*، Little, Brown and Company، 2013.
- Matthew Skelton وManuel Pais، *Team Topologies: Organizing Business and Technology Teams for Fast Flow*، IT Revolution، 2019. <https://teamtopologies.com/book>
- Frederick P. Brooks Jr.، *The Mythical Man-Month: Essays on Software Engineering*، طبعة الذكرى، Addison-Wesley، 1995. <https://en.wikipedia.org/wiki/The_Mythical_Man-Month>
- J. Richard Hackman، *Leading Teams: Setting the Stage for Great Performances*، Harvard Business School Press، 2002.
- Ken Schwaber وJeff Sutherland، *The Scrum Guide*، 2020. <https://scrumguides.org/scrum-guide.html>
- Henrik Kniberg وAnders Ivarsson، «Scaling Agile @ Spotify with Tribes, Squads, Chapters and Guilds»، 2012.
