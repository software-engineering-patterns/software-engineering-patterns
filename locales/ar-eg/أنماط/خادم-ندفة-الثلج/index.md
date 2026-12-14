---
title: خادم ندفة الثلج
slug: خادم-ندفة-الثلج
category: anti-patterns
kind: anti-pattern
summary: خادم ضُبطت إعداداته يدويًا بمرور الوقت حتى لم يعد أحد يستطيع إعادة إنتاجه، فهو هش، وفريد، ومخيف التغيير.
aliases:
  - خادم ندفة الثلج
  - ندفة الثلج
  - الخادم الأليف
  - الأثر الهش
  - Snowflake Server
  - Snowflake
  - Pet server
  - Fragile artifact
tags:
  - infrastructure
  - operations
  - configuration-management
  - devops
related:
  - خادم-العنقاء
  - البنية-التحتية-غير-القابلة-للتغيير
  - البنية-التحتية-كشيفرة
  - gitops
  - التهيئة-الخارجية
  - ابنِ-مرة-انشر-مرات
  - خط-أنابيب-النشر
  - المطوّر-البطل
---
# خادم ندفة الثلج

## ملخص

خادم ندفة الثلج آلة حالتها مجموع سنوات من التغييرات اليدوية: حزم مثبتة يدويًا، وملفات إعدادات معدّلة عبر [SSH (الصدفة الآمنة)](https://en.wikipedia.org/wiki/Secure_Shell)، ومهمة cron أضافها أحدهم أثناء حادث، ومعامل نواة مضبوط لاختبار حمل منسي منذ زمن. وهو كندفة الثلج فريد، وكندفة الثلج رقيق. يعمل، لكن لا أحد يستطيع القول بالضبط لماذا، ولا أحد يستطيع بناء آخر مثله، والجميع يخاف لمسه. سمّى Martin Fowler النمط عام 2012؛ والعلاج تعريف الخوادم بالكود وإعادة بنائها كثيرًا.

## أسماء أخرى

ندفة الثلج (Snowflake)، أو الخادم الأليف (Pet server، من تشبيه «الحيوانات الأليفة مقابل الماشية»، حيث تُسمى الحيوانات الأليفة وتُعالج حتى تتعافى وتُرقّم الماشية وتُستبدل)، أو «الأثر الهش» (fragile artifact)، المصطلح الذي يستخدمه *The Visible Ops Handbook* للبنية التحتية التي تنكسر أكثر من غيرها ويخاف الناس تغييرها. وكثيرًا ما تُسمى العملية الكامنة انجراف الإعدادات.

## الأعراض

- **للخادم اسم وشخصية.** يقول الناس «`billing-prod-01` غريب بعض الشيء عند إعادة التشغيل» كأنهم يصفون زميل عمل.
- **لا أحد يعرف كيف بُني.** لا يوجد نص برمجي، أو صورة، أو وصفة تنتج آلة مطابقة، أو الموجود منها قديم بسنوات.
- **بيئة الاختبار لا تطابق الإنتاج.** تظهر الأخطاء في الإنتاج فقط لأن البيئتين انجرفتا عن بعضهما.
- **تحدث التغييرات عبر SSH.** تُطبق الإصلاحات أثناء الحوادث مباشرة على الآلة ولا تُكتب عائدةً إلى أي مكان.
- **تُؤجَّل الترقيات إلى أجل غير مسمى.** نظام التشغيل متأخر عدة إصدارات لأن لا أحد يجرؤ على تصحيحه.
- **التعافي من الكوارث نظري.** توجد نسخ احتياطية من البيانات، لكن لم يختبر أحد إعادة بناء الآلة من الصفر.
- **شخص واحد حارس الخادم.** تنتظر التغييرات المهندس الذي «يعرف تلك الآلة»، طريق مباشر إلى مشكلة [المطوّر البطل](../المطوّر-البطل/).

## الأسباب

- **العمليات اليدوية افتراضيًا.** حين تكون أسرع طريقة لإصلاح شيء تسجيل الدخول وتعديل ملف، فهذا ما يحدث، خصوصًا في الثالثة صباحًا.
- **آلات طويلة العمر.** كلما طال عمر خادم، راكم تغييرات فردية أكثر. ويلاحظ Fowler أن حتى الخوادم المبنية بنص برمجي تنجرف ما لم يُعَد بناؤها أو تُزامَن باستمرار.
- **لا مصدر حقيقة واحد.** تعيش الإعدادات على الآلة بدلًا من التحكم في الإصدارات، فلا شيء للمقارنة به.
- **الخوف من التوقف.** تبدو إعادة البناء خطرة، فيصحح الناس في المكان، ما يجعل إعادة البناء أخطر.
- **فجوات الأدوات.** الفرق التي تبنّت الأتمتة للخوادم الجديدة كثيرًا ما تترك الأقدم والأكثر حرجًا دون مساس.

## العواقب

- **تعافٍ بطيء وخطر.** حين تموت ندفة ثلج، تعني إعادة بنائها علم آثار: قراءة تاريخ الصدفة، والمقارنة بآلات أخرى، والتخمين.
- **أخطاء غير قابلة لإعادة الإنتاج.** يعتمد السلوك على حالة لا توجد إلا على تلك الآلة، فلا يمكن إعادة إنتاج المشكلات في بيئات الاختبار.
- **تعرض أمني.** تتراكم الحزم غير المصححة والخدمات المنسية لأن الترقيات مخيفة.
- **التوسع مسدود.** لا تستطيع إضافة نسخة ثانية خلف موازن حمل إن لم تستطع بناء الأولى مجددًا.
- **تفشل عمليات التدقيق.** لا أحد يستطيع إظهار ما هو مثبت أو لماذا، وهو أمر مهم لأنظمة الامتثال التي تتطلب ضبط التغيير.

## مثال

الهشاشة ليست في نظام التشغيل فقط. التطبيقات المنشورة على ندف الثلج تبدأ بهدوء في الاعتماد على غرائبها. وهذا جزء من خدمة فوترة تعمل على الآلة الافتراضية نفسها منذ خمس سنوات:

```typescript
import { readFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";

// Added during the 2021 tax change. The file was copied onto the box by hand.
const taxOverrides = existsSync("/opt/invoicing/tax-overrides.json")
  ? JSON.parse(readFileSync("/opt/invoicing/tax-overrides.json", "utf8"))
  : {};

export function renderInvoicePdf(invoiceId: string, html: string): Buffer {
  // wkhtmltopdf 0.12.4 was installed manually; 0.12.6 changes page margins.
  return execSync(`wkhtmltopdf --quiet - /tmp/${invoiceId}.pdf && cat /tmp/${invoiceId}.pdf`, { input: html });
}

export function smtpHost(): string {
  // /etc/hosts on this machine maps "mailrelay" to the old relay's private IP address.
  return "mailrelay";
}

export function taxRateFor(region: string): number {
  return taxOverrides[region] ?? defaultRates[region] ?? 0;
}

const defaultRates: Record<string, number> = { "US-CA": 0.0725, "US-NY": 0.04 };
```

لا شيء هنا يفشل على الآلة الحالية. وعند نقلها إلى آلة جديدة، تفقد الخدمة بصمت تجاوزات الضرائب، وتعرض الفواتير بهوامش مختلفة، ولا تستطيع إرسال البريد. ولا تظهر أي من تلك التبعيات في المستودع، أو خط أنابيب النشر، أو التوثيق، فـ«ينجح» النقل حتى يتلقى العملاء فواتير خاطئة.

## الحل بعد إعادة الهيكلة

للإصلاح نصفان: اجعل الخادم قابلًا لإعادة الإنتاج من الكود، واجعل التطبيق يعلن ما يحتاجه.

1. **التقط الحالة الراهنة.** اجرد الحزم، والملفات، والمستخدمين، ومدخلات cron، وإعدادات الشبكة على ندفة الثلج. وعامل المفاجآت اكتشافات، لا تفاهات.
2. **عبّر عنها كودًا.** استخدم [البنية التحتية كشيفرة](../البنية-التحتية-كشيفرة/) لوصف الآلة أو، الأفضل، حاوية أو صورة آلة تحوي كل ما تحتاجه الخدمة.
3. **انقل تبعيات التطبيق إلى التطبيق.** تنتمي الإعدادات إلى النشر، عبر [التهيئة الخارجية](../التهيئة-الخارجية/)، وتنتمي الملفات التنفيذية إلى الصورة.
4. **أعد البناء كثيرًا.** يُعاد بناء [خادم العنقاء](../خادم-العنقاء/) من الصفر بانتظام فلا يستطيع الانجراف التراكم. وأبعد من ذلك، [البنية التحتية غير القابلة للتغيير](../البنية-التحتية-غير-القابلة-للتغيير/) لا تغيّر خادمًا عاملًا إطلاقًا؛ تُشحن التغييرات صورةً جديدة.
5. **اكتشف الانجراف.** إن بقيت بعض الآلات طويلة العمر، فقارن حالتها الفعلية بالحالة المعلنة باستمرار، النهج الذي يسميه Fowler مزامنة الإعدادات وتؤتمته [GitOps](../gitops/) للعناقيد.

على جانب التطبيق، تتحقق خدمة الفوترة الآن من بيئتها عند البدء بدلًا من الاعتماد على ملفات تصادف وجودها:

```typescript
import { readFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

interface InvoicingConfig {
  smtpHost: string;
  taxOverridesPath: string;
  pdfRendererVersion: string;
}

function loadConfig(env: NodeJS.ProcessEnv): InvoicingConfig {
  const missing = ["SMTP_HOST", "TAX_OVERRIDES_PATH", "PDF_RENDERER_VERSION"].filter((k) => !env[k]);
  if (missing.length) throw new Error(`Missing required configuration: ${missing.join(", ")}`);
  return {
    smtpHost: env.SMTP_HOST!,
    taxOverridesPath: env.TAX_OVERRIDES_PATH!,
    pdfRendererVersion: env.PDF_RENDERER_VERSION!,
  };
}

async function verifyEnvironment(config: InvoicingConfig): Promise<Record<string, number>> {
  const { stdout } = await run("wkhtmltopdf", ["--version"]);
  if (!stdout.includes(config.pdfRendererVersion)) {
    throw new Error(`Expected wkhtmltopdf ${config.pdfRendererVersion}, found: ${stdout.trim()}`);
  }
  // Tax overrides ship in the image from version control, never copied by hand.
  return JSON.parse(await readFile(config.taxOverridesPath, "utf8")) as Record<string, number>;
}

// Usage at startup: fail fast on a machine that does not match the declared environment.
const config = loadConfig(process.env);
const taxOverrides = await verifyEnvironment(config);
console.log(`Invoicing ready: smtp=${config.smtpHost}, ${Object.keys(taxOverrides).length} tax overrides`);
```

يثبّت تعريف الصورة إصدار أداة العرض وينسخ `tax-overrides.json` من المستودع؛ ويضبط النشر متغيرات البيئة الثلاثة؛ ومرحّل البريد اسم DNS (نظام أسماء النطاقات) حقيقي يُدار بالكود بدلًا من مدخل في `/etc/hosts`. وتعمل الصورة نفسها في بيئة الاختبار والإنتاج، باتباع [ابنِ مرة، انشر مرات](../ابنِ-مرة-انشر-مرات/)، فتُختزل فروق البيئة إلى الإعدادات المعلنة. وإن كان أي شيء مفقودًا، ترفض الخدمة البدء، وهو أفضل بكثير من العمل وإنتاج فواتير خاطئة.

الاختبار النهائي بسيط: دمّر الخادم في بيئة اختبار وأعد بناءه بلا خطوات بشرية. إن نجح ذلك، فلم يعد ندفة ثلج. وتكراره بجدول زمني يبقيه كذلك.

## متى تستخدمه

الخادم المضبوط يدويًا قد يكون خيارًا معقولًا متعمدًا حين:

- **يكون تجربة قصيرة العمر**، مثل استكشاف لتقييم قاعدة بيانات، سيُحذف في غضون أيام ولا يخدم أي مستخدمين.
- **يكون العتاد أو الترخيص فريدًا فعلًا**، مثلًا آلة مختبر متصلة بمعدات متخصصة، وستكلف الأتمتة أكثر مما توفر. وحتى حينها، وثّق كل تغيير في التحكم في الإصدارات.
- **تتعلم.** ضبط خادم يدويًا مرة واحدة طريقة جيدة لفهم ما ستفعله أتمتتك لاحقًا.

## متى لا تستخدمه

- **حين يخدم الخادم حركة مرور الإنتاج** أو يحمل بيانات يعتمد عليها العمل.
- **حين تحتاج أكثر من واحد منه**، للتوسع، أو التكرار، أو البيئات المنفصلة.
- **حين يكون للنظام متطلبات امتثال** لضبط التغيير ومسارات التدقيق.
- **حين يتغير الفريق.** الخادم الذي لا يستطيع صيانته إلا شخص واحد خطر توظيف إلى جانب كونه خطرًا تقنيًا.
- **حين يحتاج نظام التشغيل أو بيئة التشغيل تصحيحات منتظمة**، وهو ما يحدث دائمًا تقريبًا.

## أنماط ذات صلة

- [خادم العنقاء](../خادم-العنقاء/): العلاج المباشر؛ يُعاد بناء الخوادم من الصفر بانتظام فلا تستطيع الانجراف.
- [البنية التحتية غير القابلة للتغيير](../البنية-التحتية-غير-القابلة-للتغيير/): تذهب أبعد بعدم تعديل خادم عامل أبدًا؛ كل تغيير صورة جديدة.
- [البنية التحتية كشيفرة](../البنية-التحتية-كشيفرة/): الممارسة التي تجعل الخوادم قابلة لإعادة الإنتاج من تعريفات خاضعة للتحكم في الإصدارات.
- [GitOps](../gitops/): توفّق باستمرار بين الأنظمة العاملة والحالة المعلنة في مستودع، ملتقطةً الانجراف تلقائيًا.
- [التهيئة الخارجية](../التهيئة-الخارجية/): تنقل الإعدادات من الآلة إلى إعدادات صريحة بإصدارات.
- [ابنِ مرة، انشر مرات](../ابنِ-مرة-انشر-مرات/): أثر واحد عبر البيئات يزيل مصدرًا رئيسيًا للانجراف.
- [خط أنابيب النشر](../خط-أنابيب-النشر/): يجعل المسار المؤتمت المسار الوحيد إلى الإنتاج.
- [المطوّر البطل](../المطوّر-البطل/): النظير البشري؛ لخادم ندفة الثلج عادةً حارس واحد.

## المراجع وقراءات إضافية

- Martin Fowler، «SnowflakeServer»، martinfowler.com، 2012. <https://martinfowler.com/bliki/SnowflakeServer.html>
- Martin Fowler، «PhoenixServer»، martinfowler.com، 2012. <https://martinfowler.com/bliki/PhoenixServer.html>
- Kief Morris، «ImmutableServer»، martinfowler.com، 2013. <https://martinfowler.com/bliki/ImmutableServer.html>
- Martin Fowler، «ConfigurationSynchronization»، martinfowler.com، 2012. <https://martinfowler.com/bliki/ConfigurationSynchronization.html>
- Kief Morris، *Infrastructure as Code: Dynamic Systems for the Cloud Age*، الطبعة الثانية، O'Reilly Media، 2020.
- Kevin Behr وGene Kim وGeorge Spafford، *The Visible Ops Handbook*، IT Process Institute، 2004. يقدّم «الآثار الهشة» وضبط التغيير لها.
- Jez Humble وDavid Farley، *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*، Addison-Wesley، 2010. عن إدارة البنية التحتية والبيئات كودًا.
- Wikipedia، «Infrastructure as code». <https://en.wikipedia.org/wiki/Infrastructure_as_code>
