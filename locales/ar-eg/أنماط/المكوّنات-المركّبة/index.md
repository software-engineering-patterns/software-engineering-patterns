---
title: المكوّنات المركّبة
slug: المكوّنات-المركّبة
category: user-interface
kind: pattern
summary: مجموعة مكونات تعمل معًا عنصر واجهة واحدًا، تتشارك حالة ضمنية عبر أبيها فيركّب المستدعي الترميز بحرية دون توصيل تلك الحالة يدويًا.
aliases:
  - المكوّنات المركّبة
  - نمط المكونات المركّبة
  - Compound Components
  - Compound Component Pattern
tags:
  - react
  - components
  - composition
  - accessibility
related:
  - المزوّد
  - خصائص-العرض
  - المكوّن-عالي-الرتبة
  - المركّب
  - الوسيط
  - مكوّنات-الحاوية-والعرض
  - التصميم-الذري
---
# المكوّنات المركّبة

## ملخص

المكونات المركّبة مجموعة مكونات مصممة لتُستخدم معًا، مثل `Tabs`، و`Tabs.List`، و`Tabs.Tab`، و`Tabs.Panel`. يملك الأب الحالة المشتركة (أي لسان محدد) ويتيحها لأبنائه، عادةً عبر السياق، فيستطيع المستدعي ترتيب القطع بأي ترتيب وتداخلها داخل أي ترميز دون تمرير تلك الحالة. والعنصران `<select>` و`<option>` في HTML هما التشبيه الكلاسيكي: لا يفعل أيٌّ منهما الكثير وحده، ومعًا يشكّلان عنصر تحكم واحدًا.

## أسماء أخرى

نمط المكونات المركّبة (Compound Component Pattern). وكثيرًا ما تصف المكتبات النتيجة بواجهة برمجية «قابلة للتركيب» أو «قائمة على التشريح»، حيث كل جزء مسمّى من عنصر الواجهة مكوّن قائم بذاته.

## الغرض

إعطاء عنصر واجهة متعدد الأجزاء واجهة برمجية تصريحية مرنة بقسمته إلى مكونات متعاونة تتشارك الحالة ضمنيًا، فيتحكم المستدعون في البنية والتخطيط بينما يتحكم عنصر الواجهة في السلوك.

## المشكلة

تأمل صفحة تفاصيل المنتج في متجر إلكتروني. تحت الصور يجلس شريط ألسنة: الوصف، والمواصفات، والمراجعات (بشارة عدد)، والشحن والإرجاع. التنفيذ الأول مكوّن واحد مضبوط عبر الخصائص:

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

يعمل حتى يبدأ الناس استخدامه. يريد فريق التسويق رابط «دليل المقاسات» يجلس داخل شريط الألسنة لكن لا يكون لسانًا. ويريد تصميم الهاتف اللوحات فوق شريط ألسنة لاصق. ويريد فريق تعطيل لسان المراجعات حتى تُحمّل المراجعات. ويريد آخر أيقونة قبل ملصق وتلميحًا على آخر. يتحول كل طلب إلى خاصية أخرى: `tabsPosition`، و`extraTabListContent`، و`disabled`، و`icon`، و`renderLabel`، و`tooltip`. وبعد سنة يكون للمكوّن 20 خاصية، وكائن ضبط يعكس الترميز الذي يولّده، ودالة «اعرض كل شيء» مليئة بالشروط.

يُسمّى هذا أحيانًا «نهاية عالم الخصائص». يملك المكوّن السلوك (التحديد، والتنقل بلوحة المفاتيح، وسمات ARIA) والبنية (ما يذهب أين) معًا، ويتسرب كل تنوع بنيوي إلى خصائصه. وما يريده المستدعون فعلًا كتابة الترميز بأنفسهم وأن يأتي السلوك معه مجانًا.

## السياق والقوى المؤثرة

- **السلوك مشترك ودقيق.** يجب أن تكون إدارة التحديد، والتركيز، والتنقل بمفاتيح الأسهم، وأدوار [WAI-ARIA](https://en.wikipedia.org/wiki/WAI-ARIA) وسماتها صحيحة في كل مكان يظهر فيه عنصر الواجهة.
- **تتنوع البنية حسب الاستخدام.** يختلف الترتيب، والمغلِّفات، والعناصر الإضافية، والأيقونات، والتخطيط من صفحة إلى أخرى.
- **تتوسع كائنات الضبط بشكل سيئ.** تصبح كل حاجة بنيوية خاصية، وتبدأ الخصائص بوصف الترميز.
- **تحتاج القطع حالة مشتركة دون توصيل مرئي.** تمرير `selectedId` و`onSelect` إلى كل لسان يدويًا تكراري وعرضة للخطأ.
- **يجب ألا تُستخدم الأجزاء وحدها.** `Tab` خارج `Tabs` علة، وينبغي أن يفشل بصوت عالٍ.
- **الحالة الضمنية أصعب اكتشافًا.** لا يستطيع المستدعون أن يروا من خصائص `Tab` من أين تأتي حالة تحديده.

## الحل

قسّم عنصر الواجهة إلى أب ومجموعة أجزاء مسمّاة.

المشاركون:

- **المكوّن الجذر** (`Tabs`): يملك الحالة المشتركة، ويدعم الاستخدام المتحكَّم به (`value` و`onValueChange`) وغير المتحكَّم به (`defaultValue`)، ويولّد المعرّفات، وينشر كل شيء عبر سياق خاص. ويعرض أبناءه دون تغيير.
- **مكونات الأجزاء** (`Tabs.List`، و`Tabs.Tab`، و`Tabs.Panel`): يقرأ كلٌّ منها السياق المشترك ويعرض قطعة واحدة من عنصر الواجهة بالسلوك وسمات سهولة الوصول الصحيحة. ويرمي كلٌّ منها خطأً واضحًا إن استُخدم خارج جذر.
- **السياق المشترك**: القناة الخاصة بين الجذر والأجزاء. لا يُصدَّر، فالطريقة الوحيدة لبلوغ الحالة عبر الأجزاء (أو خطاف مُصدَّر عمدًا).
- **ترميز المستدعي**: يرتب الأجزاء وأي عناصر أخرى بحرية.

مشت التنفيذات الأقدم على `props.children` بـ`React.Children.map` وحقنت الخصائص بـ`cloneElement`. ولا يعمل ذلك إلا للأبناء المباشرين، فتغليف `Tab` في تلميح يكسره. وتدع الصيغة القائمة على السياق المعروضة هنا الأجزاء تظهر على أي عمق، ولهذا أصبحت الآن المقاربة القياسية.

بنيويًا، يعمل الجذر [الوسيط](../الوسيط/) صغيرًا لأجزائه: لا تتحدث الألسنة واللوحات إلى بعضها أبدًا، بل إلى الحالة المشتركة فقط. ونمط [المزوّد](../المزوّد/) هو الآلية؛ والمكونات المركّبة تصميم الواجهة البرمجية المبني فوقها.

## البنية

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

يكتب المستدعي الشجرة. يجلس الجذر في الأعلى وينشر الحالة عبر السياق. وقد تتداخل الألسنة واللوحات داخل أي مغلِّفات، بأي ترتيب، إلى جانب عناصر عادية. ويسحب كل جزء ما يحتاجه من السياق: يعرف اللسان هل هو محدد وكيف يحدد نفسه؛ وتعرف اللوحة هل هي ظاهرة وأي لسان يسمّيها.

## مثال

الجذر والسياق الخاص.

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

الأجزاء. يعالج `List` التنقل بمفاتيح الأسهم متبعًا WAI-ARIA Authoring Practices للألسنة؛ ويوصل `Tab` و`Panel` الأدوار والمعرّفات.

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

تكتب صفحة المنتج الآن بنيتها الخاصة. يجلس رابط دليل المقاسات داخل شريط الألسنة، ويُعطّل لسان المراجعات حتى يُحمّل العدد، ويغلّف تلميح لسانًا واحدًا دون كسر أي شيء، لأن الأجزاء تجد حالتها عبر السياق لا عبر موضعها.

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

تستخدم صفحة تحتاج مزامنة اللسان المحدد مع الرابط الصيغة المتحكَّم بها، `<Tabs value={tab} onValueChange={setTab}>`، ولا يتغير شيء آخر. وسلوك لوحة المفاتيح، والأدوار، وتوصيل المعرّفات هي نفسها في كل صفحة، ولم يحتج أي من الطلبات البنيوية في المشكلة خاصية جديدة.

## متى تستخدمه

- لعنصر واجهة عدة أجزاء متميزة (المشغّل، والقائمة، والبند، واللوحة، والترويسة) ويحتاج المستدعون ترتيبها بشكل مختلف.
- تتشارك الأجزاء حالة ينبغي ألا يضطر المستدعون إلى توصيلها: التحديد، والفتح أو الإغلاق، والبند المركّز، والخطوة النشطة.
- تبني نظام تصميم أو مكتبة مكونات حيث مرونة التخطيط أهم من موضع استدعاء أدنى.
- سلوك سهولة الوصول (الأدوار، ومعالجة لوحة المفاتيح، والتركيز) دقيق ويجب تنفيذه مرة وإعادة استخدامه بشكل صحيح.
- راكمت واجهة برمجية بكائن ضبط خصائص تصف الترميز لا السلوك.

## متى لا تستخدمه

- لعنصر الواجهة تخطيط ثابت واحد وخيارات قليلة. مكوّن واحد بخصائص عادية أسهل استخدامًا وتوثيقًا.
- يحتاج المستدعون الحالة المشتركة لعرض مخرجات عشوائية. واجهة [خصائص العرض](../خصائص-العرض/) أو خطاف يعيد الحالة أكثر مباشرة.
- ستكون الأجزاء ذات معنى وحدها. إن كان «جزء» مفيدًا خارج الأب، فهو مجرد مكوّن.
- البيانات قائمة طويلة موحدة يُحسن وصفها مصفوفة (مثلًا 200 صف جدول). استخدم خاصية بيانات وعارض صفوف.
- لا يستطيع الفريق تحمّل الاقتران الضمني. تعتمد الأجزاء المركّبة على سلف لا تذكره خصائصها.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يتحكم المستدعون في البنية، والترتيب، والمغلِّفات بترميز عادي | مكونات أكثر للتعلم والتوثيق من مكوّن واحد قابل للضبط |
| يعيش السلوك وسهولة الوصول في مكان واحد ويبقيان متسقين | تعتمد الأجزاء ضمنيًا على سلف، لا تكشفه الخصائص |
| يتجنب انفجار الخصائص من التنوعات البنيوية | التراكيب غير الصالحة (لوحة بلا لسان) ممكنة ولا تُلتقط إلا وقت التشغيل |
| يمكن تغليف الأجزاء وتداخلها في أي مكان حين يُستخدم السياق | يعيد تغيير قيمة السياق عرض كل جزء؛ وقد تحتاج عناصر الواجهة الكبيرة تذكيرًا |
| يدعم الاستخدام المتحكَّم به وغير المتحكَّم به بالأجزاء نفسها | لا تستطيع الأشجار المعروضة على الخادم أو المحللة ساكنًا دائمًا معرفة أي الأجزاء موجود |

التوتر المحوري بين المرونة والتوجيه. يخبر مكوّن واحد قابل للضبط المستدعين بالضبط بما هو ممكن، وخصائصه قائمة كاملة منمّطة بالخيارات؛ لكن كل تخطيط جديد يحتاج خاصية جديدة. وتسلّم المكونات المركّبة التخطيط للمستدعي ولا تحتفظ إلا بالسلوك، ما ينهي انفجار الخصائص، على حساب واجهة برمجية تُتعلّم من الأمثلة لا من جدول خصائص واحد. واستقرت معظم مكتبات المكونات الناضجة على المكونات المركّبة لعناصر الواجهة التفاعلية والخصائص العادية للبسيطة.

## ملاحظات التنفيذ

- **استخدم السياق، لا `cloneElement`.** لا يبلغ `React.Children.map` مع `cloneElement` إلا الأبناء المباشرين وينكسر حالما يغلّف مستدعٍ جزءًا. ويدرجه توثيق React الآن بين الواجهات البرمجية القديمة.
- **افشل بصوت عالٍ خارج الجذر.** يحوّل حارس `useTabsContext` قيمة `undefined` مربكة إلى رسالة خطأ واضحة.
- **ادعم الوضعين المتحكَّم به وغير المتحكَّم به.** اتبع العرف نفسه لمدخلات النماذج: `value` مع `onValueChange`، أو `defaultValue` وحدها.
- **ولّد المعرّفات بـ`useId`.** إنه مستقر عبر العرض على الخادم والعميل، وهو ما تحتاجه سمات ARIA مثل `aria-controls`.
- **اتبع WAI-ARIA Authoring Practices.** تحدد الأدوار، والحالات، وسلوك لوحة المفاتيح للألسنة، والأكورديونات، والقوائم، وصناديق القوائم. انسخها، ولا ترتجل.
- **اكشف فضاء أسماء.** يعطي `Object.assign(Tabs, { List, Tab, Panel })` إكمالًا تلقائيًا لـ`Tabs.Tab`. وتصدّر بعض المكتبات أسماء منفصلة (`TabsList`، و`TabsTrigger`) بدلًا من ذلك، ما يُسهّل إزالة الكود غير المستخدم ويعمل أفضل مع مكونات الخادم.
- **اختبر التركيب.** اعرض ترميزًا واقعيًا بمغلِّفات، ثم قُده بأحداث لوحة المفاتيح كما سيفعل مستخدم.

## استخدامات معروفة

- تبني Radix UI Primitives كل عنصر واجهة من أجزاء مسمّاة، مثل `Tabs.Root`، و`Tabs.List`، و`Tabs.Trigger`، و`Tabs.Content`.
- تكشف Headless UI وReach UI القوائم، وصناديق القوائم، والألسنة مكونات مركّبة.
- يتعاون `<Routes>` و`<Route>` في React Router بطريقة مماثلة.
- يحقق Vue الأثر نفسه بـ`provide` و`inject` زائد الخانات، ويحققه Svelte بواجهة السياق البرمجية لديه.
- العناصر `<select>`/`<option>` و`<table>`/`<tr>`/`<td>` في HTML هي المكونات المركّبة الخاصة بالمنصة.

## أنماط ذات صلة

- [المزوّد](../المزوّد/): آلية السياق التي تستخدمها المكونات المركّبة داخليًا لمشاركة الحالة.
- [خصائص العرض](../خصائص-العرض/): يشارك الحالة مع دالة واحدة يوفرها المستدعي بدلًا من مجموعة أجزاء مسمّاة.
- [المكوّن عالي الرتبة](../المكوّن-عالي-الرتبة/): طريقة أقدم لحقن الحالة المشتركة، غير ملائمة لعناصر الواجهة متعددة الأجزاء.
- [المركّب](../المركّب/): شجرة الأب والأجزاء التي تشكّلها المكونات المركّبة، بمعاملة موحدة للكل.
- [الوسيط](../الوسيط/): ينسق الجذر الأجزاء فلا تشير إلى بعضها أبدًا.
- [مكوّنات الحاوية والعرض](../مكوّنات-الحاوية-والعرض/): الأجزاء عرضية الشكل لكنها تقرأ حالة ضمنية، ما يطمس ذلك الفصل عمدًا.
- [التصميم الذري](../التصميم-الذري/): مفردات للأجزاء ولعناصر الواجهة الأكبر التي تشكّلها.

## المراجع وقراءات إضافية

- Kent C. Dodds، «React Hooks: Compound Components»، kentcdodds.com. <https://kentcdodds.com/blog/compound-components-with-react-hooks>
- Lydia Hallie وAddy Osmani، «Compound Pattern»، في *Learning Patterns*، patterns.dev.
- W3C، WAI-ARIA Authoring Practices Guide، «Tabs Pattern». <https://www.w3.org/WAI/ARIA/apg/patterns/tabs/>
- توثيق Radix UI، «Tabs». <https://www.radix-ui.com/primitives/docs/components/tabs>
- توثيق React، «Passing Data Deeply with Context». <https://react.dev/learn/passing-data-deeply-with-context>
- توثيق React، «cloneElement». <https://react.dev/reference/react/cloneElement>
- توثيق React، «Children». <https://react.dev/reference/react/Children>
- توثيق Vue، «Provide / Inject». <https://vuejs.org/guide/components/provide-inject.html>
- توثيق Headless UI. <https://headlessui.com/>
