---
title: المسار الذهبي
slug: المسار-الذهبي
category: organizational
kind: pattern
summary: قدّم مسارًا اختياريًا، ذا رأي واضح، ومدعومًا جيدًا للمهام الهندسية الشائعة، حتى تكون أسهل طريقة لبناء شيء هي أيضًا الطريقة الموصى بها.
aliases:
  - المسار الذهبي
  - الطريق الممهد
  - المسار الممهد
  - Golden Path
  - Paved road
  - Paved path
tags:
  - platform-engineering
  - developer-experience
  - standardization
  - self-service
related:
  - فريق-المنصة
  - قالب-الخدمة
  - هيكل-الخدمات-المصغرة
  - العرف-بدلًا-من-التهيئة
  - المطرقة-الذهبية
  - الفريق-التمكيني
  - خط-أنابيب-النشر
  - المصدر-الداخلي
---
# المسار الذهبي

## ملخص

المسار الذهبي طريقة موصى بها ومدعومة من طرف إلى طرف لأداء مهمة هندسية شائعة، مثل إنشاء خدمة خلفية، أو موقع ويب، أو خط أنابيب بيانات. ويجمع قالب بداية، وأدوات موصولة مسبقًا، وتوثيقًا، وفريقًا يقف خلفه. ويجوز للفرق مغادرة المسار حين يكون لديها سبب وجيه، لكن البقاء عليه أسهل بكثير لدرجة أن معظمها يختاره.

## أسماء أخرى

الطريق الممهد (Paved road، مصطلح Netflix)؛ والمسار الممهد (paved path). وقد روّجت مدونة هندسة Spotify لـ«Golden Path» عام 2020، واصفة إياه بالمسار «ذي الرأي الواضح والمدعوم» لبناء شيء.

## الغرض

خفض كلفة بدء البرمجيات وتشغيلها بجعل طريق واحد مطروق رخيصًا وموثوقًا، دون حظر البدائل، حتى يأتي التوحيد من الملاءمة لا من الإلزام.

## المشكلة

نمت شركة سفر إلكترونية من 30 إلى 400 مهندس في أربع سنوات. واتخذ كل فريق خيارات محلية معقولة. واليوم يوجد خمسة أطر ويب، وثلاث طرق للنشر، وأربع مكتبات تسجيل، ونظاما مقاييس، وعشرات إعدادات التكامل المستمر المكتوبة يدويًا. ويحتاج مهندس جديد ثلاثة أسابيع لشحن أول تغيير، لأن كل مستودع مُعدّ بطريقة مختلفة ومعرفة الإعداد تعيش في رؤوس الناس. ويسمي المهندسون ذلك تطوير «اسأل من حولك حتى يعرف أحدهم».

يطلب الأمن من كل فريق ترقيع اعتمادية معرضة للخطر؛ فيستغرق ذلك شهرين، لأن كل حزمة تقنية تُرقّع بطريقة مختلفة. ولا يستطيع فريق قابلية الرصد بناء لوحات معلومات مشتركة لأن الخدمات تصدر المقاييس بطرق غير متوافقة. وحين يُعاد تنظيم فريق، تصبح خدماته يتيمة لا يعرف أحد غيره كيف يشغّلها.

الغريزة الأولى للقيادة إلزام: إطار واحد، وأداة نشر واحدة، بلا استثناءات. وهذا يفشل بطريقة مختلفة. فالحزمة الإلزامية لا تلائم فريق البيانات أو فريق الجوال، ويصبح مجلس مراجعة الاستثناءات عنق زجاجة، وتلتف الفرق حوله بهدوء. ما تحتاجه الشركة طريقة تجعل الخيار الشائع الخيار السهل مع ترك متسع للحالات التي لا يلائمها.

## السياق والقوى المؤثرة

- **الاستقلالية ثمينة.** الفرق التي تختار أدواتها تتحرك بسرعة وتملك نتائجها.
- **التشظي مكلف.** كل حزمة تقنية إضافية تضاعف كلفة الرقع الأمنية، والترقيات، والإعداد الأولي، والعمليات.
- **معظم الاحتياجات شائعة.** تحتاج غالبية الخدمات الجديدة الأشياء نفسها: بناء، وخط أنابيب نشر، وتسجيل، ومقاييس، وفحوص صحة، وأسرار.
- **الإلزامات تولّد الالتفافات.** القاعدة التي لا يقف خلفها مسار أفضل تُتبع على مضض وتُتهرب منها بهدوء.
- **بعض الاحتياجات خاصة.** يحتاج تعلم الآلة، والأنظمة الآنية، والتجارب أدوات مختلفة بشكل مشروع.
- **المسار يجب أن يُصان.** تتعفن القوالب، وتتقادم الإصدارات، وينجرف التوثيق ما لم يملكها أحد.

## الحل

اختر أشيع أنواع البرمجيات التي تبنيها مؤسستك، وعرّف لكل منها مسارًا مدعومًا واحدًا من «أحتاج واحدًا جديدًا» إلى «إنه يعمل في الإنتاج وأحدهم مناوب». واجعل ذلك المسار سريعًا، وموثقًا، ومملوكًا، واجعله الافتراض دون جعله إلزاميًا. وفي المؤسسات الأكبر، المسارات الذهبية عادةً الجزء الأكثر وضوحًا من [منصة المطورين الداخلية](https://en.wikipedia.org/wiki/Internal_developer_platform).

يتضمن المسار الذهبي عادةً:

- **قالبًا أو مولّد هياكل** ينشئ مستودعًا جديدًا بهيكل عامل: ملف بناء، واختبارات، وDockerfile، وخط أنابيب تكامل مستمر، ومكتبات تسجيل ومقاييس، ونقطة نهاية صحة، وبيانات وصفية للملكية. وهذا نمط [قالب الخدمة](../قالب-الخدمة/)، المبني كثيرًا على مكتبة [هيكل الخدمات المصغرة](../هيكل-الخدمات-المصغرة/).
- **درسًا تعليميًا خطوة بخطوة** يأخذ المهندس عبر المسار، شارحًا الخيارات.
- **بنية تحتية موصولة مسبقًا**: [خط أنابيب نشر](../خط-أنابيب-النشر/)، وبيئات، ولوحات معلومات، وتنبيهات تعمل من اليوم الأول.
- **التزام دعم**: فريق مسمّى يصون المسار، ويجيب عن الأسئلة، ويشحن الترقيات.
- **اصطلاحات مرئية**: [العرف بدلًا من التهيئة](../العرف-بدلًا-من-التهيئة/) حتى تتشابه الخدمات على المسار وتستطيع الأدوات الاعتماد على ذلك.

المشاركون:

- **فريق المنصة أو الفريق التمكيني**: يملك المسار، وقوالبه، وترقياته. عادةً [فريق المنصة](../فريق-المنصة/)، أحيانًا بمساعدة [الفريق التمكيني](../الفريق-التمكيني/) في التبني.
- **الفرق المتوافقة مع التدفق**: مستخدمو المسار. تختار تبنيه وتقدم تغذية راجعة عنه.
- **القالب والأدوات**: مولّد الهياكل، والمكتبات، وتعريفات خطوط الأنابيب.
- **بوابة المطورين أو الفهرس**: حيث تُكتشف المسارات وحيث تسجل الخدمات مالكيها وبياناتها الوصفية، مثل Backstage.
- **الفرق خارج المسار**: الفرق التي تحيد عمدًا. تتحمل الكلفة الإضافية لخيارها، وتوجّه احتياجاتها النسخة التالية من المسار.

ما يجعل المسار ذهبيًا، لا معيارًا إلزاميًا، هو الصفقة التي يعرضها: إن بقيت عليه، يحمل فريق المنصة الترقيات، والرقع الأمنية، والدعم. وإن غادرته، فلك ذلك، لكنك تحملها بنفسك. والصفقة نفسها تبقي المسار صادقًا. فإن غادرته فرق كثيرة، فتلك إشارة إلى أن المسار لا يخدمها.

المسار الذهبي ليس [مطرقة ذهبية](../المطرقة-الذهبية/). فالنمط المضاد للمطرقة الذهبية يطبّق أداة مألوفة واحدة على كل مشكلة سواء لاءمتها أم لا. أما المسار الذهبي فيغطي حالة شائعة محددة، ويقول بوضوح ما ليس مخصصًا له، ويترك المخرج مفتوحًا.

## البنية

```mermaid
flowchart LR
    Need[Team needs a new backend service] --> Portal[Developer portal: choose a golden path]
    Portal --> Scaffold[Scaffolder creates repo from template]
    Scaffold --> Repo[Repo with build, tests, CI, observability, ownership]
    Repo --> Pipeline[Pre-wired deployment pipeline]
    Pipeline --> Prod[Running in production with dashboards and alerts]
    Platform[Platform team] -->|maintains and upgrades| Scaffold
    Platform -->|publishes| Portal
    Prod -->|conformance and feedback| Platform
    Need -.->|deliberate exception| OffPath[Off-path stack, team owns the cost]
    OffPath -.->|requirements| Platform
```

يجد الفريق الذي يحتاج خدمة جديدة المسار ذا الصلة في بوابة المطورين ويشغّل مولّد الهياكل. فيحصل على مستودع يبني، ويختبر، وينشر، ويصدر قياسات قياسية أصلًا. ويصون فريق المنصة القالب ويدفع الترقيات؛ ويبلّغ فحص المطابقة عن الخدمات التي انجرفت عن المسار. والفرق التي تغادر المسار تفعل ذلك عمدًا، وتغذي أسبابها النسخة التالية من المسار.

## مثال

المخرَج الجوهري للمسار الذهبي هو القالب إضافة إلى طريقة لإبقاء الخدمات قريبة منه مع الوقت. يعرّف مثال TypeScript هذا فهرس قوالب صغيرًا، ومولّد هياكل ينشئ خدمة جديدة من قالب، وفحص مطابقة يقارن الخدمات القائمة بالمسار الحالي.

```typescript
import { mkdir, writeFile, readFile, access } from "node:fs/promises";
import { join, dirname } from "node:path";

export interface GoldenPath {
  id: string;
  version: string;
  description: string;
  notFor: string[];             // be explicit about what the path does not cover
  owners: string;               // team that supports the path
  files: Record<string, string>; // path -> template with {{placeholders}}
  conformance: ConformanceRule[];
}

export interface ConformanceRule {
  id: string;
  description: string;
  check: (repoDir: string) => Promise<boolean>;
}

export interface ServiceParams {
  name: string;
  owner: string;
  tier: "critical" | "standard";
}

const fileExists = (p: string) => access(p).then(() => true, () => false);

function render(template: string, values: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
    const value = values[key];
    if (value === undefined) throw new Error(`Template placeholder {{${key}}} has no value`);
    return value;
  });
}

export async function scaffold(path: GoldenPath, params: ServiceParams, targetDir: string): Promise<string[]> {
  if (!/^[a-z][a-z0-9-]{2,40}$/.test(params.name)) {
    throw new Error(`Service name "${params.name}" must be lowercase kebab-case`);
  }
  const values = { ...params, pathId: path.id, pathVersion: path.version };
  const written: string[] = [];
  for (const [relative, template] of Object.entries(path.files)) {
    const out = join(targetDir, relative);
    await mkdir(dirname(out), { recursive: true });
    await writeFile(out, render(template, values));
    written.push(relative);
  }
  return written;
}

export async function conformance(path: GoldenPath, repoDir: string) {
  const results = await Promise.all(
    path.conformance.map(async (rule) => ({ rule: rule.id, description: rule.description, passed: await rule.check(repoDir) })),
  );
  const manifest = await readFile(join(repoDir, "catalog-info.yaml"), "utf8").catch(() => "");
  const onVersion = manifest.match(/golden-path-version: "?([\d.]+)"?/)?.[1];
  return { results, onVersion: onVersion ?? "off-path", latest: path.version };
}
```

يعرّف فريق المنصة مسار الخدمة الخلفية مرة واحدة. وملفات القالب مختصرة هنا؛ والمسار الحقيقي يحمل بناءً كاملًا، وإعداد اختبارات، وتعريف خط أنابيب.

```typescript
const backendService: GoldenPath = {
  id: "backend-service-ts",
  version: "3.2.0",
  description: "HTTP service on Node.js with standard logging, metrics, health checks, and CI/CD",
  notFor: ["batch jobs (use data-pipeline)", "latency-critical streaming (talk to the platform team)"],
  owners: "team-developer-platform",
  files: {
    "catalog-info.yaml": [
      "apiVersion: backstage.io/v1alpha1",
      "kind: Component",
      "metadata:",
      "  name: {{name}}",
      "  annotations:",
      "    golden-path-id: {{pathId}}",
      '    golden-path-version: "{{pathVersion}}"',
      "spec:",
      "  type: service",
      "  lifecycle: production",
      "  owner: {{owner}}",
      "",
    ].join("\n"),
    "src/server.ts": [
      'import { createService } from "@travelco/service-chassis";',
      'const service = createService({ name: "{{name}}", tier: "{{tier}}" });',
      'service.get("/health/ready", () => ({ status: "ok" }));',
      "await service.listen();",
      "",
    ].join("\n"),
    ".ci/pipeline.yaml": "uses: travelco/pipelines/node-service@v3\nwith:\n  service: {{name}}\n  tier: {{tier}}\n",
  },
  conformance: [
    { id: "ownership", description: "Has catalog-info.yaml with an owner",
      check: async (dir) => (await readFile(join(dir, "catalog-info.yaml"), "utf8").catch(() => "")).includes("owner:") },
    { id: "shared-pipeline", description: "Uses the shared pipeline v3",
      check: async (dir) => (await readFile(join(dir, ".ci/pipeline.yaml"), "utf8").catch(() => "")).includes("node-service@v3") },
    { id: "chassis", description: "Depends on the service chassis",
      check: async (dir) => (await readFile(join(dir, "package.json"), "utf8").catch(() => "")).includes("@travelco/service-chassis") },
    { id: "health", description: "Exposes a readiness endpoint",
      check: async (dir) => (await fileExists(join(dir, "src/server.ts"))) &&
        (await readFile(join(dir, "src/server.ts"), "utf8")).includes("/health/ready") },
  ],
};
```

ينشئ فريق منتج خدمة جديدة بأمر واحد، ويشغّل فريق المنصة فحص المطابقة عبر كل المستودعات كل ليلة:

```typescript
const created = await scaffold(backendService, { name: "fare-alerts", owner: "team-pricing", tier: "standard" }, "./fare-alerts");
console.log(`Created ${created.length} files. Next: open the Golden Path tutorial, step 2.`);

const report = await conformance(backendService, "./legacy-bookings");
console.log(report);
// {
//   results: [
//     { rule: "ownership", description: "Has catalog-info.yaml with an owner", passed: true },
//     { rule: "shared-pipeline", description: "Uses the shared pipeline v3", passed: false },
//     { rule: "chassis", description: "Depends on the service chassis", passed: true },
//     { rule: "health", description: "Exposes a readiness endpoint", passed: true },
//   ],
//   onVersion: "2.4.0",
//   latest: "3.2.0",
// }
```

المخرج معلومات، لا فرض. خدمة الحجوزات القديمة على نسخة أقدم من المسار ولم تنتقل إلى خط أنابيب v3؛ ويستطيع فريق المنصة فتح طلب سحب لترقيتها، أو السؤال لماذا لم تنتقل. ولاحظ أيضًا قائمة `notFor`: المسار الذهبي الذي يقول بوضوح أين يتوقف أجدر بالثقة بكثير من مسار يدّعي أنه يلائم كل شيء.

## متى تستخدمه

- تبني فرق كثيرة مرارًا النوع نفسه من الأشياء (خدمات HTTP، أو واجهات ويب أمامية، أو خطوط أنابيب بيانات).
- التشظي يكلفك بشكل مرئي: إعداد أولي بطيء، وترقيع أمني بطيء، وعمليات غير متسقة.
- لديك، أو تستطيع تمويل، فريق يملك المسار ويبقيه حديثًا.
- تريد الاتساق دون مجلس موافقة مركزي للخيارات التقنية.
- يستغرق المهندسون الجدد أسابيع لشحن أول تغيير لهم لأن كل مستودع مُعدّ بطريقة مختلفة.

## متى لا تستخدمه

- المؤسسة صغيرة بما يكفي أن صفحة ويكي مشتركة وبضع محادثات تبقي الجميع متوافقين. فبرنامج مسار ذهبي كامل عبء إلى أن يؤلم التشظي.
- لن يصونه أحد. فالقالب غير المصان أسوأ من لا شيء، لأنه ينشر إصدارات وأنماطًا قديمة إلى كل خدمة جديدة.
- العمل متنوع حقًا، دون شكل مشترك عبر الفرق (مختبر أبحاث، أو محفظة استحواذات غير مترابطة).
- تنوي جعل المسار إلزاميًا. فأنت حينئذ تصمم معيارًا، وينبغي أن تكون صادقًا في ذلك، بما فيه عملية استثناءات.
- سيرمّز «المسار» تفضيلات فريق واحد بدلًا من احتياجات مستخدميه. تحدث إلى المستخدمين أولًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| بداية سريعة: خدمة جاهزة للإنتاج في دقائق بدلًا من أسابيع | يتطلب فريقًا ممولًا لبناء المسار وصيانته |
| الاتساق يجعل الترقيع الأمني، والترقيات، والعمليات أرخص | تُنسخ القوالب مرة واحدة؛ وتنجرف الخدمات ما لم تُدفع الترقيات |
| يحافظ على الاستقلالية؛ ويجوز للفرق مغادرة المسار | الخدمات خارج المسار ما زالت موجودة وما زالت تحتاج رعاية |
| يصبح الإعداد الأولي والتنقل بين الفرق أسهل | المسار الذي يتأخر عن احتياجات الفرق يطردها |
| يرمّز الممارسات الجيدة (قابلية الرصد، والأمان، والملكية) افتراضيًا | خطر أن يصبح المسار إلزامًا متنكرًا أو مطرقة ذهبية |

التوتر المحوري بين التوحيد والاستقلالية. توحيد أقل من اللازم، وتدفع المؤسسة كلفة التشظي في كل مكان. وتوحيد أكثر من اللازم، مفروض بالقواعد، وتدفع ثمنه التفافات، واستياءً، وملاءمة ضعيفة. ويحل المسار الذهبي التوتر بالحوافز: يجعل الخيار القياسي أرخص بوضوح، ثم يقيس التبني إشارةً على جودة المسار. وإن كانت الفرق تغادر المسار، فالاستجابة الصحيحة تحسين المسار، لا حظر المغادرة.

## ملاحظات التنفيذ

- **عامل المسار منتجًا.** قابل المستخدمين، وقِس الوقت حتى النشر الأول، وانشر خارطة طريق. وينبغي أن يتصرف [فريق المنصة](../فريق-المنصة/) الذي يملكه كفريق منتج.
- **ابدأ بمسار واحد.** اختر أشيع أنواع البرمجيات واجعل مسارها ممتازًا قبل إضافة المزيد.
- **عالج الانجراف.** توليد الهياكل نسخ لمرة واحدة. ادفع الترقيات طلباتِ سحب مؤتمتة، واحفظ المنطق المشترك في مكتبات مُدارة الإصدارات مثل [هيكل الخدمات المصغرة](../هيكل-الخدمات-المصغرة/)، وشغّل فحوص المطابقة.
- **كن صريحًا بشأن الحدود.** اسرد ما لا يغطيه كل مسار ومن يُتحدث إليه بدلًا من ذلك.
- **اجعل المغادرة متعمدة، لا عقابية.** ملاحظة قصيرة في الفهرس تشرح لماذا خدمة ما خارج المسار تكفي. واجمع تلك الأسباب.
- **اقبل المساهمات.** أدر القوالب مشروعَ [مصدر داخلي](../المصدر-الداخلي/)، حتى تستطيع الفرق التي تحتاج تغييرًا صغيرًا اقتراحه بدلًا من التفرع.
- **قِس النتائج.** الوقت من «مستودع جديد» إلى «أول نشر في الإنتاج»، وحصة الخدمات على أحدث نسخة، ونتائج الاستبيانات تخبرك هل ينجح المسار.

## استخدامات معروفة

- وصفت Spotify مساراتها الذهبية عام 2020، مع دروس تعليمية للعمل الخلفي، والويب، والبيانات، وتعلم الآلة، وفتحت مصدر Backstage، بوابة مطوريها، التي تنفّذ ميزة Software Templates فيها توليد الهياكل.
- استخدم مهندسو Netflix طويلًا مصطلح «paved road» للأدوات والممارسات المدعومة جيدًا التي توفرها فرقهم المركزية، مع حرية الفرق في الخروج عن الطريق.
- تستخدم مؤسسات كثيرة Backstage، الذي صار الآن مشروعًا لدى Cloud Native Computing Foundation، بوابةً وفهرسًا لمساراتها الذهبية.
- تصف الورقة البيضاء لمنصات CNCF المسارات الذهبية والقوالب قدراتٍ نموذجية للمنصة الداخلية.

## أنماط ذات صلة

- [فريق المنصة](../فريق-المنصة/): نوع الفريق الذي يبني المسارات الذهبية ويصونها عادةً.
- [قالب الخدمة](../قالب-الخدمة/): المستودع الابتدائي الذي يولّده المسار الذهبي؛ ويضيف المسار الدروس، والدعم، والترقيات حوله.
- [هيكل الخدمات المصغرة](../هيكل-الخدمات-المصغرة/): مكتبة مشتركة تبقي الاهتمامات العابرة قابلة للترقية بعد توليد الهياكل.
- [العرف بدلًا من التهيئة](../العرف-بدلًا-من-التهيئة/): المبدأ الذي يجعل الخدمات على المسار متشابهة.
- [المطرقة الذهبية](../المطرقة-الذهبية/): النمط المضاد الذي يجب أن يتجنبه المسار الذهبي بالبقاء اختياريًا ومحدد النطاق.
- [الفريق التمكيني](../الفريق-التمكيني/): يساعد الفرق المتوافقة مع التدفق على تبني المسار وتعلم ممارساته.
- [خط أنابيب النشر](../خط-أنابيب-النشر/): مكوّن جوهري توصله معظم المسارات الذهبية مسبقًا.
- [المصدر الداخلي](../المصدر-الداخلي/): يتيح للمستخدمين المساهمة بتحسينات في قوالب المسار.

## المراجع وقراءات إضافية

- Gary Niemen، «How We Use Golden Paths to Solve Fragmentation in Our Software Ecosystem»، Spotify Engineering، 2020. <https://engineering.atspotify.com/2020/08/how-we-use-golden-paths-to-solve-fragmentation-in-our-software-ecosystem>
- توثيق Backstage، «Software Templates». <https://backstage.io/docs/features/software-templates/>
- Matthew Skelton وManuel Pais، *Team Topologies: Organizing Business and Technology Teams for Fast Flow*، IT Revolution، 2019. <https://teamtopologies.com/book>
- CNCF TAG App Delivery، «CNCF Platforms White Paper». <https://tag-app-delivery.cncf.io/whitepapers/platforms/>
- Evan Bottcher، «What I Talk About When I Talk About Platforms»، martinfowler.com، 2018. <https://martinfowler.com/articles/talk-about-platforms.html>
- Chris Richardson، *Microservices Patterns*، Manning، 2018. يغطي نمطي Service Template وMicroservice Chassis.
- Wikipedia، «Platform engineering». <https://en.wikipedia.org/wiki/Platform_engineering>
