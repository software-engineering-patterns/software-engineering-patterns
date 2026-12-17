---
title: استضافة المحتوى الثابت
slug: استضافة-المحتوى-الثابت
category: cloud
kind: pattern
summary: قدّم الملفات التي لا تتغير مع كل طلب (النصوص البرمجية، وأوراق الأنماط، والصور، والتنزيلات، والمواقع الثابتة كاملة) مباشرة من تخزين الكائنات وشبكة توصيل محتوى بدلًا من خوادم تطبيقك.
aliases:
  - استضافة المحتوى الثابت
  - استضافة المواقع الثابتة
  - تفريغ الأصول الثابتة
  - Static Content Hosting
  - Static Website Hosting
  - Static Asset Offloading
tags:
  - cloud
  - performance
  - cost
  - content-delivery
  - caching
related:
  - مفتاح-الخادم
  - التفريغ-إلى-البوابة
  - التخزين-المؤقت-الجانبي
  - واجهات-خلفية-للواجهات-الأمامية
  - ابنِ-مرة-انشر-مرات
  - التوسع-التلقائي
  - الجيود
---
# استضافة المحتوى الثابت

## ملخص

تنقل استضافة المحتوى الثابت الملفات المتطابقة لكل مستخدم (حزم JavaScript، وCSS، والخطوط، والصور، والفيديو، والمستندات، أو موقعًا كاملًا مبنيًا مسبقًا) خارج خوادم تطبيقك إلى خدمة تخزين تقدمها مباشرة عبر HTTP، عادةً خلف شبكة توصيل محتوى. فلا تعالج حوسبتك حينها إلا الطلبات التي تحتاج تشغيل شيفرة. فتدفع أقل، وتُحمَّل الصفحات أسرع، ولا تعود قفزة حركة على صورة تسويقية تنافس الدفع على المعالج.

## أسماء أخرى

استضافة المواقع الثابتة (Static Website Hosting، اسما الميزة في Azure وAmazon S3)، وتفريغ الأصول الثابتة (Static Asset Offloading). ويبني نهج «Jamstack» الأوسع موقعًا كاملًا بهذه الطريقة ويستدعي الواجهات البرمجية من المتصفح لكل ما هو ديناميكي.

## الغرض

توصيل الموارد غير المتغيرة من بنية تحتية مبنية لتلك المهمة، قرب المستخدم، حتى لا تنفق خوادم التطبيقات سعتها إلا على العمل الذي يحتاج منطق تطبيق.

## المشكلة

تخيّل متجرًا إلكترونيًا تعرض خوادمه بـNode.js صفحات المنتجات وتقدم أيضًا `/assets/*`: حزمة JavaScript بحجم 900 كيلوبايت، وبضع مئات من صور المنتجات لكل فئة، وخطوط الويب، ودليل مقاسات بصيغة PDF. وكل مشاهدة صفحة تطلق من 40 إلى 60 طلب أصل. وفي يوم عادي تتأقلم الخوادم، لكن كل طلب أصل لا يزال يحمل اتصالًا، ويقرأ ملفًا من القرص أو الذاكرة، ويدفع البايتات عبر واجهة الشبكة نفسها التي تحمل حركة الواجهة البرمجية.

ثم تخرج حملة بالبريد الإلكتروني عند الساعة 9:00 صباحًا. فتقفز الحركة عشرة أضعاف في دقائق. ويضيف [التوسع التلقائي](../التوسع-التلقائي/) نسخًا، لكن معظم الحمل الجديد صور ونصوص، فتدفع ثمن حوسبة عامة الغرض لنسخ الملفات. وينتظر المستخدمون في سنغافورة كل أصل ليعبر المحيط الهادئ من منطقتك الوحيدة. والنشر الذي يستبدل `app.js` على نصف الخوادم بينما لا يزال النصف الآخر يحمل القديم ينتج بضع دقائق من الصفحات المكسورة، لأن HTML من خادم يشير إلى حزمة لا يملكها الخادم التالي.

لا شيء من هذا العمل يحتاج شيفرتك. إنه يحتاج تخزينًا، وعرض نطاق، وذاكرات مؤقتة موضوعة قرب المستخدمين.

## السياق والقوى المؤثرة

- **معظم البايتات ثابتة.** في تطبيق ويب نموذجي، تهيمن الأصول على البايتات المنقولة وعدد الطلبات، بينما الاستجابات الديناميكية صغيرة.
- **الحوسبة مكلفة لكل بايت.** تكلف نسخ التطبيق أكثر بكثير لكل غيغابايت مقدَّم من تخزين الكائنات زائد [شبكة توصيل محتوى](https://en.wikipedia.org/wiki/Content_delivery_network) (CDN).
- **التأخير مسافة.** تخدم شبكة CDN من مواقع حافة قرب المستخدم؛ ولا تستطيع منطقة منشأ واحدة ذلك.
- **يجب أن تكون النشرات ذرية من منظور المستخدم.** يجب أن يبقى HTML والأصول التي يشير إليها متسقين عبر الإصدار.
- **يقطع التخزين المؤقت في الاتجاهين.** أعمار التخزين المؤقت الطويلة تجعل التوصيل رخيصًا وسريعًا، لكنها تجعل الأخطاء تبقى في المتصفحات وذاكرات الحافة.
- **بعض المحتوى «الثابت» خاص.** الفواتير والتنزيلات المدفوعة ملفات غير متغيرة لا تزال تحتاج تفويضًا.
- **يعقّد منشآن المتصفح.** تجلب النطاقات المنفصلة أسئلة مشاركة الموارد عبر المنشأ (CORS)، ونطاق ملفات تعريف الارتباط، وسياسة أمان المحتوى.

## الحل

انشر الملفات الثابتة إلى خدمة تخزين تستطيع الرد على طلبات HTTP بنفسها، وضع شبكة CDN أمامها. واجعل التطبيق يُصدر عناوين تشير إلى CDN بدلًا منه. وأعطِ كل أصل مبني اسم ملف مجزأ المحتوى حتى يمكن تخزينه مؤقتًا لعام دون إبطال أبدًا، وأبقِ المجموعة الصغيرة من مستندات الدخول (`index.html`، وبيان) على أعمار تخزين قصيرة.

المشاركون:

- **خط البناء**: ينتج الأدوات الثابتة ويبصم أسماء ملفاتها بتجزئة محتواها.
- **منشأ التخزين**: مخزن كائنات أو مضيف مواقع ثابتة (Azure Blob Storage static websites، وAmazon S3، وGoogle Cloud Storage) يحمل الملفات.
- **CDN**: تخزّن الاستجابات مؤقتًا عند مواقع الحافة، وتنهي TLS، وتضغط، وتحمي المنشأ.
- **التطبيق**: لا يقدم إلا الاستجابات الديناميكية ويولّد عناوين الأصول من بيان يربط الأسماء المنطقية بالأسماء المجزأة.
- **العميل**: المتصفح أو التطبيق، الذي يجلب الأصول مباشرة من CDN.

## البنية

```mermaid
flowchart LR
    Build[Build pipeline] -->|upload hashed files| Store[(Object storage origin)]
    Build -->|publish manifest| App[Application servers]
    User[Browser] -->|HTML and API calls| App
    User -->|scripts, styles, images| CDN[CDN edge]
    CDN -->|cache miss| Store
    App -->|HTML with CDN URLs| User
```

يرفع البناء الأصول المبصومة إلى التخزين أولًا، ثم ينشر البيان الذي يستخدمه التطبيق لعرض العناوين. ولا يطلب المتصفح من التطبيق إلا HTML وبيانات الواجهة البرمجية؛ ويذهب كل طلب آخر إلى أقرب حافة CDN، التي تجلب من التخزين عند الإخفاق ثم تقدم من الذاكرة المؤقتة. ولأن أسماء الأصول تتغير كلما تغير المحتوى، تستطيع الإصدارات القديمة والجديدة التعايش في التخزين، ولا تشير صفحة أبدًا إلى ملف غير موجود.

## مثال

لجانب التطبيق مهمتان: رفع الأصول بالبيانات الوصفية الصحيحة أثناء البناء، وعرض عناوين تشير إلى CDN وقت التشغيل. وتمشي خطوة البناء هذه بـTypeScript في مجلد المخرجات، وتجزّئ كل ملف، وترفعه بسياسة تخزين مؤقت غير قابلة للتغيير، وتكتب البيان أخيرًا.

```typescript
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

export interface ObjectStore {
  put(key: string, body: Buffer, headers: { contentType: string; cacheControl: string }): Promise<void>;
  exists(key: string): Promise<boolean>;
}

const CONTENT_TYPES: Record<string, string> = {
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".pdf": "application/pdf",
  ".json": "application/json",
};

const IMMUTABLE = "public, max-age=31536000, immutable";
const SHORT = "public, max-age=60, must-revalidate";

async function* walk(dir: string): AsyncGenerator<string> {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else yield full;
  }
}

export async function publishAssets(distDir: string, store: ObjectStore, release: string): Promise<Record<string, string>> {
  const manifest: Record<string, string> = {};

  for await (const file of walk(distDir)) {
    const logical = path.relative(distDir, file).split(path.sep).join("/");
    const body = await readFile(file);
    const ext = path.extname(file).toLowerCase();
    const hash = createHash("sha256").update(body).digest("hex").slice(0, 12);
    const key = `assets/${logical.slice(0, logical.length - ext.length)}.${hash}${ext}`;

    // Content-addressed keys never change meaning, so skip files already uploaded.
    if (!(await store.exists(key))) {
      await store.put(key, body, {
        contentType: CONTENT_TYPES[ext] ?? "application/octet-stream",
        cacheControl: IMMUTABLE,
      });
    }
    manifest[logical] = key;
  }

  // The manifest goes last: nothing references new files until they all exist.
  const manifestBody = Buffer.from(JSON.stringify(manifest, null, 2));
  await store.put(`manifests/${release}.json`, manifestBody, { contentType: CONTENT_TYPES[".json"], cacheControl: SHORT });
  return manifest;
}
```

وقت التشغيل، يحمّل التطبيق بيان إصداره ويحوّل الأسماء المنطقية إلى عناوين CDN. والمدخل المفقود يخفق بصخب في التطوير بدلًا من إنتاج رابط مكسور في الإنتاج.

```typescript
export class AssetUrls {
  constructor(
    private readonly cdnBaseUrl: string,
    private readonly manifest: Readonly<Record<string, string>>,
  ) {}

  static async load(cdnBaseUrl: string, release: string): Promise<AssetUrls> {
    const response = await fetch(new URL(`manifests/${release}.json`, cdnBaseUrl));
    if (!response.ok) throw new Error(`Asset manifest for ${release} not found: HTTP ${response.status}`);
    return new AssetUrls(cdnBaseUrl, (await response.json()) as Record<string, string>);
  }

  url(logicalPath: string): string {
    const key = this.manifest[logicalPath];
    if (!key) throw new Error(`Unknown asset "${logicalPath}"; was it included in the build?`);
    return new URL(key, this.cdnBaseUrl).toString();
  }
}

// Usage in a product page renderer
const assets = await AssetUrls.load("https://static.shop.example/", process.env.RELEASE_ID ?? "dev");

export function renderProductPage(product: { name: string; imagePath: string }): string {
  return `<!doctype html>
<html>
  <head>
    <link rel="stylesheet" href="${assets.url("styles/main.css")}">
    <script type="module" src="${assets.url("js/app.js")}"></script>
  </head>
  <body>
    <h1>${product.name}</h1>
    <img src="${assets.url(product.imagePath)}" alt="${product.name}">
  </body>
</html>`;
}
```

(سيهرّب معرض حقيقي `product.name` لـHTML؛ وقد حُذف هنا لإبقاء التركيز على العناوين.) وعلى جانب البنية التحتية، يُهيأ حساب التخزين أو الدلو منشأً لـCDN، ولا يُسمح بالقراءات العامة إلا عبر CDN، ويُفعّل الضغط عند الحافة، ويقدم التطبيق مستندات HTML نفسها بـ`Cache-Control: no-cache` حتى يسري إصدار جديد عند تحميل الصفحة التالي.

## متى تستخدمه

- حين يقدم تطبيقك أحجامًا معتبرة من النصوص البرمجية، أو الأنماط، أو الصور، أو الخطوط، أو الفيديو، أو التنزيلات.
- حين يكون لديك تطبيق صفحة واحدة أو مولّد مواقع مخرجاته ملفات عادية زائد استدعاءات واجهة برمجية.
- حين يكون المستخدمون منتشرين عبر المناطق ويظهر تأخير الأصول في مقاييس تحميل الصفحات.
- حين تكون الحركة دفقية، وتريد أن تمتص CDN القفزات بدلًا من توسيع الحوسبة.
- حين تريد نشرات تتعايش فيها إصدارات الأصول القديمة والجديدة حتى تواصل الصفحات الجارية العمل.

## متى لا تستخدمه

- حين يكون المحتوى مخصصًا لكل مستخدم أو لكل طلب ولا يمكن تخزينه مؤقتًا بمعنى؛ فذلك محتوى ديناميكي، أيًّا كان امتداد ملفه.
- حين يكون التطبيق أداة داخلية بحفنة مستخدمين على شبكة واحدة، حيث يضيف منشأ ثانٍ عمل إعداد وCORS بلا مكسب قابل للقياس.
- حين تحظر اللوائح أو العقود وضع الملفات على بنية حافة لطرف ثالث، أو تشترط بقاءها في ولاية واحدة لا تستطيع CDN ضمانها.
- حين تحتاج الملفات منطق تفويض لكل طلب لا يستطيع عنوان موقّع أو رمز التعبير عنه؛ قدّمها عبر التطبيق أو [حارس البوابة](../حارس-البوابة/).
- حين يتغير المحتوى مرات كثيرة في الثانية (النتائج الحية، وأسعار الأسهم)؛ فتخزينه مؤقتًا ثابتًا يضيف بياتًا دون توفير عمل.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| خفض كبير في التكلفة: التخزين وخروج CDN أرخص بكثير من الحوسبة | هدفا نشر يجب إصدارهما بالترتيب الصحيح |
| تأخير أقل من مواقع الحافة قرب المستخدمين | إبطال الذاكرة المؤقتة بطيء وأحيانًا مكلف حين تخطئ التسمية |
| تحتفظ خوادم التطبيقات بسعتها للعمل الديناميكي | شواغل عبر المنشأ: CORS، ونطاق ملفات تعريف الارتباط، وسياسة أمان المحتوى |
| تمتص CDN قفزات الحركة وبعض حركة الحرمان من الخدمة | تحكم أقل في الترويسات، والسجلات، وصفحات الأخطاء مما يعطيه خادمك |
| تتعايش إصدارات الأصول القديمة والجديدة، فتكون النشرات أأمن | يحتاج المحتوى الخاص آلية منفصلة مثل العناوين الموقّعة |

التوتر المحوري بين قابلية التخزين المؤقت والطزاجة. الأصل الأرخص والأسرع هو المخزن مؤقتًا لعام عند كل حافة وفي كل متصفح، وهو بالضبط الأصل الذي لا تستطيع إصلاحه سريعًا إن كان خاطئًا. وتحسم أسماء الملفات المجزأة المحتوى معظم التوتر: يتغير عنوان الأصل كلما تغيرت بايتاته، فلا تحتاج أبدًا إلى إبطاله، ولا تبقى على أعمار قصيرة إلا المجموعة الصغيرة من مستندات الدخول. وحيث تتأذى الفرق هو الأرض الوسطى، بأسماء غير مُصدَرة مثل `/logo.png` مخزنة مؤقتًا ليوم، تتصرف بشكل غير متوقع عبر المستخدمين.

## ملاحظات التنفيذ

- **ارفع قبل أن تبدّل.** ادفع الأصول، ثم البيان، ثم انشر التطبيق أو HTML. واعكس الترتيب عند التراجع للبيان فقط. واحتفظ بالأصول القديمة لعدة إصدارات؛ فلا يزال HTML المخزن في المتصفحات يشير إليها.
- **ابصم كل ما تخزّنه طويلًا.** تُصدر المحزّمات مثل Vite وwebpack وesbuild أسماء ملفات مجزأة. اقرنها بـ`Cache-Control: public, max-age=31536000, immutable` (انظر [RFC 9111](https://www.rfc-editor.org/rfc/rfc9111) لقواعد التخزين المؤقت).
- **عيّن أنواع المحتوى صراحة.** كثيرًا ما تخمّن مخازن الكائنات خطأً، وورقة الأنماط المقدمة بـ`application/octet-stream` مع `X-Content-Type-Options: nosniff` لن تُحمَّل.
- **أحكِم المنشأ.** لا تسمح بالقراءات إلا من CDN (هويات وصول المنشأ، أو نقاط نهاية خاصة، أو ترويسة سر مشترك) حتى لا يلتف أحد حول التخزين المؤقت وفاتورة خروجك.
- **استخدم نطاقًا أو مسارًا منفصلًا عمدًا.** نطاق أصول بلا ملفات تعريف ارتباط يتجنب إرسال ملفات الجلسة مع كل طلب صورة؛ ومسار بالمنشأ نفسه خلف [التوجيه في البوابة](../التوجيه-في-البوابة/) يتجنب CORS كليًا. اختر واحدًا عن وعي.
- **احمِ السلامة.** استخدم تجزئات [سلامة الموارد الفرعية](https://en.wikipedia.org/wiki/Subresource_Integrity) للنصوص المحمّلة من منشأ آخر و[سياسة أمان محتوى](https://en.wikipedia.org/wiki/Content_Security_Policy) تسمي مضيف الأصول.
- **الملفات الخاصة.** للفواتير أو التنزيلات المدفوعة، أبقِ الحاوية خاصة وأعطِ عناوين موقّعة قصيرة العمر بـ[مفتاح الخادم](../مفتاح-الخادم/).
- **توجيه تطبيق الصفحة الواحدة.** هيّئ المضيف لإرجاع `index.html` للمسارات المجهولة («مستند احتياطي») حتى تعمل الروابط العميقة.
- **اختبر الشكل المنشور.** شغّل فحصًا من طرف إلى طرف مقابل اسم مضيف CDN بعد كل إصدار، متحققًا من أن كل عنوان في البيان يُرجع `200` بنوع المحتوى المتوقع.

## استخدامات معروفة

- ميزة المواقع الثابتة في Azure Blob Storage وخدمة Azure Static Web Apps، وتوضعان عادةً خلف Azure Front Door أو Azure CDN لتقديم الملفات من الحافة القريبة من المستخدم.
- استضافة المواقع الثابتة في Amazon S3، وتوضع عادةً خلف شبكة Amazon CloudFront.
- دلاء التخزين في Google Cloud Storage، وتوضع خلف شبكة Cloud CDN.
- Netlify وVercel وCloudflare Pages وGitHub Pages، المبنية حول استضافة مخرجات البناء الثابتة على حافة عالمية.
- مولّدات المواقع الثابتة مثل Hugo وJekyll وEleventy وAstro، التي صُممت مخرجاتها لهذا النوع من الاستضافة.

## أنماط ذات صلة

- [مفتاح الخادم](../مفتاح-الخادم/): يمنح وصولًا محدود الوقت إلى الملفات الخاصة في التخزين نفسه، للمحتوى الثابت غير العام.
- [التفريغ إلى البوابة](../التفريغ-إلى-البوابة/): ينقل الشواغل الشاملة مثل TLS والضغط إلى بوابة؛ وتفعل CDN هذا للحركة الثابتة.
- [التوجيه في البوابة](../التوجيه-في-البوابة/): يتيح لاسم مضيف واحد توجيه `/assets` إلى التخزين وكل ما عداه إلى التطبيق.
- [التخزين المؤقت الجانبي](../التخزين-المؤقت-الجانبي/): يخزّن مؤقتًا بيانات يحسبها التطبيق؛ وتخزّن استضافة المحتوى الثابت ملفات لم تحتج إلى حساب أصلًا.
- [واجهات خلفية للواجهات الأمامية](../واجهات-خلفية-للواجهات-الأمامية/): يقترن كثيرًا بتطبيق صفحة واحدة مستضاف ثابتًا يستدعي واجهة برمجية مخصصة.
- [ابنِ مرة، انشر مرات](../ابنِ-مرة-انشر-مرات/): تنتقل الأدوات المبصومة غير القابلة للتغيير نفسها عبر كل بيئة.
- [التوسع التلقائي](../التوسع-التلقائي/): يحتاج إلى عمل أقل حين لا تعود الحركة الثابتة تبلغ الحوسبة.
- [الجيود](../الجيود/): يوزع الخلفيات الديناميكية عالميًا، نظير CDN التي توزع الثابتة.

## المراجع وقراءات إضافية

- Microsoft، «Static Content Hosting pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/static-content-hosting>
- Microsoft، «Static website hosting in Azure Storage»، توثيق Azure. <https://learn.microsoft.com/en-us/azure/storage/blobs/storage-blob-static-website>
- Amazon Web Services، «Hosting a static website using Amazon S3»، Amazon S3 User Guide. <https://docs.aws.amazon.com/AmazonS3/latest/userguide/WebsiteHosting.html>
- Alex Homer وJohn Sharp وLarry Brader وMasashi Narumoto وTrent Swanson، *Cloud Design Patterns: Prescriptive Architecture Guidance for Cloud Applications*، Microsoft patterns & practices، 2014. الفهرس الأصلي الذي وصف هذا النمط.
- R. Fielding وM. Nottingham وJ. Reschke (محررون)، RFC 9111، «HTTP Caching»، IETF، 2022. <https://www.rfc-editor.org/rfc/rfc9111>
- MDN Web Docs، «Cache-Control». <https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control>
- Steve Souders، *High Performance Web Sites*، O'Reilly، 2007. قواعد مبكرة مؤثرة عن شبكات CDN، وترويسات الانتهاء البعيدة، ونطاقات الأصول بلا ملفات تعريف ارتباط.
- ويكيبيديا، «Content delivery network». <https://en.wikipedia.org/wiki/Content_delivery_network>
