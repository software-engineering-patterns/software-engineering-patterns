---
title: लेंस
slug: लेंस
category: functional
kind: pattern
summary: एक प्रथम-श्रेणी, संयोजन योग्य getter और setter जोड़ी जो एक अपरिवर्तनीय संरचना के एक हिस्से पर केंद्रित होती है, ताकि आप हाथ से लिखी प्रतिलिपि के बिना गहरे fields पढ़ और अपडेट कर सकें।
aliases:
  - लेंस
  - फ़ंक्शनल संदर्भ
  - ऑप्टिक
  - Lens
  - Functional reference
  - Optic
tags:
  - immutability
  - composition
  - functional-programming
  - state-management
related:
  - अपरिवर्तनीय-ऑब्जेक्ट
  - कॉपी-ऑन-राइट
  - फ़ंक्शन-कंपोज़िशन
  - हायर-ऑर्डर-फ़ंक्शन
  - रिड्यूसर
  - बीजगणितीय-डेटा-टाइप
  - प्योर-फ़ंक्शन
---
# लेंस

## सारांश

एक लेंस एक मान है जो जानता है कि एक बड़ी संरचना से एक हिस्सा कैसे निकालना है और उस हिस्से को बदलकर एक नई संरचना कैसे उत्पन्न करनी है। क्योंकि लेंस साधारण मान हैं, आप उन्हें संयोजित कर सकते हैं: एक ऑर्डर से उसके shipping पते तक एक लेंस, एक पते से उसके postal code तक एक लेंस के साथ संयोजित, एक ऑर्डर से उसके postal code तक एक लेंस है। लेंस [immutable objects](https://en.wikipedia.org/wiki/Immutable_object) के गहरे अपडेट को छोटा, सुरक्षित, और पुनः उपयोग योग्य बनाते हैं।

## अन्य नाम

फ़ंक्शनल संदर्भ (functional reference)। लेंस optics नामक एक व्यापक परिवार से संबंधित हैं, जिसमें prisms (एक sum type के एक मामले के लिए), optionals (एक ऐसे हिस्से के लिए जो अनुपस्थित हो सकता है), और traversals (एक साथ कई हिस्सों के लिए) भी शामिल हैं।

## उद्देश्य

“इस संरचना में कहाँ?” प्रश्न को “क्या बदलाव?” प्रश्न से अलग करें, और “कहाँ” को एक पुनः उपयोग योग्य, संयोजन योग्य मान बनाएँ जो सरल नियमों का पालन करता है।

## समस्या

आपका checkout front end अपनी स्थिति को अपरिवर्तनीय डेटा के रूप में रखता है, जैसा Redux और समान libraries प्रोत्साहित करती हैं। स्थिति ऐसी दिखती है: एक checkout एक ऑर्डर रखता है; ऑर्डर एक ग्राहक, एक shipping block, और पंक्ति items रखता है; shipping block एक पता रखता है; पता एक postal code रखता है।

उपयोगकर्ता postal code ठीक करता है। एक परिवर्तनशील दुनिया में यह एक पंक्ति है, `state.order.shipping.address.postalCode = "94107"`। एक अपरिवर्तनीय दुनिया में आपको पथ पर हर object फिर से बनाना होगा:

```text
{ ...state, order: { ...state.order, shipping: { ...state.order.shipping,
  address: { ...state.order.shipping.address, postalCode: "94107" } } } }
```

यह एक field के लिए spread के चार स्तर हैं, और पथ का आकार दो बार दोहराया गया है: एक बार पढ़ने के लिए और एक बार लिखने के लिए। अब उपयोगकर्ता द्वारा संपादित किए जा सकने वाले हर field, shipping को छूने वाले हर reducer, और `address` को एक स्तर ऊपर या नीचे ले जाने वाली हर refactoring से गुणा करें। हर प्रति ग़लत parent को spread करने, एक भाई को गिराने, या दुर्घटनावश संशोधित करने का एक मौक़ा है। ज्ञान “postal code order, shipping, address पर रहता है” एक जगह रहने के बजाय दर्जनों reducers में फैला है।

## संदर्भ और प्रभावी कारक

- **अपरिवर्तनीयता मूल्यवान है।** यह आपको सस्ता बदलाव पहचान, time travel debugging, और threads या components के बीच सुरक्षित साझाकरण देती है।
- **अपरिवर्तनीयता गहरे अपडेट को शब्दाडंबरपूर्ण बनाती है।** पथ पर हर स्तर को हाथ से कॉपी करना होगा।
- **पथ ज्ञान हैं।** एक field कहाँ रहता है यह आपके डेटा मॉडल के बारे में एक तथ्य है जिसे एक बार कहा जाना चाहिए।
- **अपडेट संयोजित होने चाहिए।** अगर आप एक पता अपडेट कर सकते हैं, और आप एक ऑर्डर से एक पते तक पहुँच सकते हैं, तो आपको “एक ऑर्डर का पता अपडेट करें” मुफ़्त में मिलना चाहिए।
- **type सुरक्षा मायने रखती है।** `"order.shipping.address.postalCode"` जैसे string पथ छोटे लेकिन अजाँचे हैं।
- **टीम की परिचितता सीमित है।** पूर्ण optics libraries बहुत शब्दावली ले जाती हैं।

## समाधान

एक संपूर्ण `S` के एक हिस्से `A` पर एक फ़ोकस को फ़ंक्शनों की एक जोड़ी के रूप में दर्शाएँ:

- `get: (s: S) => A` हिस्सा पढ़ता है।
- `set: (a: A) => (s: S) => S` हिस्से को बदलकर एक नया संपूर्ण लौटाता है, मूल को अछूता छोड़ते हुए।

उन दोनों से आप `modify` (जिसे `over` भी कहा जाता है) निकालते हैं, जो केंद्रित हिस्से पर एक फ़ंक्शन लागू करता है। लेंस संयोजित होते हैं: `Lens<S, A>` और `Lens<A, B>` दिए जाने पर आप `Lens<S, B>` बनाते हैं जिसका `get` दोनों से होकर पढ़ता है और जिसका `set` दोनों स्तरों को फिर से बनाता है।

एक अच्छा व्यवहार करने वाला लेंस तीन नियमों का पालन करता है, जिनका नाम फ़ोस्टर और सहयोगियों ने द्विदिशीय रूपांतरणों पर अपने काम में रखा:

- **GetPut**: अभी-अभी पाया हुआ सेट करना कुछ नहीं बदलता। `set(get(s))(s)` `s` के बराबर है।
- **PutGet**: आप वही वापस पाते हैं जो आपने सेट किया। `get(set(a)(s))` `a` के बराबर है।
- **PutPut**: एक दूसरा set पहले को अधिलेखित करता है। `set(b)(set(a)(s))` `set(b)(s)` के बराबर है।

प्रतिभागी हैं:

- **संपूर्ण** (`S`): एक अपरिवर्तनीय संरचना, जैसे checkout स्थिति।
- **हिस्सा** (`A`): केंद्रित field या व्युत्पन्न दृश्य।
- **लेंस**: get और set जोड़ी।
- **Combinators**: `compose`, `modify`, और `prop` जैसे constructors जो object keys के लिए लेंस बनाते हैं।
- **Clients**: reducers, form handlers, और tests जो हाथ से लिखी प्रतियों के बजाय लेंस उपयोग करते हैं।

## संरचना

```mermaid
flowchart LR
    S[Checkout] -->|orderL| O[Order]
    O -->|shippingL| SH[Shipping]
    SH -->|addressL| A[Address]
    A -->|postalCodeL| P[postalCode]
    S -.->|"compose(orderL, shippingL, addressL, postalCodeL)"| P
```

हर ठोस तीर एक छोटा लेंस है जो एक स्तर जानता है। धराशायी तीर उनका संयोजन है: एक अकेला लेंस जो स्थिति के शीर्ष से postal code पढ़ता और लिखता है। अपडेट श्रृंखला में वापस ऊपर जाते हैं, और हर स्तर केवल स्वयं को कॉपी करता है, इसलिए पेड़ की असंबंधित शाखाएँ साझा होती हैं, clone नहीं।

## उदाहरण

एक न्यूनतम लेंस toolkit:

```typescript
interface Lens<S, A> {
  readonly get: (whole: S) => A;
  readonly set: (part: A) => (whole: S) => S;
}

const lens = <S, A>(get: (s: S) => A, set: (a: A) => (s: S) => S): Lens<S, A> => ({ get, set });

const prop = <S, K extends keyof S>(key: K): Lens<S, S[K]> =>
  lens(
    (s) => s[key],
    (a) => (s) => ({ ...s, [key]: a }),
  );

function compose<S, A, B>(ab: Lens<S, A>, bc: Lens<A, B>): Lens<S, B>;
function compose<S, A, B, C>(ab: Lens<S, A>, bc: Lens<A, B>, cd: Lens<B, C>): Lens<S, C>;
function compose<S, A, B, C, D>(ab: Lens<S, A>, bc: Lens<A, B>, cd: Lens<B, C>, de: Lens<C, D>): Lens<S, D>;
function compose(...lenses: Lens<any, any>[]): Lens<any, any> {
  return lenses.reduce((outer, inner) =>
    lens(
      (s) => inner.get(outer.get(s)),
      (b) => (s) => outer.set(inner.set(b)(outer.get(s)))(s),
    ),
  );
}

const modify =
  <S, A>(l: Lens<S, A>) =>
  (f: (a: A) => A) =>
  (s: S): S =>
    l.set(f(l.get(s)))(s);
```

domain मॉडल और उसके लिए लेंस, types के बगल में एक बार घोषित:

```typescript
interface Address { readonly line1: string; readonly city: string; readonly postalCode: string; readonly country: string }
interface Shipping { readonly method: "standard" | "express"; readonly address: Address }
interface LineItem { readonly sku: string; readonly quantity: number; readonly unitPriceCents: number }
interface Order { readonly id: string; readonly shipping: Shipping; readonly items: readonly LineItem[] }
interface Checkout { readonly order: Order; readonly step: "cart" | "shipping" | "payment" }

const orderL = prop<Checkout, "order">("order");
const shippingL = prop<Order, "shipping">("shipping");
const addressL = prop<Shipping, "address">("address");
const methodL = prop<Shipping, "method">("method");
const itemsL = prop<Order, "items">("items");

const shippingAddressL = compose(orderL, shippingL, addressL);
const postalCodeL = compose(shippingAddressL, prop<Address, "postalCode">("postalCode"));
const shippingMethodL = compose(orderL, shippingL, methodL);
const orderItemsL = compose(orderL, itemsL);

// A lens to the item with a given SKU, for items known to be present.
const itemBySku = (sku: string): Lens<readonly LineItem[], LineItem> =>
  lens(
    (items) => {
      const found = items.find((i) => i.sku === sku);
      if (!found) throw new Error(`no line item ${sku}`);
      return found;
    },
    (item) => (items) => items.map((i) => (i.sku === sku ? item : i)),
  );
```

reducers एक-पंक्ति बनते हैं जो plumbing नहीं, इरादा बताते हैं:

```typescript
type CheckoutAction =
  | { type: "postalCodeChanged"; postalCode: string }
  | { type: "expressSelected" }
  | { type: "quantityChanged"; sku: string; quantity: number };

function checkoutReducer(state: Checkout, action: CheckoutAction): Checkout {
  switch (action.type) {
    case "postalCodeChanged":
      return postalCodeL.set(action.postalCode.trim().toUpperCase())(state);
    case "expressSelected":
      return shippingMethodL.set("express")(state);
    case "quantityChanged": {
      const quantityL = compose(orderItemsL, itemBySku(action.sku), prop<LineItem, "quantity">("quantity"));
      return modify(quantityL)(() => Math.max(0, action.quantity))(state);
    }
  }
}

const initial: Checkout = {
  step: "shipping",
  order: {
    id: "ord_1042",
    shipping: { method: "standard", address: { line1: "1 Market St", city: "San Francisco", postalCode: "94105", country: "US" } },
    items: [{ sku: "MUG-01", quantity: 1, unitPriceCents: 1200 }],
  },
};

const next = checkoutReducer(initial, { type: "postalCodeChanged", postalCode: " 94107 " });
console.log(postalCodeL.get(next)); // "94107"
console.log(next.order.items === initial.order.items); // true: untouched branches are shared
```

नियम हाथ से लिखे हर लेंस के लिए एक अच्छा property टेस्ट बनाते हैं:

```typescript
function checkLensLaws<S, A>(l: Lens<S, A>, s: S, a: A, b: A, eq: (x: unknown, y: unknown) => boolean): boolean {
  const getPut = eq(l.set(l.get(s))(s), s);
  const putGet = eq(l.get(l.set(a)(s)), a);
  const putPut = eq(l.set(b)(l.set(a)(s)), l.set(b)(s));
  return getPut && putGet && putPut;
}
```

## कब उपयोग करें

- आप application स्थिति को अपरिवर्तनीय रखते हैं (Redux, Elm-शैली architectures, event-sourced projections) और एक या दो स्तरों से गहरे fields अपडेट करते हैं।
- कई reducers या handlers एक ही nested पथ को छूते हैं, और आप चाहते हैं कि वह पथ एक बार घोषित हो।
- आप “किसी संरचना के किसी field” पर generic कोड लिखना चाहते हैं, जैसे एक form library जो inputs को मनमाने fields से बाँधती है।
- आप अच्छे optics समर्थन वाली एक भाषा (Haskell का lens, Scala का Monocle, TypeScript का monocle-ts) में काम करते हैं और टीम पहले से शब्दावली जानती है।
- आपको द्विदिशीय दृश्य चाहिए: एक संरचना को एक आकार में प्रस्तुत करें और संपादनों को मूल में वापस लिखें, जो वह समस्या है जिसे फ़ोस्टर और सहयोगी हल करने निकले थे।

## कब उपयोग न करें

- संरचना सपाट या उथली है। एक स्तर के लिए object spread एक लेंस से स्पष्ट है।
- आप वैसे भी in place संशोधित करते हैं, या Immer जैसा एक copy-on-write सहायक उपयोग करते हैं जो आपको एक draft के विरुद्ध “संशोधन” लिखने देता है। उन्हें लेंस के साथ मिलाना एक ही काम करने के दो तरीक़े देता है।
- फ़ोकस हमेशा मौजूद नहीं है (एक वैकल्पिक field, एक union की एक शाखा)। एक सादे लेंस को फेंकना या झूठ बोलना होगा; एक optional या prism, या सादा कोड उपयोग करें।
- टीम optics से अपरिचित है और codebase में केवल कुछ गहरे अपडेट हैं। abstraction लागत बचत से अधिक है।
- एक गर्म लूप में प्रदर्शन महत्वपूर्ण है। संयोजित लेंस closures और मध्यवर्ती objects आवंटित करते हैं; वहाँ उनकी ओर बढ़ने से पहले profile करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| गहरे अपरिवर्तनीय अपडेट एक expression बनते हैं। | सीखने के लिए एक और abstraction, विशेष रूप से जब prisms और traversals दिखें। |
| डेटा मॉडल में पथ नामित और पुनः उपयोग होते हैं। | भारी रूप से generic optics libraries से त्रुटि संदेश पढ़ने में कठिन हो सकते हैं। |
| संयोजन यांत्रिक और type-checked है। | आंशिक फ़ोकस (अनुपस्थित fields, union मामले) को दूसरे optics चाहिए, वरना लेंस अपने नियम तोड़ता है। |
| नियमबद्ध लेंस properties के साथ टेस्ट करने में आसान हैं। | closures और प्रतियों से छोटा runtime ओवरहेड। |
| अपरिवर्तित शाखाएँ संरचनात्मक रूप से साझा होती हैं। | हाथ से लिखे `set` फ़ंक्शन चुपचाप नियमों का उल्लंघन कर सकते हैं। |

केंद्रीय तनाव एक छोटे, धारदार उपकरण और एक गहरे, सामान्य सिद्धांत के बीच है। एक ज्ञात मॉडल पर मुट्ठी भर हाथ से लिखे लेंस समझाने में आसान हैं और nested अपडेट के अधिकांश दर्द हटाते हैं। पूर्ण optics पदानुक्रम (लेंस, prisms, traversals, isos, और उनके profunctor या van Laarhoven encodings) कहीं अधिक शक्तिशाली है, लेकिन यह एक शब्दावली भी है जिसे पूरी टीम को साझा करना होगा। छोटा शुरू करें और केवल तब बढ़ें जब सरल version दृश्य रूप से तनाव में हो।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **Encodings।** यहाँ दिखाई गई getter और setter जोड़ी सबसे सरल है। Haskell की lens library van Laarhoven encoding उपयोग करती है, जहाँ एक लेंस एक functor पर polymorphic एक अकेला फ़ंक्शन है, इसलिए साधारण फ़ंक्शन संयोजन लेंस संयोजित करता है। profunctor optics इसे और सामान्यीकृत करते हैं। व्यावहारिक लाभ पाने के लिए आपको दोनों में से किसी की ज़रूरत नहीं।
- **व्युत्पन्न लेंस।** एक लेंस एक गणना किए दृश्य पर केंद्रित हो सकता है (उदाहरण के लिए, cents द्वारा समर्थित dollars में एक मूल्य), जब तक नियम सत्य हों। उन्हें जाँचें; rounding अक्सर PutGet तोड़ता है।
- **आंशिक फ़ोकस।** ऊपर `itemBySku` item ग़ायब होने पर फेंकता है, जो पूर्णता तोड़ता है। production कोड को एक optional (एक लेंस जो चूक सकता है) उपयोग करना चाहिए या संरचना को अपरिवर्तित लौटाना चाहिए, आपके अर्थविज्ञान के आधार पर।
- **अनावश्यक प्रतियों से बचें।** एक `set` जो वही मान लिखता है मूल object लौटा सकता है, जो UI frameworks में referential-equality जाँचों को सस्ता रखता है।
- **लेंस को types के साथ रखें।** मॉडल के बगल में लेंस घोषित करना उन्हें उसके सार्वजनिक इंटरफ़ेस का हिस्सा बनाता है, और एक field का नाम बदलना एक जगह compile होने में विफल होता है।
- **Libraries।** monocle-ts TypeScript के लिए लेंस, prisms, optionals, और traversals देता है, ऐसे सहायकों के साथ जो एक property पथ से एक लेंस बनाते हैं और अधिकांश boilerplate हटाते हैं।

## ज्ञात उपयोग

- हैस्केल का एडवर्ड केमेट द्वारा lens package सबसे व्यापक optics library है और इसने van Laarhoven encoding को लोकप्रिय बनाया।
- मोनोकल Scala के लिए optics देती है।
- मोनोकल-टीएस वही मॉडल TypeScript में लाती है।
- बूमरैंग भाषा और हार्मनी synchronizer, University of Pennsylvania से, ने द्विदिशीय string और पेड़ रूपांतरणों के लिए लेंस उपयोग किए।
- रिडक्स और Elm परंपराओं में front-end state libraries अक्सर एक ही पथ के लिए एक selector को एक updater के साथ जोड़ती हैं, जो नाम के सिवाय हर तरह से एक लेंस है।

## संबंधित पैटर्न

- [अपरिवर्तनीय ऑब्जेक्ट](../अपरिवर्तनीय-ऑब्जेक्ट/): लेंस अपरिवर्तनीय डेटा को अपडेट करने में सुखद बनाने के लिए मौजूद हैं।
- [कॉपी-ऑन-राइट](../कॉपी-ऑन-राइट/): उसी समस्या के लिए वैकल्पिक शैली (Immer drafts, persistent collections), स्पष्ट पथों को संशोधन-आकार के कोड से बदलती हुई।
- [फ़ंक्शन कंपोज़िशन](../फ़ंक्शन-कंपोज़िशन/): लेंस संयोजन फ़ोकस का संयोजन है, और van Laarhoven encoding में यह शाब्दिक रूप से फ़ंक्शन संयोजन है।
- [हायर-ऑर्डर फ़ंक्शन](../हायर-ऑर्डर-फ़ंक्शन/): `modify` एक फ़ंक्शन लेता है और एक फ़ंक्शन लौटाता है; लेंस ऐसे combinators से बनते हैं।
- [रिड्यूसर](../रिड्यूसर/): front-end state प्रबंधन में लेंस का मुख्य client।
- [बीजगणितीय डेटा टाइप](../बीजगणितीय-डेटा-टाइप/): लेंस product types के fields पर केंद्रित होते हैं, जबकि prisms sum types के मामलों पर।
- [प्योर फ़ंक्शन](../प्योर-फ़ंक्शन/): `get` और `set` शुद्ध हैं, जो नियमों को सार्थक बनाता है।

## संदर्भ और आगे पढ़ने के लिए

- J. Nathan Foster, Michael B. Greenwald, Jonathan T. Moore, Benjamin C. Pierce, और Alan Schmitt, “Combinators for bidirectional tree transformations: A linguistic approach to the view-update problem”, *ACM Transactions on Programming Languages and Systems* 29(3), 2007।
- Edward Kmett, lens package दस्तावेज़ीकरण, Hackage। <https://hackage.haskell.org/package/lens>
- Twan van Laarhoven, “CPS based functional references”, 2009। Haskell की lens library के पीछे का encoding। <https://www.twanvl.nl/blog/haskell/cps-functional-references>
- Matthew Pickering, Jeremy Gibbons, और Nicolas Wu, “Profunctor Optics: Modular Data Accessors”, *The Art, Science, and Engineering of Programming* 1(2), 2017।
- Chris Penner, *Optics By Example*, Leanpub। <https://leanpub.com/optics-by-example>
- monocle-ts, TypeScript के लिए फ़ंक्शनल optics। <https://github.com/gcanti/monocle-ts>
- Monocle, Scala के लिए optics library। <https://www.optics.dev/Monocle/>
- Redux दस्तावेज़ीकरण, “Immutable Update Patterns”। वह समस्या जिसे लेंस हल करते हैं, दूसरी ओर से वर्णित। <https://redux.js.org/usage/structuring-reducers/immutable-update-patterns>
- Wikipedia, “Bidirectional transformation”। <https://en.wikipedia.org/wiki/Bidirectional_transformation>
