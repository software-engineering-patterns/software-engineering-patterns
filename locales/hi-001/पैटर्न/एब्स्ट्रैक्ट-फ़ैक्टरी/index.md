---
title: एब्स्ट्रैक्ट फ़ैक्टरी
slug: एब्स्ट्रैक्ट-फ़ैक्टरी
category: object-oriented-design
kind: pattern
summary: संबंधित ऑब्जेक्ट के पूरे परिवार को बनाने के लिए एक इंटरफ़ेस प्रदान करें, ताकि क्लाइंट कोड किसी भी कंक्रीट क्लास का नाम लिए बिना आपस में मेल खाने वाला सेट पा सके।
aliases:
  - किट
  - Kit
tags:
  - gof
  - creational
  - polymorphism
  - dependency-inversion
related:
  - फ़ैक्टरी-मेथड
  - बिल्डर
  - प्रोटोटाइप
  - सिंगलटन
  - ब्रिज
  - डिपेंडेंसी-इंजेक्शन
  - प्लगइन
  - डिपेंडेंसी-इनवर्ज़न-सिद्धांत
---
# एब्स्ट्रैक्ट फ़ैक्टरी

## सारांश

एब्स्ट्रैक्ट फ़ैक्टरी क्लाइंट कोड को एक ऐसा ऑब्जेक्ट देता है जिसका काम संबंधित प्रोडक्ट के एक परिवार को बनाना है: एक कनेक्शन और उससे मेल खाता कमांड, एक बटन और उससे मेल खाता स्क्रॉलबार, एक चार्ज क्लाइंट और उससे मेल खाता वेबहुक वेरिफ़ायर। क्लाइंट हर प्रोडक्ट को एक इंटरफ़ेस के ज़रिए फ़ैक्टरी से माँगता है और कभी किसी कंक्रीट क्लास का नाम नहीं लेता। फ़ैक्टरी बदलिए और पूरा परिवार एक साथ बदल जाता है, इस गारंटी के साथ कि सभी हिस्से आपस में ठीक से बैठते हैं।

## अन्य नाम

किट (Kit)। [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns) पुस्तक (जिसे अक्सर Gang of Four या GoF पुस्तक कहा जाता है) Kit को इसका उपनाम बताती है, InterViews टूलकिट की उन “WidgetKit” क्लासों के नाम पर जिनसे यह प्रेरित था।

## उद्देश्य

संबंधित या परस्पर निर्भर ऑब्जेक्ट के परिवार बनाने के लिए एक इंटरफ़ेस प्रदान करना, उनकी कंक्रीट क्लास बताए बिना। ज़ोर “परिवार” शब्द पर है: एक फ़ैक्टरी, कई प्रोडक्ट, और यह नियम कि आप अलग-अलग परिवारों के प्रोडक्ट कभी नहीं मिलाते।

## समस्या

मान लीजिए आप किसी मार्केटप्लेस की पेमेंट सर्विस चलाते हैं। आपने एक पेमेंट प्रोवाइडर से शुरुआत की थी। अब फ़ाइनेंस टीम यूरोपीय ग्राहकों के लिए एक दूसरा प्रोवाइडर चाहती है, और टेस्ट सूट को एक नकली प्रोवाइडर चाहिए जो कभी नेटवर्क को न छुए। हर प्रोवाइडर तीन चीज़ें लाता है जिनका आपका कोड उपयोग करता है: एक क्लाइंट जो चार्ज कैप्चर करता है, एक क्लाइंट जो रिफ़ंड जारी करता है, और एक वेरिफ़ायर जो आने वाले वेबहुक पर सिग्नेचर की जाँच करता है।

ये तीनों ऑब्जेक्ट स्वतंत्र नहीं हैं। वे क्रेडेंशियल, एक API वर्ज़न और एक बेस URL साझा करते हैं। प्रोवाइडर A द्वारा कैप्चर किए गए चार्ज के लिए प्रोवाइडर B के ज़रिए जारी किया गया रिफ़ंड, अच्छी स्थिति में विफल होता है और बुरी स्थिति में आपके लिए एक सपोर्ट टिकट खड़ा कर देता है। प्रोवाइडर A से आया वेबहुक अगर प्रोवाइडर B की साइनिंग योजना से सत्यापित किया जाए तो अस्वीकार हो जाता है, और ऑर्डर बिना भुगतान के पड़े रहते हैं।

कोड का पहला संस्करण हर हिस्से को अलग-अलग चुनता है:

```typescript
const charges = region === "eu" ? new ContosoChargeClient(cfg) : new NorthwindChargeClient(cfg);
// ...200 lines later, in another file
const refunds = provider === "contoso" ? new ContosoRefundClient(cfg) : new NorthwindRefundClient(cfg);
// ...and in the webhook handler
const verifier = process.env.PAYMENTS === "contoso" ? new ContosoVerifier(secret) : new NorthwindVerifier(secret);
```

तीन कंडीशनल, तीन अलग-अलग फ़्लैग, और ऐसा कुछ भी नहीं जो उन्हें आपस में असहमत होने से रोके। नकली प्रोवाइडर जोड़ने का मतलब है इनमें से हर एक को ढूँढना। तीसरा असली प्रोवाइडर जोड़ने का मतलब है यही काम फिर से करना। यह [शॉटगन सर्जरी](../शॉटगन-सर्जरी/) है, और जिस बग को यह न्योता देता है (एक बेमेल जोड़ी) वह केवल प्रोडक्शन में दिखाई देता है।

## संदर्भ और प्रभावी कारक

- **प्रोडक्ट परिवारों में आते हैं।** कुछ ऑब्जेक्ट केवल अपने सहोदरों के साथ ही सही ढंग से काम करते हैं, और सिस्टम को अलग-अलग परिवारों के सदस्यों को कभी नहीं मिलाना चाहिए।
- **परिवार एक बार चुना जाता है।** कॉन्फ़िगरेशन, टेनेंट, क्षेत्र या टेस्ट हार्नेस स्टार्टअप पर या हर रिक्वेस्ट पर परिवार तय करता है; बाकी कोड को इसकी परवाह नहीं होनी चाहिए।
- **क्लाइंट कोड को एब्स्ट्रैक्शन पर निर्भर होना चाहिए।** बिज़नेस लॉजिक को “एक रिफ़ंड क्लाइंट” से बात करनी चाहिए, “Contoso रिफ़ंड क्लाइंट” से नहीं, जैसा कि [डिपेंडेंसी इनवर्ज़न सिद्धांत](../डिपेंडेंसी-इनवर्ज़न-सिद्धांत/) कहता है।
- **नए परिवार नए प्रोडक्ट प्रकारों की तुलना में अधिक बार आते हैं।** एक प्रोवाइडर जोड़ना आम बात है। ऑब्जेक्ट का चौथा प्रकार जोड़ना, जिसे हर प्रोवाइडर को देना पड़े, दुर्लभ है।
- **निर्माण के विवरण उलझे हुए होते हैं।** हर परिवार को अपने क्रेडेंशियल, URL और सेटअप चाहिए, और आप वह जानकारी एक ही जगह रखना चाहते हैं।
- **हर इंटरफ़ेस की एक क़ीमत होती है।** एक फ़ैक्टरी इंटरफ़ेस और हर परिवार के लिए एक कंक्रीट फ़ैक्टरी, बनाए रखने के लिए वास्तविक कोड हैं।

## समाधान

एक एब्स्ट्रैक्ट फ़ैक्टरी इंटरफ़ेस घोषित करें जिसमें हर प्रोडक्ट प्रकार के लिए एक निर्माण मेथड हो। हर परिवार के लिए एक कंक्रीट फ़ैक्टरी लिखें; हर एक केवल अपने परिवार के प्रोडक्ट बनाती है, उस परिवार के साझा कॉन्फ़िगरेशन के साथ। क्लाइंट को एक फ़ैक्टरी मिलती है (आमतौर पर उसके कंस्ट्रक्टर के ज़रिए) और वह उससे प्रोडक्ट माँगता है, केवल प्रोडक्ट इंटरफ़ेस को देखते हुए।

प्रतिभागी हैं:

- **एब्स्ट्रैक्ट फ़ैक्टरी**: निर्माण मेथड घोषित करती है, उदाहरण के लिए `createChargeClient()`, `createRefundClient()` और `createWebhookVerifier()` वाला `PaymentProviderFactory`।
- **कंक्रीट फ़ैक्टरियाँ**: हर परिवार के लिए एक, जैसे `NorthwindFactory`, `ContosoFactory` और `FakePaymentsFactory`।
- **एब्स्ट्रैक्ट प्रोडक्ट**: हर प्रोडक्ट प्रकार के लिए एक इंटरफ़ेस, जैसे `ChargeClient`।
- **कंक्रीट प्रोडक्ट**: परिवार-विशिष्ट कार्यान्वयन।
- **क्लाइंट**: वह कोड जो केवल एब्स्ट्रैक्ट फ़ैक्टरी और एब्स्ट्रैक्ट प्रोडक्ट का उपयोग करता है।

एब्स्ट्रैक्ट फ़ैक्टरी का हर निर्माण मेथड अक्सर एक [फ़ैक्टरी मेथड](../फ़ैक्टरी-मेथड/) होता है। अंतर पैमाने और उद्देश्य का है: एक फ़ैक्टरी मेथड एक प्रोडक्ट बनाता है और किसी सबक्लास द्वारा ओवरराइड किया जाता है, जबकि एब्स्ट्रैक्ट फ़ैक्टरी एक ऐसा ऑब्जेक्ट है जिसे आप इधर-उधर पास करते हैं और जो एक समन्वित सेट बनाता है। पूरा डिज़ाइन [पॉलीमॉर्फ़िज़्म](https://en.wikipedia.org/wiki/Polymorphism_(computer_science)) पर टिका है: क्लाइंट `createRefundClient()` को कॉल करता है, और उसके पास मौजूद फ़ैक्टरी तय करती है कि कौन-सी क्लास जवाब देगी।

## संरचना

```mermaid
classDiagram
    class PaymentProviderFactory {
        <<interface>>
        +createChargeClient() ChargeClient
        +createRefundClient() RefundClient
        +createWebhookVerifier() WebhookVerifier
    }
    class NorthwindFactory
    class ContosoFactory
    class ChargeClient {
        <<interface>>
        +capture(req) Promise~ChargeResult~
    }
    class RefundClient {
        <<interface>>
        +refund(chargeId, amount) Promise~RefundResult~
    }
    class WebhookVerifier {
        <<interface>>
        +verify(body, signature) boolean
    }
    class PaymentService
    PaymentProviderFactory <|.. NorthwindFactory
    PaymentProviderFactory <|.. ContosoFactory
    NorthwindFactory ..> NorthwindChargeClient : creates
    NorthwindFactory ..> NorthwindRefundClient : creates
    ContosoFactory ..> ContosoChargeClient : creates
    ContosoFactory ..> ContosoRefundClient : creates
    ChargeClient <|.. NorthwindChargeClient
    ChargeClient <|.. ContosoChargeClient
    RefundClient <|.. NorthwindRefundClient
    RefundClient <|.. ContosoRefundClient
    PaymentService --> PaymentProviderFactory : uses
    PaymentService --> ChargeClient
    PaymentService --> RefundClient
```

`PaymentService` एक `PaymentProviderFactory` रखता है और तीनों प्रोडक्ट इंटरफ़ेस पर निर्भर है। हर कंक्रीट फ़ैक्टरी अपने परिवार के प्रोडक्ट बनाती है (जगह बचाने के लिए आरेख में वेरिफ़ायर छोड़ दिए गए हैं)। चूँकि एक कंक्रीट फ़ैक्टरी केवल अपने ही प्रोडक्ट बना सकती है, इसलिए फ़ैक्टरी के ज़रिए कोई बेमेल जोड़ी नहीं बनाई जा सकती। एक प्रोवाइडर जोड़ने का मतलब है एक नई कंक्रीट फ़ैक्टरी और उसके प्रोडक्ट; क्लाइंट की ओर कुछ भी नहीं बदलता।

## उदाहरण

प्रोडक्ट इंटरफ़ेस यह बताते हैं कि सर्विस को क्या चाहिए, न कि किसी प्रोवाइडर का API कैसा दिखता है।

```typescript
import { createHmac, timingSafeEqual } from "node:crypto";

interface ChargeRequest { orderId: string; amountCents: number; currency: string; cardToken: string }
interface ChargeResult { chargeId: string; status: "captured" | "declined" }
interface RefundResult { refundId: string; status: "pending" | "succeeded" }

interface ChargeClient { capture(req: ChargeRequest): Promise<ChargeResult> }
interface RefundClient { refund(chargeId: string, amountCents: number): Promise<RefundResult> }
interface WebhookVerifier { verify(rawBody: string, signature: string): boolean }

interface PaymentProviderFactory {
  readonly provider: string;
  createChargeClient(): ChargeClient;
  createRefundClient(): RefundClient;
  createWebhookVerifier(): WebhookVerifier;
}
```

एक कंक्रीट परिवार। साझा कॉन्फ़िगरेशन फ़ैक्टरी के पास है, इसलिए तीनों प्रोडक्ट बेस URL, API वर्ज़न या कुंजियों पर असहमत नहीं हो सकते।

```typescript
interface NorthwindConfig { baseUrl: string; apiKey: string; webhookSecret: string }

class NorthwindFactory implements PaymentProviderFactory {
  readonly provider = "northwind";
  constructor(private readonly cfg: NorthwindConfig) {}

  private async post<T>(path: string, body: unknown): Promise<T> {
    const res = await fetch(new URL(path, this.cfg.baseUrl), {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${this.cfg.apiKey}`, "nw-version": "2024-06" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5_000),
    });
    if (!res.ok) throw new Error(`northwind ${path} failed: ${res.status}`);
    return (await res.json()) as T;
  }

  createChargeClient(): ChargeClient {
    return {
      capture: async (req) => {
        const r = await this.post<{ id: string; state: string }>("/charges", {
          reference: req.orderId, amount: req.amountCents, currency: req.currency, source: req.cardToken,
        });
        return { chargeId: r.id, status: r.state === "succeeded" ? "captured" : "declined" };
      },
    };
  }

  createRefundClient(): RefundClient {
    return {
      refund: async (chargeId, amountCents) => {
        const r = await this.post<{ id: string; state: string }>("/refunds", { charge: chargeId, amount: amountCents });
        return { refundId: r.id, status: r.state === "succeeded" ? "succeeded" : "pending" };
      },
    };
  }

  createWebhookVerifier(): WebhookVerifier {
    const secret = this.cfg.webhookSecret;
    return {
      verify(rawBody, signature) {
        const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
        return expected.length === signature.length && timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
      },
    };
  }
}
```

टेस्ट के लिए एक दूसरा परिवार। यह कॉल को मेमोरी में दर्ज करता है, जो इसे किसी भी प्रोडक्शन फ़ैक्टरी जितना उपयोगी बनाता है:

```typescript
class FakePaymentsFactory implements PaymentProviderFactory {
  readonly provider = "fake";
  readonly captured: ChargeRequest[] = [];
  readonly refunded: Array<{ chargeId: string; amountCents: number }> = [];

  createChargeClient(): ChargeClient {
    return {
      capture: async (req) => {
        this.captured.push(req);
        return { chargeId: `ch_${this.captured.length}`, status: req.cardToken === "tok_declined" ? "declined" : "captured" };
      },
    };
  }
  createRefundClient(): RefundClient {
    return { refund: async (chargeId, amountCents) => { this.refunded.push({ chargeId, amountCents }); return { refundId: "re_1", status: "succeeded" }; } };
  }
  createWebhookVerifier(): WebhookVerifier {
    return { verify: (_body, signature) => signature === "valid" };
  }
}
```

क्लाइंट केवल एब्स्ट्रैक्ट फ़ैक्टरी देखता है। वह अपने प्रोडक्ट एक बार माँगता है और उन्हें रख लेता है:

```typescript
class PaymentService {
  private readonly charges: ChargeClient;
  private readonly refunds: RefundClient;

  constructor(private readonly payments: PaymentProviderFactory) {
    this.charges = payments.createChargeClient();
    this.refunds = payments.createRefundClient();
  }

  async pay(orderId: string, amountCents: number, cardToken: string): Promise<ChargeResult> {
    return this.charges.capture({ orderId, amountCents, currency: "USD", cardToken });
  }

  async cancel(chargeId: string, amountCents: number): Promise<RefundResult> {
    return this.refunds.refund(chargeId, amountCents);
  }
}

// Composition root: the only place that knows which family is in use.
function paymentsFor(env: Record<string, string | undefined>): PaymentProviderFactory {
  switch (env.PAYMENTS_PROVIDER) {
    case "northwind":
      return new NorthwindFactory({ baseUrl: env.NW_URL!, apiKey: env.NW_KEY!, webhookSecret: env.NW_WEBHOOK_SECRET! });
    case "fake":
      return new FakePaymentsFactory();
    default:
      throw new Error(`Unknown payments provider: ${env.PAYMENTS_PROVIDER}`);
  }
}

const fake = new FakePaymentsFactory();
const service = new PaymentService(fake);
const charge = await service.pay("ord_1042", 2_599, "tok_visa");
await service.cancel(charge.chargeId, 2_599);
console.log(fake.captured.length, fake.refunded); // 1 [ { chargeId: 'ch_1', amountCents: 2599 } ]
```

ध्यान दें कि `PaymentService` में क्या नहीं है: कोई प्रोवाइडर नाम नहीं, कोई URL नहीं, कोई कंडीशनल नहीं। `paymentsFor` में मौजूद `switch` वह एकमात्र जगह है जहाँ कॉन्फ़िगरेशन एक परिवार बनता है, और ठीक यहीं एक [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/) कंटेनर यही काम करता।

## कब उपयोग करें

- कई ऑब्जेक्ट एक साथ उपयोग किए जाने चाहिए और वे परस्पर बदले जा सकने वाले सेट में आते हैं: डेटाबेस ड्राइवर (कनेक्शन, कमांड, पैरामीटर), क्लाउड प्रोवाइडर (स्टोरेज, क्यू, सीक्रेट), UI थीम या प्लेटफ़ॉर्म (बटन, मेनू, डायलॉग)।
- आपको कॉन्फ़िगरेशन, टेनेंट, क्षेत्र या प्लेटफ़ॉर्म के आधार पर पूरा सेट बदलना है, और कोई बेमेल संयोजन एक बग होगा।
- आप टेस्ट के लिए एक नकली या इन-मेमोरी परिवार चाहते हैं जो एक ही पंक्ति में असली परिवार की जगह ले सके।
- आप एक लाइब्रेरी शिप करते हैं और चाहते हैं कि उपयोगकर्ता [प्लगइन](../प्लगइन/) के रूप में कार्यान्वयनों का अपना परिवार दे सकें।
- प्रोडक्ट प्रकार स्थिर हैं जबकि परिवारों की सूची बढ़ती जाती है।

## कब उपयोग न करें

- आप केवल एक ही प्रकार का ऑब्जेक्ट बनाते हैं। एक [फ़ैक्टरी मेथड](../फ़ैक्टरी-मेथड/), एक साधारण फ़ंक्शन, या कंस्ट्रक्टर इंजेक्शन काफ़ी है।
- केवल एक ही परिवार है और दूसरे की कोई यथार्थवादी संभावना नहीं है। तब इंटरफ़ेस [अनुमानित सामान्यता](../अनुमानित-सामान्यता/) है।
- प्रोडक्ट वास्तव में एक-दूसरे पर निर्भर नहीं हैं। अगर कोई भी चार्ज क्लाइंट किसी भी रिफ़ंड क्लाइंट के साथ काम करता है, तो उन्हें अलग-अलग इंजेक्ट करें और समन्वय करने वाली फ़ैक्टरी छोड़ दें।
- प्रोडक्ट प्रकारों का सेट अक्सर बदलता है। हर नए प्रकार का मतलब है इंटरफ़ेस पर एक नया मेथड और हर कंक्रीट फ़ैक्टरी में एक कार्यान्वयन।
- परिवार बिल्ड के समय तय हो जाता है और कोई मॉड्यूल इंपोर्ट या बंडलर उपनाम पहले से ही सही कार्यान्वयन चुन लेता है।
- आपको एक जटिल ऑब्जेक्ट को चरण-दर-चरण जोड़ना है। वह [बिल्डर](../बिल्डर/) है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| गारंटी देता है कि एक परिवार के प्रोडक्ट साथ-साथ उपयोग होते हैं | नया प्रोडक्ट प्रकार जोड़ने से इंटरफ़ेस और हर कंक्रीट फ़ैक्टरी प्रभावित होती है |
| क्लाइंट केवल इंटरफ़ेस पर निर्भर होते हैं, कंक्रीट क्लास पर नहीं | अधिक टाइप: हर परिवार के लिए एक फ़ैक्टरी, और हर परिवार में हर प्रोडक्ट के लिए एक क्लास |
| पूरा परिवार बदलना कंपोज़िशन रूट पर एक पंक्ति का बदलाव है | इनडायरेक्शन यह छिपा देता है कि कौन-सी कंक्रीट क्लास चल रही है, जिससे डीबगिंग धीमी होती है |
| परिवार-विशिष्ट कॉन्फ़िगरेशन एक ही जगह रहता है | फ़ैक्टरियाँ असंबंधित निर्माण मेथड के ढेर में बदल सकती हैं |
| टेस्ट परिवार इंटीग्रेशन जैसे टेस्ट को तेज़ और नियतात्मक बनाते हैं | परिवार-विशिष्ट सुविधाओं वाले प्रोडक्ट को फिर भी न्यूनतम साझा इंटरफ़ेस में फ़िट होना पड़ता है |

केंद्रीय तनाव परिवार जोड़ने और प्रोडक्ट प्रकार जोड़ने के बीच है। एब्स्ट्रैक्ट फ़ैक्टरी पहले को सस्ता और दूसरे को महँगा बनाती है, जो तब सही सौदा है जब प्रोवाइडर, प्लेटफ़ॉर्म या एनवायरनमेंट बढ़ते जाते हैं जबकि हर एक से आपको जो चीज़ें चाहिए उनका सेट वही रहता है। अगर आप हर स्प्रिंट में फ़ैक्टरी में एक मेथड जोड़ते हुए पाते हैं, तो बदलाव की धुरी दूसरी है, और बेहतर होगा कि आप प्रोडक्ट को अलग-अलग इंजेक्ट करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **फ़ैक्टरियाँ अक्सर एकल इंस्टेंस होती हैं।** हर परिवार के लिए एक फ़ैक्टरी आमतौर पर काफ़ी होती है, इसलिए उसे [सिंगलटन](../सिंगलटन/) बनाने का प्रलोभन होता है। बेहतर है कि कंपोज़िशन रूट पर एक इंस्टेंस बनाएँ और उसे पास करें; एक ग्लोबल फ़ैक्टरी ग्लोबल स्टेट की सारी टेस्टिंग समस्याएँ साथ लाती है।
- **प्रोटोटाइप-आधारित फ़ैक्टरियाँ।** हर परिवार के लिए एक सबक्लास के बजाय, एक फ़ैक्टरी हर प्रोडक्ट का एक [प्रोटोटाइप](../प्रोटोटाइप/) रख सकती है और माँगने पर उसे क्लोन कर सकती है। यह क्लास के बदले कॉन्फ़िगरेशन का सौदा है और उन मामलों में उपयुक्त है जहाँ परिवार केवल डेटा में भिन्न होते हैं।
- **“kind” पैरामीटर के जाल से बचें।** एक अकेला `create(kind: string)` मेथड लचीला है लेकिन टाइप सुरक्षा खो देता है। TypeScript में, अगर आप यह रास्ता चुनते हैं, तो `create<K extends keyof Products>(kind: K): Products[K]` जैसे मैप्ड टाइप का उपयोग करें ताकि कॉलर को फिर भी सही प्रोडक्ट टाइप मिले।
- **फ़ंक्शन भी ठीक हैं।** एक फ़ैक्टरी निर्माण फ़ंक्शनों का एक साधारण ऑब्जेक्ट लिटरल हो सकती है। TypeScript की स्ट्रक्चरल टाइपिंग उसे इंटरफ़ेस के विरुद्ध उतनी ही अच्छी तरह जाँचती है जितनी किसी क्लास को।
- **साझा करने के बारे में तय करें।** क्या `createChargeClient()` को हर बार एक नया क्लाइंट लौटाना चाहिए या एक साझा क्लाइंट? दोनों ठीक हैं; इसे दस्तावेज़ित करें, क्योंकि कनेक्शन या पूल रखने वाले क्लाइंट को इसकी परवाह होती है।
- **हर परिवार को एक ही अनुबंध के विरुद्ध टेस्ट करें।** एक ऐसा टेस्ट सूट लिखें जो एक `PaymentProviderFactory` लेता हो और उसे हर कंक्रीट फ़ैक्टरी के विरुद्ध चलाएँ, नकली फ़ैक्टरी सहित। इससे नकली फ़ैक्टरी ईमानदार बनी रहती है।
- **ब्रिज के साथ संबंध।** एब्स्ट्रैक्ट फ़ैक्टरी अक्सर एक [ब्रिज](../ब्रिज/) बनाती और कॉन्फ़िगर करती है: फ़ैक्टरी कार्यान्वयन पक्ष चुनती है और उसे एब्स्ट्रैक्शन को सौंप देती है।

## ज्ञात उपयोग

- ADO.NET का `DbProviderFactory` किसी दिए गए डेटाबेस प्रोवाइडर के लिए मेल खाते `DbConnection`, `DbCommand` और `DbParameter` ऑब्जेक्ट बनाता है।
- Java AWT का `Toolkit` ऐतिहासिक रूप से हर विजेट के पीछे के प्लेटफ़ॉर्म-विशिष्ट पीयर ऑब्जेक्ट बनाता था।
- Java के XML API, जैसे `javax.xml.parsers.DocumentBuilderFactory`, रन टाइम पर एक कार्यान्वयन चुनते हैं और उसी से संबंधित पार्सर बनाते हैं।
- Design Patterns पुस्तक लुक-एंड-फ़ील परिवारों के प्रेरक उदाहरणों के रूप में InterViews टूलकिट की “Kit” क्लासों और ET++ विंडो सिस्टम एब्स्ट्रैक्शन का उल्लेख करती है।

## संबंधित पैटर्न

- [फ़ैक्टरी मेथड](../फ़ैक्टरी-मेथड/): सबक्लासिंग के ज़रिए एक प्रोडक्ट बनाता है; एक एब्स्ट्रैक्ट फ़ैक्टरी अक्सर फ़ैक्टरी मेथड का एक समूह होती है।
- [बिल्डर](../बिल्डर/): एक जटिल ऑब्जेक्ट को चरण-दर-चरण जोड़ता है; एब्स्ट्रैक्ट फ़ैक्टरी किसी परिवार के तैयार प्रोडक्ट तुरंत लौटाती है।
- [प्रोटोटाइप](../प्रोटोटाइप/): फ़ैक्टरी को लागू करने का एक वैकल्पिक तरीका, सबक्लासिंग के बजाय कॉन्फ़िगर किए गए इंस्टेंस को क्लोन करके।
- [सिंगलटन](../सिंगलटन/): कंक्रीट फ़ैक्टरियों की अक्सर एक ही बार ज़रूरत होती है, लेकिन एक इंस्टेंस को पास करना ग्लोबल से बेहतर है।
- [ब्रिज](../ब्रिज/): एक एब्स्ट्रैक्ट फ़ैक्टरी ब्रिज के कार्यान्वयन पक्ष को बना और कॉन्फ़िगर कर सकती है।
- [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/): वह सामान्य तरीका जिससे क्लाइंट को उसकी फ़ैक्टरी मिलती है; एक कंटेनर स्वयं फ़ैक्टरी की भूमिका निभा सकता है।
- [प्लगइन](../प्लगइन/): एक एब्स्ट्रैक्ट फ़ैक्टरी थर्ड-पार्टी परिवारों के लिए एक स्वाभाविक विस्तार बिंदु है।
- [डिपेंडेंसी इनवर्ज़न सिद्धांत](../डिपेंडेंसी-इनवर्ज़न-सिद्धांत/): वह सिद्धांत जिसे यह पैटर्न ऑब्जेक्ट निर्माण पर लागू करता है।

## संदर्भ और आगे पढ़ने के लिए

- Erich Gamma, Richard Helm, Ralph Johnson और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Abstract Factory की मूल कैटलॉग प्रविष्टि।
- Eric Freeman और Elisabeth Robson, *Head First Design Patterns*, दूसरा संस्करण, O'Reilly Media, 2020। फ़ैक्टरी वाला अध्याय Factory Method और Abstract Factory की तुलना करता है।
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004। “Encapsulate Classes with Factory” देखें।
- Martin Fowler, “Inversion of Control Containers and the Dependency Injection pattern”, 2004। <https://martinfowler.com/articles/injection.html>
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002। डिपेंडेंसी इनवर्ज़न के एक साधन के रूप में फ़ैक्टरियों पर चर्चा करती है।
- Microsoft, “DbProviderFactory Class”, .NET API दस्तावेज़। <https://learn.microsoft.com/en-us/dotnet/api/system.data.common.dbproviderfactory>
- Refactoring.Guru, “Abstract Factory”। <https://refactoring.guru/design-patterns/abstract-factory>
- Wikipedia, “Abstract factory pattern”। <https://en.wikipedia.org/wiki/Abstract_factory_pattern>
