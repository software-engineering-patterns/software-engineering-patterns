---
title: मोनाड
slug: मोनाड
category: functional
kind: pattern
summary: एक type जिसमें एक सादे मान को लपेटने का तरीक़ा और चरणों को श्रृंखलित करने वाला एक flatMap ऑपरेशन है, जहाँ हर चरण पिछला परिणाम प्राप्त करता है और एक नया लिपटा मान लौटाता है, ताकि संदर्भ (विफलता, अनुपस्थिति, logging, async, कई परिणाम) हर चरण पर नहीं बल्कि एक बार संभाला जाए।
aliases:
  - मोनाड
  - संगणना निर्माता
  - वर्कफ़्लो
  - Monad
  - Computation builder
  - Workflow
tags:
  - functional-programming
  - type-classes
  - effects
  - composition
related:
  - फ़ंक्टर
  - एप्लिकेटिव-फ़ंक्टर
  - मोनॉइड
  - ऑप्शन-टाइप
  - रिज़ल्ट-टाइप
  - रेलवे-ओरिएंटेड-प्रोग्रामिंग
  - फ़्यूचर-और-प्रॉमिस
  - फ़्री-मोनाड
---
# मोनाड

## सारांश

एक मोनाड दो ऑपरेशनों वाला एक type `M<A>` है: `of` एक सादे मान को संदर्भ में रखता है, और `flatMap` (जिसे `bind`, `chain`, `andThen`, `then`, या `>>=` भी कहा जाता है) एक चरण चलाता है जो वर्तमान मान लेता है और एक नया `M<B>` लौटाता है। `flatMap` उसका ध्यान रखता है जो भी संदर्भ का अर्थ है, जैसे विफलता पर रुकना, अनुपस्थिति पर छोड़ना, एक log में जोड़ना, एक async परिणाम की प्रतीक्षा करना, या हर संयोजन आज़माना, ताकि हर चरण ऐसे लिखा जा सके जैसे संदर्भ वहाँ न हो। `await` के साथ promises, `Array.prototype.flatMap`, और optional chaining सभी निकट संबंधी हैं जिनका आप पहले से उपयोग करते हैं।

## अन्य नाम

संगणना निर्माता (computation builder; monads का उपभोग करने वाले syntax के लिए F# का शब्द), वर्कफ़्लो (workflow)। हैस्केल का `do` notation, Scala के `for` comprehensions, C# का LINQ query syntax, और JavaScript का `async`/`await` सभी monadic क्रमबद्धता के लिए syntax हैं।

## उद्देश्य

उन गणनाओं को क्रमबद्ध करें जिनमें से हर एक किसी संदर्भ में एक मान उत्पन्न करती है, जहाँ बाद के चरण पहले के मानों पर निर्भर करते हैं, जबकि संदर्भ-संचालन तर्क को चरणों के हर जोड़े के बीच दोहराने के बजाय `flatMap` में ठीक एक बार लिखते हुए।

## समस्या

एक ऑनलाइन स्टोर का मूल्य calculator लें। एक cart सदस्य छूट, फिर एक coupon, फिर बिक्री कर से गुज़रता है। ग्राहक सेवा बार-बार पूछती है कि एक ग्राहक ने जो भुगतान किया वह क्यों किया, इसलिए व्यवसाय हर invoice पर एक मदवार व्याख्या चाहता है: प्रति समायोजन एक पंक्ति, क्रम में।

एक स्वाभाविक पहला प्रयास हर चरण से हाथ से एक array गुज़ारता है:

```typescript
function price(cart: Cart, trail: string[]): number {
  let cents = cart.subtotalCents;
  trail.push(`Subtotal: ${fmt(cents)}`);
  const discount = memberDiscount(cart.tier, cents);
  cents = discount.cents;
  if (discount.note) trail.push(discount.note);
  const coupon = applyCoupon(cart.couponCode, cents); // depends on the discounted amount
  cents = coupon.cents;
  if (coupon.note) trail.push(coupon.note);
  // ...and the same three lines again for tax, shipping, gift cards
  return cents;
}
```

हर चरण दो चीज़ें लौटाता है, एक राशि और शायद एक नोट, और चरणों के बीच का glue कोड दोनों को खोलता है, राशि आगे भेजता है, और नोट जोड़ता है। glue हर बार समान है और ग़लत करना आसान: एक `push` भूलें और invoice अब कुल की व्याख्या नहीं करता। चरण एक साझा array को भी संशोधित करते हैं, इसलिए आप एक चरण की व्याख्या को अलगाव में टेस्ट नहीं कर सकते या एक चरण को एक अलग क्रम में पुनः उपयोग नहीं कर सकते।

ध्यान दें कि हर चरण को पिछले चरण का परिणाम चाहिए। coupon सीमा सदस्य छूट के बाद की राशि पर लागू होती है, और कर coupon के बाद लागू होता है। वह निर्भरता वह है जो एक सादे [फ़ंक्टर](../फ़ंक्टर/) `map` (जो नोट नहीं जोड़ सकता) या एक [एप्लिकेटिव फ़ंक्टर](../एप्लिकेटिव-फ़ंक्टर/) (जो स्वतंत्र मान संयोजित करता है) को ख़ारिज करती है, और यह ठीक वह काम है जो एक मोनाड करता है।

## संदर्भ और प्रभावी कारक

- **चरण पहले के परिणामों पर निर्भर करते हैं।** अगला चरण तब तक चुना भी नहीं जा सकता जब तक पिछला मान ज्ञात न हो।
- **हर चरण अतिरिक्त संदर्भ ले जाता है।** एक नोट, एक संभावित विफलता, एक संभावित अनुपस्थिति, एक लंबित async मान, विकल्पों का एक समूह।
- **चरणों के बीच का glue हमेशा वही है।** खोलें, संदर्भ जाँचें या मिलाएँ, मान आगे पास करें।
- **चरण छोटे और शुद्ध रहने चाहिए।** एक चरण जो साझा स्थिति संशोधित करने के बजाय अपना संदर्भ लौटाता है टेस्ट और पुनर्क्रमित करने में तुच्छ है।
- **पाठक सीधी-रेखा कोड चाहते हैं।** गहरे nested callbacks या जाँचें व्यावसायिक प्रवाह को धुंधला करती हैं।
- **abstraction की एक प्रतिष्ठा है।** “मोनाड” शब्द लोगों को डराता है; पैटर्न को सादे कोड में अपनी उपयोगिता साबित करनी होगी।

## समाधान

एक wrapper type `M<A>` और दो फ़ंक्शन परिभाषित करें:

- `of<A>(a: A): M<A>` एक मान को एक ख़ाली संदर्भ के साथ लपेटता है: कोई नोट नहीं, कोई विफलता नहीं, पहले से resolved।
- `flatMap<A, B>(ma: M<A>, f: (a: A) => M<B>): M<B>` `ma` से मान निकालता है (अगर है), उसे `f` को पास करता है, और `ma` के संदर्भ को `f` द्वारा लौटाए `M<B>` के संदर्भ के साथ मिलाता है।

`flatMap` नाम स्वयं समझाता है। एक `M<A>` पर `M<B>` लौटाने वाले एक चरण को map करना एक nested `M<M<B>>` देता है; सपाट करना संदर्भ की दो परतों को एक में मिलाता है। हर मोनाड एक फ़ंक्टर है, क्योंकि `map(ma, f)` `flatMap(ma, a => of(f(a)))` के बराबर है।

तीन नियम श्रृंखलाओं को पूर्वानुमेय बनाते हैं:

1. **बायाँ identity।** `flatMap(of(a), f)` `f(a)` के बराबर है। लपेटना फिर श्रृंखलित करना कुछ नहीं जोड़ता।
2. **दायाँ identity।** `flatMap(ma, of)` `ma` के बराबर है। एक खाली लपेट को श्रृंखलित करना कुछ नहीं बदलता।
3. **Associativity।** `flatMap(flatMap(ma, f), g)` `flatMap(ma, a => flatMap(f(a), g))` के बराबर है। आप चरणों को सहायक फ़ंक्शनों में किसी भी तरह समूहित कर सकते हैं।

प्रतिभागी हैं:

- **monadic type** `M<A>`, जो एक मान को उसके संदर्भ के साथ जोड़ता है।
- **`of`**, तटस्थ लपेट।
- **`flatMap`**, एकमात्र जगह जहाँ संदर्भ मिलाया या उस पर कार्य किया जाता है।
- **चरण**, साधारण फ़ंक्शन `A => M<B>` (कभी-कभी Kleisli arrows कहे जाते हैं), हर एक केवल अपने काम से संबंधित।

यूजेनियो मोग्गी ने programming भाषाओं के अर्थविज्ञान में स्थिति, exceptions, और अनियतता जैसी “संगणना की धारणाओं” को मॉडल करने के तरीक़े के रूप में monads पेश किए। फिर फ़िलिप वैडलर ने दिखाया कि फ़ंक्शनल programs को संरचित करने के लिए उनका उपयोग कैसे करें, और Haskell ने उन्हें इनपुट और आउटपुट के लिए अपनाया। पैटर्न का उपयोग करने के लिए आपको उस सिद्धांत में से कुछ भी नहीं चाहिए; आपको `flatMap` और तीन नियम चाहिए।

## संरचना

```mermaid
flowchart LR
    S["of(subtotal)"] --> F1{"flatMap"}
    F1 -- "value" --> D["memberDiscount: number to M of number"]
    D --> F2{"flatMap"}
    F2 -- "value" --> C["coupon: number to M of number"]
    C --> F3{"flatMap"}
    F3 -- "value" --> T["salesTax: number to M of number"]
    T --> R["M of total, with merged context"]
```

श्रृंखला एक रेखा है: हर `flatMap` वर्तमान मान को अगले चरण को सौंपता है और उस चरण द्वारा लौटाए संदर्भ को मिलाता है। चरण कभी संदर्भ नहीं देखते, केवल मान। “मिलाना” का क्या अर्थ है यह मोनाड का चुनाव है: नोट जोड़ना (एक writer monad), पहली त्रुटि पर रुकना ([रिज़ल्ट टाइप](../रिज़ल्ट-टाइप/)), अनुपस्थित होने पर रुकना ([ऑप्शन टाइप](../ऑप्शन-टाइप/)), पूर्णता की प्रतीक्षा करना ([फ़्यूचर और प्रॉमिस](../फ़्यूचर-और-प्रॉमिस/)), या हर विकल्प आज़माना (arrays)।

## उदाहरण

व्याख्यायित-मूल्य निर्धारण समस्या एक writer monad माँगती है: हर मान व्याख्या पंक्तियों का एक निशान ले जाता है, और `flatMap` निशानों को जोड़ता है। जोड़ना एक [मोनॉइड](../मोनॉइड/) है, जो ठीक वह है जिसकी एक writer को ज़रूरत है।

```typescript
interface Explained<A> {
  readonly value: A;
  readonly trail: readonly string[];
}

const Explained = {
  of: <A>(value: A): Explained<A> => ({ value, trail: [] }),
  note: <A>(value: A, line: string): Explained<A> => ({ value, trail: [line] }),
  map: <A, B>(ea: Explained<A>, f: (a: A) => B): Explained<B> => ({ value: f(ea.value), trail: ea.trail }),
  flatMap: <A, B>(ea: Explained<A>, f: (a: A) => Explained<B>): Explained<B> => {
    const eb = f(ea.value);
    return { value: eb.value, trail: [...ea.trail, ...eb.trail] };
  },
};
```

हर मूल्य निर्धारण चरण एक छोटा शुद्ध फ़ंक्शन है जो एक राशि और अपनी व्याख्या लौटाता है। उनमें से कोई भी दूसरों के बारे में या अब तक के निशान के बारे में नहीं जानता:

```typescript
type Tier = "standard" | "silver" | "gold";

interface Cart {
  subtotalCents: number;
  tier: Tier;
  couponCode?: string;
  shipToState: string;
}

const fmt = (cents: number) => `$${(cents / 100).toFixed(2)}`;
const TAX_RATES: Record<string, number> = { CA: 0.0725, NY: 0.04, OR: 0 };
type Step = (cents: number) => Explained<number>;

const memberDiscount = (tier: Tier): Step => (cents) => {
  const rate = { standard: 0, silver: 0.05, gold: 0.1 }[tier];
  if (rate === 0) return Explained.of(cents);
  const off = Math.round(cents * rate);
  return Explained.note(cents - off, `${tier} member discount: -${fmt(off)}`);
};

const coupon = (code: string | undefined): Step => (cents) => {
  if (code !== "SAVE10") return Explained.of(cents);
  if (cents < 5_000) return Explained.note(cents, "Coupon SAVE10 not applied: needs $50.00 after discounts");
  return Explained.note(cents - 1_000, "Coupon SAVE10: -$10.00");
};

const salesTax = (state: string): Step => (cents) => {
  const rate = TAX_RATES[state] ?? 0;
  const tax = Math.round(cents * rate);
  return Explained.note(cents + tax, `Sales tax ${state} (${(rate * 100).toFixed(2)}%): +${fmt(tax)}`);
};
```

calculator अब `flatMap` के साथ एक साथ fold किए चरणों की एक सूची है। shipping या gift cards जोड़ने का मतलब सूची में एक फ़ंक्शन जोड़ना है:

```typescript
function price(cart: Cart): Explained<number> {
  const steps: Step[] = [memberDiscount(cart.tier), coupon(cart.couponCode), salesTax(cart.shipToState)];
  const start = Explained.note(cart.subtotalCents, `Subtotal: ${fmt(cart.subtotalCents)}`);
  return steps.reduce(Explained.flatMap, start);
}

const invoice = price({ subtotalCents: 6_000, tier: "gold", couponCode: "SAVE10", shipToState: "CA" });
console.log(fmt(invoice.value)); // $47.19
console.log(invoice.trail.join("\n"));
// Subtotal: $60.00
// gold member discount: -$6.00
// Coupon SAVE10: -$10.00
// Sales tax CA (7.25%): +$3.19
```

coupon चरण ने $60.00 नहीं, $54.00 देखा, क्योंकि `flatMap` ने उसे छूट वाली राशि पास की। वह निर्भरता monadic हिस्सा है।

आप दूसरे monads को उनके आकारों से पहले से जानते हैं। arrays “शून्य या अधिक” परिणामों को सपाट करते हैं, और promises “बाद में” परिणामों को सपाट करते हैं, `await` को अंतर्निहित do-notation के रूप में रखते हुए:

```typescript
interface Order { id: string; lines: { sku: string; warehouse: string }[] }
interface Shipment { orderId: string; warehouse: string }
declare const orders: Order[];
declare function findCart(id: string): Promise<{ id: string; total: number }>;
declare function reserveStock(cart: { id: string }): Promise<{ reservationId: string }>;

// Array: each order becomes one shipment per warehouse.
const shipments: Shipment[] = orders.flatMap((order) =>
  [...new Set(order.lines.map((l) => l.warehouse))].map((warehouse) => ({ orderId: order.id, warehouse })),
);

// Promise: the second call needs the first call's result.
async function reserve(cartId: string) {
  const cart = await findCart(cartId);
  return reserveStock(cart);
}
```

अंत में, नियम आपके लिखे किसी भी मोनाड के लिए अच्छे unit tests बनाते हैं:

```typescript
import assert from "node:assert/strict";

const f: Step = memberDiscount("silver");
const g: Step = salesTax("NY");
const m = Explained.note(8_000, "Subtotal: $80.00");

assert.deepEqual(Explained.flatMap(Explained.of(8_000), f), f(8_000)); // left identity
assert.deepEqual(Explained.flatMap(m, Explained.of), m); // right identity
assert.deepEqual(
  Explained.flatMap(Explained.flatMap(m, f), g),
  Explained.flatMap(m, (x) => Explained.flatMap(f(x), g)),
); // associativity
```

## कब उपयोग करें

- चरणों का एक अनुक्रम जहाँ हर एक को पिछला परिणाम चाहिए, और हर चरण विफल, अनुपस्थित, नोट उत्सर्जित, या asynchronously चल सकता है।
- वही खोलें-जाँचें-आगे भेजें glue कई चरणों के बीच दिखता है और आप उसे एक बार लिखा चाहते हैं।
- आप चाहते हैं कि चरण छोटे शुद्ध फ़ंक्शन हों जिन्हें टेस्ट, पुनर्क्रमित, और दूसरे workflows में पुनः उपयोग किया जा सके।
- भाषा या library पहले से monadic syntax (`async`/`await`, `for` comprehensions, LINQ, `do` notation) देती है और आप चाहते हैं कि आपके अपने types उन्हीं आदतों में जुड़ें।
- आपको प्रभावों को मानों के रूप में मॉडल करना है, उदाहरण के लिए पहले एक workflow का वर्णन करना और उसे बाद में चलाना, जैसा [फ़्री मोनाड](../फ़्री-मोनाड/) और effect systems करते हैं।

## कब उपयोग न करें

- चरण स्वतंत्र हैं। एक [एप्लिकेटिव फ़ंक्टर](../एप्लिकेटिव-फ़ंक्टर/) उपयोग करें ताकि आप हर त्रुटि एकत्र कर सकें या काम समवर्ती रूप से चला सकें; एक monadic श्रृंखला बिना कारण क्रमबद्ध और short-circuit करेगी।
- आप केवल सादे फ़ंक्शनों के साथ एक अकेले लिपटे मान को रूपांतरित करते हैं। [फ़ंक्टर](../फ़ंक्टर/) `map` सरल है।
- आपको कई monads ढेर करने होंगे (async और विफलता और logging और कॉन्फ़िगरेशन)। TypeScript में monad transformers जल्दी भारी हो जाते हैं; एक effect library या एक [रिज़ल्ट टाइप](../रिज़ल्ट-टाइप/) के साथ सादा `async` कोड आमतौर पर स्पष्ट है।
- टीम शैली नहीं पढ़ती। exceptions और loops के चारों ओर बने एक codebase में हाथ से बनी `flatMap` श्रृंखलाओं की भ्रम में लागत उनकी बचत से अधिक हो सकती है।
- प्रदर्शन-महत्वपूर्ण आंतरिक loops, जहाँ प्रति चरण एक wrapper आवंटित करना profiles में दिखता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| संदर्भ संचालन एक बार, `flatMap` में लिखा गया | अपरिचित शब्दावली और कठिन होने की प्रतिष्ठा |
| चरण छोटे, शुद्ध, स्वतंत्र रूप से परीक्षण योग्य फ़ंक्शन बनते हैं | भाषा syntax के बिना, callbacks की लंबी श्रृंखलाएँ शोरभरी होती हैं |
| उपयुक्त syntax के साथ निर्भर क्रमबद्धता सीधी-रेखा कोड की तरह पढ़ती है | अलग monads सीधे संयोजित नहीं होते; ढेर करने के लिए transformers या एक effect system चाहिए |
| नियम चरणों की सुरक्षित refactoring और पुनर्समूहन की अनुमति देते हैं | short-circuiting monads पहली त्रुटि पर रुकते हैं, जो सत्यापन के लिए ग़लत है |
| एक मानसिक मॉडल विफलता, अनुपस्थिति, async, logging, और सूचियों को शामिल करता है | TypeScript type-स्तरीय encodings के बिना सभी monads पर abstract नहीं कर सकता |

केंद्रीय तनाव शक्ति बनाम पूर्वानुमेयता है। `flatMap` हर चरण को तय करने देता है कि आगे क्या होता है, जो monads को फ़ंक्टर परिवार का सबसे लचीला और वास्तविक workflows के लिए स्वाभाविक फ़िट बनाता है। वही शक्ति का मतलब है कि एक श्रृंखला के चलने तक उसके बारे में कुछ भी ज्ञात नहीं हो सकता: कोई त्रुटि संचय नहीं, कोई स्वचालित समानांतरता नहीं, कोई स्थिर जाँच नहीं। जहाँ चरण वास्तव में एक-दूसरे पर निर्भर हों वहाँ एक मोनाड उपयोग करें, और बाक़ी हर जगह सरल [फ़ंक्टर](../फ़ंक्टर/) या [एप्लिकेटिव फ़ंक्टर](../एप्लिकेटिव-फ़ंक्टर/) को प्राथमिकता दें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **इसे वह नाम दें जो आपकी टीम समझती है।** अधिकांश codebases में `bind` से `andThen`, `chain`, या `flatMap` बेहतर काम करते हैं। पैटर्न मायने रखता है, शब्द नहीं।
- **promises मोनाड-जैसे हैं लेकिन नियमबद्ध नहीं।** `then` map और सपाट दोनों करता है, और यह `then` method वाले किसी भी object को सपाट करता है, इसलिए आपके पास एक `Promise<Promise<A>>` नहीं हो सकता। व्यवहार में यह शायद ही मायने रखता है, लेकिन इसका मतलब है कि promise कोड नियमों के लिए एक आदर्श परीक्षण स्थल नहीं है।
- **do-notation के लिए generators उपयोग करें।** कुछ TypeScript libraries, उनमें Effect, किसी भी मोनाड को एक `await`-जैसा syntax देने के लिए generator फ़ंक्शन और `yield*` उपयोग करती हैं।
- **प्रभावों को चरणों से बाहर रखें।** एक चरण जो console में log करता है या एक डेटाबेस में लिखता है उद्देश्य को विफल करता है; प्रभाव को डेटा (एक नोट, एक इवेंट, एक command) के रूप में लौटाएँ और कॉलर को उसे चलाने दें।
- **stack गहराई पर नज़र रखें।** synchronous `flatMap` कॉलों की बहुत लंबी श्रृंखलाएँ कुछ encodings में stack को अतिप्रवाहित कर सकती हैं; एक [ट्रैम्पोलिन](../ट्रैम्पोलिन/) इसे ठीक करता है।
- **अपने instances जानें।** Option, Result, Array, Promise, writer (log), reader (कॉन्फ़िगरेशन), और state वे हैं जिनसे आप सबसे अधिक मिलते हैं।

## ज्ञात उपयोग

- हैस्केल का `Monad` type class और `do` notation, `IO`, `Maybe`, `Either`, सूचियों, parsers, और state के लिए उपयोग किया जाता है।
- स्काला `for` comprehensions, जो `flatMap` और `map` में desugar होते हैं, और Cats और ZIO libraries।
- एफ़# computation expressions, `async`, `task`, और `seq` सहित।
- सी-शार्प LINQ, जिसका `SelectMany` `flatMap` है और जिसका query syntax इसे देने वाले किसी भी type के साथ काम करता है।
- जावास्क्रिप्ट promises `async`/`await` के साथ, और `Array.prototype.flatMap`।
- जावा के `Optional.flatMap` और `Stream.flatMap`; Rust के `Option::and_then` और `Result::and_then`, `?` ऑपरेटर को संक्षिप्त रूप के रूप में रखते हुए।

## संबंधित पैटर्न

- [फ़ंक्टर](../फ़ंक्टर/): संदर्भ जोड़ने की क्षमता के बिना `map`; हर मोनाड एक फ़ंक्टर है।
- [एप्लिकेटिव फ़ंक्टर](../एप्लिकेटिव-फ़ंक्टर/): स्वतंत्र मानों को संयोजित करता है; एक मोनाड से कमज़ोर, और इसलिए त्रुटियाँ संचित करने और समानांतर में चलने में सक्षम।
- [मोनॉइड](../मोनॉइड/): writer monad को अपने logs मिलाने के लिए एक monoid चाहिए।
- [ऑप्शन टाइप](../ऑप्शन-टाइप/) और [रिज़ल्ट टाइप](../रिज़ल्ट-टाइप/): रोज़मर्रा के कोड में दो सबसे सामान्य monads।
- [रेलवे-ओरिएंटेड प्रोग्रामिंग](../रेलवे-ओरिएंटेड-प्रोग्रामिंग/): Result monad की एक दृश्य, व्यावहारिक प्रस्तुति।
- [फ़्यूचर और प्रॉमिस](../फ़्यूचर-और-प्रॉमिस/): asynchronous मान जिनका `then` `flatMap` की तरह व्यवहार करता है।
- [फ़्री मोनाड](../फ़्री-मोनाड/): एक monadic program को डेटा के रूप में बनाता है, बाद में व्याख्या के लिए।

## संदर्भ और आगे पढ़ने के लिए

- Eugenio Moggi, “Notions of computation and monads”, *Information and Computation*, 93(1), 1991। वह शोध-पत्र जो monads को programming भाषा अर्थविज्ञान में लाया।
- Philip Wadler, “Comprehending Monads”, *Mathematical Structures in Computer Science*, 2(4), 1992।
- Philip Wadler, “The essence of functional programming”, *Proceedings of the 19th ACM Symposium on Principles of Programming Languages* (POPL), 1992।
- Philip Wadler, “Monads for functional programming”, *Advanced Functional Programming*, Lecture Notes in Computer Science 925, Springer, 1995 में। वैडलर के monad शोध-पत्रों में सबसे अनुकूल। <https://homepages.inf.ed.ac.uk/wadler/topics/monads.html>
- Simon Peyton Jones और Philip Wadler, “Imperative functional programming”, *Proceedings of the 20th ACM Symposium on Principles of Programming Languages* (POPL), 1993।
- Brent Yorgey, “The Typeclassopedia”, *The Monad.Reader*, अंक 13, 2009। <https://wiki.haskell.org/Typeclassopedia>
- Graham Hutton, *Programming in Haskell*, दूसरा संस्करण, Cambridge University Press, 2016।
- Haskell `base` library दस्तावेज़ीकरण, “Control.Monad”। <https://hackage.haskell.org/package/base/docs/Control-Monad.html>
- Wikipedia, “Monad (functional programming)”। <https://en.wikipedia.org/wiki/Monad_(functional_programming)>
