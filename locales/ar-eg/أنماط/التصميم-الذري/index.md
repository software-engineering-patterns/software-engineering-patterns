---
title: التصميم الذري
slug: التصميم-الذري
category: user-interface
kind: pattern
summary: ابنِ الواجهات من هرمية مكونات (الذرات، والجزيئات، والكائنات الحية، والقوالب، والصفحات) حتى ينمو نظام التصميم من أجزاء صغيرة قابلة لإعادة الاستخدام إلى شاشات كاملة.
aliases:
  - التصميم الذري
  - تصميم الويب الذري
  - Atomic Design
  - Atomic Web Design
tags:
  - design-systems
  - components
  - frontend
  - ui-architecture
related:
  - المركّب
  - المكوّنات-المركّبة
  - مكوّنات-الحاوية-والعرض
  - الواجهات-الأمامية-المصغرة
  - المزوّد
  - المكوّن-عالي-الرتبة
---
# التصميم الذري

## ملخص

التصميم الذري منهجية لبناء أنظمة تصميم الواجهات، قدّمها Brad Frost عام 2013. يستعير استعارة كيميائية: تتحد الذرات (العناصر الأساسية مثل الأزرار والمدخلات) في جزيئات (حقل بحث)، والجزيئات في كائنات حية (ترويسة موقع)، وتُرتب الكائنات الحية في قوالب (تخطيطات صفحات بلا محتوى حقيقي)، وتصبح القوالب صفحات حين يُصب فيها محتوى حقيقي. وتعطي المستويات المصممين والمطورين مفردات مشتركة واتجاهًا للتركيب: أجزاء صغيرة عامة في الأسفل، وشاشات محددة في الأعلى.

## أسماء أخرى

تصميم الويب الذري (Atomic Web Design)، عنوان مقال Frost الأصلي عام 2013.

## الغرض

إعطاء الفريق طريقة متسقة لتفكيك الواجهات إلى مكونات قابلة لإعادة الاستخدام، وتركيبها عائدة إلى شاشات، والتحدث عن النتيجة، حتى يبقى نظام التصميم والمنتج متوافقين ولا يُعاد اختراع الزر نفسه في 14 درجة مختلفة قليلًا.

## المشكلة

نمّى بائع تجزئة إلكتروني متجره على الويب على مدى ست سنوات وأربع إعادات تصميم. يجد تدقيق للواجهة الأمامية 23 نمط زر، و9 تنفيذات مختلفة لبطاقة المنتج (واحدة لكل فريق احتاج بطاقة منتج)، وثلاثة مربعات بحث بسلوك لوحة مفاتيح مختلف، وصفحة دفع تستخدم حجم خط لا يظهر في أي مكان آخر. يسلّم المصممون نماذج صفحات كاملة لكل ميزة؛ ويقطّع المطورون كل نموذج إلى ترميز لمرة واحدة. ولا يستطيع أحد قول أي بطاقة هي «البطاقة»، فيبني الفريق التالي عاشرة.

تظهر الكلفة في كل مكان. يستغرق تغيير لون العلامة التجارية دورة. وتُطبّق إصلاحات سهولة الوصول لمربع البحث على واحد من الثلاثة. ويتجادل المصممون والمطورون دون تلاقٍ لأن «بلاطة المنتج»، و«بطاقة البند»، و«ProductBox» الشيء نفسه بثلاث مفردات. أنتج التصميم صفحة بصفحة كومة صفحات، لا نظامًا.

ما يفتقر إليه الفريق نموذج لكيفية ترابط القطع: أي الأجزاء أساسية، وأيها تركيبات، وكيف تصبح التركيبات شاشات.

## السياق والقوى المؤثرة

- **تُبنى الواجهات من أجزاء متكررة.** تظهر العناصر القليلة نفسها في مئات الأماكن.
- **الصفحات وحدة التصميم الخاطئة.** تجعل التخطيطات المتجاوبة، وأحجام الشاشات الكثيرة، وأطر المكونات الصفحة الثابتة تجريدًا ضعيفًا؛ فالشاشات تُجمّع، لا تُرسم.
- **يتجاذب الاتساق والاستقلالية.** تريد الفرق الشحن دون انتظار مجموعة تصميم مركزية، لكن المستخدمين يريدون منتجًا واحدًا متماسكًا.
- **تقلل اللغة المشتركة الاحتكاك.** يحتاج المصممون، والمطورون، ومديرو المنتجات تسمية الشيء نفسه بالطريقة نفسها.
- **للتجريد ثمن.** كل مكوّن عام أصعب تغييرًا من مكوّن محلي، لأن كل مستخدم له يتأثر.
- **السياق مهم.** لا يبدو المكوّن صحيحًا أو خاطئًا إلا حين تراه بمحتوى حقيقي في تخطيط حقيقي.

## الحل

نظّم الواجهة خمسة مستويات، كلٌّ منها مبني من الذي تحته:

- **الذرات**: أصغر العناصر ذات المعنى، مثل زر، أو مدخل نص، أو ملصق، أو سعر، أو أيقونة. في الكود، تغلّف هذه العناصر الأصلية وتطبق رموز التصميم (قيم مسمّاة للون، والتباعد، والطباعة). وتحت الذرات تجلس الرموز نفسها، التي تعاملها أنظمة تصميم كثيرة طبقة دون ذرية.
- **الجزيئات**: مجموعات صغيرة من الذرات تعمل معًا وحدةً بوظيفة واحدة، مثل حقل بحث (ملصق، ومدخل، وزر) أو عدّاد كمية.
- **الكائنات الحية**: أقسام أكبر متميزة من واجهة مكونة من جزيئات وذرات، مثل ترويسة موقع، أو شبكة منتجات، أو ملخص دفع. والكائنات الحية حيث تبدأ المكونات في الظهور أجزاءً معروفة من منتج.
- **القوالب**: تخطيطات على مستوى الصفحة تضع الكائنات الحية في بنية، مُظهرةً هيكل المحتوى دون المحتوى النهائي. يجيب القالب عن «ما يذهب أين» ويُختبر بمحتوى تمثيلي بطول واقعي.
- **الصفحات**: نسخ محددة من القوالب بمحتوى حقيقي وبيانات حقيقية. والصفحات حيث تختبر هل يصمد النظام: أسماء منتجات طويلة، وصور مفقودة، ونتائج بحث فارغة.

يشدد Frost على أن هذا نموذج ذهني، لا عملية خطية. لا تصمم كل ذرة أولًا والصفحات أخيرًا؛ بل تتنقل بين المستويات، مكتشفًا الذرات بالنظر إلى الصفحات ومختبرًا الذرات برؤيتها في الصفحات. والمشاركون هم المستويات نفسها، ورموز التصميم تحتها، ومكتبة أنماط (فهرس حي، مثل Storybook أو Pattern Lab) حيث يمكن عرض كل مكوّن واختباره بمعزل.

التصميم الذري انضباط تصنيف وتركيب لنظام تصميم، لا نمط تصميم على مستوى الكود. بنيويًا، المكونات التي تحتوي مكونات هي نمط [المركّب](../المركّب/)؛ ويضيف التصميم الذري مفردات وقواعد عن أي مستوى يجوز له احتواء أي مستوى. ويختلف أيضًا عن [مكوّنات الحاوية والعرض](../مكوّنات-الحاوية-والعرض/)، الذي يقسم المكونات حسب المسؤولية (البيانات مقابل العرض) لا حسب الحجم؛ ويتحد الاثنان جيدًا، بعمل الصفحات حاوياتٍ وكل ما تحتها عرضيًا.

## البنية

```mermaid
flowchart BT
    Tokens["Design tokens: color, space, type"] --> Atoms
    Atoms["Atoms: Button, TextInput, Price, Thumbnail"] --> Molecules
    Molecules["Molecules: SearchField, ProductCard"] --> Organisms
    Organisms["Organisms: SiteHeader, ProductGrid"] --> Templates
    Templates["Templates: CatalogTemplate (layout slots)"] --> Pages
    Pages["Pages: CatalogPage (real data)"]
```

لا يعتمد كل مستوى إلا على المستويات تحته. تغذي الرموز الذرات؛ ولا تعرف الذرات شيئًا عن الجزيئات التي تستخدمها. وتعرّف القوالب خانات وتقبل الكائنات الحية؛ وتجلب الصفحات البيانات وتملأ القوالب. ويتموج تغيير في رمز أو ذرة صعودًا عبر كل مكوّن مبني منه، وهذا هو المقصود: إصلاح واحد، يُطبّق في كل مكان.

## مثال

فهرس بائع التجزئة بـReact وTypeScript، مستوى في كل مرة. يعيش التنسيق في CSS يقرأ الرموز خصائص مخصصة؛ ولا تُعرض هنا إلا البنية.

```tsx
// tokens.ts: the subatomic layer
export const tokens = {
  color: { brand: "#0b5fff", danger: "#c62828", text: "#1a1a1a" },
  space: { xs: "4px", sm: "8px", md: "16px", lg: "24px" },
  radius: { sm: "4px", md: "8px" },
} as const;

// atoms.tsx
import type { ComponentPropsWithoutRef, ReactNode } from "react";

type ButtonProps = ComponentPropsWithoutRef<"button"> & { variant?: "primary" | "secondary" };

export function Button({ variant = "primary", className = "", ...rest }: ButtonProps) {
  return <button className={`btn btn--${variant} ${className}`} {...rest} />;
}

export function TextInput(props: ComponentPropsWithoutRef<"input">) {
  return <input className="text-input" {...props} />;
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function Price({ cents, compareAtCents }: { cents: number; compareAtCents?: number }) {
  return (
    <span className="price">
      {usd.format(cents / 100)}
      {compareAtCents !== undefined && compareAtCents > cents && (
        <s className="price__was">{usd.format(compareAtCents / 100)}</s>
      )}
    </span>
  );
}

export function Thumbnail({ src, alt }: { src?: string; alt: string }) {
  return src ? <img className="thumb" src={src} alt={alt} loading="lazy" /> : <div className="thumb thumb--empty" />;
}

export function Heading({ level, children }: { level: 2 | 3; children: ReactNode }) {
  const Tag = level === 2 ? "h2" : "h3";
  return <Tag className={`heading heading--${level}`}>{children}</Tag>;
}
```

تجمع الجزيئات الذرات حول وظيفة واحدة. وتملك أجزاء صغيرة من حالة التفاعل، لكن لا جلب بيانات.

```tsx
// molecules.tsx
import { useId, useState, type FormEvent } from "react";
import { Button, Heading, Price, TextInput, Thumbnail } from "./atoms";

export function SearchField({ onSearch, initial = "" }: { onSearch: (q: string) => void; initial?: string }) {
  const [query, setQuery] = useState(initial);
  const id = useId();
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSearch(query.trim());
  };
  return (
    <form role="search" className="search-field" onSubmit={submit}>
      <label htmlFor={id}>Search products</label>
      <TextInput id={id} type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
      <Button type="submit">Search</Button>
    </form>
  );
}

export interface ProductSummary {
  sku: string;
  name: string;
  imageUrl?: string;
  priceCents: number;
  compareAtCents?: number;
  inStock: boolean;
}

export function ProductCard({ product, onAdd }: { product: ProductSummary; onAdd: (sku: string) => void }) {
  return (
    <article className="product-card">
      <Thumbnail src={product.imageUrl} alt={product.name} />
      <Heading level={3}>{product.name}</Heading>
      <Price cents={product.priceCents} compareAtCents={product.compareAtCents} />
      <Button disabled={!product.inStock} onClick={() => onAdd(product.sku)}>
        {product.inStock ? "Add to cart" : "Out of stock"}
      </Button>
    </article>
  );
}
```

تجمّع الكائنات الحية الجزيئات في أقسام معروفة؛ ويعرّف القالب خانات التخطيط؛ وتصل الصفحة البيانات الحقيقية. ولا تعرف إلا الصفحة من أين تأتي البيانات.

```tsx
// organisms.tsx
import type { ReactNode } from "react";
import { Heading } from "./atoms";
import { ProductCard, SearchField, type ProductSummary } from "./molecules";

export function SiteHeader({ cartCount, onSearch }: { cartCount: number; onSearch: (q: string) => void }) {
  return (
    <header className="site-header">
      <a href="/" className="site-header__logo">Northwind Outfitters</a>
      <SearchField onSearch={onSearch} />
      <a href="/cart" aria-label={`Cart, ${cartCount} items`}>Cart ({cartCount})</a>
    </header>
  );
}

export function ProductGrid({ title, products, onAdd }: {
  title: string;
  products: readonly ProductSummary[];
  onAdd: (sku: string) => void;
}) {
  return (
    <section className="product-grid" aria-label={title}>
      <Heading level={2}>{title}</Heading>
      {products.length === 0 ? (
        <p>No products match your search.</p>
      ) : (
        <ul>
          {products.map((p) => (
            <li key={p.sku}><ProductCard product={p} onAdd={onAdd} /></li>
          ))}
        </ul>
      )}
    </section>
  );
}

// templates.tsx
export function CatalogTemplate({ header, sidebar, main }: { header: ReactNode; sidebar: ReactNode; main: ReactNode }) {
  return (
    <div className="catalog-layout">
      <div className="catalog-layout__header">{header}</div>
      <aside className="catalog-layout__sidebar">{sidebar}</aside>
      <main className="catalog-layout__main">{main}</main>
    </div>
  );
}

// pages/CatalogPage.tsx
import { useEffect, useState } from "react";

declare function fetchProducts(query: string): Promise<ProductSummary[]>;
declare function addToCart(sku: string): Promise<number>; // resolves the new cart count
declare function CategoryFilters(): ReactNode;

export function CatalogPage() {
  const [query, setQuery] = useState("");
  const [products, setProducts] = useState<ProductSummary[]>([]);
  const [cartCount, setCartCount] = useState(0);

  useEffect(() => {
    let current = true;
    fetchProducts(query).then((result) => { if (current) setProducts(result); });
    return () => { current = false; };
  }, [query]);

  const add = (sku: string) => void addToCart(sku).then(setCartCount);

  return (
    <CatalogTemplate
      header={<SiteHeader cartCount={cartCount} onSearch={setQuery} />}
      sidebar={<CategoryFilters />}
      main={<ProductGrid title={query ? `Results for "${query}"` : "All products"} products={products} onAdd={add} />}
    />
  );
}
```

يظهر كل مكوّن في مكتبة الأنماط بحالات تمثيلية: `ProductCard` باسم من 90 حرفًا، ودون صورة، وفي التخفيض، ونافد المخزون. ولدى فريق الدفع الذي يحتاج بطاقة منتج الآن واحدة لإعادة الاستخدام، ويعيش لون العلامة التجارية في رمز واحد.

## متى تستخدمه

- تبني أو تنقذ نظام تصميم تتشاركه عدة فرق أو منتجات.
- يحتاج المصممون والمطورون مفردات مشتركة لأجزاء الواجهة.
- تتكرر عناصر الواجهة نفسها عبر شاشات كثيرة، والتناقض مشكلة مرئية.
- تعمل في إطار مكونات (React، وVue، وAngular، وSvelte، وWeb Components) حيث التركيب الوحدة الطبيعية.
- تصون مكتبة أنماط وتريد طريقة متسقة لتنظيمها.

## متى لا تستخدمه

- تطبيق صغير أو نموذج أولي بحفنة شاشات ومطور واحد. يكلّف التصنيف أكثر مما يوفر.
- حين سيقضي الفريق وقتًا في الجدال حول «هل هذا جزيء أم كائن حي؟» أكثر من البناء. استخدم فئات أبسط (البدائيات، والمكونات، والتخطيطات) بدلًا من ذلك.
- حين تكون المكونات فعلًا لمرة واحدة وخاصة بالنطاق. يخلق إجبارها على مستويات قابلة لإعادة الاستخدام تجريدات مبكرة لا يستخدمها أحد آخر.
- بنيةً لمجلدات الكود يجب أن يتبعها كل فريق حرفيًا. تصف المستويات العلاقات؛ وقد تصبح المجلدات المسمّاة `atoms/` و`molecules/` احتكاكًا حين تنتقل المكونات بين المستويات.
- حين يجب أن تشحن فرق مستقلة وفق جداول مستقلة بحزم تقنية منفصلة. تساعد الذرات المشتركة، لكن افرض الاتساق عبر الرموز والإرشادات، كما في [الواجهات الأمامية المصغرة](../الواجهات-الأمامية-المصغرة/)، بدلًا من شجرة مكونات مشتركة واحدة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| مفردات مشتركة للمصممين والمطورين | حدود المستويات ضبابية، وتهدر جدالات التصنيف الوقت |
| الاتساق: يُطبّق إصلاح واحد في ذرة في كل مكان | لتغييرات المكونات منخفضة المستوى نصف قطر تأثير واسع |
| يشجع إعادة الاستخدام ويثبط المكونات المكررة | الإفراط في التجريد: مكونات عامة بخصائص كثيرة جدًا |
| تجعل مكتبة الأنماط المكونات قابلة للاختبار بمعزل | يتطلب ملكية وحوكمة مستمرتين للنظام |
| تختبر القوالب والصفحات المكونات بمحتوى واقعي | قد تربك الاستعارة الكيميائية القادمين الجدد وأصحاب المصلحة |

التوتر المحوري بين إعادة الاستخدام والملاءمة. كلما كان المكوّن أعم وأدنى مستوى، زادت الأماكن التي تستطيع استخدامه، وصعب تغييره دون كسر أحد. يدفعك التصميم الذري لإيجاد اللب القابل لإعادة الاستخدام، وهذا صحيح للأزرار والمدخلات وكثيرًا خاطئ للوحة خاصة بميزة. عامل المستويات أداة تفكير، وأبقِ المكونات الخاصة فعلًا محلية حتى يظهر استخدام ثانٍ، ودع الرموز وبضع ذرات مختبرة جيدًا تحمل معظم الاتساق.

## ملاحظات التنفيذ

- **ابدأ بجرد الواجهة.** التقط صورة لكل زر، ومدخل، وبطاقة في المنتج وجمّعها. المكررات التي تجدها ذراتك وجزيئاتك الأولى.
- **الرموز أولًا.** قيم اللون، والتباعد، والطباعة، ونصف القطر، والحركة رموزًا مسمّاة، منشورة بصيغة تستطيع كل منصة استهلاكها. وتعمل Design Tokens Community Group على صيغة قياسية.
- **تغلّف الذرات العناصر الأصلية.** مرر الخصائص الأصلية (كما يفعل `ComponentPropsWithoutRef<"button">`) حتى تعمل سمات سهولة الوصول ومعالجات الأحداث دون حالات خاصة.
- **أبقِ البيانات خارج المستويات الأدنى.** تأخذ الذرات، والجزيئات، والكائنات الحية خصائص؛ وتجلب الصفحات. وهذا يبقي المكونات قابلة للمعاينة والاختبار.
- **وثّق الحالات، لا الافتراضيات فقط.** النص الطويل، والفارغ، والتحميل، والخطأ، والمعطّل، ومن اليمين إلى اليسار، والوضع الداكن.
- **استخدم التركيب بدل الضبط.** حين ينمو لجزيء دزينة خصائص منطقية، قسّمه، أو اكشف خانات على طراز [المكوّنات المركّبة](../المكوّنات-المركّبة/).
- **أعطِ الإصدارات واحكم.** انشر المكتبة حزمة ذات إصدارات، واكتب سجل تغييرات، وقرر من يراجع المكونات الجديدة.
- **اختبر على المستوى الصحيح.** فحوص الانحدار المرئي وسهولة الوصول في مكتبة الأنماط للذرات والجزيئات؛ واختبارات التكامل للصفحات.

## استخدامات معروفة

- Pattern Lab، أداة مكتبة أنماط مفتوحة المصدر يصونها Brad Frost، وDave Olsen، وBrian Muenzenmeyer، مبنية حول المستويات الذرية.
- يُستخدم Storybook على نطاق واسع لفهرسة المكونات حسب المستوى الذري، وكتب Frost عن الجمع بين الاثنين.
- تنظم أنظمة تصميم عامة كثيرة مكوناتها في طبقات تعكس الذرات، والجزيئات، والكائنات الحية، حتى حين تستخدم أسماء مختلفة (مثلًا البدائيات، والمكونات، والأنماط).

## أنماط ذات صلة

- [المركّب](../المركّب/): النمط البنيوي تحتها، حيث تحتوي المكونات مكونات؛ ويضيف التصميم الذري المستويات والتسمية.
- [المكوّنات المركّبة](../المكوّنات-المركّبة/): تقنية لبناء جزيئات وكائنات حية مرنة من أجزاء متعاونة.
- [مكوّنات الحاوية والعرض](../مكوّنات-الحاوية-والعرض/): يقسم حسب المسؤولية؛ تعمل الصفحات حاوياتٍ، والمستويات الأدنى مكونات عرضية.
- [المزوّد](../المزوّد/): يوفر رموز السمة والسياق المشترك لكل مستوى دون تمرير الخصائص.
- [المكوّن عالي الرتبة](../المكوّن-عالي-الرتبة/): طريقة أقدم لإضافة السلوك إلى المكونات عبر المستويات، تستبدلها الخطافات كثيرًا الآن.
- [الواجهات الأمامية المصغرة](../الواجهات-الأمامية-المصغرة/): واجهات أمامية تُنشر باستقلال تستطيع مشاركة الذرات والرموز مع امتلاك كائناتها الحية وصفحاتها.

## المراجع وقراءات إضافية

- Brad Frost، *Atomic Design*، نشر ذاتي، 2016. متاح للقراءة مجانًا على الإنترنت. <https://atomicdesign.bradfrost.com/>
- Brad Frost، «Atomic Design Methodology»، الفصل 2 من *Atomic Design*. <https://atomicdesign.bradfrost.com/chapter-2/>
- Brad Frost، «Atomic Web Design»، bradfrost.com، 2013. المقال الأصلي. <https://bradfrost.com/blog/post/atomic-web-design/>
- Brad Frost، «Atomic Design and Storybook»، bradfrost.com. <https://bradfrost.com/blog/post/atomic-design-and-storybook/>
- Alla Kholmatova، *Design Systems: A practical guide to creating design languages for digital products*، Smashing Magazine، 2017. <https://www.smashingmagazine.com/design-systems-book/>
- توثيق Pattern Lab. <https://patternlab.io/>
- Design Tokens Community Group، W3C. <https://www.designtokens.org/>
- توثيق Storybook. <https://storybook.js.org/>
- ويكيبيديا، «Design system». <https://en.wikipedia.org/wiki/Design_system>
