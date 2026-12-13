---
title: معمارية الجزر
slug: معمارية-الجزر
category: user-interface
kind: pattern
summary: اعرض الصفحة HTML ثابتًا على الخادم ولا تُرطّب إلا المناطق التفاعلية الصغيرة، كلٌّ منها جزيرة مستقلة، بدلًا من إقلاع تطبيق JavaScript للصفحة كاملة.
aliases:
  - معمارية الجزر
  - جزر المكونات
  - الترطيب الجزئي
  - Islands Architecture
  - Component Islands
  - Partial Hydration
tags:
  - rendering
  - hydration
  - web-performance
  - javascript
related:
  - العرض-من-جانب-الخادم
  - توليد-المواقع-الثابتة
  - التحسين-التدريجي
  - الواجهات-الأمامية-المصغرة
  - التحميل-الكسول
  - غلاف-التطبيق
---
# معمارية الجزر

## ملخص

تعامل معمارية الجزر صفحة الويب بحرًا من HTML ثابت معروض على الخادم فيه بضع جزر من التفاعلية. كل جزيرة مكوّن قائم بذاته يشحن JavaScript الخاص به ويترطّب بنفسه، وفق جدوله الخاص. ويبقى كل ما عدا ذلك في الصفحة HTML عاديًا لا يكلّف المتصفح شيئًا لتشغيله.

## أسماء أخرى

جزر المكونات (Component Islands)، المصطلح الذي صاغته Katie Sylor-Miller من Etsy عام 2019. ويصف الترطيب الجزئي (Partial Hydration) والترطيب الانتقائي (Selective Hydration) التقنية الجوهرية: ترطيب أجزاء من الصفحة بدلًا منها كلها.

## الغرض

تسليم صفحات كثيفة المحتوى بسرعة HTML الثابت مع إبقاء تفاعلية غنية حيث تُحتاج، بجعل كلفة JavaScript متناسبة مع الأجزاء التفاعلية من الصفحة بدلًا من الصفحة ككل.

## المشكلة

تخيّل صفحة منتج لمتجر معدات خارجية. لها ترويسة، ومسار تنقل، ووصف طويل، ومواصفات، ومعرض صور، ومنتقي مقاسات بزر «أضف إلى السلة»، ومراجعات العملاء، وتذييل. ربما 10 بالمئة منها يتفاعل مع مدخلات المستخدم.

بناها الفريق بإعداد [العرض من جانب الخادم](../العرض-من-جانب-الخادم/) نموذجي لإطار مكونات. يعرض الخادم الصفحة كاملة HTML، فتصل بسرعة. ثم ينزّل المتصفح JavaScript لكل مكوّن في الصفحة، بما في ذلك الوصف والتذييل، و[يرطّب](https://en.wikipedia.org/wiki/Hydration_(web_development)) الشجرة كاملة: يعيد تشغيل كل مكوّن لإرفاق معالجات الأحداث وإعادة بناء الحالة في الذاكرة. وعلى هاتف متوسط، يستغرق ذلك عدة ثوانٍ. وطوال ذلك الوقت يكون زر «أضف إلى السلة» مرئيًا وميتًا، وتضيع النقرات أو تتأخر. ويبدو مقياس Interaction to Next Paint، أحد Core Web Vitals، رهيبًا.

المشكلة بنيوية. الترطيب في النموذج الكلاسيكي كل شيء أو لا شيء: جذر واحد، وحزمة واحدة، ومرور واحد. وتدفع الأجزاء الثابتة من الصفحة ضريبة JavaScript نفسها التي تدفعها التفاعلية.

## السياق والقوى المؤثرة

- **معظم المحتوى ثابت.** المقالات، وأوصاف المنتجات، والتوثيق، وصفحات التسويق نص وصور في الغالب لا تتغير أبدًا بعد العرض.
- **لا تزال التفاعلية جوهرية.** تحتاج السلال، ومربعات البحث، والدوّارات، ونماذج التعليقات كودًا حقيقيًا على جانب العميل.
- **JavaScript أغلى بايت.** يجب تنزيله، وتحليله، وترجمته، وتنفيذه على الخيط الرئيسي، والهواتف أبطأ بكثير في ذلك من الحواسيب المحمولة.
- **يحب المطورون المكونات.** تريد الفرق كتابة الصفحة كاملة بنموذج مكونات واحد، بتخطيطات وخصائص مشتركة، بدلًا من التحول إلى سكربتات مكتوبة يدويًا.
- **ليست كل جزيرة عاجلة.** زر السلة مهم فورًا؛ ودوّار مراجعات أسفل الصفحة بكثير يستطيع الانتظار حتى يُمرر إلى المرأى.
- **الجزر معزولة.** إن تشاركت الجزر حالة عميل كثيرة، تقاومك المعمارية.

## الحل

اعرض الصفحة كاملة على الخادم (وقت الطلب أو وقت البناء) إلى HTML. وأثناء العرض، علّم كل مكوّن تفاعلي جزيرةً: أصدر HTML المعروض على الخادم له مع عنصر نائب يسجل أي مكوّن هو، وخصائصه المسلسلة، ومتى ينبغي أن يترطّب. واشحن سكربت تحميل صغيرًا يجد العناصر النائبة، ولكلٍّ منها، يحمّل كود ذلك المكوّن فقط ويرطّب تلك الشجرة الفرعية فقط.

المشاركون:

- **الغلاف الثابت.** HTML المعروض على الخادم للصفحة، بما فيه HTML الابتدائي لكل جزيرة. ولا يشحن JavaScript خاصًا به.
- **الجزيرة.** مكوّن تفاعلي بوحدة مدخلية خاصة وخصائص مسلسلة. يترطّب باستقلال عن الجزر الأخرى.
- **علامة الجزيرة.** عنصر أو مجموعة سمات في HTML تسمّي المكوّن، وتحمل خصائصه، وتصرّح باستراتيجية الترطيب.
- **محمّل الجزر.** سكربت عميل صغير يكتشف العلامات ويجدول الترطيب: فورًا، أو حين يكون المتصفح خاملًا، أو حين تصبح الجزيرة مرئية، أو حين يطابق استعلام وسائط.
- **العارض.** الكود على جانب الخادم (كثيرًا إطار مثل Astro أو Fresh) الذي يعرض المكونات ويصدر العلامات.

يقارن Jason Miller، الذي نشر المصطلح عام 2020، هذا بالترطيب التدريجي لتطبيق واحد: الجزر جذور منفصلة، فلا تستطيع جزيرة بطيئة أو مكسورة حجب أخرى، ولا يصبح المحتوى الثابت أبدًا جزءًا من أي شجرة JavaScript.

## البنية

```mermaid
flowchart LR
    subgraph Server
        Page[Page template] --> Renderer
        Renderer --> HTML[HTML with island markers]
    end
    HTML --> Browser
    subgraph Browser
        Static[Static HTML: header, text, footer]
        I1[Island: AddToCart, hydrate on load]
        I2[Island: Reviews, hydrate when visible]
        Loader[Island loader]
    end
    Loader -->|"import('/islands/add-to-cart.js')"| I1
    Loader -->|"IntersectionObserver, then import"| I2
```

ينتج الخادم HTML كاملًا، فالصفحة مقروءة قبل تشغيل أي سكربت. ويمسح المحمّل بحثًا عن العلامات، ولكل جزيرة يطبق الاستراتيجية المصرّح بها. تُحمّل جزيرة «أضف إلى السلة» فورًا. وتنتظر جزيرة المراجعات استدعاءً راجعًا من [IntersectionObserver](https://developer.mozilla.org/en-US/docs/Web/API/Intersection_Observer_API)، فلا يُنزّل كودها أبدًا إن غادر المتسوق قبل التمرير. ولا تُرطّب الترويسة، والوصف، والتذييل إطلاقًا.

## مثال

تنفذ أطر مثل Astro الجزر نيابة عنك، لكن الآلية صغيرة بما يكفي لإظهارها مباشرة. أولًا، يعرض مساعد على جانب الخادم علامة جزيرة حول HTML الخادم للمكوّن. وتُسلسل الخصائص JSON في سمة وتُهرَّب.

```typescript
// server/islands.ts
export type HydrationStrategy = "load" | "idle" | "visible";

const escapeAttribute = (value: string): string =>
  value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");

export function island<P extends object>(
  name: string,
  props: P,
  serverHtml: string,
  strategy: HydrationStrategy = "load",
): string {
  return `<div data-island="${name}" data-strategy="${strategy}" data-props="${escapeAttribute(
    JSON.stringify(props),
  )}">${serverHtml}</div>`;
}

// server/product-page.ts
import { island } from "./islands.js";
import { renderAddToCart } from "../islands/add-to-cart.js";
import { renderReviews } from "../islands/reviews.js";

interface Product {
  sku: string;
  name: string;
  descriptionHtml: string;
  sizes: string[];
  reviewCount: number;
}

export function renderProductPage(product: Product): string {
  const cartProps = { sku: product.sku, sizes: product.sizes };
  const reviewProps = { sku: product.sku, total: product.reviewCount };
  return `<!doctype html>
<html lang="en">
<head><title>${product.name}</title><script type="module" src="/islands/loader.js"></script></head>
<body>
  <h1>${product.name}</h1>
  <article>${product.descriptionHtml}</article>
  ${island("add-to-cart", cartProps, renderAddToCart(cartProps), "load")}
  ${island("reviews", reviewProps, renderReviews(reviewProps), "visible")}
</body>
</html>`;
}
```

تصدّر كل وحدة جزيرة عارض خادم ينتج HTML عاديًا، ودالة `hydrate` تبعث الحياة في HTML نفسه في المتصفح. وHTML الخادم مفيد حتى لو لم يحدث الترطيب أبدًا: هنا، هو نموذج حقيقي يرسل إلى نقطة السلة.

```typescript
// islands/add-to-cart.ts
export interface AddToCartProps { sku: string; sizes: string[] }

export function renderAddToCart({ sku, sizes }: AddToCartProps): string {
  const options = sizes.map((s) => `<option value="${s}">${s}</option>`).join("");
  return `<form method="post" action="/cart">
    <input type="hidden" name="sku" value="${sku}">
    <select name="size">${options}</select>
    <button type="submit">Add to cart</button>
    <output aria-live="polite"></output>
  </form>`;
}

export function hydrate(root: HTMLElement, props: AddToCartProps): void {
  const form = root.querySelector("form")!;
  const status = root.querySelector("output")!;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const size = new FormData(form).get("size");
    const response = await fetch("/api/cart/items", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sku: props.sku, size, quantity: 1 }),
    });
    status.textContent = response.ok ? "Added to your cart." : "Could not add the item. Please try again.";
  });
}
```

المحمّل السكربت الوحيد الذي تتضمنه كل صفحة. يعيّن أسماء الجزر إلى وحدات مستوردة ديناميكيًا، فيكون كود كل جزيرة قطعة منفصلة.

```typescript
// islands/loader.ts
type IslandModule = { hydrate: (root: HTMLElement, props: unknown) => void };

const registry: Record<string, () => Promise<IslandModule>> = {
  "add-to-cart": () => import("./add-to-cart.js") as Promise<IslandModule>,
  reviews: () => import("./reviews.js") as Promise<IslandModule>,
};

async function hydrateIsland(root: HTMLElement): Promise<void> {
  const name = root.dataset.island ?? "";
  const load = registry[name];
  if (!load) return console.warn(`Unknown island "${name}"`);
  try {
    const module = await load();
    module.hydrate(root, JSON.parse(root.dataset.props ?? "{}"));
  } catch (error) {
    console.error(`Island "${name}" failed to hydrate; server HTML stays in place`, error);
  }
}

function schedule(root: HTMLElement): void {
  switch (root.dataset.strategy) {
    case "idle":
      if ("requestIdleCallback" in window) requestIdleCallback(() => void hydrateIsland(root));
      else setTimeout(() => void hydrateIsland(root), 200);
      break;
    case "visible": {
      const observer = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer.disconnect();
          void hydrateIsland(root);
        }
      }, { rootMargin: "200px" });
      observer.observe(root);
      break;
    }
    default:
      void hydrateIsland(root);
  }
}

document.querySelectorAll<HTMLElement>("[data-island]").forEach(schedule);
```

في هذه الصفحة، ينزّل المتصفح المحمّل وجزيرة السلة فورًا، وجزيرة المراجعات فقط إن مرر المتسوق قربها، ولا شيء إطلاقًا للعنوان والوصف. ويترك الفشل في جزيرة HTML الخادم في مكانه ولا يؤثر في الأخرى.

## متى تستخدمه

- المواقع كثيفة المحتوى: النشر، والتوثيق، والتسويق، وصفحات المنتجات والفئات في التجارة الإلكترونية، والمدونات.
- الصفحات التي مناطقها التفاعلية صغيرة، وقليلة، ومستقلة في الغالب عن بعضها.
- الجماهير على هواتف أو شبكات بطيئة، حيث يهيمن وقت تنفيذ JavaScript على الاستجابة.
- تريد نموذج كتابة بالمكونات دون دفع ثمن العرض على جانب العميل للصفحة كاملة.
- الظهور في محركات البحث والرسم الأول السريع مهمان بقدر التفاعلية.

## متى لا تستخدمه

- التطبيقات عالية التفاعلية مثل المحررات، ولوحات المعلومات، والدردشة، وأدوات التصميم، حيث معظم الشاشة ذات حالة. يلائم [تطبيق صفحة واحدة](https://en.wikipedia.org/wiki/Single-page_application) أو العرض على الخادم الكامل مع الترطيب أفضل.
- تحتاج الجزر مشاركة حالة كثيرة، مثل لوحة مرشحات تعيد كتابة شبكة نتائج مع كل ضغطة مفتاح. تنسيق جزر كثيرة يكلّف أكثر من جذر واحد.
- التنقل على جانب العميل مع حالة مستمرة عبر الصفحات متطلب جوهري (مثلًا مشغّل موسيقى يستمر في التشغيل). صفحات الجزر عادةً تطبيقات متعددة الصفحات.
- فريقك ملتزم بإطار لا يستطيع عارض الخادم فيه إصدار جذور مستقلة، وكلفة التحول تتجاوز مكسب الأداء.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تتدرج كلفة JavaScript مع التفاعلية، لا مع حجم الصفحة | تحتاج مشاركة الحالة بين الجزر سباكة صريحة (أحداث، ومخازن، وروابط) |
| رسم أول سريع وتفاعلية مبكرة للأجزاء المهمة | تنقلات صفحة كاملة افتراضيًا؛ وتتطلب الانتقالات الشبيهة بالتطبيقات عملًا إضافيًا |
| يعمل المحتوى الثابت دون JavaScript وقابل للفهرسة بالكامل | تحديد حدود الجزر واستراتيجياتها مهمة تصميم قائمة بذاتها |
| تفشل الجزر باستقلال | تكرر كل جزيرة جزءًا من بيئة تشغيل الإطار ما لم يشاركها المجمّع |
| تتجنب الاستراتيجيات الكسولة تحميل كود لا يحتاجه المستخدم أبدًا | أدوات أقل نضجًا وأمثلة أقل من أطر تطبيقات الصفحة الواحدة |

التوتر المحوري بين الأداء على مستوى الصفحة والتماسك على مستوى التطبيق. تجعل شجرة واحدة مرطّبة الحالة عبر المكونات، والانتقالات، والتوجيه سهلة، وتتقاضى ثمن ذلك مع كل مشاهدة صفحة. وتجعل الجزر كل صفحة رخيصة، وتدفع كلفة التنسيق عليك كلما احتاج جزءان تفاعليان التحدث. اختر الجزر حين تكون الصفحة وثيقة في الغالب؛ واختر تطبيقًا واحدًا حين تكون الصفحة تطبيقًا في الغالب.

## ملاحظات التنفيذ

- **اجعل HTML الخادم ذا معنى.** اعرض نماذج وروابط حقيقية داخل الجزر حتى تعمل قبل الترطيب. هذا [التحسين التدريجي](../التحسين-التدريجي/) مطبقًا لكل مكوّن.
- **هرّب الخصائص المسلسلة.** تنتقل الخصائص عبر سمات HTML أو JSON مضمّن؛ هرّبها، ولا تسلسل الأسرار أبدًا.
- **اختر الاستراتيجيات عمدًا.** رطّب عناصر التحكم أعلى الصفحة عند التحميل، وعناصر الواجهة أسفلها عند الظهور، والإضافات الشبيهة بالتحليلات عند الخمول.
- **شارك الحالة عبر المنصة.** تعمل أحداث DOM المخصصة، أو الرابط، أو مخزن إشارات مشترك صغير عبر الجزر. وإن احتاجت الجزر مزامنة ثنائية الاتجاه مستمرة، ادمجها في جزيرة واحدة.
- **انتبه لعدم تطابق الترطيب.** يجب أن يعرض الخادم والعميل الترميز نفسه للخصائص نفسها؛ والتواريخ، والمعرّفات العشوائية، وتنسيق الإعدادات المحلية متهمون شائعون.
- **جزر الخادم تعكس الفكرة.** تدع بعض الأطر أيضًا صفحة ثابتة في الغالب تؤجل منطقة صغيرة مخصصة إلى طلب خادم لاحق، ما يقرن الجزر بـ[توليد المواقع الثابتة](../توليد-المواقع-الثابتة/) والتخزين المؤقت.

## استخدامات معروفة

- يبني Astro الصفحات HTML ثابتًا افتراضيًا ويرطّب المكونات المعلّمة بالتوجيهات `client:load`، أو `client:idle`، أو `client:visible`، أو `client:media`.
- يعرض Fresh، إطار ويب لـDeno، على الخادم ولا يشحن JavaScript إلا للمكونات الموضوعة في مجلد الجزر لديه.
- عمل معمارية الواجهة الأمامية في Etsy هو حيث استخدمت Katie Sylor-Miller مصطلح «جزر المكونات» أول مرة، كما ينسب Jason Miller.
- يقدم Eleventy مكوّن ويب `is-land` للترطيب على طراز الجزر في المواقع الثابتة.

## أنماط ذات صلة

- [العرض من جانب الخادم](../العرض-من-جانب-الخادم/): ينتج HTML؛ يرطّب العرض على الخادم الكلاسيكي كله، وترطّب الجزر أجزاءً فقط.
- [توليد المواقع الثابتة](../توليد-المواقع-الثابتة/): تعمل الجزر جيدًا على الصفحات المعروضة وقت البناء.
- [التحسين التدريجي](../التحسين-التدريجي/): المبدأ الذي تطبقه الجزر بدقة المكوّن.
- [الواجهات الأمامية المصغرة](../الواجهات-الأمامية-المصغرة/): تركّب أيضًا أجزاء مستقلة من صفحة، لكن لإعطاء الفرق استقلالية لا لتوفير JavaScript.
- [التحميل الكسول](../التحميل-الكسول/): فكرة التأجيل وراء استراتيجيتي الترطيب عند الظهور وعند الخمول.
- [غلاف التطبيق](../غلاف-التطبيق/): التركيز المعاكس، تخزين غلاف JavaScript مؤقتًا للتنقل الشبيه بالتطبيقات.

## المراجع وقراءات إضافية

- Jason Miller، «Islands Architecture»، jasonformat.com، 2020. <https://jasonformat.com/islands-architecture/>
- Lydia Hallie وAddy Osmani، «Islands Architecture»، في *Learning Patterns*، patterns.dev.
- Jason Miller وAddy Osmani، «Rendering on the Web»، web.dev. <https://web.dev/articles/rendering-on-the-web>
- توثيق Astro، «Islands architecture». <https://docs.astro.build/en/concepts/islands/>
- توثيق Astro، «Template directives reference». <https://docs.astro.build/en/reference/directives-reference/>
- توثيق Fresh. <https://fresh.deno.dev/>
- web.dev، «Interaction to Next Paint (INP)». <https://web.dev/articles/inp>
- ويكيبيديا، «Hydration (web development)». <https://en.wikipedia.org/wiki/Hydration_(web_development)>
