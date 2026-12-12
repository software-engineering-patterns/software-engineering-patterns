---
title: 复合组件
slug: 复合组件
category: user-interface
kind: pattern
summary: 一组作为一个控件协同工作的组件，它们通过父组件共享隐式的状态，使调用者可以自由地组合标记，而无需手工连接那个状态。
aliases:
  - 复合组件模式
  - Compound Component Pattern
tags:
  - react
  - components
  - composition
  - accessibility
related:
  - 提供者模式
  - 渲染属性
  - 高阶组件
  - 组合模式
  - 中介者模式
  - 容器组件与展示组件
  - 原子设计
---
# 复合组件

## 概要

复合组件是一组被设计为一起使用的组件，例如 `Tabs`、`Tabs.List`、`Tabs.Tab` 和 `Tabs.Panel`。父组件拥有共享的状态（哪一个标签页被选中），并使它对它的子组件可用，通常是通过 context，所以调用者可以以任何顺序排列这些部件，并把它们嵌套在任何标记之中，而无需到处传递那个状态。HTML 的 `<select>` 和 `<option>` 元素是经典的类比：单独一个都做不了多少事情，合在一起就形成了一个控件。

## 别名

复合组件模式（Compound Component Pattern）。库常常把结果描述为一个“可组合的”或“基于结构的”（anatomy-based）API，在其中一个控件的每一个有名字的部分都是它自己的组件。

## 意图

通过把一个由多个部分组成的控件拆分为隐式共享状态、相互协作的组件，给它一个声明式的、灵活的 API，使调用者控制结构和布局，而控件控制行为。

## 问题

考虑一个网上商店的产品详情页面。在照片下方有一个标签栏：描述、规格、评价（带有一个计数徽标），以及配送与退货。第一个实现是一个通过 props 进行配置的单一组件：

```tsx
<ProductTabs
  tabs={[
    { id: "description", label: "Description", content: <Description /> },
    { id: "specs", label: "Specifications", content: <SpecTable /> },
    { id: "reviews", label: "Reviews", badge: 128, content: <Reviews /> },
  ]}
  defaultTab="description"
/>
```

它能够工作，直到人们开始使用它。市场部门希望一个“尺码指南”链接位于标签栏之内，但不是一个标签页。移动端设计希望面板位于一个粘性标签栏的上方。一个团队希望在评价加载完成之前禁用“评价”标签页。另一个团队希望在一个标签之前加一个图标，在另一个标签上加一个提示框。每一个请求都会变成又一个 prop：`tabsPosition`、`extraTabListContent`、`disabled`、`icon`、`renderLabel`、`tooltip`。一年之后，这个组件有了 20 个 props、一个与它所生成的标记一一对应的配置对象，以及一个充满条件判断的“渲染一切”函数。

这有时被称为“属性末日”（apropcalypse）。组件同时拥有行为（选择、键盘导航、ARIA 属性）和结构（什么放在哪里），而每一种结构上的变化都会泄漏到它的 props 中。调用者真正想要的是自己编写标记，并让行为免费地随之而来。

## 背景与制约因素

- **行为是共享的，并且很繁琐。** 选择、焦点管理、方向键导航，以及 [WAI-ARIA](https://en.wikipedia.org/wiki/WAI-ARIA) 的角色和属性，在控件出现的每一个地方都必须是正确的。
- **结构因用途而异。** 顺序、包装元素、额外的元素、图标和布局在每个页面上都不同。
- **配置对象的扩展性很差。** 每一项结构上的需求都会变成一个 prop，而 props 开始描述标记。
- **各个部件需要在没有可见连线的情况下共享状态。** 手工把 `selectedId` 和 `onSelect` 传给每一个标签页既重复又容易出错。
- **部件绝不能被单独使用。** 一个位于 `Tabs` 之外的 `Tab` 是一个缺陷，它应当响亮地失败。
- **隐式的状态更难被发现。** 调用者无法从 `Tab` 的 props 中看出它的选中状态来自哪里。

## 解决方案

把控件拆分为一个父组件和一组有名字的部件。

参与者有：

- **根组件**（`Tabs`）：拥有共享的状态，同时支持受控（`value` 和 `onValueChange`）和非受控（`defaultValue`）的用法，生成 ID，并通过一个私有的 context 发布一切。它原封不动地渲染它的子元素。
- **部件组件**（`Tabs.List`、`Tabs.Tab`、`Tabs.Panel`）：每一个都读取共享的 context，并以正确的行为和无障碍属性渲染控件的一个部分。如果在一个根组件之外使用，每一个都会抛出一个清晰的错误。
- **共享的 context**：根组件与部件之间的私有通道。它不被导出，所以触及状态的唯一途径就是通过部件（或者一个有意导出的 hook）。
- **调用者的标记**：自由地排列部件以及任何其他元素。

早期的实现用 `React.Children.map` 遍历 `props.children`，并用 `cloneElement` 注入 props。那只适用于直接的子元素，所以把一个 `Tab` 包裹在一个提示框中就会把它弄坏。这里展示的基于 context 的形式让部件可以出现在任何深度，这就是为什么它现在是标准的方法。

在结构上，根组件为它的部件扮演着一个小的[中介者模式](../中介者模式/)：标签页和面板从不彼此交谈，只与共享的状态交谈。[提供者模式](../提供者模式/)模式是其机制；复合组件是建立在它之上的 API 设计。

## 结构

```mermaid
flowchart TD
    Root["Tabs (state: selected value, ids)"] -- private context --> List[Tabs.List]
    Root -- private context --> T1[Tabs.Tab value=description]
    Root -- private context --> T2[Tabs.Tab value=reviews]
    Root -- private context --> P1[Tabs.Panel value=description]
    Root -- private context --> P2[Tabs.Panel value=reviews]
    List --> T1
    List --> T2
    List --> Link[Size guide link: plain markup]
```

调用者编写这棵树。根组件位于顶部，并通过 context 发布状态。标签页和面板可以以任何顺序嵌套在任何包装元素之内，与普通的元素放在一起。每一个部件都从 context 中拉取它所需要的东西：一个标签页知道自己是否被选中以及如何选中自己；一个面板知道自己是否可见，以及哪一个标签页为它提供标签。

## 示例

根组件和私有的 context。

```tsx
import { createContext, useCallback, useContext, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

interface TabsContextValue {
  selected: string;
  select: (value: string) => void;
  tabId: (value: string) => string;
  panelId: (value: string) => string;
}

const TabsContext = createContext<TabsContextValue | null>(null);

function useTabsContext(part: string): TabsContextValue {
  const ctx = useContext(TabsContext);
  if (!ctx) throw new Error(`<Tabs.${part}> must be rendered inside <Tabs>`);
  return ctx;
}

type TabsProps = { children: ReactNode; className?: string } & (
  | { value: string; onValueChange: (value: string) => void; defaultValue?: never }
  | { defaultValue: string; value?: never; onValueChange?: (value: string) => void }
);

function Tabs({ children, className, ...props }: TabsProps) {
  const [internal, setInternal] = useState(props.defaultValue ?? "");
  const controlled = props.value !== undefined;
  const selected = props.value ?? internal;
  const { onValueChange } = props;
  const baseId = useId();

  const select = useCallback(
    (value: string) => {
      if (!controlled) setInternal(value);
      onValueChange?.(value);
    },
    [controlled, onValueChange],
  );

  const ctx: TabsContextValue = {
    selected,
    select,
    tabId: (v) => `${baseId}-tab-${v}`,
    panelId: (v) => `${baseId}-panel-${v}`,
  };

  return (
    <TabsContext.Provider value={ctx}>
      <div className={className}>{children}</div>
    </TabsContext.Provider>
  );
}
```

部件。`List` 按照 WAI-ARIA 创作实践中关于标签页的规定处理方向键导航；`Tab` 和 `Panel` 连接角色和 ID。

```tsx
function List({ children, label }: { children: ReactNode; label: string }) {
  useTabsContext("List");
  const ref = useRef<HTMLDivElement>(null);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const tabs = Array.from(ref.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]:not([disabled])') ?? []);
    const index = tabs.indexOf(document.activeElement as HTMLButtonElement);
    if (index < 0) return;
    const next =
      event.key === "ArrowRight" ? tabs[(index + 1) % tabs.length]
      : event.key === "ArrowLeft" ? tabs[(index - 1 + tabs.length) % tabs.length]
      : event.key === "Home" ? tabs[0]
      : event.key === "End" ? tabs[tabs.length - 1]
      : undefined;
    if (!next) return;
    event.preventDefault();
    next.focus();
    next.click(); // automatic activation: focusing a tab selects it
  };

  return (
    <div role="tablist" aria-label={label} ref={ref} onKeyDown={onKeyDown}>
      {children}
    </div>
  );
}

function Tab({ value, disabled, children }: { value: string; disabled?: boolean; children: ReactNode }) {
  const { selected, select, tabId, panelId } = useTabsContext("Tab");
  const isSelected = selected === value;
  return (
    <button
      type="button"
      role="tab"
      id={tabId(value)}
      aria-controls={panelId(value)}
      aria-selected={isSelected}
      tabIndex={isSelected ? 0 : -1}
      disabled={disabled}
      onClick={() => select(value)}
    >
      {children}
    </button>
  );
}

function Panel({ value, children }: { value: string; children: ReactNode }) {
  const { selected, tabId, panelId } = useTabsContext("Panel");
  return (
    <div role="tabpanel" id={panelId(value)} aria-labelledby={tabId(value)} hidden={selected !== value} tabIndex={0}>
      {selected === value ? children : null}
    </div>
  );
}

const TabsNamespace = Object.assign(Tabs, { List, Tab, Panel });
export { TabsNamespace as Tabs };
```

现在产品页面编写它自己的结构。尺码指南链接位于标签栏之内，“评价”标签页在计数加载完成之前被禁用，而一个提示框包裹了一个标签页而没有弄坏任何东西，因为部件是通过 context 而不是通过它们的位置来找到它们的状态的。

```tsx
export function ProductDetails({ product, reviewCount }: { product: Product; reviewCount: number | null }) {
  return (
    <Tabs defaultValue="description" className="product-tabs">
      <Tabs.List label="Product information">
        <Tabs.Tab value="description">Description</Tabs.Tab>
        <Tabs.Tab value="specs">Specifications</Tabs.Tab>
        <Tooltip content="Verified purchases only">
          <Tabs.Tab value="reviews" disabled={reviewCount === null}>
            Reviews {reviewCount !== null && <span className="badge">{reviewCount}</span>}
          </Tabs.Tab>
        </Tooltip>
        <Tabs.Tab value="shipping">Shipping and Returns</Tabs.Tab>
        <a href={`/size-guide/${product.category}`} className="tabs__aside">Size guide</a>
      </Tabs.List>

      <Tabs.Panel value="description"><Description html={product.descriptionHtml} /></Tabs.Panel>
      <Tabs.Panel value="specs"><SpecTable specs={product.specs} /></Tabs.Panel>
      <Tabs.Panel value="reviews"><Reviews productId={product.id} /></Tabs.Panel>
      <Tabs.Panel value="shipping"><ShippingPolicy region="us" /></Tabs.Panel>
    </Tabs>
  );
}

interface Product { id: string; category: string; descriptionHtml: string; specs: Record<string, string> }
declare function Tooltip(props: { content: string; children: ReactNode }): ReactNode;
declare function Description(props: { html: string }): ReactNode;
declare function SpecTable(props: { specs: Record<string, string> }): ReactNode;
declare function Reviews(props: { productId: string }): ReactNode;
declare function ShippingPolicy(props: { region: string }): ReactNode;
```

一个需要让选中的标签页与 URL 同步的页面使用受控的形式，`<Tabs value={tab} onValueChange={setTab}>`，其他什么都不用改变。键盘行为、角色和 ID 连线在每一个页面上都是一样的，而问题中那些结构上的请求都不需要一个新的 prop。

## 何时使用

- 一个控件有好几个截然不同的部分（触发器、列表、条目、面板、标题），而调用者需要以不同的方式排列它们。
- 各个部分共享调用者不应当需要自己连接的状态：选择、打开或关闭、获得焦点的条目、当前的步骤。
- 你正在构建一个设计系统或组件库，在那里布局的灵活性比一个最精简的调用位置更重要。
- 无障碍行为（角色、键盘处理、焦点）很微妙，必须只实现一次并被正确地复用。
- 一个配置对象式的 API 已经积累了描述标记而不是行为的 props。

## 何时不使用

- 控件只有一种固定的布局，选项也很少。一个带有普通 props 的单一组件更容易使用和编写文档。
- 调用者需要用共享的状态来渲染任意的输出。一个[渲染属性](../渲染属性/) API 或一个返回状态的 hook 更直接。
- 各个部件单独来看也是有意义的。如果一个“部件”在父组件之外也有用，它就只是一个组件。
- 数据是一个长的、统一的列表，更适合被描述为一个数组（例如 200 个表格行）。使用一个数据 prop 和一个行渲染器。
- 团队无法容忍隐式的耦合。复合部件依赖于一个它们的 props 没有提到的祖先。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 调用者用普通的标记控制结构、顺序和包装元素 | 比一个可配置的组件有更多需要学习和编写文档的组件 |
| 行为和无障碍性位于一个地方，并保持一致 | 部件隐式地依赖于一个祖先，而 props 并没有揭示这一点 |
| 避免了因结构变化而导致的 prop 爆炸 | 无效的组合（一个没有标签页的面板）是可能的，并且只在运行时才会被捕获 |
| 使用 context 时，部件可以在任何地方被包裹和嵌套 | 一次 context 值的变化会重新渲染每一个部件；大型控件可能需要记忆化 |
| 用同样的部件同时支持受控和非受控的用法 | 服务器渲染的或经过静态分析的树并不总是能分辨存在哪些部件 |

核心矛盾在于灵活性与引导之间。一个单一的可配置组件准确地告诉调用者什么是可能的，而它的 props 是一份完整的、有类型的选项列表；但每一种新的布局都需要一个新的 prop。复合组件把布局交给调用者，只保留行为，这终结了 prop 爆炸，代价是一个要从示例中而不是从一张 props 表格中学习的 API。大多数成熟的组件库已经确定为交互式控件使用复合组件，而为简单的控件使用普通的 props。

## 实现要点

- **使用 context，而不是 `cloneElement`。** 搭配 `cloneElement` 的 `React.Children.map` 只能触及直接的子元素，一旦调用者包裹了一个部件就会出问题。React 文档现在把它列入了旧版 API。
- **在根组件之外响亮地失败。** `useTabsContext` 中的保护把一个令人困惑的 `undefined` 变成了一条清晰的错误消息。
- **支持受控和非受控两种模式。** 遵循与表单输入相同的约定：`value` 搭配 `onValueChange`，或者单独使用 `defaultValue`。
- **用 `useId` 生成 ID。** 它在服务器渲染和客户端渲染之间保持稳定，而诸如 `aria-controls` 之类的 ARIA 属性需要这一点。
- **遵循 WAI-ARIA 创作实践。** 它们规定了标签页、手风琴、菜单和列表框的角色、状态和键盘行为。照搬它们，不要即兴发挥。
- **暴露一个命名空间。** `Object.assign(Tabs, { List, Tab, Panel })` 让 `Tabs.Tab` 可以被自动补全。有些库转而导出单独的名称（`TabsList`、`TabsTrigger`），这在摇树优化中效果更好，并且更适合服务器组件。
- **测试组合。** 渲染带有包装元素的逼真标记，然后像一位用户那样用键盘事件来驱动它。

## 已知应用

- Radix UI Primitives 用有名字的部件构建每一个控件，例如 `Tabs.Root`、`Tabs.List`、`Tabs.Trigger` 和 `Tabs.Content`。
- Headless UI 和 Reach UI 把菜单、列表框和标签页作为复合组件来暴露。
- React Router 的 `<Routes>` 和 `<Route>` 以一种类似的方式协作。
- Vue 用 `provide` 和 `inject` 加上插槽实现了同样的效果，而 Svelte 用它的 context API 实现了同样的效果。
- HTML 的 `<select>`/`<option>` 和 `<table>`/`<tr>`/`<td>` 元素是平台自己的复合组件。

## 相关模式

- [提供者模式](../提供者模式/)：复合组件在内部用来共享状态的 context 机制。
- [渲染属性](../渲染属性/)：用一个由调用者提供的函数、而不是一组有名字的部件来共享状态。
- [高阶组件](../高阶组件/)：一种较旧的注入共享状态的方式，不太适合由多个部分组成的控件。
- [组合模式](../组合模式/)：复合组件所形成的父组件与部件之树，对整体进行统一的处理。
- [中介者模式](../中介者模式/)：根组件协调各个部件，使它们从不相互引用。
- [容器组件与展示组件](../容器组件与展示组件/)：部件在形态上是展示性的，却读取隐式的状态，这有意地模糊了那种拆分。
- [原子设计](../原子设计/)：一套用于描述部件以及它们所形成的更大控件的词汇。

## 参考文献与延伸阅读

- Kent C. Dodds，“React Hooks: Compound Components”，kentcdodds.com。<https://kentcdodds.com/blog/compound-components-with-react-hooks>
- Lydia Hallie 和 Addy Osmani，“Compound Pattern”，载于 *Learning Patterns*，patterns.dev。
- W3C，WAI-ARIA 创作实践指南，“Tabs Pattern”。<https://www.w3.org/WAI/ARIA/apg/patterns/tabs/>
- Radix UI 文档，“Tabs”。<https://www.radix-ui.com/primitives/docs/components/tabs>
- React 文档，“Passing Data Deeply with Context”。<https://react.dev/learn/passing-data-deeply-with-context>
- React 文档，“cloneElement”。<https://react.dev/reference/react/cloneElement>
- React 文档，“Children”。<https://react.dev/reference/react/Children>
- Vue 文档，“Provide / Inject”。<https://vuejs.org/guide/components/provide-inject.html>
- Headless UI 文档。<https://headlessui.com/>
