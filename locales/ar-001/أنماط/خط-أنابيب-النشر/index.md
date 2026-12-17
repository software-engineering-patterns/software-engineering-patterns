---
title: خط أنابيب النشر
slug: خط-أنابيب-النشر
category: devops
kind: pattern
summary: مسار آلي على مراحل من الإيداع إلى الإنتاج يبني أثرًا مرة واحدة ويُخضعه لفحوص متزايدة الكلفة، رافضًا إياه عند أول إخفاق.
aliases:
  - خط أنابيب النشر
  - خط البناء
  - خط CI/CD
  - خط الإصدار
  - Deployment Pipeline
  - Build Pipeline
  - CI/CD Pipeline
  - Release Pipeline
tags:
  - devops
  - automation
  - release-engineering
  - testing
related:
  - التكامل-المستمر
  - التسليم-المستمر
  - النشر-المستمر
  - ابنِ-مرة-انشر-مرات
  - هرم-الاختبار
  - اختبار-الدخان
  - البنية-التحتية-كشيفرة
  - gitops
---
# خط أنابيب النشر

## ملخص

خط النشر التجسيد الآلي لعمليتك في نقل البرنامج من التحكم بالإصدارات إلى الإنتاج. يطلق كل إيداع بناءً ينتج أثرًا واحدًا ثابتًا، ينتقل بعدها عبر تسلسل مراحل (اختبارات وحدات سريعة، ثم اختبارات قبول، ثم فحوص أداء وأمان، ثم نشر إلى البيئات) كل مرحلة فيها أكلف وأشبه بالإنتاج من سابقتها. ويُرفض المرشح الذي يفشل في أي مرحلة؛ ويثبت الذي يجتازها كلها أنه قابل للإصدار.

## أسماء أخرى

خط البناء (Build Pipeline)، وخط CI/CD، وخط الإصدار (Release Pipeline). يستخدم Humble وFarley «خط النشر»؛ وتقول أدوات كثيرة «خط» لأي تسلسل من مهام البناء، بما فيها تلك التي تتوقف قبل الإنتاج بكثير. انظر أيضًا [CI/CD](https://en.wikipedia.org/wiki/CI/CD).

## الغرض

إعطاء كل تغيير تغذية راجعة سريعة جديرة بالثقة عن صلاحيته للإصدار، وجعل الطريق إلى الإنتاج مرئيًا وقابلًا للتكرار، وضمان أن ما يصل إلى الإنتاج هو بالضبط الأثر الذي اختُبر.

## المشكلة

خذ خدمة مخزون بمجموعة اختبارات وحدات جيدة وخادم CI يشغّلها مع كل دفع. ما وراء ذلك، تصبح الأمور غامضة. تجري اختبارات القبول ليلًا مقابل بيئة مشتركة، وحين تفشل لا أحد يعرف أي إيداعات اليوم الثلاثين سببها. وتجري مجموعة الأداء «قبل الإصدارات الكبيرة». وتحصل كل بيئة على بنائها الخاص من فرع الإصدار، بإعدادات خاصة بالبيئة مترجمة داخله، فلم يُختبر الثنائي في الإنتاج فعلًا في أي مكان. والنشر إلى التجهيز سكربت على حاسوب أحدهم المحمول؛ والنشر إلى الإنتاج سكربت مختلف تملكه العمليات.

اسأل الفريق سؤالًا بسيطًا، «هل يستطيع الإيداع `a41c9e2` الذهاب إلى الإنتاج؟»، ولن يستطيع أحد الإجابة دون عصر من التنقيب. أي الاختبارات جرت عليه؟ أي بيئة فيها؟ هل كان الثنائي نفسه؟ العملية موجودة، لكن فقط معرفةً قبلية ومهامّ متناثرة، فلا تستطيع إعطاء حكم واضح.

## السياق والقوى المؤثرة

- **تتجاذب التغذية الراجعة السريعة والشاملة في اتجاهين متعاكسين.** يحتاج المطورون إجابة في دقائق؛ وتحتاج الثقة الحقيقية اختبارات تستغرق أطول بكثير.
- **يجب أن يكون الشيء المختبر هو الشيء المشحون.** قد تغير إعادة البناء لكل بيئة الاعتماديات، أو أعلام المترجم، أو الإعدادات، ما يبطل نتائج الاختبار الأبكر.
- **تختلف البيئات في الكلفة.** البيئات الشبيهة بالإنتاج مكلفة ونادرة؛ ولا تستطيع تمرير كل إيداع عبرها كلها بالتوازي.
- **الوضوح مهم.** يحتاج المطورون، والمختبرون، والعمليات، والمديرون كلهم رؤية أين كل تغيير ولماذا توقف.
- **لا تزال للخطوات اليدوية مكانة.** يشمل الاختبار الاستكشافي، وقبول المستخدم، وبعض الموافقات أشخاصًا.
- **الخطوط برمجيات أيضًا.** تحتاج إصدارات، ومراجعة، وصيانة، وإلا تتعفن مثل أي كود آخر.

## الحل

نمذج الطريق إلى الإنتاج تسلسلًا صريحًا من المراحل الآلية، يطلقه كل إيداع، ويعمل على أثر واحد مبني في البداية.

1. **مرحلة الإيداع.** ترجم، وشغّل اختبارات الوحدات السريعة والتحليل الساكن، وابنِ الأثر القابل للنشر. هذا بناء [التكامل المستمر](../التكامل-المستمر/). وينبغي أن ينتهي في دقائق، لأن المطورين ينتظرونه.
2. **مستودع الآثار.** خزّن الأثر بإصدار فريد وبصمة محتوى. تجلب كل مرحلة لاحقة هذا الأثر؛ ولا يُعاد بناء شيء ([ابنِ مرة، انشر مرات](../ابنِ-مرة-انشر-مرات/)).
3. **مرحلة القبول الآلية.** انشر الأثر إلى بيئة اختبار شبيهة بالإنتاج، باستخدام آلية نشر الإنتاج، وشغّل اختبارات من طرف إلى طرف و[اختبارات القبول](https://en.wikipedia.org/wiki/Acceptance_testing).
4. **مراحل آلية أخرى** حسب الحاجة: السعة والأداء، والفحص الأمني، والتوافق. ويمكن أن تجري هذه بالتوازي بعضها مع بعض.
5. **مراحل يدوية** حيث تضيف قيمة: الاختبار الاستكشافي أو قبول المستخدم على مرشح اجتاز أصلًا الفحوص الآلية، يسحبه المختبرون حين يكونون جاهزين.
6. **مرحلة الإصدار.** انشر الأثر المثبت إلى الإنتاج، متبوعًا بـ[اختبار الدخان](../اختبار-الدخان/). في [التسليم المستمر](../التسليم-المستمر/) هذا زر؛ وفي [النشر المستمر](../النشر-المستمر/) آلي.

قاعدتان تمسكان البنية معًا. أولًا، يوقف الإخفاق في أي مرحلة ذلك المرشح، ويُجرّب إيداع أحدث بدلًا منه. ثانيًا، لا تقبل كل مرحلة إلا المرشحات التي اجتازت كل مرحلة أبكر، فتتراكم الثقة مع تحرك المرشح يمينًا.

المشاركون:

- **التحكم بالإصدارات**: المُطلِق ومصدر الحقيقة، بما في ذلك تعريف الخط نفسه.
- **المراحل**: وحدات تحقق، مرتبة من الأرخص والأسرع إلى الأكلف والأشبه بالإنتاج.
- **مستودع الآثار**: يخزن آثارًا ثابتة بإصدارات.
- **البيئات**: معرّفة بـ[البنية التحتية كشيفرة](../البنية-التحتية-كشيفرة/) حتى يمكن إنشاؤها ومقارنتها بموثوقية.
- **سجل الخط**: الأدلة على أي مرشح اجتاز أي مرحلة، مرئية للجميع.

## البنية

```mermaid
flowchart LR
    VCS[Commit] --> Commit[Commit stage: compile, unit tests, build artifact]
    Commit --> Repo[(Artifact repository)]
    Repo --> Accept[Acceptance stage]
    Accept --> Perf[Performance stage]
    Accept --> Sec[Security stage]
    Perf --> UAT[Manual exploratory testing]
    Sec --> UAT
    UAT --> Prod[Production deploy and smoke test]
    Commit -.->|fail| Reject[Candidate rejected]
    Accept -.->|fail| Reject
    Perf -.->|fail| Reject
    Sec -.->|fail| Reject
```

بالقراءة من اليسار إلى اليمين، تكلّف كل مرحلة أكثر وتخبرك أكثر. تستبعد مرحلة الإيداع معظم التغييرات السيئة برخص، ولهذا تحكم كل شيء آخر ولهذا يضع [هرم الاختبار](../هرم-الاختبار/) معظم الاختبارات هناك. وتجري المراحل اللاحقة أقل تكرارًا، أحيانًا على أحدث مرشح فقط، متخطية الوسيطة. وتجري المراحل التي لا يعتمد بعضها على بعض بالتوازي، فكثيرًا ما يكون الخط [رسمًا بيانيًا موجهًا لا دوريًا](https://en.wikipedia.org/wiki/Directed_acyclic_graph) لا خطًا مستقيمًا. وتقرأ كل مرحلة الأثر نفسه من المستودع.

## مثال

تعبّر معظم الفرق عن خطها بصيغة إعدادات أداة CI. والأفكار أسهل رؤية بـTypeScript عادي، وتكتب بعض الفرق خطوطها بهذه الطريقة فعلًا بأدوات خطوط قابلة للبرمجة. يعرّف هذا النموذج المراحل باعتمادياتها، ويبني الأثر مرة في مرحلة الإيداع، ويمرر بصمته إلى كل مرحلة لاحقة، ويشغّل المراحل المستقلة بالتوازي، ويسجّل الأدلة لكل مرشح.

```typescript
// pipeline/pipeline.ts
export interface Artifact {
  version: string;
  digest: string; // content hash; identifies exactly what was tested
}

export interface StageContext {
  commitSha: string;
  artifact?: Artifact;
}

export interface Stage {
  name: string;
  needs: string[];
  run(ctx: StageContext): Promise<Partial<StageContext> | void>;
}

export interface StageRecord {
  stage: string;
  status: "passed" | "failed" | "skipped";
  durationMs: number;
  error?: string;
}

export async function runPipeline(stages: Stage[], commitSha: string): Promise<StageRecord[]> {
  const ctx: StageContext = { commitSha };
  const records = new Map<string, StageRecord>();
  const pending = new Set(stages.map((s) => s.name));

  while (pending.size > 0) {
    const ready = stages.filter(
      (s) => pending.has(s.name) && s.needs.every((n) => records.get(n)?.status === "passed"),
    );
    const blocked = stages.filter(
      (s) => pending.has(s.name) && s.needs.some((n) => records.has(n) && records.get(n)!.status !== "passed"),
    );

    for (const stage of blocked) {
      records.set(stage.name, { stage: stage.name, status: "skipped", durationMs: 0 });
      pending.delete(stage.name);
    }
    if (ready.length === 0) {
      if (blocked.length === 0) throw new Error("Pipeline has a cycle or an unknown dependency");
      continue;
    }

    // Independent stages run in parallel.
    await Promise.all(
      ready.map(async (stage) => {
        pending.delete(stage.name);
        const started = performance.now();
        try {
          const output = await stage.run({ ...ctx });
          if (output) Object.assign(ctx, output);
          records.set(stage.name, { stage: stage.name, status: "passed", durationMs: performance.now() - started });
        } catch (error) {
          records.set(stage.name, {
            stage: stage.name,
            status: "failed",
            durationMs: performance.now() - started,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }),
    );
  }
  return stages.map((s) => records.get(s.name)!);
}
```

هذا خط خدمة المخزون. مرحلة الإيداع الوحيدة التي تبني أي شيء. وتستخدم كل مرحلة أخرى `ctx.artifact`، وتمر النشرات عبر دالة `deploy` واحدة، فيُنشر الإنتاج بالضبط كما نُشر التجهيز.

```typescript
// pipeline/inventory-pipeline.ts
import { runPipeline, type Stage, type StageContext } from "./pipeline.js";
import { sh, buildImage, deploy, recordEvidence } from "./tasks.js";

function requireArtifact(ctx: StageContext) {
  if (!ctx.artifact) throw new Error("No artifact: the commit stage must run first");
  return ctx.artifact;
}

const stages: Stage[] = [
  {
    name: "commit",
    needs: [],
    async run(ctx) {
      await sh("npm ci && npx tsc --noEmit && npx vitest run --project unit");
      const artifact = await buildImage("inventory-api", ctx.commitSha); // the only build
      return { artifact };
    },
  },
  {
    name: "acceptance",
    needs: ["commit"],
    async run(ctx) {
      const artifact = requireArtifact(ctx);
      await deploy("acceptance", artifact);
      await sh("npx vitest run --project acceptance", { BASE_URL: "https://inventory.acceptance.internal" });
    },
  },
  {
    name: "performance",
    needs: ["acceptance"],
    async run(ctx) {
      await deploy("perf", requireArtifact(ctx));
      await sh("npx tsx perf/reserve-stock-load.ts --p99-budget-ms=250");
    },
  },
  {
    name: "security-scan",
    needs: ["commit"],
    async run(ctx) {
      await sh(`trivy image --exit-code 1 --severity HIGH,CRITICAL ${requireArtifact(ctx).digest}`);
    },
  },
  {
    name: "staging",
    needs: ["performance", "security-scan"],
    async run(ctx) {
      await deploy("staging", requireArtifact(ctx));
      await sh("npx vitest run --project smoke", { BASE_URL: "https://inventory.staging.internal" });
    },
  },
];

const commitSha = process.env.GIT_SHA!;
const records = await runPipeline(stages, commitSha);
await recordEvidence(commitSha, records); // what a release tool reads before deploying to production
console.table(records);
process.exitCode = records.every((r) => r.status === "passed") ? 0 : 1;
```

لاحظ أن الفحص الأمني لا يحتاج إلا مرحلة الإيداع، فيجري إلى جانب القبول والأداء. ويجيب سجل الأدلة سؤال قسم المشكلة مباشرة: لأي إيداع، تستطيع رؤية أي المراحل جرت، وأيها نجحت، وأي بصمة أثر اختبرت.

## متى تستخدمه

- تريد [التسليم المستمر](../التسليم-المستمر/) أو [النشر المستمر](../النشر-المستمر/)؛ الخط هو كيف يُنفذ أيٌّ منهما.
- تتضمن عملية إصدارك عدة أنواع من الاختبار وعدة بيئات، وتحتاج معرفة موقع كل تغيير بنظرة.
- تُتبعت حوادث إنتاج إلى «البناء في الإنتاج لم يكن البناء الذي اختبرناه».
- تحتاج عدة فرق أو أدوار (التطوير، والاختبار، والعمليات، والأمان) تعريفًا مشتركًا مرئيًا لـ«جاهز للإصدار».
- يتطلب الامتثال أدلة على ما اختُبر ووُوفق عليه قبل كل إصدار.

## متى لا تستخدمه

- المكتبات المنشورة إلى سجل حزم، حيث «الخط» بناء، وجولة اختبار، وخطوة نشر. يكفي سير عمل CI بسيط بمهمة إصدار؛ لا تخترع بيئات غير موجودة.
- النماذج الأولية المبكرة جدًا بلا مستخدمين، حيث بناء إيداع واحد كل التغذية الراجعة التي تحتاجها.
- بديلًا عن التغذية الراجعة السريعة. إضافة مراحل دون إبقاء مرحلة الإيداع قصيرة تحوّل الخط إلى طابور بطيء وتدفع المطورين عائدين إلى تجميع التغييرات.
- حين لا يمكن ترقية الأثر نفسه لأن قيمًا خاصة بالبيئة مترجمة داخله. أصلح ذلك أولًا بنقل الإعدادات خارج البناء ([التهيئة الخارجية](../التهيئة-الخارجية/))؛ وإلا يثبت الخط أقل مما يبدو.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تغذية راجعة سريعة من مرحلة الإيداع، وشاملة من المراحل اللاحقة | بناء الخط وصيانته عمل هندسي مستمر |
| ما يصل إلى الإنتاج هو بالضبط ما اختُبر | يحتاج بيئات شبيهة بالإنتاج، تكلّف مالًا |
| حالة كل تغيير وتاريخه مرئيان | تنشئ المراحل اللاحقة البطيئة أو المتقلبة طوابير وتآكل الثقة |
| يُتدرّب على النشر في كل بيئة قبل الإنتاج | قد تحبسك تعريفات الخطوط بصيغ خاصة بالأدوات لدى بائع |
| ينتج أثر تدقيق من الأدلة لكل إصدار | تغري الخطوط الطويلة الفرق بتخطي المراحل «هذه المرة فقط» |

التوتر المحوري بين سرعة التغذية الراجعة وعمق الثقة. ضع كل شيء في مرحلة واحدة فينتظر المطورون ساعة لكل إيداع؛ وضع القليل جدًا في الخط فلا يعني الأخضر إلا القليل. ويحسمه التصميم المرحلي بترتيب الفحوص من الرخيص إلى المكلف وبجعل المرحلة المبكرة السريعة ترفض معظم التغييرات السيئة. والعمل المستمر إبقاء كل مرحلة صادقة (لا اختبارات متقلبة، ولا فحوص متخطاة) وسريعة بما يكفي ليبقى الكل الطريق الأسهل إلى الإنتاج.

## ملاحظات التنفيذ

- **احتفظ بتعريف الخط في التحكم بالإصدارات** بجوار الكود الذي يبنيه، وراجع تغييراته مثل أي كود آخر.
- **افشل بسرعة، لكن أبلغ عن كل شيء.** أوقف ترقية المرشح الفاشل فورًا، مع الاستمرار في نشر السجلات وتقارير الاختبار حتى يسهل إيجاد السبب.
- **تلتقط المراحل اللاحقة أحدث مرشح.** إن استغرقت اختبارات القبول 30 دقيقة ووصلت خمسة إيداعات في الأثناء، اختبر الأحدث تاليًا بدلًا من وضع الخمسة في طابور.
- **انشر بالآلية نفسها في كل مكان.** إن استخدم الإنتاج سكربتًا مختلفًا، فلم يختبر الخط نشرك أبدًا.
- **عامل سرعة الخط مقياس منتج.** تتبّع زمن التسليم من الإيداع إلى الإنتاج ومدة كل مرحلة.
- **اجعله مرئيًا.** يمنع عرض مشترك لأي إيداع في أي مرحلة محادثات «هل نُشر بعد؟».
- **التنويعات.** في [GitOps](../gitops/)، تكتب مرحلة الإصدار إصدار الأثر الجديد إلى مستودع إعدادات، ويطبّقه وكيل في العنقود. فكرة الخط لا تتغير؛ تختلف آلية الخطوة الأخيرة فقط.

## استخدامات معروفة

- وصف Humble وFarley خط النشر بالتفصيل في *Continuous Delivery* (2010)، بانيين على ورقتهما الأبكر مع Chris Read، «The Deployment Production Line» (2006)، التي نمت من مشاريع ThoughtWorks.
- صُمم GoCD، المنشأ في ThoughtWorks، حول خطوط نشر بمراحل صريحة وترقية آثار.
- تعبّر Jenkins Pipeline، وخطوط GitLab CI/CD، وسير عمل GitHub Actions، وAzure Pipelines كلها عن المراحل والاعتماديات كودًا.
- ينمذج Spinnaker، المنشأ في Netflix، خطوط تسليم متعددة المراحل باستراتيجيات نشر مثل الكناري والأحمر والأسود (الأزرق والأخضر).

## أنماط ذات صلة

- [التكامل المستمر](../التكامل-المستمر/): مرحلة الإيداع في الخط.
- [التسليم المستمر](../التسليم-المستمر/): الانضباط الذي ينفذه الخط؛ والخط آليته المركزية.
- [النشر المستمر](../النشر-المستمر/): خط تجري مرحلة إصداره آليًا.
- [ابنِ مرة، انشر مرات](../ابنِ-مرة-انشر-مرات/): القاعدة بأن كل مرحلة تستخدم الأثر نفسه.
- [هرم الاختبار](../هرم-الاختبار/): يوجّه أي الاختبارات تذهب في أي مرحلة.
- [اختبار الدخان](../اختبار-الدخان/): الفحص السريع بعد كل مرحلة نشر.
- [البنية التحتية كشيفرة](../البنية-التحتية-كشيفرة/): يبقي بيئات الخط قابلة لإعادة الإنتاج.
- [GitOps](../gitops/): تنويع لمرحلة الإصدار يقوده مستودع إعدادات.

## المراجع وقراءات إضافية

- Jez Humble وDavid Farley، *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*، Addison-Wesley، 2010، الفصل 5، «Anatomy of the Deployment Pipeline». <https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Martin Fowler، «DeploymentPipeline»، martinfowler.com، 2013. <https://martinfowler.com/bliki/DeploymentPipeline.html>
- Jez Humble، «Patterns»، continuousdelivery.com. <https://continuousdelivery.com/implementing/patterns/>
- Dave Farley، *Continuous Delivery Pipelines: How to Build Better Software Faster*، نشر ذاتي، 2021.
- DORA، «Capabilities: Deployment automation». <https://dora.dev/capabilities/deployment-automation/>
- توثيق Jenkins، «Pipeline». <https://www.jenkins.io/doc/book/pipeline/>
- توثيق GitLab، «CI/CD pipelines». <https://docs.gitlab.com/ci/pipelines/>
- Betsy Beyer وChris Jones وJennifer Petoff وNiall Richard Murphy (محررون)، *Site Reliability Engineering*، O'Reilly، 2016، الفصل 8، «Release Engineering». <https://sre.google/sre-book/release-engineering/>
- Jez Humble وChris Read وDan North، «The Deployment Production Line»، Proceedings of the Agile 2006 Conference، IEEE، 2006.
- ويكيبيديا، «Continuous delivery» (تُحوّل مقالة «Deployment pipeline» إليها). <https://en.wikipedia.org/wiki/Continuous_delivery>
