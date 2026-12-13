---
title: قانون كونواي
slug: قانون-كونواي
category: organizational
kind: pattern
summary: تميل الأنظمة التي تصممها مؤسسة إلى عكس بنية التواصل في الفرق التي تصممها، فتصبح حدود الفرق حدودًا برمجية سواء خططت لها أم لا.
aliases:
  - قانون كونواي
  - فرضية الانعكاس
  - القوة التشاكلية
  - Conway's Law
  - Mirroring Hypothesis
  - Homomorphic Force
tags:
  - organization
  - architecture
  - team-topology
  - socio-technical
related:
  - مناورة-كونواي-العكسية
  - الفريق-المتوافق-مع-التدفق
  - خدمة-لكل-فريق
  - السياق-المحدود
  - معمارية-الخدمات-المصغرة
  - الكتلة-الأحادية-الموزعة
  - كرة-الطين-الكبيرة
  - فريق-الميزة
---
# قانون كونواي

## ملخص

يلاحظ قانون كونواي أن بنية النظام تعكس بنية التواصل في المؤسسة التي بنته. فإن بنت ثلاثة فرق منتجًا، فإنك تميل إلى الحصول على ثلاثة مكونات رئيسية، متصلة حيث تتحدث الفرق بعضها إلى بعض. عامله قوةً تصميمية: تستطيع العمل معها، أو العمل ضدها بكلفة، أو أن تفاجئك.

## أسماء أخرى

[فرضية الانعكاس](https://en.wikipedia.org/wiki/Mirroring_hypothesis) (mirroring hypothesis) في أبحاث الإدارة، التي تختبر الفكرة نفسها تجريبيًا. وتصف ورقة Mel Conway نفسها «تشاكلًا» (homomorphism) بين المؤسسة والنظام. وللاستخدام المتعمد للقانون في تشكيل المعمارية مدخله الخاص، [مناورة كونواي العكسية](../مناورة-كونواي-العكسية/).

## الغرض

إدراك أن طريقة تجميع الناس وطريقة تواصلهم تقيّدان التصاميم التي يستطيعون إنتاجها، واستخدام تلك المعرفة حين تختار حدود الفرق، أو تقرأ معمارية قائمة، أو تخطط لتغيير أي منهما.

## المشكلة

تخيّل متجر تجزئة إلكترونيًا فيه فريق ويب، وفريق جوال، وفريق «خلفية»، ومجموعة إدارة قواعد بيانات (DBA). ويريد المنتج ميزة «احفظ لوقت لاحق» على السلة. فيبني فريق الويب الزر، ويبني فريق الجوال زره الخاص، ويضيف فريق الخلفية نقطة نهاية، وتضيف مجموعة إدارة قواعد البيانات جدولًا وإجراءً مخزنًا، لأن كل تغييرات المخطط في هذه الشركة تمر عبرهم.

وبعد ستة أشهر يبدو مخطط المعمارية مثل الهيكل التنظيمي. هناك عميل ويب، وعميل جوال بقواعد أعمال مختلفة قليلًا، وخلفية مشتركة كبيرة تمر عبرها كل ميزة، وقاعدة بيانات مشتركة واحدة تحمل إجراءاتها المخزنة منطقًا لا يجرؤ أحد غيرهم على لمسه. وكل ميزة تحتاج أربعة فرق، وأربع قوائم مهام، وقطار إصدارات لتنسيقها. ولم يختر أحد هذا التصميم في مراجعة معمارية. بل نما من مسألة من يجلس مع من، ومن يجب أن يرفع تذاكر لمن.

ثم تقرر الشركة «الانتقال إلى الخدمات المصغرة». ويرسم معماري اثنتي عشرة خدمة حول قدرات الأعمال. وتبقى الفرق الأربعة كما هي. وبعد سنة توجد الخدمات الاثنتا عشرة، لكنها تُنشر معًا، وتتشارك قاعدة البيانات، وما زال تغيير الدفع يمس فريق الويب، وفريق الجوال، وفريق الخلفية، ومديري قواعد البيانات. لقد أنتجت المؤسسة [كتلة أحادية موزعة](../الكتلة-الأحادية-الموزعة/)، لأن بنية التواصل لم تتغير قط.

## السياق والقوى المؤثرة

- **التواصل عبر الحدود مكلف.** يتحدث الناس داخل الفريق باستمرار وبرخص. وبين الفرق يستخدمون التذاكر، والاجتماعات، والوثائق، وهي بطيئة.
- **الواجهات تتبع مسارات التواصل.** حيث يجب أن تتفق مجموعتان، تتفاوضان على واجهة. وحيث تملك مجموعة واحدة الجانبين، يذوب الحد.
- **التصاميم يصنعها الأشخاص المتاحون.** التصميم الذي يحتاج تعاونًا لا تدعمه المؤسسة سيتدهور نحو تصميم تدعمه.
- **المؤسسات تتغير لأسباب لا علاقة لها بالبرمجيات.** الميزانيات، وخطوط التبعية الإدارية، والاستحواذات، ومواقع المكاتب تحرك حدود الفرق، والبرمجيات تنجرف وراءها.
- **المعمارية تعيش أطول من إعادات الهيكلة التنظيمية.** الكود الذي شكّلته فرق العام الماضي يقيّد فرق هذا العام.
- **التنسيق ينمو أسرع من عدد الأفراد.** عدد مسارات التواصل الممكنة في مجموعة من _n_ شخصًا هو _n(n-1)/2_، وهو الحساب وراء ملاحظات Fred Brooks في [The Mythical Man-Month](https://en.wikipedia.org/wiki/The_Mythical_Man-Month).

## الحل

لا تستطيع إطفاء قانون كونواي، فاجعله يعمل لصالحك. وتنبع منه ثلاث حركات عملية.

1. **اقرأ المعمارية من خلال المؤسسة.** حين يكون في النظام حد غريب، ابحث عن حد الفريق الذي سببه. وحين يكون مكون «خدمة إله» يمسها الجميع، ابحث عن الفريق الذي يجب أن تمر عبره كل ميزة.
2. **واءم حدود الفرق مع الحدود التي تريدها.** إن أردت خدمات قابلة للنشر باستقلال حول قدرات الأعمال، فأنت تحتاج فرقًا تملك تلك القدرات من الطرف إلى الطرف. وهذه هي [مناورة كونواي العكسية](../مناورة-كونواي-العكسية/)، و[الفريق المتوافق مع التدفق](../الفريق-المتوافق-مع-التدفق/) هو شكل الفريق الذي ينتج عادةً.
3. **أبقِ الاثنين متزامنين مع الوقت.** قِس أين تعبر اعتماديات الكود خطوط الفرق، وعامل عدم التطابق المتزايد مشكلة تصميم تُصلح، إما في الكود أو في الفرق.

المشاركون:

- **المؤسسة**: الفرق، وعضويتها، وخطوط تبعيتها الإدارية.
- **بنية التواصل**: من يتحدث فعلًا إلى من، بتكرار وبرخص. وكثيرًا ما تختلف عن الهيكل التنظيمي.
- **تصميم النظام**: المكونات، والواجهات بينها، والاعتماديات عبر تلك الواجهات.
- **التشاكل**: الربط من مسارات التواصل إلى الواجهات الذي وصفه كونواي.

## البنية

```mermaid
flowchart LR
    subgraph Organization
        W[Web team]
        M[Mobile team]
        B[Backend team]
        D[DBA group]
    end
    subgraph System
        WC[Web client]
        MC[Mobile client]
        API[Shared backend API]
        DB[(Shared database)]
    end
    W -- builds --> WC
    M -- builds --> MC
    B -- builds --> API
    D -- builds --> DB
    W -. tickets .-> B
    M -. tickets .-> B
    B -. tickets .-> D
    WC --> API
    MC --> API
    API --> DB
```

الخطوط المنقطة مسارات تواصل بين الفرق، في الغالب تذاكر واجتماعات. والخطوط المتصلة على اليمين اعتماديات وقت التشغيل. ولها الشكل نفسه. فكل فريق يصبح طبقة، وكل تسليم بين الفرق يصبح واجهة بين الطبقات. وإن أردت أن يبدو النظام على اليمين مختلفًا، فيجب أن تبدو المؤسسة على اليسار مختلفة أولًا.

## مثال

يتعلق قانون كونواي بالناس، لكنك تستطيع ملاحظته في الكود. ومن الممارسات المفيدة مقارنة من يملك كل وحدة بأي الوحدات يعتمد بعضها على بعض. وتسمي الأبحاث هذا التطابق الاجتماعي التقني (socio-technical congruence). ويقرأ السكربت أدناه خريطة ملكية (البيانات نفسها التي يحملها ملف `CODEOWNERS`) ورسمًا بيانيًا للاستيرادات، ثم يبلّغ أي الاعتماديات تعبر خطوط الفرق وكم مرة يجبر تغيير في كود فريق فريقًا آخر على التصرف.

```typescript
type TeamId = string;
type ModulePath = string;

interface Dependency {
  from: ModulePath;
  to: ModulePath;
}

interface CoChange {
  modules: ModulePath[]; // modules touched together in one commit
}

interface CrossTeamEdge {
  fromTeam: TeamId;
  toTeam: TeamId;
  dependencies: number;
  coChanges: number;
}

export function ownerOf(path: ModulePath, owners: ReadonlyMap<ModulePath, TeamId>): TeamId {
  // Longest matching prefix wins, as in a CODEOWNERS file.
  let best: { prefix: string; team: TeamId } | undefined;
  for (const [prefix, team] of owners) {
    if (path.startsWith(prefix) && (!best || prefix.length > best.prefix.length)) {
      best = { prefix, team };
    }
  }
  return best?.team ?? "unowned";
}

export function crossTeamCoupling(
  dependencies: readonly Dependency[],
  history: readonly CoChange[],
  owners: ReadonlyMap<ModulePath, TeamId>,
): CrossTeamEdge[] {
  const edges = new Map<string, CrossTeamEdge>();
  const edge = (a: TeamId, b: TeamId): CrossTeamEdge => {
    const key = `${a}->${b}`;
    let found = edges.get(key);
    if (!found) {
      found = { fromTeam: a, toTeam: b, dependencies: 0, coChanges: 0 };
      edges.set(key, found);
    }
    return found;
  };

  for (const { from, to } of dependencies) {
    const a = ownerOf(from, owners);
    const b = ownerOf(to, owners);
    if (a !== b) edge(a, b).dependencies++;
  }

  for (const commit of history) {
    const teams = [...new Set(commit.modules.map((m) => ownerOf(m, owners)))].sort();
    for (let i = 0; i < teams.length; i++) {
      for (let j = i + 1; j < teams.length; j++) edge(teams[i], teams[j]).coChanges++;
    }
  }

  return [...edges.values()].sort(
    (x, y) => y.coChanges - x.coChanges || y.dependencies - x.dependencies,
  );
}

export function congruence(history: readonly CoChange[], owners: ReadonlyMap<ModulePath, TeamId>): number {
  // Share of commits that stayed inside one team. 1.0 means teams never had to coordinate.
  if (history.length === 0) return 1;
  const singleTeam = history.filter(
    (c) => new Set(c.modules.map((m) => ownerOf(m, owners))).size === 1,
  ).length;
  return singleTeam / history.length;
}
```

وهنا يُطبّق على متجر التجزئة من عرض المشكلة. وعمليًا تأتي الاعتماديات من أداة تجميع أو أداة تحليل ثابت، ويأتي التاريخ من `git log --name-only`.

```typescript
const owners = new Map<ModulePath, TeamId>([
  ["apps/web/", "web"],
  ["apps/mobile/", "mobile"],
  ["services/backend/", "backend"],
  ["db/procedures/", "dba"],
]);

const dependencies: Dependency[] = [
  { from: "apps/web/cart/SaveForLater.tsx", to: "services/backend/cart/routes.ts" },
  { from: "apps/mobile/cart/SaveForLater.tsx", to: "services/backend/cart/routes.ts" },
  { from: "services/backend/cart/repository.ts", to: "db/procedures/save_cart_item.sql" },
];

const history: CoChange[] = [
  { modules: ["apps/web/cart/SaveForLater.tsx", "services/backend/cart/routes.ts"] },
  { modules: ["services/backend/cart/repository.ts", "db/procedures/save_cart_item.sql"] },
  { modules: ["apps/mobile/cart/SaveForLater.tsx", "services/backend/cart/routes.ts"] },
  { modules: ["apps/web/catalog/ProductPage.tsx"] },
];

for (const e of crossTeamCoupling(dependencies, history, owners)) {
  console.log(`${e.fromTeam} <-> ${e.toTeam}: ${e.coChanges} joint changes, ${e.dependencies} dependencies`);
}
console.log(`congruence: ${(congruence(history, owners) * 100).toFixed(0)}%`); // 25%
```

بقي ربع التغييرات فقط داخل فريق واحد. ذلك الرقم هو كلفة قانون كونواي وقد صارت مرئية: ثلاثة من كل أربعة تغييرات احتاجت محادثة بين الفرق. شغّل السكربت نفسه بعد إعادة التنظيم إلى فريق «سلة» يملك مكون الويب، ومكون الجوال، ونقطة النهاية، والجدول معًا، فيحرز التاريخ نفسه قريبًا من 100%. لم يتغير الكود؛ بل تغيرت الحدود.

## متى تستخدمه

قانون كونواي ساري المفعول دائمًا. استخدمه عمدًا في هذه المواقف:

- تخطط لإعادة تنظيم وتريد التنبؤ بما ستفعله بالمعمارية.
- تصمم نظامًا جديدًا وتختار كم فريقًا سيبنيه وكيف تقسم العمل.
- تشخّص لماذا تحتاج ميزة «بسيطة» أربعة فرق وقطار إصدارات.
- تهاجر إلى الخدمات المصغرة أو [الكتلة الأحادية المعيارية](../الكتلة-الأحادية-المعيارية/) وتحتاج أن تصمد حدود الوحدات.
- تدمج مؤسسات بعد استحواذ ويجب أن تقرر أي الأنظمة تبقى وكيف ستتكامل.
- تراجع معمارية وتريد معرفة أي الحدود حقيقية وأيها موجود على المخطط فقط.

## متى لا تستخدمه

- سببًا لإعادة التنظيم كلما بدت المعمارية غريبة. إعادات التنظيم مكلفة ومربكة؛ وأحيانًا يكفي تغيير في الكود أو واجهة أوضح.
- عذرًا حتميًا («المؤسسة أجبرتنا») لتجنب عمل التصميم. فالقانون يصف جذبًا قويًا، لا قاعدة حديدية.
- للمؤسسات الصغيرة جدًا، مثل فريق واحد من خمسة، حيث يتواصل الجميع مع الجميع ولا يخبرك القانون إلا بالقليل.
- أداةَ تنبؤ دقيقة. يتنبأ بشكل التصميم، لا بجودته، وتشكّل قوى كثيرة أخرى (الكود الموروث، والمورّدون، والتنظيم) الأنظمة أيضًا.
- لتبرير تقسيم نطاق متماسك عبر الفرق فقط لمطابقة هيكل تنظيمي قائم.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يفسر كثيرًا من المشكلات المعمارية التي يفوّتها التحليل التقني وحده | سهل إساءة استخدامه شعارًا يبرر أي إعادة تنظيم |
| يعطي رافعة (تصميم الفرق) لتغيير المعمارية على نطاق واسع | تغيير الفرق أبطأ وأكثر سياسية من تغيير الكود |
| يشجع على مواءمة الملكية مع الحدود، وهو ما يقلل التنسيق | قد تصلّب المواءمة الكاملة حدودًا ينبغي أن تتحرك لاحقًا |
| يجعل كلفة التنسيق قابلة للقياس عبر بيانات الملكية والتغيير المشترك | كثيرًا ما تختلف الهياكل التنظيمية الرسمية عن التواصل الحقيقي، فيضلل التحليل الساذج |
| يربط القرارات المعمارية بقرارات التوظيف والتمويل | تتغير المؤسسات لأسباب غير تقنية، فتتآكل المواءمة |

التوتر المحوري بين المؤسسة التي لديك والمعمارية التي تريدها. ولأن كلًّا منهما يشكّل الآخر، لا يمكن تصميم أي منهما وحده. عامل حدود الفرق قرارًا معماريًا، وعامل الحدود المعمارية ادعاءً عن كيفية تواصل الفرق. وحين يختلفان، قرر عن قصد أيهما ينبغي أن يتحرك.

## ملاحظات التنفيذ

- **ارسم خريطة بنية التواصل الحقيقية.** الهيكل التنظيمي نقطة بداية. اسأل إلى أين يذهب الناس فعلًا لاتخاذ القرارات، وأي قنوات Slack الأكثر انشغالًا، وأي الفرق يعطّل بعضها بعضًا. فالمسارات غير الرسمية تشكّل التصاميم بقدر ما تفعل الرسمية.
- **انظر في بيانات التغيير المشترك.** يخبرك تاريخ التحكم بالإصدارات أي الكود يتغير معًا. فإن كانت الوحدات المملوكة لفرق مختلفة تتغير معًا دائمًا، فإما الحد أو الملكية خاطئ.
- **احذر الفرق المشتركة في المنتصف.** الفريق الواحد الذي يجب أن تمر عبره كل ميزة (فريق خلفية مشترك، أو مجموعة إدارة قواعد بيانات، أو فريق تكامل) يتحول إلى طبقة وعنق زجاجة.
- **المسافة مهمة أيضًا.** لاحظ كونواي أن بنية التواصل في المؤسسة تشمل المسافة المادية وفارق المناطق الزمنية. والفرق البعيدة والموزعة تتواصل بطرق مختلفة، وتميل الواجهات بينها إلى أن تكون أكثر رسمية.
- **لا تفرط في التصحيح.** بعض التواصل عبر الفرق صحي. والهدف أن تحدث المحادثات المتكررة عالية النطاق داخل الفريق، وأن تكون المحادثات بين الفرق حول واجهات مستقرة.
- **أعد النظر بعد إعادات التنظيم.** تغيّر إعادة التنظيم بصمت القوى المؤثرة في معماريتك. تحقق أي الخدمات صارت الآن ذات ملكية مقسمة، أو بلا مالك على الإطلاق.

## استخدامات معروفة

- نشر Melvin Conway الفكرة عام 1968 في *Datamation*، بعد أن رفضت *Harvard Business Review* الورقة. وسماها Fred Brooks «قانون كونواي» في *The Mythical Man-Month* (1975).
- يقدم *The New Hacker's Dictionary* لـEric S. Raymond توضيحًا معروفًا: إن عملت أربع مجموعات على مترجم، تحصل على مترجم من أربع مراحل.
- وجدت Microsoft Research أن المقاييس التنظيمية تنبأت بقابلية الفشل في مكونات Windows Vista أفضل من كثير من مقاييس الكود (Nagappan وMurphy وBasili، 2008).
- قارن باحثون في Harvard Business School بين منتجات تجارية ومنتجات مفتوحة المصدر ووجدوا أن المؤسسات ضعيفة الاقتران مالت إلى إنتاج برمجيات أكثر نمطية، داعمين فرضية الانعكاس (MacCormack وRusnak وBaldwin).
- يستشهد James Lewis وMartin Fowler بقانون كونواي سببًا جوهريًا لتنظيم الخدمات المصغرة حول قدرات الأعمال، مع فرق متعددة الوظائف تملك كل خدمة.
- كثيرًا ما توصف فرق البيتزا الاثنتين في Amazon ونموذج ملكية الخدمات لديها بأنهما تطبيق للقانون على مستوى الشركة.

## أنماط ذات صلة

- [مناورة كونواي العكسية](../مناورة-كونواي-العكسية/): الاستخدام المتعمد لهذا القانون، بتغيير الفرق أولًا للحصول على المعمارية التي تريدها.
- [الفريق المتوافق مع التدفق](../الفريق-المتوافق-مع-التدفق/): شكل الفريق الذي ينتج أنظمة متوافقة مع تدفق الأعمال.
- [خدمة لكل فريق](../خدمة-لكل-فريق/): يطبّق القانون مباشرة بجعل ملكية الخدمة وحدود الفريق شيئًا واحدًا.
- [السياق المحدود](../السياق-المحدود/): حد نطاق يعمل أفضل حين يملكه فريق واحد.
- [معمارية الخدمات المصغرة](../معمارية-الخدمات-المصغرة/): معمارية تعتمد على مطابقة بنية الفرق لتنجح.
- [الكتلة الأحادية الموزعة](../الكتلة-الأحادية-الموزعة/): نتيجة شائعة لتقسيم الخدمات دون تقسيم الفرق.
- [كرة الطين الكبيرة](../كرة-الطين-الكبيرة/): ما تحصل عليه حين لا يملك أحد الحدود ويغير الجميع كل شيء.
- [فريق الميزة](../فريق-الميزة/): شكل فريق يقطع عبر المكونات، بآثار مختلفة على المعمارية.

## المراجع وقراءات إضافية

- Melvin E. Conway، «How Do Committees Invent?»، *Datamation*، أبريل 1968. <https://www.melconway.com/Home/Committees_Paper.html>
- Frederick P. Brooks Jr.، *The Mythical Man-Month: Essays on Software Engineering*، Addison-Wesley، 1975 (طبعة الذكرى 1995).
- Martin Fowler، «Conway's Law»، martinfowler.com. <https://martinfowler.com/bliki/ConwaysLaw.html>
- James Lewis وMartin Fowler، «Microservices»، martinfowler.com، 2014. <https://martinfowler.com/articles/microservices.html>
- Matthew Skelton وManuel Pais، *Team Topologies: Organizing Business and Technology Teams for Fast Flow*، IT Revolution، 2019. <https://teamtopologies.com/book>
- Alan MacCormack وJohn Rusnak وCarliss Baldwin، «Exploring the Duality between Product and Organizational Architectures: A Test of the 'Mirroring' Hypothesis»، *Research Policy*، 2012.
- Nachiappan Nagappan وBrendan Murphy وVictor Basili، «The Influence of Organizational Structure on Software Quality: An Empirical Case Study»، International Conference on Software Engineering (ICSE)، 2008.
- James D. Herbsleb وRebecca E. Grinter، «Splitting the Organization and Integrating the Code: Conway's Law Revisited»، International Conference on Software Engineering (ICSE)، 1999.
- Marcelo Cataldo وJames D. Herbsleb وKathleen M. Carley، «Socio-Technical Congruence: A Framework for Assessing the Impact of Technical and Work Dependencies on Software Development Productivity»، Empirical Software Engineering and Measurement (ESEM)، 2008.
- Wikipedia، «Conway's law». <https://en.wikipedia.org/wiki/Conway%27s_law>
