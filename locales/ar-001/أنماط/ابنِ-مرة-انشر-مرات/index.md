---
title: ابنِ مرة، انشر مرات
slug: ابنِ-مرة-انشر-مرات
category: devops
kind: pattern
summary: ابنِ كل إصدار في أثر واحد ثابت مرة واحدة بالضبط، ثم رقِّ ذلك الأثر نفسه عبر كل بيئة، مقدّمًا فروق البيئات إعدادات وقت التشغيل.
aliases:
  - ابنِ مرة، انشر مرات
  - ابنِ ثنائياتك مرة واحدة فقط
  - ترقية الآثار
  - Build Once Deploy Many
  - Only Build Your Binaries Once
  - Artifact Promotion
tags:
  - devops
  - continuous-delivery
  - deployment
  - supply-chain
related:
  - خط-أنابيب-النشر
  - التسليم-المستمر
  - التهيئة-الخارجية
  - البنية-التحتية-غير-القابلة-للتغيير
  - gitops
  - الإصدار-الدلالي
  - الفشل-السريع
  - إدارة-الأسرار
---
# ابنِ مرة، انشر مرات

## ملخص

يعني «ابنِ مرة، وانشر مرارًا» ترجمة إيداع معين وتعبئته في أثر واحد، وتعريفه تعريفًا ثابتًا (ببصمة محتوى أو إصدار فريد)، ونشر ذلك الأثر بالضبط إلى الاختبار، والتجهيز، والإنتاج. لا شيء يُعاد بناؤه لكل بيئة. وكل ما يختلف بين البيئات، مثل عناوين قواعد البيانات أو إعدادات الميزات، يُقدّم وقت النشر أو وقت التشغيل، ولا يُخبز أبدًا في البناء.

## أسماء أخرى

«ابنِ ثنائياتك مرة واحدة فقط» (Only build your binaries once)، الاسم الذي يستخدمه Jez Humble وDavid Farley للممارسة في *Continuous Delivery*. وأيضًا ترقية الآثار (Artifact Promotion)، أو «رقِّ، لا تُعد البناء».

## الغرض

ضمان أن الأثر الجاري في الإنتاج هو بايتًا ببايت الأثر الذي اجتاز كل مرحلة اختبار سابقة، حتى تنطبق نتائج الاختبار فعلًا على ما تصدره.

## المشكلة

لدى فريق فوترة خط بثلاثة فروع: `develop`، و`release`، و`main`. يبني كل فرع صورة Docker خاصة به حين يتغير، موسومة باسم البيئة: `invoicing:staging`، و`invoicing:prod`. يضبط بناء التجهيز `NODE_ENV=staging` ويحزم ملف إعدادات للتجهيز؛ ويحزم بناء الإنتاج ملفًا للإنتاج.

يجتاز إصدار أسبوعًا من الاختبار في التجهيز. ويوم الإصدار، يدمج الفريق في `main`، ويجري بناء الإنتاج، وينجح النشر. وخلال ساعة، يفشل توليد PDF لكل عميل. ويُظهر التحقيق أنه بين بناء التجهيز وبناء الإنتاج، نشرت اعتمادية متعدية إصدارًا ثانويًا جديدًا بتغيير كاسر، والتقطه بناء الإنتاج لأن ملف القفل لم يُحترم في خطوة البناء تلك. ولم تُختبر الصورة في الإنتاج أبدًا. ولا ملف إعدادات الإنتاج، الذي احتوى خطأً إملائيًا في اسم طابور.

اختبر الفريق شيئًا وشحن آخر. كل إعادة بناء فرصة لمترجم، أو صورة أساس، أو حل اعتماديات، أو علم بناء مختلف ليغيّر المخرج، وكل بناء خاص ببيئة يخبز إعدادات لا تُمارس إلا في تلك البيئة.

## السياق والقوى المؤثرة

- **البناءات ليست قابلة لإعادة الإنتاج بموثوقية.** تغيّر إصدارات الاعتماديات العائمة، وتحديثات صور الأساس، والطوابع الزمنية، وفروق آلات البناء المخرجات. و[البناءات القابلة لإعادة الإنتاج](https://en.wikipedia.org/wiki/Reproducible_builds) ممكنة لكنها تأخذ جهدًا متعمدًا.
- **الاختبار دليل على أثر محدد.** لا يقول الاختبار الناجح شيئًا عن ثنائي مختلف بُني لاحقًا من الإيداع نفسه.
- **تختلف البيئات مشروعًا.** أسماء المضيفات، وبيانات الاعتماد، وإعدادات السعة، ونقاط نهاية الأطراف الثالثة ليست نفسها في التجهيز والإنتاج.
- **السرعة مهمة.** إعادة البناء لكل بيئة تهدر وقت الخط، أحيانًا دقائق كثيرة لكل مرحلة.
- **قابلية التتبع مطلوبة.** يحتاج المستجيبون للحوادث والمدققون الانتقال من عملية جارية إلى الإيداع والبناء بالضبط اللذين أنتجاها.
- **يجب ألا تكون الأسرار في الآثار.** كل ما يُخبز في صورة يقرؤه أي أحد يستطيع سحبها.

## الحل

قسّم عملية التسليم إلى ثلاث خطوات متمايزة، كما تسمّيها منهجية [Twelve-Factor App](https://12factor.net/build-release-run): البناء، والإصدار، والتشغيل. تحوّل خطوة البناء إيداعًا إلى أثر مرة واحدة. وتجمع خطوة الإصدار ذلك الأثر مع إعدادات بيئة. وتنفذ خطوة التشغيل الإصدار.

يحدث البناء في بداية [خط أنابيب النشر](../خط-أنابيب-النشر/)، مباشرة بعد فحوص [التكامل المستمر](../التكامل-المستمر/). ويُنشر الأثر إلى مستودع ويُعرّف تعريفًا ثابتًا: بصمة صورة حاوية مثل `sha256:3f1c...`، أو رقم إصدار يرفض المستودع الكتابة فوقه. وتسحب كل مرحلة لاحقة، من اختبارات التكامل إلى الإنتاج، ذلك المعرّف. والترقية بين المراحل تعني تسجيل أن الأثر اجتاز مرحلة والسماح للمرحلة التالية بنشره؛ ولا تعني أبدًا إعادة البناء.

يُكتب التطبيق ليقرأ القيم الخاصة بالبيئة عند البدء عبر [التهيئة الخارجية](../التهيئة-الخارجية/)، ويتحقق منها، ويرفض البدء إن كانت خاطئة. وتأتي الأسرار من مخزن أسرار وقت التشغيل.

المشاركون:

- **مرحلة البناء**: تترجم الأثر، وتعبئه، وتسمه مرة لكل إيداع.
- **مستودع الآثار**: يخزن الآثار تخزينًا ثابتًا؛ ومن الأمثلة سجلات الحاويات و[مديرو المستودعات الثنائية](https://en.wikipedia.org/wiki/Binary_repository_manager).
- **معرّف الأثر**: بصمة محتوى أو إصدار فريد، مسجّل مع إيداع المصدر وبيانات البناء الوصفية.
- **سجل الترقية**: دليل على أن أثرًا معينًا اجتاز مرحلة معينة، كثيرًا شهادة موقعة.
- **إعدادات البيئة**: قيم لكل بيئة تُقدّم وقت النشر أو التشغيل.
- **مراحل النشر**: تسحب كلٌّ منها الأثر نفسه بالمعرّف وتجمعه مع إعداداتها الخاصة.

## البنية

```mermaid
flowchart LR
    Commit[Commit abc123] --> Build[Build once]
    Build --> Repo[(Artifact repository: digest sha256:3f1c)]
    Repo --> Test[Test env]
    Repo --> Stage[Staging]
    Repo --> Prod[Production]
    CfgT[Test config] --> Test
    CfgS[Staging config] --> Stage
    CfgP[Production config and secrets] --> Prod
    Test -->|attest: passed| Repo
    Stage -->|attest: passed| Repo
```

ينتج إيداع واحد أثرًا واحدًا. وتسحب كل بيئة البصمة نفسها وتقدّم إعداداتها الخاصة. وتسجّل كل مرحلة تنجح شهادة مقابل البصمة، وتفحص المرحلة التالية تلك الشهادات قبل النشر. فيجري الإنتاج إذن بالضبط البايتات التي تحقق منها الاختبار والتجهيز، مجتمعة مع إعدادات هي الفرق الوحيد المقصود.

## مثال

قطعتان من TypeScript تجعلان هذا يعمل. أولًا، يحمّل التطبيق كل الإعدادات الخاصة بالبيئة عند البدء ويفشل سريعًا إن كان أي شيء مفقودًا أو مشوّهًا، فيُلتقط خطأ الإعدادات حين يبدأ الإصدار بدلًا من حين تُولّد أول فاتورة.

```typescript
export interface InvoicingConfig {
  environment: "test" | "staging" | "production";
  databaseUrl: URL;
  invoiceQueueName: string;
  pdfServiceUrl: URL;
  maxInvoiceLines: number;
}

export class ConfigError extends Error {
  constructor(problems: string[]) {
    super(`Invalid configuration:\n  - ${problems.join("\n  - ")}`);
    this.name = "ConfigError";
  }
}

export function loadConfig(env: Record<string, string | undefined>): InvoicingConfig {
  const problems: string[] = [];

  const required = (key: string): string => {
    const value = env[key]?.trim();
    if (!value) problems.push(`${key} is required`);
    return value ?? "";
  };
  const url = (key: string): URL => {
    const raw = required(key);
    try {
      return new URL(raw);
    } catch {
      if (raw) problems.push(`${key} is not a valid URL`);
      return new URL("http://invalid.local");
    }
  };

  const environment = required("APP_ENV");
  if (environment && !["test", "staging", "production"].includes(environment)) {
    problems.push(`APP_ENV must be test, staging, or production, got "${environment}"`);
  }

  const maxLines = Number(env["MAX_INVOICE_LINES"] ?? "500");
  if (!Number.isInteger(maxLines) || maxLines <= 0) problems.push("MAX_INVOICE_LINES must be a positive integer");

  const config: InvoicingConfig = {
    environment: environment as InvoicingConfig["environment"],
    databaseUrl: url("DATABASE_URL"),
    invoiceQueueName: required("INVOICE_QUEUE_NAME"),
    pdfServiceUrl: url("PDF_SERVICE_URL"),
    maxInvoiceLines: maxLines,
  };

  if (problems.length > 0) throw new ConfigError(problems);
  return config;
}

// At startup: the same image reads different values in each environment.
const config = loadConfig(process.env);
console.info(JSON.stringify({ event: "startup", environment: config.environment, build: process.env.BUILD_DIGEST }));
```

ثانيًا، تنشر خطوة الترقية في الخط بالبصمة وترفض أي أثر لم يجتز المراحل السابقة. ليس لها خطوة بناء إطلاقًا.

```typescript
export type Stage = "test" | "staging" | "production";

const prerequisites: Record<Stage, Stage[]> = {
  test: [],
  staging: ["test"],
  production: ["test", "staging"],
};

export interface Attestation {
  digest: string;
  stage: Stage;
  passed: boolean;
  pipelineRunId: string;
}

export interface ArtifactRepository {
  exists(image: string, digest: string): Promise<boolean>;
  attestations(digest: string): Promise<Attestation[]>;
  attest(attestation: Attestation): Promise<void>;
}

export interface Deployer {
  deploy(stage: Stage, imageRef: string): Promise<void>;
  smokeTest(stage: Stage): Promise<boolean>;
}

export async function promote(
  image: string,
  digest: string,
  target: Stage,
  runId: string,
  repo: ArtifactRepository,
  deployer: Deployer,
): Promise<void> {
  if (!/^sha256:[0-9a-f]{64}$/.test(digest)) {
    throw new Error(`Refusing mutable reference "${digest}"; promote by content digest`);
  }
  if (!(await repo.exists(image, digest))) throw new Error(`${image}@${digest} is not in the repository`);

  const passed = new Set((await repo.attestations(digest)).filter((a) => a.passed).map((a) => a.stage));
  const missing = prerequisites[target].filter((s) => !passed.has(s));
  if (missing.length > 0) {
    throw new Error(`${digest} has not passed: ${missing.join(", ")}`);
  }

  await deployer.deploy(target, `${image}@${digest}`);
  const healthy = await deployer.smokeTest(target);
  await repo.attest({ digest, stage: target, passed: healthy, pipelineRunId: runId });
  if (!healthy) throw new Error(`Smoke tests failed in ${target} for ${digest}`);
}

// Pipeline usage: the digest came from the single build stage earlier in this run.
await promote(
  "registry.example.com/invoicing",
  "sha256:3f1c9a0e7b6d5c4f3a2b1c0d9e8f7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c2d1e0f",
  "production",
  "run-8812",
  artifactRepo,
  kubernetesDeployer,
);

declare const artifactRepo: ArtifactRepository;
declare const kubernetesDeployer: Deployer;
```

مع هذا، لا يمكن أن يحدث إخفاق يوم الإصدار في المشكلة. يستخدم نشر الإنتاج البصمة التي اجتازت التجهيز، فالاعتمادية هي التي اختُبرت. والخطأ الإملائي في اسم الطابور في الإعدادات، ويبلّغ عنه المحمّل سريع الإخفاق لحظة بدء الإصدار الجديد، عادةً أثناء [النشر المتدحرج](../النشر-المتدحرج/) أو [إصدار الكناري](../إصدار-الكناري/) يتوقف قبل أن يتأثر أي عميل.

## متى تستخدمه

- لديك أكثر من بيئة بين إيداع والإنتاج، ونتائج الاختبار في البيئات السابقة يُقصد بها تبرير الإصدار.
- بناءاتك ليست قابلة لإعادة الإنتاج بالكامل، وهذا هو الحال تقريبًا دائمًا ما لم تستثمر فيه بكثافة.
- تحتاج قابلية تتبع من أثر جارٍ عودةً إلى إيداعه، وبنائه، وأدلة اختباره.
- الخطوط بطيئة وإعادة البناء لكل مرحلة تهدر الوقت.
- تتبنى [التسليم المستمر](../التسليم-المستمر/)، حيث ينبغي أن يكون كل إيداع مرشح إصدار.

## متى لا تستخدمه

- حين تحتاج المنصات المستهدفة فعلًا ثنائيات مختلفة (مثلًا، بناءات منفصلة لمعماريات معالجات أو أنظمة تشغيل مختلفة). ابنِ مرة لكل هدف، ثم رقِّ كلًّا من تلك الآثار.
- لإصدارات متاجر تطبيقات الجوال حيث يعيد المتجر توقيع البناء أو تعبئته؛ طبّق المبدأ حتى التقديم إلى المتجر واقبل خطوة المتجر.
- حين يجب حقًا ترجمة الإعدادات داخله، مثل بعض البرامج الثابتة المدمجة. فضّل بناءً واحدًا بقسم إعدادات إن سمح العتاد؛ وإلا اختبر كل متغير وحده.
- إن كان السلوك الخاص بالبيئة منفذًا فروع `if (env === "production")` مبعثرة عبر الكود. أصلح ذلك أولًا؛ وإلا يتصرف الأثر نفسه بشكل مختلف بطرق لم ترها الاختبارات أبدًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يجري الإنتاج بالضبط ما اختُبر | يتطلب انضباطًا لإبقاء الإعدادات خارج البناءات |
| خطوط أسرع: بناء واحد، ونشرات كثيرة | يجب أن تحمّل التطبيقات الإعدادات وتتحقق منها وقت التشغيل |
| قابلية تتبع واضحة من البصمة إلى الإيداع والأدلة | تحتاج مستودعات الآثار سياسات احتفاظ وتحكمًا بالوصول |
| التراجع إعادة نشر بصمة سابقة معروفة | تحتاج حزم الواجهة الأمامية التي تضمّن قيم البيئة عملًا إضافيًا |
| يمكّن التوقيع وشهادات سلسلة التوريد | تصبح الإعدادات نفسها شيئًا جديدًا للاختبار والإصدار |

التوتر المحوري بين الراحة وقت البناء والثقة وقت الإصدار. خبز الإعدادات في البناء مريح: ملف واحد، ومكان واحد، بلا تحميل وقت التشغيل. لكنه يعني أن كل بيئة تحصل على أثر مختلف، وتتوقف أدلة الاختبار عن الانتقال. وينقل «ابنِ مرة، وانشر مرارًا» فروق البيئات إلى حافة النظام، حيث تكون صريحة وصغيرة. والكلفة قليل من السباكة الإضافية وقت التشغيل؛ والمكسب أن «اجتاز التجهيز» تعني أخيرًا شيئًا عن الإنتاج.

## ملاحظات التنفيذ

- **رقِّ بالبصمة، لا بالوسم.** الوسوم مثل `latest` أو `staging` مؤشرات قابلة للتغيير. سجّل بصمات المحتوى وانشرها؛ واستخدم الوسوم فقط تسميات ودودة للبشر.
- **اجعل المستودع ثابتًا.** اضبط السجل أو مستودع الحزم لرفض الكتابة فوق إصدار قائم.
- **سجّل بيانات البناء الوصفية.** ضمّن أو أرفق SHA الإيداع، ووقت البناء، ومعرّف جولة الخط. واكشفها عبر نقطة نهاية إصدار والسجلات.
- **وقّع واشهد.** تدعك أطر سلسلة التوريد مثل SLSA (Supply-chain Levels for Software Artifacts) وأدوات مثل Sigstore توقّع الآثار وتسجّل أصلها، حتى تستطيع النشرات التحقق من أين أتى الأثر.
- **عالج بناءات الواجهة الأمامية.** كثيرًا ما تضمّن تطبيقات الصفحة الواحدة قيم البيئة وقت البناء. بدلًا من ذلك، قدّم ملف إعدادات صغيرًا وقت التشغيل أو احقن القيم في HTML وقت النشر.
- **أصدر الإعدادات منفصلة.** تغييرات الإعدادات تغييرات أيضًا. احتفظ بها في التحكم بالإصدارات، وراجعها، وانشرها عبر المراحل نفسها، كثيرًا مع [GitOps](../gitops/).
- **أبقِ الأسرار خارجًا.** حمّلها وقت التشغيل من مخزن أسرار؛ انظر [إدارة الأسرار](../إدارة-الأسرار/).
- **العلاقة بالبنية التحتية الثابتة.** تطبّق [البنية التحتية غير القابلة للتغيير](../البنية-التحتية-غير-القابلة-للتغيير/) القاعدة نفسها على صور الخوادم كاملة: ابنِ مرة، واختبر، واستبدل بدلًا من التعديل. ويتعلق «ابنِ مرة، وانشر مرارًا» بأثر التطبيق ورحلته عبر البيئات.
- **أرقام الإصدارات للبشر.** ينقل [الإصدار الدلالي](../الإصدار-الدلالي/) التوافق، لكن البصمة هي ما يضمن الهوية.

## استخدامات معروفة

- تعنون سجلات الحاويات مثل Docker Hub، وAmazon ECR، وAzure Container Registry الصور ببصمة المحتوى وتدعم إعدادات ثبات الوسوم.
- يدعم مديرو المستودعات الثنائية مثل JFrog Artifactory وSonatype Nexus ترقية الآثار بين المستودعات دون إعادة بناء.
- تستطيع نشرات Kubernetes الإشارة إلى الصور بالبصمة (`image@sha256:...`)، فيثبّت البيان البايتات بالضبط.
- يعرّف إطار SLSA متطلبات أصل تجعل الآثار المرقّاة قابلة للتحقق.

## أنماط ذات صلة

- [خط أنابيب النشر](../خط-أنابيب-النشر/): الخط الذي تبني مرحلته الأولى الأثر وترقّيه مراحله اللاحقة.
- [التسليم المستمر](../التسليم-المستمر/): يعتمد على هذه الممارسة حتى يُختبر كل مرشح كما يُصدر.
- [التهيئة الخارجية](../التهيئة-الخارجية/): الممكّن على جانب التطبيق الذي يبقي قيم البيئة خارج الأثر.
- [البنية التحتية غير القابلة للتغيير](../البنية-التحتية-غير-القابلة-للتغيير/): انضباط البناء مرة نفسه مطبقًا على صور الخوادم.
- [GitOps](../gitops/): الترقية بطلب سحب تنقل بصمة من إعلان بيئة إلى التالية.
- [الفشل السريع](../الفشل-السريع/): تحقق من الإعدادات عند البدء حتى تظهر الأخطاء عند النشر.
- [الإصدار الدلالي](../الإصدار-الدلالي/): إصدارات مقروءة للبشر فوق معرّفات ثابتة.
- [إدارة الأسرار](../إدارة-الأسرار/): من أين تأتي بيانات الاعتماد بدلًا من الأثر.

## المراجع وقراءات إضافية

- Jez Humble وDavid Farley، *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*، Addison-Wesley، 2010. يصف الفصل 5، «Anatomy of the Deployment Pipeline»، ممارسة «Only Build Your Binaries Once». <https://martinfowler.com/books/continuousDelivery.html>
- Adam Wiggins، *The Twelve-Factor App*، «V. Build, release, run». <https://12factor.net/build-release-run>
- Adam Wiggins، *The Twelve-Factor App*، «III. Config». <https://12factor.net/config>
- Jez Humble، continuousdelivery.com. <https://continuousdelivery.com/>
- Nicole Forsgren وJez Humble وGene Kim، *Accelerate: The Science of Lean Software and DevOps*، IT Revolution، 2018. <https://itrevolution.com/product/accelerate/>
- SLSA، مواصفة «Supply-chain Levels for Software Artifacts». <https://slsa.dev/spec/v1.0/>
- توثيق Sigstore. <https://docs.sigstore.dev/>
- Kief Morris، «ImmutableServer»، martinfowler.com، 2013. <https://martinfowler.com/bliki/ImmutableServer.html>
