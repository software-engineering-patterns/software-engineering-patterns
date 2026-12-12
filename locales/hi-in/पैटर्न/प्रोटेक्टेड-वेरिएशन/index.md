---
title: प्रोटेक्टेड वेरिएशन
slug: प्रोटेक्टेड-वेरिएशन
category: grasp
kind: pattern
summary: उन जगहों को खोजें जहाँ बदलाव या अस्थिरता की संभावना है और उन्हें एक स्थिर इंटरफ़ेस में लपेटें ताकि उनके बदलने पर बाकी सिस्टम अप्रभावित रहे।
aliases:
  - संरक्षित भिन्नता
  - Protected Variation
tags:
  - grasp
  - responsibility-assignment
  - information-hiding
  - change-management
related:
  - इनडायरेक्शन
  - पॉलीमॉर्फ़िज़्म
  - ओपन-क्लोज़्ड-सिद्धांत
  - सूचना-छिपाना
  - लो-कपलिंग
  - अडैप्टर
  - टॉलरेंट-रीडर
  - आपको-इसकी-ज़रूरत-नहीं-पड़ेगी
---
# प्रोटेक्टेड वेरिएशन

## सारांश

प्रोटेक्टेड वेरिएशन आपसे एक डिज़ाइन में उन बिंदुओं को पहचानने को कहता है जहाँ आप भिन्नता या अस्थिरता की अपेक्षा करते हैं, और ज़िम्मेदारियाँ इस तरह सौंपने को कि हर एक को एक स्थिर इंटरफ़ेस घेरे। बाहर का कोड केवल उस इंटरफ़ेस पर निर्भर होता है, इसलिए जब भीतर की चीज़ बदलती है, तो नुक़सान भीतर रहता है। यह दूसरे अधिकांश GRASP पैटर्न और कई पारंपरिक डिज़ाइन पैटर्न के पीछे का सिद्धांत है।

## अन्य नाम

संरक्षित भिन्नता (Protected Variation, एकवचन), वह रूप जिसका Larman ने अपने 2001 के IEEE Software कॉलम में उपयोग किया। यह विचार [सूचना छिपाव](https://en.wikipedia.org/wiki/Information_hiding) का पुनर्कथन है और [ओपन-क्लोज़्ड सिद्धांत](../ओपन-क्लोज़्ड-सिद्धांत/) के बहुत क़रीब है।

## उद्देश्य

ऑब्जेक्ट, सबसिस्टम और सिस्टम को इस तरह डिज़ाइन करना कि कुछ तत्वों में भिन्नता या अस्थिरता का दूसरे तत्वों पर अवांछित प्रभाव न पड़े। Larman का संक्षिप्त रूप है: पूर्वानुमानित भिन्नता या अस्थिरता के बिंदुओं को पहचानें, और उनके चारों ओर एक स्थिर इंटरफ़ेस बनाने के लिए ज़िम्मेदारियाँ सौंपें।

## समस्या

एक सब्सक्रिप्शन बॉक्स कंपनी ग्राहकों से मासिक शुल्क लेती है। यह एक पेमेंट प्रोवाइडर से शुरू हुई, और प्रोवाइडर की क्लाइंट लाइब्रेरी सीधे बिलिंग जॉब, चेकआउट पेज, सपोर्ट कंसोल में रिफ़ंड टूल, और इनवॉइस को भुगतान किया हुआ चिह्नित करने वाले वेबहुक हैंडलर में उपयोग होती है। प्रोवाइडर के टाइप (`ChargeObject`, `PaymentIntentStatus`) आपके डेटाबेस कॉलम में संग्रहीत हैं और आपके एनालिटिक्स इवेंट में दिखते हैं।

कंपनी अब दो यूरोपीय देशों में फैलती है जहाँ एक अलग प्रोवाइडर के बेहतर स्थानीय भुगतान तरीके और कम शुल्क हैं। वित्त टीम भी एक फ़ॉलबैक प्रोवाइडर चाहती है जब प्राथमिक वाला आउटेज में हो। चारों मॉड्यूल में से हर एक को दूसरे प्रोवाइडर के बारे में सीखना पड़ता है। हर स्थिति तुलना (`if (charge.status === "succeeded")`) को स्थिति नामों का एक दूसरा समूह समझना पड़ता है। इससे भी बुरा, मूल प्रोवाइडर अपने वेबहुक पेलोड में एक फ़ील्ड जोड़ता है और एक नए API संस्करण में एक enum मान का नाम बदलता है, और वेबहुक हैंडलर, जिसने पेलोड को सख़्ती से पार्स किया, प्रोडक्शन में मान्य इवेंट अस्वीकार करने लगता है।

दो अलग प्रकार की भिन्नता एक ही कोड पर पड़ती है: एक ज्ञात, व्यवसाय-संचालित (कौन-सा प्रोवाइडर किस ग्राहक को संभालता है) और एक बाहरी, अप्रत्याशित (एक प्रोवाइडर का पेलोड विकसित होना)। कोई भी अलग नहीं थी, इसलिए दोनों फैलीं।

## संदर्भ और प्रभावी कारक

- **कुछ बदलाव पूर्वानुमेय है।** व्यवसाय पहले से प्रोवाइडर और देश जोड़ने की बात करता है। वे भिन्नता बिंदु हैं जिन्हें आप आज देख सकते हैं।
- **कुछ अस्थिरता बाहरी है।** तीसरे पक्ष के API, नियम, हार्डवेयर और पार्टनर फ़ाइल फ़ॉर्मेट किसी और की समय-सारणी पर बदलते हैं।
- **बदलाव निर्भरताओं के साथ फैलता है।** किसी अस्थिर विवरण के बारे में जानने वाला हर मॉड्यूल एक ऐसा मॉड्यूल है जिसे उसके बदलने पर आपको संपादित, टेस्ट और डिप्लॉय करना होगा।
- **सुरक्षा मुफ़्त नहीं है।** इंटरफ़ेस, एडैप्टर और कॉन्फ़िगरेशन कोड जोड़ते हैं और सिस्टम को ऊपर से नीचे पढ़ना कठिन बनाते हैं।
- **अनुमान भी महँगा है।** हर क्लास को “अगर वह बदले तो” लपेटना ऐसी परतें बनाता है जो कभी फल नहीं देतीं, जिसके विरुद्ध [आपको इसकी ज़रूरत नहीं पड़ेगी](../आपको-इसकी-ज़रूरत-नहीं-पड़ेगी/) चेतावनी देता है।
- **स्थिर इंटरफ़ेस अच्छी तरह चुने जाने चाहिए।** एक प्रोवाइडर की विचित्रताओं को दर्शाने वाला इंटरफ़ेस कुछ नहीं बचाता; दूसरा प्रोवाइडर उसे तोड़ देगा।

## समाधान

भिन्नता बिंदुओं को खोजें और हर एक को उस पर निर्भर कोड के स्वामित्व वाले एक स्थिर इंटरफ़ेस में लपेटें। फिर सुनिश्चित करें कि बाहर की हर चीज़ केवल उस इंटरफ़ेस से बात करे। Larman दो प्रकार के बिंदुओं में अंतर करते हैं:

- **भिन्नता बिंदु**: वर्तमान सिस्टम या उसकी आवश्यकताओं में मौजूद भिन्नता, जैसे कई पेमेंट प्रोवाइडर या हर देश के लिए टैक्स नियम।
- **विकास बिंदु**: भिन्नता के अनुमानित बिंदु जो भविष्य में उभर सकते हैं लेकिन आज की आवश्यकताओं में नहीं हैं।

भिन्नता बिंदुओं को नियमित रूप से बचाएँ। विकास बिंदुओं को केवल तब बचाएँ जब बाद में सुरक्षा जोड़ने की लागत ऊँची हो और बदलाव की संभावना असली हो। वह निर्णय पैटर्न का हृदय है।

प्रोटेक्टेड वेरिएशन एक लक्ष्य है, और कई तंत्र उस तक पहुँचते हैं। Larman कई सूचीबद्ध करते हैं, और वे परिचित उपकरणों से मेल खाते हैं:

- **[पॉलीमॉर्फ़िज़्म](../पॉलीमॉर्फ़िज़्म/) के साथ इंटरफ़ेस**: कॉलर एक एब्स्ट्रैक्शन पर निर्भर होते हैं, और हर रूप उसे लागू करता है। अक्सर एक [अडैप्टर](../अडैप्टर/) के ज़रिए [इनडायरेक्शन](../इनडायरेक्शन/) के साथ जोड़ा जाता है।
- **डेटा-संचालित डिज़ाइन**: बदलने वाला व्यवहार कोड में लिखे जाने के बजाय कॉन्फ़िगरेशन, टेबल या नियमों से पढ़ा जाता है, इसलिए आप कोड डिप्लॉय करने के बजाय डेटा बदलते हैं।
- **सर्विस लुकअप**: क्लाइंट कार्यान्वयन को बनाने के बजाय एक रजिस्ट्री, नामकरण सर्विस, या [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/) कंटेनर के ज़रिए खोजते हैं।
- **इंटरप्रेटर-संचालित और रिफ़्लेक्टिव डिज़ाइन**: रूल्स इंजन और मेटाडेटा-संचालित मैपिंग व्यवहार को कोड बदलाव के बिना बदलने देते हैं।
- **एक समान पहुँच और प्रतिस्थापन योग्यता**: [लिस्कोव प्रतिस्थापन सिद्धांत](../लिस्कोव-प्रतिस्थापन-सिद्धांत/) सुनिश्चित करता है कि इंटरफ़ेस के पीछे कोई भी कार्यान्वयन किसी दूसरे का स्थान ले सके।
- **संरचना छिपाव**: [डिमीटर का नियम](../डिमीटर-का-नियम/) क्लाइंट को उन ऑब्जेक्ट ग्राफ़ में घूमने से रोकता है जिनका आकार बदल सकता है।
- **स्टैंडर्ड प्रोटोकॉल और सहिष्णु पठन**: एक स्थिर वायर फ़ॉर्मेट, और अनावश्यक फ़ील्ड को अनदेखा करने वाला एक [टॉलरेंट रीडर](../टॉलरेंट-रीडर/), आपको बाहरी डेटा में बदलावों से बचाते हैं।

Indirection से अंतर उद्देश्य बनाम तंत्र का है। Indirection कहता है “बीच में कुछ रखो”; प्रोटेक्टेड वेरिएशन कहता है “इस विशेष बदलाव को फैलने से रोको”, और एक मध्यस्थ ऐसा करने का केवल एक तरीका है। [ओपन-क्लोज़्ड सिद्धांत](../ओपन-क्लोज़्ड-सिद्धांत/) से अंतर अधिकतर दायरे का है: Bertrand Meyer का सिद्धांत मॉड्यूल के संशोधन के लिए बंद और विस्तार के लिए खुले होने के बारे में है, और Larman तर्क देते हैं कि यह मूलतः मॉड्यूल पर लागू प्रोटेक्टेड वेरिएशन है। [सूचना छिपाना](../सूचना-छिपाना/) से अंतर अधिकतर शब्दावली का है: David Parnas के 1972 के पेपर ने डिज़ाइनरों से “बदलने की संभावना वाले डिज़ाइन निर्णयों” को मॉड्यूल इंटरफ़ेस के पीछे छिपाने को कहा, जो वही निर्देश है।

## संरचना

```mermaid
classDiagram
    class BillingJob
    class RefundTool
    class PaymentRouter {
        +gatewayFor(customer) PaymentGateway
    }
    class PaymentGateway {
        <<interface>>
        +charge(request) Promise~ChargeResult~
        +refund(chargeRef, amount) Promise~ChargeResult~
    }
    class ProviderAGateway
    class ProviderBGateway
    class RoutingRules {
        country to provider table
    }
    BillingJob --> PaymentRouter
    RefundTool --> PaymentRouter
    PaymentRouter --> RoutingRules : reads
    PaymentRouter --> PaymentGateway : returns
    PaymentGateway <|.. ProviderAGateway
    PaymentGateway <|.. ProviderBGateway
```

भिन्नता बिंदु है “कौन-सा पेमेंट प्रोवाइडर, किस API के साथ”। स्थिर इंटरफ़ेस `PaymentGateway` है, कंपनी के अपने शब्दों में व्यक्त (`succeeded`, `declined`, `pending` स्थितियों के साथ `ChargeResult`)। प्रोवाइडर एडैप्टर हर प्रोवाइडर के API से और तक अनुवाद करते हैं। `PaymentRouter` डेटा (`RoutingRules`) से एक गेटवे चुनता है, इसलिए एक देश जोड़ना एक कॉन्फ़िगरेशन बदलाव है। बिलिंग जॉब और रिफ़ंड टूल केवल राउटर और इंटरफ़ेस पर निर्भर हैं।

## उदाहरण

स्थिर इंटरफ़ेस कंपनी की शब्दावली का उपयोग करता है, कभी किसी प्रोवाइडर की नहीं:

```typescript
type Currency = "USD" | "EUR" | "GBP";
type ChargeStatus = "succeeded" | "declined" | "pending";

interface ChargeRequest {
  idempotencyKey: string;
  customerRef: string;
  amountMinor: number; // cents, pence
  currency: Currency;
}

interface ChargeResult {
  status: ChargeStatus;
  providerRef: string;
  declineReason?: string;
}

interface PaymentGateway {
  readonly provider: string;
  charge(req: ChargeRequest): Promise<ChargeResult>;
  refund(providerRef: string, amountMinor: number, currency: Currency): Promise<ChargeResult>;
}
```

हर एडैप्टर एकमात्र कोड है जो अपने प्रोवाइडर को जानता है। यहीं स्थितियों और एरर का अनुवाद रहता है, और यहीं एक प्रोवाइडर के API संस्करण बदलाव को सोखा जाता है:

```typescript
class ProviderAGateway implements PaymentGateway {
  readonly provider = "provider-a";
  constructor(private readonly baseUrl: string, private readonly secret: string) {}

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    const body = await this.post("/v3/charges", {
      amount: req.amountMinor, currency: req.currency.toLowerCase(), customer: req.customerRef,
    }, req.idempotencyKey);
    return { status: this.mapStatus(body.status), providerRef: String(body.id), declineReason: body.failure_code ?? undefined };
  }

  async refund(providerRef: string, amountMinor: number): Promise<ChargeResult> {
    const body = await this.post("/v3/refunds", { charge: providerRef, amount: amountMinor }, `refund-${providerRef}-${amountMinor}`);
    return { status: this.mapStatus(body.status), providerRef: String(body.id) };
  }

  // Unknown statuses map to "pending" so a new provider value cannot crash callers.
  private mapStatus(raw: unknown): ChargeStatus {
    switch (raw) {
      case "succeeded": return "succeeded";
      case "failed": case "canceled": return "declined";
      default: return "pending";
    }
  }

  private async post(path: string, payload: object, idempotencyKey: string): Promise<Record<string, any>> {
    const res = await fetch(new URL(path, this.baseUrl), {
      method: "POST",
      headers: { authorization: `Bearer ${this.secret}`, "content-type": "application/json", "idempotency-key": idempotencyKey },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5_000),
    });
    if (res.status >= 500) throw new Error(`provider-a unavailable: ${res.status}`);
    return (await res.json()) as Record<string, any>;
  }
}

class ProviderBGateway implements PaymentGateway {
  readonly provider = "provider-b";
  constructor(private readonly client: { authorize(p: object): Promise<{ pspReference: string; resultCode: string; refusalReason?: string }>;
                                         refund(p: object): Promise<{ pspReference: string; status: string }> }) {}

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    const r = await this.client.authorize({
      reference: req.idempotencyKey, shopperReference: req.customerRef,
      amount: { value: req.amountMinor, currency: req.currency },
    });
    const status: ChargeStatus = r.resultCode === "Authorised" ? "succeeded" : r.resultCode === "Refused" ? "declined" : "pending";
    return { status, providerRef: r.pspReference, declineReason: r.refusalReason };
  }

  async refund(providerRef: string, amountMinor: number, currency: Currency): Promise<ChargeResult> {
    const r = await this.client.refund({ originalReference: providerRef, amount: { value: amountMinor, currency } });
    return { status: r.status === "received" ? "pending" : "declined", providerRef: r.pspReference };
  }
}
```

कौन-सा प्रोवाइडर किस ग्राहक की सेवा करता है, यह एक भिन्नता है जिसकी व्यवसाय पहले से योजना बनाता है, इसलिए यह डेटा में रहती है:

```typescript
interface Customer { id: string; country: string; paymentRef: string }

type RoutingRules = { byCountry: Record<string, string>; defaultProvider: string };

class PaymentRouter {
  readonly #gateways: ReadonlyMap<string, PaymentGateway>;

  constructor(gateways: readonly PaymentGateway[], private readonly rules: RoutingRules) {
    this.#gateways = new Map(gateways.map((g) => [g.provider, g]));
  }

  gatewayFor(customer: Customer): PaymentGateway {
    const name = this.rules.byCountry[customer.country] ?? this.rules.defaultProvider;
    const gateway = this.#gateways.get(name);
    if (!gateway) throw new Error(`No gateway registered for provider "${name}"`);
    return gateway;
  }
}
```

बिलिंग जॉब अब दोनों प्रकार के बदलाव से सुरक्षित है। यह कभी किसी प्रोवाइडर का उल्लेख नहीं करता:

```typescript
async function chargeMonthly(router: PaymentRouter, customer: Customer, amountMinor: number, period: string) {
  const gateway = router.gatewayFor(customer);
  const result = await gateway.charge({
    idempotencyKey: `sub-${customer.id}-${period}`,
    customerRef: customer.paymentRef,
    amountMinor,
    currency: customer.country === "GB" ? "GBP" : customer.country === "US" ? "USD" : "EUR",
  });
  if (result.status === "declined") console.warn(`Charge declined for ${customer.id}: ${result.declineReason}`);
  return result;
}

const rules: RoutingRules = { byCountry: { DE: "provider-b", NL: "provider-b" }, defaultProvider: "provider-a" };
```

कॉन्फ़िगरेशन से लोड किए गए `rules` और पंजीकृत दो गेटवे के साथ, फ़्रांस को दूसरे प्रोवाइडर में जोड़ना `rules` में एक-पंक्ति का बदलाव है, और किसी भी प्रोवाइडर पर एक API संस्करण बदलाव एक एडैप्टर का संपादन है। `mapStatus` डिफ़ॉल्ट और चुनिंदा फ़ील्ड पठन लघु रूप में सहिष्णु पठन हैं: एक प्रोवाइडर से एक नया फ़ील्ड या स्थिति बिलिंग जॉब को नहीं तोड़ सकती।

## कब उपयोग करें

- आप आज भिन्नता का नाम ले सकते हैं: कई वेंडर, कई देश, कई फ़ाइल फ़ॉर्मेट, कई मूल्य नियम, कई हार्डवेयर डिवाइस।
- एक निर्भरता आपके नियंत्रण से बाहर है और बदलने के लिए जानी जाती है: एक तीसरे पक्ष का API, एक पार्टनर का डेटा फ़ीड, एक नियम, एक ऑपरेटिंग सिस्टम सर्विस।
- आपके अपने सिस्टम के भीतर एक कंपोनेंट अस्थिर है, जैसे फिर से लिखा जा रहा एक मॉड्यूल या एक टीम की सर्विस जिसका अनुबंध अभी स्थिर हो रहा है।
- बाद में एक विवरण बदलना महँगा होगा: प्रकाशित API, संग्रहीत डेटा फ़ॉर्मेट, दूसरी टीमों के साथ अनुबंध, ऐसे मोबाइल क्लाइंट जिन्हें आप अपग्रेड के लिए मजबूर नहीं कर सकते।
- आपको किसी धीमी, महँगी, या अनिश्चित चीज़ पर निर्भर कोड टेस्ट करने के लिए एक जोड़ चाहिए।

## कब उपयोग न करें

- “भिन्नता” काल्पनिक है। एक ऐसी निर्भरता को लपेटना जो कभी नहीं बदली और जिसे कोई बदलने की योजना नहीं बनाता, [अनुमानित सामान्यता](../अनुमानित-सामान्यता/) है। प्रमाण की प्रतीक्षा करें, जैसा [आपको इसकी ज़रूरत नहीं पड़ेगी](../आपको-इसकी-ज़रूरत-नहीं-पड़ेगी/) सुझाता है।
- बाद में सुरक्षा जोड़ना सस्ता होगा। अगर निर्भरता आपके स्वामित्व वाले एक मॉड्यूल में उपयोग होती है, तो आप दूसरा रूप आने के दिन एक इंटरफ़ेस ला सकते हैं।
- जो इंटरफ़ेस आप लिखेंगे वह केवल एक कार्यान्वयन के API की कॉपी है। वह कुछ नहीं बचाता; इंटरफ़ेस को उसके कॉलर की ज़रूरतों से डिज़ाइन करें या छोड़ दें।
- भिन्नता डोमेन का मूल है और दिखाई देनी चाहिए। एक बिज़नेस नियम के रूपों को कॉन्फ़िगरेशन के पीछे छिपाना नियमों को कोड के रूप में समीक्षा या टेस्ट करना असंभव बना सकता है।
- एक छोटे, अल्पजीवी प्रोग्राम में प्रदर्शन या सरलता लचीलेपन से अधिक मायने रखती है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| एक भिन्नता बिंदु पर बदलाव स्थानीय रहते हैं; संपादित और फिर से डिप्लॉय करने के लिए कम मॉड्यूल | लिखने और बनाए रखने के लिए अतिरिक्त इंटरफ़ेस, एडैप्टर और कॉन्फ़िगरेशन |
| नए रूप (प्रोवाइडर, देश, फ़ॉर्मेट) क्लाइंट में कम या बिना बदलाव के जोड़े जा सकते हैं | क्या बदलेगा इसके बारे में गलत अनुमान ऐसे एब्स्ट्रैक्शन बनाते हैं जो असली बदलाव में फ़िट नहीं होते |
| बाहरी अस्थिरता (API संस्करण, पेलोड बदलाव) एक जगह सोखी जाती है | न्यूनतम-साझा इंटरफ़ेस अलग कार्यान्वयनों के उपयोगी फ़ीचर छिपा सकते हैं |
| टेस्टिंग और प्रतिस्थापन के लिए स्पष्ट जोड़ | डेटा-संचालित भिन्नता लॉजिक को कॉन्फ़िगरेशन में ले जाती है जिसे टेस्ट और समीक्षा करना कठिन है |
| कॉलर के दृष्टिकोण से इंटरफ़ेस डिज़ाइन करने को प्रोत्साहित करता है | पाठकों को चलने वाला कोड खोजने के लिए इंटरफ़ेस और जोड़ों को फ़ॉलो करना पड़ता है |

केंद्रीय तनाव दूरदर्शिता और अनुमान के बीच है। सुरक्षा उन भिन्नता बिंदुओं पर सस्ती और मूल्यवान है जिनका आप नाम ले सकते हैं, और उन विकास बिंदुओं पर महँगी और अक्सर व्यर्थ है जिनके बारे में आप केवल अनुमान लगा रहे हैं। Larman की सलाह एक लागत-लाभ निर्णय है, एक प्रतिवर्त नहीं: जो आप जानते हैं कि बदलेगा उसे बचाएँ, और बाकी के लिए, कोड को इतना साफ़ रखें कि बाद में सुरक्षा जोड़ना एक रीफ़ैक्टरिंग हो, फिर से लिखना नहीं। नौसिखिए डिज़ाइनर कुछ भी नहीं बचाने की प्रवृत्ति रखते हैं; अनुभवी डिज़ाइनर कभी-कभी सब कुछ बचाते हैं। कौशल चुनने में है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **इंटरफ़ेस कॉलर की ओर से लिखें।** सूचीबद्ध करें कि बिलिंग को क्या चाहिए (शुल्क, रिफ़ंड, एक स्थिति जिसे वह समझे), फिर प्रोवाइडर को फ़िट करवाएँ। एक प्रोवाइडर के SDK से व्युत्पन्न इंटरफ़ेस उस प्रोवाइडर को हर चीज़ में रिसाते हैं।
- **बाहरी enum को अपने में मैप करें।** एक प्रोवाइडर का एक स्थिति मान जोड़ना कभी आपके कोड को क्रैश नहीं करना चाहिए। अज्ञात मानों को एक सुरक्षित स्थिति पर डिफ़ॉल्ट करें, उन्हें लॉग करें, और अलर्ट करें।
- **बाहरी डेटा सहिष्णुता से पढ़ें।** जिन फ़ील्ड की आपको ज़रूरत है उन्हें चुनें, बाकी को अनदेखा करें, और उन पेलोड पर सख़्त स्कीमा सत्यापन से बचें जिन्हें आप नियंत्रित नहीं करते। यह [टॉलरेंट रीडर](../टॉलरेंट-रीडर/) है, और यह डेटा स्तर पर प्रोटेक्टेड वेरिएशन है।
- **प्रोवाइडर पहचानकर्ताओं को साझा भंडारण से बाहर रखें।** अपने स्थिति मान और एक प्रोवाइडर रेफ़रेंस संग्रहीत करें, प्रोवाइडर के कच्चे ऑब्जेक्ट नहीं, वरना एक माइग्रेशन को इतिहास फिर से लिखना पड़ेगा।
- **व्यवसाय के स्वामित्व वाली भिन्नता के लिए डेटा को प्राथमिकता दें।** रूटिंग टेबल, फ़ीचर टॉगल और दर टेबल ऑपरेशंस को डिप्लॉयमेंट के बिना व्यवहार बदलने देते हैं। उस डेटा को लोड समय पर सत्यापित करें।
- **हर कार्यान्वयन को उसी अनुबंध के विरुद्ध टेस्ट करें।** हर गेटवे के विरुद्ध चलाया गया एक साझा टेस्ट सूट उन एडैप्टर को पकड़ता है जो टाइप चेकर को संतुष्ट करते हैं लेकिन व्यवहार को नहीं।
- **विकास बिंदुओं पर फिर से विचार करें।** एक ऐसे बदलाव के लिए जोड़ी गई सुरक्षा जो कभी नहीं आया, [क्लास इनलाइन करें](../क्लास-इनलाइन-करें/) या हटाने की उम्मीदवार है।

## ज्ञात उपयोग

- ऑपरेटिंग सिस्टम डिवाइस ड्राइवर मॉडल स्थिर सिस्टम कॉल के पीछे एप्लिकेशन को हार्डवेयर भिन्नता से बचाते हैं।
- [Java Database Connectivity](https://en.wikipedia.org/wiki/Java_Database_Connectivity) (JDBC) और [Open Database Connectivity](https://en.wikipedia.org/wiki/Open_Database_Connectivity) (ODBC) एप्लिकेशन को डेटाबेस उत्पादों के बीच अंतर से बचाते हैं।
- Java का Service Provider Interface तंत्र (`java.util.ServiceLoader`) रन टाइम पर कार्यान्वयन खोजता है, सुरक्षा का एक सर्विस लुकअप रूप।
- HTTP और दूसरे स्टैंडर्ड प्रोटोकॉल क्लाइंट और सर्वर को एक-दूसरे के कार्यान्वयनों से बचाते हैं; Larman ऐसे स्टैंडर्ड को सुरक्षा तंत्र के रूप में इंगित करते हैं।
- Alistair Cockburn द्वारा वर्णित हेक्सागोनल आर्किटेक्चर के पोर्ट और एडैप्टर एक पूरे एप्लिकेशन के पैमाने पर पैटर्न लागू करते हैं।

## संबंधित पैटर्न

- [इनडायरेक्शन](../इनडायरेक्शन/): प्रोटेक्टेड वेरिएशन का सबसे आम तंत्र; एक मध्यस्थ बदलाव को सोखता है।
- [पॉलीमॉर्फ़िज़्म](../पॉलीमॉर्फ़िज़्म/): वह GRASP पैटर्न जो रूपों को एक इंटरफ़ेस के पीछे बैठने देता है।
- [ओपन-क्लोज़्ड सिद्धांत](../ओपन-क्लोज़्ड-सिद्धांत/): मॉड्यूल के लिए कहा गया लगभग वही विचार; Larman इसे प्रोटेक्टेड वेरिएशन का एक विशेष मामला मानते हैं।
- [सूचना छिपाना](../सूचना-छिपाना/): बदलने की संभावना वाले निर्णयों को इंटरफ़ेस के पीछे छिपाने का Parnas का मूल सूत्रीकरण।
- [लो कपलिंग](../लो-कपलिंग/): वह संरचनात्मक गुण जो बदलाव को फैलने से रोकता है।
- [अडैप्टर](../अडैप्टर/): एक बाहरी API को आपके स्थिर इंटरफ़ेस में फ़िट करने का सामान्य तरीका।
- [टॉलरेंट रीडर](../टॉलरेंट-रीडर/): बाहरी डेटा फ़ॉर्मेट में भिन्नता के विरुद्ध सुरक्षा।
- [आपको इसकी ज़रूरत नहीं पड़ेगी](../आपको-इसकी-ज़रूरत-नहीं-पड़ेगी/): वह प्रतिभार जो आपको उन विकास बिंदुओं को बचाने से रोकता है जो कभी विकसित नहीं होते।

## संदर्भ और आगे पढ़ने के लिए

- Craig Larman, *Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*, तीसरा संस्करण, Prentice Hall, 2004। “GRASP: More Objects with Responsibilities” अध्याय Protected Variations और इसके तंत्र प्रस्तुत करता है।
- Craig Larman, “Protected Variation: The Importance of Being Closed”, *IEEE Software*, खंड 18, अंक 3, 2001।
- Alistair Cockburn, “Prioritizing Forces in Software Design”, John Vlissides, James Coplien और Norman Kerth (संपादक), *Pattern Languages of Program Design 2*, Addison-Wesley, 1996 में। एक नामित पैटर्न के रूप में Protected Variation का पहले का प्रकाशन, जिसका Larman श्रेय देते हैं।
- David L. Parnas, “On the Criteria To Be Used in Decomposing Systems into Modules”, *Communications of the ACM*, खंड 15, अंक 12, 1972। <https://doi.org/10.1145/361598.361623>
- Bertrand Meyer, *Object-Oriented Software Construction*, Prentice Hall, 1988। Open-Closed Principle का मूल।
- Alistair Cockburn, “Hexagonal Architecture”। <https://alistair.cockburn.us/hexagonal-architecture/>
- Martin Fowler, “TolerantReader”, 2011। <https://martinfowler.com/bliki/TolerantReader.html>
- Wikipedia, “GRASP (object-oriented design)”। <https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
