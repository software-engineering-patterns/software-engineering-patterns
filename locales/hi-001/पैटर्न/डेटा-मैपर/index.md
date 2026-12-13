---
title: डेटा मैपर
slug: डेटा-मैपर
category: enterprise-application
kind: pattern
summary: mapper ऑब्जेक्ट की एक परत जो डोमेन ऑब्जेक्ट और डेटाबेस के बीच डेटा ले जाती है जबकि हर एक को दूसरे से अनजान रखती है।
aliases:
  - डेटा मैपर
  - Data Mapper
tags:
  - persistence
  - object-relational-mapping
  - databases
  - orm
  - layering
related:
  - एक्टिव-रिकॉर्ड
  - रिपॉज़िटरी
  - यूनिट-ऑफ़-वर्क
  - आइडेंटिटी-मैप
  - डोमेन-मॉडल
  - मेटाडेटा-मैपिंग
  - मैपर
  - टेबल-डेटा-गेटवे
---
# डेटा मैपर

## सारांश

एक Data Mapper एक अलग ऑब्जेक्ट है जिसका एकमात्र काम इन-मेमोरी डोमेन ऑब्जेक्ट और डेटाबेस टेबल के बीच डेटा स्थानांतरित करना है। डोमेन ऑब्जेक्ट बिज़नेस लॉजिक रखते हैं और SQL के बारे में कुछ नहीं जानते; डेटाबेस स्कीमा ऑब्जेक्ट के बारे में कुछ नहीं जानता; mapper दोनों के बीच अनुवाद करता है। यह ऑब्जेक्ट पर ही persistence रखने से अधिक कोड लेता है, और बदले में यह डोमेन मॉडल और स्कीमा दोनों को वह आकार लेने देता है जो उन्हें उपयुक्त हो।

## उद्देश्य

इन-मेमोरी ऑब्जेक्ट मॉडल को डेटाबेस स्कीमा से अलग करें, ताकि हर एक स्वतंत्र रूप से विकसित हो सके और डोमेन लॉजिक persistence के किसी ज्ञान के बिना लिखा और टेस्ट किया जा सके।

## समस्या

आपका ऑर्डर डोमेन अपनी टेबल से बड़ा हो गया है। एक ऑर्डर में पंक्तियाँ हैं; हर पंक्ति में एक SKU (stock keeping unit), एक मात्रा, और एक इकाई क़ीमत है; क़ीमतें एक मुद्रा के साथ पैसे के मान हैं, कभी नंगी संख्याएँ नहीं; ऑर्डर कुल उसकी पंक्तियों से व्युत्पन्न है; और एक ऑर्डर देना ऐसे नियम लागू करता है जो सभी पंक्तियों को एक साथ देखते हैं। कोड में आप एक `Order` ऑब्जेक्ट चाहते हैं जो `OrderLine` ऑब्जेक्ट की एक सूची रखे और एक `Money` [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/) का उपयोग करे।

इस बीच, डेटाबेस में एक `orders` टेबल और एक `order_lines` टेबल है, क़ीमतें दो कॉलम (`unit_price_cents` और `currency`) के रूप में संग्रहीत हैं, और पंक्तियों को क्रम में रखने के लिए एक position कॉलम है। दूसरे रिपोर्टिंग जॉब वही टेबल पढ़ते हैं, इसलिए आप उन्हें अपनी क्लास के अनुरूप नया आकार नहीं दे सकते।

[एक्टिव रिकॉर्ड](../एक्टिव-रिकॉर्ड/) के साथ, हर क्लास को एक टेबल को प्रतिबिंबित करना होगा, इसलिए `Money` एक वास्तविक ऑब्जेक्ट के रूप में मौजूद नहीं हो सकता, `Order` बस अपनी पंक्तियों का मालिक नहीं हो सकता, और “एक ऑर्डर को कम से कम एक पंक्ति चाहिए” नियम के हर टेस्ट को एक डेटाबेस चाहिए। आकार अब मेल नहीं खाते। ऑब्जेक्ट के ग्राफ़ और पंक्तियों के सेट के बीच यह असंगति [object-relational impedance mismatch](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch) है, और आपको इसे हल करने के लिए एक जगह चाहिए जो डोमेन ऑब्जेक्ट के अंदर न हो।

## संदर्भ और प्रभावी कारक

- **समृद्ध डोमेन लॉजिक सादे ऑब्जेक्ट का हक़दार है।** ऑर्डर के बारे में नियम सामान्य क्लास, संग्रह, और वैल्यू ऑब्जेक्ट से व्यक्त करने योग्य और मिलीसेकंड में टेस्ट योग्य होने चाहिए।
- **स्कीमा की अपनी बाधाएँ हैं।** normalization, लेगेसी कॉलम, रिपोर्टिंग ज़रूरतें, और एक ही डेटाबेस के दूसरे उपभोक्ता टेबल को आकार देते हैं।
- **अनुवाद वास्तविक काम है।** वैल्यू ऑब्जेक्ट को कॉलम में बाँटना, child संग्रह जोड़ना, और टाइप बदलना कहीं न कहीं होना होगा।
- **अधिक परतों का मतलब अधिक कोड।** हर aggregate के लिए एक mapper ऑब्जेक्ट पर मेथड से लिखने और बनाए रखने के लिए अधिक है।
- **persistence चिंताएँ ग़ायब नहीं होतीं।** बदलाव ट्रैकिंग, पहचान, lazy loading, और ट्रांज़ैक्शन अब भी संभालने होंगे, अब ऑब्जेक्ट के बाहर।
- **निर्भरताओं को अंदर की ओर इशारा करना चाहिए।** बिज़नेस कोड को डेटाबेस कोड इम्पोर्ट नहीं करना चाहिए; persistence परत डोमेन पर निर्भर हो सकती है, उल्टा नहीं।

## समाधान

हर डोमेन क्लास या [एग्रीगेट](../एग्रीगेट/) के लिए एक mapper लाएँ। mapper:

- **लोड करता है**: क्वेरी चलाता है, पंक्तियाँ पढ़ता है, और child संग्रह और वैल्यू ऑब्जेक्ट सहित पूरी तरह बने डोमेन ऑब्जेक्ट बनाता है।
- **सहेजता है**: एक डोमेन ऑब्जेक्ट की स्टेट पढ़ता है और उसे उतनी टेबल में inserts, updates, और deletes के रूप में लिखता है जितनी में वह फैला है।
- **खोजता है**: `findById` या `findPlacedBetween` जैसी क्वेरी मेथड देता है जो डोमेन ऑब्जेक्ट लौटाती हैं, पंक्तियाँ नहीं।

प्रतिभागी ये हैं:

- **डोमेन ऑब्जेक्ट**: स्टेट और व्यवहार वाली सादी क्लास, mapper या डेटाबेस के किसी रेफ़रेंस के बिना। उन्हें निर्माण नियम फिर से चलाए बिना संग्रहीत स्टेट से फिर से बनने का एक तरीका चाहिए, जैसे एक `reconstitute` फ़ैक्टरी।
- **Data mapper**: अनुवादक। यह डोमेन क्लास और डेटाबेस दोनों पर निर्भर है, और कोई उस पर निर्भर नहीं।
- **डेटाबेस**: टेबल, कनेक्शन, ट्रांज़ैक्शन।
- **सहायक पैटर्न**, जिन्हें अधिकांश वास्तविक mappers जोड़ते हैं: एक [आइडेंटिटी मैप](../आइडेंटिटी-मैप/) ताकि हर पंक्ति हर सत्र में केवल एक बार लोड हो, बदला हुआ ट्रैक करने और उसे एक ट्रांज़ैक्शन में लिखने के लिए एक [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/), संबंधों के लिए [लेज़ी लोड](../लेज़ी-लोड/), और हर ऑब्जेक्ट को उसकी पंक्ति से जोड़ने के लिए [आइडेंटिटी फ़ील्ड](../आइडेंटिटी-फ़ील्ड/)।

इसके पड़ोसियों से अंतर स्पष्ट करने लायक है। एक [टेबल डेटा गेटवे](../टेबल-डेटा-गेटवे/) या [रो डेटा गेटवे](../रो-डेटा-गेटवे/) भी SQL छिपाता है, लेकिन यह टेबल के आकार के रिकॉर्ड लौटाता है, और कॉलर अब भी उनसे डोमेन ऑब्जेक्ट बनाता है। एक Data Mapper डोमेन ऑब्जेक्ट लौटाता है। एक [रिपॉज़िटरी](../रिपॉज़िटरी/) एक स्तर ऊपर बैठता है: यह डोमेन शब्दों (“सभी अतिदेय ऑर्डर”) में एक संग्रह-जैसा इंटरफ़ेस प्रस्तुत करता है और आमतौर पर नीचे एक या अधिक data mappers से लागू होता है। Data Mapper सामान्य [मैपर](../मैपर/) पैटर्न का एक विशेषीकरण है, जो किन्हीं भी दो उपप्रणालियों को जोड़ता है जिन्हें एक-दूसरे से अनजान रहना होगा।

## संरचना

```mermaid
classDiagram
    class Order {
        +id: string
        +customerId: string
        +lines: OrderLine[]
        +total: Money
        +addLine(sku, price, qty)
        +place(now)
        +reconstitute(state)$ Order
    }
    class OrderLine {
        +sku: string
        +unitPrice: Money
        +quantity: number
    }
    class OrderMapper {
        +findById(id) Order
        +save(order)
        -toDomain(orderRow, lineRows) Order
    }
    class Database {
        +query(sql, params)
        +transaction(work)
    }
    Order *-- OrderLine
    OrderMapper ..> Order : builds and reads
    OrderMapper --> Database : SQL
```

एप्लिकेशन mapper से एक ऑर्डर माँगता है। mapper `orders` और `order_lines` को क्वेरी करता है, फिर ऑब्जेक्ट ग्राफ़ फिर से बनाने के लिए `Order.reconstitute` कॉल करता है। एप्लिकेशन ऑर्डर पर डोमेन मेथड कॉल करता है, जो कभी डेटाबेस को नहीं छूतीं। जब यह पूरा हो जाता है, तो यह ऑर्डर को mapper के `save` को वापस सौंपता है, जो ऑर्डर पंक्ति और उसकी पंक्तियों को एक ट्रांज़ैक्शन में लिखता है। तीर mapper से डोमेन और डेटाबेस की ओर इशारा करते हैं, कभी डोमेन से बाहर की ओर नहीं।

## उदाहरण

डोमेन मॉड्यूल persistence से कुछ भी इम्पोर्ट नहीं करता।

```typescript
// domain/order.ts
export class Money {
  constructor(readonly cents: number, readonly currency: string) {
    if (!Number.isInteger(cents)) throw new Error("Money must be whole cents");
  }
  static zero(currency: string): Money {
    return new Money(0, currency);
  }
  add(other: Money): Money {
    if (other.currency !== this.currency) throw new Error("Currency mismatch");
    return new Money(this.cents + other.cents, this.currency);
  }
  times(quantity: number): Money {
    return new Money(this.cents * quantity, this.currency);
  }
}

export class OrderLine {
  constructor(readonly sku: string, readonly unitPrice: Money, readonly quantity: number) {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new Error("Quantity must be positive");
  }
  get total(): Money {
    return this.unitPrice.times(this.quantity);
  }
}

export type OrderStatus = "draft" | "placed";

export interface OrderState {
  id: string;
  customerId: string;
  currency: string;
  status: OrderStatus;
  placedAt: Date | null;
  lines: OrderLine[];
}

export class Order {
  private constructor(private state: OrderState) {}

  static create(customerId: string, currency: string): Order {
    return new Order({ id: crypto.randomUUID(), customerId, currency, status: "draft", placedAt: null, lines: [] });
  }

  // For mappers only: rebuild from storage without re-running creation rules.
  static reconstitute(state: OrderState): Order {
    return new Order({ ...state, lines: [...state.lines] });
  }

  get id(): string { return this.state.id; }
  get customerId(): string { return this.state.customerId; }
  get currency(): string { return this.state.currency; }
  get status(): OrderStatus { return this.state.status; }
  get placedAt(): Date | null { return this.state.placedAt; }
  get lines(): readonly OrderLine[] { return this.state.lines; }

  get total(): Money {
    return this.state.lines.reduce((sum, line) => sum.add(line.total), Money.zero(this.currency));
  }

  addLine(sku: string, unitPrice: Money, quantity: number): void {
    if (this.status !== "draft") throw new Error("Order is no longer editable");
    if (unitPrice.currency !== this.currency) throw new Error("Currency mismatch");
    this.state.lines.push(new OrderLine(sku, unitPrice, quantity));
  }

  place(now: Date): void {
    if (this.status !== "draft") throw new Error("Order already placed");
    if (this.state.lines.length === 0) throw new Error("Order has no lines");
    this.state.status = "placed";
    this.state.placedAt = now;
  }
}
```

mapper persistence परत में रहता है और दोनों पक्षों को जानता है।

```typescript
// persistence/order-mapper.ts
import { Money, Order, OrderLine, type OrderStatus } from "../domain/order";

export interface Database {
  query<Row>(sql: string, params?: readonly unknown[]): Promise<Row[]>;
  transaction<T>(work: (tx: Database) => Promise<T>): Promise<T>;
}

interface OrderRow {
  id: string;
  customer_id: string;
  currency: string;
  status: OrderStatus;
  placed_at: Date | null;
}

interface OrderLineRow {
  sku: string;
  unit_price_cents: number;
  currency: string;
  quantity: number;
}

export class OrderMapper {
  constructor(private readonly db: Database) {}

  async findById(id: string): Promise<Order | null> {
    const [orderRow] = await this.db.query<OrderRow>(
      "SELECT id, customer_id, currency, status, placed_at FROM orders WHERE id = $1",
      [id],
    );
    if (!orderRow) return null;
    const lineRows = await this.db.query<OrderLineRow>(
      "SELECT sku, unit_price_cents, currency, quantity FROM order_lines WHERE order_id = $1 ORDER BY position",
      [id],
    );
    return this.toDomain(orderRow, lineRows);
  }

  async save(order: Order): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO orders (id, customer_id, currency, status, placed_at)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, placed_at = EXCLUDED.placed_at`,
        [order.id, order.customerId, order.currency, order.status, order.placedAt],
      );
      // Lines are owned by the order, so replace them wholesale.
      await tx.query("DELETE FROM order_lines WHERE order_id = $1", [order.id]);
      for (const [position, line] of order.lines.entries()) {
        await tx.query(
          "INSERT INTO order_lines (order_id, position, sku, unit_price_cents, currency, quantity) " +
            "VALUES ($1, $2, $3, $4, $5, $6)",
          [order.id, position, line.sku, line.unitPrice.cents, line.unitPrice.currency, line.quantity],
        );
      }
    });
  }

  private toDomain(row: OrderRow, lineRows: OrderLineRow[]): Order {
    return Order.reconstitute({
      id: row.id,
      customerId: row.customer_id,
      currency: row.currency,
      status: row.status,
      placedAt: row.placed_at,
      lines: lineRows.map(
        (l) => new OrderLine(l.sku, new Money(l.unit_price_cents, l.currency), l.quantity),
      ),
    });
  }
}
```

एक एप्लिकेशन सर्विस उन्हें एक साथ जोड़ती है, और डोमेन के एक unit test को बिल्कुल डेटाबेस नहीं चाहिए:

```typescript
async function placeOrder(mapper: OrderMapper, orderId: string): Promise<void> {
  const order = await mapper.findById(orderId);
  if (!order) throw new Error(`Order ${orderId} not found`);
  order.place(new Date());
  await mapper.save(order);
}

// In a test: pure domain, no mapper, no SQL.
const order = Order.create("cust-17", "USD");
order.addLine("SKU-RED-MUG", new Money(1_250, "USD"), 2);
order.place(new Date("2026-03-01T10:00:00Z"));
console.assert(order.total.cents === 2_500);
```

पंक्तियों को डिलीट और फिर से डालना mapper को छोटा रखता है। एक प्रोडक्शन mapper आमतौर पर पंक्तियों का अंतर निकालेगा, या एक [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/) पर निर्भर करेगा जो ठीक जानता है कि कौन सी बदलीं।

## कब उपयोग करें

- डोमेन मॉडल इतना समृद्ध है कि उसका आकार स्कीमा से भिन्न होना चाहिए: वैल्यू ऑब्जेक्ट, child संग्रह वाले aggregates, इनहेरिटेंस, या गणित स्टेट।
- आप बिज़नेस नियमों का जल्दी और डेटाबेस के बिना unit test करना चाहते हैं।
- स्कीमा साझा, लेगेसी, या दूसरे उपभोक्ताओं के लिए ट्यून किया गया है, और आपके ऑब्जेक्ट उसके बंधक नहीं होने चाहिए।
- आप एक परतदार या hexagonal आर्किटेक्चर का पालन करते हैं जिसमें डोमेन को इन्फ्रास्ट्रक्चर पर निर्भर नहीं होना चाहिए।
- आप एक object-relational mapping (ORM) लाइब्रेरी का उपयोग करते हैं जो पहले से पैटर्न लागू करती है, इसलिए अतिरिक्त परत की लागत ज़्यादातर आपके लिए चुकाई गई है।

## कब उपयोग न करें

- ऑब्जेक्ट और टेबल एक-से-एक मेल खाते हैं और लॉजिक पतला है। [एक्टिव रिकॉर्ड](../एक्टिव-रिकॉर्ड/) कोड के एक अंश के साथ आपको वही परिणाम देता है।
- बिल्कुल कोई डोमेन मॉडल नहीं, केवल रिपोर्ट या डेटा पाइपलाइन। सीधे SQL, या एक [टेबल डेटा गेटवे](../टेबल-डेटा-गेटवे/) उपयोग करें।
- टीम छोटी है, समय सीमा कम है, और कोई हाथ से लिखी मैपिंग परत बनाए नहीं रखेगा। एक आधा-बना data mapper एक साफ़ Active Record से बदतर है।
- प्रदर्शन-महत्वपूर्ण पठन को हाथ से ट्यून किया SQL चाहिए जो ठीक वही लौटाए जो एक स्क्रीन दिखाती है। ऐसे read models जो डोमेन को पूरी तरह छोड़ देते हैं ([कमांड क्वेरी रिस्पॉन्सिबिलिटी सेग्रीगेशन](../कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन/) देखें) बेहतर फ़िट हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| डोमेन ऑब्जेक्ट सादे, केंद्रित, और डेटाबेस के बिना टेस्ट योग्य हैं | कोड की एक अतिरिक्त परत, अक्सर हर aggregate के लिए एक mapper |
| ऑब्जेक्ट मॉडल और स्कीमा स्वतंत्र रूप से विकसित होते हैं | मैपिंग कोड दोहरावपूर्ण है और सूक्ष्म बग का एक स्रोत |
| डोमेन इन्फ्रास्ट्रक्चर पर निर्भर नहीं | encapsulation पर दबाव: mappers को निजी स्टेट पढ़नी और फिर से बनानी होती है |
| अटपटे या लेगेसी स्कीमा मैप कर सकता है | वास्तविक कार्यान्वयनों को identity maps, units of work, और lazy loading चाहिए |
| persistence तकनीक mapper के पीछे बदल सकती है | कौन सा SQL कब चलता है इस पर तर्क करना कठिन, ख़ासकर एक ORM के साथ |

केंद्रीय तनाव स्वतंत्रता और लागत के बीच है। Data Mapper आपको एक ऐसा डोमेन मॉडल ख़रीदता है जो डेटाबेस का कुछ नहीं देनदार, और वह स्वतंत्रता ठीक तब फल देती है जब डोमेन जटिल और दीर्घजीवी हो। सरल एप्लिकेशन के लिए, वही स्वतंत्रता ओवरहेड है: आप दो आकारों के बीच अनुवाद के लिए भुगतान करते हैं जो शुरू से एक ही थे। एक दूसरा, शांत तनाव encapsulation है। mapper को हर फ़ील्ड पढ़नी होगी और constructors के बिज़नेस नियम चलाए बिना ऑब्जेक्ट फिर से बनाने होंगे, इसलिए आपको `reconstitute`, एक memento, या reflection जैसा एक जानबूझकर पिछला दरवाज़ा चाहिए। एक चुनें, उसका दस्तावेज़ीकरण करें, और उसे एप्लिकेशन कोड से बाहर रखें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **aggregates मैप करें, टेबल नहीं।** हर aggregate root के लिए एक mapper लिखें और उसे child टेबल संभालने दें। `order_lines` को अलग से मैप करना आंशिक सहेजने को आमंत्रित करता है।
- **डोमेन को एक पुनर्गठन रास्ता दें।** संग्रहीत स्टेट स्वीकार करने वाली एक स्थैतिक फ़ैक्टरी, या एक [मेमेंटो](../मेमेंटो/), लोड किए गए डेटा पर निर्माण नियम (जैसे “नए ऑर्डर ड्राफ़्ट के रूप में शुरू होते हैं”) चलाने से बचाती है।
- **जल्दी एक identity map जोड़ें।** इसके बिना, एक ही ऑर्डर को दो बार लोड करना दो ऑब्जेक्ट और बाद में परस्पर विरोधी लेखन देता है।
- **बड़े मॉडल के लिए जनरेट की गई मैपिंग को प्राथमिकता दें।** हाथ से लिखे mappers मुट्ठी भर क्लास के लिए स्पष्ट हैं; उससे आगे, एक ORM या एक कोड जनरेटर के ज़रिए [मेटाडेटा मैपिंग](../मेटाडेटा-मैपिंग/) उपयोग करें।
- **लोडिंग के बारे में स्पष्ट रहें।** हर क्वेरी के लिए तय करें कि संबंध eagerly लोड होते हैं या [लेज़ी लोड](../लेज़ी-लोड/) के ज़रिए, और N+1 क्वेरी के लिए सूची स्क्रीन टेस्ट करें।
- **mappers को एक वास्तविक डेटाबेस के विरुद्ध टेस्ट करें।** round-trip टेस्ट (सहेजो, लोड करो, तुलना करो) कॉलम गड़बड़ियाँ पकड़ते हैं जो type checks नहीं पकड़ सकते।

## ज्ञात उपयोग

- Java में Hibernate और Jakarta Persistence API (JPA) एक entity manager के ज़रिए सादी एंटिटी क्लास मैप करते हैं, जो mapper, identity map, और unit of work के रूप में काम करता है।
- .NET में Entity Framework Core एक `DbContext` के ज़रिए सादी क्लास मैप करता है।
- Python में SQLAlchemy का ORM सादी क्लास को टेबल से मैप करता है और उन्हें persistence मेथड से मुक्त रखता है।
- PHP के लिए Doctrine ORM एक स्पष्ट Data Mapper है, Laravel के Active Record शैली Eloquent के विपरीत।
- TypeScript के लिए TypeORM और MikroORM repositories और एक entity manager के ज़रिए एक Data Mapper शैली को सपोर्ट करते हैं।

## संबंधित पैटर्न

- [एक्टिव रिकॉर्ड](../एक्टिव-रिकॉर्ड/): मुख्य विकल्प, डोमेन ऑब्जेक्ट पर persistence रखता है; आकार मेल खाने पर सरल।
- [रिपॉज़िटरी](../रिपॉज़िटरी/): एक संग्रह-जैसा, डोमेन-सामने इंटरफ़ेस जो आमतौर पर data mappers के ऊपर बना होता है।
- [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/): बदले ऑब्जेक्ट ट्रैक करता है ताकि mappers उन्हें एक ट्रांज़ैक्शन में लिख सकें।
- [आइडेंटिटी मैप](../आइडेंटिटी-मैप/): सुनिश्चित करता है कि हर पंक्ति हर सत्र में ठीक एक ऑब्जेक्ट बने।
- [लेज़ी लोड](../लेज़ी-लोड/): mappers को संबंधों के उपयोग होने तक उनकी लोडिंग टालने देता है।
- [मेटाडेटा मैपिंग](../मेटाडेटा-मैपिंग/): मैपिंग को डेटा के रूप में वर्णित करता है ताकि सामान्य mappers हाथ से लिखे वालों की जगह लें।
- [डोमेन मॉडल](../डोमेन-मॉडल/): उस तरह का ऑब्जेक्ट मॉडल जो एक data mapper को उचित ठहराता है।
- [मैपर](../मैपर/): सामान्य पैटर्न जिसका Data Mapper persistence-विशिष्ट मामला है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। अध्याय 10 Data Mapper को परिभाषित करता है; अध्याय 11 और 12 इसका समर्थन करने वाले व्यवहारिक और संरचनात्मक पैटर्न को कवर करते हैं। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Data Mapper”, Catalog of Patterns of Enterprise Application Architecture। <https://martinfowler.com/eaaCatalog/dataMapper.html>
- Martin Fowler, “OrmHate”, martinfowler.com, 2012। <https://martinfowler.com/bliki/OrmHate.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। उन सीमाओं के रूप में aggregates और repositories जिनकी एक mapper सेवा करता है। <https://www.domainlanguage.com/ddd/>
- Harry Percival और Bob Gregory, *Architecture Patterns with Python*, O'Reilly Media, 2020। अध्याय 2 ORM निर्भरता को उलटता है ताकि डोमेन persistence-अनजान रहे। <https://www.cosmicpython.com/book/chapter_02_repository.html>
- SQLAlchemy दस्तावेज़ीकरण, “ORM Mapped Class Overview”। <https://docs.sqlalchemy.org/en/20/orm/mapping_styles.html>
- Microsoft, “Design the infrastructure persistence layer”, .NET Microservices: Architecture for Containerized .NET Applications। <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/infrastructure-persistence-layer-design>
- TypeORM दस्तावेज़ीकरण, “Active Record vs Data Mapper”। <https://typeorm.io/docs/guides/active-record-data-mapper/>
- Wikipedia, “Data mapper pattern”। <https://en.wikipedia.org/wiki/Data_mapper_pattern>
