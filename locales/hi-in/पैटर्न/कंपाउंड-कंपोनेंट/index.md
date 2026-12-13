---
title: कंपाउंड कंपोनेंट
slug: कंपाउंड-कंपोनेंट
category: user-interface
kind: pattern
summary: घटकों का एक समूह जो एक widget के रूप में साथ काम करता है, अपने parent के ज़रिए अंतर्निहित state साझा करता है ताकि caller उस state को हाथ से जोड़े बिना markup को स्वतंत्र रूप से रचे।
aliases:
  - कंपाउंड कंपोनेंट्स
  - संयुक्त घटक
  - कंपाउंड कंपोनेंट पैटर्न
  - Compound Components
  - Compound Component Pattern
tags:
  - react
  - components
  - composition
  - accessibility
related:
  - प्रोवाइडर
  - रेंडर-प्रॉप्स
  - हायर-ऑर्डर-कंपोनेंट
  - कंपोज़िट
  - मीडिएटर
  - कंटेनर-प्रेज़ेंटेशनल-कंपोनेंट
  - एटॉमिक-डिज़ाइन
---
# कंपाउंड कंपोनेंट

## सारांश

compound components साथ उपयोग के लिए डिज़ाइन किए घटकों का एक समूह हैं, जैसे `Tabs`, `Tabs.List`, `Tabs.Tab`, और `Tabs.Panel`। parent साझा state (कौन सा tab चयनित है) का स्वामी है और इसे अपने children को उपलब्ध कराता है, आमतौर पर context के ज़रिए, ताकि caller टुकड़ों को किसी भी क्रम में व्यवस्थित कर सके और उन्हें किसी भी markup के अंदर नेस्ट कर सके बिना उस state को आगे-पीछे पास किए। HTML `<select>` और `<option>` elements classic सादृश्य हैं: कोई भी अकेले ज़्यादा नहीं करता, और साथ मिलकर वे एक control बनाते हैं।

## अन्य नाम

कंपाउंड कंपोनेंट पैटर्न (Compound Component Pattern)। libraries अक्सर परिणाम को एक “composable” या “anatomy-आधारित” API के रूप में वर्णित करती हैं, जहाँ एक widget का हर नामित हिस्सा अपना घटक है।

## उद्देश्य

एक बहु-भाग widget को एक घोषणात्मक, लचीला API दें, इसे सहयोगी घटकों में बाँटकर जो अंतर्निहित रूप से state साझा करते हैं, ताकि callers संरचना और layout नियंत्रित करें जबकि widget व्यवहार नियंत्रित करे।

## समस्या

एक online store के product detail पृष्ठ पर विचार करें। photos के नीचे एक tab strip बैठी है: Description, Specifications, Reviews (एक गिनती badge के साथ), और Shipping and Returns। पहला कार्यान्वयन props के ज़रिए configured एक अकेला घटक है:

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

यह तब तक काम करता है जब तक लोग इसे उपयोग करना शुरू नहीं करते। marketing चाहता है कि एक “Size guide” link tab strip के अंदर बैठे लेकिन एक tab न हो। mobile डिज़ाइन panels को एक sticky tab strip के ऊपर चाहता है। एक टीम चाहती है कि Reviews tab reviews लोड होने तक अक्षम रहे। एक दूसरी एक label से पहले एक icon और दूसरे पर एक tooltip चाहती है। हर अनुरोध एक और prop में बदल जाता है: `tabsPosition`, `extraTabListContent`, `disabled`, `icon`, `renderLabel`, `tooltip`। एक वर्ष बाद घटक में 20 props हैं, एक configuration object जो इसके उत्पन्न markup को दर्पण करता है, और शर्तों से भरा एक “सब कुछ render करें” फ़ंक्शन।

इसे कभी-कभी एक “apropcalypse” कहा जाता है। घटक व्यवहार (चयन, keyboard navigation, ARIA attributes) और संरचना (क्या कहाँ जाता है) दोनों का स्वामी है, और हर संरचनात्मक भिन्नता इसके props में रिसती है। callers वास्तव में जो चाहते हैं वह है markup स्वयं लिखना और व्यवहार को मुफ़्त में साथ आने देना।

## संदर्भ और प्रभावी कारक

- **व्यवहार साझा और बारीक है।** चयन, focus प्रबंधन, arrow-key navigation, और [WAI-ARIA](https://en.wikipedia.org/wiki/WAI-ARIA) roles और attributes हर जगह सही होने चाहिए जहाँ widget दिखता है।
- **संरचना प्रति उपयोग भिन्न है।** क्रम, wrappers, अतिरिक्त elements, icons, और layout पृष्ठ से पृष्ठ भिन्न हैं।
- **configuration objects बुरी तरह scale करते हैं।** हर संरचनात्मक ज़रूरत एक prop बनती है, और props markup का वर्णन करने लगते हैं।
- **टुकड़ों को दृश्य wiring के बिना साझा state चाहिए।** हर tab को हाथ से `selectedId` और `onSelect` पास करना दोहरावपूर्ण और त्रुटि-प्रवण है।
- **हिस्सों को अकेले उपयोग नहीं किया जाना चाहिए।** एक `Tabs` के बाहर एक `Tab` एक bug है, और इसे ज़ोर से विफल होना चाहिए।
- **अंतर्निहित state खोजना कठिन है।** callers `Tab` के props से नहीं देख सकते कि इसकी चयनित state कहाँ से आती है।

## समाधान

widget को एक parent और नामित हिस्सों के एक समूह में बाँटें।

प्रतिभागी हैं:

- **Root घटक** (`Tabs`): साझा state का स्वामी है, controlled (`value` और `onValueChange`) और uncontrolled (`defaultValue`) दोनों उपयोग का समर्थन करता है, IDs उत्पन्न करता है, और सब कुछ एक निजी context के ज़रिए प्रकाशित करता है। यह अपने children को अपरिवर्तित render करता है।
- **हिस्सा घटक** (`Tabs.List`, `Tabs.Tab`, `Tabs.Panel`): हर एक साझा context पढ़ता है और सही व्यवहार और accessibility attributes के साथ widget का एक टुकड़ा render करता है। हर एक root के बाहर उपयोग होने पर एक स्पष्ट त्रुटि throw करता है।
- **साझा context**: root और हिस्सों के बीच निजी चैनल। यह export नहीं होता, इसलिए state तक पहुँचने का एकमात्र तरीक़ा हिस्सों के ज़रिए है (या एक जान-बूझकर export किए hook के ज़रिए)।
- **Caller markup**: हिस्सों और किसी भी दूसरे elements को स्वतंत्र रूप से व्यवस्थित करता है।

पहले के कार्यान्वयन `React.Children.map` के साथ `props.children` पर चलते थे और `cloneElement` के साथ props inject करते थे। यह केवल सीधे children के लिए काम करता है, इसलिए एक `Tab` को एक tooltip में लपेटना इसे तोड़ देता है। यहाँ दिखाया context-आधारित रूप हिस्सों को किसी भी गहराई पर दिखने देता है, यही कारण है कि यह अब मानक दृष्टिकोण है।

संरचनात्मक रूप से, root अपने हिस्सों के लिए एक छोटे [मीडिएटर](../मीडिएटर/) के रूप में कार्य करता है: tabs और panels कभी एक-दूसरे से बात नहीं करते, केवल साझा state से। [प्रोवाइडर](../प्रोवाइडर/) पैटर्न तंत्र है; compound components उसके ऊपर बना API डिज़ाइन है।

## संरचना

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

caller tree लिखता है। root शीर्ष पर बैठता है और context के ज़रिए state प्रकाशित करता है। tabs और panels किसी भी wrappers के अंदर, किसी भी क्रम में, सामान्य elements के साथ नेस्ट हो सकते हैं। हर हिस्सा context से वह खींचता है जिसकी इसे ज़रूरत है: एक tab जानता है कि क्या यह चयनित है और स्वयं को कैसे चुनना है; एक panel जानता है कि क्या यह दृश्य है और कौन सा tab इसे label करता है।

## उदाहरण

root और निजी context।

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

हिस्से। `List` tabs के लिए WAI-ARIA Authoring Practices का पालन करते हुए arrow-key navigation संभालता है; `Tab` और `Panel` roles और IDs जोड़ते हैं।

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

product पृष्ठ अब अपनी संरचना लिखता है। size-guide link tab strip के अंदर बैठता है, Reviews tab गिनती लोड होने तक अक्षम है, और एक tooltip कुछ तोड़े बिना एक tab को लपेटता है, क्योंकि हिस्से अपनी स्थिति के बजाय context के ज़रिए अपनी state पाते हैं।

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

एक पृष्ठ जिसे चयनित tab को URL के साथ sync करना है controlled रूप, `<Tabs value={tab} onValueChange={setTab}>`, उपयोग करता है, और और कुछ नहीं बदलता। keyboard व्यवहार, roles, और ID wiring हर पृष्ठ पर समान हैं, और समस्या के किसी भी संरचनात्मक अनुरोध को एक नए prop की ज़रूरत नहीं पड़ी।

## कब उपयोग करें

- एक widget के कई अलग हिस्से हैं (trigger, list, item, panel, header) और callers को उन्हें अलग ढंग से व्यवस्थित करना है।
- हिस्से ऐसी state साझा करते हैं जिसे callers को जोड़ना नहीं पड़ना चाहिए: चयन, खुला या बंद, focused item, सक्रिय चरण।
- आप एक design system या घटक library बना रहे हैं जहाँ layout का लचीलापन एक न्यूनतम call site से अधिक मायने रखता है।
- accessibility व्यवहार (roles, keyboard प्रबंधन, focus) सूक्ष्म है और इसे एक बार लागू और सही ढंग से फिर से उपयोग किया जाना चाहिए।
- एक configuration-object API ने ऐसे props जमा किए हैं जो व्यवहार के बजाय markup का वर्णन करते हैं।

## कब उपयोग न करें

- widget का एक स्थिर layout और कम विकल्प हैं। सादे props वाला एक अकेला घटक उपयोग और दस्तावेज़ित करने में आसान है।
- callers को मनमाना output render करने के लिए साझा state चाहिए। एक [रेंडर प्रॉप्स](../रेंडर-प्रॉप्स/) API या state लौटाने वाला एक hook अधिक सीधा है।
- हिस्से अपने आप में सार्थक होंगे। अगर एक “हिस्सा” parent के बाहर उपयोगी है, तो यह बस एक घटक है।
- डेटा एक लंबी, समान सूची है जिसे एक array के रूप में बेहतर वर्णित किया जाता है (उदाहरण के लिए 200 table पंक्तियाँ)। एक data prop और एक row renderer उपयोग करें।
- टीम अंतर्निहित युग्मन बर्दाश्त नहीं कर सकती। compound हिस्से एक ऐसे पूर्वज पर निर्भर हैं जिसका उनके props उल्लेख नहीं करते।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| callers सादे markup से संरचना, क्रम, और wrappers नियंत्रित करते हैं | एक configure करने योग्य घटक से सीखने और दस्तावेज़ित करने के लिए अधिक घटक |
| व्यवहार और accessibility एक जगह रहते हैं और सुसंगत रहते हैं | हिस्से अंतर्निहित रूप से एक पूर्वज पर निर्भर हैं, जिसे props प्रकट नहीं करते |
| संरचनात्मक भिन्नताओं से prop विस्फोट से बचाता है | अवैध रचनाएँ (tab के बिना एक panel) संभव हैं और केवल run time पर पकड़ी जाती हैं |
| context उपयोग होने पर हिस्सों को कहीं भी लपेटा और नेस्ट किया जा सकता है | एक context मान बदलाव हर हिस्से को फिर से render करता है; बड़े widgets को memoization चाहिए हो सकता है |
| समान हिस्सों के साथ controlled और uncontrolled उपयोग का समर्थन करता है | server-rendered या स्थिर रूप से विश्लेषित trees हमेशा नहीं बता सकते कि कौन से हिस्से मौजूद हैं |

केंद्रीय तनाव लचीलेपन और मार्गदर्शन के बीच है। एक अकेला configure करने योग्य घटक callers को ठीक बताता है कि क्या संभव है, और इसके props विकल्पों की एक पूर्ण, typed सूची हैं; लेकिन हर नए layout को एक नया prop चाहिए। compound components layout caller को सौंपते हैं और केवल व्यवहार रखते हैं, जो prop विस्फोट समाप्त करता है, एक ऐसे API की क़ीमत पर जो एक props table के बजाय उदाहरणों से सीखा जाता है। अधिकांश परिपक्व घटक libraries interactive widgets के लिए compound components और सरल वालों के लिए सादे props पर स्थिर हुई हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **context उपयोग करें, `cloneElement` नहीं।** `cloneElement` के साथ `React.Children.map` केवल सीधे children तक पहुँचता है और जैसे ही एक caller एक हिस्से को लपेटता है टूट जाता है। React दस्तावेज़ीकरण अब इसे legacy APIs में सूचीबद्ध करता है।
- **root के बाहर ज़ोर से विफल हों।** `useTabsContext` रक्षक एक भ्रमित करने वाले `undefined` को एक स्पष्ट त्रुटि संदेश में बदलता है।
- **controlled और uncontrolled मोड का समर्थन करें।** form inputs जैसी ही परिपाटी का पालन करें: `onValueChange` के साथ `value`, या अकेले `defaultValue`।
- **`useId` के साथ IDs उत्पन्न करें।** यह server और client rendering के पार स्थिर है, जिसकी `aria-controls` जैसे ARIA attributes को ज़रूरत है।
- **WAI-ARIA Authoring Practices का पालन करें।** वे tabs, accordions, menus, और listboxes के लिए roles, states, और keyboard व्यवहार निर्दिष्ट करती हैं। उन्हें कॉपी करें, सुधार न करें।
- **एक namespace उजागर करें।** `Object.assign(Tabs, { List, Tab, Panel })` `Tabs.Tab` को autocompletion देता है। कुछ libraries इसके बजाय अलग नाम (`TabsList`, `TabsTrigger`) export करती हैं, जो tree-shake होते हैं और server components के साथ बेहतर काम करते हैं।
- **रचना परखें।** wrappers के साथ यथार्थवादी markup render करें, फिर इसे keyboard events से चलाएँ जैसे एक उपयोगकर्ता करेगा।

## ज्ञात उपयोग

- रेडिक्स UI Primitives हर widget को नामित हिस्सों से बनाते हैं, जैसे `Tabs.Root`, `Tabs.List`, `Tabs.Trigger`, और `Tabs.Content`।
- हेडलेस UI और Reach UI menus, listboxes, और tabs को compound components के रूप में उजागर करते हैं।
- रिएक्ट Router के `<Routes>` और `<Route>` एक समान तरीक़े से सहयोग करते हैं।
- व्यू `provide` और `inject` और slots के साथ वही प्रभाव प्राप्त करता है, और Svelte अपने context API के साथ।
- एचटीएमएल `<select>`/`<option>` और `<table>`/`<tr>`/`<td>` elements platform के अपने compound components हैं।

## संबंधित पैटर्न

- [प्रोवाइडर](../प्रोवाइडर/): वह context तंत्र जिसे compound components state साझा करने के लिए आंतरिक रूप से उपयोग करते हैं।
- [रेंडर प्रॉप्स](../रेंडर-प्रॉप्स/): नामित हिस्सों के एक समूह के बजाय एक caller-प्रदत्त फ़ंक्शन के साथ state साझा करता है।
- [हायर-ऑर्डर कंपोनेंट](../हायर-ऑर्डर-कंपोनेंट/): साझा state inject करने का एक पुराना तरीक़ा, बहु-भाग widgets के लिए अनुपयुक्त।
- [कंपोज़िट](../कंपोज़िट/): parent-और-हिस्सों का tree जिसे compound components बनाते हैं, पूरे के समान व्यवहार के साथ।
- [मीडिएटर](../मीडिएटर/): root हिस्सों का समन्वय करता है ताकि वे कभी एक-दूसरे का संदर्भ न लें।
- [कंटेनर-प्रेज़ेंटेशनल कंपोनेंट](../कंटेनर-प्रेज़ेंटेशनल-कंपोनेंट/): हिस्से आकार में presentational हैं लेकिन अंतर्निहित state पढ़ते हैं, जो उस विभाजन को जान-बूझकर धुँधला करता है।
- [एटॉमिक डिज़ाइन](../एटॉमिक-डिज़ाइन/): हिस्सों और उनके बनाए बड़े widgets के लिए एक शब्दावली।

## संदर्भ और आगे पढ़ने के लिए

- Kent C. Dodds, “React Hooks: Compound Components”, kentcdodds.com। <https://kentcdodds.com/blog/compound-components-with-react-hooks>
- Lydia Hallie और Addy Osmani, “Compound Pattern”, *Learning Patterns* में, patterns.dev।
- W3C, WAI-ARIA Authoring Practices Guide, “Tabs Pattern”। <https://www.w3.org/WAI/ARIA/apg/patterns/tabs/>
- Radix UI दस्तावेज़ीकरण, “Tabs”। <https://www.radix-ui.com/primitives/docs/components/tabs>
- React दस्तावेज़ीकरण, “Passing Data Deeply with Context”। <https://react.dev/learn/passing-data-deeply-with-context>
- React दस्तावेज़ीकरण, “cloneElement”। <https://react.dev/reference/react/cloneElement>
- React दस्तावेज़ीकरण, “Children”। <https://react.dev/reference/react/Children>
- Vue दस्तावेज़ीकरण, “Provide / Inject”। <https://vuejs.org/guide/components/provide-inject.html>
- Headless UI दस्तावेज़ीकरण। <https://headlessui.com/>
