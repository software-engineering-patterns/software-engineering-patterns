---
title: 原子设计
slug: 原子设计
category: user-interface
kind: pattern
summary: 用一个由组件构成的层次结构（原子、分子、有机体、模板和页面）来构建界面，使一个设计系统从小的、可复用的部件成长为完整的屏幕。
aliases:
  - 原子 Web 设计
  - Atomic Web Design
tags:
  - design-systems
  - components
  - frontend
  - ui-architecture
related:
  - 组合模式
  - 复合组件
  - 容器组件与展示组件
  - 微前端
  - 提供者模式
  - 高阶组件
---
# 原子设计

## 概要

原子设计是一种构建界面设计系统的方法论，由 Brad Frost 于 2013 年提出。它借用了一个化学的隐喻：原子（诸如按钮和输入框之类的基本元素）组合成分子（一个搜索字段），分子组合成有机体（一个网站页头），有机体被排列在模板中（没有真实内容的页面布局），而当真实的内容被倒入时，模板就变成了页面。这些层级给设计师和开发者一套共享的词汇和一个组合的方向：底部是小的、通用的部件，顶部是具体的屏幕。

## 别名

原子 Web 设计（Atomic Web Design），这是 Frost 2013 年那篇原始文章的标题。

## 意图

给一个团队一种一致的方式，把界面分解为可复用的组件，再把它们组合回屏幕，并谈论其结果，使设计系统与产品保持同步，并且同一个按钮不会以 14 种略有不同的色调被重新发明。

## 问题

一个在线零售商的网店经过了六年的成长和四次改版。一次前端审计发现了 23 种按钮样式、9 种不同的产品卡片实现（每一个需要产品卡片的团队各一个）、三个具有不同键盘行为的搜索框，以及一个使用了其他地方都没有出现过的字号的结账页面。设计师为每一个功能交付整页的设计稿；开发者把每一份设计稿切分成一次性的标记。没有人能说出哪一张卡片才是“那张”卡片，所以下一个团队构建了第十张。

成本体现在每一个地方。一次品牌颜色的修改需要一个冲刺。对搜索框的无障碍修复只被应用到了三个中的一个上。设计师和开发者各说各话，因为“产品磁贴”、“商品卡片”和“ProductBox”在三套词汇中是同一个东西。逐页的设计产生了一堆页面，而不是一个系统。

团队所缺少的是一个关于各个部件如何相互关联的模型：哪些部件是基础的，哪些是组合，以及这些组合如何变成屏幕。

## 背景与制约因素

- **界面是由重复的部件构建的。** 同样的几个元素出现在数百个地方。
- **页面是错误的设计单位。** 响应式布局、许多种屏幕尺寸和组件框架让固定的页面成为一个糟糕的抽象；屏幕是组装出来的，而不是画出来的。
- **一致性与自主性相互拉扯。** 团队希望在不等待一个中央设计小组的情况下交付，但用户想要一个连贯的产品。
- **共享的语言减少了摩擦。** 设计师、开发者和产品经理需要用同样的方式命名同一个东西。
- **抽象是有代价的。** 每一个通用的组件都比一个局部的组件更难修改，因为它的每一个使用者都会受到影响。
- **上下文很重要。** 只有当你在一个真实的布局中、带着真实的内容看到一个组件时，它看起来是对还是错才会清楚。

## 解决方案

把界面组织为五个层级，每一个层级都由它下面的那个层级构建而成：

- **原子**：最小的有意义的元素，例如一个按钮、一个文本输入框、一个标签、一个价格、一个图标。在代码中，它们包裹原生元素并应用设计令牌（颜色、间距、字体排印的命名值）。在原子之下是令牌本身，许多设计系统把它们看作一个亚原子层。
- **分子**：小组的原子，它们作为一个只有一项工作的单元一起工作，例如一个搜索字段（标签、输入框和按钮）或者一个数量步进器。
- **有机体**：由分子和原子组成的、界面中更大的、截然不同的区域，例如一个网站页头、一个产品网格或者一个结账摘要。在有机体这一级，组件开始看起来像一个产品中可以辨认出来的部分。
- **模板**：把有机体放入一个结构中的页面级布局，显示内容的骨架，但没有最终的内容。一个模板回答“什么放在哪里”，并用长度逼真的代表性内容进行测试。
- **页面**：带有真实内容和真实数据的模板的具体实例。页面是你测试系统是否站得住脚的地方：很长的产品名称、缺失的图片、空的搜索结果。

Frost 强调，这是一个心智模型，而不是一个线性的过程。你不会首先设计每一个原子、最后才设计页面；你会在各个层级之间来回移动，通过查看页面来发现原子，并通过在页面中看到原子来测试它们。参与者就是这些层级本身、它们之下的设计令牌，以及一个模式库（一个活的目录，例如 Storybook 或 Pattern Lab），在那里每一个组件都可以被隔离地查看和测试。

原子设计是一种用于设计系统的分类和组合规范，而不是一种代码层面的设计模式。在结构上，组件包含组件是[组合模式](../组合模式/)；原子设计增加了一套词汇，以及关于哪一个层级可以包含哪一个层级的规则。它也不同于[容器组件与展示组件](../容器组件与展示组件/)，后者按照职责（数据与显示）而不是按照大小来拆分组件；两者可以很好地结合起来，页面充当容器，而它下面的一切都是展示性的。

## 结构

```mermaid
flowchart BT
    Tokens["Design tokens: color, space, type"] --> Atoms
    Atoms["Atoms: Button, TextInput, Price, Thumbnail"] --> Molecules
    Molecules["Molecules: SearchField, ProductCard"] --> Organisms
    Organisms["Organisms: SiteHeader, ProductGrid"] --> Templates
    Templates["Templates: CatalogTemplate (layout slots)"] --> Pages
    Pages["Pages: CatalogPage (real data)"]
```

每一个层级只依赖于它下面的层级。令牌供给原子；原子对使用它们的分子一无所知。模板定义插槽并接受有机体；页面获取数据并填充模板。对一个令牌或原子的修改会向上波及由它构建的每一个组件，而这正是关键所在：一次修复，到处生效。

## 示例

用 React 和 TypeScript 实现的零售商目录，一次一个层级。样式位于把令牌作为自定义属性来读取的 CSS 中；这里只展示结构。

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

分子围绕一项工作组合原子。它们拥有少量的交互状态，但不进行数据获取。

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

有机体把分子组装成可以辨认的区域；模板定义布局插槽；页面连接真实的数据。只有页面知道数据来自哪里。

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

每一个组件都以具有代表性的状态出现在模式库中：带有一个 90 个字符名称的 `ProductCard`、没有图片的、打折的，以及缺货的。需要一张产品卡片的结账团队现在有了一张可以复用的卡片，而品牌颜色位于一个令牌中。

## 何时使用

- 你正在构建或挽救一个由好几个团队或产品共享的设计系统。
- 设计师和开发者需要一套关于界面部件的共享词汇。
- 同样的界面元素在许多屏幕中反复出现，而不一致是一个可见的问题。
- 你在一个以组合为自然单位的组件框架（React、Vue、Angular、Svelte、Web Components）中工作。
- 你维护着一个模式库，并希望有一种一致的方式来组织它。

## 何时不使用

- 一个只有几个屏幕和一位开发者的小应用或原型。这套分类法的成本超过了它所节省的。
- 当团队花在争论“这是一个分子还是一个有机体？”上的时间比花在构建上的时间还多时。改为使用更朴素的分类（基础元素、组件、布局）。
- 当组件确实是一次性的、特定于领域的时。把它们强行放入可复用的层级会造成没有其他人使用的过早抽象。
- 作为一个每一个团队都必须逐字遵循的代码文件夹结构。层级描述的是关系；当组件在层级之间移动时，名为 `atoms/` 和 `molecules/` 的目录可能会成为阻力。
- 当独立的团队必须以独立的时间表、用各自的技术栈进行交付时。共享的原子会有所帮助，但要通过令牌和指南来强制实现一致性，就像在[微前端](../微前端/)中那样，而不是通过一棵共享的组件树。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 为设计师和开发者提供共享的词汇 | 层级的边界是模糊的，而分类上的争论会浪费时间 |
| 一致性：对一个原子的一次修复会到处生效 | 对底层组件的修改有很大的影响范围 |
| 鼓励复用，并阻止重复的组件 | 过度抽象：带有太多 props 的通用组件 |
| 模式库让组件可以被隔离地测试 | 需要对系统进行持续的归属管理和治理 |
| 模板和页面用逼真的内容测试组件 | 化学隐喻可能会让新人和利益相关者感到困惑 |

核心矛盾在于复用与契合之间。一个组件越通用、层级越低，可以使用它的地方就越多，而在不弄坏某个人的情况下修改它也就越难。原子设计推动你去寻找可复用的核心，这对于按钮和输入框是正确的，而对于一个特定于功能的面板则常常是错误的。把层级当作一种思考工具，在出现第二次使用之前让真正具体的组件保持局部，并让令牌和几个经过充分测试的原子承担大部分的一致性。

## 实现要点

- **从一次界面清点开始。** 截取产品中每一个按钮、输入框和卡片的屏幕截图，并对它们进行分组。你所发现的重复项就是你的第一批原子和分子。
- **令牌优先。** 把颜色、间距、字体排印、圆角和动效的值作为命名的令牌，以一种每一个平台都能使用的格式发布。设计令牌社区小组（Design Tokens Community Group）正在制定一种标准格式。
- **原子包裹原生元素。** 透传原生的 props（就像 `ComponentPropsWithoutRef<"button">` 那样），使无障碍属性和事件处理器无需特殊处理就能工作。
- **让数据远离较低的层级。** 原子、分子和有机体接受 props；页面进行获取。这让组件可以被预览和测试。
- **记录状态，而不仅仅是默认情况。** 长文本、空、加载中、错误、禁用、从右到左以及深色模式。
- **优先使用组合而不是配置。** 当一个分子长出了十几个布尔型 props 时，拆分它，或者以[复合组件](../复合组件/)的风格暴露插槽。
- **进行版本管理和治理。** 把库作为一个有版本的包发布，编写一份变更日志，并决定由谁来审查新的组件。
- **在正确的层级上进行测试。** 在模式库中对原子和分子进行视觉回归和无障碍检查；对页面进行集成测试。

## 已知应用

- Pattern Lab，一个由 Brad Frost、Dave Olsen 和 Brian Muenzenmeyer 维护的开源模式库工具，是围绕原子层级构建的。
- Storybook 被广泛用于按照原子层级对组件进行编目，而 Frost 也撰文讨论过把两者搭配使用。
- 许多公开的设计系统以与原子、分子和有机体相对应的层次来组织它们的组件，即使它们使用不同的名称（例如基础元素、组件和模式）。

## 相关模式

- [组合模式](../组合模式/)：其底层的结构模式，组件包含组件；原子设计增加了层级和命名。
- [复合组件](../复合组件/)：一种用相互协作的部件构建灵活的分子和有机体的技术。
- [容器组件与展示组件](../容器组件与展示组件/)：按照职责进行拆分；页面充当容器，较低的层级充当展示组件。
- [提供者模式](../提供者模式/)：在不逐层传递 props 的情况下，向每一个层级提供主题令牌和共享的上下文。
- [高阶组件](../高阶组件/)：一种跨层级为组件添加行为的较旧方式，现在常常被 hooks 所取代。
- [微前端](../微前端/)：独立部署的前端，它们可以共享原子和令牌，同时拥有它们自己的有机体和页面。

## 参考文献与延伸阅读

- Brad Frost，*Atomic Design*，自行出版，2016 年。可以在线免费阅读。<https://atomicdesign.bradfrost.com/>
- Brad Frost，“Atomic Design Methodology”，*Atomic Design* 第 2 章。<https://atomicdesign.bradfrost.com/chapter-2/>
- Brad Frost，“Atomic Web Design”，bradfrost.com，2013 年。原始文章。<https://bradfrost.com/blog/post/atomic-web-design/>
- Brad Frost，“Atomic Design and Storybook”，bradfrost.com。<https://bradfrost.com/blog/post/atomic-design-and-storybook/>
- Alla Kholmatova，*Design Systems: A practical guide to creating design languages for digital products*，Smashing Magazine，2017 年。<https://www.smashingmagazine.com/design-systems-book/>
- Pattern Lab 文档。<https://patternlab.io/>
- 设计令牌社区小组（Design Tokens Community Group），W3C。<https://www.designtokens.org/>
- Storybook 文档。<https://storybook.js.org/>
- Wikipedia，“Design system”。<https://en.wikipedia.org/wiki/Design_system>
