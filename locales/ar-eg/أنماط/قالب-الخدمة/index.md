---
title: قالب الخدمة
slug: قالب-الخدمة
category: microservices
kind: pattern
summary: ابدأ كل خدمة جديدة بنسخ هيكل مشروع عامل ومصون يحوي أصلًا إعداد البناء، والنشر، والتشغيل الذي تتوقعه منظمتك.
aliases:
  - قالب الخدمة
  - سقالة الخدمة
  - قالب المشروع
  - قالب البداية
  - Service Template
  - Service Scaffold
  - Project Template
  - Starter Template
tags:
  - microservices
  - scaffolding
  - developer-experience
  - platform-engineering
related:
  - هيكل-الخدمات-المصغرة
  - المسار-الذهبي
  - العرف-بدلًا-من-التهيئة
  - التهيئة-الخارجية
  - مراقبة-نقطة-نهاية-الصحة
  - معمارية-الخدمات-المصغرة
  - خدمة-لكل-فريق
---
# قالب الخدمة

## ملخص

قالب الخدمة مشروع مثال قابل للتشغيل تنسخه لإنشاء خدمة جديدة. ويتضمن أصلًا تخطيط المجلدات، ونصوص البناء، وإعداد الاختبارات، وتعريف الحاوية، وخط النشر، واعتمادية على [هيكل الخدمات المصغرة](../هيكل-الخدمات-المصغرة/)، فتُبنى الخدمة الجديدة، وتجتاز خط إنتاجها، وتُنشر في اليوم الأول. وتستبدل منطق العمل النموذجي بمنطقك وتحتفظ بكل ما عداه.

## أسماء أخرى

سقالة الخدمة (Service Scaffold)، وقالب المشروع (Project Template)، وقالب البداية (Starter Template). وكثيرًا ما تقدم بوابات المطورين الداخلية القوالب نقطةَ دخول إلى «مسار ذهبي».

## الغرض

إزالة أيام عمل الإعداد التي تسبق أول سطر من منطق العمل في خدمة جديدة، وجعل كل خدمة جديدة تبدأ متسقة مع المعايير الحالية للمنظمة.

## المشكلة

يحتاج فريق في شركة لوجستيات خدمة تسعير مسارات جديدة. وقبل أن يستطيعوا كتابة أي شيفرة تسعير، على أحد ما إنشاء مستودع، واختيار تخطيط مجلدات، وتهيئة مترجم TypeScript والمدقق، وإعداد اختبارات الوحدة والعقود، وكتابة Dockerfile، وإنشاء خط CI، وتسجيل الخدمة في نظام النشر، وإضافة لوحات معلومات وتنبيهات، وتوصيل التسجيل، والمقاييس، وفحوص الصحة.

ينسخ المهندس الذي يفعل هذا عادةً أحدث خدمة عمل عليها. ولتلك الخدمة صورة أساس قديمة، وقاعدة تدقيق عطّلها الجميع، ومنفذ مثبت في الشيفرة، وتجربة نصف مزالة لمشغّل اختبارات مختلف. وتُنسخ تلك الغرائب أيضًا. وبعد شهر، تخفق الخدمة الجديدة في فحص أمني بسبب صورة الأساس ولا تنطلق تنبيهاتها لأن أسماء المقاييس تختلف عن لوحات المعلومات.

النسخ هو الحدس الصحيح. ونسخ خدمة اعتباطية هو المشكلة. فليس لدى المنظمة مكان واحد يقول «هكذا تبدو الخدمة الجديدة الصحيحة اليوم».

## السياق والقوى المؤثرة

- **عمل الإعداد كبير ومتكرر.** معظمه هو نفسه لكل خدمة بلغة وبيئة تشغيل معينتين.
- **المعايير تتغير.** تتحرك صور الأساس، وخطوات CI، وقواعد التدقيق مع الزمن، وينبغي أن تبدأ الخدمات الجديدة على أحدث إصدار.
- **تحتاج الفرق مجالًا للتباعد.** حين توجد خدمة، يملكها فريقها وقد يغيّر أي شيء.
- **الشيفرة المنسوخة تنجرف.** لا تتدفق التغييرات على القالب تلقائيًا إلى الخدمات المنشأة منه.
- **لا يستطيع الهيكل فعل كل شيء.** ملفات البناء، وخطوط الإنتاج، وتخطيط المستودع ليست أشياء تستطيع مكتبة وقت تشغيل تزويدها.
- **قد تُدعم عدة مكدسات.** تحتاج المنظمة متعددة اللغات قالبًا لكل مكدس مدعوم، لكلٍّ منها مالك.

## الحل

صُن عددًا صغيرًا من قوالب الخدمات، واحدًا لكل مكدس مدعوم، منتجات من الدرجة الأولى. كل قالب خدمة كاملة قابلة للتشغيل بأسماء نائبة ونقطة نهاية مثال دنيا. ويَنسخ مولّد القالب، ويستبدل اسم الخدمة، والمالك، ومعاملات مشابهة، وكثيرًا ما ينشئ المستودع وخط الإنتاج أيضًا.

المشاركون:

- **مستودع القالب**: خدمة عاملة بحد ذاتها، تُبنى وتُختبر في CI حتى لا تتعفن أبدًا. وتحوي عناصر نائبة مثل `{{serviceName}}` في محتويات الملفات ومساراتها.
- **المولّد**: أداة سطر أوامر أو إجراء في بوابة المطورين يطلب المعاملات، ويتحقق منها، ويصيّر القالب، و(اختياريًا) ينشئ المستودع، وخط الإنتاج، ومدخل الفهرس.
- **اعتمادية الهيكل**: يعتمد القالب على [هيكل الخدمات المصغرة](../هيكل-الخدمات-المصغرة/) حتى تواصل شواغل وقت التشغيل التحسن بعد النسخ.
- **مالك القالب**: عادةً فريق منصة يُبقي القالب حاليًا وينشر التغييرات.

التمييز الأساسي: القالب شيفرة مصدرية تنسخها مرة واحدة، فلا تبلغ التغييرات اللاحقة على القالب الخدمات القائمة. وكل ما تريد مواصلة تحديثه عبر الأسطول مكانه الهيكل، أو تهيئة CI مشتركة، أو صورة أساس، لا ملفات القالب.

## البنية

```mermaid
flowchart LR
    dev[Developer] -->|name, owner, options| gen[Generator]
    tpl[(Template repository<br/>tested in CI)] --> gen
    gen --> repo[(New service repository)]
    gen --> ci[CI pipeline created]
    gen --> cat[Service catalog entry]
    repo -->|depends on| chassis[Microservice chassis package]
    repo -->|first deploy| env[Staging environment]
```

يزوّد المطور بضعة معاملات. ويقرأ المولّد القالب الحالي، ويصيّره في مستودع جديد، ويسجّل البنية التحتية المحيطة. ومن ذلك الحين، يخص المستودع الجديد الفريق؛ والرابط المستمر الوحيد بالمنصة عبر الاعتماديات المُصدرة مثل الهيكل.

## مثال

يصيّر المولّد أدناه مجلد قالب إلى خدمة جديدة. ويتحقق من اسم الخدمة، ويستبدل العناصر النائبة في مسارات الملفات ومحتوياتها، ويرفض الكتابة فوق مجلد قائم، ويتخطى الملفات الثنائية.

```typescript
import { mkdir, readdir, readFile, writeFile, stat } from "node:fs/promises";
import path from "node:path";

export interface TemplateParams {
  serviceName: string;   // kebab-case, for example "route-pricing"
  owningTeam: string;
  description: string;
  port: number;
}

const BINARY_EXTENSIONS = new Set([".png", ".jpg", ".ico", ".woff2"]);

export function validateParams(p: TemplateParams): string[] {
  const problems: string[] = [];
  if (!/^[a-z][a-z0-9-]{2,40}$/.test(p.serviceName)) problems.push("serviceName must be kebab-case, 3-41 chars");
  if (!/^[a-z][a-z0-9-]+$/.test(p.owningTeam)) problems.push("owningTeam must be a team slug");
  if (!Number.isInteger(p.port) || p.port < 1024 || p.port > 65535) problems.push("port must be 1024-65535");
  return problems;
}

function placeholders(p: TemplateParams): Record<string, string> {
  const pascal = p.serviceName.replace(/(^|-)([a-z])/g, (_m, _d, c: string) => c.toUpperCase());
  return {
    serviceName: p.serviceName,
    ServiceName: pascal,
    owningTeam: p.owningTeam,
    description: p.description,
    port: String(p.port),
  };
}

function render(text: string, values: Record<string, string>): string {
  return text.replace(/\{\{(\w+)\}\}/g, (match, key: string) => {
    if (!(key in values)) throw new Error(`Unknown placeholder ${match}`);
    return values[key];
  });
}

async function copyTree(from: string, to: string, values: Record<string, string>): Promise<string[]> {
  const written: string[] = [];
  await mkdir(to, { recursive: true });
  for (const entry of await readdir(from, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules") continue;
    const source = path.join(from, entry.name);
    const target = path.join(to, render(entry.name, values));
    if (entry.isDirectory()) {
      written.push(...(await copyTree(source, target, values)));
    } else if (BINARY_EXTENSIONS.has(path.extname(entry.name))) {
      await writeFile(target, await readFile(source));
      written.push(target);
    } else {
      await writeFile(target, render(await readFile(source, "utf8"), values));
      written.push(target);
    }
  }
  return written;
}

export async function generateService(templateDir: string, outputRoot: string, params: TemplateParams): Promise<string[]> {
  const problems = validateParams(params);
  if (problems.length > 0) throw new Error(`Invalid parameters: ${problems.join("; ")}`);

  const target = path.join(outputRoot, params.serviceName);
  const exists = await stat(target).then(() => true, () => false);
  if (exists) throw new Error(`${target} already exists; refusing to overwrite`);

  return copyTree(templateDir, target, placeholders(params));
}

// Usage: node generate.js route-pricing pricing-team "Prices delivery routes" 8080
const [serviceName, owningTeam, description, port] = process.argv.slice(2);
const files = await generateService("./templates/typescript-http", "./services", {
  serviceName,
  owningTeam,
  description,
  port: Number(port),
});
console.log(`Created ${files.length} files. Next: git init, push, and open the pipeline.`);
```

داخل القالب، نقطة الدخول خدمة حقيقية بعناصر نائبة. ولأن CI القالب نفسه يصيّره بقيم نموذجية ويشغّل الاختبارات، يُمسك القالب المكسور قبل أن ينسخه أحد:

```typescript
// templates/typescript-http/src/main.ts
import { startService, env } from "@acme/service-chassis";

interface {{ServiceName}}Config { port: number }

await startService<{{ServiceName}}Config>({
  name: "{{serviceName}}",
  version: process.env.APP_VERSION ?? "dev",
  config: { port: env.int({{port}}) },
  routes: {
    // Replace this sample route with your own endpoints.
    "GET /hello": async () => ({ status: 200, body: { service: "{{serviceName}}", team: "{{owningTeam}}" } }),
  },
});
```

يحمل القالب أيضًا Dockerfile، وتعريف خط إنتاج يستدعي خطوات CI المشتركة للمنظمة، وواصف فهرس يسمّي الفريق المالك، ولوحات معلومات أولية. لا شيء من ذلك TypeScript، لكن منه كله يأتي توفير الوقت.

## متى تستخدمه

- حين تنشئ منظمتك خدمات جديدة بانتظام، لنقل أكثر من بضع خدمات كل ربع.
- حين ينبغي أن تلبي الخدمات الجديدة خط أساس (الفحص الأمني، وقابلية الرصد، وبيانات الملكية الوصفية) من أول إيداع.
- حين يستغرق إعداد خدمة جديدة حاليًا أيامًا، أو يعتمد على شخص واحد يعرف الطريقة.
- حين يكون لديك أصلًا، أو تبني، [هيكل الخدمات المصغرة](../هيكل-الخدمات-المصغرة/) وتريد أن تبدأ الخدمات الجديدة عليه.
- حين تريد توجيه الفرق نحو مكدس مدعوم دون حظر البدائل، وهي الفكرة وراء [المسار الذهبي](../المسار-الذهبي/).

## متى لا تستخدمه

- حين تنشئ خدمة جديدة مرة في السنة. اكتب قائمة فحص جيدة بدلًا من ذلك.
- حين يحتاج معظم ما تريد مشاركته البقاء حاليًا عبر الخدمات القائمة. ضعه في هيكل، أو خط إنتاج مشترك، أو صورة أساس؛ فالقالب لا يساعد إلا وقت الإنشاء.
- حين لن يملك أحد القالب. فالقالب غير المصون أسوأ من لا شيء، لأنه ينشر ممارسات بائتة بختم رسمي.
- حين تختلف خدماتك كثيرًا (معالجات تيارات، وأعمال دفعية، وواجهات ويب برمجية) بحيث يكون قالب واحد في معظمه حذوفات. قدّم عدة قوالب ضيقة أو لا شيء.
- حين يكون القالب وسيلة لفرض إطار لم توافق عليه الفرق. فستحصل على تفرعات واستياء.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تبدأ الخدمات الجديدة في دقائق بخط إنتاج عامل | تنجرف الملفات المنسوخة عن القالب فور التوليد |
| تبدأ كل خدمة جديدة على المعايير الحالية | يجب صون القالب واختباره كمنتج |
| يرمّز الاتفاقيات فلا تحتاج الفرق إعادة اكتشافها | قالب لكل مكدس يضاعف الصون |
| يخفض حاجز فصل خدمة جديدة | قد يشجع على إنشاء خدمات كان ينبغي أن تكون وحدات |
| تملك الفرق النتيجة وتستطيع تغيير أي شيء | يجب دفع إصلاحات ملفات القالب إلى الخدمات القديمة يدويًا |

التوتر المحوري بين بداية قوية ومواءمة مستمرة. يعطي القالب كل خدمة جديدة يومًا أول صحيحًا، ثم يتركها: من لحظة النسخ، تتطور الخدمة والقالب منفصلين. وتلك ميزة، لأن الفرق تحتاج الملكية، لكنها تعني أن القالب وحده لا يستطيع إبقاء أسطول متسقًا. اقرنه باعتماديات قابلة للترقية (الهيكل، وخطوات CI المشتركة، وصور الأساس) وأبقِ الجزء المنسوخ رقيقًا قدر الإمكان.

## ملاحظات التنفيذ

- **اختبر القالب.** صيّره بمعاملات نموذجية في CI، وابنِه، وشغّل اختباراته، ويُفضّل نشره في بيئة رمل. فالقالب الذي لا يُترجم إلا على حواسيب فريق المنصة سيُهجر خلال أشهر.
- **قلّل المنطق المنسوخ.** فضّل إشارة من سطر واحد إلى خطوات CI مشتركة على ملف خط إنتاج من 200 سطر سينجرف.
- **تحقق من المعاملات.** تصبح أسماء الخدمات أسماء DNS، وأسماء حزم، وبادئات مقاييس؛ ارفض كل ما يكسر واحدًا منها.
- **ولّد المحيط أيضًا.** إنشاء المستودع، وخط الإنتاج، ومدخل الفهرس في الإجراء نفسه يزيل أكثر الخطوات اليدوية عرضة للخطأ.
- **قدّم التحديثات، بحذر.** تستطيع أدوات مثل Cruft (المبنية على Cookiecutter) تطبيق تغييرات القالب على المشاريع القائمة رقعًا. عامل هذا تسهيلًا، لا ضمانًا للمواءمة.
- **لا تخلطه بنمط عصابة الأربعة.** قالب الخدمة هيكل مشروع. و[طريقة القالب](../طريقة-القالب/) نمط كائني التوجه لتنويع خطوات خوارزمية ولا علاقة له.
- **استند إلى [العرف بدلًا من التهيئة](../العرف-بدلًا-من-التهيئة/).** كلما قلت الملفات التي يحتاجها القالب، قل ما ينجرف.

## استخدامات معروفة

- تقدم Backstage، بوابة المطورين المبنية أصلًا في Spotify، Software Templates التي تبني سقالات المستودعات وتسجّلها في فهرسها. وتصف Spotify هذه بأنها بداية مساراتها الذهبية.
- يولّد Spring Initializr (start.spring.io) هياكل مشاريع Spring Boot بالاعتماديات المختارة.
- Cookiecutter وYeoman مولّدا مشاريع عاما الغرض واسعا الاستخدام يصيّران مجلدات القوالب.

## أنماط ذات صلة

- [هيكل الخدمات المصغرة](../هيكل-الخدمات-المصغرة/): الاعتمادية التي يجلبها القالب؛ يبقى الهيكل قابلًا للترقية بينما يُنسخ القالب مرة واحدة.
- [المسار الذهبي](../المسار-الذهبي/): الطريق المدعوم والممهد عبر الأدوات والممارسات؛ والقوالب عادةً نقطة دخوله.
- [العرف بدلًا من التهيئة](../العرف-بدلًا-من-التهيئة/): تقلل ما يجب أن يفصّله القالب.
- [التهيئة الخارجية](../التهيئة-الخارجية/): ينبغي أن توصل القوالب التهيئة من البيئة من اليوم الأول.
- [مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/): نقطة نهاية صحة عاملة جزء من خط أساس القالب الجيد.
- [خدمة لكل فريق](../خدمة-لكل-فريق/) و[معمارية الخدمات المصغرة](../معمارية-الخدمات-المصغرة/): السياق التنظيمي والمعماري الذي يجعل إنشاء الخدمات متكررًا بما يكفي لاستحقاق قالب.

## المراجع وقراءات إضافية

- Chris Richardson، «Pattern: Service Template»، microservices.io. <https://microservices.io/patterns/service-template.html>
- Chris Richardson، «Pattern: Microservice chassis»، microservices.io. <https://microservices.io/patterns/microservice-chassis.html>
- Chris Richardson، *Microservices Patterns: With examples in Java*، Manning، 2018. <https://www.manning.com/books/microservices-patterns>
- Sam Newman، *Building Microservices: Designing Fine-Grained Systems*، الطبعة الثانية، O'Reilly، 2021.
- ThoughtWorks، «Tailored service templates»، Technology Radar. <https://www.thoughtworks.com/radar/techniques/tailored-service-templates>
- Spotify Engineering، «How We Use Golden Paths to Solve Fragmentation in Our Software Ecosystem»، 2020. <https://engineering.atspotify.com/2020/08/how-we-use-golden-paths-to-solve-fragmentation-in-our-software-ecosystem>
- توثيق Backstage، «Software Templates». <https://backstage.io/docs/features/software-templates/>
- توثيق Cookiecutter. <https://cookiecutter.readthedocs.io/>
- Spring Initializr. <https://start.spring.io/>
