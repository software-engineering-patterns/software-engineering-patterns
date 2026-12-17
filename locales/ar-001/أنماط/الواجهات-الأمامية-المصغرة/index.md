---
title: الواجهات الأمامية المصغرة
slug: الواجهات-الأمامية-المصغرة
category: user-interface
kind: pattern
summary: قسّم الواجهة الأمامية للويب إلى تطبيقات تُبنى وتُنشر باستقلال، يملك كلًّا منها فريق واحد من الطرف إلى الطرف، وركّبها في تجربة واحدة في المتصفح أو على الخادم.
aliases:
  - الواجهات الأمامية المصغرة
  - الواجهات الأمامية المصغّرة
  - Micro-Frontends
  - Micro Frontends
  - Microfrontends
tags:
  - frontend-architecture
  - team-topology
  - independent-deployment
  - composition
related:
  - معمارية-الخدمات-المصغرة
  - واجهات-خلفية-للواجهات-الأمامية
  - غلاف-التطبيق
  - قانون-كونواي
  - الفريق-المتوافق-مع-التدفق
  - تطبيق-شجرة-التين-الخانقة
  - الكتلة-الأحادية-المعيارية
  - العرض-من-جانب-الخادم
---
# الواجهات الأمامية المصغرة

## ملخص

تطبق الواجهات الأمامية المصغّرة الفكرة وراء الخدمات المصغّرة على واجهة المستخدم. بدلًا من قاعدة كود أمامية كبيرة واحدة يحررها كل فريق، تقسم الواجهة على خطوط العمل إلى تطبيقات أصغر تُبنى، وتُختبر، وتُنشر باستقلال، ثم تركّبها فيما يراه المستخدم منتجًا واحدًا. ويملك كل فريق شريحة من المنتج من قاعدة البيانات إلى البكسلات.

## أسماء أخرى

Micro Frontends، وMicrofrontends. وتصف بعض الفرق نكهة محددة، مثل «الشرائح العمودية» أو «تكامل الواجهة الأمامية عبر مكونات الويب»، لكنها خيارات تنفيذ ضمن النمط نفسه.

## الغرض

تمكين عدة فرق مستقلة من شحن أجزاء من منتج ويب واحد وفق جداولها الخاصة، بقراراتها التقنية الخاصة، دون أن يصبح قطار إصدار أمامي مشترك عنق الزجاجة.

## المشكلة

تخيّل بائع تجزئة إلكترونيًا بخمسة فرق منتج: البحث، وتفاصيل المنتج، والدفع، والحساب، والتوصيات. على الخلفية يشغّلون أصلًا خدمات منفصلة. وعلى الواجهة الأمامية يتشاركون [تطبيق صفحة واحدة](https://en.wikipedia.org/wiki/Single-page_application) واحدًا بمستودع واحد، وبناء واحد، وشجرة اعتماديات واحدة، وخط نشر واحد.

يحتاج كل إصدار الآن الواجهة الأمامية كاملة خضراء. لا يستطيع فريق الدفع شحن إصلاح لنموذج دفع حتى ينهي فريق البحث إعادة هيكلة مدموجة نصفيًا. ويتطلب ترقية إطار واجهة المستخدم جهدًا منسقًا عبر الفرق الخمسة. وتنمو الحزمة كل ربع سنة لأن لا أحد يشعر بالمسؤولية عن الكل. وملكية المجلدات المشتركة مثل `components/` و`utils/` ضبابية، فيحررها الجميع ولا يجرؤ أحد على حذف أي شيء.

أعطى تقسيم الخلفية الفرق استقلالية، وسلبتها الواجهة الأمامية بهدوء مرة أخرى. لديك [الكتلة الأحادية الموزعة](../الكتلة-الأحادية-الموزعة/) معكوسًا: خدمات مستقلة تجلس خلف واجهة واحدة قابلة للنشر.

## السياق والقوى المؤثرة

- **استقلالية الفرق مقابل تماسك المنتج.** تريد الفرق الاختيار، والبناء، والشحن بحرية. ويريد المستخدمون منتجًا واحدًا متسقًا بمظهر واحد، وتنقل واحد، وتسجيل دخول واحد.
- **يتسرب الشكل التنظيمي إلى البرمجيات.** يقول [قانون Conway](https://en.wikipedia.org/wiki/Conway%27s_law) إن النظام سيعكس بنية التواصل. والواجهة الأمامية الواحدة التي يملكها الجميع تميل إلى ألا يملكها أحد.
- **للنشر المستقل كلفة وقت تشغيل.** قد تحمل كل حزمة مبنية منفصلة نسختها الخاصة من إطار، وأنماطها الخاصة، وجلب بياناتها الخاص.
- **لا تزال الأشياء المشتركة تحتاج مشاركة.** تقطع رموز التصميم، والمصادقة، والتحليلات، والتوجيه عبر كل فريق.
- **قد يحدث التكامل وقت البناء، أو على الخادم، أو على الحافة، أو في المتصفح.** لكل نقطة خصائص كمون، وتخزين مؤقت، واقتران مختلفة.
- **نادرًا ما تكون الهجرة من أرض بكر.** تتبنى معظم الفرق النمط للهروب من كتلة واحدة قائمة، فيجب أن تتعايش المقاربة مع الكود الموروث وقتًا طويلًا.

## الحل

فكّك واجهة المستخدم حسب قدرة العمل، لا حسب الطبقة التقنية. كل واجهة أمامية مصغّرة تطبيق قائم بذاته يعرض جزءًا واحدًا من المنتج (صفحة، أو منطقة من صفحة، أو عنصر واجهة) ويملكه فريق واحد، ويُفضّل أن يكون الفريق نفسه الذي يملك خدمات الخلفية وراءه. وتركّبها حاوية رقيقة، تُسمّى كثيرًا الغلاف أو المضيف، وقت التشغيل.

المشاركون:

- **الحاوية (الغلاف).** تملك إطار الصفحة، والتوجيه على المستوى الأعلى، والمصادقة، وقرار أي واجهة أمامية مصغّرة تظهر أين. وينبغي أن تحتوي أقل منطق عمل ممكن.
- **الواجهات الأمامية المصغّرة.** حزم تُبنى وتُنشر باستقلال، يكشف كلٌّ منها عقد دورة حياة صغيرًا مستقرًا (عادةً `mount` و`unmount`، أو عنصرًا مخصصًا).
- **البيان أو السجل.** بحث وقت التشغيل من اسم الواجهة الأمامية المصغّرة إلى رابط بنائها الحالي، فيستطيع فريق النشر دون إعادة نشر الحاوية.
- **قناة التواصل.** طريقة ضيقة عمدًا لتتحدث الواجهات الأمامية المصغّرة: تغييرات الرابط، أو أحداث DOM المخصصة، أو ناقل نشر واشتراك صغير. وتُتجنب الحالة المشتركة القابلة للتغيير.
- **نظام التصميم المشترك.** مكتبة رموز ومكونات ذات إصدارات تعطي المنتج مظهرًا متسقًا دون اقتران عمليات النشر.

القاعدة الحاسمة من كتابة Cam Jackson على martinfowler.com أن الفرق تتكامل وقت التشغيل عبر عقود صريحة، لا باستيراد كود مصدر بعضها وقت البناء. فالتكامل وقت البناء عبر حزم npm يعطيك كودًا معياريًا لكنه يعيد الإصدار المتزامن.

## البنية

```mermaid
flowchart TB
    Browser[Browser] --> Shell[Container shell]
    Shell --> Manifest[(Manifest: name to bundle URL)]
    Shell -->|"/search"| Search[Search micro-frontend]
    Shell -->|"/product/:id"| Product[Product micro-frontend]
    Shell -->|"/checkout"| Checkout[Checkout micro-frontend]
    Search --> SearchAPI[Search service]
    Product --> CatalogAPI[Catalog service]
    Checkout --> OrdersAPI[Orders service]
    Search -. custom events .-> Shell
    Checkout -. custom events .-> Shell
```

يحمّل المتصفح الغلاف، الذي يجلب بيانًا يسرد رابط الحزمة الحالي لكل واجهة أمامية مصغّرة. وعند التنقل، يقرر الغلاف أي واجهة أمامية مصغّرة تملك المسار، ويحمّل حزمتها إن لزم، ويستدعي دالة `mount` الخاصة بها بعنصر DOM وكائن سياق صغير. وتتحدث كل واجهة أمامية مصغّرة إلى خلفيتها الخاصة، كثيرًا عبر طبقة [واجهات خلفية للواجهات الأمامية](../واجهات-خلفية-للواجهات-الأمامية/)، وتعلن الحقائق الشاملة (مثل «أُضيف بند إلى السلة») عبر أحداث مخصصة يستطيع الغلاف أو الواجهات الأمامية المصغّرة الأخرى الاستماع إليها.

## مثال

العقد أهم أثر، فابدأ منه. تصدّر الوحدة المدخلية لكل واجهة أمامية مصغّرة دالة `mount` تعيد دالة `unmount`.

```typescript
// contract.ts, published as a tiny versioned package shared by all teams
export interface MountContext {
  basePath: string;                 // the route prefix this app owns
  locale: string;
  getAccessToken: () => Promise<string>;
  navigate: (path: string) => void; // ask the shell to change routes
}

export type Unmount = () => void;

export interface MicroFrontendModule {
  mount(element: HTMLElement, context: MountContext): Unmount | Promise<Unmount>;
}

export interface CartItemAddedDetail {
  sku: string;
  quantity: number;
}

declare global {
  interface WindowEventMap {
    "cart:item-added": CustomEvent<CartItemAddedDetail>;
  }
}
```

يقرأ الغلاف بيانًا عند البدء، ويعيّن المسارات إلى الواجهات الأمامية المصغّرة، ويحمّل الحزم بـ`import()` الديناميكية الأصلية، فيستطيع كل فريق نشر حزمة جديدة وتحديث البيان دون لمس الغلاف.

```typescript
// shell.ts
import type { MicroFrontendModule, MountContext, Unmount } from "@shop/mfe-contract";

interface ManifestEntry {
  name: string;
  routePrefix: string;
  entryUrl: string; // for example https://cdn.example.com/checkout/2024-06-12.3/entry.js
}

class MicroFrontendHost {
  private current?: { name: string; unmount: Unmount };
  private readonly cache = new Map<string, Promise<MicroFrontendModule>>();

  constructor(
    private readonly outlet: HTMLElement,
    private readonly manifest: ManifestEntry[],
    private readonly baseContext: Omit<MountContext, "basePath">,
  ) {}

  async show(pathname: string): Promise<void> {
    const entry = this.manifest
      .filter((e) => pathname.startsWith(e.routePrefix))
      .sort((a, b) => b.routePrefix.length - a.routePrefix.length)[0];

    if (!entry) {
      this.outlet.textContent = "Page not found";
      return;
    }
    if (this.current?.name === entry.name) return; // the app handles its own sub-routes

    this.current?.unmount();
    this.current = undefined;
    this.outlet.replaceChildren();

    try {
      const module = await this.load(entry);
      const unmount = await module.mount(this.outlet, {
        ...this.baseContext,
        basePath: entry.routePrefix,
      });
      this.current = { name: entry.name, unmount };
    } catch (error) {
      console.error(`Failed to load micro-frontend "${entry.name}"`, error);
      this.outlet.textContent = "This part of the store is temporarily unavailable.";
    }
  }

  private load(entry: ManifestEntry): Promise<MicroFrontendModule> {
    let pending = this.cache.get(entry.name);
    if (!pending) {
      pending = import(/* webpackIgnore: true */ entry.entryUrl) as Promise<MicroFrontendModule>;
      this.cache.set(entry.name, pending);
    }
    return pending;
  }
}

async function startShell(): Promise<void> {
  const manifest = (await (await fetch("/mfe-manifest.json")).json()) as ManifestEntry[];
  const outlet = document.querySelector<HTMLElement>("#app")!;
  const badge = document.querySelector<HTMLElement>("#cart-count")!;

  const host = new MicroFrontendHost(outlet, manifest, {
    locale: navigator.language,
    getAccessToken: () => fetch("/auth/token").then((r) => r.text()),
    navigate: (path) => {
      history.pushState(null, "", path);
      void host.show(path);
    },
  });

  window.addEventListener("popstate", () => void host.show(location.pathname));
  window.addEventListener("cart:item-added", (event) => {
    badge.textContent = String(Number(badge.textContent ?? "0") + event.detail.quantity);
  });

  await host.show(location.pathname);
}

void startShell();
```

تنفذ الواجهة الأمامية المصغّرة لفريق العقد. ويمكنها استخدام أي إطار داخليًا؛ وتستخدم هذه كود DOM عاديًا لإبقاء المثال قصيرًا.

```typescript
// product-detail/entry.ts, built and deployed by the product team
import type { MicroFrontendModule, CartItemAddedDetail } from "@shop/mfe-contract";

interface Product { sku: string; name: string; priceCents: number }

export const mount: MicroFrontendModule["mount"] = async (element, context) => {
  const sku = location.pathname.slice(context.basePath.length).replace(/^\//, "");
  const token = await context.getAccessToken();
  const response = await fetch(`/api/catalog/products/${encodeURIComponent(sku)}`, {
    headers: { authorization: `Bearer ${token}` },
  });
  const product = (await response.json()) as Product;

  const price = new Intl.NumberFormat(context.locale, { style: "currency", currency: "USD" })
    .format(product.priceCents / 100);

  const section = document.createElement("section");
  section.innerHTML = `<h1></h1><p class="price"></p><button type="button">Add to cart</button>`;
  section.querySelector("h1")!.textContent = product.name;
  section.querySelector(".price")!.textContent = price;

  const onAdd = () => {
    const detail: CartItemAddedDetail = { sku: product.sku, quantity: 1 };
    window.dispatchEvent(new CustomEvent("cart:item-added", { detail }));
  };
  section.querySelector("button")!.addEventListener("click", onAdd);
  element.append(section);

  return () => {
    section.querySelector("button")?.removeEventListener("click", onAdd);
    section.remove();
  };
};
```

لاحظ ما هو مشترك وما ليس كذلك. تتشارك الفرق حزمة عقد أنواع فقط واسم حدث DOM. ولا تتشارك مخزنًا، أو نسخة موجّه، أو مكونات بعضها. ويلتقط الغلاف تحميلًا فاشلًا ويخفض تلك المنطقة بدلًا من الصفحة كاملة، وهذه نسخة الواجهة الأمامية من [الحاجز المانع](../الحاجز-المانع/).

## متى تستخدمه

- تعمل عدة فرق (ثلاثة أو أكثر تقريبًا) على منتج ويب واحد وتظل تعيق إصدارات بعضها.
- خلفيتك مقسمة أصلًا حسب قدرة العمل وتريد أن تتبع ملكية الواجهة الأمامية الخطوط نفسها.
- تهاجر واجهة أمامية موروثة تدريجيًا وتحتاج أن يتعايش الكود القديم والجديد على الصفحات نفسها لأشهر أو سنوات.
- لمناطق المنتج المختلفة معدلات تغيير، أو ملامح مخاطرة، أو احتياجات أداء مختلفة فعلًا.
- تستطيع الاستثمار في جهد منصة: غلاف، وبيان، ونظام تصميم، ورصد عبر الحزم.

## متى لا تستخدمه

- يملك فريق أو فريقان الواجهة الأمامية كاملة. تطبيق واحد حسن البنية بحدود وحدات واضحة أبسط وأسرع.
- المنتج صغير، أو «المناطق» التي ستقسمها متشابكة بإحكام على كل شاشة.
- ميزانيات الأداء صارمة ولا تستطيع تحمّل بيئات تشغيل أطر مكررة أو رحلات شبكة إضافية.
- تريده أساسًا لتدع كل فريق يختار إطارًا مختلفًا. حرية التقنية أثر جانبي، لا هدف؛ وغير مضبوطة، تنتج منتجًا غير متسق وقاعدة كود صعبة التوظيف.
- لن يملك أحد الغلاف، ونظام التصميم، واختبارات التكامل. دون عمل المنصة ذاك، تصبح الواجهات الأمامية المصغّرة تجربة مستخدم مجزأة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تنشر الفرق باستقلال ولا تتراجع إلا عن شريحتها | حمولة إجمالية أكبر حين تكرر الحزم الاعتماديات |
| قواعد كود أصغر وأكثر تركيزًا وأسهل فهمًا | تعقيد تشغيلي: البيانات، والإصدارات، وخطوط متعددة |
| تتوافق الملكية مع قدرات العمل وخدمات الخلفية | تناقض مرئي وسلوكي ما لم يُفرض نظام تصميم |
| هجرة تدريجية بعيدًا عن واجهة أمامية موروثة | تحتاج الاهتمامات الشاملة (المصادقة، والتحليلات، والتوجيه) تصميمًا صريحًا |
| يمكن عزل الإخفاقات في منطقة واحدة من الصفحة | الاختبار من الطرف إلى الطرف والتطوير المحلي للمنتج كاملًا أصعب |

التوتر المحوري بين استقلالية الفرق وتماسك المنتج. كل درجة حرية تعطيها لفريق (إطاره الخاص، وإيقاع إصداره الخاص، وحالته الخاصة) درجة اتساق يجب أن تستعيدها في مكان آخر، عادةً عبر نظام تصميم مشترك، وعقد صارم، وفريق منصة. وتؤتي الواجهات الأمامية المصغّرة ثمارها حين يكون التنسيق بين الفرق أكبر كلفتك. وحين يكون التنسيق رخيصًا، يضيف النمط كلفة دون إزالة أي منها.

## ملاحظات التنفيذ

- **اختر نقطة تكامل.** يعطي التركيب على جانب الخادم (مثلًا [Edge Side Includes](https://en.wikipedia.org/wiki/Edge_Side_Includes) أو خدمة تركيب) رسمًا أول سريعًا ويعمل مع [العرض من جانب الخادم](../العرض-من-جانب-الخادم/). والتركيب وقت التشغيل في المتصفح، كما في المثال، الأكثر مرونة. والتركيب وقت البناء عبر الحزم الأسهل، ويتخلى عن النشر المستقل.
- **استخدم العناصر المخصصة حدًّا محايدًا.** تدع [مكونات الويب](https://en.wikipedia.org/wiki/Web_Components) فريقًا يشحن عنصر `<product-reviews>` يستطيع أي غلاف وضعه، بغض النظر عن الإطار.
- **شارك بيئات التشغيل عمدًا.** تستطيع أدوات مثل Module Federation في webpack مشاركة نسخة واحدة من إطار بين الحزم. وتقلل بيئات التشغيل المشتركة الحمولة وتعيد أيضًا اقتران الإصدارات، فثبّت بعناية.
- **اعزل الأنماط.** ضع بادئات لأسماء الأصناف، أو استخدم CSS Modules، أو اعرض في جذر ظل حتى لا يستطيع CSS فريق إعادة تنسيق فريق آخر.
- **أبقِ التواصل رقيقًا.** فضّل الرابط وأحداث DOM. وإن وجدت نفسك تبني مخزنًا عامًا مشتركًا، فالحدود خاطئة على الأرجح.
- **اختبر العقود.** عامل عقد التركيب وحمولات الأحداث كواجهة برمجية. تعمل [العقود الموجهة من المستهلك](../العقود-الموجهة-من-المستهلك/) لحدود الواجهة الأمامية أيضًا.
- **هاجر بالخانق.** وجّه مسارًا واحدًا في كل مرة من التطبيق الموروث إلى واجهة أمامية مصغّرة جديدة، وهي صيغة الواجهة الأمامية من [تطبيق شجرة التين الخانقة](../تطبيق-شجرة-التين-الخانقة/).

## استخدامات معروفة

- يأتي مقال Cam Jackson على martinfowler.com مع تطبيق عرض توضيحي عامل، وأدرج ThoughtWorks Technology Radar التقنية عبر عدة إصدارات.
- single-spa إطار مفتوح المصدر لتركيب الواجهات الأمامية المصغّرة في المتصفح عبر عقد دورة حياة مماثل للمثال.
- قدّم webpack 5 ميزة Module Federation، التي تستخدمها فرق كثيرة لتحميل الكود ومشاركته بين حزم تُنشر باستقلال.
- يصف كتاب Michael Geers وموقع micro-frontends.org مقاربة بالعناصر المخصصة مستخدمة في التجارة الإلكترونية.

## أنماط ذات صلة

- [معمارية الخدمات المصغرة](../معمارية-الخدمات-المصغرة/): نمط الخلفية الذي تمده الواجهات الأمامية المصغّرة إلى الواجهة.
- [واجهات خلفية للواجهات الأمامية](../واجهات-خلفية-للواجهات-الأمامية/): يعطي كل واجهة أمامية مصغّرة خلفية مشكّلة لها.
- [غلاف التطبيق](../غلاف-التطبيق/): الإطار الثابت الذي يعرضه غلاف الحاوية أولًا عادةً.
- [قانون كونواي](../قانون-كونواي/): القوة التنظيمية التي تحفز التقسيم.
- [الفريق المتوافق مع التدفق](../الفريق-المتوافق-مع-التدفق/): شكل الفريق الذي يملك واجهة أمامية مصغّرة من الطرف إلى الطرف.
- [تطبيق شجرة التين الخانقة](../تطبيق-شجرة-التين-الخانقة/): مسار الهجرة المعتاد من كتلة أمامية واحدة.
- [الكتلة الأحادية المعيارية](../الكتلة-الأحادية-المعيارية/): البديل الأبسط حين تحتاج حدودًا دون نشر مستقل.
- [معمارية الجزر](../معمارية-الجزر/): تركّب أيضًا صفحة من أجزاء مستقلة، لكن للأداء ضمن قاعدة كود واحدة، لا لاستقلالية الفرق.

## المراجع وقراءات إضافية

- Cam Jackson، «Micro Frontends»، martinfowler.com، 2019. <https://martinfowler.com/articles/micro-frontends.html>
- Michael Geers، *Micro Frontends in Action*، Manning، 2020. <https://www.manning.com/books/micro-frontends-in-action>
- Michael Geers، «Micro Frontends: extending the microservice idea to frontend development». <https://micro-frontends.org/>
- Luca Mezzalira، *Building Micro-Frontends*، O'Reilly Media، 2021.
- ThoughtWorks Technology Radar، «Micro frontends». <https://www.thoughtworks.com/radar/techniques/micro-frontends>
- توثيق webpack، «Module Federation». <https://webpack.js.org/concepts/module-federation/>
- توثيق single-spa. <https://single-spa.js.org/>
- MDN Web Docs، «Web Components». <https://developer.mozilla.org/en-US/docs/Web/API/Web_components>
- ويكيبيديا، «Micro frontend». <https://en.wikipedia.org/wiki/Micro_frontend>
