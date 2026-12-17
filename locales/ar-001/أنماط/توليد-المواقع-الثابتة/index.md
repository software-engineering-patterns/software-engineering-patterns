---
title: توليد المواقع الثابتة
slug: توليد-المواقع-الثابتة
category: user-interface
kind: pattern
summary: اعرض كل صفحة إلى ملفات HTML عادية وقت البناء، ثم قدّم تلك الملفات من CDN أو خادم ملفات دون عرض لكل طلب.
aliases:
  - توليد المواقع الثابتة
  - SSG
  - العرض الثابت
  - العرض المسبق
  - Static Site Generation
  - Static Rendering
  - Prerendering
tags:
  - rendering
  - build-time
  - web-performance
  - jamstack
related:
  - العرض-من-جانب-الخادم
  - معمارية-الجزر
  - التحسين-التدريجي
  - التخزين-المؤقت-الجانبي
  - التخزين-المؤقت-بالقراءة-عبره
  - غلاف-التطبيق
---
# توليد المواقع الثابتة

## ملخص

ينقل توليد المواقع الثابتة (SSG) العرض من وقت الطلب إلى وقت البناء. تجلب خطوة بناء المحتوى، وتشغّل قوالبك أو مكوناتك، وتكتب ملف HTML كاملًا لكل رابط. وفي الإنتاج، يسلّم CDN أو خادم ويب عادي تلك الملفات، فلا تكلّف مشاهدة الصفحة أي كود تطبيق ولا استعلام قاعدة بيانات.

## أسماء أخرى

SSG، والعرض الثابت (Static Rendering)، والعرض المسبق (Prerendering). وتُسمّى الأدوات [مولّدات المواقع الثابتة](https://en.wikipedia.org/wiki/Static_site_generator). وسُوّقت المعمارية الأوسع للصفحات المبنية مسبقًا زائد الواجهات البرمجية وJavaScript العميل باسم Jamstack.

## الغرض

تقديم الصفحات بأقصى ما يسمح به الويب من سرعة، ورخص، وموثوقية، بأداء كل عمل العرض مرة لكل تغيير بدلًا من مرة لكل زيارة.

## المشكلة

يدير بائع تجزئة لمعدات الهواء الطلق قسم «أدلة»: 3,000 مقال عن اختيار الخيام، والتطبيق في الطقس البارد، وصيانة المواقد. ويتغير كل دليل بضع مرات في السنة. اليوم يعمل القسم على التطبيق نفسه المعروض على الخادم الذي يعمل عليه الدفع. كل مشاهدة صفحة تستعلم قاعدة بيانات المحتوى، وتعرض القوالب، وتعيد HTML، مع أن الإجابة لرابط معين متطابقة لكل زائر لأشهر.

حين تربط نشرة إخبارية شهيرة عن الهواء الطلق دليلًا، تقفز الحركة خمسين ضعفًا. ترتفع خوادم التطبيق، وتتباطأ قاعدة البيانات المشتركة، ويتباطأ الدفع معها. يضيف الفريق ذاكرة صفحات مؤقتة، ثم يقاتل علل إبطال الذاكرة المؤقتة. وفي الأثناء، تنمو فاتورة استضافة الموقع مع الحركة لمحتوى لا يتغير أبدًا.

الهدر واضح: يحسب النظام HTML نفسه ملايين المرات بينما يستطيع حسابه مرة.

## السياق والقوى المؤثرة

- **تتغير معظم الصفحات أقل بكثير مما تُقرأ.** التوثيق، والمدونات، وصفحات التسويق، والفهارس كثيفة القراءة بمراتب عشرية.
- **الملفات أرخص شيء للتقديم.** تقدم [شبكة توصيل المحتوى](https://en.wikipedia.org/wiki/Content_delivery_network) الملفات الثابتة من مواقع حافة قرب المستخدمين بنطاق غير محدود تقريبًا.
- **أجزاء متحركة أقل تعني انقطاعات أقل.** دون خادم وقت تشغيل أو قاعدة بيانات في مسار الطلب، يبقى القليل ليفشل أو يُهاجم.
- **لا تزال الحداثة مهمة.** يريد المحررون التغييرات حية خلال دقائق، وتتغير بعض البيانات (الأسعار، والمخزون) باستمرار.
- **تستغرق عمليات البناء وقتًا.** عرض 100,000 صفحة مع كل تحرير بطيء ومهدر.
- **بعض المحتوى شخصي.** لا يمكن خَبز تحية تسجيل دخول أو عدد سلة في ملف مشترك.

## الحل

افصل العرض عن التقديم. وقت البناء، يعدّد مولّد كل مسار، ويحمّل البيانات التي يحتاجها كلٌّ منها، ويعرض HTML، ويكتبه في مجلد مخرجات مع الأصول. وترفع خطوة نشر ذلك المجلد إلى استضافة ثابتة وتُبطل الملفات المتغيرة أو تعطيها إصدارات. وتطلق تغييرات المحتوى بناءً جديدًا، إما كاملًا أو للصفحات المتأثرة فقط.

المشاركون:

- **مصادر المحتوى.** ملفات Markdown، أو نظام إدارة محتوى بلا رأس، أو واجهة منتجات برمجية، أو قاعدة بيانات، تُقرأ فقط أثناء البناء.
- **معدِّد المسارات.** ينتج القائمة الكاملة للروابط المراد عرضها، مثلًا واحدًا لكل معرّف دليل.
- **العارض.** قوالب أو مكونات تحوّل البيانات إلى HTML، الكود نفسه الذي ستستخدمه لـ[العرض من جانب الخادم](../العرض-من-جانب-الخادم/).
- **مجلد المخرجات.** HTML، وCSS، وJavaScript، والصور، وخريطة موقع، وإعادات توجيه، جاهزة للرفع.
- **المضيف الثابت أو CDN.** يقدم الملفات مباشرة، بأعمار تخزين مؤقت طويلة للأصول المجزأة وقصيرة لـHTML.
- **مطلق إعادة البناء.** خطاف ويب من نظام إدارة المحتوى، أو دفع git، أو جدول يبدأ بناءً كاملًا أو تدريجيًا.

أي شيء يجب أن يكون شخصيًا أو حيًا يُطبّق فوقها في المتصفح: يجلب سكربت صغير عدد السلة، أو تترطّب جزيرة مؤشر مخزون. وتبقى الصفحة نفسها متطابقة للجميع.

## البنية

```mermaid
flowchart LR
    CMS[(Content sources)] --> Build
    subgraph Build[Build step]
        Routes[Enumerate routes] --> Render[Render HTML per route]
        Render --> Out[dist/ folder]
    end
    Out -->|upload| CDN[CDN edge locations]
    CMS -. webhook on publish .-> Build
    User[Browser] -->|GET /guides/tents| CDN
    User -. optional fetch for live data .-> API[Live API]
```

يقرأ البناء من مصادر المحتوى ويكتب الملفات. ولا تصل الطلبات أبدًا إلى البناء أو مخزن المحتوى؛ تتوقف عند CDN. وحين ينشر محرر، يبدأ خطاف ويب إعادة بناء للمسارات المتأثرة، ويبدّل النشر الملفات الجديدة. وتأتي البيانات الحية أو الشخصية، إن وجدت، من واجهة برمجية منفصلة يستدعيها المتصفح.

## مثال

يولّد سكربت البناء هذا بـTypeScript قسم الأدلة. يعرض كل دليل، ويتخطى الملفات التي لم يتغير محتواها (فيحتفظ CDN بذاكرته المؤقتة وتبقى عمليات النشر صغيرة)، ويكتب خريطة موقع. ولا يستخدم إلا مدمجات Node.

```typescript
// build-guides.ts
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

interface Guide {
  slug: string;
  title: string;
  summary: string;
  bodyHtml: string;   // already sanitized by the CMS
  updatedAt: string;  // ISO 8601
}

const OUT_DIR = "dist";
const SITE = "https://www.outdoor-supply.example";

const escapeHtml = (s: string): string =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

function renderGuide(guide: Guide): string {
  const updated = new Date(guide.updatedAt).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" });
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(guide.title)} | Outdoor Supply Co.</title>
  <meta name="description" content="${escapeHtml(guide.summary)}">
  <link rel="canonical" href="${SITE}/guides/${guide.slug}/">
  <link rel="stylesheet" href="/assets/site.4f9c2a.css">
</head>
<body>
  <main>
    <h1>${escapeHtml(guide.title)}</h1>
    <p><time datetime="${guide.updatedAt}">Updated ${updated}</time></p>
    <article>${guide.bodyHtml}</article>
  </main>
  <script type="module" src="/assets/cart-badge.js"></script>
</body>
</html>`;
}

async function fetchGuides(): Promise<Guide[]> {
  const response = await fetch("https://cms.internal/api/guides?status=published", {
    headers: { authorization: `Bearer ${process.env.CMS_TOKEN ?? ""}` },
  });
  if (!response.ok) throw new Error(`CMS returned ${response.status}`);
  return (await response.json()) as Guide[];
}

async function writeIfChanged(file: string, content: string): Promise<boolean> {
  const existing = await readFile(file, "utf8").catch(() => undefined);
  if (existing === content) return false;
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, content, "utf8");
  return true;
}

export async function buildGuides(onlySlugs?: Set<string>): Promise<string[]> {
  const guides = await fetchGuides();
  const changed: string[] = [];

  for (const guide of guides) {
    if (onlySlugs && !onlySlugs.has(guide.slug)) continue;
    const file = path.join(OUT_DIR, "guides", guide.slug, "index.html");
    if (await writeIfChanged(file, renderGuide(guide))) changed.push(`/guides/${guide.slug}/`);
  }

  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${guides.map((g) => `  <url><loc>${SITE}/guides/${g.slug}/</loc><lastmod>${g.updatedAt}</lastmod></url>`).join("\n")}
</urlset>`;
  if (await writeIfChanged(path.join(OUT_DIR, "sitemap.xml"), sitemap)) changed.push("/sitemap.xml");

  return changed;
}
```

يعمل بناء كامل في التكامل المستمر مع كل دمج. وللتغييرات التحريرية، يعيد معالج خطاف ويب صغير بناء الدليل المنشور فقط ويطهّر تلك الروابط فقط من CDN. وتحل الدالتان `purgeCdnPaths` و`uploadToCdn` محل الواجهة البرمجية لمزوّد استضافتك.

```typescript
// on-publish.ts, runs as a serverless function or a CI job
import { buildGuides } from "./build-guides.js";

interface PublishEvent { type: "guide.published" | "guide.unpublished"; slug: string }

declare function uploadToCdn(paths: string[]): Promise<void>;
declare function purgeCdnPaths(paths: string[]): Promise<void>;

export async function handlePublish(event: PublishEvent): Promise<{ rebuilt: string[] }> {
  if (event.type === "guide.unpublished") {
    // Removing pages safely needs a full build so links and the sitemap stay consistent.
    const rebuilt = await buildGuides();
    await uploadToCdn(rebuilt);
    await purgeCdnPaths([...rebuilt, `/guides/${event.slug}/`]);
    return { rebuilt };
  }

  const rebuilt = await buildGuides(new Set([event.slug]));
  if (rebuilt.length > 0) {
    await uploadToCdn(rebuilt);
    await purgeCdnPaths(rebuilt);
  }
  return { rebuilt };
}
```

JavaScript الوحيد الذي تشحنه صفحة الدليل هو `cart-badge.js`، الذي يجلب عدد سلة الزائر من واجهة برمجية بعد التحميل. وكل ما عدا ذلك ملف يستطيع أي CDN تقديمه في ملّي ثوانٍ، ويستمر في العمل إن تعطل نظام إدارة المحتوى، أو نظام البناء، أو واجهة السلة البرمجية.

## متى تستخدمه

- المحتوى نفسه لكل زائر ويتغير أقل بكثير مما يُقرأ: التوثيق، والمدونات، ومواقع التسويق، ومراكز المساعدة، والأدلة، وسجلات التغييرات.
- تحتاج النجاة من قفزات الحركة دون توسيع الخوادم، أو تريد تكاليف استضافة بالكاد تتحرك مع الحركة.
- تريد سطح هجوم أدنى وتوافرًا عاليًا جدًا، بلا خادم تطبيق في مسار الطلب.
- عدد الصفحات محدود ويمكن تعداده وقت البناء.
- يستطيع المحررون قبول دخول التغييرات حيز التنفيذ بعد بناء، عادةً من ثوانٍ إلى دقائق.

## متى لا تستخدمه

- الصفحات مخصصة، أو معتمدة على الصلاحيات، أو مبنية من معاملات استعلام بتركيبات غير محدودة (نتائج البحث، وصفحات الحساب). استخدم [العرض من جانب الخادم](../العرض-من-جانب-الخادم/).
- يجب أن تكون البيانات حديثة للثانية، مثل مستويات المخزون، أو عروض المزادات، أو النتائج الحية، وهي المحتوى الرئيسي للصفحة.
- للموقع ملايين الصفحات التي تتغير باستمرار، فحتى عمليات البناء التدريجية لا تستطيع المواكبة. فكّر في العرض عند الطلب مع التخزين المؤقت بدلًا من ذلك.
- يحتاج فريق المحتوى معاينة فورية للمسودات غير المنشورة وليست لديك بيئة معاينة منفصلة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| أسرع استجابة ممكنة: ملفات من ذاكرة حافة قريبة | المحتوى قديم بين التغيير والبناء التالي |
| يتوسع مع الحركة بكلفة شبه معدومة | ينمو وقت البناء مع عدد الصفحات؛ وتحتاج المواقع الكبيرة عمليات بناء تدريجية |
| نقاط فشل وقت تشغيل قليلة جدًا والقليل للهجوم عليه | تحتاج البيانات الشخصية أو الحية منطقًا منفصلًا على جانب العميل أو الحافة |
| استضافة بسيطة، وتراجع سهل بإعادة نشر بناء أقدم | يجب معرفة كل رابط ممكن وقت البناء |
| تعمل الصفحات دون JavaScript وقابلة للزحف تافهًا | يحتاج حذف الصفحات أو إعادة تسميتها عناية بإعادات التوجيه والذاكرة المؤقتة |

التوتر المحوري بين الحداثة والكلفة. يجعل العرض وقت البناء كل طلب شبه مجاني، ويعني أن كل صفحة لقطة من البيانات وقت البناء. وتدعك عمليات البناء التدريجية، وإعادة التحقق عند الطلب، والجلب الصغير على جانب العميل للأجزاء الحية تقايض قليلًا من التعقيد بكثير من الحداثة. وحين يحتاج معظم الصفحة أن يكون حديثًا، فأنت تقاتل النمط وينبغي أن تعرض لكل طلب.

## ملاحظات التنفيذ

- **أعطِ الأصول إصدارات، لا HTML.** أعطِ CSS وJavaScript أسماء ملفات مجزأة بالمحتوى بأعمار تخزين مؤقت لسنة؛ وأعطِ HTML أعمارًا قصيرة أو طهّره عند النشر.
- **اجعل عمليات البناء تدريجية.** تتبّع المحتوى الذي تعتمد عليه كل صفحة، وأعد بناء الصفحات المتأثرة فقط، وتخطَّ كتابة المخرجات غير المتغيرة كما يفعل المثال.
- **فكّر في إعادة التوليد عند الطلب.** تعرض Incremental Static Regeneration في Next.js والميزات المماثلة صفحة عند أول طلب، وتخزّنها مؤقتًا، وتعيد توليدها في الخلفية بعد وقت أو عند الطلب. وهذا يمزج SSG بسلوك [التخزين المؤقت بالقراءة عبره](../التخزين-المؤقت-بالقراءة-عبره/).
- **أبقِ عمليات النشر ذرية.** ارفع بناءً كاملًا تحت بادئة جديدة وبدّل الحركة دفعة واحدة، حتى لا يرى الزوار أبدًا مزيجًا من الصفحات القديمة والجديدة.
- **خطط للحذف.** ولّد إعادات توجيه للصفحات المعاد تسميتها وصفحة 404؛ وطهّر الروابط المزالة من CDN.
- **أضف التفاعلية باقتصاد.** رطّب فقط الأجزاء التي تحتاجها، باستخدام [معمارية الجزر](../معمارية-الجزر/) أو [التحسين التدريجي](../التحسين-التدريجي/) العادي.
- **أفشل البناء بصوت عالٍ.** ينبغي أن يوقف خطأ في واجهة المحتوى البرمجية النشر، لا أن ينشر نصف موقع.

## استخدامات معروفة

- Jekyll (المحرك وراء GitHub Pages)، وHugo، وEleventy مولّدات مواقع ثابتة واسعة الاستخدام.
- يولّد Astro، وGatsby، وNext.js (بالتصدير الثابت أو Incremental Static Regeneration) صفحات ثابتة من المكونات.
- تنشر Docusaurus وأدوات توثيق كثيرة أخرى توثيق المنتجات مواقع ثابتة.
- GitHub Pages، وNetlify، وCloudflare Pages، وAmazon S3 مع CloudFront مضيفات شائعة للمواقع المولّدة.

## أنماط ذات صلة

- [العرض من جانب الخادم](../العرض-من-جانب-الخادم/): العرض نفسه لكل طلب؛ استخدمه حين تختلف الصفحات لكل زائر أو يجب أن تكون حديثة.
- [معمارية الجزر](../معمارية-الجزر/): تضيف مناطق تفاعلية إلى الصفحات الثابتة دون ترطيب الصفحة كاملة.
- [التحسين التدريجي](../التحسين-التدريجي/): HTML الثابت هو الأساس الذي تحسّنه السكربتات.
- [التخزين المؤقت بالقراءة عبره](../التخزين-المؤقت-بالقراءة-عبره/): نظير وقت التشغيل لإعادة التوليد الثابت عند الطلب.
- [التخزين المؤقت الجانبي](../التخزين-المؤقت-الجانبي/): طريقة أخرى لتجنب عمل العرض المتكرر، وقت الطلب بدلًا من وقت البناء.
- [غلاف التطبيق](../غلاف-التطبيق/): إطار ثابت مخزّن مؤقتًا للتطبيقات المعروضة على العميل، بدلًا من صفحات محتوى مبنية مسبقًا.

## المراجع وقراءات إضافية

- Jason Miller وAddy Osmani، «Rendering on the Web»، web.dev. <https://web.dev/articles/rendering-on-the-web>
- Lydia Hallie وAddy Osmani، «Static Rendering»، في *Learning Patterns*، patterns.dev.
- Mathias Biilmann وPhil Hawksworth، *Modern Web Development on the JAMstack*، O'Reilly Media، 2019.
- توثيق Next.js، «Incremental Static Regeneration (ISR)». <https://nextjs.org/docs/app/guides/incremental-static-regeneration>
- موقع مجتمع Jamstack. <https://jamstack.org/>
- توثيق Eleventy. <https://www.11ty.dev/>
- توثيق Hugo. <https://gohugo.io/>
- ويكيبيديا، «Static site generator». <https://en.wikipedia.org/wiki/Static_site_generator>
- ويكيبيديا، «Static web page». <https://en.wikipedia.org/wiki/Static_web_page>
