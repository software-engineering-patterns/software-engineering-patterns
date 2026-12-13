---
title: वर्टिकल स्लाइस आर्किटेक्चर
slug: वर्टिकल-स्लाइस-आर्किटेक्चर
category: architecture
kind: pattern
summary: एक एप्लिकेशन को क्षैतिज तकनीकी परतों के बजाय अलग-अलग फ़ीचर या रिक्वेस्ट के आसपास व्यवस्थित करें, हर एक एक टुकड़ा जो एंडपॉइंट से डेटा एक्सेस तक सब कुछ का मालिक है।
aliases:
  - वर्टिकल स्लाइस आर्किटेक्चर
  - फ़ीचर स्लाइस
  - फ़ीचर फ़ोल्डर
  - Feature slices
  - Feature folders
tags:
  - code-organization
  - cohesion
  - coupling
  - cqrs
related:
  - लेयर्ड-आर्किटेक्चर
  - क्लीन-आर्किटेक्चर
  - कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन
  - ट्रांज़ैक्शन-स्क्रिप्ट
  - मीडिएटर
  - मॉड्यूलर-मोनोलिथ
  - डोमेन-मॉडल
  - हाई-कोहेज़न
---
# वर्टिकल स्लाइस आर्किटेक्चर

## सारांश

वर्टिकल स्लाइस आर्किटेक्चर एक एप्लिकेशन को तकनीकी परत के बजाय फ़ीचर के अनुसार संरचित करता है। सिस्टम द्वारा संभाली जाने वाली हर रिक्वेस्ट, जैसे “place order” या “get order summary”, एक टुकड़ा है जिसमें उसका अपना इनपुट मॉडल, सत्यापन, लॉजिक, डेटा एक्सेस, और प्रतिक्रिया है, आमतौर पर एक फ़ोल्डर या एक फ़ाइल में भी। टुकड़े एक-दूसरे के साथ यथासंभव कम साझा करते हैं, इसलिए एक फ़ीचर जोड़ने या बदलने का मतलब हर परत संपादित करने के बजाय एक टुकड़े को छूना है।

## अन्य नाम

फ़ीचर स्लाइस, फ़ीचर फ़ोल्डर। Jimmy Bogard ने अपने 2018 के लेख “Vertical Slice Architecture” में इस दृष्टिकोण को नाम दिया और वर्णन किया, अपनी MediatR लाइब्रेरी के साथ इसके वर्षों के उपयोग पर निर्माण करते हुए। यह “package by feature” से संबंधित है, लेकिन उससे संकीर्ण है।

## उद्देश्य

एक फ़ीचर के भीतर [cohesion](https://en.wikipedia.org/wiki/Cohesion_(computer_science)) को अधिकतम करें और फ़ीचर के बीच कपलिंग को न्यूनतम, ताकि हर बदलाव स्थानीय हो और हर टुकड़ा अपनी ज़रूरतों के लिए उपयुक्त सबसे सरल कार्यान्वयन उपयोग कर सके।

## समस्या

एक सामान्य परतदार ऑर्डर सिस्टम पर विचार करें: कंट्रोलर, सर्विस, रिपॉज़िटरी, और एंटिटी, हर एक अपने फ़ोल्डर या प्रोजेक्ट में। आपसे “ग्राहकों को चेकआउट पर एक गिफ़्ट कार्ड लागू करने दो” जोड़ने को कहा जाता है। आप `OrdersController` में एक एंडपॉइंट, `OrderService` में एक मेथड, `IOrderRepository` और उसके कार्यान्वयन में एक मेथड, `Order` एंटिटी में एक प्रॉपर्टी, और `OrderDto` में एक फ़ील्ड जोड़ते हैं। पाँच फ़ोल्डर में पाँच फ़ाइलें, जिनमें से अधिकांश पहले से सैकड़ों पंक्तियाँ लंबी हैं क्योंकि ऑर्डर क्षेत्र का हर फ़ीचर वर्षों से उनमें जोड़ता रहा है।

परतों ने हर प्रकार के कोड को खोजना आसान बनाया, लेकिन उन्होंने हर फ़ीचर को पूरे कोडबेस में फैला दिया। साझा सर्विस ढीले संबंधित मेथड के थैलों में बढ़ती हैं। गिफ़्ट कार्ड सपोर्ट करने के लिए `OrderService` में एक बदलाव रिफ़ंड तोड़ने का जोखिम रखता है, क्योंकि दोनों एक नए फ़्लैग के साथ एक ही मेथड का उपयोग करते हैं। केवल तीन कॉलम चाहने वाले पठन जटिल लेखन जैसी ही रिपॉज़िटरी और समृद्ध डोमेन ऑब्जेक्ट से गुज़रते हैं, इसलिए आप केवल एक सूची दिखाने के लिए एक aggregate लोड करते हैं और उसे दो बार मैप करते हैं। और [लेयर्ड आर्किटेक्चर](../लेयर्ड-आर्किटेक्चर/) का यह नियम कि हर रिक्वेस्ट को हर परत से गुज़रना होगा सबसे सरल ऑपरेशन में औपचारिकता जोड़ता है।

## संदर्भ और प्रभावी कारक

- **बदलाव आमतौर पर फ़ीचर-आकार के होते हैं।** प्रोडक्ट रिक्वेस्ट “यह क्षमता जोड़ो” के रूप में आती हैं, “डेटा एक्सेस परत बदलो” के रूप में नहीं।
- **फ़ीचर जटिलता में भिन्न होते हैं।** एक लुकअप स्क्रीन और एक मूल्य निर्धारण इंजन एक ही संरचना के हक़दार नहीं।
- **साझा एब्स्ट्रैक्शन कपलिंग आकर्षित करते हैं।** हर फ़ीचर द्वारा उपयोग की जाने वाली एक सामान्य रिपॉज़िटरी या सर्विस हर फ़ीचर को हर दूसरे फ़ीचर की ज़रूरतों पर निर्भर बनाती है।
- **दोहराव भी एक जोखिम है।** साझा कोड के बिना, एक ही सत्यापन या गणना टुकड़ों के बीच भटक सकती है।
- **टीमों को परिपाटियाँ चाहिए।** हर टुकड़े के भीतर पूर्ण स्वतंत्रता कोडबेस को असंगत बना सकती है।
- **क्रॉस-कटिंग चिंताएँ अब भी मौजूद हैं।** लॉगिंग, प्राधिकरण, ट्रांज़ैक्शन, और सत्यापन हर रिक्वेस्ट पर लागू होते हैं।

## समाधान

हर रिक्वेस्ट को डिज़ाइन की एक इकाई मानें। हर कमांड (एक बदलाव) और हर क्वेरी (एक पठन) के लिए, एक टुकड़ा बनाएँ जो सिस्टम के किनारे से डेटा स्टोर तक और वापस पूरे रास्ते का मालिक हो। टुकड़े की फ़ाइलों को एक साथ समूहित करें, फ़ीचर के नाम पर। एक टुकड़े के भीतर, जो भी दृष्टिकोण उसे उपयुक्त हो उपयोग करें: एक सरल क्वेरी के लिए SQL की कुछ पंक्तियाँ, एक नियम-भारी कमांड के लिए एक समृद्ध [डोमेन मॉडल](../डोमेन-मॉडल/), किसी और चीज़ के लिए एक बाहरी सर्विस को कॉल।

प्रतिभागी ये हैं:

- **रिक्वेस्ट**: एक ऑपरेशन के लिए इनपुट टाइप, जैसे `PlaceOrder` या `GetOrderSummary`।
- **हैंडलर**: वह कोड जो रिक्वेस्ट पूरी करता है। यह एक अकेला फ़ंक्शन हो सकता है। यह सीधे डेटाबेस से बात कर सकता है, डोमेन ऑब्जेक्ट कॉल कर सकता है, या दोनों।
- **प्रतिक्रिया**: आउटपुट टाइप, डेटाबेस के बजाय कॉलर के लिए आकार दिया गया।
- **वैलिडेटर** (वैकल्पिक): उस रिक्वेस्ट के लिए इनपुट नियम, उसके बगल में रखे गए।
- **पाइपलाइन** (वैकल्पिक): हर हैंडलर के आसपास लागू क्रॉस-कटिंग व्यवहार (लॉगिंग, सत्यापन, प्राधिकरण, ट्रांज़ैक्शन), अक्सर एक [मीडिएटर](../मीडिएटर/) या मिडलवेयर के ज़रिए।
- **साझा डोमेन कोड**: डोमेन ऑब्जेक्ट और सर्विस जो तब निकाले जाते हैं जब कई टुकड़ों को वास्तव में एक ही बिज़नेस नियम चाहिए। यह रीफ़ैक्टरिंग से बढ़ता है, पहले से परतीकरण से नहीं।

दृष्टिकोण [कमांड क्वेरी रिस्पॉन्सिबिलिटी सेग्रीगेशन](../कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन/) के साथ स्वाभाविक रूप से फ़िट होता है, क्योंकि कमांड और क्वेरी पहले से अलग मॉडल वाले अलग टुकड़े हैं। Bogard का मार्गदर्शन है कि हर टुकड़े को सरल शुरू करें, एक [ट्रांज़ैक्शन स्क्रिप्ट](../ट्रांज़ैक्शन-स्क्रिप्ट/) की शैली में, और जब दोहराया गया बिज़नेस लॉजिक जैसी कोड गंध दिखें तो एक डोमेन मॉडल की ओर रीफ़ैक्टर करें।

## संरचना

```mermaid
flowchart LR
    subgraph PlaceOrder[Place order slice]
      PO1[Endpoint] --> PO2[Validator] --> PO3[Handler] --> PO4[Domain model + repository]
    end
    subgraph GetSummary[Get order summary slice]
      GS1[Endpoint] --> GS2[Handler] --> GS3[Direct SQL query]
    end
    subgraph CancelOrder[Cancel order slice]
      CO1[Endpoint] --> CO2[Handler] --> CO3[Domain model + repository]
    end
    PO4 --> DB[(Database)]
    GS3 --> DB
    CO3 --> DB
```

चित्र को पंक्तियों के बजाय स्तंभों के रूप में पढ़ें। एक परतदार डिज़ाइन में, आप क्षैतिज पट्टियाँ (प्रस्तुति, बिज़नेस, डेटा) देखते जिन्हें हर रिक्वेस्ट पार करती है। यहाँ हर रिक्वेस्ट डेटाबेस तक अपने रास्ते के साथ एक ऊर्ध्वाधर स्तंभ है। place-order और cancel-order टुकड़े दोनों एक ही डोमेन मॉडल का उपयोग करते हैं क्योंकि वे बिज़नेस नियम साझा करते हैं; summary टुकड़ा उसे छोड़ देता है और ठीक वे कॉलम पढ़ता है जो उसे चाहिए।

## उदाहरण

यहाँ टुकड़ों के रूप में व्यवस्थित एक ऑर्डर फ़ीचर क्षेत्र है। डायरेक्टरी लेआउट डिज़ाइन का बहुत कुछ ढोता है:

```text
src/features/orders/
  place-order.ts
  get-order-summary.ts
  cancel-order.ts
  order.ts          // shared domain rules, extracted once two slices needed them
src/infrastructure/
  db.ts
  http.ts
```

कमांड टुकड़ा इनपुट सत्यापित करता है, अपने नियमों के लिए डोमेन ऑब्जेक्ट का उपयोग करता है, और एक ट्रांज़ैक्शन में लिखता है। इसे जो कुछ चाहिए वह एक फ़ाइल में बैठता है।

```typescript
// src/features/orders/place-order.ts
import type { Db } from "../../infrastructure/db.js";
import { DomainError, Order } from "./order.js";

export interface PlaceOrderRequest {
  customerId: string;
  lines: { sku: string; quantity: number }[];
}

export interface PlaceOrderResponse {
  orderId: string;
  totalCents: number;
}

export async function placeOrder(db: Db, input: unknown): Promise<PlaceOrderResponse> {
  const request = validate(input);

  return db.transaction(async (tx) => {
    const skus = request.lines.map((l) => l.sku);
    const prices = await tx.query<{ sku: string; price_cents: number }>(
      "select sku, price_cents from products where sku = any($1) and active",
      [skus],
    );
    const order = Order.place(request.customerId, request.lines, new Map(prices.map((p) => [p.sku, p.price_cents] as const)));

    await tx.execute(
      "insert into orders (id, customer_id, status, total_cents) values ($1, $2, $3, $4)",
      [order.id, order.customerId, order.status, order.totalCents],
    );
    for (const line of order.lines) {
      await tx.execute(
        "insert into order_lines (order_id, sku, quantity, unit_price_cents) values ($1, $2, $3, $4)",
        [order.id, line.sku, line.quantity, line.unitPriceCents],
      );
    }
    return { orderId: order.id, totalCents: order.totalCents };
  });
}

// Validation lives with the slice that needs it.
function validate(input: unknown): PlaceOrderRequest {
  const body = input as Partial<PlaceOrderRequest> | null;
  if (typeof body?.customerId !== "string" || body.customerId.length === 0) throw new DomainError("customerId is required");
  if (!Array.isArray(body.lines) || body.lines.length === 0) throw new DomainError("at least one line is required");
  for (const line of body.lines) {
    if (typeof line?.sku !== "string" || !Number.isInteger(line.quantity) || line.quantity <= 0) {
      throw new DomainError("each line needs a sku and a positive integer quantity");
    }
  }
  return { customerId: body.customerId, lines: body.lines.map((l) => ({ sku: l.sku, quantity: l.quantity })) };
}
```

क्वेरी टुकड़ा जानबूझकर अलग है। इसमें कोई डोमेन ऑब्जेक्ट नहीं, कोई रिपॉज़िटरी नहीं, और यह ठीक वही लौटाता है जो स्क्रीन दिखाती है।

```typescript
// src/features/orders/get-order-summary.ts
import type { Db } from "../../infrastructure/db.js";

export interface OrderSummary {
  orderId: string;
  status: string;
  totalCents: number;
  itemCount: number;
  placedAt: string;
}

export async function getOrderSummary(db: Db, orderId: string, customerId: string): Promise<OrderSummary | null> {
  const rows = await db.query<OrderSummary>(
    `select o.id as "orderId", o.status, o.total_cents as "totalCents",
            coalesce(sum(l.quantity), 0)::int as "itemCount", o.created_at as "placedAt"
       from orders o left join order_lines l on l.order_id = o.id
      where o.id = $1 and o.customer_id = $2
      group by o.id`,
    [orderId, customerId],
  );
  return rows[0] ?? null;
}
```

साझा डोमेन ऑब्जेक्ट केवल वे नियम रखता है जिनकी एक से अधिक टुकड़ों को ज़रूरत है, और HTTP जोड़ना routes की एक पतली सूची है, हर एक एक टुकड़े की ओर इशारा करता है।

```typescript
// src/features/orders/order.ts
import { randomUUID } from "node:crypto";

export class DomainError extends Error {}

interface OrderLine { sku: string; quantity: number; unitPriceCents: number }

export class Order {
  private constructor(
    readonly id: string,
    readonly customerId: string,
    readonly lines: readonly OrderLine[],
    readonly status: "placed" | "canceled",
  ) {}

  get totalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  static place(customerId: string, lines: { sku: string; quantity: number }[], prices: Map<string, number>): Order {
    const priced = lines.map((l) => {
      const unitPriceCents = prices.get(l.sku);
      if (unitPriceCents === undefined) throw new DomainError("Unknown or inactive SKU " + l.sku);
      return { ...l, unitPriceCents };
    });
    return new Order(randomUUID(), customerId, priced, "placed");
  }
}

// src/infrastructure/http.ts (excerpt)
import { placeOrder } from "../features/orders/place-order.js";
import { getOrderSummary } from "../features/orders/get-order-summary.js";
import type { Db } from "./db.js";

export function routes(db: Db) {
  return {
    "POST /orders": (body: unknown) => placeOrder(db, body),
    "GET /orders/:id": (params: { id: string }, user: { customerId: string }) =>
      getOrderSummary(db, params.id, user.customerId),
  } as const;
}
```

गिफ़्ट कार्ड जोड़ने का मतलब अब इन फ़ाइलों के बगल में `apply-gift-card.ts` और एक route जोड़ना है। `get-order-summary.ts` में कुछ नहीं बदलता, और orders फ़ोल्डर के बाहर कुछ भी जानने की ज़रूरत नहीं।

## कब उपयोग करें

- अधिकांश काम नए या बदले फ़ीचर के रूप में आता है, और आप चाहते हैं कि हर बदलाव यथासंभव कम फ़ाइलों को छुए।
- फ़ीचर जटिलता में व्यापक रूप से भिन्न होते हैं, और आप चाहते हैं कि सरल वाले सरल रहें।
- आप पहले से कमांड को क्वेरी से अलग करते हैं, या करना चाहते हैं, और दोनों के लिए एक अकेला साझा मॉडल अटपटा हो गया है।
- एक परतदार कोडबेस में “god services” और सामान्य रिपॉज़िटरी बढ़ गई हैं जिन पर हर फ़ीचर निर्भर है।
- टीम दोहराव पहचानने और दिखने पर साझा लॉजिक को बाहर रीफ़ैक्टर करने में सहज है।

## कब उपयोग न करें

- एप्लिकेशन ज़्यादातर लगभग समान ऑपरेशन वाले एक डेटाबेस पर एक पतली create-read-update-delete (CRUD) परत है; एक सामान्य दृष्टिकोण छोटा हो सकता है।
- टीम रीफ़ैक्टरिंग में अनुभवहीन है और दोहराए गए बिज़नेस नियमों को टुकड़ों के बीच भटकने देगी।
- डोमेन पर जटिल, परस्पर जुड़े invariants हावी हैं जिन्हें अधिकांश ऑपरेशन छूते हैं; एक मज़बूत केंद्रीय डोमेन मॉडल बेहतर संगठन सिद्धांत हो सकता है, केवल एप्लिकेशन किनारे पर टुकड़ों के साथ।
- आपको नियामक या संगठनात्मक कारणों से सख़्त, लागू तकनीकी परतीकरण चाहिए, उदाहरण के लिए यूज़र इंटरफ़ेस और डेटा परत की मालिक अलग टीमें।
- कोडबेस रिक्वेस्ट संभालने वाले एक एप्लिकेशन के बजाय एक पुनः उपयोग योग्य लाइब्रेरी है; काटने के लिए कोई स्वाभाविक “रिक्वेस्ट” नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| बदलाव स्थानीय हैं: एक फ़ीचर, एक फ़ोल्डर | रीफ़ैक्टर करके निकाले जाने तक टुकड़ों में कुछ दोहराव |
| हर टुकड़ा सबसे सरल उपयुक्त दृष्टिकोण उपयोग कर सकता है | परिपाटियाँ कमज़ोर हों तो टुकड़ों के बीच असंगति |
| god objects में बढ़ती कोई साझा सर्विस नहीं | साझा बिज़नेस नियम चूक सकते हैं और भटक सकते हैं |
| CQRS के साथ स्वाभाविक फ़िट; क्वेरी डोमेन मॉडल को बायपास कर सकती हैं | क्रॉस-कटिंग चिंताओं को सुसंगत रहने के लिए एक पाइपलाइन या मिडलवेयर चाहिए |
| एक फ़ीचर हटाना आसान: उसका टुकड़ा हटाएँ | परतों के आदी डेवलपर को सीखना होगा कि साझा कोड कब निकालें |
| नए टीम सदस्य एक फ़ीचर को शुरू से अंत तक समझ सकते हैं | इन्फ्रास्ट्रक्चर को थोक में बदलना कठिन, क्योंकि टुकड़े उसका सीधे उपयोग करते हैं |

केंद्रीय तनाव स्थानीयता और पुनः उपयोग के बीच है। परतदार और clean आर्किटेक्चर आपको पहले से पुनः उपयोग योग्य एब्स्ट्रैक्शन परिभाषित करने को धकेलते हैं, जो कोड को सुसंगत रखता है लेकिन उन एब्स्ट्रैक्शन के ज़रिए फ़ीचर को जोड़ता है। वर्टिकल स्लाइस आपको सब कुछ स्थानीय रखने को धकेलते हैं, जो फ़ीचर को अलग करता है लेकिन दोहराव का जोखिम रखता है। स्लाइस दृष्टिकोण पुनः उपयोग को टालकर इसे हल करता है: हर टुकड़ा सादा लिखें, फिर वास्तविक दोहराव दिखने पर साझा डोमेन लॉजिक निकालें ([तीन का नियम](../तीन-का-नियम/) एक उपयोगी ह्यूरिस्टिक है)। यह तभी काम करता है जब आप वास्तव में रीफ़ैक्टरिंग करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **टुकड़ों को व्यवहार के नाम पर रखें।** `place-order`, `cancel-order`, `get-order-summary`, `order-service` नहीं।
- **क्रॉस-कटिंग चिंताओं को एक पाइपलाइन में रखें।** प्राधिकरण, सत्यापन, लॉगिंग, और ट्रांज़ैक्शन मिडलवेयर या मध्यस्थ व्यवहारों में होते हैं ताकि हर टुकड़ा उन्हें फिर से न गढ़े।
- **फ़ीचर क्षेत्र के अनुसार समूहित करें।** हर बिज़नेस क्षेत्र (orders, billing, catalog) के लिए एक फ़ोल्डर जिसके अंदर टुकड़े हों, ट्री को नेविगेट योग्य रखता है। ये क्षेत्र अक्सर एक [मॉड्यूलर मोनोलिथ](../मॉड्यूलर-मोनोलिथ/) के मॉड्यूल बन जाते हैं।
- **डोमेन कोड जानबूझकर निकालें।** जब दो टुकड़ों को एक ही invariant चाहिए, तो उसे एक डोमेन ऑब्जेक्ट या फ़ंक्शन में ले जाएँ, जैसा ऊपर `Order.place` करता है।
- **टुकड़ा स्तर पर टेस्ट करें।** इंटीग्रेशन टेस्ट जो एक हैंडलर को एक रिक्वेस्ट भेजते हैं और डेटाबेस जाँचते हैं, थोड़ी मॉकिंग के साथ उच्च विश्वास देते हैं, क्योंकि टुकड़ा व्यवहार की इकाई है।
- **वर्टिकल स्लाइस पोर्ट और एडैप्टर के साथ संगत हैं।** आप अब भी इन्फ्रास्ट्रक्चर को इंटरफ़ेस के पीछे रख सकते हैं जहाँ वह फल दे; अंतर यह है कि कोड पहले फ़ीचर के अनुसार व्यवस्थित है।

## ज्ञात उपयोग

- MediatR, Jimmy Bogard की .NET लाइब्रेरी, एक रिक्वेस्ट, एक हैंडलर, और पाइपलाइन व्यवहारों के साथ वर्टिकल स्लाइस लागू करने के लिए व्यापक रूप से उपयोग की जाती है।
- GitHub पर Bogard के ContosoUniversity नमूना एप्लिकेशन ASP.NET Core में दृष्टिकोण दिखाते हैं।
- कई टीमें Node.js और Java कोडबेस में वही संगठन फ़ीचर फ़ोल्डर के रूप में लागू करती हैं, कभी एक मध्यस्थ के साथ और कभी ऊपर के उदाहरण की तरह सादे फ़ंक्शन के साथ।

## संबंधित पैटर्न

- [लेयर्ड आर्किटेक्चर](../लेयर्ड-आर्किटेक्चर/): क्षैतिज संगठन जिसके विरुद्ध वर्टिकल स्लाइस प्रतिक्रिया करते हैं।
- [क्लीन आर्किटेक्चर](../क्लीन-आर्किटेक्चर/): यह भी उपयोग मामलों पर केंद्रित है, लेकिन उनके आसपास संकेंद्रित परतें और एब्स्ट्रैक्शन लागू करता है; वर्टिकल स्लाइस हर फ़ीचर के भीतर उन नियमों को शिथिल करते हैं।
- [कमांड क्वेरी रिस्पॉन्सिबिलिटी सेग्रीगेशन](../कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन/): कमांड और क्वेरी अलग मॉडल वाले अलग टुकड़े बन जाते हैं।
- [ट्रांज़ैक्शन स्क्रिप्ट](../ट्रांज़ैक्शन-स्क्रिप्ट/): कई टुकड़ों के लिए सरल शुरुआती बिंदु।
- [डोमेन मॉडल](../डोमेन-मॉडल/): जहाँ साझा बिज़नेस नियम जाते हैं जब टुकड़ों को उनकी ज़रूरत हो।
- [मीडिएटर](../मीडिएटर/): एक साझा पाइपलाइन के साथ टुकड़ा हैंडलर तक रिक्वेस्ट भेजने का एक आम तंत्र।
- [मॉड्यूलर मोनोलिथ](../मॉड्यूलर-मोनोलिथ/): टुकड़ों को लागू सीमाओं वाले मॉड्यूल में समूहित करता है।
- [सेल्फ़-कंटेन्ड सिस्टम](../सेल्फ़-कंटेन्ड-सिस्टम/): वही “एक चिंता के लिए पूरे स्टैक का मालिक बनो” विचार, पूरे एप्लिकेशन के पैमाने पर।

## संदर्भ और आगे पढ़ने के लिए

- Jimmy Bogard, “Vertical Slice Architecture”, jimmybogard.com, 2018। <https://www.jimmybogard.com/vertical-slice-architecture/>
- Jimmy Bogard, Razor Pages और वर्टिकल स्लाइस के साथ ContosoUniversity नमूना, GitHub। <https://github.com/jbogard/ContosoUniversityDotNetCore-Pages>
- Martin Fowler, “PresentationDomainDataLayering”, martinfowler.com, 2015। <https://martinfowler.com/bliki/PresentationDomainDataLayering.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, Transaction Script और Domain Model के लिए।
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017।
- Greg Young, “CQRS Documents”, 2010। <https://cqrs.files.wordpress.com/2010/11/cqrs_documents.pdf>
- Martin Fowler, “CQRS”, martinfowler.com, 2011। <https://martinfowler.com/bliki/CQRS.html>
