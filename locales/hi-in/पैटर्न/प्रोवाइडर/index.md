---
title: प्रोवाइडर
slug: प्रोवाइडर
category: user-interface
kind: pattern
summary: एक घटक subtree के शीर्ष पर एक मान रखें ताकि कोई भी वंशज इसे सीधे पढ़ सके, बीच के हर घटक से इसे पास किए बिना।
aliases:
  - प्रोवाइडर
  - प्रदाता
  - कॉन्टेक्स्ट प्रोवाइडर
  - प्रोवाइडर पैटर्न
  - Provider
  - Context Provider
  - Provider Pattern
tags:
  - react
  - state-management
  - dependency-injection
  - front-end
related:
  - डिपेंडेंसी-इंजेक्शन
  - सर्विस-लोकेटर
  - ग्लोबल-डेटा
  - कंपाउंड-कंपोनेंट
  - फ़्लक्स
  - ऑब्ज़र्वर
  - थ्रेड-लोकल-स्टोरेज
  - हायर-ऑर्डर-कंपोनेंट
---
# प्रोवाइडर

## सारांश

Provider पैटर्न एक मान को एक घटक tree के पूरे subtree को उपलब्ध कराता है। एक provider घटक शीर्ष के पास बैठता है और मान रखता है; कोई भी वंशज, किसी भी गहराई पर, इसे माँगकर पढ़ सकता है, बिना बीच के घटकों के इसे props के रूप में आगे पास किए। React का Context API सबसे प्रसिद्ध कार्यान्वयन है, और वही विचार Vue के `provide`/`inject`, Svelte के context, Angular के पदानुक्रमित injectors, और Flutter के `provider` package में दिखता है। यह UI tree के ज़रिए दायरे वाला [dependency injection](https://en.wikipedia.org/wiki/Dependency_injection) है।

## अन्य नाम

कॉन्टेक्स्ट प्रोवाइडर (Context Provider), प्रोवाइडर पैटर्न (Provider Pattern)। उपभोग करने वाले पक्ष को अक्सर एक “consumer” कहा जाता है, और जिस समस्या को यह हल करता है उसे आमतौर पर “prop drilling” कहा जाता है।

## उद्देश्य

एक subtree में कई घटकों के साथ डेटा या सर्विसें साझा करें, बीच के हर घटक के props से उन्हें पिरोए बिना, जबकि मान को उस subtree तक सीमित और testing के लिए बदलने योग्य रखें।

## समस्या

एक online दुकान के storefront पर विचार करें। shopping cart कई जगहों पर चाहिए: header badge item गिनती दिखाता है, product cards “In cart” और एक add बटन दिखाते हैं, mini-cart drawer items सूचीबद्ध करता है, checkout पृष्ठ योग दिखाता है, और एक product पृष्ठ के अंदर गहरा एक recommendations carousel पहले से cart में items छिपाता है।

cart state `App` घटक में रहती है, और हर उपभोक्ता कई स्तर नीचे है। इसलिए `App` `cart` और `addToCart` को `Layout` को पास करता है, जो उन्हें `Header` और `Page` को पास करता है। `Page` उन्हें `ProductPage` को पास करता है, जो उन्हें `ProductDetails` और `RecommendationsSection` को पास करता है, जो उन्हें `Carousel` को पास करता है, जो उन्हें हर `ProductCard` को पास करता है। उनमें से अधिकांश घटक कभी cart उपयोग नहीं करते। वे इसे आगे भेजते हैं क्योंकि उनके नीचे कुछ करता है।

यह prop drilling तीन तरीक़ों से चोट पहुँचाता है। हर बीच के घटक का props interface cart का उल्लेख करता है, इसलिए एक नई cart action जोड़ने का मतलब छह signatures संपादित करना है। ऐसे घटक जिन्हें पुन: प्रयोज्य होना चाहिए (`Carousel`, `Layout`) अब cart प्रकारों से जुड़े हैं। और `RecommendationsSection` को दूसरे पृष्ठ पर ले जाना तब तक टूटता है जब तक कोई नए पथ पर props की शृंखला फिर से न बनाए।

एक module-स्तरीय variable, `export const cart = ...`, शृंखला से बचाएगा, लेकिन तब हर test एक cart साझा करता है, एक साथ दो अनुरोध render करने वाला एक server उनके carts मिला देता है, और आप एक fake cart के साथ एक preview render नहीं कर सकते। आप कुछ ऐसा चाहते हैं जो ज़रूरत वाले घटकों के लिए एक global की तरह व्यवहार करे, फिर भी एक prop की तरह दायरे वाला और बदलने योग्य हो।

## संदर्भ और प्रभावी कारक

- **कुछ डेटा व्यापक और गहराई से चाहिए।** वर्तमान उपयोगकर्ता, theme, locale, मुद्रा, feature flags, cart, एक data-fetching client।
- **बीच के घटकों को परवाह नहीं करनी चाहिए।** layout और list घटकों को सामान्य रहना चाहिए और ऐसा डेटा आगे नहीं भेजना चाहिए जिसका वे कभी उपयोग नहीं करते।
- **दायरा मायने रखता है।** एक test, एक storybook preview, एक अलग theme के साथ rendered एक modal, या एक server अनुरोध को अपना मान चाहिए।
- **globals लुभावने और ख़तरनाक हैं।** एक module-स्तरीय singleton तक पहुँचना आसान है और प्रति subtree override करना असंभव। [ग्लोबल डेटा](../ग्लोबल-डेटा/) देखें।
- **निर्भरताएँ फिर भी दृश्य होनी चाहिए।** छिपे इनपुट घटकों को समझना और फिर से उपयोग करना कठिन बनाते हैं।
- **अद्यतनों की एक लागत है।** जब एक प्रदत्त मान बदलता है, इसे पढ़ने वाला हर घटक फिर से render होता है।

## समाधान

एक context object बनाएँ, tree में ऊँचे मान के साथ एक provider घटक render करें, और किसी भी वंशज में एक lookup के साथ मान पढ़ें। lookup tree में ऊपर चलता है और निकटतम provider से मान लौटाता है।

प्रतिभागी हैं:

- **Context**: एक typed key जो एक प्रकार के प्रदत्त मान की पहचान करती है, जैसे `CartContext`। यह तब के लिए एक default परिभाषित कर सकती है जब कोई provider मौजूद न हो, लेकिन एक अनुपस्थित provider आमतौर पर एक bug है।
- **Provider घटक**: मान का स्वामी है या इसे प्राप्त करता है और अपने children के चारों ओर `<CartContext.Provider value={...}>` render करता है। यह दायरा तय करता है: इसके नीचे सब कुछ यह मान देखता है।
- **Consumer**: कोई भी वंशज जो मान पढ़ता है, React में `useContext` के ज़रिए, आमतौर पर `useCart()` जैसे एक custom hook में लिपटा जो एक अनुपस्थित-provider जाँच जोड़ता है।
- **नेस्टेड provider** (वैकल्पिक): tree में नीचे एक provider जो अपने subtree के लिए मान override करता है, जैसे एक light पृष्ठ के अंदर एक dark-theme खंड।

इस catalog में पड़ोसियों से महत्वपूर्ण अंतर:

- [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/) की तुलना में, Provider ऐसा DI है जहाँ “container” घटक tree है और दायरा एक subtree है। consumers अभी भी key द्वारा निर्भरता माँगते हैं, इसलिए उपभोग पक्ष constructor injection के बजाय एक lookup जैसा अधिक दिखता है।
- [सर्विस लोकेटर](../सर्विस-लोकेटर/) की तुलना में, lookup global नहीं है। यह निकटतम पूर्वज के विरुद्ध हल होता है, यही प्रति-subtree overrides और अलग tests को संभव बनाता है।
- [ग्लोबल डेटा](../ग्लोबल-डेटा/) की तुलना में, मान का एक स्वामी और एक दायरा है, और आप एक और provider render करके इसे बदल सकते हैं।
- [थ्रेड-लोकल स्टोरेज](../थ्रेड-लोकल-स्टोरेज/) की तुलना में, दायरा एक execution thread के बजाय UI tree में एक स्थिति है, लेकिन प्रेरणा वही है: parameter threading के बिना परिवेशी context।

## संरचना

```mermaid
flowchart TD
    App --> CP["CartProvider (value: cart, actions)"]
    CP --> Layout
    Layout --> Header
    Header --> Badge["CartBadge: useCart()"]
    Layout --> Page
    Page --> ProductPage
    ProductPage --> Recs[RecommendationsSection]
    Recs --> Carousel
    Carousel --> Card["ProductCard: useCart(), useCartActions()"]
    Page --> Checkout["CheckoutSummary: useCart()"]
```

`CartProvider` application को एक बार लपेटता है। `Layout`, `Page`, `ProductPage`, `RecommendationsSection`, और `Carousel` cart के बारे में कुछ नहीं जानते। तीनों consumers इसे hooks के साथ सीधे पढ़ते हैं, और React प्रदत्त मान बदलने पर उन्हें फिर से render करता है।

## उदाहरण

cart तर्क एक [रिड्यूसर](../रिड्यूसर/) है, इसलिए state बदलाव शुद्ध और परखने में आसान हैं। provider reducer का स्वामी है, server के साथ sync करता है, और state और actions को दो contexts में बाँटता है ताकि केवल dispatch करने वाले घटक cart सामग्री बदलने पर फिर से render न हों।

```tsx
import { createContext, useContext, useEffect, useMemo, useReducer, type ReactNode } from "react";

export interface CartLine { sku: string; name: string; unitPriceCents: number; quantity: number }
export interface CartState {
  lines: CartLine[];
  status: "idle" | "syncing" | "error";
  revision: number; // bumped by local edits only, so loading never triggers a save
}

type CartAction =
  | { type: "added"; line: Omit<CartLine, "quantity">; quantity: number }
  | { type: "removed"; sku: string }
  | { type: "loaded"; lines: CartLine[] }
  | { type: "sync-started" }
  | { type: "sync-succeeded" }
  | { type: "sync-failed" };

function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case "added": {
      const existing = state.lines.find((l) => l.sku === action.line.sku);
      const lines = existing
        ? state.lines.map((l) => (l.sku === action.line.sku ? { ...l, quantity: l.quantity + action.quantity } : l))
        : [...state.lines, { ...action.line, quantity: action.quantity }];
      return { ...state, lines, revision: state.revision + 1 };
    }
    case "removed":
      return { ...state, lines: state.lines.filter((l) => l.sku !== action.sku), revision: state.revision + 1 };
    case "loaded":
      return { ...state, lines: action.lines, status: "idle" };
    case "sync-started":
      return { ...state, status: "syncing" };
    case "sync-succeeded":
      return { ...state, status: "idle" };
    case "sync-failed":
      return { ...state, status: "error" };
  }
}

export interface CartActions {
  add: (line: Omit<CartLine, "quantity">, quantity?: number) => void;
  remove: (sku: string) => void;
}

export interface CartApi {
  load(): Promise<CartLine[]>;
  save(lines: CartLine[]): Promise<void>;
}

const CartStateContext = createContext<CartState | null>(null);
const CartActionsContext = createContext<CartActions | null>(null);
```

स्वयं provider। inject किए `api` पर ध्यान दें, जो provider को tests और previews में एक fake के साथ render करना आसान बनाता है।

```tsx
export function CartProvider({ api, initial, children }: { api: CartApi; initial?: CartLine[]; children: ReactNode }) {
  const [state, dispatch] = useReducer(cartReducer, { lines: initial ?? [], status: "idle", revision: 0 });

  useEffect(() => {
    if (initial) return;
    let canceled = false;
    api.load().then((lines) => {
      if (!canceled) dispatch({ type: "loaded", lines });
    });
    return () => {
      canceled = true;
    };
  }, [api, initial]);

  useEffect(() => {
    if (state.revision === 0) return; // nothing edited locally yet
    const timer = setTimeout(() => {
      dispatch({ type: "sync-started" });
      api.save(state.lines).then(
        () => dispatch({ type: "sync-succeeded" }),
        () => dispatch({ type: "sync-failed" }),
      );
    }, 500); // debounce rapid clicks into one save
    return () => clearTimeout(timer);
  }, [api, state.revision, state.lines]);

  // dispatch is stable, so this object is created once and consumers of actions never re-render.
  const actions = useMemo<CartActions>(
    () => ({
      add: (line, quantity = 1) => dispatch({ type: "added", line, quantity }),
      remove: (sku) => dispatch({ type: "removed", sku }),
    }),
    [],
  );

  return (
    <CartActionsContext.Provider value={actions}>
      <CartStateContext.Provider value={state}>{children}</CartStateContext.Provider>
    </CartActionsContext.Provider>
  );
}

export function useCart(): CartState & { itemCount: number; subtotalCents: number } {
  const state = useContext(CartStateContext);
  if (!state) throw new Error("useCart must be used inside <CartProvider>");
  const itemCount = state.lines.reduce((n, l) => n + l.quantity, 0);
  const subtotalCents = state.lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
  return { ...state, itemCount, subtotalCents };
}

export function useCartActions(): CartActions {
  const actions = useContext(CartActionsContext);
  if (!actions) throw new Error("useCartActions must be used inside <CartProvider>");
  return actions;
}
```

tree में कहीं भी consumers। `App` और इन घटकों के बीच कुछ भी cart का उल्लेख नहीं करता।

```tsx
export function CartBadge() {
  const { itemCount, status } = useCart();
  return (
    <a href="/cart" aria-label={`Cart, ${itemCount} items`}>
      Cart ({itemCount}){status === "error" && " - not saved"}
    </a>
  );
}

export function ProductCard({ product }: { product: { sku: string; name: string; priceCents: number } }) {
  const { lines } = useCart();
  const { add } = useCartActions();
  const inCart = lines.some((l) => l.sku === product.sku);
  return (
    <article>
      <h3>{product.name}</h3>
      <button disabled={inCart} onClick={() => add({ sku: product.sku, name: product.name, unitPriceCents: product.priceCents })}>
        {inCart ? "In cart" : "Add to cart"}
      </button>
    </article>
  );
}

const httpCartApi: CartApi = {
  load: async () => (await (await fetch("/api/cart")).json()) as CartLine[],
  save: async (lines) => {
    const res = await fetch("/api/cart", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(lines) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  },
};

export function App({ children }: { children: ReactNode }) {
  return <CartProvider api={httpCartApi}>{children}</CartProvider>;
}
```

और एक test उसी consumer को अपने provider के तहत render करता है, एक fake API और एक ज्ञात cart के साथ। कोई module mocking नहीं, tests के बीच कोई साझा global state नहीं।

```tsx
import { render, screen } from "@testing-library/react";

test("badge shows the item count from the nearest provider", () => {
  const fakeApi: CartApi = { load: async () => [], save: async () => {} };
  render(
    <CartProvider api={fakeApi} initial={[{ sku: "MUG-01", name: "Mug", unitPriceCents: 1_200, quantity: 3 }]}>
      <CartBadge />
    </CartProvider>,
  );
  expect(screen.getByRole("link", { name: "Cart, 3 items" })).toBeTruthy();
});
```

## कब उपयोग करें

- अलग गहराइयों पर कई घटकों को एक ही मान चाहिए: signed-in उपयोगकर्ता, theme, locale, मुद्रा, feature flags, या एक client object।
- बीच के घटक सामान्य हैं (layouts, lists, carousels) और उन्हें ऐसा डेटा आगे नहीं भेजना चाहिए जिसका वे उपयोग नहीं करते।
- मान को दायरे में होना चाहिए: प्रति test, प्रति preview, प्रति server अनुरोध, या एक नेस्टेड override के साथ प्रति subtree।
- आप एक module-स्तरीय singleton import किए बिना घटकों में एक सर्विस (एक API client, एक analytics client) inject करना चाहते हैं।
- आप [कंपाउंड कंपोनेंट](../कंपाउंड-कंपोनेंट/) बना रहे हैं, जिनके हिस्से एक निजी provider के ज़रिए state साझा करते हैं।

## कब उपयोग न करें

- डेटा केवल एक या दो स्तर नीचे चाहिए। सादे props स्पष्ट हैं और निर्भरता को दृश्य बनाते हैं।
- मान बहुत बार बदलता है (pointer स्थिति, scroll offset, हर keystroke पर एक text field) और कई घटक इसे पढ़ते हैं। हर बदलाव हर consumer को फिर से render करता है; selector-आधारित subscriptions वाला एक store या [सिग्नल](../सिग्नल/) उपयोग करें।
- आप पूरी application state को एक provider में रखने के लिए लुभाए जाते हैं। यह बदतर अद्यतन performance के साथ एक global फिर से बनाता है; चिंता के अनुसार बाँटें या एक समर्पित store library उपयोग करें।
- मान वास्तव में स्थिर है और प्रति subtree या test भिन्न होने का कोई कारण नहीं, जैसे एक शुद्ध स्वरूपण फ़ंक्शन। इसे import करें।
- घटक रचना drilling हल कर सकती है: गहरे नेस्टेड element को डेटा वाले घटक से `children` के रूप में पास करें, और बीच वाले इसे कभी नहीं देखते।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| डेटा उपयोग न करने वाले घटकों से prop drilling हटाता है | निर्भरताएँ अंतर्निहित बनती हैं; एक घटक के props अब वह सब सूचीबद्ध नहीं करते जिसकी इसे ज़रूरत है |
| दायरे वाला: tests, previews, और subtrees अपना मान दे सकते हैं | मान बदलने पर हर consumer फिर से render होता है, जब तक आप contexts बाँटें या memoize न करें |
| नेस्टेड overrides का समर्थन करता है, जैसे एक खंड में एक अलग theme | एक अनुपस्थित provider run time पर विफल होता है, compile time पर नहीं |
| बीच के घटकों को सामान्य और पुन: प्रयोज्य रखता है | एक global state बाल्टी के रूप में अति-उपयोग करना आसान |
| inject की गई सर्विसों और compound-component state का स्वाभाविक घर | root पर गहरी provider nesting (“provider hell”) app की संरचना को धुँधला करती है |

केंद्रीय तनाव सुविधा और स्पष्टता के बीच है। props हर निर्भरता को एक घटक के signature में दृश्य बनाते हैं, जो पुनः उपयोग और पढ़ने में मदद करता है, लेकिन वे हर परत को ऐसा डेटा ढोने के लिए बाध्य करते हैं जिसका यह उपयोग नहीं करती। एक provider निर्भरता को परिवेशी बनाकर वह बोझ हटाता है, जो ठीक वही है जो इसे सुविधाजनक बनाता है और ठीक वही जो बहुत अधिक छिपाना आसान बनाता है। providers को उन मानों के लिए उपयोग करें जो वास्तव में cross-cutting हैं और दायरे से लाभ पाते हैं, और बाक़ी सब के लिए props उपयोग करते रहें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **`useContext` को एक custom hook में लपेटें।** `useCart()` एक बेहतर नाम, provider अनुपस्थित होने पर एक स्पष्ट त्रुटि, और व्युत्पन्न मान जोड़ने की एक जगह देता है।
- **default `null` रखें और throw करें।** एक नक़ली default मान एक अनुपस्थित provider को ग़लत डेटा के साथ चुपचाप “काम” करवाता है।
- **state को actions से अलग करें।** केवल dispatch करने वाले घटकों को एक स्थिर actions context को subscribe करना चाहिए, ताकि state बदलने पर वे फिर से render छोड़ दें।
- **मान को memoize करें।** `value={{ state, add }}` पास करना provider के हर render पर एक नया object बनाता है, जो हर consumer को फिर से render करता है भले ही कुछ न बदला हो।
- **provider के ज़रिए सर्विसें inject करें।** `api` को एक prop के रूप में लेना, जैसा `CartProvider` करता है, provider को परखने योग्य बनाता है। यह tree के किनारे पर [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/) है।
- **root providers की रचना करें।** एक छोटा `AppProviders` घटक जो theme, auth, query client, और cart providers को नेस्ट करता है `App` को पठनीय रखता है।
- **पहले रचना को प्राथमिकता दें।** React का अपना मार्गदर्शन context तक पहुँचने से पहले घटकों को `children` के रूप में पास करने की कोशिश करना है, क्योंकि यह डेटा प्रवाह को स्पष्ट रखता है।

## ज्ञात उपयोग

- रिएक्ट का Context API (`createContext`, `useContext`, और provider घटक) संदर्भ कार्यान्वयन है।
- रिएक्ट Redux का `<Provider store={store}>` और TanStack Query का `QueryClientProvider` एक store या client को पूरे tree को उपलब्ध कराते हैं।
- एमयूआई, Emotion, और styled-components में theme providers अपने नीचे हर styled घटक को design tokens देते हैं।
- व्यू के `provide` और `inject`, Svelte के `setContext` और `getContext`, और Angular का पदानुक्रमित dependency injection वही विचार लागू करते हैं।
- फ़्लटर का `provider` package `InheritedWidget` को लपेटता है और Flutter apps में state प्रबंधन के लिए एक आम चुनाव है।

## संबंधित पैटर्न

- [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/): Provider घटक tree द्वारा दायरे वाला DI है।
- [सर्विस लोकेटर](../सर्विस-लोकेटर/): consumers key द्वारा lookup करते हैं, लेकिन Provider एक global registry के बजाय निकटतम पूर्वज के विरुद्ध हल करता है।
- [ग्लोबल डेटा](../ग्लोबल-डेटा/): वह गंध जिसे एक provider एक दायरे वाले, बदलने योग्य मान से बदलता है, और जिसे एक अति-उपयोग किया provider फिर से बना सकता है।
- [थ्रेड-लोकल स्टोरेज](../थ्रेड-लोकल-स्टोरेज/): एक subtree के बजाय एक thread तक सीमित परिवेशी context।
- [कंपाउंड कंपोनेंट](../कंपाउंड-कंपोनेंट/): अपने हिस्सों के बीच state साझा करने के लिए एक निजी provider उपयोग करते हैं।
- [फ़्लक्स](../फ़्लक्स/): stores आमतौर पर एक provider के ज़रिए tree को सौंपे जाते हैं।
- [ऑब्ज़र्वर](../ऑब्ज़र्वर/): प्रदत्त मान बदलने पर consumers को कैसे सूचित किया जाता है।
- [हायर-ऑर्डर कंपोनेंट](../हायर-ऑर्डर-कंपोनेंट/): एक context पढ़ने और इसे props के रूप में inject करने का एक पुराना तरीक़ा।

## संदर्भ और आगे पढ़ने के लिए

- React दस्तावेज़ीकरण, “Passing Data Deeply with Context”। <https://react.dev/learn/passing-data-deeply-with-context>
- React दस्तावेज़ीकरण, “createContext”। <https://react.dev/reference/react/createContext>
- React दस्तावेज़ीकरण, “useContext”। <https://react.dev/reference/react/useContext>
- React दस्तावेज़ीकरण, “Scaling Up with Reducer and Context”। <https://react.dev/learn/scaling-up-with-reducer-and-context>
- Lydia Hallie और Addy Osmani, “Provider Pattern”, *Learning Patterns* में, patterns.dev।
- Kent C. Dodds, “How to use React Context effectively”, kentcdodds.com। <https://kentcdodds.com/blog/how-to-use-react-context-effectively>
- Vue दस्तावेज़ीकरण, “Provide / Inject”। <https://vuejs.org/guide/components/provide-inject.html>
- Angular दस्तावेज़ीकरण, “Dependency injection”। <https://angular.dev/guide/di>
- Flutter के लिए `provider` package, pub.dev। <https://pub.dev/packages/provider>
- Martin Fowler, “Inversion of Control Containers and the Dependency Injection pattern”, martinfowler.com, 2004। <https://martinfowler.com/articles/injection.html>
