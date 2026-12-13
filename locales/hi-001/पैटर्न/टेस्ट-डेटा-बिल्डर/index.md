---
title: टेस्ट डेटा बिल्डर
slug: टेस्ट-डेटा-बिल्डर
category: testing
kind: pattern
summary: एक test को जिन objects की ज़रूरत है उन्हें एक छोटे builder के ज़रिए बनाएँ जो सुरक्षित defaults देता है, ताकि हर test केवल वे मान बताए जो उसके लिए मायने रखते हैं।
aliases:
  - टेस्ट डेटा बिल्डर
  - परीक्षण डेटा निर्माता
  - टेस्ट बिल्डर
  - Test Data Builder
  - Builder for tests
  - Test Builder
tags:
  - test-data
  - unit-testing
  - readability
  - maintainability
related:
  - ऑब्जेक्ट-मदर
  - बिल्डर
  - फ़्लुएंट-इंटरफ़ेस
  - अपरिवर्तनीय-ऑब्जेक्ट
  - चार-चरणीय-टेस्ट
  - फ़्रेश-फ़िक्स्चर
  - कस्टम-असर्शन
  - पैरामीटराइज़्ड-टेस्ट
---
# टेस्ट डेटा बिल्डर

## सारांश

एक Test Data Builder एक छोटी class (या फ़ंक्शन) है जो जानती है कि एक domain object का एक वैध instance कैसे बनाया जाए, समझदार defaults से शुरू करके। एक test builder से एक object माँगता है और केवल उन fields को override करता है जो परीक्षण के तहत व्यवहार के लिए मायने रखते हैं, इसलिए test इस मामले के बारे में जो विशेष है उसके एक कथन की तरह पढ़ता है। जब domain object का constructor बदलता है, तो आप सैकड़ों tests के बजाय एक builder ठीक करते हैं।

## अन्य नाम

टेस्ट बिल्डर (Test Builder), परीक्षण के लिए builder। Nat Pryce ने 2007 के एक लेख में यह नाम प्रस्तुत किया जिसमें इसे [ऑब्जेक्ट मदर](../ऑब्जेक्ट-मदर/) के एक विकल्प के रूप में प्रस्तुत किया गया, और पैटर्न Steve Freeman और Nat Pryce की पुस्तक *Growing Object-Oriented Software, Guided by Tests* के ज़रिए व्यापक रूप से ज्ञात हुआ।

## उद्देश्य

test setup को छोटा, इरादा-प्रकट करने वाला, और बदलाव-प्रतिरोधी बनाएँ, “मैं इस type का एक वैध object कैसे बनाऊँ” (एक बार, builder में लिखा) को “इस test को जिस object की ज़रूरत है उसमें क्या अलग है” (हर test में लिखा) से अलग करके।

## समस्या

एक online store की order सर्विस की कल्पना करें। एक `Order` में एक ग्राहक, एक shipping पता, cents में मूल्यों के साथ order lines की एक सूची, एक मुद्रा, एक status, और एक निर्माण timestamp है। constructor यह सब validate करता है: मुद्रा हर line से मेल खानी चाहिए, मात्राएँ धनात्मक होनी चाहिए, और पते में एक postal code होना चाहिए। यह अच्छा production कोड है। यह हर test पर एक कर भी है।

“$100 से ऊपर के ऑर्डर मुफ़्त ship होते हैं” के एक test को एक पूरा, वैध ऑर्डर बनाना होता है। इसलिए यह एक email के साथ एक ग्राहक, एक street, एक शहर, और एक postal code के साथ एक पता, SKUs और मात्राओं के साथ दो order lines, एक मुद्रा, एक status, और एक तिथि लिखता है। setup की तीस पंक्तियाँ एक दिलचस्प तथ्य को घेरती हैं: subtotal $100 से ऊपर है। एक पाठक को इसे खोजने के लिए सभी तीस पंक्तियाँ देखनी होती हैं, और यह नहीं बता सकता कि दूसरे मानों में से कौन जान-बूझकर हैं और कौन भराव।

अब इसे ऑर्डरों को छूने वाले दो सौ tests से गुणा करें। जब टीम एक आवश्यक `channel` field (“web”, “mobile”, “store”) जोड़ती है, तो उनमें से हर test compile होना बंद कर देता है। उनमें से अधिकांश को channel की बिल्कुल परवाह नहीं। यह वह नाज़ुकता है जिसका Nat Pryce ने वर्णन किया: tests के पार दोहराया setup कोड हर test को constructor के आकार से जोड़ता है।

एक आम पहला सुधार `createOrder()` जैसा एक [Test Utility Method](http://xunitpatterns.com/Test%20Utility%20Method.html) है, या नामित factory methods वाला एक Object Mother: `TestOrders.freeShippingOrder()`, `TestOrders.canceledByCustomerOrder()`। ये मदद करते हैं, लेकिन दिलचस्प मानों के हर नए संयोजन को एक नया method चाहिए, और methods छिपाते हैं कि कौन से मान object को विशेष बनाते हैं। छह महीने बाद Object Mother के चालीस लगभग-दोहरे methods हैं और कोई एक को बदलने की हिम्मत नहीं करता।

## संदर्भ और प्रभावी कारक

- **domain objects निर्माण पर वैध होने चाहिए।** आप केवल tests को आसान बनाने के लिए production constructors को ढीला नहीं करना चाहते।
- **tests को केवल वह कहना चाहिए जो मायने रखता है।** setup में अप्रासंगिक विवरण अपेक्षित परिणाम के कारण को छिपाता है; Gerard Meszaros इसे एक Obscure Test कहते हैं।
- **setup बदलना सस्ता होना चाहिए।** एक constructor बदलाव को हर test file में नहीं फैलना चाहिए।
- **हर test एक थोड़ा अलग object चाहता है।** निश्चित, नामित उदाहरण संयोजनों की संख्या के साथ scale नहीं होते।
- **tests को स्वतंत्र रहना चाहिए।** साझा, परिवर्तनशील test objects एक test के बदलावों को दूसरे में लीक होने देते हैं।
- **defaults झूठ बोल सकते हैं।** अगर एक default मान चुपचाप एक test के लिए मायने रखता है, तो test एक ऐसे कारण से पास होता है जिसे किसी ने लिखा नहीं।

## समाधान

हर domain type के लिए जिसे tests अक्सर बनाते हैं, तीन गुणों वाला एक builder लिखें।

1. **हर field का एक सुरक्षित default है।** एक ताज़ा builder, बिना कुछ override किए, एक वैध, साधारण object उत्पन्न करता है: एक वास्तविक-दिखने वाला ग्राहक, एक order line, एक सामान्य मुद्रा।
2. **हर field को एक इरादा-प्रकट करने वाले method से override किया जा सकता है।** `withShippingCountry("CA")`, `withLines(...)`, `placedAt(date)`। ये methods एक छोटा [फ़्लुएंट इंटरफ़ेस](../फ़्लुएंट-इंटरफ़ेस/) बनाते हैं जो object के एक वर्णन की तरह पढ़ता है।
3. **`build()` वास्तविक constructor या factory को बुलाता है।** builder कभी validation को दरकिनार नहीं करता, इसलिए tests ऐसे objects नहीं बना सकते जिन्हें production कोड कभी नहीं बना सकता।

प्रतिभागी हैं:

- **Product**: निर्माणाधीन domain object, जैसे `Order`।
- **Test Data Builder**: हर field का वर्तमान मान रखता है, defaults से शुरू करके, और `with...` methods और `build()` उजागर करता है।
- **नेस्टेड builders**: हिस्सों (ग्राहक, पता, order line) के लिए builders, जिन्हें parent builder अपने defaults के लिए उपयोग करता है और जिन्हें tests पास कर सकते हैं।
- **Entry फ़ंक्शन**: `anOrder()` और `aCustomer()` जैसे छोटे फ़ंक्शन जो एक builder बनाते हैं और test कोड को स्वाभाविक रूप से पढ़ने योग्य बनाते हैं।

builders संयोजित होते हैं। एक order builder का default ग्राहक `aCustomer().build()` से आता है, और एक test जो ग्राहक की परवाह करता है `aCustomer().withLoyaltyTier("gold")` पास करता है। test फिर भी पतों, SKUs, या timestamps के बारे में कुछ नहीं कहता।

builder को अपरिवर्तनीय बनाएँ, या कम से कम हर `with...` method को एक ताज़ा copy लौटाने दें। तब एक test एक सामान्य आधार (`const base = anOrder().inCurrency("EUR")`) से रूपांतर व्युत्पन्न कर सकता है बिना एक रूपांतर के दूसरे में लीक हुए, जो तब मायने रखता है जब आप builders को एक [पैरामीटराइज़्ड टेस्ट](../पैरामीटराइज़्ड-टेस्ट/) के साथ मिलाते हैं।

यह अपने पड़ोसियों से कैसे भिन्न है:

- Gang of Four [बिल्डर](../बिल्डर/) एक जटिल object के निर्माण को उसके प्रतिनिधित्व से अलग करता है, अक्सर production कोड में objects को चरण-दर-चरण बनाने के लिए। एक Test Data Builder आकार उधार लेता है, लेकिन इसका उद्देश्य defaults है: यह इसलिए मौजूद है ताकि tests चीज़ें छोड़ सकें।
- एक [ऑब्जेक्ट मदर](../ऑब्जेक्ट-मदर/) नामित, तैयार उदाहरण देता है। एक Test Data Builder एक आरंभिक बिंदु और इसे बदलने के साधन देता है। दोनों अच्छी तरह मिलते हैं: एक Object Mother method कुछ overrides के साथ एक builder के इर्द-गिर्द एक-पंक्ति का wrapper हो सकता है।

## संरचना

```mermaid
classDiagram
    class Test
    class OrderBuilder {
        -customer: CustomerBuilder
        -lines: OrderLineBuilder[]
        -currency: Currency
        +withCustomer(b) OrderBuilder
        +withLines(...b) OrderBuilder
        +inCurrency(c) OrderBuilder
        +build() Order
    }
    class CustomerBuilder {
        +withEmail(e) CustomerBuilder
        +build() Customer
    }
    class OrderLineBuilder {
        +withSku(s) OrderLineBuilder
        +withUnitPrice(c) OrderLineBuilder
        +build() OrderLine
    }
    class Order
    Test --> OrderBuilder : anOrder().with...()
    OrderBuilder --> CustomerBuilder : default and override
    OrderBuilder --> OrderLineBuilder : default and override
    OrderBuilder ..> Order : build() via real constructor
```

test `anOrder()` से शुरू होता है, जिसकी परवाह करता है उसे override करता है, और `build()` बुलाता है। order builder तैयार हिस्सों के बजाय नेस्टेड builders रखता है, इसलिए यह उन्हें देर से बना सकता है, किसी भी override (जैसे एक मुद्रा) के लागू होने के बाद। केवल `build()` वास्तविक constructor को छूता है, जो सारे validation को लागू रखता है।

## उदाहरण

नीचे का domain कोड सामान्य production TypeScript है: एक validating factory और एक shipping नियम के साथ एक `Order`।

```typescript
// domain/order.ts
export type Currency = "USD" | "EUR" | "CAD";

export interface Address {
  readonly street: string;
  readonly city: string;
  readonly postalCode: string;
  readonly country: string;
}

export interface Customer {
  readonly id: string;
  readonly email: string;
  readonly loyaltyTier: "standard" | "gold";
}

export interface OrderLine {
  readonly sku: string;
  readonly quantity: number;
  readonly unitPriceCents: number;
  readonly currency: Currency;
}

export class Order {
  private constructor(
    readonly id: string,
    readonly customer: Customer,
    readonly shippingAddress: Address,
    readonly lines: readonly OrderLine[],
    readonly currency: Currency,
    readonly placedAt: Date,
  ) {}

  static create(props: {
    id: string;
    customer: Customer;
    shippingAddress: Address;
    lines: readonly OrderLine[];
    currency: Currency;
    placedAt: Date;
  }): Order {
    if (props.lines.length === 0) throw new Error("An order needs at least one line");
    for (const line of props.lines) {
      if (line.quantity <= 0) throw new Error(`Invalid quantity for ${line.sku}`);
      if (line.currency !== props.currency) throw new Error(`Currency mismatch on ${line.sku}`);
    }
    if (!props.shippingAddress.postalCode) throw new Error("Postal code is required");
    return new Order(props.id, props.customer, props.shippingAddress, props.lines,
      props.currency, props.placedAt);
  }

  get subtotalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }
}

export function shippingCostCents(order: Order): number {
  if (order.shippingAddress.country !== "US") return 2_500;
  if (order.customer.loyaltyTier === "gold") return 0;
  return order.subtotalCents >= 10_000 ? 0 : 799;
}
```

builders tests के साथ रहते हैं। हर `with...` method एक नया builder लौटाता है, इसलिए एक builder मान को सुरक्षित रूप से साझा और विस्तारित किया जा सकता है।

```typescript
// test/builders.ts
import { Order, type Address, type Currency, type Customer, type OrderLine } from "../domain/order";

let nextId = 1;
const uniqueId = (prefix: string) => `${prefix}-${nextId++}`;

export class CustomerBuilder {
  private constructor(private readonly props: Customer) {}
  static default(): CustomerBuilder {
    return new CustomerBuilder({ id: uniqueId("cust"), email: "pat@example.com", loyaltyTier: "standard" });
  }
  withEmail(email: string) { return new CustomerBuilder({ ...this.props, email }); }
  withLoyaltyTier(loyaltyTier: Customer["loyaltyTier"]) {
    return new CustomerBuilder({ ...this.props, loyaltyTier });
  }
  build(): Customer { return { ...this.props }; }
}

export class OrderLineBuilder {
  private constructor(private readonly props: Omit<OrderLine, "currency">) {}
  static default(): OrderLineBuilder {
    return new OrderLineBuilder({ sku: "SKU-MUG-01", quantity: 1, unitPriceCents: 1_500 });
  }
  withSku(sku: string) { return new OrderLineBuilder({ ...this.props, sku }); }
  withQuantity(quantity: number) { return new OrderLineBuilder({ ...this.props, quantity }); }
  withUnitPrice(unitPriceCents: number) { return new OrderLineBuilder({ ...this.props, unitPriceCents }); }
  // The order decides the currency, so lines always match unless a test says otherwise.
  build(currency: Currency): OrderLine { return { ...this.props, currency }; }
}

interface OrderDraft {
  id: string;
  customer: CustomerBuilder;
  shippingAddress: Address;
  lines: readonly OrderLineBuilder[];
  currency: Currency;
  placedAt: Date;
}

export class OrderBuilder {
  private constructor(private readonly draft: OrderDraft) {}

  static default(): OrderBuilder {
    return new OrderBuilder({
      id: uniqueId("ord"),
      customer: CustomerBuilder.default(),
      shippingAddress: { street: "1 Main St", city: "Springfield", postalCode: "12345", country: "US" },
      lines: [OrderLineBuilder.default()],
      currency: "USD",
      placedAt: new Date("2026-03-01T10:00:00Z"),
    });
  }

  private with(changes: Partial<OrderDraft>) { return new OrderBuilder({ ...this.draft, ...changes }); }

  withCustomer(customer: CustomerBuilder) { return this.with({ customer }); }
  withLines(...lines: OrderLineBuilder[]) { return this.with({ lines }); }
  inCurrency(currency: Currency) { return this.with({ currency }); }
  placedAt(placedAt: Date) { return this.with({ placedAt }); }
  shippingTo(country: string) {
    return this.with({ shippingAddress: { ...this.draft.shippingAddress, country } });
  }
  withSubtotal(cents: number) { return this.withLines(aLine().withUnitPrice(cents)); }

  build(): Order {
    const d = this.draft;
    return Order.create({
      id: d.id,
      customer: d.customer.build(),
      shippingAddress: d.shippingAddress,
      lines: d.lines.map((l) => l.build(d.currency)),
      currency: d.currency,
      placedAt: d.placedAt,
    });
  }
}

export const anOrder = () => OrderBuilder.default();
export const aCustomer = () => CustomerBuilder.default();
export const aLine = () => OrderLineBuilder.default();
```

हर test अब केवल वह तथ्य बताता है जो उसका परिणाम चलाता है।

```typescript
// test/shipping.test.ts
import { describe, expect, it } from "vitest";
import { shippingCostCents } from "../domain/order";
import { aCustomer, aLine, anOrder } from "./builders";

describe("shipping cost", () => {
  it("is free for domestic orders of $100 or more", () => {
    const order = anOrder().withSubtotal(10_000).build();
    expect(shippingCostCents(order)).toBe(0);
  });

  it("charges standard shipping just under the threshold", () => {
    const order = anOrder().withSubtotal(9_999).build();
    expect(shippingCostCents(order)).toBe(799);
  });

  it("is free for gold customers regardless of subtotal", () => {
    const order = anOrder()
      .withCustomer(aCustomer().withLoyaltyTier("gold"))
      .withSubtotal(500)
      .build();
    expect(shippingCostCents(order)).toBe(0);
  });

  it("charges a flat international rate even for large orders", () => {
    const order = anOrder().shippingTo("CA").withSubtotal(50_000).build();
    expect(shippingCostCents(order)).toBe(2_500);
  });

  it("rejects lines with a non-positive quantity", () => {
    const draft = anOrder().withLines(aLine().withSku("SKU-PEN-02").withQuantity(0));
    expect(() => draft.build()).toThrow("Invalid quantity for SKU-PEN-02");
  });
});
```

जब टीम बाद में `Order.create` में एक आवश्यक `channel` field जोड़ती है, तो बदलाव एक जगह आता है: `OrderBuilder.default()` को `channel: "web"` मिलता है, साथ में उन कुछ tests के लिए एक `viaChannel()` method जो परवाह करते हैं। ऊपर के पाँच tests नहीं बदलते।

## कब उपयोग करें

- domain objects के कई आवश्यक fields, नेस्टेड value objects, या validation है जो उन्हें बनाना थकाऊ बनाता है।
- कई tests एक ही type के रूपांतर बनाते हैं, हर एक एक अलग field की परवाह करता है।
- constructors या आवश्यक fields अक्सर बदलते हैं, और आप प्रति बदलाव दर्जनों tests ठीक करने से थक गए हैं।
- आपका Object Mother लगभग-दोहरे factory methods की एक लंबी सूची में बढ़ गया है।
- आप ऐसे tests चाहते हैं जो दस्तावेज़ीकरण का भी काम करें: setup पंक्ति को अपेक्षित परिणाम के कारण के रूप में पढ़ना चाहिए।

## कब उपयोग न करें

- type दो या तीन fields वाला एक सरल मान है; एक constructor कॉल या object literal पहले से स्पष्ट है।
- केवल एक या दो tests कभी object बनाते हैं। उनके लिए एक builder काल्पनिक infrastructure है।
- test स्वयं constructor के validation के बारे में है; constructor को सीधे बुलाएँ ताकि arguments दिखें।
- आपकी भाषा नामित और default parameters देती है जो पहले से वही प्रभाव देते हैं, और object में कोई nesting नहीं। (एक `defaults` object पर spread के साथ TypeScript object literals सपाट डेटा के लिए पर्याप्त हो सकते हैं।)
- आपको load या integration testing के लिए बड़े, यथार्थवादी datasets चाहिए; एक डेटा generator या fixture file हाथ से लिखे builders से बेहतर फिट है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| tests केवल वे मान दिखाते हैं जो उनके लिए मायने रखते हैं | हर महत्वपूर्ण domain type के लिए लिखने और अनुरक्षित करने को एक और class |
| constructor बदलाव एक builder में ठीक होते हैं | defaults वे मान छिपा सकते हैं जिन पर एक test चुपचाप निर्भर है |
| संयोजित होता है: नेस्टेड builders object graphs कवर करते हैं | builders एक समानांतर, केवल-test domain मॉडल में भटक सकते हैं |
| `build()` के ज़रिए production validation लागू रखता है | fluent श्रृंखलाएँ अत्यधिक उपयोग को आमंत्रित करती हैं, लंबी श्रृंखलाओं के साथ जो इरादे को फिर से अस्पष्ट करती हैं |
| अपरिवर्तनीय builders साझा आधारों और रूपांतरों को सुरक्षित बनाते हैं | अद्वितीय-ID और clock defaults को tests नियतात्मक रखने के लिए सावधानी चाहिए |

केंद्रीय तनाव संक्षिप्तता और स्पष्टता के बीच है। defaults tests को छोटा बनाते हैं, और छोटे tests पढ़ने में आसान हैं, लेकिन हर default एक ऐसा मान है जिसे test ने नहीं बताया। अगर एक test केवल इसलिए पास होता है क्योंकि default मुद्रा USD है, तो वह निर्भरता अदृश्य है। इसे हल करने वाला नियम: एक test को हर वह मान स्पष्ट रूप से सेट करना चाहिए जिस पर उसका assertion निर्भर है, भले ही वह default के बराबर हो। `anOrder().shippingTo("US").withSubtotal(10_000)` कुछ अक्षर लंबा है और परिणाम का पूरा कारण बताता है। defaults को जान-बूझकर नीरस रखें, ताकि वे कभी संयोग से विशेष मामलों को ट्रिगर न करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **अपरिवर्तनीय builders को प्राथमिकता दें।** एक builder जिसके `with...` methods `this` को बदलते हैं लिखना आसान है, लेकिन इसे tests के बीच (या एक parameterized test के मामलों के बीच) साझा करना क्रम-निर्भर विफलताएँ पैदा करता है।
- **methods को domain के नाम पर रखें।** `shippingTo("CA")` और `withSubtotal(...)` `setAddressCountry` से अधिक कहते हैं। एक साथ कई fields सेट करने वाले उच्च-स्तरीय methods ठीक हैं अगर उनका नाम इरादा समझाता है।
- **`build()` को वास्तविक factory से होकर जाने दें।** अगर tests को अस्वीकृति परखने के लिए अवैध objects चाहिए, तो अवैध इनपुट डेटा बनाएँ, एक अवैध domain object नहीं।
- **defaults को वैध और साधारण रखें।** एक default जो एक विशेष मामले को ट्रिगर करता है (एक gold ग्राहक, एक विदेशी पता) असंबंधित tests को ग़लत कारण से पास कराएगा।
- **उत्पन्न मानों को नियतात्मक बनाएँ।** IDs के लिए यादृच्छिक मानों के बजाय counters, और `new Date()` के बजाय निश्चित तिथियाँ उपयोग करें, ताकि विफलताएँ दोहराई जा सकें।
- **अगर आपके पास कई हैं तो उन्हें उत्पन्न करें।** बड़े मॉडलों के लिए, libraries और code generators types से builders उत्पन्न कर सकते हैं, लेकिन हाथ से लिखे builders आपको बेहतर domain शब्दावली देते हैं। उन पाँच types के लिए हाथ से शुरू करें जिन्हें आप सबसे अधिक बनाते हैं।
- **Custom Assertion के साथ जोड़ें।** builders “arrange” चरण को छोटा करते हैं; एक [कस्टम असर्शन](../कस्टम-असर्शन/) “assert” चरण को छोटा करता है। साथ मिलकर वे [चार-चरणीय टेस्ट](../चार-चरणीय-टेस्ट/) में केवल दिलचस्प पंक्तियाँ छोड़ते हैं।
- **प्रति test ताज़ा objects।** builders स्वाभाविक रूप से एक [फ़्रेश फ़िक्स्चर](../फ़्रेश-फ़िक्स्चर/) का समर्थन करते हैं, क्योंकि हर `build()` एक नया object graph लौटाता है।

## ज्ञात उपयोग

- *Growing Object-Oriented Software, Guided by Tests* अपने काम किए उदाहरण में सर्वत्र Test Data Builders उपयोग करती है और पैटर्न को test डेटा पर अपना अध्याय देती है।
- जावा libraries जैसे Lombok (`toBuilder` के साथ `@Builder`) और Immutables builder classes उत्पन्न करती हैं जिन्हें टीमें test builders के आधार के रूप में उपयोग करती हैं।
- डॉटनेट पारिस्थितिक तंत्र में, AutoFixture किसी भी type के लिए अनाम मान उत्पन्न करके “वैध defaults” हिस्से को स्वचालित करता है, और प्रति test अनुकूलनों का समर्थन करता है।
- जावास्क्रिप्ट और TypeScript में, Fishery और factory.ts जैसी factory libraries test डेटा के लिए default-और-override शैली देती हैं।

## संबंधित पैटर्न

- [ऑब्जेक्ट मदर](../ऑब्जेक्ट-मदर/): नामित, पहले से बने test objects; जब रूपांतर कई गुना होते हैं तो builders इसे बदलते या शक्ति देते हैं।
- [बिल्डर](../बिल्डर/): वह creational पैटर्न जिसका आकार Test Data Builder एक अलग उद्देश्य के लिए उधार लेता है।
- [फ़्लुएंट इंटरफ़ेस](../फ़्लुएंट-इंटरफ़ेस/): श्रृंखलित, पठनीय API शैली जिसे अधिकांश test builders उपयोग करते हैं।
- [अपरिवर्तनीय ऑब्जेक्ट](../अपरिवर्तनीय-ऑब्जेक्ट/): अपरिवर्तनीय builders और products साझा test डेटा को tests के बीच लीक होने से रोकते हैं।
- [चार-चरणीय टेस्ट](../चार-चरणीय-टेस्ट/): builders setup चरण को उसके आवश्यक तत्वों तक सिकोड़ते हैं।
- [फ़्रेश फ़िक्स्चर](../फ़्रेश-फ़िक्स्चर/): builders हर test के लिए एक नया, स्वतंत्र fixture सस्ता बनाते हैं।
- [कस्टम असर्शन](../कस्टम-असर्शन/): सत्यापन चरण के लिए मेल खाने वाली तकनीक।
- [पैरामीटराइज़्ड टेस्ट](../पैरामीटराइज़्ड-टेस्ट/): table पंक्तियाँ अक्सर पूरे objects के बजाय builder overrides रखती हैं।

## संदर्भ और आगे पढ़ने के लिए

- Nat Pryce, “Test Data Builders: an alternative to the Object Mother pattern”, *Mistaeks I Hav Made* (blog), 2007। <http://natpryce.com/articles/000714.html>
- Steve Freeman और Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009। <http://www.growing-object-oriented-software.com/>
- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007। Creation Method और Obscure Test देखें। <http://xunitpatterns.com/Creation%20Method.html>
- Martin Fowler, “ObjectMother”, martinfowler.com, 2006। <https://martinfowler.com/bliki/ObjectMother.html>
- Erich Gamma, Richard Helm, Ralph Johnson, और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। मूल Builder पैटर्न।
- Vladimir Khorikov, *Unit Testing: Principles, Practices, and Patterns*, Manning, 2020। <https://www.manning.com/books/unit-testing>
- Wikipedia, “Builder pattern”। <https://en.wikipedia.org/wiki/Builder_pattern>
- Wikipedia, “Test fixture”। <https://en.wikipedia.org/wiki/Test_fixture>
