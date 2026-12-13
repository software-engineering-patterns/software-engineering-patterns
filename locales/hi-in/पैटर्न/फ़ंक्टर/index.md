---
title: फ़ंक्टर
slug: फ़ंक्टर
category: functional
kind: pattern
summary: एक type जो मानों को किसी संरचना या संदर्भ में लपेटता है और एक नियमबद्ध map ऑपरेशन देता है, ताकि आप उनके चारों ओर की संरचना को खोले या बिगाड़े बिना मानों को रूपांतरित कर सकें।
aliases:
  - फ़ंक्टर
  - मैप योग्य
  - Functor
  - Mappable
tags:
  - functional-programming
  - type-classes
  - category-theory
  - composition
related:
  - एप्लिकेटिव-फ़ंक्टर
  - मोनाड
  - ऑप्शन-टाइप
  - रिज़ल्ट-टाइप
  - हायर-ऑर्डर-फ़ंक्शन
  - फ़ंक्शन-कंपोज़िशन
  - प्योर-फ़ंक्शन
  - फ़ोल्ड
---
# फ़ंक्टर

## सारांश

एक फ़ंक्टर कोई भी type है जो मानों को किसी संरचना (एक सूची, एक वैकल्पिक मान, एक लंबित नेटवर्क प्रतिक्रिया, एक paginated पृष्ठ) के अंदर रखता है और एक `map` ऑपरेशन देता है जो उन मानों पर एक साधारण फ़ंक्शन लागू करता है जबकि संरचना को ठीक वैसा ही छोड़ता है जैसी वह थी। दो सरल नियम `map` को पूर्वानुमेय बनाते हैं: identity फ़ंक्शन को map करना कुछ नहीं बदलता, और दो फ़ंक्शनों को एक के बाद एक map करना उनके संयोजन को map करने के बराबर है। अगर आपने `Array.prototype.map` कॉल किया है, तो आप पहले से एक उपयोग कर चुके हैं।

## अन्य नाम

मैप योग्य (Mappable)। हैस्केल ऑपरेशन को `fmap` कहता है; Rust, Java, Scala, और JavaScript इसे `map` कहते हैं; JavaScript के लिए Fantasy Land विनिर्देश इंटरफ़ेस को Functor और method को `fantasy-land/map` कहता है।

## उद्देश्य

“एक मान के साथ क्या करना है” को “मान कहाँ रहता है” से अलग करें। आप `A` से `B` तक एक सादा फ़ंक्शन एक बार लिखते हैं, और हर फ़ंक्टर उसे अपनी दुनिया में उठाता है: `A` की एक सूची से `B` की एक सूची तक, एक शायद-`A` से एक शायद-`B` तक, एक loading-या-failed-या-loaded `A` से एक `B` रखने वाली उसी स्थिति तक।

## समस्या

एक back-office app की ऑर्डर screen की कल्पना करें। API अपने wire format में ऑर्डर records का एक पृष्ठ लौटाता है: snake_case keys, ISO strings के रूप में timestamps, integer cents के रूप में राशियाँ। screen को `Date` objects और formatted मुद्रा वाली view पंक्तियाँ चाहिए। उसके ऊपर, पृष्ठ एक remote-data स्थिति में लिपटा है, क्योंकि request निष्क्रिय, loading, विफल, या पूर्ण हो सकता है।

converter का पहला version ऐसा दिखता है:

```typescript
function toView(state: any) {
  if (state.status !== "success") return state;
  const rows = [];
  for (const dto of state.data.items) {
    rows.push({ id: dto.id, placedAt: new Date(dto.placed_at), total: formatMoney(dto) });
  }
  return { status: "success", data: { items: rows, cursor: state.data.cursor, total: state.data.total } };
}
```

वास्तविक व्यावसायिक तर्क, एक ऑर्डर record को एक पंक्ति में बदलना, एक पंक्ति है। बाक़ी सब plumbing है: स्थिति जाँचना, लूप करना, और `cursor` और `total` कॉपी करना याद रखते हुए पृष्ठ फिर से बनाना। अगली screen (invoices) को बीच में एक अलग एक-पंक्ति के साथ वही plumbing चाहिए, और उसके बाद वाली (refunds) को भी। कोई अंततः `cursor` कॉपी करना भूल जाएगा, और pagination चुपचाप केवल एक screen पर टूट जाएगा। plumbing वह जगह भी है जहाँ types खो जाते हैं, यही कारण है कि यह version `any` से typed है।

## संदर्भ और प्रभावी कारक

- **व्यावसायिक तर्क स्वाभाविक रूप से एकल मानों के बारे में है।** “इस ऑर्डर को format करें” को परवाह नहीं कि शून्य, एक, या पचास ऑर्डर हैं, या वे अभी आए हैं या नहीं।
- **डेटा लिपटा हुआ आता है।** collections, वैकल्पिक मान, async परिणाम, पृष्ठ, पेड़, और parse परिणाम सभी मानों को अतिरिक्त संरचना के अंदर रखते हैं।
- **wrapper के नियम संरक्षित होने चाहिए।** एक पृष्ठ को अपना cursor रखना होगा; एक विफल request को विफल रहना होगा; एक पेड़ को अपना आकार रखना होगा।
- **दोहराव भटकाव पैदा करता है।** हाथ से लिखा खोलें-रूपांतरित-करें-फिर-लपेटें कोड कॉपी होता है, और प्रतियाँ अलग होती हैं।
- **types को यात्रा से बचना चाहिए।** `OrderDto` से `OrderRow` तक एक रूपांतरण को `Page<OrderDto>` को casts के बिना `Page<OrderRow>` में बदलना चाहिए।
- **TypeScript में higher-kinded types नहीं हैं।** आप सीधे एक अकेला generic `Functor<F>` इंटरफ़ेस नहीं लिख सकते, इसलिए पैटर्न आमतौर पर एक परिपाटी के रूप में रहता है: हर container को अपना `map` मिलता है।

## समाधान

हर wrapper type को `map<A, B>(fa: F<A>, f: (a: A) => B): F<B>` signature वाला एक `map` फ़ंक्शन दें। फ़ंक्शन संरचना में पहुँचता है, उसके रखे हर मान (शून्य, एक, या कई) पर `f` लागू करता है, और परिणामों के चारों ओर वही संरचना फिर से बनाता है। यह कभी नहीं जाँचता कि `f` क्या करता है और कभी मानों के आधार पर संरचना नहीं बदलता।

नाम [category theory](https://en.wikipedia.org/wiki/Category_theory) से आता है, जहाँ एक [functor](https://en.wikipedia.org/wiki/Functor) identity और संयोजन को संरक्षित करते हुए categories के बीच objects और arrows दोनों को मैप करता है। programming में दो नियम हैं:

1. **Identity।** `map(fa, x => x)` `fa` के बराबर है।
2. **संयोजन।** `map(fa, x => g(f(x)))` `map(map(fa, f), g)` के बराबर है।

नियम वह हैं जो पैटर्न को सजावटी के बजाय उपयोगी बनाते हैं। identity कहता है कि `map` अपने स्वयं के बदलाव चुपके से नहीं डाल सकता, जैसे items गिराना या एक cursor रीसेट करना। संयोजन कहता है कि आप परिणाम बदले बिना दो passes को एक में मिला सकते हैं, या एक को दो में बाँट सकते हैं, जो आपको pipelines को आत्मविश्वास से refactor करने देता है।

प्रतिभागी हैं:

- **फ़ंक्टर type** `F<A>`: संरचना या संदर्भ, जैसे `Array<A>`, `Page<A>`, या `RemoteData<E, A>`।
- **`map`**: वह ऑपरेशन जो एक फ़ंक्शन को संरचना में उठाता है।
- **map किया फ़ंक्शन** `f: A => B`: सादा कोड जो `F` के बारे में कुछ नहीं जानता। व्यवहार में नियमों के सत्य होने के लिए इसे एक [प्योर फ़ंक्शन](../प्योर-फ़ंक्शन/) होना चाहिए।

फ़ंक्टर संयोजित होते हैं। अगर `Page` एक फ़ंक्टर है और `RemoteData` एक फ़ंक्टर है, तो `RemoteData<E, Page<A>>` भी एक फ़ंक्टर है: आप बाहरी को एक ऐसे फ़ंक्शन से map करते हैं जो आंतरिक को map करता है। यही तरीक़ा है जिससे ऑर्डर screen एक पंक्ति में सिमट जाएगी।

## संरचना

```mermaid
flowchart LR
    A["A: OrderDto"] -- "f" --> B["B: OrderRow"]
    FA["F of A: Page of OrderDto"] -- "map(f)" --> FB["F of B: Page of OrderRow"]
    A -. "held inside" .-> FA
    B -. "held inside" .-> FB
```

ऊपरी पंक्ति साधारण कोड है: एक मान से एक मान तक एक फ़ंक्शन। निचली पंक्ति वही फ़ंक्शन है जब `map` ने उसे संरचना `F` में उठा दिया। बिंदीदार तीर दिखाते हैं कि हर `F` बस अपने ऊपर के type के मान रखता है। वर्ग “commute” करता है: एक DTO को बदलना और फिर उसे लपेटना वही उत्तर देता है जो उसे लपेटना और फिर map करना, जो चित्र रूप में संयोजन नियम है।

## उदाहरण

समस्या के दो wrappers से शुरू करें। हर एक को एक छोटा, typed `map` मिलता है।

```typescript
type RemoteData<E, A> =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "failure"; error: E }
  | { status: "success"; data: A };

const mapRemote = <E, A, B>(rd: RemoteData<E, A>, f: (a: A) => B): RemoteData<E, B> =>
  rd.status === "success" ? { status: "success", data: f(rd.data) } : rd;

interface Page<A> {
  readonly items: readonly A[];
  readonly cursor: string | null;
  readonly totalCount: number;
}

const mapPage = <A, B>(page: Page<A>, f: (a: A) => B): Page<B> => ({
  ...page,
  items: page.items.map(f),
});
```

domain कोड अब एक ऑर्डर के बारे में एक सादा फ़ंक्शन है:

```typescript
interface OrderDto {
  id: string;
  placed_at: string;
  total_cents: number;
  currency: string;
}

interface OrderRow {
  id: string;
  placedAt: Date;
  total: string;
}

const toRow = (dto: OrderDto): OrderRow => ({
  id: dto.id,
  placedAt: new Date(dto.placed_at),
  total: new Intl.NumberFormat("en-US", { style: "currency", currency: dto.currency }).format(
    dto.total_cents / 100,
  ),
});
```

और screen दो फ़ंक्टरों को domain फ़ंक्शन के साथ संयोजित करती है। कोई status जाँच नहीं, कोई loops नहीं, `cursor` की कोई प्रतिलिपि नहीं:

```typescript
const ordersState: RemoteData<Error, Page<OrderDto>> = {
  status: "success",
  data: {
    items: [
      { id: "ord_1042", placed_at: "2026-03-02T14:05:00Z", total_cents: 12_950, currency: "USD" },
      { id: "ord_1043", placed_at: "2026-03-02T15:40:00Z", total_cents: 4_200, currency: "USD" },
    ],
    cursor: "eyJpZCI6Im9yZF8xMDQzIn0",
    totalCount: 318,
  },
};

const view: RemoteData<Error, Page<OrderRow>> = mapRemote(ordersState, (page) => mapPage(page, toRow));
// view.status === "success", rows formatted, cursor and totalCount untouched.
// If ordersState were "loading" or "failure", view would be the same state, retyped.
```

invoices और refunds screens अपने एक-पंक्ति converters के साथ `mapRemote` और `mapPage` का पुनः उपयोग करती हैं। क्योंकि हर `map` एक बार लिखा जाता है, समस्या का cursor bug केवल एक जगह मौजूद हो सकता है, और नीचे के tests उसे पकड़ेंगे।

नियमों को साधारण assertions के साथ टेस्ट करना सस्ता है, और वे सबसे अच्छा regression टेस्ट हैं जो एक `map` के पास हो सकता है:

```typescript
import assert from "node:assert/strict";

const samplePage: Page<OrderDto> = ordersState.status === "success" ? ordersState.data : { items: [], cursor: null, totalCount: 0 };
const cents = (dto: OrderDto) => dto.total_cents;
const withTax = (amount: number) => Math.round(amount * 1.08);

// Identity: mapping x => x changes nothing, including cursor and totalCount.
assert.deepEqual(mapPage(samplePage, (x) => x), samplePage);

// Composition: one pass with the composed function equals two passes.
assert.deepEqual(
  mapPage(samplePage, (dto) => withTax(cents(dto))),
  mapPage(mapPage(samplePage, cents), withTax),
);
```

## कब उपयोग करें

- आपके पास एक wrapper type (पृष्ठ, पेड़, वैकल्पिक मान, परिणाम, remote-data स्थिति, इवेंट लिफ़ाफ़ा) है और कोड उसे बार-बार खोलता है, सामग्री बदलता है, और फिर से लपेटता है।
- आप चाहते हैं कि एकल मानों पर काम करने वाले domain फ़ंक्शन collections, async परिणामों, और वैकल्पिक मानों पर अपरिवर्तित काम करें।
- आप एक library type डिज़ाइन कर रहे हैं और चाहते हैं कि कॉलर उसके आंतरिकों पर निर्भर हुए बिना उसकी सामग्री रूपांतरित करें।
- आप एक डेटा pipeline को refactor करना चाहते हैं (passes मिलाना या बाँटना) और आपको गारंटी चाहिए कि परिणाम नहीं बदलेगा।
- आप [एप्लिकेटिव फ़ंक्टर](../एप्लिकेटिव-फ़ंक्टर/) या [मोनाड](../मोनाड/) की ओर बढ़ रहे हैं; दोनों को पहले एक नियमबद्ध `map` चाहिए।

## कब उपयोग न करें

- रूपांतरण को संरचना स्वयं बदलनी होगी, उदाहरण के लिए रद्द ऑर्डर छानना या तारीख़ से क्रमबद्ध करना। वह `map` नहीं है; `filter`, एक sort, या एक [फ़ोल्ड](../फ़ोल्ड/) उपयोग करें।
- जो फ़ंक्शन आप लागू करना चाहते हैं वह एक और लिपटा मान (एक optional, एक result, एक promise) लौटाता है। map करना nested `F<F<B>>` उत्पन्न करता है; आपको [मोनाड](../मोनाड/) से `flatMap` चाहिए।
- आपको दो स्वतंत्र लिपटे मान संयोजित करने हैं, जैसे एक मान्य email और एक मान्य पता। सादा `map` केवल एक संभालता है; [एप्लिकेटिव फ़ंक्टर](../एप्लिकेटिव-फ़ंक्टर/) की ओर बढ़ें।
- map किए फ़ंक्शन के ऐसे दुष्प्रभाव हैं जिन्हें एक सटीक संख्या में या एक सटीक क्रम में चलना होगा। फ़ंक्टर नियम कार्यान्वयनों को कॉलों को मिलाने, छोड़ने, या टालने देते हैं (lazy collections करते हैं), इसलिए `map` के अंदर प्रभाव एक जाल हैं।
- टीम को शब्दावली से कुछ नहीं मिलता। एक जगह, एक array पर एक स्थानीय `for` लूप को category theory के नाम पर एक abstraction की ज़रूरत नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| domain तर्क एकल मानों पर सादे फ़ंक्शनों तक सिकुड़ता है | हर container को अपना `map` चाहिए; TypeScript encoding तरकीबों के बिना एक साथ सभी फ़ंक्टरों पर abstract नहीं कर सकता |
| संरचना-संरक्षक नियम प्रति type ठीक एक जगह रहते हैं | नियम परिपाटियाँ हैं; compiler उन्हें नहीं जाँचता |
| संयोजन नियम pipelines के सुरक्षित मिलान और refactoring की अनुमति देता है | nested फ़ंक्टर nested `map` कॉलों की ओर ले जाते हैं जिन्हें कुछ पाठक घना पाते हैं |
| types आगे बहते हैं: `Page<OrderDto>` casts के बिना `Page<OrderRow>` बनता है | map किए फ़ंक्शनों के अंदर प्रभाव उस तर्क को तोड़ते हैं जो नियम आपको देते हैं |
| arrays, optionals, results, और async मानों में साझा शब्दावली | अमूर्त नाम उन लोगों को डरा सकता है जो पहले से रोज़ `.map` उपयोग करते हैं |

केंद्रीय तनाव सामान्यता और प्रत्यक्षता के बीच है। एक `map` हर wrapper को कुछ ऐसा बनाता है जिसे आप एकसमान रूप से बरत सकते हैं, और नियम उस एकरूपता को भरोसेमंद बनाते हैं। लागत अप्रत्यक्षता का एक और स्तर है और, TypeScript में, कुछ दोहराव, क्योंकि भाषा “`map` वाला कोई भी `F`” एक अकेले इंटरफ़ेस के रूप में व्यक्त नहीं कर सकती। व्यवहार में सौदा आपके स्वामित्व वाले types के लिए `map` के पक्ष में एकतरफ़ा है: इसे एक बार लिखें, दो नियम टेस्ट करें, और बाक़ी codebase सरल हो जाता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **`map` को पूर्ण और संरचना-अंधा रखें।** इसे मानों पर शाखा नहीं करनी चाहिए, तत्व नहीं गिराने चाहिए, या metadata नहीं छूना चाहिए। अगर करता है, तो यह एक अलग ऑपरेशन है और एक अलग नाम का हक़दार है।
- **promises लगभग फ़ंक्टर हैं।** `Promise.prototype.then` map करता है, लेकिन यह किसी भी लौटाए thenable को सपाट भी करता है, इसलिए एक promise लौटाने वाले फ़ंक्शन के साथ `then` `flatMap` की तरह व्यवहार करता है। यह ऐसे फ़ंक्शनों के लिए संयोजन नियम तोड़ता है, यही कारण है कि Fantasy Land समुदाय native promises को नियमबद्ध नहीं मानता। `then` को `map` के रूप में केवल सादे मान लौटाने वाले फ़ंक्शनों के साथ उपयोग करें।
- **higher-kinded encodings मौजूद हैं।** fp-ts और Effect जैसी libraries type-स्तरीय registries के साथ [higher-kinded types](https://en.wikipedia.org/wiki/Higher-kinded_type) का अनुकरण करती हैं ताकि एक `Functor` इंटरफ़ेस कई containers का वर्णन कर सके। वे काम करती हैं, भारी types और त्रुटि संदेशों की क़ीमत पर। अधिकांश application कोड के लिए, प्रति type एक `map` पर्याप्त है।
- **बहु-parameter types का ध्यान रखें।** `RemoteData<E, A>` या `Result<E, A>` के लिए, `map` परिपाटी से अंतिम parameter को लक्षित करता है। एक अलग `mapError` (कभी-कभी `mapLeft` कहा जाता है) दूसरे पक्ष को संभालता है, और दोनों होना type को एक bifunctor बनाता है।
- **contravariant चचेरे भाई।** कुछ types मान उत्पन्न करने के बजाय उनका उपभोग करते हैं, जैसे comparators और validators। वे `map` नहीं, `contramap` (इनपुट अनुकूलित करें) का समर्थन करते हैं। `contramap(order => order.totalCents)` द्वारा एक `Comparator<number>` से बनाया एक `Comparator<Order>` उल्टा पैटर्न है।
- **गुणों के साथ नियम टेस्ट करें।** fast-check जैसे property-आधारित testing उपकरण यादृच्छिक पृष्ठ और फ़ंक्शन उत्पन्न कर सकते हैं और हज़ारों मामलों में identity और संयोजन जाँच सकते हैं।

## ज्ञात उपयोग

- जावास्क्रिप्ट का `Array.prototype.map`, व्यवहार में सबसे व्यापक रूप से उपयोग किया जाने वाला फ़ंक्टर ऑपरेशन।
- हैस्केल का `base` library में `Functor` [type class](https://en.wikipedia.org/wiki/Type_class), `fmap` और `<$>` ऑपरेटर के साथ।
- रस्ट के `Option::map`, `Result::map`, और `Iterator::map`।
- जावा के `Optional.map` और `Stream.map`।
- स्काला के मानक collections, साथ में Cats library में `Functor` type class।
- फ़ैंटेसी लैंड और Static Land विनिर्देश, जो JavaScript libraries के लिए एक Functor इंटरफ़ेस परिभाषित करते हैं; fp-ts अपने डेटा types के लिए `Functor` instances देता है।

## संबंधित पैटर्न

- [एप्लिकेटिव फ़ंक्टर](../एप्लिकेटिव-फ़ंक्टर/): कई स्वतंत्र लिपटे मानों को संयोजित करने की क्षमता जोड़ता है; हर applicative एक फ़ंक्टर है।
- [मोनाड](../मोनाड/): उन चरणों को क्रमबद्ध करने के लिए `flatMap` जोड़ता है जहाँ हर चरण एक लिपटा मान लौटाता है; हर monad एक फ़ंक्टर है।
- [ऑप्शन टाइप](../ऑप्शन-टाइप/): “शायद एक मान” पर एक फ़ंक्टर; मान अनुपस्थित होने पर `map` फ़ंक्शन छोड़ देता है।
- [रिज़ल्ट टाइप](../रिज़ल्ट-टाइप/): “एक मान या एक त्रुटि” पर एक फ़ंक्टर; `map` सफलता को रूपांतरित करता है और त्रुटियों को आगे जाने देता है।
- [हायर-ऑर्डर फ़ंक्शन](../हायर-ऑर्डर-फ़ंक्शन/): `map` एक उच्च-क्रम फ़ंक्शन है, और फ़ंक्टर पैटर्न वह है जो इसे संरचनाओं में पुनः उपयोग योग्य बनाता है।
- [फ़ंक्शन कंपोज़िशन](../फ़ंक्शन-कंपोज़िशन/): संयोजन नियम `map` को सीधे सादे फ़ंक्शनों के संयोजन से जोड़ता है।
- [प्योर फ़ंक्शन](../प्योर-फ़ंक्शन/): नियम व्यवहार में केवल तब सत्य होते हैं जब map किए फ़ंक्शन शुद्ध हों।
- [फ़ोल्ड](../फ़ोल्ड/): जब आपको संरचना को संरक्षित करने के बजाय एक सारांश में समेटना हो।

## संदर्भ और आगे पढ़ने के लिए

- Philip Wadler, “Theorems for free!”, *Proceedings of the Fourth International Conference on Functional Programming Languages and Computer Architecture* (FPCA), ACM, 1989। दिखाता है कि एक polymorphic type कैसे सीमित करता है कि एक फ़ंक्शन क्या कर सकता है, इसमें यह भी कि उसे `map` के साथ कैसे commute करना होगा।
- Philip Wadler, “Comprehending Monads”, *Mathematical Structures in Computer Science*, 2(4), 1992। list comprehensions और monads के पीछे की संरचना के हिस्से के रूप में `map` पेश करता है।
- Brent Yorgey, “The Typeclassopedia”, *The Monad.Reader*, अंक 13, 2009। Functor, Applicative, Monad, और Monoid का मानक दौरा। <https://wiki.haskell.org/Typeclassopedia>
- Saunders Mac Lane, *Categories for the Working Mathematician*, दूसरा संस्करण, Springer, 1998। शब्द का गणितीय स्रोत।
- Bartosz Milewski, *Category Theory for Programmers*, 2019। फ़ंक्टरों और उनके नियमों का एक programmer-उन्मुख विवेचन।
- Haskell `base` library दस्तावेज़ीकरण, “Data.Functor”। <https://hackage.haskell.org/package/base/docs/Data-Functor.html>
- Fantasy Land Specification। <https://github.com/fantasyland/fantasy-land>
- fp-ts दस्तावेज़ीकरण। <https://gcanti.github.io/fp-ts/>
- Wikipedia, “Functor (functional programming)”। <https://en.wikipedia.org/wiki/Functor_(functional_programming)>
