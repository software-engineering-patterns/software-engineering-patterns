---
title: हेक्सागोनल आर्किटेक्चर
slug: हेक्सागोनल-आर्किटेक्चर
category: architecture
kind: pattern
summary: एप्लिकेशन के लॉजिक को केंद्र में रखें, उसे बाहरी दुनिया से केवल अपने द्वारा परिभाषित पोर्ट के ज़रिए बात करने दें, और हर तकनीक को एक बदलने योग्य एडैप्टर से एक पोर्ट से जोड़ें।
aliases:
  - हेक्सागोनल आर्किटेक्चर
  - पोर्ट और एडैप्टर
  - Ports and Adapters
tags:
  - architecture-style
  - testability
  - dependency-inversion
  - domain-isolation
related:
  - ओनियन-आर्किटेक्चर
  - क्लीन-आर्किटेक्चर
  - लेयर्ड-आर्किटेक्चर
  - अडैप्टर
  - डिपेंडेंसी-इनवर्ज़न-सिद्धांत
  - फ़ंक्शनल-कोर-इम्पेरेटिव-शेल
  - एंटी-करप्शन-लेयर
  - टेस्ट-डबल
---
# हेक्सागोनल आर्किटेक्चर

## सारांश

हेक्सागोनल आर्किटेक्चर, जिसे Alistair Cockburn ने Ports and Adapters भी नाम दिया, एप्लिकेशन को बीच में और बाकी सब कुछ (यूज़र इंटरफ़ेस, डेटाबेस, मैसेज ब्रोकर, दूसरी सर्विस, टेस्ट हार्नेस) उसके बाहर रखता है। एप्लिकेशन पोर्ट घोषित करता है: अपनी शब्दावली में, बाहर के साथ अपनी हर बातचीत के लिए इंटरफ़ेस। एडैप्टर एक पोर्ट और एक विशिष्ट तकनीक के बीच अनुवाद करते हैं। क्योंकि एप्लिकेशन केवल अपने पोर्ट पर निर्भर है, आप उसे एक वेब रिक्वेस्ट जितनी आसानी से एक टेस्ट से चला सकते हैं, और लॉजिक छुए बिना एक डेटाबेस या भुगतान प्रदाता बदल सकते हैं।

## अन्य नाम

Ports and Adapters। Cockburn का बाद का पसंदीदा नाम; “hexagonal” केवल चित्र को दर्शाता है, जिसकी छह भुजाएँ कई पोर्ट दिखाने की जगह छोड़ती हैं, और इसका किसी चीज़ के छह होने से कोई लेना-देना नहीं।

## उद्देश्य

एक एप्लिकेशन को उपयोगकर्ताओं, प्रोग्राम, स्वचालित टेस्ट, या बैच स्क्रिप्ट द्वारा समान रूप से चलाए जाने दें, और उसे उसके अंतिम रन-टाइम डिवाइस और डेटाबेस से अलग विकसित और टेस्ट होने दें।

## समस्या

एक ऑर्डर प्लेसमेंट सर्विस पर विचार करें। एक सामान्य पहले संस्करण में एक HTTP route हैंडलर है जो रिक्वेस्ट पार्स करता है, एक डेटाबेस ट्रांज़ैक्शन खोलता है, ग्राहक और प्रोडक्ट लोड करने के लिए कुछ SQL चलाता है, एक छूट के साथ कुल गणना करता है, भुगतान प्रदाता के software development kit (SDK) को कॉल करता है, ऑर्डर डालता है, और एक पुष्टि ईमेल भेजता है। यह लगभग 150 पंक्तियाँ है, और यह काम करता है।

छह महीने बाद समस्याएँ दिखती हैं। छूट नियम टेस्ट करने के लिए एक चलता डेटाबेस और एक मॉक HTTP परत चाहिए, इसलिए टीम कम टेस्ट लिखती है और वे धीमे हैं। बिज़नेस चाहता है कि ऑर्डर एक पार्टनर की मैसेज क्यू से भी आएँ, जिसका मतलब हैंडलर कॉपी करना और शीर्ष पर पार्सिंग बदलना है। कंपनी एक नए भुगतान प्रदाता पर जाती है, और SDK के टाइप ऑर्डर लॉजिक में बुने हुए निकलते हैं। हर बदलाव कुछ तोड़ने का जोखिम रखता है, क्योंकि बिज़नेस नियम और तकनीक एक फ़ंक्शन में उलझे हैं।

[लेयर्ड आर्किटेक्चर](../लेयर्ड-आर्किटेक्चर/) को इसे रोकना था, लेकिन परतें रिसने की प्रवृत्ति रखती हैं: “बिज़नेस परत” डेटाबेस परत इम्पोर्ट करती है, डेटाबेस टाइप ऊपर चढ़ते हैं, और यूज़र इंटरफ़ेस चुपके से लॉजिक घुसाता है। Cockburn ने देखा कि “ऊपर” और “नीचे” के बीच की असममिति असली दोषी थी। यूज़र इंटरफ़ेस और डेटाबेस दोनों बस बाहरी चीज़ें हैं जिनसे एप्लिकेशन बात करता है।

## संदर्भ और प्रभावी कारक

- **बिज़नेस लॉजिक इन्फ्रास्ट्रक्चर के बिना टेस्ट योग्य होना चाहिए।** तेज़, निश्चित टेस्ट के लिए लॉजिक को एक डेटाबेस, नेटवर्क, या घड़ी के बिना चलना होगा।
- **अंदर आने का एक से अधिक रास्ता है।** HTTP, एक कमांड-लाइन इंटरफ़ेस, एक मैसेज उपभोक्ता, एक शेड्यूल्ड जॉब, और टेस्ट सभी एक ही उपयोग मामले चालू करते हैं।
- **बाहर जाने का एक से अधिक रास्ता है।** भंडारण, भुगतान, ईमेल, और दूसरी सर्विस हर एक के असली और नकली संस्करण हैं, और वे वर्षों में बदले जाते हैं।
- **तकनीक को डोमेन मॉडल तय नहीं करना चाहिए।** एक ORM के एनोटेशन या एक SDK के टाइप को यह आकार नहीं देना चाहिए कि आप एक ऑर्डर को कैसे मॉडल करते हैं।
- **अप्रत्यक्षता की लागत है।** हर पोर्ट एक इंटरफ़ेस और साथ रखने के लिए कम से कम दो कार्यान्वयन है।
- **टीम सदस्यों को एक सरल नियम चाहिए।** हर फ़ाइल पर निर्णय माँगने वाली एक सीमा क्षीण हो जाती है; निर्भरता दिशा के बारे में एक नियम रखना आसान है।

## समाधान

सिस्टम को एक अंदर और एक बाहर में बाँटें, और सभी निर्भरताओं को अंदर की ओर इशारा करवाएँ।

- **एप्लिकेशन (हेक्सागन)**: उपयोग मामले और डोमेन लॉजिक। यह कुछ भी तकनीकी इम्पोर्ट नहीं करता।
- **पोर्ट**: एप्लिकेशन के स्वामित्व वाले इंटरफ़ेस, बातचीत के उद्देश्य के लिए नामित, तकनीक के लिए नहीं। दो प्रकार हैं:
  - **चालक (प्राथमिक) पोर्ट** वे हैं जिन्हें बाहर एप्लिकेशन से कुछ करवाने के लिए कॉल करता है, जैसे `PlaceOrder`।
  - **चालित (द्वितीयक) पोर्ट** वे हैं जिन्हें एप्लिकेशन तब कॉल करता है जब उसे बाहर से कुछ चाहिए, जैसे `OrderRepository` या `PaymentGateway`।
- **एडैप्टर**: हर पोर्ट के लिए हर तकनीक पर एक। एक **चालक एडैप्टर** (HTTP हैंडलर, क्यू उपभोक्ता, टेस्ट) एक बाहरी घटना को एक चालक पोर्ट पर एक कॉल में बदलता है। एक **चालित एडैप्टर** (Postgres रिपॉज़िटरी, Stripe-समर्थित गेटवे, इन-मेमोरी नकली) एक विशिष्ट तकनीक का उपयोग करके एक चालित पोर्ट लागू करता है।
- **कॉन्फ़िगरेटर**: स्टार्टअप कोड, जिसे अक्सर composition root कहा जाता है, जो एडैप्टर चुनता है और उन्हें एप्लिकेशन में प्लग करता है।

चालित पोर्ट क्रिया में [डिपेंडेंसी इनवर्ज़न सिद्धांत](../डिपेंडेंसी-इनवर्ज़न-सिद्धांत/) हैं: एप्लिकेशन इंटरफ़ेस परिभाषित करता है और इन्फ्रास्ट्रक्चर उसे लागू करता है, इसलिए सोर्स-कोड निर्भरता डेटाबेस से डोमेन की ओर इशारा करती है भले ही नियंत्रण डोमेन से डेटाबेस की ओर बहता है। हर एडैप्टर [अडैप्टर](../अडैप्टर/) डिज़ाइन पैटर्न का एक उदाहरण है।

## संरचना

```mermaid
flowchart LR
    HTTP[HTTP adapter] --> PO
    Queue[Partner queue adapter] --> PO
    Test[Test harness] --> PO
    subgraph App["Application"]
        PO([Driving port: PlaceOrder]) --> UC[Order placement logic]
        UC --> Repo([Driven port: OrderRepository])
        UC --> Pay([Driven port: PaymentGateway])
    end
    Repo --> PG[Postgres adapter]
    Repo --> Mem[In-memory adapter]
    Pay --> Stripe[Payment provider adapter]
    Pay --> FakePay[Fake payment adapter]
```

बाईं ओर, हर चालक एडैप्टर एक ही पोर्ट को कॉल करता है। दाईं ओर, हर चालित पोर्ट के एक से अधिक एडैप्टर हैं: प्रोडक्शन के लिए एक असली और टेस्ट और स्थानीय विकास के लिए एक नकली। बाएँ-दाएँ चित्र जानबूझकर है। Cockburn ने परतों को बग़ल में फिर से बनाया ताकि कोई बाहरी चीज़ एप्लिकेशन के “नीचे” न हो; हर एक बस बाहर है।

## उदाहरण

एप्लिकेशन अपने पोर्ट और लॉजिक को सादे TypeScript में परिभाषित करता है, हेक्सागन के बाहर से कोई इम्पोर्ट नहीं।

```typescript
// application/ports.ts
export interface OrderLine { sku: string; quantity: number; unitPriceCents: number }
export interface Order { id: string; customerId: string; lines: OrderLine[]; totalCents: number; status: "paid" | "payment-failed" }

export interface PlaceOrder {
  // Driving port
  execute(command: { customerId: string; lines: OrderLine[]; couponCode?: string }): Promise<Order>;
}

export interface OrderRepository {
  // Driven port
  save(order: Order): Promise<void>;
  countPaidOrders(customerId: string): Promise<number>;
}

export interface PaymentGateway {
  // Driven port
  charge(customerId: string, amountCents: number, idempotencyKey: string): Promise<"approved" | "declined">;
}

export interface IdGenerator { next(): string }
```

```typescript
// application/place-order.ts
import type { IdGenerator, Order, OrderRepository, PaymentGateway, PlaceOrder } from "./ports.js";

export class PlaceOrderService implements PlaceOrder {
  constructor(
    private readonly orders: OrderRepository,
    private readonly payments: PaymentGateway,
    private readonly ids: IdGenerator,
  ) {}

  async execute(command: Parameters<PlaceOrder["execute"]>[0]): Promise<Order> {
    if (command.lines.length === 0) throw new Error("An order needs at least one line");
    const subtotal = command.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
    const discount = await this.discountFor(command.customerId, command.couponCode, subtotal);
    const id = this.ids.next();
    const outcome = await this.payments.charge(command.customerId, subtotal - discount, id);
    const order: Order = {
      id,
      customerId: command.customerId,
      lines: command.lines,
      totalCents: subtotal - discount,
      status: outcome === "approved" ? "paid" : "payment-failed",
    };
    await this.orders.save(order);
    return order;
  }

  // Business rule: 10% off a first order with the WELCOME coupon.
  private async discountFor(customerId: string, coupon: string | undefined, subtotal: number): Promise<number> {
    if (coupon !== "WELCOME") return 0;
    return (await this.orders.countPaidOrders(customerId)) === 0 ? Math.round(subtotal * 0.1) : 0;
  }
}
```

एडैप्टर बाहर रहते हैं। यहाँ मानक `Request` और `Response` वेब टाइप पर बना एक चालक एडैप्टर है, और एक न्यूनतम SQL क्लाइंट इंटरफ़ेस पर एक चालित एडैप्टर:

```typescript
// adapters/http-place-order.ts
import type { PlaceOrder } from "../application/ports.js";

export function placeOrderHandler(useCase: PlaceOrder) {
  return async (request: Request): Promise<Response> => {
    const body = (await request.json()) as { customer_id?: string; items?: { sku: string; qty: number; price_cents: number }[]; coupon?: string };
    if (!body.customer_id || !Array.isArray(body.items)) return Response.json({ error: "customer_id and items are required" }, { status: 400 });
    try {
      const order = await useCase.execute({
        customerId: body.customer_id,
        lines: body.items.map((i) => ({ sku: i.sku, quantity: i.qty, unitPriceCents: i.price_cents })),
        couponCode: body.coupon,
      });
      return Response.json({ order_id: order.id, total_cents: order.totalCents, status: order.status }, { status: 201 });
    } catch (error) {
      return Response.json({ error: (error as Error).message }, { status: 422 });
    }
  };
}

// adapters/sql-order-repository.ts
import type { Order, OrderRepository } from "../application/ports.js";

export interface SqlClient { query<R>(sql: string, params: unknown[]): Promise<R[]> }

export class SqlOrderRepository implements OrderRepository {
  constructor(private readonly db: SqlClient) {}

  async save(order: Order): Promise<void> {
    await this.db.query(
      "INSERT INTO orders (id, customer_id, total_cents, status, lines) VALUES ($1, $2, $3, $4, $5)",
      [order.id, order.customerId, order.totalCents, order.status, JSON.stringify(order.lines)],
    );
  }

  async countPaidOrders(customerId: string): Promise<number> {
    const [row] = await this.db.query<{ n: string }>("SELECT count(*) AS n FROM orders WHERE customer_id = $1 AND status = 'paid'", [customerId]);
    return Number(row?.n ?? 0);
  }
}
```

टेस्ट बस एक और चालक एडैप्टर है, हेक्सागन के पीछे इन-मेमोरी चालित एडैप्टर के साथ:

```typescript
import { strict as assert } from "node:assert";
import { PlaceOrderService } from "./application/place-order.js";
import type { Order, OrderRepository, PaymentGateway } from "./application/ports.js";

class InMemoryOrders implements OrderRepository {
  readonly saved: Order[] = [];
  async save(order: Order) { this.saved.push(order); }
  async countPaidOrders(customerId: string) { return this.saved.filter((o) => o.customerId === customerId && o.status === "paid").length; }
}
const approveAll: PaymentGateway = { charge: async () => "approved" };
let seq = 0;

const orders = new InMemoryOrders();
const placeOrder = new PlaceOrderService(orders, approveAll, { next: () => `ord_${++seq}` });

const first = await placeOrder.execute({ customerId: "c1", lines: [{ sku: "MUG", quantity: 2, unitPriceCents: 1_500 }], couponCode: "WELCOME" });
assert.equal(first.totalCents, 2_700);
const second = await placeOrder.execute({ customerId: "c1", lines: [{ sku: "MUG", quantity: 2, unitPriceCents: 1_500 }], couponCode: "WELCOME" });
assert.equal(second.totalCents, 3_000);
```

प्रोडक्शन में, composition root `new PlaceOrderService(new SqlOrderRepository(pool), new ProviderPaymentGateway(apiKey), uuidGenerator)` बनाता है और उसे `placeOrderHandler` को पास करता है। एक पार्टनर क्यू उपभोक्ता वही `PlaceOrderService` इंस्टेंस पाता है। किसी के लिए भी कोई बिज़नेस कोड नहीं बदलता।

## कब उपयोग करें

- एप्लिकेशन में सार्थक बिज़नेस लॉजिक है जो तेज़, अलग टेस्ट का हक़दार है।
- एक ही उपयोग मामले कई चैनलों से चालू होते हैं: HTTP, मैसेजिंग, शेड्यूल्ड जॉब, कमांड-लाइन टूल।
- बाहरी निर्भरताएँ (डेटाबेस, भुगतान प्रदाता, ईमेल, दूसरी सर्विस) बदले जाने की संभावना है या उन्हें यथार्थवादी नकली चाहिए।
- आप तकनीकी निर्णयों को टालना और पहले इन-मेमोरी एडैप्टर के विरुद्ध कोर बनाना चाहते हैं।
- कई टीमें एक ही सर्विस पर काम करती हैं, और एक अकेला, सरल निर्भरता नियम उन्हें सीमा बनाए रखने में मदद करता है।

## कब उपयोग न करें

- सर्विस ज़्यादातर डेटा अंदर, डेटा बाहर है: एक डेटाबेस पर एक पतली create, read, update और delete (CRUD) परत। पोर्ट टेबल का प्रतिबिंब होंगे और कुछ नहीं जोड़ेंगे।
- एप्लिकेशन एक छोटी स्क्रिप्ट या अल्पकालिक प्रोटोटाइप है, जहाँ अप्रत्यक्षता बचत से अधिक लागत लेती है।
- प्रदर्शन तकनीक-विशिष्ट फ़ीचर (बल्क लोडिंग, डेटाबेस-पक्ष गणना) पर निर्भर है जिन्हें एक सामान्य पोर्ट छिपाएगा। आप अब भी पैटर्न का उपयोग कर सकते हैं, उन क्षमताओं के आसपास आकार दिए पोर्ट के साथ।
- टीम नकली बनाए रखने को तैयार नहीं है। केवल एक एडैप्टर और उसके विरुद्ध कोई टेस्ट न होने वाला एक चालित पोर्ट औपचारिकता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| बिज़नेस लॉजिक इन्फ्रास्ट्रक्चर के बिना टेस्ट योग्य है | अधिक इंटरफ़ेस, फ़ाइलें, और मैपिंग कोड |
| नए चैनल नए एडैप्टर हैं, लॉजिक की कॉपियाँ नहीं | बाहरी और आंतरिक मॉडल के बीच मैपिंग दोहरावपूर्ण है |
| तकनीक को एक पोर्ट के पीछे बदला जा सकता है | बहुत सामान्य डिज़ाइन किए गए पोर्ट उपयोगी क्षमताएँ छिपाते हैं |
| एक स्पष्ट नियम: निर्भरताएँ अंदर की ओर इशारा करती हैं | नकली असली व्यवहार से भटक सकते हैं जब तक उसी अनुबंध के विरुद्ध टेस्ट न हों |
| टेबल के बजाय बिज़नेस शब्दों में मॉडलिंग को प्रोत्साहित करता है | नए लोगों को शुरू में अप्रत्यक्षता भ्रामक लग सकती है |

केंद्रीय तनाव अलगाव बनाम प्रत्यक्षता है। हर पोर्ट आपको टेस्टिंग और प्रतिस्थापन के लिए एक सीवन ख़रीदता है, और हर पोर्ट एक अनुवाद परत है जिसे आपको लिखना और सही रखना है। पोर्ट वहाँ रखें जहाँ बाहरी दुनिया वास्तव में परिवर्तनशील या धीमी है (भंडारण, बाहरी सर्विस, घड़ियाँ, मैसेजिंग), और अंदर को सामान्य कोड होने के लिए मुक्त रखें, अपने लॉजिक के टुकड़ों के बीच पोर्ट गढ़े बिना।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **पोर्ट को उद्देश्य के लिए नाम दें।** `PaymentGateway.charge` बिज़नेस इरादे की तरह पढ़ा जाता है; `StripeClient.createPaymentIntent` एक विक्रेता को लीक करता है।
- **चालित पोर्ट के लिए अनुबंध टेस्ट लिखें।** असली एडैप्टर और नकली के विरुद्ध एक ही टेस्ट सूट चलाएँ, ताकि नकली ईमानदार रहे।
- **अनुवाद को एडैप्टर में रखें।** Snake-case JSON, डेटाबेस पंक्तियाँ, और SDK टाइप एडैप्टर पर रुक जाते हैं। अंदर, अपने टाइप का उपयोग करें।
- **ट्रांज़ैक्शन एक बाहरी चिंता है** जिसकी अंदर को फिर भी ज़रूरत है। एक आम दृष्टिकोण `UnitOfWork` जैसा एक चालित पोर्ट है, या एक चालक एडैप्टर जो उपयोग मामले को एक ट्रांज़ैक्शन में लपेटता है।
- **इसे परतों से भ्रमित न करें।** हेक्सागोनल के दो क्षेत्र हैं (अंदर और बाहर), एक स्टैक नहीं। [ओनियन आर्किटेक्चर](../ओनियन-आर्किटेक्चर/) और [क्लीन आर्किटेक्चर](../क्लीन-आर्किटेक्चर/) अंदर को वलयों में परिष्कृत करते हैं; हेक्सागोनल अपनी आंतरिक संरचना खुली छोड़ता है।
- **किनारे पर भ्रष्टाचार-रोधी।** जब एक बाहरी मॉडल गड़बड़ हो, तो एक चालित एडैप्टर एक [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/) में बढ़ सकता है।

## ज्ञात उपयोग

- Alistair Cockburn ने 1990 के दशक में विचार विकसित किया और 2005 में अपनी वेबसाइट पर इसे “Hexagonal Architecture” के रूप में प्रकाशित किया।
- Steve Freeman और Nat Pryce की *Growing Object-Oriented Software, Guided by Tests* अपने कार्यशील उदाहरण में पूरे समय ports and adapters लागू करती है।
- Vaughn Vernon की *Implementing Domain-Driven Design* एक डोमेन मॉडल के स्वाभाविक घर के रूप में हेक्सागोनल की सिफ़ारिश करती है।
- Microsoft का .NET आर्किटेक्चर मार्गदर्शन “Clean Architecture” को Hexagonal या Ports-and-Adapters के रूप में भी ज्ञात बताता है, और इसे eShopOnWeb संदर्भ एप्लिकेशन में दिखाता है।

## संबंधित पैटर्न

- [ओनियन आर्किटेक्चर](../ओनियन-आर्किटेक्चर/): हेक्सागन के अंदर संकेंद्रित परतें जोड़ता है, केंद्र में डोमेन मॉडल के साथ।
- [क्लीन आर्किटेक्चर](../क्लीन-आर्किटेक्चर/): Hexagonal, Onion और दूसरों का एक संश्लेषण, नामित वलयों और एक सख़्त निर्भरता नियम के साथ।
- [लेयर्ड आर्किटेक्चर](../लेयर्ड-आर्किटेक्चर/): ऊपर-से-नीचे शैली जिसके विरुद्ध हेक्सागोनल प्रतिक्रिया करता है।
- [अडैप्टर](../अडैप्टर/): वह डिज़ाइन पैटर्न जिसका हर एडैप्टर उदाहरण है।
- [डिपेंडेंसी इनवर्ज़न सिद्धांत](../डिपेंडेंसी-इनवर्ज़न-सिद्धांत/): चालित पोर्ट के पीछे का सिद्धांत।
- [फ़ंक्शनल कोर, इम्पेरेटिव शेल](../फ़ंक्शनल-कोर-इम्पेरेटिव-शेल/): उसी अंदर और बाहर विभाजन पर एक फ़ंक्शनल दृष्टि।
- [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/): एक समृद्ध एडैप्टर जो अंदर को एक विदेशी मॉडल से बचाता है।
- [टेस्ट डबल](../टेस्ट-डबल/): टेस्ट-पक्ष चालित एडैप्टर यही हैं।

## संदर्भ और आगे पढ़ने के लिए

- Alistair Cockburn, “Hexagonal architecture”, alistair.cockburn.us, 2005। <https://alistair.cockburn.us/hexagonal-architecture/>
- Alistair Cockburn और Juan Manuel Garrido de Paz, *Hexagonal Architecture Explained*, Humans and Technology, 2024।
- Steve Freeman और Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009। <http://www.growing-object-oriented-software.com/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013। अध्याय 4 दूसरे आर्किटेक्चर के साथ हेक्सागोनल की चर्चा करता है।
- Microsoft, “Common web application architectures”, .NET आर्किटेक्चर मार्गदर्शिकाएँ। <https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/common-web-application-architectures>
- Martin Fowler, “Presentation Domain Data Layering”, martinfowler.com, 2015। <https://martinfowler.com/bliki/PresentationDomainDataLayering.html>
- Wikipedia, “Hexagonal architecture (software)”। <https://en.wikipedia.org/wiki/Hexagonal_architecture_(software)>
