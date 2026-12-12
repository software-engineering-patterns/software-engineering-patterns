---
title: डिपेंडेंसी इनवर्ज़न सिद्धांत
slug: डिपेंडेंसी-इनवर्ज़न-सिद्धांत
category: principles
kind: principle
summary: उच्च-स्तरीय नीति को उन एब्स्ट्रैक्शन का मालिक बनाएँ जिनकी उसे ज़रूरत है, और डेटाबेस और API जैसे निम्न-स्तरीय विवरणों को उन एब्स्ट्रैक्शन पर निर्भर बनाएँ, उल्टा नहीं।
aliases:
  - डिपेंडेंसी इनवर्ज़न सिद्धांत
  - निर्भरता व्युत्क्रम सिद्धांत
  - DIP
tags:
  - solid
  - architecture
  - coupling
  - abstraction
related:
  - डिपेंडेंसी-इंजेक्शन
  - इनवर्ज़न-ऑफ़-कंट्रोल
  - हेक्सागोनल-आर्किटेक्चर
  - क्लीन-आर्किटेक्चर
  - सेपरेटेड-इंटरफ़ेस
  - इंटरफ़ेस-पृथक्करण-सिद्धांत
  - स्थिर-एब्स्ट्रैक्शन-सिद्धांत
  - हॉलीवुड-सिद्धांत
---
# डिपेंडेंसी इनवर्ज़न सिद्धांत

## सारांश

डिपेंडेंसी इनवर्ज़न सिद्धांत (DIP) कहता है कि आपके सिस्टम के महत्वपूर्ण हिस्से, बिज़नेस नियम, बदलने योग्य हिस्सों पर निर्भर नहीं होने चाहिए, जैसे डेटाबेस, मैसेज ब्रोकर, या एक वेंडर SDK। दोनों को एक एब्स्ट्रैक्शन पर निर्भर होना चाहिए, और वह एब्स्ट्रैक्शन बिज़नेस पक्ष का है। तब सोर्स-कोड निर्भरता विवरणों से नीति की ओर इशारा करती है, उस दिशा के विपरीत जिसमें रनटाइम पर नियंत्रण बहता है। वह उलटाव ही “इनवर्ज़न” है।

## कथन

Robert C. Martin का दो-भाग कथन है:

> A. उच्च-स्तरीय मॉड्यूल निम्न-स्तरीय मॉड्यूल पर निर्भर नहीं होने चाहिए। दोनों को एब्स्ट्रैक्शन पर निर्भर होना चाहिए।
>
> B. एब्स्ट्रैक्शन विवरणों पर निर्भर नहीं होने चाहिए। विवरणों को एब्स्ट्रैक्शन पर निर्भर होना चाहिए।

यह SOLID में “D” है। भाग A मॉड्यूल के बीच निर्भरताओं की दिशा के बारे में है। भाग B इस बारे में है कि एक एब्स्ट्रैक्शन किसका उल्लेख कर सकता है: ऑर्डर संग्रहीत करने का एक इंटरफ़ेस ऑर्डर के बारे में बात करना चाहिए, SQL पंक्तियों या HTTP स्थिति कोड के बारे में नहीं।

## उत्पत्ति

Martin ने 1996 के एक *C++ Report* लेख, “The Dependency Inversion Principle”, में यह सिद्धांत प्रस्तुत किया, और इसे *Agile Software Development* (2002) में विकसित किया। उन्होंने इसकी तुलना संरचित डिज़ाइन की पारंपरिक परतदार शैली से की, जिसमें एक शीर्ष-स्तरीय नीति मॉड्यूल मध्य-स्तरीय मॉड्यूल को कॉल करता है, जो निम्न-स्तरीय यूटिलिटी मॉड्यूल को कॉल करते हैं, और हर परत अपने नीचे वाली को इम्पोर्ट करती है। उस शैली में, एक निम्न-स्तरीय मॉड्यूल में बदलाव पूरी तरह ऊपर तक बदलावों को मजबूर कर सकता है, और उच्च-स्तरीय नीति को उसकी यूटिलिटी साथ घसीटे बिना पुनः उपयोग नहीं किया जा सकता।

Martin ने देखा कि अच्छी तरह डिज़ाइन किए गए ऑब्जेक्ट-ओरिएंटेड प्रोग्राम इसे उलट देते हैं: नीति एक इंटरफ़ेस घोषित करती है, और यूटिलिटी उसे लागू करती है। उन्होंने बाद में इसे *Clean Architecture* (2017) की रीढ़ बनाया “Dependency Rule” के रूप में: सोर्स कोड निर्भरताएँ केवल भीतर की ओर, उच्च-स्तरीय नीति की ओर, इशारा करती हैं। Alistair Cockburn का [हेक्सागोनल आर्किटेक्चर](../हेक्सागोनल-आर्किटेक्चर/) (पोर्ट और एडैप्टर) और Jeffrey Palermo का [ओनियन आर्किटेक्चर](../ओनियन-आर्किटेक्चर/) उसी विचार की आर्किटेक्चरल अभिव्यक्तियाँ हैं।

## व्याख्या

हर फ़ंक्शन कॉल की दो दिशाएँ हैं: नियंत्रण की दिशा (रनटाइम पर कौन किसे कॉल करता है) और सोर्स-कोड निर्भरता की दिशा (कौन किसे इम्पोर्ट करता है)। भोले कोड में वे एक ही ओर इशारा करती हैं। `OrderService` `PostgresOrderTable` को कॉल करती है, इसलिए `order-service.ts` `postgres-order-table.ts` को इम्पोर्ट करती है। बिज़नेस नियम अब Postgres के बारे में जानता है।

DIP रनटाइम कॉल को वैसा ही रखता है और इम्पोर्ट को पलटता है। ऑर्डर मॉड्यूल अपने शब्दों में एक `OrderRepository` इंटरफ़ेस घोषित करता है। Postgres मॉड्यूल उस इंटरफ़ेस को इम्पोर्ट करता है और उसे लागू करता है। रनटाइम पर, `OrderService` अब भी Postgres कोड को कॉल करती है। कंपाइल समय पर, Postgres कोड ऑर्डर मॉड्यूल पर निर्भर है, और ऑर्डर मॉड्यूल किसी इन्फ्रास्ट्रक्चर चीज़ पर निर्भर नहीं।

यह परेशानी क्यों उठाएँ?

- **स्थिरता।** बिज़नेस नीति बिज़नेस कारणों से बदलती है। इन्फ्रास्ट्रक्चर तकनीकी कारणों से बदलता है: एक लाइब्रेरी अपग्रेड, एक डेटाबेस माइग्रेशन, एक नया क्लाउड प्रोवाइडर। DIP तकनीकी उथल-पुथल को नीति तक फैलने से रोकता है।
- **टेस्ट योग्यता।** एक एब्स्ट्रैक्शन पर निर्भर नीति को एक इन-मेमोरी कार्यान्वयन के साथ, मिलीसेकंड में, बिना नेटवर्क के टेस्ट किया जा सकता है।
- **स्थगन।** आप यह तय करने से पहले बिज़नेस नियम लिख और टेस्ट कर सकते हैं कि कौन-सा डेटाबेस या क्यू उपयोग करना है।
- **पुनः उपयोग और प्रतिस्थापन।** वही नीति अलग विवरणों के साथ चल सकती है: प्रोडक्शन में एक असली पेमेंट प्रोवाइडर, स्टेजिंग में एक सैंडबॉक्स।

शब्द “एब्स्ट्रैक्शन” को गलत पढ़ना आसान है। एक कंक्रीट क्लास से बनाया गया इंटरफ़ेस, उन्हीं मेथड नामों और उन्हीं वेंडर-विशिष्ट टाइप के साथ, कुछ भी नहीं उलटता। भाग B मायने रखता है: एब्स्ट्रैक्शन को उच्च-स्तरीय मॉड्यूल की ज़रूरतों से आकार दिया जाना चाहिए और उसकी शब्दावली में व्यक्त किया जाना चाहिए। स्वामित्व भी मायने रखता है। अगर इंटरफ़ेस इन्फ्रास्ट्रक्चर पैकेज में रहता है, तो नीति अब भी इन्फ्रास्ट्रक्चर इम्पोर्ट करती है। इंटरफ़ेस को नीति के साथ रहना चाहिए, एक पैटर्न जिसे Martin Fowler [सेपरेटेड इंटरफ़ेस](../सेपरेटेड-इंटरफ़ेस/) कहते हैं।

DIP को आसानी से तीन नज़दीकी विचारों से भ्रमित किया जाता है:

- **[डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/)** एक तकनीक है: एक ऑब्जेक्ट अपने सहयोगियों को बनाने के बजाय उन्हें बाहर से पाता है। यह उलटे एब्स्ट्रैक्शन के कार्यान्वयन देने का सामान्य तरीका है, हालाँकि आप कंक्रीट क्लासें इंजेक्ट करके कुछ भी नहीं उलट सकते हैं।
- **[इनवर्ज़न ऑफ़ कंट्रोल](../इनवर्ज़न-ऑफ़-कंट्रोल/)** व्यापक विचार है कि एक फ़्रेमवर्क आपके कोड को कॉल करता है न कि आपका कोड एक लाइब्रेरी को, जिसे अक्सर [हॉलीवुड सिद्धांत](../हॉलीवुड-सिद्धांत/) के रूप में संक्षेपित किया जाता है: “हमें कॉल मत करो, हम तुम्हें कॉल करेंगे”।
- **DIP** सोर्स-कोड निर्भरताओं की दिशा और एब्स्ट्रैक्शन के स्वामित्व के बारे में एक नियम है।

## उदाहरण

एक ऑर्डर फ़ुलफ़िलमेंट वर्कफ़्लो तय करता है कि भुगतान किए गए ऑर्डर कैसे भेजे जाएँ। पहला संस्करण सीधे इन्फ्रास्ट्रक्चर इम्पोर्ट करता है।

```typescript
// fulfillment/fulfill-order.ts (before)
import { Pool } from "pg";
import { ShipFastClient } from "shipfast-sdk";
import nodemailer from "nodemailer";

export class FulfillOrder {
  private readonly pool = new Pool({ connectionString: process.env.DATABASE_URL });
  private readonly carrier = new ShipFastClient({ apiKey: process.env.SHIPFAST_KEY! });
  private readonly mail = nodemailer.createTransport({ host: "smtp.internal" });

  async run(orderId: string): Promise<void> {
    const { rows } = await this.pool.query("SELECT * FROM orders WHERE id = $1", [orderId]);
    const order = rows[0];
    if (order.status !== "paid") return;
    const weight = order.items.reduce((g: number, i: any) => g + i.weight_grams * i.qty, 0);
    const label = await this.carrier.createLabel({ to: order.shipping_address, grams: weight, service: weight > 20_000 ? "FREIGHT" : "PARCEL" });
    await this.pool.query("UPDATE orders SET status = 'shipped', tracking = $2 WHERE id = $1", [orderId, label.trackingNumber]);
    await this.mail.sendMail({ to: order.email, subject: "Your order shipped", text: label.trackingUrl });
  }
}
```

यहाँ का बिज़नेस नियम छोटा और मूल्यवान है: केवल भुगतान किए गए ऑर्डर भेजे जाते हैं, भारी ऑर्डर फ़्रेट से जाते हैं, ग्राहक को एक ट्रैकिंग लिंक मिलता है। यह SQL कॉलम नामों, एक वेंडर SDK के टाइप और SMTP में दबा है। आप इसे एक डेटाबेस, एक कैरियर सैंडबॉक्स और एक मेल सर्वर के बिना टेस्ट नहीं कर सकते। कैरियर बदलने का मतलब है फ़ुलफ़िलमेंट नीति संपादित करना।

उलटाव के बाद, फ़ुलफ़िलमेंट मॉड्यूल अपनी भाषा में बताता है कि उसे क्या चाहिए।

```typescript
// fulfillment/ports.ts: owned by the high-level module
export interface OrderItem { sku: string; weightGrams: number; quantity: number }
export interface Address { name: string; line1: string; city: string; postalCode: string; country: string }
export interface FulfillableOrder {
  id: string;
  status: "pending" | "paid" | "shipped" | "canceled";
  customerEmail: string;
  shipTo: Address;
  items: OrderItem[];
}

export interface Orders {
  find(orderId: string): Promise<FulfillableOrder | undefined>;
  markShipped(orderId: string, trackingNumber: string): Promise<void>;
}

export type ServiceLevel = "parcel" | "freight";
export interface Shipment { trackingNumber: string; trackingUrl: string }

export interface Carrier {
  ship(to: Address, totalGrams: number, level: ServiceLevel): Promise<Shipment>;
}

export interface CustomerNotifier {
  orderShipped(email: string, orderId: string, shipment: Shipment): Promise<void>;
}
```

```typescript
// fulfillment/fulfill-order.ts: pure policy, no infrastructure imports
const FREIGHT_THRESHOLD_GRAMS = 20_000;

export class FulfillOrder {
  constructor(
    private readonly orders: Orders,
    private readonly carrier: Carrier,
    private readonly notifier: CustomerNotifier,
  ) {}

  async run(orderId: string): Promise<"shipped" | "skipped"> {
    const order = await this.orders.find(orderId);
    if (!order || order.status !== "paid") return "skipped";

    const grams = order.items.reduce((sum, i) => sum + i.weightGrams * i.quantity, 0);
    const level: ServiceLevel = grams > FREIGHT_THRESHOLD_GRAMS ? "freight" : "parcel";

    const shipment = await this.carrier.ship(order.shipTo, grams, level);
    await this.orders.markShipped(order.id, shipment.trackingNumber);
    await this.notifier.orderShipped(order.customerEmail, order.id, shipment);
    return "shipped";
  }
}
```

विवरण नीति के एब्स्ट्रैक्शन पर निर्भर हैं। एक [अडैप्टर](../अडैप्टर/) पोर्ट और वेंडर के बीच अनुवाद करता है।

```typescript
// infrastructure/shipfast-carrier.ts: imports fulfillment, never the reverse
interface ShipFastApi {
  createLabel(req: { to: Address; grams: number; service: "PARCEL" | "FREIGHT" }): Promise<{
    trackingNumber: string;
    trackingUrl: string;
  }>;
}

export class ShipFastCarrier implements Carrier {
  constructor(private readonly api: ShipFastApi) {}

  async ship(to: Address, totalGrams: number, level: ServiceLevel): Promise<Shipment> {
    const label = await this.api.createLabel({
      to,
      grams: totalGrams,
      service: level === "freight" ? "FREIGHT" : "PARCEL",
    });
    return { trackingNumber: label.trackingNumber, trackingUrl: label.trackingUrl };
  }
}
```

कंपोज़िशन रूट, आमतौर पर `main.ts`, एकमात्र जगह है जो हर कंक्रीट टाइप जानती है। टेस्ट उन्हीं पोर्ट के इन-मेमोरी कार्यान्वयनों का उपयोग करते हैं।

```typescript
// test/fulfill-order.test.ts
class InMemoryOrders implements Orders {
  readonly trackingNumbers = new Map<string, string>();
  constructor(private readonly byId = new Map<string, FulfillableOrder>()) {}
  async find(id: string) { return this.byId.get(id); }
  async markShipped(id: string, trackingNumber: string) {
    const o = this.byId.get(id);
    if (o) this.byId.set(id, { ...o, status: "shipped" });
    this.trackingNumbers.set(id, trackingNumber);
  }
}

const shipped: ServiceLevel[] = [];
const fakeCarrier: Carrier = {
  ship: async (_to, _grams, level) => {
    shipped.push(level);
    return { trackingNumber: "TRK1", trackingUrl: "https://track.example/TRK1" };
  },
};
const silentNotifier: CustomerNotifier = { orderShipped: async () => {} };

const orders = new InMemoryOrders(new Map([["o-1", {
  id: "o-1", status: "paid", customerEmail: "ana@example.com",
  shipTo: { name: "Ana", line1: "1 Main St", city: "Springfield", postalCode: "12345", country: "US" },
  items: [{ sku: "SOFA-3", weightGrams: 45_000, quantity: 1 }],
}]]));

const outcome = await new FulfillOrder(orders, fakeCarrier, silentNotifier).run("o-1");
console.assert(outcome === "shipped" && shipped[0] === "freight", "heavy orders go by freight");
```

ध्यान दें कि पोर्ट में क्या नहीं है: वेंडर से कोई `PARCEL` स्ट्रिंग स्थिरांक नहीं, कोई SQL पंक्तियाँ नहीं, कोई SMTP विकल्प नहीं। दूसरे कैरियर पर जाने का मतलब है एक और एडैप्टर लिखना। `FulfillOrder` और उसके टेस्ट जैसे हैं वैसे रहते हैं।

## कब उपयोग करें

- बिज़नेस नियम उस इन्फ्रास्ट्रक्चर पर निर्भर हैं जो अपने कारणों से बदलता है: डेटाबेस, क्यू, पेमेंट या शिपिंग प्रोवाइडर, ईमेल सर्विस, क्लाउड SDK।
- आप डोमेन नीति को बाहरी सिस्टम के बिना, जल्दी और निश्चित रूप से टेस्ट करना चाहते हैं।
- एक वेंडर या तकनीक का चुनाव अनिश्चित है या बदलने की संभावना है, और आप चाहते हैं कि निर्णय पलटना सस्ता हो।
- कई टीमें नीति और इन्फ्रास्ट्रक्चर पर अलग-अलग काम करती हैं और उन्हें उनके बीच एक स्थिर अनुबंध चाहिए।
- आप एक लाइब्रेरी या फ़्रेमवर्क बना रहे हैं और चाहते हैं कि उपयोगकर्ता अपने कार्यान्वयन जोड़ें।

## कब उपयोग न करें

- सरल CRUD (बनाओ, पढ़ो, अपडेट करो, हटाओ) एप्लिकेशन जहाँ बचाने के लिए कम नीति है, और “बिज़नेस लॉजिक” डेटाबेस स्कीमा है।
- निर्भरताएँ जो स्थिर और सार्वभौमिक हैं, जैसे भाषा की स्टैंडर्ड लाइब्रेरी, `Date` या `Math`। उन्हें लपेटना बिना सुरक्षा के शोर जोड़ता है।
- अल्पजीवी स्क्रिप्ट, प्रोटोटाइप और स्पाइक जहाँ लिखने की गति बदलने योग्यता से अधिक मायने रखती है।
- जब एकमात्र कार्यान्वयन हमेशा वर्तमान वाला होगा और उसके विरुद्ध टेस्ट करना सस्ता है, उदाहरण के लिए टेस्ट में उपयोग किया जाने वाला एक एम्बेडेड डेटाबेस।
- जब एब्स्ट्रैक्शन बस एक वेंडर के API को दर्शाएगा। वह कपलिंग को घटाए बिना खिसकाता है।

## सिद्धांत को लागू करना

1. **नीति पहचानें।** वह कोड खोजें जो बिज़नेस निर्णयों को एनकोड करता है, और वह इन्फ्रास्ट्रक्चर जिसकी ओर वह पहुँचता है।
2. **पोर्ट को नीति के दृष्टिकोण से लिखें।** उसका नाम ज़रूरत पर रखें (`Carrier`, `Orders`), डोमेन टाइप का उपयोग करें, और केवल वे ऑपरेशन शामिल करें जिन्हें यह नीति कॉल करती है। यहीं [इंटरफ़ेस पृथक्करण सिद्धांत](../इंटरफ़ेस-पृथक्करण-सिद्धांत/) मदद करता है।
3. **इंटरफ़ेस को नीति के साथ रखें।** इन्फ्रास्ट्रक्चर पैकेज उसे इम्पोर्ट करता है। अपने बिल्ड या लिंटर में एक निर्भरता नियम से जाँचें कि डोमेन मॉड्यूल कभी इन्फ्रास्ट्रक्चर मॉड्यूल इम्पोर्ट न करें; एक [आर्किटेक्चर फ़िटनेस फ़ंक्शन](../आर्किटेक्चर-फ़िटनेस-फ़ंक्शन/) इसे स्वचालित रूप से लागू कर सकता है।
4. **किनारे पर एडैप्टर लागू करें।** डोमेन टाइप और वेंडर टाइप के बीच अनुवाद एडैप्टर के भीतर करें, नीति में नहीं।
5. **एक कंपोज़िशन रूट में जोड़ें।** हाथ से कंस्ट्रक्टर इंजेक्शन का उपयोग करें; कंटेनर की ओर केवल तब जाएँ जब ऑब्जेक्ट ग्राफ़ बड़ा हो जाए।
6. **दोनों पक्षों को टेस्ट करें।** नीति को नकली ऑब्जेक्ट से यूनिट टेस्ट करें। हर एडैप्टर के विरुद्ध असली निर्भरता के साथ इंटीग्रेशन टेस्ट चलाएँ, ताकि नकली ऑब्जेक्ट वास्तविकता से न भटकें।

## गलत उपयोग और सीमाएँ

- **हर चीज़ के लिए इंटरफ़ेस।** ठीक एक `UserService` कार्यान्वयन वाला एक `IUserService`, केवल आदत से बनाया गया, एक फ़ाइल और एडिटर में एक छलांग जोड़ता है, और अगर दोनों एक ही मॉड्यूल में रहते हैं तो कुछ भी नहीं उलटता।
- **विवरण के आकार के एब्स्ट्रैक्शन।** `query(sql: string)` वाला एक `DatabasePort` विवरण को एब्स्ट्रैक्शन से होकर रिसाता है और भाग B का उल्लंघन करता है।
- **गलत स्वामित्व।** इंटरफ़ेस को एक साझा “contracts” या इन्फ्रास्ट्रक्चर पैकेज में रखना मूल निर्भरता को फिर से बना सकता है, अब एक अतिरिक्त कड़ी के साथ।
- **कंटेनर पूजा।** रिफ़्लेक्शन-आधारित इंजेक्शन कंटेनर पर भारी निर्भरता निर्भरता ग्राफ़ छिपा सकती है। DIP संरचना के बारे में है; सादे कंस्ट्रक्टर आमतौर पर पर्याप्त हैं।
- **न्यूनतम साझा हर।** हर संभावित वेंडर में फ़िट होने के लिए डिज़ाइन किया गया एक एब्स्ट्रैक्शन वे फ़ीचर खो सकता है जिनकी आपको वास्तव में ज़रूरत है, जैसे ट्रांज़ैक्शन, स्ट्रीमिंग, या बैच ऑपरेशन। अपनी नीति की ज़रूरतों के लिए डिज़ाइन करें, काल्पनिक विकल्पों के लिए नहीं।
- **रिसते एब्स्ट्रैक्शन कभी-कभी अपरिहार्य हैं।** असली निर्भरता का विलंब, आंशिक विफलता और संगति अर्थ अब भी मायने रखते हैं। एक पोर्ट एक रिमोट कॉल को एक स्थानीय कॉल की तरह व्यवहार नहीं करवा सकता; देखें [लीकी एब्स्ट्रैक्शन](../लीकी-एब्स्ट्रैक्शन/)।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| बिज़नेस नीति इन्फ्रास्ट्रक्चर उथल-पुथल से सुरक्षित है | अधिक टाइप, फ़ाइलें और अप्रत्यक्षता |
| डोमेन लॉजिक के तेज़, निश्चित टेस्ट | इंटीग्रेशन टेस्ट के बिना नकली ऑब्जेक्ट असली व्यवहार से भटक सकते हैं |
| तकनीकी निर्णय स्थगित या पलटे जा सकते हैं | कॉल साइट से कार्यान्वयन तक नेविगेट करने में अतिरिक्त चरण लगते हैं |
| स्पष्ट आर्किटेक्चरल सीमाएँ जिन्हें टूलिंग से लागू किया जा सकता है | खराब डिज़ाइन किए गए पोर्ट विवरण रिसाते हैं या ज़रूरी फ़ीचर रोकते हैं |
| प्लगइन और वैकल्पिक कार्यान्वयन सक्षम करता है | कम नीति वाले पतले एप्लिकेशन के लिए अति |

केंद्रीय तनाव सीधेपन और सुरक्षा के बीच है। डेटाबेस को सीधे कॉल करना इरादे से काम करने वाले कोड तक का सबसे छोटा रास्ता है, और यह आपके नियमों को आज की तकनीक से जोड़ देता है। निर्भरता उलटने में एक इंटरफ़ेस, एक एडैप्टर और कुछ जोड़ने की लागत आती है, और यह आपको ऐसे नियम देता है जिन्हें टेस्ट किया जा सकता है, जिनके बारे में तर्क किया जा सकता है, और जिन्हें तकनीक बदलने पर रखा जा सकता है। वह लागत वहाँ ख़र्च करें जहाँ नीति मूल्यवान हो और विवरण अस्थिर।

## संबंधित पैटर्न

- [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/): उलटे एब्स्ट्रैक्शन के कार्यान्वयन देने का सामान्य तंत्र।
- [इनवर्ज़न ऑफ़ कंट्रोल](../इनवर्ज़न-ऑफ़-कंट्रोल/) और [हॉलीवुड सिद्धांत](../हॉलीवुड-सिद्धांत/): प्रवाह को कौन नियंत्रित करता है, इस बारे में व्यापक विचार; DIP सोर्स निर्भरताओं की दिशा के बारे में है।
- [हेक्सागोनल आर्किटेक्चर](../हेक्सागोनल-आर्किटेक्चर/) और [क्लीन आर्किटेक्चर](../क्लीन-आर्किटेक्चर/): DIP पर बने आर्किटेक्चर, कोर के स्वामित्व वाले पोर्ट और किनारे पर एडैप्टर के साथ।
- [सेपरेटेड इंटरफ़ेस](../सेपरेटेड-इंटरफ़ेस/): एक पैकेज में एक इंटरफ़ेस परिभाषित करने और दूसरे में उसे लागू करने का Fowler का पैटर्न।
- [इंटरफ़ेस पृथक्करण सिद्धांत](../इंटरफ़ेस-पृथक्करण-सिद्धांत/): पोर्ट को संकीर्ण और क्लाइंट के आकार का रखता है।
- [स्थिर एब्स्ट्रैक्शन सिद्धांत](../स्थिर-एब्स्ट्रैक्शन-सिद्धांत/): पैकेज स्तर पर DIP; स्थिर पैकेज एब्स्ट्रैक्ट होने चाहिए।
- [अडैप्टर](../अडैप्टर/): एक वेंडर API के संदर्भ में एक पोर्ट का सामान्य कार्यान्वयन।
- [ओपन-क्लोज़्ड सिद्धांत](../ओपन-क्लोज़्ड-सिद्धांत/): उलटी निर्भरताएँ ही नए कार्यान्वयनों को नीति संशोधित किए बिना जुड़ने देती हैं।

## संदर्भ और आगे पढ़ने के लिए

- Robert C. Martin, “The Dependency Inversion Principle”, *C++ Report*, 1996।
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002। <https://www.informit.com/store/agile-software-development-principles-patterns-and-practices-9780135974445>
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017, अध्याय 11, “DIP: The Dependency Inversion Principle”। <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Martin Fowler, “Inversion of Control Containers and the Dependency Injection pattern”, martinfowler.com, 2004। <https://martinfowler.com/articles/injection.html>
- Brett L. Schuchert, “DIP in the Wild”, martinfowler.com, 2013। <https://martinfowler.com/articles/dipInTheWild.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। Separated Interface का वर्णन करती है।
- Microsoft, “Architectural principles”, .NET आर्किटेक्चर मार्गदर्शिकाएँ। डिपेंडेंसी इनवर्ज़न और स्पष्ट निर्भरताओं को कवर करती हैं। <https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/architectural-principles>
- Steve Freeman और Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009।
- Wikipedia, “Dependency inversion principle”। <https://en.wikipedia.org/wiki/Dependency_inversion_principle>
