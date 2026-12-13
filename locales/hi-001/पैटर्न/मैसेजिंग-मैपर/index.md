---
title: मैसेजिंग मैपर
slug: मैसेजिंग-मैपर
category: enterprise-integration
kind: pattern
summary: domain objects और संदेशों के बीच डेटा को एक अलग mapper में ले जाएँ, ताकि न domain मॉडल और न messaging infrastructure दूसरे के बारे में जाने।
aliases:
  - मैसेजिंग मैपर
  - संदेश मानचित्रक
  - Messaging Mapper
tags:
  - messaging
  - endpoints
  - serialization
  - mapping
related:
  - डेटा-मैपर
  - मैसेजिंग-गेटवे
  - मैसेज-ट्रांसलेटर
  - डेटा-ट्रांसफ़र-ऑब्जेक्ट
  - डॉक्यूमेंट-मैसेज
  - इवेंट-मैसेज
  - मैपर
  - कैनोनिकल-डेटा-मॉडल
---
# मैसेजिंग मैपर

## सारांश

एक Messaging Mapper domain objects को संदेशों में और संदेशों को वापस domain objects में बदलता है। यह दोनों दुनियाओं के बीच रहता है, इसलिए domain classes कोई serialization कोड या broker टाइप नहीं ढोतीं, और messaging कोड कोई बिज़नेस नियम नहीं ढोता। यह messaging के लिए वही करता है जो एक [डेटा मैपर](../डेटा-मैपर/) डेटाबेस के लिए करता है: यह एक समृद्ध, जुड़े object मॉडल और एक सपाट, आत्मनिर्भर wire फ़ॉर्मेट के बीच [impedance mismatch](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch) संभालता है।

## उद्देश्य

domain मॉडल और messaging infrastructure को एक-दूसरे से स्वतंत्र रखें, जबकि फिर भी objects और संदेशों के बीच डेटा ले जाएँ, object संदर्भों, संग्रहों, और गणना किए मानों सहित।

## समस्या

एक ई-कॉमर्स ऑर्डर सर्विस ऑर्डर को उचित domain objects के रूप में मॉडल करती है। एक `Order` के पास एक `OrderId` value object, एक `Customer` aggregate का संदर्भ, `OrderLine` objects की एक सूची जिनमें से हर एक एक `Product` की ओर इशारा करता है, पंक्तियों से गणना किया एक `Money` योग, और `confirm()` और `cancel()` जैसी methods हैं जो बिज़नेस नियम लागू करती हैं। जब एक ऑर्डर दिया जाता है, तो सर्विस को दूसरी सर्विस को एक `OrderPlaced` इवेंट प्रकाशित करना होगा।

स्पष्ट शॉर्टकट `JSON.stringify(order)` से [serialize](https://en.wikipedia.org/wiki/Serialization) करना है। यह एक साथ कई तरीक़ों से विफल होता है:

- यह class के जो भी फ़ील्ड हैं उन्हें serialize करता है, निजी स्टेट, आलस्य से load किए caches, और अपने पता इतिहास और भुगतान तरीक़ों के साथ पूरे `Customer` object सहित। दूसरी सर्विस अब आंतरिक फ़ील्ड पर निर्भर हैं, और व्यक्तिगत डेटा हर सदस्य में लीक होता है।
- object संदर्भ नहीं बचते। हर पंक्ति पर `Product` या तो पूरा embed होता है, पंक्तियों में दोहराया जाता है, या ऑर्डर के एक चक्रीय संदर्भ पर crash होता है।
- `Money` और `Date` मान उस रूप में serialize होते हैं जो उनकी `toJSON` methods बनाती हैं, जो शायद वह न हो जिसकी उपभोक्ता अपेक्षा करते हैं।
- दूसरी ओर लौटते हुए, `JSON.parse` बिना methods और बिना जाँचे invariants वाला एक सादा object बनाता है। इसे एक `Order` मानने वाला कोड type system से झूठ बोल रहा है।

दूसरा शॉर्टकट `Order` में `toMessage()` और `fromMessage()` methods जोड़ना है। अब domain class संदेश headers, schema versions, और broker के property टाइप के बारे में जानती है। wire फ़ॉर्मेट में हर बदलाव domain मॉडल को छूता है, और domain मॉडल messaging library के बिना compile या टेस्ट नहीं किया जा सकता।

## संदर्भ और प्रभावी कारक

- **domain objects graphs हैं; संदेश दस्तावेज़ हैं।** objects एक-दूसरे को संदर्भित करते हैं और पहचान साझा करते हैं। एक संदेश को आत्मनिर्भर होना होगा, या ऐसे identifiers ढोने होंगे जिन्हें प्राप्तकर्ता resolve कर सके।
- **संदेश एक सार्वजनिक अनुबंध हैं।** आंतरिक मॉडल के विकसित होने पर भी उनका आकार स्थिर रहना चाहिए।
- **domain मॉडल साफ़ होना चाहिए।** बिज़नेस classes को serialization libraries, broker APIs, या wire फ़ॉर्मेट versioning पर निर्भर नहीं होना चाहिए।
- **messaging कोड मूर्ख होना चाहिए।** gateways और endpoints को संदेश ले जाने चाहिए, बिज़नेस invariants के बारे में नहीं जानना चाहिए।
- **कुछ डेटा को बाहर नहीं जाना चाहिए।** आंतरिक स्टेट, व्यक्तिगत डेटा, और व्युत्पन्न caches जानबूझकर बाहर किए जाने चाहिए, दुर्घटनावश नहीं।
- **पुनर्निर्माण को invariants का सम्मान करना होगा।** एक संदेश को वापस एक domain object में बदलना उसी सत्यापन से गुज़रना चाहिए जैसा एक बनाने में।

## समाधान

एक mapper class (या फ़ंक्शनों का एक समूह) बनाएँ जो दोनों दिशाओं में रूपांतरण का मालिक हो। यह domain object को उसके सार्वजनिक interface के ज़रिए पढ़ता है और ठीक उन फ़ील्ड के साथ एक संदेश बनाता है जो अनुबंध परिभाषित करता है। प्राप्त करने वाली ओर, यह संदेश पढ़ता है, उसे सत्यापित करता है, संदर्भ resolve करता है, और domain objects को उनकी सामान्य factories या constructors के ज़रिए बनाता है।

प्रतिभागी हैं:

- **Domain objects**: messaging से अनजान। वे सामान्य accessors के ज़रिए वह डेटा उजागर करते हैं जो mapper को चाहिए।
- **संदेश अनुबंध**: संदेश body और उसके headers का टाइप, domain के बजाय एकीकरण सीमा के स्वामित्व में।
- **Messaging Mapper**: domain objects और संदेश अनुबंध दोनों को जानता है। यह तय करता है कि क्या शामिल करना है, संदर्भों को कैसे दर्शाना है (embed या identify), मानों को कैसे फ़ॉर्मेट करना है (पैसा, तिथियाँ, enums), और परिणाम का वर्ज़न कैसे करना है।
- **Messaging infrastructure**: एक [मैसेजिंग गेटवे](../मैसेजिंग-गेटवे/) या endpoint जो mapper का आउटपुट उसका निरीक्षण किए बिना भेजता और प्राप्त करता है।

object graph में हर संदर्भ के लिए मुख्य निर्णय यह है कि संदर्भित डेटा को **embed** करें या उसे identifier से **संदर्भित** करें। वह embed करें जो प्राप्तकर्ताओं को वापस कॉल किए बिना कार्य करने के लिए चाहिए, और जो इवेंट के क्षण का एक snapshot दर्शाता है (भुगतान की गई क़ीमत, उपयोग किया शिपिंग पता)। वह संदर्भित करें जो प्राप्तकर्ता देख सकते हैं, जो बड़ा है, या जो संवेदनशील है (ग्राहक की पूरी प्रोफ़ाइल)।

इस पैटर्न को दो क़रीबी पड़ोसियों से अलग करें। एक [मैसेज ट्रांसलेटर](../मैसेज-ट्रांसलेटर/) एक संदेश फ़ॉर्मेट को दूसरे में बदलता है, संदेश से संदेश, आमतौर पर applications के बीच एकीकरण परत में। एक Messaging Mapper एक application के अंदर, objects और संदेशों के बीच बदलता है। और एक [डेटा ट्रांसफ़र ऑब्जेक्ट](../डेटा-ट्रांसफ़र-ऑब्जेक्ट/) एक सीमा पार करने के लिए एक निष्क्रिय डेटा संरचना है; एक Messaging Mapper में संदेश body टाइप अक्सर एक DTO है, और mapper वह कोड है जो उसे भरता और पढ़ता है। Fowler का सामान्य [मैपर](../मैपर/) पैटर्न किन्हीं दो स्वतंत्र उप-सिस्टम के बीच वही अलग करने वाली भूमिका वर्णित करता है।

## संरचना

```mermaid
flowchart LR
    subgraph Domain
        O[Order] --> L[OrderLine]
        O --> C[Customer]
        L --> P[Product]
    end
    subgraph Mapper
        M[OrderMessageMapper]
    end
    subgraph Messaging
        G[Messaging Gateway] --> CH[(orders.placed channel)]
    end
    O -. read via public API .-> M
    M -- OrderPlacedMessage --> G
    CH -- OrderPlacedMessage --> M2[OrderMessageMapper in receiver]
    M2 -- builds via factories --> D2[Receiver's domain objects]
```

भेजने वाली ओर, mapper object graph के उन भागों पर चलता है जो अनुबंध को चाहिए और एक सपाट संदेश बनाता है: ऑर्डर ID और योग, हर पंक्ति का एक snapshot, और केवल ग्राहक की ID। gateway उसे भेजता है। प्राप्त करने वाली ओर, एक mapper (संभवतः एक अलग class, एक अलग सर्विस में, एक अलग domain मॉडल के लिए) संदेश पढ़ता है और प्राप्तकर्ता के अपने objects बनाता है।

## उदाहरण

नीचे की domain classes invariants वाली सादी TypeScript हैं। वे messaging से कुछ import नहीं करतीं।

```typescript
// domain/order.ts
export class Money {
  private constructor(readonly amountMinor: number, readonly currency: string) {}
  static of(amountMinor: number, currency: string): Money {
    if (!Number.isInteger(amountMinor)) throw new Error("Money must be in whole minor units");
    return new Money(amountMinor, currency);
  }
  times(n: number): Money { return Money.of(this.amountMinor * n, this.currency); }
  plus(other: Money): Money {
    if (other.currency !== this.currency) throw new Error("Currency mismatch");
    return Money.of(this.amountMinor + other.amountMinor, this.currency);
  }
}

export interface Product { readonly sku: string; readonly name: string; readonly weightGrams: number }
export interface Customer { readonly id: string; readonly email: string; readonly loyaltyTier: "none" | "silver" | "gold" }

export class OrderLine {
  constructor(readonly product: Product, readonly quantity: number, readonly unitPrice: Money) {
    if (quantity <= 0) throw new Error("Quantity must be positive");
  }
  get subtotal(): Money { return this.unitPrice.times(this.quantity); }
}

export class Order {
  private constructor(
    readonly id: string,
    readonly customer: Customer,
    readonly lines: readonly OrderLine[],
    readonly placedAt: Date,
  ) {}

  static place(id: string, customer: Customer, lines: OrderLine[], placedAt = new Date()): Order {
    if (lines.length === 0) throw new Error("An order needs at least one line");
    return new Order(id, customer, lines, placedAt);
  }

  get total(): Money {
    return this.lines.map((l) => l.subtotal).reduce((a, b) => a.plus(b));
  }
}
```

संदेश अनुबंध एक अलग, versioned टाइप है। mapper दोनों दिशाओं में रूपांतरण का मालिक है, पंक्ति snapshots embed करते हुए और ग्राहक को ID से संदर्भित करते हुए।

```typescript
// integration/order-placed.mapper.ts
import { Money, Order, OrderLine, type Customer, type Product } from "../domain/order";

export interface OrderPlacedMessageV1 {
  headers: { "message-type": "OrderPlaced"; "schema-version": "1"; "message-id": string };
  body: {
    orderId: string;
    customerId: string;
    placedAt: string;
    currency: string;
    totalMinor: number;
    lines: { sku: string; name: string; quantity: number; unitPriceMinor: number }[];
  };
}

export interface ReferenceResolver {
  customerById(id: string): Promise<Customer>;
  productBySku(sku: string): Promise<Product>;
}

export class OrderPlacedMapper {
  constructor(private readonly newMessageId: () => string) {}

  toMessage(order: Order): OrderPlacedMessageV1 {
    const total = order.total;
    return {
      headers: { "message-type": "OrderPlaced", "schema-version": "1", "message-id": this.newMessageId() },
      body: {
        orderId: order.id,
        customerId: order.customer.id, // reference, not the whole customer
        placedAt: order.placedAt.toISOString(),
        currency: total.currency,
        totalMinor: total.amountMinor,
        lines: order.lines.map((line) => ({
          sku: line.product.sku,
          name: line.product.name,  // snapshot for display, in case the name changes later
          quantity: line.quantity,
          unitPriceMinor: line.unitPrice.amountMinor,
        })),
      },
    };
  }

  async fromMessage(message: OrderPlacedMessageV1, resolve: ReferenceResolver): Promise<Order> {
    if (message.headers["schema-version"] !== "1") {
      throw new Error(`Unsupported OrderPlaced schema ${message.headers["schema-version"]}`);
    }
    const { body } = message;
    const customer = await resolve.customerById(body.customerId);
    const lines = await Promise.all(
      body.lines.map(async (l) =>
        new OrderLine(await resolve.productBySku(l.sku), l.quantity, Money.of(l.unitPriceMinor, body.currency)),
      ),
    );
    const order = Order.place(body.orderId, customer, lines, new Date(body.placedAt));
    if (order.total.amountMinor !== body.totalMinor) {
      throw new Error(`Total mismatch for order ${body.orderId}`);
    }
    return order;
  }
}
```

भेजने वाला कोड mapper को एक gateway के साथ जोड़ता है, और कोई दूसरे के अंदरूनी हिस्से नहीं जानता:

```typescript
import { randomUUID } from "node:crypto";
import type { Order } from "../domain/order";
import { OrderPlacedMapper, type OrderPlacedMessageV1 } from "./order-placed.mapper";

interface OrderEventsGateway { publish(message: OrderPlacedMessageV1): Promise<void> }

export async function placeOrder(
  order: Order,
  mapper: OrderPlacedMapper,
  events: OrderEventsGateway,
): Promise<void> {
  // ...persist the order first...
  await events.publish(mapper.toMessage(order));
}

const mapper = new OrderPlacedMapper(randomUUID);
```

देखें कि mapper ने क्या तय किया। ग्राहक का ईमेल और loyalty स्तर ऑर्डर सर्विस के अंदर रहते हैं। प्रोडक्ट नाम एक snapshot के रूप में कॉपी होते हैं क्योंकि एक रसीद को वह दिखाना चाहिए जो ग्राहक ने देखा, भले ही कैटलॉग कल बदल जाए। योग सुविधा के लिए भेजा जाता है और वापस आते समय जाँचा जाता है, जो mapping बग्स को जल्दी पकड़ता है। पुनर्निर्माण `Order.place` और `OrderLine` constructor से गुज़रता है, इसलिए एक विकृत संदेश ऐसा ऑर्डर नहीं बना सकता जो domain के invariants का उल्लंघन करे।

## कब उपयोग करें

- आपके पास एक सार्थक domain मॉडल (व्यवहार और invariants वाले objects) है और उसके डेटा का messaging के ज़रिए आदान-प्रदान करना है।
- domain मॉडल के विकसित होने पर संदेश अनुबंध को स्थिर रहना चाहिए, या उलटा।
- domain objects संदर्भों, संग्रहों, या गणना किए मानों के साथ graphs बनाते हैं जो एक संदेश पर एक-से-एक मैप नहीं होते।
- आपको सटीक रूप से नियंत्रित करना है कि गोपनीयता, आकार, या अनुबंध कारणों से कौन सा डेटा सर्विस से बाहर जाता है।
- कई संदेश टाइप एक ही domain objects से बनते हैं, और आप वह ज्ञान एक टेस्ट योग्य जगह में चाहते हैं।

## कब उपयोग न करें

- application के पास कोई वास्तविक domain मॉडल नहीं, और उसका डेटा पहले से एक सादा रिकॉर्ड है जो संदेश से मेल खाता है। एक अकेला टाइप और एक validator पर्याप्त हैं।
- आप applications के बीच संदेश से संदेश बदल रहे हैं। वह एक [मैसेज ट्रांसलेटर](../मैसेज-ट्रांसलेटर/) है, आमतौर पर application के बाहर।
- एक schema (Protocol Buffers, Avro, OpenAPI) से बना कोड पहले से संदेश टाइप देता है, और आपका domain इतना पतला है कि उन्हें बिना हानि सीधे उपयोग किया जा सके।
- एक एक-बार की script या prototype जहाँ coupling लागत कभी नहीं चुकाई जाएगी।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| domain मॉडल messaging और serialization चिंताओं से मुक्त रहता है | प्रति संदेश टाइप लिखने और सिंक में रखने को एक और class |
| सर्विस से क्या बाहर जाता है उस पर स्पष्ट नियंत्रण | mapping कोड दोहरावपूर्ण है और सूक्ष्म रूप से ग़लत करना आसान है |
| अनुबंध और मॉडल स्वतंत्र रूप से विकसित हो सकते हैं | प्राप्ति पर संदर्भ resolve करने को अतिरिक्त lookups चाहिए हो सकते हैं |
| पुनर्निर्माण domain factories और invariants से गुज़रता है | एक ही अवधारणा के दो प्रतिनिधित्व नए लोगों को भ्रमित कर सकते हैं |
| mapping लॉजिक को अलग से unit test करना आसान है | reflection से mapping boilerplate घटाती है लेकिन छिपा coupling फिर से लाती है |

केंद्रीय तनाव decoupling और दोहराव के बीच है। एक mapper का मतलब है फ़ील्ड दर फ़ील्ड एक रूपांतरण लिखना जो एक सामान्य serializer एक कॉल में करता। वह दोहराव एक ऐसे domain मॉडल की क़ीमत है जो सदस्यों को तोड़े बिना बदल सकता है, और एक ऐसे अनुबंध की जो केवल वही उजागर करता है जो उसे करना चाहिए। इसे वहाँ चुकाएँ जहाँ domain समृद्ध है और अनुबंध साझा है; वहाँ छोड़ें जहाँ डेटा एक सरल रिकॉर्ड है जो वैसे भी wire पर होना चाहिए।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **प्रति फ़ील्ड embed या संदर्भ तय करें**, और निर्णय को अनुबंध दस्तावेज़ीकरण में लिखें। इवेंट के क्षण का वर्णन करने वाले मानों का snapshot लें; उन entities को संदर्भित करें जिन्हें प्राप्तकर्ता देख सकते हैं।
- **अनुबंध का वर्ज़न करें, domain का नहीं।** एक header में एक schema version रखें, mapper को वर्तमान वर्ज़न बनाने दें, और उसे migrations के दौरान पुराने versions पढ़ने दें।
- **सीमा के पार reflection-आधारित mapping से बचें।** नाम से फ़ील्ड कॉपी करने वाले सामान्य mappers चुपचाप हर निजी फ़ील्ड के नाम बदलाव को एक तोड़ने वाले बदलाव में बदल देते हैं।
- **round-trip टेस्ट अधिकांश बग पकड़ते हैं।** एक object को एक संदेश में और वापस मैप करें, फिर तुलना करें। भटकाव पकड़ने के लिए production से fixture संदेश (व्यक्तिगत डेटा हटाकर) जोड़ें।
- **mappers को stateless रखें।** resolvers और ID generators अंदर पास करें, ताकि mapping निर्धारक और टेस्ट करने में आसान हो।
- **एक gateway के साथ जोड़ें।** एक [मैसेजिंग गेटवे](../मैसेजिंग-गेटवे/) संभालता है कि संदेश कहाँ और कैसे यात्रा करते हैं; mapper संभालता है कि उनमें क्या है।
- **सही संदेश शैली चुनें।** एक [इवेंट मैसेज](../इवेंट-मैसेज/) आमतौर पर एक न्यूनतम snapshot ढोता है; एक [डॉक्यूमेंट मैसेज](../डॉक्यूमेंट-मैसेज/) एक पूर्ण प्रतिनिधित्व ढोता है। mapper को वह इरादा दर्शाना चाहिए।

## ज्ञात उपयोग

- स्प्रिंग के message converters, जैसे Spring JMS और Spring Integration द्वारा उपयोग किए `MessageConverter` कार्यान्वयन, जावा objects और broker संदेशों के बीच mapping भूमिका लागू करते हैं।
- अपाचे कैमल के type converters और data formats जावा objects और JSON या XML जैसी संदेश bodies के बीच मैप करते हैं।
- जावा मैसेज सर्विस (JMS) `ObjectMessage` विपरीत दृष्टिकोण दर्शाता है, पूरे जावा objects को serialize करते हुए, और व्यापक रूप से हतोत्साहित है क्योंकि यह प्राप्तकर्ताओं को भेजने वाले की classes से जोड़ता है।
- domain-driven design का अभ्यास करने वाली टीमें आमतौर पर aggregates से एकीकरण इवेंट तक स्पष्ट mappers लिखती हैं, अक्सर एक hexagonal आर्किटेक्चर की infrastructure परत में।

## संबंधित पैटर्न

- [डेटा मैपर](../डेटा-मैपर/): डेटाबेस समकक्ष; objects और tables के बीच मैप करता है जबकि दोनों को स्वतंत्र रखता है।
- [मैपर](../मैपर/): दो स्वतंत्र उप-सिस्टम के बीच एक मध्यस्थ object के लिए Fowler का सामान्य पैटर्न।
- [मैसेजिंग गेटवे](../मैसेजिंग-गेटवे/): संदेश भेजता और प्राप्त करता है; आमतौर पर रूपांतरण एक mapper को सौंपता है।
- [मैसेज ट्रांसलेटर](../मैसेज-ट्रांसलेटर/): object से संदेश के बजाय, applications के बीच संदेश से संदेश बदलता है।
- [डेटा ट्रांसफ़र ऑब्जेक्ट](../डेटा-ट्रांसफ़र-ऑब्जेक्ट/): वह निष्क्रिय संरचना जो अक्सर संदेश body टाइप का काम करती है।
- [डॉक्यूमेंट मैसेज](../डॉक्यूमेंट-मैसेज/): डेटा ढोने वाला एक संदेश; इसकी सामग्री आमतौर पर एक mapper बनाता है।
- [इवेंट मैसेज](../इवेंट-मैसेज/): कुछ होने की घोषणा करने वाला एक संदेश; mappers तय करते हैं कि यह कितनी स्टेट ढोता है।
- [कैनोनिकल डेटा मॉडल](../कैनोनिकल-डेटा-मॉडल/): जब संदेश अनुबंध canonical हो, तो mapper domain objects को सीधे उसमें अनुवाद करता है।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। अध्याय 10, “Messaging Endpoints”, Messaging Mapper का परिचय देता है।
- Gregor Hohpe और Bobby Woolf, “Messaging Mapper”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessagingMapper.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, “Data Mapper”। <https://martinfowler.com/eaaCatalog/dataMapper.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, “Mapper”। <https://martinfowler.com/eaaCatalog/mapper.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, “Data Transfer Object”। <https://martinfowler.com/eaaCatalog/dataTransferObject.html>
- Apache Camel दस्तावेज़ीकरण, “Messaging Mapper”। <https://camel.apache.org/components/latest/eips/messaging-mapper.html>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013। अध्याय 13 messaging के साथ bounded contexts के एकीकरण को कवर करता है।
- Wikipedia, “Object–relational impedance mismatch”। <https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch>
- Wikipedia, “Serialization”। <https://en.wikipedia.org/wiki/Serialization>
