---
title: फ़साड
slug: फ़साड
category: object-oriented-design
kind: pattern
summary: किसी जटिल सबसिस्टम के सामने एक सरल, काम-उन्मुख इंटरफ़ेस दें ताकि अधिकांश क्लाइंट को कभी सबसिस्टम की कई क्लासें सीखने की ज़रूरत न पड़े।
aliases:
  - फ़साड
  - Facade
tags:
  - gof
  - structural
  - encapsulation
  - layering
related:
  - अडैप्टर
  - मीडिएटर
  - रिमोट-फ़साड
  - गेटवे
  - api-गेटवे
  - सर्विस-लेयर
  - रैपर-फ़साड
  - डिमीटर-का-नियम
---
# फ़साड

## सारांश

एक फ़साड एक ऐसा ऑब्जेक्ट है जो कुछ उच्च-स्तरीय ऑपरेशन देता है (“यह ऑर्डर दें”, “इस वीडियो को कन्वर्ट करें”, “यह इनवॉइस भेजें”) और कई निचले-स्तर की क्लासों का समन्वय करके उन्हें पूरा करता है। क्लाइंट यह सीखने के बजाय कि कौन-से ऑब्जेक्ट बनाने हैं, उन्हें किस क्रम में कॉल करना है और कुछ विफल होने पर सफ़ाई कैसे करनी है, फ़साड को कॉल करते हैं। सबसिस्टम उन कुछ क्लाइंट के लिए पूरी तरह उपलब्ध रहता है जिन्हें उसके विवरण चाहिए; फ़साड बस सामान्य रास्ते को छोटा बनाता है।

## उद्देश्य

किसी सबसिस्टम में इंटरफ़ेस के एक सेट के लिए एक एकीकृत इंटरफ़ेस प्रदान करना। एक फ़साड एक उच्च-स्तरीय इंटरफ़ेस परिभाषित करता है जो सबसिस्टम को उपयोग करना आसान बनाता है। यह उन ऑब्जेक्ट की संख्या घटाता है जिनके बारे में क्लाइंट को जानना होता है, और इस तरह क्लाइंट और सबसिस्टम के आंतरिक हिस्सों के बीच कपलिंग घटाता है, उन क्लाइंट से सबसिस्टम को छिपाए बिना जिन्हें उसकी ज़रूरत है।

## समस्या

आपकी दुकान में एक ऑर्डर देने में पाँच मॉड्यूल शामिल हैं, जिनमें से हर एक का मालिक एक अलग टीम है: इन्वेंटरी (स्टॉक आरक्षित करना), प्राइसिंग (टैक्स और छूट की गणना), पेमेंट (कार्ड को अधिकृत करना), फ़ुलफ़िलमेंट (एक शिपमेंट बनाना) और नोटिफ़िकेशन (पुष्टि ईमेल भेजना)। हर मॉड्यूल का अपना एक उचित API है। परेशानी कॉलर में है।

वेब चेकआउट कंट्रोलर पाँचों को सही क्रम में, सही क्षतिपूर्तियों के साथ कॉल करता है: अगर पेमेंट ऑथराइज़ेशन विफल होता है, तो स्टॉक आरक्षण छोड़ दें; अगर शिपमेंट बनाना विफल होता है, तो ऑथराइज़ेशन रद्द करें और स्टॉक छोड़ दें। फिर मोबाइल API को चेकआउट चाहिए था और उसने कंट्रोलर कॉपी कर लिया। फिर कस्टमर सपोर्ट ने “ग्राहक की ओर से ऑर्डर दें” स्क्रीन बनाई और उसे फिर से कॉपी किया। फिर सब्सक्रिप्शन नवीनीकरण जॉब ने इसे चौथी बार कॉपी किया, लेकिन पेमेंट विफल होने पर आरक्षण छोड़ना भूल गया, इसलिए हर रात बिक्री योग्य पूल से स्टॉक रिसता रहता है।

अब चार कॉलर पाँच सबसिस्टम की आंतरिक कोरियोग्राफ़ी जानते हैं। जब पेमेंट ने अपना ऑथराइज़ेशन API बदला, तो चार जगहें टूट गईं। कोई भी विश्वास के साथ नहीं कह सकता कि ऑर्डर देने का मानक क्रम क्या है, क्योंकि ऐसे चार क्रम हैं।

## संदर्भ और प्रभावी कारक

- **सबसिस्टम अच्छे कारणों से समृद्ध हैं।** इन्वेंटरी, पेमेंट और फ़ुलफ़िलमेंट, हर एक को अपने उपयोग के मामलों के लिए बारीक ऑपरेशन चाहिए।
- **अधिकांश क्लाइंट सामान्य काम चाहते हैं।** वेब, मोबाइल, सपोर्ट और नवीनीकरण कॉलर सभी “एक ऑर्डर दें” चाहते हैं, उसके पीछे के पाँच चरण नहीं।
- **कोरियोग्राफ़ी ज्ञान है।** कॉल का क्रम और विफलता पर क्षतिपूर्तियाँ बिज़नेस नियम हैं और एक ही जगह होनी चाहिए।
- **कपलिंग फैलती है।** हर क्लाइंट जो सबसिस्टम क्लासों को सीधे कॉल करता है, एक और जगह है जो उन क्लासों के बदलने पर टूटती है।
- **कुछ क्लाइंट को विवरण चाहिए।** वेयरहाउस टूल को वास्तव में इन्वेंटरी का बारीक आरक्षण API चाहिए, इसलिए सबसिस्टम को पूरी तरह छिपाना गलत होगा।
- **एक और परत बनाए रखने के लिए एक और चीज़ है।** जो फ़साड केवल मेथड के नाम बदलता है, वह बिना लाभ के इनडायरेक्शन जोड़ता है।

## समाधान

एक फ़साड क्लास बनाएँ जिसके मेथड उन कामों से मेल खाते हों जो क्लाइंट वास्तव में करते हैं। फ़साड जानता है कि काम के हर हिस्से के लिए कौन-से सबसिस्टम ऑब्जेक्ट ज़िम्मेदार हैं और उन्हें सही क्रम में कॉल करता है, जोड़ने वाले काम (डेटा मैपिंग, क्षतिपूर्ति, क्रम) को संभालते हुए। सबसिस्टम क्लासों को नहीं पता कि फ़साड मौजूद है। जो क्लाइंट सरल रास्ता चाहते हैं वे फ़साड पर निर्भर होते हैं; जिन्हें अधिक चाहिए वे अब भी सबसिस्टम का सीधे उपयोग कर सकते हैं।

प्रतिभागी हैं:

- **फ़साड**: सरलीकृत प्रवेश बिंदु, उदाहरण के लिए `placeOrder` वाला `OrderPlacement`। यह सबसिस्टम ऑब्जेक्ट को डेलिगेट करता है और उनके बीच के क्रम का मालिक है।
- **सबसिस्टम क्लासें**: `InventoryService`, `PricingService`, `PaymentService`, `FulfillmentService`, `NotificationService`। ये असली काम करती हैं और इनके पास फ़साड का कोई रेफ़रेंस नहीं होता।
- **क्लाइंट**: वेब कंट्रोलर, मोबाइल API, सपोर्ट टूल और नवीनीकरण जॉब, जिनमें से हर एक अब एक मेथड कॉल करता है।

एक फ़साड सबसिस्टम के स्तर पर [सूचना छिपाना](../सूचना-छिपाना/) का एक साधन है, और यह क्लाइंट को [डिमीटर का नियम](../डिमीटर-का-नियम/) का पालन करने में मदद करता है: पाँच तक पहुँचने के लिए किसी के भीतर से गुज़रने के बजाय एक सहयोगी से बात करें।

## संरचना

```mermaid
classDiagram
    class WebCheckout
    class RenewalJob
    class OrderPlacement {
        +placeOrder(request) Promise~PlacedOrder~
    }
    class InventoryService {
        +reserve(lines) Promise~Reservation~
        +release(reservationId) Promise~void~
    }
    class PricingService {
        +price(lines, address) Promise~PriceBreakdown~
    }
    class PaymentService {
        +authorize(token, cents) Promise~Authorization~
        +void(authorizationId) Promise~void~
    }
    class FulfillmentService {
        +createShipment(order) Promise~Shipment~
    }
    class NotificationService {
        +orderConfirmed(order) Promise~void~
    }
    WebCheckout --> OrderPlacement
    RenewalJob --> OrderPlacement
    OrderPlacement --> InventoryService
    OrderPlacement --> PricingService
    OrderPlacement --> PaymentService
    OrderPlacement --> FulfillmentService
    OrderPlacement --> NotificationService
```

सभी तीर क्लाइंट से फ़साड की ओर अंदर और फ़साड से सबसिस्टम की ओर बाहर इशारा करते हैं। कोई भी तीर किसी सबसिस्टम क्लास से वापस फ़साड की ओर इशारा नहीं करता, और यही बात एक फ़साड को एक [मीडिएटर](../मीडिएटर/) से अलग करती है, जिसके सहकर्मी मीडिएटर को जानते और कॉल करते हैं।

## उदाहरण

सबसिस्टम इंटरफ़ेस जैसे हैं वैसे ही रहते हैं। फ़साड उनका समन्वय करता है, उन क्षतिपूर्तियों सहित जिनमें कॉपी किए गए कंट्रोलर बार-बार गलती करते रहे।

```typescript
interface OrderLine { sku: string; quantity: number }
interface Address { line1: string; city: string; postalCode: string; country: string }
interface Reservation { id: string; expiresAt: Date }
interface PriceBreakdown { subtotalCents: number; discountCents: number; taxCents: number; totalCents: number }
interface Authorization { id: string; amountCents: number }
interface Shipment { id: string; carrier: string; estimatedDelivery: string }

interface InventoryService {
  reserve(lines: readonly OrderLine[]): Promise<Reservation>;
  commit(reservationId: string, orderId: string): Promise<void>;
  release(reservationId: string): Promise<void>;
}
interface PricingService { price(lines: readonly OrderLine[], shipTo: Address, couponCode?: string): Promise<PriceBreakdown> }
interface PaymentService {
  authorize(paymentToken: string, amountCents: number, orderId: string): Promise<Authorization>;
  void(authorizationId: string): Promise<void>;
}
interface FulfillmentService { createShipment(orderId: string, lines: readonly OrderLine[], shipTo: Address): Promise<Shipment> }
interface NotificationService { orderConfirmed(email: string, orderId: string, total: PriceBreakdown, shipment: Shipment): Promise<void> }
interface Logger { error(msg: string, data: object): void }

export interface PlaceOrderRequest {
  customerEmail: string;
  lines: readonly OrderLine[];
  shipTo: Address;
  paymentToken: string;
  couponCode?: string;
}

export type PlaceOrderResult =
  | { ok: true; orderId: string; totalCents: number; estimatedDelivery: string }
  | { ok: false; reason: "out-of-stock" | "payment-declined" | "fulfillment-unavailable" };

export class OrderPlacement {
  constructor(
    private readonly inventory: InventoryService,
    private readonly pricing: PricingService,
    private readonly payments: PaymentService,
    private readonly fulfillment: FulfillmentService,
    private readonly notifications: NotificationService,
    private readonly log: Logger,
    private readonly newOrderId: () => string = () => `ord_${crypto.randomUUID()}`,
  ) {}

  async placeOrder(req: PlaceOrderRequest): Promise<PlaceOrderResult> {
    const orderId = this.newOrderId();

    let reservation: Reservation;
    try {
      reservation = await this.inventory.reserve(req.lines);
    } catch {
      return { ok: false, reason: "out-of-stock" };
    }

    let auth: Authorization | undefined;
    try {
      const price = await this.pricing.price(req.lines, req.shipTo, req.couponCode);
      try {
        auth = await this.payments.authorize(req.paymentToken, price.totalCents, orderId);
      } catch {
        await this.inventory.release(reservation.id);
        return { ok: false, reason: "payment-declined" };
      }

      let shipment: Shipment;
      try {
        shipment = await this.fulfillment.createShipment(orderId, req.lines, req.shipTo);
      } catch {
        await Promise.allSettled([this.payments.void(auth.id), this.inventory.release(reservation.id)]);
        return { ok: false, reason: "fulfillment-unavailable" };
      }

      await this.inventory.commit(reservation.id, orderId);
      // A failed email must not fail the order.
      this.notifications
        .orderConfirmed(req.customerEmail, orderId, price, shipment)
        .catch((err) => this.log.error("confirmation email failed", { orderId, err: String(err) }));

      return { ok: true, orderId, totalCents: price.totalCents, estimatedDelivery: shipment.estimatedDelivery };
    } catch (err) {
      // Unexpected failure: undo whatever was done so far, then surface the error.
      await Promise.allSettled([
        auth ? this.payments.void(auth.id) : Promise.resolve(),
        this.inventory.release(reservation.id),
      ]);
      throw err;
    }
  }
}
```

हर क्लाइंट सिकुड़कर एक कॉल बन जाता है। यह वेब कंट्रोलर है; नवीनीकरण जॉब और सपोर्ट टूल भी ऐसे ही दिखते हैं:

```typescript
declare const orderPlacement: OrderPlacement; // built once by the composition root

async function handleCheckout(body: PlaceOrderRequest): Promise<{ status: number; json: unknown }> {
  const result = await orderPlacement.placeOrder(body);
  if (result.ok) return { status: 201, json: result };
  const status = result.reason === "out-of-stock" ? 409 : result.reason === "payment-declined" ? 402 : 503;
  return { status, json: { error: result.reason } };
}
```

वेयरहाउस टूल, जिसे हाथ से स्टॉक आरक्षित करना और छोड़ना होता है, `InventoryService` का सीधे उपयोग करता रहता है। फ़साड ने वह नहीं छीना। कोरियोग्राफ़ी के टेस्ट पाँच इन-मेमोरी नकली का उपयोग करते हैं और असर्ट करते हैं, उदाहरण के लिए, कि अस्वीकृत पेमेंट आरक्षण छोड़ देता है और कभी शिपमेंट नहीं बनाता; हर सबसिस्टम के टेस्ट वहीं रहते हैं जहाँ वे थे।

## कब उपयोग करें

- कई क्लाइंट किसी सबसिस्टम के विरुद्ध एक ही बहु-चरणीय क्रम दोहराते हैं, और उस क्रम में क्रम संबंधी नियम या क्षतिपूर्तियाँ शामिल हैं।
- आप किसी सिस्टम को परतों में बाँटना चाहते हैं: हर परत अगली परत से हर क्लास के बजाय प्रवेश बिंदुओं के एक छोटे सेट के ज़रिए बात करती है।
- कोई लाइब्रेरी या SDK (सॉफ़्टवेयर डेवलपमेंट किट) शक्तिशाली लेकिन लंबी-चौड़ी है, और आपके अधिकांश कोड को उससे एक या दो सामान्य वर्कफ़्लो चाहिए।
- आप लेगेसी कोड को लपेट रहे हैं ताकि नया कोड एक साफ़, काम-उन्मुख सतह पर निर्भर हो जबकि उसके पीछे लेगेसी के आंतरिक हिस्से बदले जाते रहें।
- आप कंपाइल-समय या बिल्ड-समय की निर्भरताएँ घटाना चाहते हैं, ताकि किसी सबसिस्टम के आंतरिक हिस्सों में बदलाव केवल फ़साड को पुनः बिल्ड करे या तोड़े।

## कब उपयोग न करें

- फ़साड बस हर मेथड को एक-से-एक आगे भेजेगा। वह एक [मिडिल मैन](../मिडिल-मैन/) है, और वह कुछ भी सरल किए बिना एक परत जोड़ता है।
- क्लाइंट को सबसिस्टम के अधिकांश लचीलेपन की ज़रूरत है। उन्हें एक संकीर्ण फ़साड से होकर जाने को मजबूर करने से एक लगातार बढ़ता फ़साड बनता है जो सबसिस्टम की नकल करता है।
- इंटरफ़ेस पहले से मौजूद है और आपको उसे किसी दूसरे अपेक्षित इंटरफ़ेस से मिलाना है। वह [अडैप्टर](../अडैप्टर/) है।
- सबसिस्टम नेटवर्क के पार रहता है और लक्ष्य कम राउंड ट्रिप है। आपको एक [रिमोट फ़साड](../रिमोट-फ़साड/) या एक [API गेटवे](../api-गेटवे/) चाहिए, जो सीरियलाइज़ेशन, वर्ज़निंग और विलंबता की ऐसी चिंताएँ लाते हैं जो एक इन-प्रोसेस फ़साड नहीं लाता।
- “फ़साड” वह जगह बनता जा रहा है जहाँ सारा बिज़नेस लॉजिक रहता है। एक फ़साड समन्वय करता है; डोमेन निर्णय सबसिस्टम या डोमेन मॉडल में होने चाहिए, अन्यथा आप एक [गॉड ऑब्जेक्ट](../गॉड-ऑब्जेक्ट/) बना रहे हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| क्लाइंट कई क्लासों के बजाय एक छोटे इंटरफ़ेस पर निर्भर होते हैं | बनाए रखने और सबसिस्टम के बदलावों के साथ तालमेल में रखने के लिए एक और परत |
| कोरियोग्राफ़ी और क्षतिपूर्तियाँ एक ही जगह रहती हैं | अगर हर नई ज़रूरत इसमें जोड़ी जाए तो यह गॉड ऑब्जेक्ट बन सकता है |
| सबसिस्टम के आंतरिक हिस्से क्लाइंट को तोड़े बिना बदल सकते हैं | एक संकीर्ण फ़साड वे क्षमताएँ छिपा सकता है जिनकी कुछ क्लाइंट को ज़रूरत है, जिससे वे उसे असंगत ढंग से दरकिनार करने को ललचाते हैं |
| हर सबसिस्टम के लिए नकली के साथ वर्कफ़्लो को टेस्ट करना आसान है | केवल मेथड के नाम बदलने वाले पतले फ़साड बिना मूल्य के इनडायरेक्शन जोड़ते हैं |
| सबसिस्टम उन्नत क्लाइंट के लिए उपलब्ध रहता है | जब फ़साड कई टीमों के सबसिस्टम में फैला हो तो स्वामित्व अस्पष्ट होता है |

केंद्रीय तनाव अधिकांश कॉलर के लिए सरलता और कुछ के लिए शक्ति के बीच है। एक फ़साड तब अपनी जगह कमाता है जब वह ऐसे ज्ञान (क्रम, क्षतिपूर्ति, डिफ़ॉल्ट) को पकड़ता है जिसे कॉलर अन्यथा दोहराते। वह अपना मूल्य तब खोता है जब वह या तो कॉल को एक-से-एक आगे भेजता है या सबसिस्टम जो कुछ कर सकता है वह सब उजागर करने की कोशिश करता है। इसे कामों के इर्द-गिर्द डिज़ाइन करें, इसे लॉजिक में पतला लेकिन समन्वय में मोटा रखें, और उन्नत क्लाइंट को जानबूझकर इसके बगल से जाने दें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **मेथड को कामों के नाम पर रखें।** `placeOrder`, `refundOrder`, `renewSubscription`; न कि `callInventoryThenPayments`।
- **सबसिस्टम टाइप नहीं, डोमेन परिणाम लौटाएँ।** ऊपर का फ़साड क्लाइंट तक `Authorization` लीक करने के बजाय `PlaceOrderResult` लौटाता है, ताकि सबसिस्टम टाइप बिना बाहर लहरें फैलाए बदल सकें।
- **फ़साड को स्टेटलेस रखें।** सबसिस्टम निर्भरताओं को कंस्ट्रक्टर के ज़रिए इंजेक्ट करें और हर रिक्वेस्ट का डेटा मेथड पैरामीटर में रखें, ताकि एक इंस्टेंस सभी कॉलर की सेवा करे।
- **कई फ़साड ठीक हैं।** एक बड़े सबसिस्टम में सब कुछ करने वाले एक फ़साड के बजाय हर क्लाइंट समूह (चेकआउट, बैक ऑफ़िस, रिपोर्टिंग) के लिए एक फ़साड हो सकता है।
- **पड़ोसियों को जानें।** [रैपर फ़साड](../रैपर-फ़साड/) C सॉकेट जैसे निचले-स्तर के, गैर-ऑब्जेक्ट-ओरिएंटेड API को क्लासों में लपेटता है। [गेटवे](../गेटवे/) एक बाहरी सिस्टम तक पहुँच को लपेटता है। [सर्विस लेयर](../सर्विस-लेयर/) ऑपरेशन की एक एप्लिकेशन-व्यापी सीमा है, जो अक्सर फ़साड से बनी होती है। [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/) डोमेन मॉडल के बीच अनुवाद करती है, जिसकी कोशिश एक फ़साड नहीं करता।
- **वितरित कोरियोग्राफ़ी अलग है।** जब सबसिस्टम अपने डेटाबेस वाली अलग सेवाएँ बन जाते हैं, तो उदाहरण की क्षतिपूर्तियाँ स्थायी स्टेट, रीट्राई और टाइमआउट वाला एक सागा बन जाती हैं। एक इन-प्रोसेस फ़साड काफ़ी नहीं है।

## ज्ञात उपयोग

- SLF4J (Simple Logging Facade for Java) एप्लिकेशन को एक ही लॉगिंग API देता है, जिसके पीछे Logback, Log4j या java.util.logging में से कोई भी लॉगिंग लाइब्रेरी काम कर सकती है।
- jQuery का `$` फ़ंक्शन और उसके मेथड शुरुआती ब्राउज़रों के असंगत DOM और XMLHttpRequest API पर एक फ़साड थे।
- AWS SDK for Java का `TransferManager` मल्टीपार्ट अपलोड, रीट्राई और समानांतर हिस्सों को सरल अपलोड और डाउनलोड कॉल के पीछे लपेटता है।
- कंपाइलर अक्सर स्कैनर, पार्सर और कोड जनरेटर सबसिस्टम के सामने एक अकेला “compile” प्रवेश बिंदु उपलब्ध कराते हैं, जो Design Patterns पुस्तक का प्रेरक उदाहरण है।
- ऑपरेटिंग सिस्टम शेल और `git` के porcelain कमांड जैसे कमांड-लाइन टूल निचले-स्तर के “plumbing” कमांड के सामने बैठते हैं।

## संबंधित पैटर्न

- [अडैप्टर](../अडैप्टर/): एक मौजूदा इंटरफ़ेस को उसमें बदलता है जिसकी क्लाइंट अपेक्षा करता है; एक फ़साड एक नया, सरल इंटरफ़ेस परिभाषित करता है।
- [मीडिएटर](../मीडिएटर/): उन सहकर्मियों के बीच संचार को केंद्रीकृत करता है जो मीडिएटर को जानते हैं; फ़साड के पीछे की सबसिस्टम क्लासें नहीं जानतीं कि वह मौजूद है।
- [रिमोट फ़साड](../रिमोट-फ़साड/): एक मोटे दाने वाला फ़साड, जिसे एक बारीक ऑब्जेक्ट मॉडल तक नेटवर्क राउंड ट्रिप घटाने के लिए डिज़ाइन किया गया है।
- [गेटवे](../गेटवे/): एक ऑब्जेक्ट जो किसी बाहरी सिस्टम या संसाधन तक पहुँच को लपेटता है; यह अक्सर किसी विदेशी API पर एक फ़साड जैसा दिखता है।
- [API गेटवे](../api-गेटवे/): कई सेवाओं के लिए नेटवर्क-स्तर का एक अकेला प्रवेश बिंदु, फ़साड का इन्फ्रास्ट्रक्चर वाला चचेरा भाई।
- [सर्विस लेयर](../सर्विस-लेयर/): ऑपरेशन की एक एप्लिकेशन सीमा, जो अक्सर फ़साड के एक सेट के रूप में लागू होती है।
- [रैपर फ़साड](../रैपर-फ़साड/): प्रोसीजरल, निचले-स्तर के API को सुसंगत क्लासों में लपेटता है।
- [डिमीटर का नियम](../डिमीटर-का-नियम/): एक फ़साड क्लाइंट को किसी सबसिस्टम में नेविगेट करने के बजाय एक तात्कालिक सहयोगी से बात करने देता है।

## संदर्भ और आगे पढ़ने के लिए

- Erich Gamma, Richard Helm, Ralph Johnson और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Facade की मूल कैटलॉग प्रविष्टि।
- Eric Freeman और Elisabeth Robson, *Head First Design Patterns*, दूसरा संस्करण, O'Reilly Media, 2020। अध्याय 7 एक होम थिएटर फ़साड के साथ Adapter और Facade को साथ में समझाता है।
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। “Remote Facade”, “Gateway” और “Service Layer” देखें। <https://martinfowler.com/books/eaa.html>
- Douglas C. Schmidt, Michael Stal, Hans Rohnert और Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000। Wrapper Facade का वर्णन करती है।
- SLF4J प्रोजेक्ट दस्तावेज़। <https://www.slf4j.org/>
- Refactoring.Guru, “Facade”। <https://refactoring.guru/design-patterns/facade>
- Wikipedia, “Facade pattern”। <https://en.wikipedia.org/wiki/Facade_pattern>
