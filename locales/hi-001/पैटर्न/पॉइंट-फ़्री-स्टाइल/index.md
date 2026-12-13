---
title: पॉइंट-फ़्री स्टाइल
slug: पॉइंट-फ़्री-स्टाइल
category: functional
kind: pattern
summary: फ़ंक्शनों को दूसरे फ़ंक्शनों को संयोजित करके परिभाषित करें, उन arguments का नाम लिए बिना जिन पर वे काम करते हैं, ताकि एक डेटा रूपांतरण चरणों के एक अनुक्रम की तरह पढ़े।
aliases:
  - पॉइंट-फ़्री शैली
  - मौन प्रोग्रामिंग
  - टैसिट प्रोग्रामिंग
  - Point-Free Style
  - Tacit Programming
  - Pointless Style
tags:
  - composition
  - higher-order-functions
  - readability
  - pipelines
related:
  - फ़ंक्शन-कंपोज़िशन
  - करीइंग
  - पार्शियल-एप्लिकेशन
  - हायर-ऑर्डर-फ़ंक्शन
  - पाइप-और-फ़िल्टर
  - लूप-को-पाइपलाइन-से-बदलें
  - प्योर-फ़ंक्शन
  - फ़्लुएंट-इंटरफ़ेस
---
# पॉइंट-फ़्री स्टाइल

## सारांश

point-free शैली एक फ़ंक्शन को एक नामित argument के साथ क्या होता है इसका वर्णन करने के बजाय दूसरे फ़ंक्शनों के एक संयोजन के रूप में परिभाषित करती है। जहाँ pointful कोड `orders => sumTotals(filterPaid(orders))` कहता है, point-free कोड `flow(filterPaid, sumTotals)` कहता है। संयम के साथ उपयोग करने पर, यह डेटा प्रसंस्करण को नामित चरणों की एक पठनीय सूची में बदलती है। बहुत आगे धकेलने पर, यह ऐसी पहेलियाँ उत्पन्न करती है जिन्हें कोई, एक महीने बाद लेखक सहित, नहीं पढ़ सकता।

## अन्य नाम

[Tacit programming](https://en.wikipedia.org/wiki/Tacit_programming) (मौन प्रोग्रामिंग), APL और J समुदायों में उपयोग किया जाने वाला नाम। “pointless style” स्नेहपूर्ण मज़ाक है। “points” arguments हैं, topology से उधार लिया एक शब्द, जहाँ फ़ंक्शन एक स्थान के बिंदुओं को दूसरे तक map करते हैं।

## उद्देश्य

एक गणना को अच्छी तरह नामित रूपांतरणों की एक pipeline के रूप में व्यक्त करें, ताकि पाठक देखें कि डेटा के साथ क्या किया जाता है न कि डेटा variables के ज़रिए कैसे पिरोया जाता है, और ताकि टुकड़े छोटे और पुनः उपयोग योग्य रहें।

## समस्या

एक subscription व्यवसाय अपने finance dashboard के लिए ग्राहक tier द्वारा मासिक राजस्व की गणना करता है। पहला version एक लूप है:

```typescript
function revenueByTier(orders: Order[]) {
  const result: Record<string, number> = {};
  for (const order of orders) {
    if (order.status !== "paid") continue;
    if (order.currency !== "USD") continue;
    const tier = order.customer.tier;
    let total = 0;
    for (const line of order.lines) total += line.unitPriceCents * line.quantity;
    total -= order.discountCents;
    result[tier] = (result[tier] ?? 0) + total;
  }
  return result;
}
```

यह काम करता है। लेकिन finance टीम अब refunds घटाना चाहती है, और support टीम अपनी churn रिपोर्ट के लिए वही “भुगतान किया, USD में” filter चाहती है, और growth टीम tier के बजाय acquisition channel द्वारा योग चाहती है। हर अनुरोध का मतलब लूप कॉपी करना और उसका मध्य संपादित करना है। नियम “एक ऑर्डर का शुद्ध योग पंक्तियाँ घटा छूट है” चार थोड़ी अलग प्रतियों में मौजूद है। छानने के नियम `continue` कथनों में दबे हैं। कुछ भी पुनः उपयोग नहीं हो सकता क्योंकि हर चरण अपने आसपास के लूप variables से जुड़ा है।

लूप को `filter`, `map`, और `reduce` के साथ फिर से लिखना मदद करता है, और वह [लूप को पाइपलाइन से बदलें](../लूप-को-पाइपलाइन-से-बदलें/) refactoring है। point-free शैली एक क़दम आगे जाती है: एक बार हर चरण एक नामित फ़ंक्शन हो, तो pipeline स्वयं कभी `orders` का उल्लेख किए बिना परिभाषित की जा सकती है, और pipeline एक पुनः उपयोग योग्य मान बन जाती है।

## संदर्भ और प्रभावी कारक

- **रूपांतरण पुनः उपयोग होते हैं।** “केवल भुगतान किए ऑर्डर” और “एक ऑर्डर का शुद्ध योग” कई रिपोर्टों में दिखते हैं।
- **नाम अर्थ ले जाते हैं।** एक अच्छी तरह नामित चरण (`isSettled`, `netTotalCents`) एक inline expression से बेहतर स्वयं को समझाता है।
- **मध्यवर्ती variables शोर जोड़ते हैं।** `filtered`, `grouped`, `tmp2` जैसे नाम plumbing का वर्णन करते हैं, domain का नहीं।
- **argument क्रम और arity मायने रखते हैं।** संयोजन को एक-argument फ़ंक्शन चाहिए, इसलिए बहु-argument सहायकों को [curried](https://en.wikipedia.org/wiki/Currying) या आंशिक रूप से लागू करना होगा, और डेटा अंत में आना चाहिए।
- **पाठक भिन्न होते हैं।** टीम में हर कोई combinators धाराप्रवाह नहीं पढ़ता, और कोड लिखे जाने से कहीं अधिक पढ़ा जाता है।
- **tooling की सीमाएँ हैं।** generic संयोजन के लिए TypeScript का अनुमान अच्छा है लेकिन पूर्ण नहीं, और debuggers अनाम pipelines के बजाय नामित variables पसंद करते हैं।

## समाधान

छोटे, एकल-उद्देश्य फ़ंक्शन बनाएँ जो एक argument लेते हैं और एक परिणाम लौटाते हैं। कॉन्फ़िगरेशन चाहने वाले सहायकों से ऐसे फ़ंक्शन लौटवाएँ: `filter(isPaid)` एक array की प्रतीक्षा करता एक फ़ंक्शन लौटाता है। फिर उन फ़ंक्शनों को संयोजित करके बड़ा व्यवहार परिभाषित करें, आमतौर पर एक बाएँ-से-दाएँ `flow` (जिसे `pipe` या `>>` भी कहते हैं) के साथ ताकि कोड उसी क्रम में पढ़े जिसमें वह चलता है। अंतिम परिभाषा अपने argument का बिल्कुल उल्लेख नहीं करती।

प्रतिभागी हैं:

- **Domain फ़ंक्शन**: छोटे, नामित, साधारण (pointful) फ़ंक्शन जैसे `isPaid(order)` या `netTotalCents(order)`। point-free शैली इन्हें संयोजित करती है; इसके लिए इन्हें point-free लिखना ज़रूरी नहीं।
- **Combinators**: `filter`, `map`, `groupBy`, और `sumBy` जैसे generic curried सहायक जो पहले कॉन्फ़िगरेशन और अंत में डेटा लेते हैं।
- **संयोजन ऑपरेटर**: `flow` या `pipe`, जो एक-argument फ़ंक्शनों को एक फ़ंक्शन में जोड़ता है, [फ़ंक्शन कंपोज़िशन](../फ़ंक्शन-कंपोज़िशन/) का सार।
- **Pipeline**: संयोजित, argument-मुक्त परिभाषा जिसे आप नाम देते, export करते, टेस्ट करते, और पुनः उपयोग करते हैं।

अंगूठे का नियम: pipeline के स्तर पर point-free रहें, और चरणों के अंदर pointful जब भी एक नामित argument चरण को स्पष्ट बनाता है।

## संरचना

```mermaid
flowchart LR
    In["Order[]"] --> F1["filter(isSettledUsd)"]
    F1 --> F2["groupBy(tierOf)"]
    F2 --> F3["mapValues(sumBy(netTotalCents))"]
    F3 --> Out["totals per tier, in cents"]
    subgraph revenueByTier ["revenueByTier = flow(...)"]
        F1
        F2
        F3
    end
```

pipeline तीन चरणों से बना एक अकेला फ़ंक्शन मान है। डेटा बाएँ पर प्रवेश करता है और हर चरण से बहता है। `revenueByTier` की परिभाषा चरणों और उनके क्रम के नाम देती है, लेकिन डेटा का कभी नहीं। `groupBy(tierOf)` को `groupBy(channelOf)` से बदलना कुछ और छुए बिना growth टीम की रिपोर्ट देता है।

## उदाहरण

एक न्यूनतम, typed `flow` और मुट्ठी भर curried, डेटा-अंत combinators। वास्तविक projects में आप इन्हें fp-ts, Effect, Remeda, या Ramda जैसी एक library से import करेंगे।

```typescript
type Fn<A, B> = (a: A) => B;

export function flow<A, B>(ab: Fn<A, B>): Fn<A, B>;
export function flow<A, B, C>(ab: Fn<A, B>, bc: Fn<B, C>): Fn<A, C>;
export function flow<A, B, C, D>(ab: Fn<A, B>, bc: Fn<B, C>, cd: Fn<C, D>): Fn<A, D>;
export function flow<A, B, C, D, E>(ab: Fn<A, B>, bc: Fn<B, C>, cd: Fn<C, D>, de: Fn<D, E>): Fn<A, E>;
export function flow(...fns: Array<Fn<unknown, unknown>>): Fn<unknown, unknown> {
  return (input) => fns.reduce((value, fn) => fn(value), input);
}

export const filter = <T>(predicate: (t: T) => boolean) => (xs: readonly T[]): T[] => xs.filter(predicate);
export const map = <A, B>(f: (a: A) => B) => (xs: readonly A[]): B[] => xs.map(f);
export const sumBy = <T>(f: (t: T) => number) => (xs: readonly T[]): number => xs.reduce((sum, x) => sum + f(x), 0);

export const groupBy = <T, K extends string>(key: (t: T) => K) => (xs: readonly T[]): Partial<Record<K, T[]>> => {
  const groups: Partial<Record<K, T[]>> = {};
  for (const x of xs) (groups[key(x)] ??= []).push(x);
  return groups;
};

export const mapValues = <A, B>(f: (a: A) => B) => <K extends string>(record: Partial<Record<K, A>>): Partial<Record<K, B>> => {
  const out: Partial<Record<K, B>> = {};
  for (const k of Object.keys(record) as K[]) out[k] = f(record[k] as A);
  return out;
};

export const both = <T>(p: (t: T) => boolean, q: (t: T) => boolean) => (t: T): boolean => p(t) && q(t);
```

domain फ़ंक्शन साधारण, pointful, और व्यवसाय के लिए नामित हैं:

```typescript
type Tier = "free" | "pro" | "enterprise";
type Channel = "organic" | "paid-search" | "partner";

interface OrderLine { sku: string; quantity: number; unitPriceCents: number }
interface Order {
  id: string;
  status: "draft" | "paid" | "refunded";
  currency: "USD" | "EUR";
  discountCents: number;
  customer: { id: string; tier: Tier; channel: Channel };
  lines: readonly OrderLine[];
}

const isPaid = (order: Order) => order.status === "paid";
const isUsd = (order: Order) => order.currency === "USD";
const tierOf = (order: Order) => order.customer.tier;
const channelOf = (order: Order) => order.customer.channel;
const lineTotalCents = (line: OrderLine) => line.unitPriceCents * line.quantity;
const netTotalCents = (order: Order) => sumBy(lineTotalCents)(order.lines) - order.discountCents;
```

रिपोर्टें अब point-free pipelines हैं। हर एक इरादे की एक अकेली पंक्ति है, और साझा चरण एक बार परिभाषित हैं:

```typescript
const settledUsd = filter(both(isPaid, isUsd));

export const revenueByTier = flow(settledUsd, groupBy(tierOf), mapValues(sumBy(netTotalCents)));
export const revenueByChannel = flow(settledUsd, groupBy(channelOf), mapValues(sumBy(netTotalCents)));
export const settledOrderIds = flow(settledUsd, map((o: Order) => o.id));

const orders: Order[] = [
  { id: "o-1", status: "paid", currency: "USD", discountCents: 500, customer: { id: "c-1", tier: "pro", channel: "organic" }, lines: [{ sku: "PLAN-PRO", quantity: 1, unitPriceCents: 4_900 }] },
  { id: "o-2", status: "paid", currency: "USD", discountCents: 0, customer: { id: "c-2", tier: "enterprise", channel: "partner" }, lines: [{ sku: "SEAT", quantity: 20, unitPriceCents: 3_000 }] },
  { id: "o-3", status: "refunded", currency: "USD", discountCents: 0, customer: { id: "c-3", tier: "pro", channel: "paid-search" }, lines: [{ sku: "PLAN-PRO", quantity: 1, unitPriceCents: 4_900 }] },
];

console.log(revenueByTier(orders));    // { pro: 4400, enterprise: 60000 }
console.log(revenueByChannel(orders)); // { organic: 4400, partner: 60000 }
console.log(settledOrderIds(orders));  // ["o-1", "o-2"]
```

एक ऐसी जगह की तुलना करें जहाँ point-free शैली चोट पहुँचाती है। यह JavaScript क्लासिक point-free और ग़लत है:

```typescript
const quantities = ["10", "10", "10"].map(parseInt);
// [10, NaN, 2]: map passes (value, index), and parseInt reads index as the radix
const fixed = ["10", "10", "10"].map((s) => Number.parseInt(s, 10)); // [10, 10, 10]
```

callback को उसके लेखक की कल्पना से अधिक arguments मिले। जब एक फ़ंक्शन की arity या अतिरिक्त पैरामीटरों का अर्थ स्पष्ट न हो, तो point को नाम दें।

## कब उपयोग करें

- आप collections या streams को कई चरणों के ज़रिए रूपांतरित करते हैं, और चरण सुविधाओं में पुनः उपयोग होते हैं।
- आपके पास पहले से छोटे, अच्छी तरह नामित domain फ़ंक्शन हैं और आप उन्हें plumbing variables के बिना जोड़ना चाहते हैं।
- आप पुनः उपयोग योग्य pipelines परिभाषित करते हैं: validation श्रृंखलाएँ, डेटा-सफ़ाई चरण, रिपोर्ट builders, middleware stacks, RxJS operator श्रृंखलाएँ।
- आपकी टीम `pipe`/`flow` और curried, डेटा-अंत सहायकों के साथ सहज है, या आप एक ऐसी library उपयोग करते हैं जो उन्हें देती है।
- परिणामी परिभाषा domain क्रियाओं के एक वाक्य की तरह पढ़ती है।

## कब उपयोग न करें

- argument से छुटकारा पाने के लिए `flip`, `converge`, या संयोजनों के nested संयोजनों जैसे combinators चाहिए। अगर आपको यह देखने के लिए कड़ी मेहनत से सोचना पड़े कि डेटा कहाँ जाता है, तो आपके पाठकों को भी।
- फ़ंक्शन अपने argument को कई जगह उपयोग करता है (`order => order.total > limitFor(order.customer)`)। `order` को नाम देना किसी भी combinator चाल से स्पष्ट है।
- आप एक library या अंतर्निहित फ़ंक्शन पास करते हैं जिसके अतिरिक्त पैरामीटर आप नियंत्रित नहीं करते, जैसे `map(parseInt)` या methods जो `this` पर निर्भर करते हैं (`items.forEach(cart.add)` अपना receiver खो देता है)।
- type अनुमान टूट जाता है और आपको हर चरण को annotate करना होगा। एक पैरामीटर type वाला एक pointful arrow बनाए रखना आसान है।
- आपको चरण दर चरण debug करना है। मध्यवर्ती variables वाला pointful कोड निरीक्षण करने में आसान है; bug मिलने के बाद आप वापस बदल सकते हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| pipelines नामित domain चरणों की एक सूची की तरह पढ़ती हैं | चरम point-free कोड गूढ़ और असमीक्षणीय बनता है |
| छोटे, पुनः उपयोग योग्य, टेस्ट योग्य फ़ंक्शनों को प्रोत्साहित करती है | curried, डेटा-अंत सहायकों और उनसे परिचितता की ज़रूरत |
| कोई अर्थ न ले जाने वाले plumbing variables हटाती है | छिपे अतिरिक्त arguments (`parseInt`, `this`) सूक्ष्म bugs पैदा करते हैं |
| pipelines मान हैं जिन्हें नाम दिया, export किया, और संयोजित किया जा सकता है | stack traces और debuggers अनाम संयोजित फ़ंक्शन दिखाते हैं |
| समीकरणीय तर्क: बराबर को बराबर से बदलकर refactor करें | संयोजनों के ज़रिए generic type अनुमान विफल हो सकता है या ख़राब त्रुटियाँ दे सकता है |

केंद्रीय तनाव संक्षिप्तता और स्पष्टता के बीच है। नाम हटाना शोर हटाता है, लेकिन नाम दस्तावेज़ीकरण भी हैं। point-free शैली डेटा से एक स्तर ऊपर सबसे अच्छी है, नामित चरणों को pipelines में जोड़ते हुए, और एक स्तर नीचे सबसे बुरी, एक variable का उल्लेख करने से बचने के लिए एक अकेले expression को मरोड़ते हुए। Haskell समुदाय का एक सामान्य अंगूठे का नियम यहाँ भी लागू होता है: अगर point-free version pointful वाले से स्पष्ट रूप से सरल नहीं है, तो points रखें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **बाएँ-से-दाएँ संयोजन पसंद करें।** `flow(a, b, c)` निष्पादन क्रम में पढ़ता है; गणितीय `compose(c, b, a)` उल्टा पढ़ता है और नए लोगों को भ्रमित करता है।
- **सहायकों को डेटा-अंत डिज़ाइन करें।** पहले कॉन्फ़िगरेशन, अंत में डेटा, ताकि आंशिक अनुप्रयोग एक एक-argument चरण दे। [पार्शियल एप्लिकेशन](../पार्शियल-एप्लिकेशन/) और [करीइंग](../करीइंग/) देखें।
- **चरणों को शुद्ध रखें।** संयोजन केवल तब पूर्वानुमेय है जब हर चरण एक [प्योर फ़ंक्शन](../प्योर-फ़ंक्शन/) हो। एक pipeline के बीच में एक logging या संशोधित करने वाला चरण छूटना आसान है।
- **`flow` के लिए typed overloads उपयोग करें।** एक variadic, untyped `compose` सारी type जाँच खो देता है। libraries कई arities के लिए overloads भेजती हैं, जैसा उदाहरण चार तक करता है।
- **अज्ञात-arity फ़ंक्शनों को लपेटें।** अंतर्निहित या तृतीय-पक्ष फ़ंक्शनों को callbacks के रूप में पास करते समय, उन्हें एक एक-पैरामीटर arrow में लपेटें ताकि अतिरिक्त arguments लीक न हो सकें।
- **एक tap के साथ debug करें।** एक `tap(fn)` चरण जो log करता है और अपना इनपुट लौटाता है आपको एक pipeline को फिर से लिखे बिना निरीक्षण करने देता है।
- **उपकरण मदद कर सकते हैं और चोट भी।** Haskell का `pointfree` उपकरण expressions को यांत्रिक रूप से बदलता है; इसका आउटपुट एक उपयोगी जिज्ञासा और पठनीय कोड के लिए एक ख़राब मार्गदर्शक है।

## ज्ञात उपयोग

- हैस्केल कोड `.` संयोजन ऑपरेटर को व्यापक रूप से उपयोग करता है, और HaskellWiki point-free परंपराओं और `pointfree` उपकरण को दस्तावेज़ित करती है।
- यूनिक्स shell pipelines (`grep error app.log | sort | uniq -c`) point-free हैं: हर command एक stream को रूपांतरित करता है जिसका वह कभी नाम नहीं लेता।
- एपीएल और J tacit परिभाषाओं का समर्थन करते हैं, जिन्हें trains कहते हैं, जहाँ फ़ंक्शन arguments का संदर्भ दिए बिना संयोजित होते हैं।
- फ़ोर्थ और Factor जैसी concatenative भाषाएँ स्वभाव से point-free हैं, क्योंकि शब्द एक stack पर मानों का उपभोग और उत्पादन करते हैं।
- जावास्क्रिप्ट libraries Ramda, lodash/fp, fp-ts (`flow`, `pipe`), और operator फ़ंक्शनों के साथ RxJS का `pipe` इस शैली के लिए बने हैं।
- एफ़# `>>` संयोजन और `|>` pipe ऑपरेटर देता है।

## संबंधित पैटर्न

- [फ़ंक्शन कंपोज़िशन](../फ़ंक्शन-कंपोज़िशन/): तंत्र; point-free शैली फ़ंक्शनों को पूरी तरह संयोजन के ज़रिए परिभाषित करने की आदत है।
- [करीइंग](../करीइंग/): बहु-argument फ़ंक्शनों को एक-argument फ़ंक्शनों की श्रृंखलाओं में बदलता है, जिसकी संयोजन को ज़रूरत है।
- [पार्शियल एप्लिकेशन](../पार्शियल-एप्लिकेशन/): एक pipeline द्वारा उपयोग किए एक-argument चरण उत्पन्न करने के लिए कॉन्फ़िगरेशन arguments तय करता है।
- [हायर-ऑर्डर फ़ंक्शन](../हायर-ऑर्डर-फ़ंक्शन/): `filter` और `flow` जैसे combinators उच्च-क्रम फ़ंक्शन हैं।
- [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/): प्रक्रियाओं और सेवाओं में एक architectural शैली के रूप में वही विचार।
- [लूप को पाइपलाइन से बदलें](../लूप-को-पाइपलाइन-से-बदलें/): वह refactoring जो आमतौर पर पहले आती है; point-free शैली फिर pipeline को नाम देती और पुनः उपयोग करती है।
- [प्योर फ़ंक्शन](../प्योर-फ़ंक्शन/): संयोजन केवल शुद्ध चरणों के साथ सुरक्षित और पूर्वानुमेय है।
- [फ़्लुएंट इंटरफ़ेस](../फ़्लुएंट-इंटरफ़ेस/): object-oriented रिश्तेदार, फ़ंक्शनों को संयोजित करने के बजाय method कॉलों को जोड़ता हुआ।

## संदर्भ और आगे पढ़ने के लिए

- Wikipedia, “Tacit programming”। <https://en.wikipedia.org/wiki/Tacit_programming>
- HaskellWiki, “Pointfree”। <https://wiki.haskell.org/Pointfree>
- John Backus, “Can Programming Be Liberated from the von Neumann Style? A Functional Style and Its Algebra of Programs”, *Communications of the ACM*, 21(8), 1978। Turing Award व्याख्यान जिसने variables के बिना फ़ंक्शनों को संयोजित करके प्रोग्रामिंग का प्रस्ताव रखा। <https://doi.org/10.1145/359576.359579>
- Richard Bird और Oege de Moor, *Algebra of Programming*, Prentice Hall, 1997। programs के बारे में गणनात्मक, बड़े पैमाने पर point-free तर्क।
- Brian Lonsdorf, *Professor Frisby's Mostly Adequate Guide to Functional Programming*, अध्याय 5, “Coding by Composing”। <https://mostly-adequate.gitbook.io/mostly-adequate-guide/ch05>
- Michael Fogus, *Functional JavaScript*, O'Reilly Media, 2013।
- fp-ts दस्तावेज़ीकरण, “function.ts” module (`flow` और `pipe`)। <https://gcanti.github.io/fp-ts/modules/function.ts.html>
- Ramda दस्तावेज़ीकरण। <https://ramdajs.com/>
- Wikipedia, “Function composition (computer science)”। <https://en.wikipedia.org/wiki/Function_composition_(computer_science)>
