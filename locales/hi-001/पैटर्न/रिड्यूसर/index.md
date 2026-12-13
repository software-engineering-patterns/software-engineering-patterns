---
title: रिड्यूसर
slug: रिड्यूसर
category: functional
kind: pattern
summary: डेटा के एक टुकड़े की अगली स्थिति की गणना वर्तमान स्थिति और एक action के एक शुद्ध फ़ंक्शन के रूप में करें, ताकि हर बदलाव स्पष्ट, फिर से चलाने योग्य, और टेस्ट करने में आसान हो।
aliases:
  - रिड्यूसर
  - रिड्यूसर फ़ंक्शन
  - अपडेट फ़ंक्शन
  - स्थिति संक्रमण फ़ंक्शन
  - Reducer
  - Reducer function
  - Update function
  - State transition function
tags:
  - functional-programming
  - state-management
  - immutability
  - redux
related:
  - फ़ोल्ड
  - फ़्लक्स
  - मॉडल-व्यू-अपडेट
  - इवेंट-सोर्सिंग
  - प्योर-फ़ंक्शन
  - फ़ाइनाइट-स्टेट-मशीन
  - बीजगणितीय-डेटा-टाइप
  - अपरिवर्तनीय-ऑब्जेक्ट
---
# रिड्यूसर

## सारांश

एक reducer `(state, action) => nextState` आकार का एक फ़ंक्शन है। यह वर्तमान स्थिति और जो हुआ उसका एक विवरण लेता है, और पुरानी स्थिति को संशोधित किए बिना या बाहरी दुनिया को छुए बिना एक नई स्थिति लौटाता है। क्योंकि यह शुद्ध है, आप actions की एक सूची इसके ज़रिए फिर से चला सकते हैं, इसे सादे मानों के साथ टेस्ट कर सकते हैं, और हर स्थिति बदलाव के बारे में एक जगह तर्क कर सकते हैं।

## अन्य नाम

रिड्यूसर फ़ंक्शन (reducer function), अपडेट फ़ंक्शन (update function; Elm Architecture द्वारा उपयोग किया नाम), स्थिति संक्रमण फ़ंक्शन (state transition function)। event-sourced सिस्टमों में वही फ़ंक्शन अक्सर `apply`, `evolve`, या `when` कहलाता है।

## उद्देश्य

स्थिति के एक टुकड़े में हर बदलाव को एक अकेले [प्योर फ़ंक्शन](../प्योर-फ़ंक्शन/) में केंद्रित करें जो पुरानी स्थिति और एक action को नई स्थिति तक map करता है, ताकि स्थिति बदलाव स्पष्ट, क्रमित, नियतात्मक, और फिर से चलाने योग्य हों।

## समस्या

एक गोदाम प्रबंधन उपकरण की ऑर्डर screen की कल्पना करें। एक ऑर्डर में पंक्तियाँ जोड़ी और हटाई जा सकती हैं, एक छूट code लागू किया जा सकता है, एक shipping पता सेट किया जा सकता है, और फिर यह `draft`, `submitted`, `picking`, `shipped`, और `canceled` से गुज़रता है। पहले version ने ऑर्डर को एक परिवर्तनशील object में रखा, और हर button handler, websocket listener, और पुनः प्रयास callback ने इसे सीधे बदला:

```typescript
order.lines.push(line);
order.totalCents += line.unitPriceCents * line.quantity;
if (socketMessage.type === "picked") order.status = "picking";
```

छह महीने बाद bugs पकड़ने में कठिन हैं। जब एक उपयोगकर्ता एक पंक्ति संपादित करता है तब एक websocket अपडेट आता है, और योग अब पंक्तियों से मेल नहीं खाता। एक ऑर्डर एक लंबित छूट बदलाव के साथ `shipped` के रूप में दिखता है। support पूछता है “यह ऑर्डर इस स्थिति में कैसे आया?” और कोई नहीं बता सकता, क्योंकि बदलाव पंद्रह files में फैले हैं और उनमें से कोई निशान नहीं छोड़ता। tests को एक नक़ली DOM, एक नक़ली socket, और सावधान timing चाहिए, क्योंकि अगली स्थिति तय करने वाला तर्क इवेंट्स पर प्रतिक्रिया करने वाले कोड के साथ उलझा है।

आप जो चाहते हैं वह एक जगह है जो प्रश्न का उत्तर देती है “इस ऑर्डर और इस इवेंट को देखते हुए, ऑर्डर अब क्या है?”, बिना छिपे इनपुट और बिना दुष्प्रभावों के।

## संदर्भ और प्रभावी कारक

- **स्थिति बदलाव कई स्रोतों से आते हैं।** उपयोगकर्ता इनपुट, server pushes, timers, और पुनः प्रयास सभी वही डेटा बदलना चाहते हैं।
- **क्रम मायने रखता है।** “पंक्ति जोड़ें” से पहले “पंक्ति हटाएँ” लागू करना उल्टे से अलग परिणाम देता है, इसलिए बदलाव अनुक्रमित होने चाहिए।
- **आपको वर्तमान स्थिति समझानी होगी।** debugging, auditing, और support सभी यह जानने से लाभान्वित होते हैं कि किन बदलावों ने इसे उत्पन्न किया।
- **invariants fields में फैले हैं।** योग पंक्तियों से मेल खाना चाहिए; एक shipped ऑर्डर नई पंक्तियाँ स्वीकार नहीं करना चाहिए। बिखरे संशोधन cross-field नियम तोड़ते हैं।
- **tests सस्ते होने चाहिए।** स्थिति बदलने के नियम टेस्ट करने के लिए सबसे मूल्यवान तर्क हैं और उन्हें infrastructure की ज़रूरत नहीं होनी चाहिए।
- **दुष्प्रभाव कहीं अपरिहार्य हैं।** आपको फिर भी APIs कॉल करने, भंडारण में लिखने, और screen अपडेट करने होंगे।
- **डेटा कॉपी करने की कुछ लागत है।** संशोधित करने के बजाय नई स्थिति लौटाने की लागत आवंटन और कुछ अतिरिक्त कोड है।

## समाधान

हर बदलाव को एक **action** के रूप में वर्णित करें: एक सादा डेटा मान, आमतौर पर एक `type` field और एक payload वाला एक object, जैसे `{ type: "lineAdded", line }`। एक **reducer** लिखें जो वर्तमान स्थिति और एक action स्वीकार करता है और अगली स्थिति लौटाता है। reducer को शुद्ध होना चाहिए: कोई I/O नहीं, कोई यादृच्छिकता नहीं, कोई घड़ी पढ़ना नहीं, अपने arguments का कोई संशोधन नहीं। इसे जो कुछ चाहिए, जैसे एक timestamp या एक उत्पन्न ID, वह action के अंदर आता है।

नाम [fold](https://en.wikipedia.org/wiki/Fold_(higher-order_function)) से आता है, जिसे कई भाषाएँ `reduce` कहती हैं। reducer ठीक वह step फ़ंक्शन है जो आप `Array.prototype.reduce` को पास करेंगे: reducer के साथ एक प्रारंभिक स्थिति पर actions की एक सूची fold करना अंतिम स्थिति देता है। वह पहचान पैटर्न की अधिकांश शक्ति का स्रोत है। इतिहास फिर से चलाना, एक इवेंट log से स्थिति फिर से बनाना, और time-travel debugging सभी वही `reduce` कॉल हैं।

प्रतिभागी हैं:

- **स्थिति**: एक अपरिवर्तनीय मान ([अपरिवर्तनीय ऑब्जेक्ट](../अपरिवर्तनीय-ऑब्जेक्ट/) देखें) जो reducer द्वारा शासित सब कुछ रखता है।
- **Action**: जो हुआ उसका एक विवरण, सबसे अच्छा एक [बीजगणितीय डेटा टाइप](../बीजगणितीय-डेटा-टाइप/) (TypeScript में, एक discriminated union) के रूप में मॉडल किया गया ताकि compiler हर मामला जाने।
- **Reducer**: शुद्ध फ़ंक्शन `(state, action) => state`। आमतौर पर action type पर एक `switch`, छोटे सहायकों को सौंपता हुआ।
- **Store या runner** (वैकल्पिक): अशुद्ध shell जो वर्तमान स्थिति रखता है, dispatched actions स्वीकार करता है, reducer चलाता है, और subscribers को सूचित करता है। event-sourced कोड में, runner संग्रहीत इवेंट्स पर एक लूप है।
- **Effect handlers** (reducer के बाहर): वह कोड जो नेटवर्क, भंडारण, या screen से बात करता है, स्थिति बदलावों पर प्रतिक्रिया करता या नए actions dispatch करता है।

यह विभाजन [फ़ंक्शनल कोर, इम्पेरेटिव शेल](../फ़ंक्शनल-कोर-इम्पेरेटिव-शेल/) का एक छोटा उदाहरण है: reducer core है, store और effect handlers shell हैं।

## संरचना

```mermaid
flowchart LR
    UI[UI events] --> D[dispatch action]
    WS[Server push] --> D
    T[Timers] --> D
    D --> R["reducer(state, action)"]
    S[(Current state)] --> R
    R --> N[(Next state)]
    N --> S
    N --> V[Subscribers: view, persistence, effects]
    V -.->|may dispatch| D
```

बदलाव का हर स्रोत एक action उत्पन्न करता है और उसे dispatch करता है। runner वर्तमान स्थिति और action को reducer को पास करता है, लौटाए मान को नई वर्तमान स्थिति के रूप में संग्रहीत करता है, और subscribers को सूचित करता है। subscribers render, persist, या दुष्प्रभाव शुरू करते हैं, और वे जो भी परिणाम उत्पन्न करते हैं वह एक और action के रूप में वापस आता है। इसलिए बदलाव एक दिशा में बहते हैं, और reducer एकमात्र जगह है जहाँ स्थिति का आकार तय होता है।

## उदाहरण

domain समस्या का ऑर्डर है। actions एक discriminated union हैं, और स्थिति status के लिए एक union उपयोग करती है ताकि reducer अवैध संक्रमण अस्वीकार कर सके।

```typescript
type OrderStatus = "draft" | "submitted" | "picking" | "shipped" | "canceled";

interface OrderLine {
  readonly sku: string;
  readonly quantity: number;
  readonly unitPriceCents: number;
}

interface OrderState {
  readonly id: string;
  readonly status: OrderStatus;
  readonly lines: readonly OrderLine[];
  readonly discountPercent: number;
  readonly submittedAt: string | null;
  readonly trackingNumber: string | null;
}

type OrderAction =
  | { type: "lineAdded"; line: OrderLine }
  | { type: "lineRemoved"; sku: string }
  | { type: "discountApplied"; code: string; percent: number }
  | { type: "submitted"; at: string }
  | { type: "pickingStarted" }
  | { type: "shipped"; trackingNumber: string }
  | { type: "canceled"; reason: string };

export const initialOrder = (id: string): OrderState => ({
  id,
  status: "draft",
  lines: [],
  discountPercent: 0,
  submittedAt: null,
  trackingNumber: null,
});

function assertNever(value: never): never {
  throw new Error(`Unhandled action: ${JSON.stringify(value)}`);
}

export function orderReducer(state: OrderState, action: OrderAction): OrderState {
  switch (action.type) {
    case "lineAdded": {
      if (state.status !== "draft") return state;
      const existing = state.lines.find((l) => l.sku === action.line.sku);
      const lines = existing
        ? state.lines.map((l) =>
            l.sku === action.line.sku ? { ...l, quantity: l.quantity + action.line.quantity } : l,
          )
        : [...state.lines, action.line];
      return { ...state, lines };
    }
    case "lineRemoved":
      if (state.status !== "draft") return state;
      return { ...state, lines: state.lines.filter((l) => l.sku !== action.sku) };
    case "discountApplied":
      if (state.status !== "draft") return state;
      return { ...state, discountPercent: Math.min(Math.max(action.percent, 0), 50) };
    case "submitted":
      if (state.status !== "draft" || state.lines.length === 0) return state;
      return { ...state, status: "submitted", submittedAt: action.at };
    case "pickingStarted":
      return state.status === "submitted" ? { ...state, status: "picking" } : state;
    case "shipped":
      return state.status === "picking"
        ? { ...state, status: "shipped", trackingNumber: action.trackingNumber }
        : state;
    case "canceled":
      return state.status === "shipped" ? state : { ...state, status: "canceled" };
    default:
      return assertNever(action);
  }
}

// Derived data is computed from state, never stored beside it.
export const orderTotalCents = (order: OrderState): number => {
  const gross = order.lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
  return Math.round(gross * (1 - order.discountPercent / 100));
};
```

कुछ विवरण मायने रखते हैं। जब एक action लागू नहीं होता तो reducer वही `state` संदर्भ लौटाता है, जो subscribers को एक सस्ती पहचान जाँच के साथ काम छोड़ने देता है। `submitted` के लिए timestamp action में आता है, इसलिए reducer कभी `Date.now()` कॉल नहीं करता। `default` शाखा action को `assertNever` को पास करती है, इसलिए एक नया action type उसे संभाले बिना जोड़ना एक compile त्रुटि है। योग व्युत्पन्न है, जो “योग पंक्तियों से मेल नहीं खाता” bug वर्ग को पूरी तरह हटाता है।

क्योंकि reducer एक fold step है, एक संग्रहीत इतिहास से एक ऑर्डर फिर से बनाना एक पंक्ति है:

```typescript
const history: OrderAction[] = [
  { type: "lineAdded", line: { sku: "MUG-RED", quantity: 2, unitPriceCents: 1_250 } },
  { type: "lineAdded", line: { sku: "TEA-EARL", quantity: 1, unitPriceCents: 899 } },
  { type: "discountApplied", code: "SPRING10", percent: 10 },
  { type: "submitted", at: "2026-03-14T09:30:00Z" },
  { type: "pickingStarted" },
];

const order = history.reduce(orderReducer, initialOrder("ord-1042"));
console.log(order.status, orderTotalCents(order)); // "picking" 3059
```

एक जीवित application के लिए, एक छोटा store वर्तमान मान रखता है और हर dispatch पर reducer चलाता है। यह अशुद्ध shell है; यह लगभग बीस पंक्तियाँ है और इसमें कोई व्यावसायिक नियम नहीं।

```typescript
type Listener<S> = (state: S, previous: S) => void;

export function createStore<S, A>(reducer: (state: S, action: A) => S, initial: S) {
  let state = initial;
  const listeners = new Set<Listener<S>>();

  return {
    getState: (): S => state,
    dispatch(action: A): void {
      const previous = state;
      state = reducer(state, action);
      if (state !== previous) listeners.forEach((listen) => listen(state, previous));
    },
    subscribe(listener: Listener<S>): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

const store = createStore(orderReducer, initialOrder("ord-2001"));

store.subscribe((next, prev) => {
  if (next.status === "submitted" && prev.status === "draft") {
    // Side effect lives outside the reducer.
    void fetch(`/api/orders/${next.id}/submit`, { method: "POST" });
  }
});

store.dispatch({ type: "lineAdded", line: { sku: "KETTLE-01", quantity: 1, unitPriceCents: 4_999 } });
store.dispatch({ type: "submitted", at: new Date().toISOString() });
store.dispatch({ type: "lineAdded", line: { sku: "MUG-RED", quantity: 1, unitPriceCents: 1_250 } }); // ignored
```

नियमों को टेस्ट करने के लिए कोई store, कोई नेटवर्क, और कोई घड़ी नहीं चाहिए:

```typescript
import assert from "node:assert/strict";

const shipped = [
  { type: "lineAdded", line: { sku: "A", quantity: 1, unitPriceCents: 100 } },
  { type: "submitted", at: "2026-01-01T00:00:00Z" },
  { type: "pickingStarted" },
  { type: "shipped", trackingNumber: "1Z999" },
] satisfies OrderAction[];

const finalState = shipped.reduce(orderReducer, initialOrder("t-1"));
assert.equal(finalState.status, "shipped");
assert.equal(orderReducer(finalState, { type: "canceled", reason: "late" }), finalState);
```

जैसे-जैसे स्थिति बढ़ती है, इसे बाँटें। हर slice को उसका अपना reducer मिलता है, और एक parent reducer सौंपता है, जो Redux का `combineReducers` करता है:

```typescript
interface WarehouseState { readonly orders: Readonly<Record<string, OrderState>> }
type WarehouseAction = { type: "order"; orderId: string; action: OrderAction };

function warehouseReducer(state: WarehouseState, wa: WarehouseAction): WarehouseState {
  const current = state.orders[wa.orderId] ?? initialOrder(wa.orderId);
  const next = orderReducer(current, wa.action);
  return next === current ? state : { ...state, orders: { ...state.orders, [wa.orderId]: next } };
}
```

## कब उपयोग करें

- कई स्रोत (उपयोगकर्ता इनपुट, server pushes, timers) स्थिति का वही टुकड़ा बदलते हैं और आपको नियमों के लिए एक आधिकारिक जगह चाहिए।
- आपको समझाना, audit करना, या फिर से चलाना है कि स्थिति तक कैसे पहुँचा गया, उदाहरण के लिए एक दर्ज action log से एक bug पुनः उत्पन्न करने के लिए।
- स्थिति में fields में फैले invariants हैं या वैध और अवैध संक्रमणों वाला एक जीवनचक्र है।
- आप [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/) उपयोग करते हैं और एक aggregate या एक projection को उसके इवेंट्स से फिर से बनाना है।
- आप एक unidirectional डेटा प्रवाह के साथ एक उपयोगकर्ता इंटरफ़ेस बनाते हैं, जैसे [फ़्लक्स](../फ़्लक्स/), Redux, React का `useReducer`, या [मॉडल-व्यू-अपडेट](../मॉडल-व्यू-अपडेट/)।
- आप चाहते हैं कि सबसे महत्वपूर्ण तर्क सादे मानों पर तेज़, नियतात्मक unit tests से कवर हो।

## कब उपयोग न करें

- स्थिति स्थानीय और तुच्छ है, जैसे एक अकेला toggle या एक text field। एक सादा variable या `useState` एक action type और एक switch से स्पष्ट है।
- अधिकांश काम दुष्प्रभाव है (APIs कॉल करना, files stream करना) थोड़े स्थिति तर्क के साथ। एक reducer एक रिक्त pass-through होगा और वास्तविक जटिलता कहीं और बैठेगी।
- स्थिति बहुत बड़ी है और उच्च आवृत्ति पर बदलती है, जैसे एक physics अनुकरण या एक बड़ा संपादन योग्य grid, जहाँ हर बदलाव पर कॉपी करना मापने योग्य रूप से बहुत धीमा है और structural sharing libraries अंतर नहीं पाटतीं।
- टीम हर तुच्छ बदलाव को वैश्विक actions से गुज़ारेगी, boilerplate और स्थिति का एक [गॉड ऑब्जेक्ट](../गॉड-ऑब्जेक्ट/) उत्पन्न करते हुए। reducers को उस डेटा तक सीमित रखें जिसे वास्तव में केंद्रीय नियम चाहिए।
- आपको ऐसा व्यवहार चाहिए जो object पहचान और encapsulated परिवर्तनशील स्थिति से भिन्न होता है, जो object-oriented [स्टेट](../स्टेट/) पैटर्न का घरेलू मैदान है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| सभी स्थिति संक्रमण एक शुद्ध फ़ंक्शन में रहते हैं, पढ़ने और समीक्षा करने में आसान | हर बदलाव को एक action type, एक मामला, और अक्सर एक सहायक चाहिए: सीधे संशोधन से अधिक औपचारिकता |
| नियतात्मक और सादे मानों के साथ तुच्छ रूप से unit-टेस्ट योग्य | सहायकों के बिना गहरी संरचनाओं के अपरिवर्तनीय अपडेट शब्दाडंबरपूर्ण हैं |
| action logs replay, time-travel debugging, और audit सक्षम करते हैं | स्थिति कॉपी करने की आवंटन लागत; बड़ी स्थितियों को structural sharing चाहिए |
| अवैध संक्रमण केंद्रीय रूप से अस्वीकार किए जा सकते हैं, और compiler द्वारा पूर्णता जाँची जाती है | दुष्प्रभावों को अलग से डिज़ाइन करना होगा (middleware, effects, subscribers), जो अवधारणाएँ जोड़ता है |
| संयोजित होता है: slice reducers बड़े में संयोजित होते हैं | एक अकेला वैश्विक store असंबंधित स्थिति के लिए कूड़ेदान बन सकता है |

केंद्रीय तनाव स्पष्टता और प्रत्यक्षता के बीच है। `order.lines.push(line)` लिखना एक action dispatch करने और उसे एक switch में संभालने से छोटा और अधिक स्पष्ट है। reducer केवल तब लाभ देता है जब स्थिति बदलने के नियम अनेक हैं, स्रोतों में साझा हैं, या बाद में समझाने की ज़रूरत है। इसे वहाँ उपयोग करें जहाँ वे शर्तें सत्य हैं, हर reducer को छोटा और स्थिति के एक slice पर केंद्रित रखें, और सरल स्थानीय स्थिति को सरल स्थानीय स्थिति रहने दें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **reducers को शुद्ध रखें।** कोई `fetch` नहीं, कोई `Date.now()` नहीं, कोई `Math.random()` नहीं, कोई ऐसा logging नहीं जो मायने रखे। timestamps और IDs action में पास करें। एक टेस्ट जो वही action दो बार चलाता है और अलग परिणाम पाता है उसका मतलब है reducer में एक छिपा इनपुट है।
- **कभी संशोधित न करें।** हर बदले पथ के लिए नए objects लौटाएँ और अपरिवर्तित के लिए संदर्भ पुनः उपयोग करें। आने वाली स्थिति को संशोधित करना पहचान जाँचें, memoized selectors, और replay तोड़ता है। Immer जैसी libraries आपको संशोधन-जैसा दिखने वाला कोड लिखने देती हैं जो अपरिवर्तनीय परिणाम उत्पन्न करता है।
- **actions को तथ्यों के रूप में नाम दें।** `lineAdded` और `submitted` वर्णन करते हैं कि क्या हुआ; reducer तय करता है कि उसका क्या अर्थ है। `addLine` जैसे commands reducer से पहले आते हैं, जहाँ validation और प्रभाव होते हैं ([कमांड](../कमांड/) देखें)। event-sourced कोड में यह भेद अनिवार्य है: इवेंट्स ऐसे तथ्य हैं जो पहले ही हो चुके, इसलिए reducer उन्हें अस्वीकार नहीं करना चाहिए।
- **तय करें कि अमान्य actions को कैसे संभालना है।** एक UI store में, लागू न होने वाले action को अनदेखा करना (`state` लौटाना) आमतौर पर सही है। एक domain मॉडल में, commands को इवेंट्स में बदलने से पहले मान्य करें, और इवेंट reducer को पूर्ण रखें।
- **status को एक union के रूप में मॉडल करें।** reducers स्वाभाविक रूप से एक [फ़ाइनाइट-स्टेट मशीन](../फ़ाइनाइट-स्टेट-मशीन/) और [अमान्य स्टेट को अभिव्यक्त न होने दें](../अमान्य-स्टेट-को-अभिव्यक्त-न-होने-दें/) के साथ संयोजित होते हैं: एक tagged स्थिति type अवैध संक्रमणों को व्यक्त करना कठिन बनाता है।
- **निकालें, दोहराएँ नहीं।** न्यूनतम स्थिति संग्रहीत करें और योग, गिनतियाँ, और छानी सूचियाँ selector फ़ंक्शनों से गणना करें, महँगे होने पर memoized।
- **प्रभावों को बाहर संभालें।** सामान्य आकार हैं subscribers जो स्थिति बदलावों पर प्रतिक्रिया करते हैं (जैसा उदाहरण में), middleware जो actions को रोकता है (Redux thunks और sagas), और reducers जो एक runtime के निष्पादित करने के लिए `[state, effects]` जोड़े लौटाते हैं (Elm का `Cmd`)। अंतिम reducer को शुद्ध रखता है जबकि प्रभावों को टेस्ट योग्य डेटा बनाता है।
- **लंबे इतिहासों का snapshot लें।** हर load पर हज़ारों इवेंट्स फिर से चलाना धीमा है। folded स्थिति को समय-समय पर सहेजें और केवल पूँछ फिर से चलाएँ, जैसा [स्नैपशॉट](../स्नैपशॉट/) में वर्णित है।
- **स्थिति आकार को version करें।** अगर स्थितियाँ या action logs persist होते हैं, तो migrations नियोजित करें, क्योंकि एक नए reducer के ज़रिए फिर से चलाया गया एक पुराना log आश्चर्य उत्पन्न कर सकता है।

## ज्ञात उपयोग

- रिडक्स, JavaScript स्थिति container, reducers के इर्द-गिर्द बना है और अपनी style guide में शुद्धता और अपरिवर्तनीयता नियमों को दस्तावेज़ित करता है।
- रिएक्ट एक reducer द्वारा प्रबंधित component स्थिति के लिए `useReducer` hook देता है।
- एल्म आर्किटेक्चर एक `update` फ़ंक्शन उपयोग करता है जो एक संदेश और एक मॉडल को एक नए मॉडल (साथ में commands) तक map करता है, वही पैटर्न डेटा के रूप में लौटाए प्रभावों के साथ।
- एनजीआरएक्स (Angular के लिए) और Vuex के mutations वही मॉडल अपनाते हैं, और Redux Toolkit का `createSlice` Immer के साथ reducers उत्पन्न करता है।
- इवेंट-सोर्सिंग frameworks इवेंट्स को fold करके aggregates फिर से बनाते हैं: Axon Framework event sourcing handlers उपयोग करता है, और F# समुदाय में लोकप्रिय “decider” शैली ठीक reducer आकार वाला एक `evolve` फ़ंक्शन परिभाषित करती है।
- जावास्क्रिप्ट में `Array.prototype.reduce`, Haskell में `foldl`, और Rust में `Iterator::fold` सभी अपने step फ़ंक्शन के रूप में एक reducer लेते हैं।

## संबंधित पैटर्न

- [फ़ोल्ड](../फ़ोल्ड/): सामान्य recursion योजना; एक reducer वह step फ़ंक्शन है जो आप एक fold को सौंपते हैं, एक सूची के बजाय समय पर लागू।
- [फ़्लक्स](../फ़्लक्स/): unidirectional architecture जिसके stores को Redux ने एक अलग dispatcher के बिना एक अकेले reducer के रूप में फिर से कल्पित किया।
- [मॉडल-व्यू-अपडेट](../मॉडल-व्यू-अपडेट/): Elm Architecture, जिसमें update फ़ंक्शन एक reducer है जो प्रभाव भी लौटा सकता है।
- [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/): स्थिति के बजाय इवेंट्स संग्रहीत करता है; वर्तमान स्थिति इवेंट stream पर folded reducer है।
- [प्योर फ़ंक्शन](../प्योर-फ़ंक्शन/): वह गुण जो एक reducer को फिर से चलाने योग्य और टेस्ट योग्य बनाता है।
- [फ़ाइनाइट-स्टेट मशीन](../फ़ाइनाइट-स्टेट-मशीन/): एक tagged status पर एक reducer एक संक्रमण फ़ंक्शन है; मशीन दृष्टिकोण आपको वैध संक्रमण गिनने में मदद करता है।
- [स्टेट](../स्टेट/): object-oriented विकल्प, जहाँ एक object अगले मान की गणना करने वाले एक फ़ंक्शन के बजाय स्थिति objects बदलकर अपना व्यवहार बदलता है।
- [कमांड](../कमांड/): commands एक बदलाव का अनुरोध करते हैं और अस्वीकार हो सकते हैं; reducer परिणामी तथ्यों को लागू करता है।
- [बीजगणितीय डेटा टाइप](../बीजगणितीय-डेटा-टाइप/): actions और स्थिति को type करने का स्वाभाविक तरीक़ा ताकि compiler हर मामला जाँचे।

## संदर्भ और आगे पढ़ने के लिए

- Redux दस्तावेज़ीकरण, “Redux Fundamentals, Part 3: State, Actions, and Reducers”। <https://redux.js.org/tutorials/fundamentals/part-3-state-actions-reducers>
- Redux दस्तावेज़ीकरण, “Redux Style Guide”। <https://redux.js.org/style-guide/>
- React दस्तावेज़ीकरण, “useReducer”। <https://react.dev/reference/react/useReducer>
- Evan Czaplicki और योगदानकर्ता, “The Elm Architecture”, An Introduction to Elm। <https://guide.elm-lang.org/architecture/>
- Graham Hutton, “A tutorial on the universality and expressiveness of fold”, *Journal of Functional Programming*, खंड 9, अंक 4, 1999।
- Martin Fowler, “Event Sourcing”, martinfowler.com, 2005। <https://martinfowler.com/eaaDev/EventSourcing.html>
- MDN Web Docs, “Array.prototype.reduce()”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/reduce>
- Gary Bernhardt, “Boundaries”, व्याख्यान, 2012। फ़ंक्शनल core, imperative shell विभाजन पेश करता है जिसे reducers साकार करते हैं। <https://www.destroyallsoftware.com/talks/boundaries>
- Wikipedia, “Fold (higher-order function)”। <https://en.wikipedia.org/wiki/Fold_(higher-order_function)>
