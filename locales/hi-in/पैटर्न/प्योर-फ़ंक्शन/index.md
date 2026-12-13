---
title: प्योर फ़ंक्शन
slug: प्योर-फ़ंक्शन
category: functional
kind: pattern
summary: एक फ़ंक्शन जिसका परिणाम केवल उसके arguments पर निर्भर करता है और जो अपने बाहर कुछ नहीं बदलता, ताकि एक ही इनपुट हमेशा एक ही आउटपुट दे।
aliases:
  - शुद्ध फ़ंक्शन
  - प्योर फ़ंक्शन
  - दुष्प्रभाव-मुक्त फ़ंक्शन
  - गणना
  - Pure Function
  - Side-effect-free function
  - Calculation
tags:
  - functional-programming
  - referential-transparency
  - testability
  - side-effects
related:
  - फ़ंक्शनल-कोर-इम्पेरेटिव-शेल
  - अपरिवर्तनीय-ऑब्जेक्ट
  - मेमोइज़ेशन
  - हायर-ऑर्डर-फ़ंक्शन
  - फ़ंक्शन-कंपोज़िशन
  - रिड्यूसर
  - कमांड-क्वेरी-पृथक्करण
  - परिवर्तनशील-डेटा
---
# प्योर फ़ंक्शन

## सारांश

एक शुद्ध फ़ंक्शन अपना परिणाम अपने arguments से और किसी और चीज़ से नहीं गणना करता है, और ऐसा करते हुए दुनिया पर उसका कोई अवलोकनीय प्रभाव नहीं होता: साझा स्थिति में कोई writes नहीं, कोई I/O नहीं, उसके इनपुट का कोई संशोधन नहीं। इसे एक ही arguments के साथ दो बार कॉल करें और आपको दो बार एक ही उत्तर मिलता है। वह एकल गारंटी फ़ंक्शन को टेस्ट करने में तुच्छ, cache करने में सुरक्षित, समानांतर में चलाने में सुरक्षित, और अलगाव में तर्क करने में आसान बनाती है।

## अन्य नाम

दुष्प्रभाव-मुक्त फ़ंक्शन (side-effect-free function)। एरिक नॉर्मंड की *Grokking Simplicity* शुद्ध फ़ंक्शनों को “गणनाएँ” (calculations) कहती है, “क्रियाओं” (actions; वह कोड जिसका परिणाम इस पर निर्भर करता है कि वह कब या कितनी बार चलता है) और सादे “डेटा” के विपरीत।

## उद्देश्य

program के उस हिस्से को जो तय करता है कि क्या होना चाहिए उस हिस्से से अलग करें जो उसे करवाता है, ताकि तय करने वाले हिस्से को एक डेटाबेस, एक घड़ी, एक नेटवर्क, या कॉलों के एक विशेष क्रम के बिना समझा, टेस्ट, और पुनः उपयोग किया जा सके।

## समस्या

एक subscription व्यवसाय के लिए एक ऑर्डर का मूल्य निर्धारित करने वाले एक फ़ंक्शन पर विचार करें। यह हानिरहित दिखता है:

```typescript
async function priceOrder(order: Order): Promise<number> {
  const customer = await db.customers.find(order.customerId);
  let total = 0;
  for (const line of order.lines) {
    if (new Date().getMonth() === 11) line.unitPriceCents *= 0.9; // December sale
    total += line.unitPriceCents * line.quantity;
  }
  if (customer.loyaltyTier === "gold") total *= 0.95;
  metrics.increment("orders.priced");
  order.totalCents = Math.round(total);
  return order.totalCents;
}
```

व्यावसायिक नियम (एक दिसंबर छूट, फिर एक वफ़ादारी छूट) लगभग आठ पंक्तियाँ है। बाक़ी सब उलझाव है। परिणाम डेटाबेस, सिस्टम घड़ी, और कॉलर ने `order.lines` में जो कुछ छोड़ा उस पर निर्भर करता है। यह ऑर्डर की पंक्ति क़ीमतों को संशोधित करता है, इसलिए दिसंबर में इसे दो बार कॉल करना दो बार छूट देता है। यह एक metric बढ़ाता है, इसलिए एक पुनः प्रयास आपके dashboards को फुलाता है। दिसंबर नियम को टेस्ट करने के लिए आपको एक डेटाबेस fixture, तारीख़ नक़ली बनाने का एक तरीक़ा, और एक metrics stub चाहिए, और टेस्ट अभी भी उस क्षण टूटता है जब कोई ऑर्डर object का पुनः उपयोग करता है।

जब एक bug रिपोर्ट कहती है “gold ग्राहकों से 31 तारीख़ को अधिक शुल्क लिया गया”, तो आप फ़ंक्शन पढ़कर उत्तर नहीं दे सकते। आपको उस समय की दुनिया की स्थिति को फिर से बनाना होगा।

## संदर्भ और प्रभावी कारक

- **programs के प्रभाव होने चाहिए।** एक सिस्टम जो कुछ नहीं पढ़ता और कुछ नहीं लिखता बेकार है। लक्ष्य प्रभावों को रखना है, उन्हें समाप्त करना नहीं।
- **व्यावसायिक नियम सबसे अधिक बदलते हैं।** मूल्य निर्धारण, पात्रता, और scheduling लॉजिक वह जगह है जहाँ अधिकांश संपादन और अधिकांश bugs आते हैं, इसलिए उस कोड को टेस्ट करने में आसान होने से सबसे अधिक लाभ होता है।
- **छिपे इनपुट तर्क को हराते हैं।** एक फ़ंक्शन जो घड़ी, एक global, या एक singleton पढ़ता है उसके इनपुट उसके signature के स्वीकार से अधिक हैं।
- **छिपे आउटपुट पुनः उपयोग को हराते हैं।** एक फ़ंक्शन जो अपने arguments को संशोधित करता है या एक log में लिखता है उसे परिणामों के बिना अटकलबाज़ी से, दो बार, या समानांतर में कॉल नहीं किया जा सकता।
- **समवर्तिता साझा स्थिति की लागत को गुणा करती है।** कुछ भी साझा न छूने वाले कोड को locks की ज़रूरत नहीं।
- **प्रतिलिपि की एक क़ीमत है।** संशोधन से बचने का मतलब नए मान बनाना है, जिसकी लागत आवंटन है और, गर्म loops में, मापने योग्य समय।

## समाधान

निर्णय लॉजिक को ऐसे फ़ंक्शनों के रूप में लिखें जो दो नियम पूरे करते हैं:

1. **नियतात्मकता।** return मान केवल arguments पर निर्भर करता है। globals, परिवर्तनशील module स्थिति, घड़ी, यादृच्छिक संख्या जनरेटर, environment variables, या I/O का कोई पढ़ना नहीं।
2. **कोई दुष्प्रभाव नहीं।** फ़ंक्शन अपने स्थानीय चरों के बाहर कुछ भी अवलोकनीय नहीं बदलता: यह अपने arguments को संशोधित नहीं करता, files नहीं लिखता, requests नहीं भेजता, log नहीं करता, या छिपी स्थिति पर निर्भर exceptions नहीं फेंकता।

दोनों नियम पूरे करने वाला एक फ़ंक्शन [referentially transparent](https://en.wikipedia.org/wiki/Referential_transparency) है: आप किसी भी कॉल को program का अर्थ बदले बिना उसके परिणाम से बदल सकते हैं। वह गुण वह है जो आपको इसे cache करने ([मेमोइज़ेशन](../मेमोइज़ेशन/)), पुनर्क्रमित करने, दूसरे thread पर चलाने, या एक ऐसे कॉल को हटाने देता है जिसका परिणाम अप्रयुक्त है।

प्रतिभागी हैं:

- **शुद्ध केंद्र फ़ंक्शन**: गणनाएँ, जो उन्हें चाहिए वह सब arguments के रूप में प्राप्त करती हैं और नए मान लौटाती हैं।
- **मानों के रूप में इनपुट**: अंदर पास किया डेटा, आदर्श रूप से अपरिवर्तनीय ([अपरिवर्तनीय ऑब्जेक्ट](../अपरिवर्तनीय-ऑब्जेक्ट/) देखें), उन चीज़ों सहित जो पहले छिपी थीं, जैसे “अभी” या एक यादृच्छिक seed।
- **अशुद्ध खोल**: पतला बाहरी कोड जो इनपुट एकत्र करता है (queries, घड़ी reads, requests), शुद्ध केंद्र को कॉल करता है, और परिणामी प्रभाव करता है। गैरी बर्नहार्ट ने इस व्यवस्था का नाम [फ़ंक्शनल कोर, इम्पेरेटिव शेल](../फ़ंक्शनल-कोर-इम्पेरेटिव-शेल/) रखा।

शुद्धता इसका गुण है कि एक कॉलर क्या देख सकता है। एक फ़ंक्शन आंतरिक रूप से एक स्थानीय परिवर्तनशील array या एक `for` लूप उपयोग कर सकता है और फिर भी शुद्ध हो सकता है, जब तक बाहर का कुछ बता न सके।

## संरचना

```mermaid
flowchart LR
    subgraph Shell["Impure shell"]
        A[Load customer and order] --> B[Read clock]
        E[Save priced order] --> F[Emit metric]
    end
    subgraph Core["Pure core"]
        C["priceOrder(order, customer, now)"]
    end
    B --> C
    A --> C
    C -- "PricedOrder (new value)" --> E
```

खोल सारा पढ़ना पहले करता है, शुद्ध फ़ंक्शन को सादे मान सौंपता है, एक नया मान वापस प्राप्त करता है, और फिर सारा लिखना करता है। केंद्र में आने वाले तीर गणना को चाहिए हर इनपुट ले जाते हैं, समय सहित। केंद्र के अंदर कुछ भी अपने return मान के सिवाय बाहर की ओर इशारा नहीं करता।

## उदाहरण

मूल्य निर्धारण नियम छोटे शुद्ध फ़ंक्शनों का एक समूह बनते हैं जो `new Date()` कॉल करने के बजाय एक `now` argument लेते हैं और इनपुट को संशोधित करने के बजाय एक नया मूल्य-निर्धारित ऑर्डर लौटाते हैं।

```typescript
type LoyaltyTier = "none" | "silver" | "gold";

interface OrderLine {
  readonly sku: string;
  readonly quantity: number;
  readonly unitPriceCents: number;
}

interface Order {
  readonly id: string;
  readonly customerId: string;
  readonly lines: readonly OrderLine[];
}

interface Customer {
  readonly id: string;
  readonly loyaltyTier: LoyaltyTier;
}

interface PricedLine extends OrderLine {
  readonly discountedUnitCents: number;
  readonly lineTotalCents: number;
}

interface PricedOrder {
  readonly orderId: string;
  readonly lines: readonly PricedLine[];
  readonly subtotalCents: number;
  readonly loyaltyDiscountCents: number;
  readonly totalCents: number;
}

const LOYALTY_RATE: Readonly<Record<LoyaltyTier, number>> = { none: 0, silver: 0.02, gold: 0.05 };

export function seasonalRate(now: Date): number {
  return now.getUTCMonth() === 11 ? 0.1 : 0;
}

export function priceLine(line: OrderLine, seasonal: number): PricedLine {
  const discountedUnitCents = Math.round(line.unitPriceCents * (1 - seasonal));
  return { ...line, discountedUnitCents, lineTotalCents: discountedUnitCents * line.quantity };
}

export function priceOrder(order: Order, customer: Customer, now: Date): PricedOrder {
  const seasonal = seasonalRate(now);
  const lines = order.lines.map((line) => priceLine(line, seasonal));
  const subtotalCents = lines.reduce((sum, l) => sum + l.lineTotalCents, 0);
  const loyaltyDiscountCents = Math.round(subtotalCents * LOYALTY_RATE[customer.loyaltyTier]);
  return {
    orderId: order.id,
    lines,
    subtotalCents,
    loyaltyDiscountCents,
    totalCents: subtotalCents - loyaltyDiscountCents,
  };
}
```

`LOYALTY_RATE` एक module-स्तरीय स्थिरांक है, जो ठीक है: शुद्धता उस स्थिति पर निर्भर होने से मना करती है जो बदल सकती है, निश्चित मानों पर नहीं। खोल हर प्रभाव का स्वामी है और उन्हें एक स्पष्ट क्रम में चलाता है:

```typescript
interface Deps {
  loadOrder(id: string): Promise<Order>;
  loadCustomer(id: string): Promise<Customer>;
  savePricing(priced: PricedOrder): Promise<void>;
  clock(): Date;
  metrics: { increment(name: string): void };
}

export async function handlePriceOrder(orderId: string, deps: Deps): Promise<PricedOrder> {
  const order = await deps.loadOrder(orderId);
  const customer = await deps.loadCustomer(order.customerId);
  const priced = priceOrder(order, customer, deps.clock()); // the only line with business rules
  await deps.savePricing(priced);
  deps.metrics.increment("orders.priced");
  return priced;
}
```

नियमों को टेस्ट करने के लिए अब कोई fixtures, नक़ली, या async कोड नहीं चाहिए। इनपुट और अपेक्षित आउटपुट की एक तालिका पूरा टेस्ट है:

```typescript
import assert from "node:assert/strict";

const order: Order = {
  id: "ord-1001",
  customerId: "cus-7",
  lines: [
    { sku: "TEA-OOLONG", quantity: 2, unitPriceCents: 1_250 },
    { sku: "MUG-STONE", quantity: 1, unitPriceCents: 1_800 },
  ],
};
const gold: Customer = { id: "cus-7", loyaltyTier: "gold" };

const december = priceOrder(order, gold, new Date("2026-12-31T23:00:00Z"));
assert.equal(december.subtotalCents, 3_870); // 1125*2 + 1620
assert.equal(december.loyaltyDiscountCents, 194);
assert.equal(december.totalCents, 3_676);

const june = priceOrder(order, gold, new Date("2026-06-15T12:00:00Z"));
assert.equal(june.totalCents, 4_085);

// Calling it again changes nothing: same inputs, same output, input untouched.
assert.deepEqual(priceOrder(order, gold, new Date("2026-06-15T12:00:00Z")), june);
assert.equal(order.lines[0].unitPriceCents, 1_250);
```

“31 तारीख़ को अधिक शुल्क” bug रिपोर्ट अब एक-पंक्ति टेस्ट है: ग्राहक, ऑर्डर, और log से timestamp पास करें। यह भी ध्यान दें कि टेस्ट एक वास्तविक प्रश्न उजागर करता है जिसे पुराने कोड ने छिपाया: क्या दिसंबर जाँच को UTC या ग्राहक का time zone उपयोग करना चाहिए? क्योंकि `now` एक स्पष्ट argument है, निर्णय `new Date()` के एक कॉल में दबे होने के बजाय signature में दृश्यमान है।

## कब उपयोग करें

- व्यावसायिक नियम: मूल्य निर्धारण, कर, छूट, पात्रता, scheduling, routing, सत्यापन, और अनुमति जाँच।
- डेटा रूपांतरण: API payloads को domain objects में मैप करना, formatting, parsing, एकत्रीकरण, और रिपोर्ट निर्माण।
- स्थिति संक्रमण, जैसे एक [रिड्यूसर](../रिड्यूसर/) जो वर्तमान स्थिति और एक इवेंट से अगली application स्थिति की गणना करता है।
- कुछ भी जिसे आप cache, पुनः प्रयास, अटकलबाज़ी से चलाना, या समानांतर में चलाना चाहते हैं।
- कोड जिसे टेस्ट करना कठिन है क्योंकि वह घड़ी, यादृच्छिक संख्याएँ, या कॉन्फ़िगरेशन पढ़ता है; इसके बजाय उन्हें अंदर पास करें।
- उन libraries में UI rendering जो शुद्धता मानती हैं, जैसे React components, जिन्हें React का दस्तावेज़ीकरण शुद्ध रखने को कहता है।

## कब उपयोग न करें

- काम स्वयं प्रभाव है: एक डेटाबेस में लिखना, एक email भेजना, एक संदेश प्रकाशित करना। ऐसे कोड को छद्म-शुद्धता में लपेटना केवल प्रभाव को कहीं और देखने में कठिन जगह ले जाता है। इसे खोल में रखें, छोटा और स्पष्ट।
- बड़े डेटा पर गर्म loops जहाँ हर चरण पर नए arrays या objects आवंटित करना run समय पर हावी है और profiling इसे साबित करती है। एक फ़ंक्शन के अंदर स्थानीय, सीमित संशोधन जो अपनी सीमा पर शुद्ध रहता है आमतौर पर सही समझौता है।
- बिना निर्णयों वाला पतला glue कोड। एक तीन-पंक्ति handler को एक शुद्ध हिस्से और एक अशुद्ध हिस्से में बाँटना स्पष्टता जोड़े बिना नाम जोड़ता है।
- जब एक मान को कई परतों से गुज़ारना (एक घड़ी, एक logger) हर signature को विकृत करेगा। खोल पर एक निर्भरता inject करें, या उसे बीस फ़ंक्शनों से पास करने के बजाय एक बार बाँधने के लिए एक [क्लोज़र](../क्लोज़र/) या [पार्शियल एप्लिकेशन](../पार्शियल-एप्लिकेशन/) उपयोग करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| tests इनपुट और आउटपुट की तालिकाएँ हैं, बिना mocks या fixtures के | छिपे इनपुट (समय, कॉन्फ़िगरेशन, यादृच्छिकता) को स्पष्ट parameters बनना होगा |
| cache, पुनः प्रयास, पुनर्क्रमित, और समानांतर करने में सुरक्षित | संशोधन के बजाय नए मान बनाने की लागत आवंटन है |
| bugs केवल logged इनपुट से पुनरुत्पादित होते हैं | अनुशासन आवश्यक: एक भटका `console.log` या global read गारंटी तोड़ता है, और TypeScript आपको नहीं बताएगा |
| पूर्वानुमेय व्यवहार के साथ बड़े फ़ंक्शनों में संयोजित करना आसान | प्रभावों को किनारों पर धकेलने का मतलब मौजूदा कोड का काफ़ी पुनर्गठन हो सकता है |
| पाठक एक फ़ंक्शन को केवल उसके signature और body से समझ सकते हैं | गहरे nested अपरिवर्तनीय अपडेट एक [लेंस](../लेंस/) जैसे सहायकों के बिना शब्दाडंबरपूर्ण होते हैं |

केंद्रीय तनाव ईमानदारी और सुविधा के बीच है। एक फ़ंक्शन के गहरे अंदर `new Date()` या एक global config पढ़ना सुविधाजनक है: एक पंक्ति, कोई plumbing नहीं। उन इनपुट को स्पष्ट बनाना ईमानदार है: signature अब सच बताता है कि फ़ंक्शन किस पर निर्भर करता है, और हर कॉलर उन्हें देने के लिए एक छोटी लागत चुकाता है। वह लागत वहाँ चुकाएँ जहाँ नियम रहते हैं, क्योंकि वहीं आप debug करेंगे, और बाहरी खोल को खुले तौर पर अशुद्ध रहने दें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **शुद्धता TypeScript द्वारा लागू नहीं होती।** आकस्मिक संशोधन को एक compile त्रुटि बनाने के लिए `readonly` properties और `ReadonlyArray` उपयोग करें, और बाक़ी पकड़ने के लिए lint नियम (उदाहरण के लिए, parameter पुनः असाइनमेंट के विरुद्ध ESLint नियम)।
- **छिपी अशुद्धता साधारण कॉलों में छिपती है।** `Date.now()`, `Math.random()`, `crypto.randomUUID()`, `process.env`, `Array.prototype.sort` (जो in place क्रमबद्ध करता है), और एक परिवर्तनशील module चर पढ़ना सभी शुद्धता तोड़ते हैं। `toSorted`, `toReversed`, और spread प्रतियों को प्राथमिकता दें।
- **exceptions एक धूसर क्षेत्र हैं।** एक programming त्रुटि (एक असंभव स्थिति) के लिए फेंकना आमतौर पर स्वीकार्य है। अपेक्षित विफलताओं के लिए, एक [रिज़ल्ट टाइप](../रिज़ल्ट-टाइप/) जैसा मान लौटाना फ़ंक्शन के परिणाम को उसके type में दृश्यमान रखता है।
- **logging एक प्रभाव है।** अगर आपको एक शुद्ध फ़ंक्शन से निदान चाहिए, तो उन्हें परिणाम के हिस्से के रूप में लौटाएँ, या कॉल से पहले और बाद खोल में log करें।
- **शुद्धता अवलोकन के बारे में है।** आंतरिक memoization caches और स्थानीय परिवर्तनशील accumulators ठीक हैं जब कोई कॉलर उन्हें देख न सके।
- **शुद्ध फ़ंक्शन [कमांड-क्वेरी पृथक्करण](../कमांड-क्वेरी-पृथक्करण/) के साथ जोड़ी बनाते हैं।** स्थिति बदले बिना मान लौटाने वाली queries शुद्धता के स्वाभाविक उम्मीदवार हैं; commands खोल में आते हैं।
- **गुणों के साथ टेस्ट करें।** क्योंकि शुद्ध फ़ंक्शन नियतात्मक हैं, property-आधारित testing उपकरण उन्हें उत्पन्न इनपुट के साथ हज़ारों बार कॉल कर सकते हैं और “कुल कभी ऋणात्मक नहीं होता” जैसे invariants जाँच सकते हैं।

## ज्ञात उपयोग

- हैस्केल type system में शुद्धता लागू करता है: I/O करने वाले फ़ंक्शनों को `IO` type के ज़रिए अपने type में ऐसा कहना होगा।
- रिडक्स के लिए reducers का पिछली स्थिति और एक action के शुद्ध फ़ंक्शन होना आवश्यक है; उसका “Three Principles” पृष्ठ इसे स्पष्ट रूप से बताता है।
- रिएक्ट components और state updaters को पास किए फ़ंक्शनों को शुद्ध होने को कहता है, और उसका Strict Mode अशुद्धता सामने लाने के लिए development में उनमें से कुछ को दो बार कॉल करता है।
- एल्म हर फ़ंक्शन को शुद्ध बनाता है और प्रभावों को runtime द्वारा संभाले commands और subscriptions में धकेलता है।
- बेज़ल जैसे build systems नियतात्मक, hermetic build actions पर निर्भर करते हैं ताकि वे outputs को cache और पुनः उपयोग कर सकें।

## संबंधित पैटर्न

- [फ़ंक्शनल कोर, इम्पेरेटिव शेल](../फ़ंक्शनल-कोर-इम्पेरेटिव-शेल/): वह architecture जो शुद्ध फ़ंक्शनों को बीच में और प्रभावों को किनारे पर रखता है।
- [अपरिवर्तनीय ऑब्जेक्ट](../अपरिवर्तनीय-ऑब्जेक्ट/): अपरिवर्तनीय इनपुट एक फ़ंक्शन के लिए उसे दिए गए को संशोधित करना कठिन बनाते हैं।
- [मेमोइज़ेशन](../मेमोइज़ेशन/): केवल शुद्ध फ़ंक्शनों के लिए सुरक्षित, क्योंकि यह मानता है कि एक ही इनपुट एक ही आउटपुट देता है।
- [हायर-ऑर्डर फ़ंक्शन](../हायर-ऑर्डर-फ़ंक्शन/): `map` जैसे शुद्ध उच्च-क्रम फ़ंक्शन केवल तब शुद्ध रहते हैं जब उन्हें पास किए फ़ंक्शन शुद्ध हों।
- [फ़ंक्शन कंपोज़िशन](../फ़ंक्शन-कंपोज़िशन/): शुद्ध फ़ंक्शनों को संयोजित करना एक शुद्ध फ़ंक्शन देता है जिसका व्यवहार उसके हिस्सों से निकलता है।
- [रिड्यूसर](../रिड्यूसर/): एक शुद्ध फ़ंक्शन जो वर्तमान से अगली स्थिति की गणना करता है।
- [कमांड-क्वेरी पृथक्करण](../कमांड-क्वेरी-पृथक्करण/): object-oriented चचेरा भाई जो पूछने को बदलने से अलग करता है।
- [परिवर्तनशील डेटा](../परिवर्तनशील-डेटा/): वह code smell जिसे हटाने में शुद्ध फ़ंक्शन मदद करते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Wikipedia, “Pure function”। <https://en.wikipedia.org/wiki/Pure_function>
- Wikipedia, “Side effect (computer science)”। <https://en.wikipedia.org/wiki/Side_effect_(computer_science)>
- Eric Normand, *Grokking Simplicity: Taming Complex Software with Functional Thinking*, Manning, 2021। कोड को actions, calculations, और data में व्यवस्थित करती है। <https://www.manning.com/books/grokking-simplicity>
- John Hughes, “Why Functional Programming Matters”, *The Computer Journal* 32(2), 1989। <https://doi.org/10.1093/comjnl/32.2.98>
- Harold Abelson और Gerald Jay Sussman, Julie Sussman के साथ, *Structure and Interpretation of Computer Programs*, दूसरा संस्करण, MIT Press, 1996। अध्याय 3 चर्चा करता है कि असाइनमेंट और स्थानीय स्थिति की तर्क में क्या लागत है।
- Gary Bernhardt, “Boundaries”, व्याख्यान, 2012। functional core, imperative shell पेश करता है। <https://www.destroyallsoftware.com/talks/boundaries>
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018। <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- React दस्तावेज़ीकरण, “Keeping Components Pure”। <https://react.dev/learn/keeping-components-pure>
- Redux दस्तावेज़ीकरण, “Three Principles”। <https://redux.js.org/understanding/thinking-in-redux/three-principles>
- Brian Lonsdorf, *Professor Frisby's Mostly Adequate Guide to Functional Programming*, अध्याय 3, “Pure Happiness with Pure Functions”। <https://github.com/MostlyAdequate/mostly-adequate-guide>
