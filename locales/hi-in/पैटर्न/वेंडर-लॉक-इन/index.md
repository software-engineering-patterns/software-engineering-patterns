---
title: वेंडर लॉक-इन
slug: वेंडर-लॉक-इन
category: anti-patterns
kind: anti-pattern
summary: एक सिस्टम एक vendor के मालिकाना product पर इतना सीधे निर्भर है कि vendor का roadmap, pricing, और दोष आपका architecture बन जाते हैं, और छोड़ना रहने से अधिक महँगा है।
aliases:
  - वेंडर लॉक-इन
  - विक्रेता बंधन
  - उत्पाद-निर्भर आर्किटेक्चर
  - मालिकाना लॉक-इन
  - प्लेटफ़ॉर्म लॉक-इन
  - Vendor Lock-In
  - Product-Dependent Architecture
  - Proprietary lock-in
  - Platform lock-in
tags:
  - architecture
  - dependencies
  - portability
  - risk-management
related:
  - अडैप्टर
  - एंटी-करप्शन-लेयर
  - हेक्सागोनल-आर्किटेक्चर
  - डिपेंडेंसी-इनवर्ज़न-सिद्धांत
  - स्टोवपाइप-सिस्टम
  - गोल्डन-हैमर
  - बोट-एंकर
  - स्ट्रैंगलर-फ़िग-एप्लिकेशन
---
# वेंडर लॉक-इन

## सारांश

[Vendor lock-in](https://en.wikipedia.org/wiki/Vendor_lock-in) तब होता है जब आपका सिस्टम एक आपूर्तिकर्ता के product पर इतना सीधे बना है कि बदलने की लागत निषेधात्मक है। vendor के data formats, पहचानकर्ता, त्रुटि codes, और विचित्रताएँ आपके domain कोड में फैली हैं; आपका data केवल एक ऐसे रूप में निर्यात हो सकता है जिसे कोई और नहीं पढ़ता; और आपकी टीम के कौशल एक product से बँधे हैं। तब से, vendor के pricing बदलाव, release समय-सारणी, और अप्रचलन आपकी प्राथमिकताएँ निर्धारित करते हैं।

एक vendor product का उपयोग करना anti-pattern नहीं है। हर सिस्टम किसी के database, cloud, payment processor, या runtime पर निर्भर है। anti-pattern इस पर *अलगाव के बिना और एक सचेत निर्णय के बिना* निर्भर होना है, ताकि coupling असीमित हो और निकास लागत उस दिन तक अज्ञात हो जब आपको छोड़ना हो।

## अन्य नाम

Brown, Malveau, McCormick, और Mowbray इसे *AntiPatterns* (1998) में Vendor Lock-In के रूप में सूचीबद्ध करते हैं और “उत्पाद-निर्भर आर्किटेक्चर” (Product-Dependent Architecture) को इसके वैकल्पिक नामों में सूचीबद्ध करते हैं। अर्थशास्त्री उसी प्रभाव को [switching barriers](https://en.wikipedia.org/wiki/Switching_barriers) के रूप में वर्णित करते हैं। cloud चर्चाओं में आप “प्लेटफ़ॉर्म लॉक-इन” (platform lock-in) या “मालिकाना लॉक-इन” (proprietary lock-in) सुनेंगे। Gregor Hohpe का लेख “Don't get locked up into avoiding lock-in” इंगित करता है कि lock-in के vendor से परे कई आयाम हैं: उनमें product, version, architecture, कौशल, और कानूनी lock-in।

## लक्षण

- **आपके domain model में vendor types।** आपका `Order` एक vendor का charge object, स्थिति enum, या पहचानकर्ता format संग्रहीत करता है, और व्यावसायिक तर्क vendor-विशिष्ट मानों पर शाखा बनाता है।
- **हर जगह बिखरे SDK calls।** vendor के package नाम की खोज असंबंधित modules में सैकड़ों imports पाती है, उन्हें लपेटने वाला एक module नहीं।
- **बिना fallback के vendor-विशिष्ट features।** मूल प्रवाह एक मालिकाना query विस्तार, एक vendor-मात्र संदेश header, या एक प्रबंधित सर्विस पर निर्भर हैं जिसका कहीं और कोई समकक्ष नहीं, और किसी ने नहीं लिखा कि यह एक चुनाव था।
- **roadmap चिंता।** टीमें vendor के कुछ ship करने की प्रतीक्षा में features में देरी करती हैं, या जब vendor एक API version को अप्रचलित करता है तो हड़बड़ाती हैं।
- **अपग्रेड projects हैं।** vendor के अगले प्रमुख version पर जाना पूरे codebase को छूता है। Brown और अन्य इसे एक मुख्य लक्षण के रूप में वर्णित करते हैं: product का अपग्रेड चक्र आपके रखरखाव प्रयास को चलाता है।
- **data जिसे आप बाहर नहीं निकाल सकते।** exports आंशिक, मालिकाना, या दर-सीमित हैं, इसलिए एक migration का अनुमान लगाना भी कठिन है। [Data portability](https://en.wikipedia.org/wiki/Data_portability) का कभी परीक्षण नहीं हुआ।
- **pricing बदलाव आपात स्थितियाँ पैदा करते हैं।** एक license या उपयोग-मूल्य बदलाव कार्यकारी बैठकें शुरू करता है क्योंकि कोई विश्वसनीय विकल्प नहीं।
- **परीक्षणों को वास्तविक vendor चाहिए।** आप vendor के sandbox तक network पहुँच के बिना test suite नहीं चला सकते, क्योंकि एक नक़ली को बदलने के लिए कोई seam नहीं।

## कारण

- **शुरुआत में गति।** vendor का SDK ship करने का सबसे तेज़ तरीका है, और इसे लपेटना समय से पहले का अमूर्तन लगता है। अक्सर यह पहले सही निर्णय है; समस्या इस पर कभी फिर से विचार न करना है।
- **बिक्री-संचालित architecture।** एक product इसके विपणन वादों के लिए चुना जाता है, और इसकी मालिकाना features अपनाई जाती हैं क्योंकि उनका प्रदर्शन किया गया, इसलिए नहीं कि उनकी ज़रूरत थी।
- **product को architecture होने पर भरोसा करना।** Brown और अन्य इस कारण पर ज़ोर देते हैं: टीम एक व्यावसायिक product को product का उपयोग करने वाला एक architecture डिज़ाइन करने के बजाय सिस्टम की संरचना परिभाषित करने देती है।
- **सीमा का कोई स्वामित्व नहीं।** कोई यह तय करने के लिए ज़िम्मेदार नहीं कि कौन सी vendor features सीधे उपयोग करना स्वीकार्य है और किन्हें एक अमूर्तन से होकर जाना चाहिए।
- **मालिकाना विस्तार सुविधाजनक हैं।** vendors [open standard](https://en.wikipedia.org/wiki/Open_standard) से आगे features जोड़कर प्रतिस्पर्धा करते हैं। हर एक छोटा, उपयोगी, और coupling का एक और धागा है।
- **कौशल एकाग्रता।** टीम एक platform में विशेषज्ञ बन जाती है, इसके लिए भर्ती करती है, और स्वाभाविक रूप से पहले इसकी ओर जाती है, जो यह है कि lock-in [गोल्डन हैमर](../गोल्डन-हैमर/) से कैसे हाथ मिलाता है।

## परिणाम

- **मोलभाव शक्ति का नुकसान।** जब बदलना असंभव है, vendor कीमत निर्धारित करता है। यह vendor के लिए lock-in का आर्थिक बिंदु है।
- **आपकी release समय-सारणी उनकी का अनुसरण करती है।** अप्रचलन, मजबूर अपग्रेड, और end-of-life तिथियाँ अनियोजित काम बन जाते हैं।
- **दोष जिन्हें आप ठीक नहीं कर सकते।** vendor product में एक bug आपको रोकता है, और एकमात्र उपाय एक support ticket है।
- **व्यावसायिक जोखिम एकाग्रता।** अगर vendor अधिग्रहीत होता है, रणनीति बदलता है, एक outage झेलता है, या व्यवसाय से बाहर जाता है, तो आपके सिस्टम में आपके नियंत्रण के बाहर एक [single point of failure](https://en.wikipedia.org/wiki/Single_point_of_failure) है।
- **कठिन परीक्षण।** एक seam के बिना, परीक्षण धीमे, अस्थिर, और vendor के sandbox पर निर्भर हैं।
- **architecture विकृति।** features उसके आसपास डिज़ाइन किए जाते हैं जो product कर सकता है न कि users को क्या चाहिए, और छोड़े गए products एक [बोट एंकर](../बोट-एंकर/) के रूप में बने रहते हैं क्योंकि उन्हें हटाना बहुत महँगा है।

## उदाहरण

एक subscription व्यवसाय ने एक payment processor के SDK को सीधे एकीकृत किया। नीचे का SDK किसी भी वास्तविक processor की client library का विकल्प है।

```typescript
// A vendor SDK, as it appears to application code.
import { PayCoClient, PayCoCharge, PayCoError } from "@payco/sdk";

const payco = new PayCoClient({ apiKey: process.env.PAYCO_KEY ?? "" });

export interface Subscription {
  id: string;
  customerId: string;
  paycoCustomerId: string;        // vendor identifier in the domain
  lastCharge?: PayCoCharge;       // vendor object persisted as-is
  status: "active" | "past_due" | "canceled";
}

export async function renew(sub: Subscription, amountCents: number): Promise<Subscription> {
  try {
    const charge = await payco.charges.create({
      customer: sub.paycoCustomerId,
      amount: amountCents,
      currency: "usd",
      capture_method: "automatic",
      metadata: { subscription_id: sub.id },
    });
    // Business rules depend on vendor status strings.
    const status = charge.status === "succeeded" ? "active" : "past_due";
    return { ...sub, lastCharge: charge, status };
  } catch (err) {
    if (err instanceof PayCoError && err.code === "card_declined") {
      return { ...sub, status: "past_due" };
    }
    throw err;
  }
}

// Elsewhere: a revenue report reads vendor fields directly.
export function revenueFor(subs: Subscription[]): number {
  return subs.reduce((sum, s) => sum + (s.lastCharge?.amount_captured ?? 0), 0);
}
```

इसे चालीस files से गुणा करें। अब विचार करें कि क्या होता है जब व्यवसाय यूरोपीय ग्राहकों के लिए एक दूसरा processor चाहता है, या vendor एक नए API version में `status` मान बदलता है, या finance providers में शुल्कों की तुलना करना चाहता है। उनमें से हर एक file बदलती है। आपका database serialized `PayCoCharge` objects रखता है जिनके आकार को आप नियंत्रित नहीं करते। आपके परीक्षणों को vendor sandbox चाहिए। छोड़ना ऐसा निर्णय नहीं जिसे कोई जल्दी ले सके, जो ठीक समस्या है।

## रीफ़ैक्टर किया गया समाधान

Brown और अन्य एक अलगाव परत निर्धारित करते हैं: आपके कोड में एक सीमा जो product को आपके द्वारा परिभाषित interfaces के पीछे छिपाती है, ताकि बाक़ी सिस्टम आपके अमूर्तनों पर निर्भर हो और केवल एक module vendor पर निर्भर हो। आज आप इसे एक [हेक्सागोनल आर्किटेक्चर](../हेक्सागोनल-आर्किटेक्चर/) में एक port और एक [अडैप्टर](../अडैप्टर/) कहेंगे, या एक [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/) जब vendor का model अवधारणाओं को लीक करने के लिए काफ़ी समृद्ध हो। यह एक आपूर्तिकर्ता पर लागू [डिपेंडेंसी इनवर्ज़न सिद्धांत](../डिपेंडेंसी-इनवर्ज़न-सिद्धांत/) है।

```typescript
// The port: your vocabulary, not the vendor's.
export type ChargeOutcome =
  | { kind: "paid"; providerRef: string; amountCents: number; feeCents: number }
  | { kind: "declined"; reason: "insufficient_funds" | "expired_card" | "other" }
  | { kind: "retryable_error"; message: string };

export interface PaymentGateway {
  readonly provider: string;
  charge(req: { accountRef: string; amountCents: number; currency: "USD" | "EUR"; idempotencyKey: string }): Promise<ChargeOutcome>;
}

// Domain code speaks only the port.
export interface Subscription {
  id: string;
  customerId: string;
  paymentAccount: { provider: string; ref: string };
  status: "active" | "past_due" | "canceled";
}

export interface Payment { subscriptionId: string; provider: string; providerRef: string; amountCents: number; feeCents: number }

export class RenewalService {
  constructor(
    private readonly gateways: ReadonlyMap<string, PaymentGateway>,
    private readonly recordPayment: (p: Payment) => Promise<void>,
  ) {}

  async renew(sub: Subscription, amountCents: number, period: string): Promise<Subscription> {
    const gateway = this.gateways.get(sub.paymentAccount.provider);
    if (!gateway) throw new Error(`No gateway for ${sub.paymentAccount.provider}`);

    const outcome = await gateway.charge({
      accountRef: sub.paymentAccount.ref,
      amountCents,
      currency: "USD",
      idempotencyKey: `${sub.id}:${period}`,
    });

    switch (outcome.kind) {
      case "paid":
        await this.recordPayment({ subscriptionId: sub.id, provider: gateway.provider, providerRef: outcome.providerRef, amountCents: outcome.amountCents, feeCents: outcome.feeCents });
        return { ...sub, status: "active" };
      case "declined":
        return { ...sub, status: "past_due" };
      case "retryable_error":
        throw new Error(`Payment provider unavailable: ${outcome.message}`);
    }
  }
}

// payco-gateway.ts: the only file that imports the vendor SDK.
import { PayCoClient, PayCoError } from "@payco/sdk";

export class PayCoGateway implements PaymentGateway {
  readonly provider = "payco";
  constructor(private readonly client: PayCoClient) {}

  async charge(req: Parameters<PaymentGateway["charge"]>[0]): Promise<ChargeOutcome> {
    try {
      const c = await this.client.charges.create(
        { customer: req.accountRef, amount: req.amountCents, currency: req.currency.toLowerCase(), capture_method: "automatic" },
        { idempotencyKey: req.idempotencyKey },
      );
      return c.status === "succeeded"
        ? { kind: "paid", providerRef: c.id, amountCents: c.amount_captured, feeCents: c.fee ?? 0 }
        : { kind: "retryable_error", message: `Unexpected status ${c.status}` };
    } catch (err) {
      if (err instanceof PayCoError) {
        if (err.code === "card_declined") return { kind: "declined", reason: "other" };
        if (err.code === "expired_card") return { kind: "declined", reason: "expired_card" };
        if (err.code === "insufficient_funds") return { kind: "declined", reason: "insufficient_funds" };
        if (err.retryable) return { kind: "retryable_error", message: err.message };
      }
      throw err;
    }
  }
}

// A fake for tests and local development, written against the same port.
export class FakeGateway implements PaymentGateway {
  readonly provider = "fake";
  constructor(private readonly declineAccounts = new Set<string>()) {}
  async charge(req: Parameters<PaymentGateway["charge"]>[0]): Promise<ChargeOutcome> {
    return this.declineAccounts.has(req.accountRef)
      ? { kind: "declined", reason: "insufficient_funds" }
      : { kind: "paid", providerRef: `fake_${req.idempotencyKey}`, amountCents: req.amountCents, feeCents: 0 };
  }
}

// Usage
const service = new RenewalService(
  new Map<string, PaymentGateway>([["fake", new FakeGateway(new Set(["acct_broke"]))]]),
  async (p) => console.log("recorded", p),
);
await service.renew({ id: "sub_1", customerId: "cus_1", paymentAccount: { provider: "fake", ref: "acct_ok" }, status: "active" }, 2_900, "2026-12");
```

vendor अब एक file में दिखता है। domain vendor के object के बजाय एक provider नाम और संदर्भ के साथ आपका अपना भुगतान record संग्रहीत करता है। एक दूसरा provider एक दूसरा adapter है। एक साझा contract test suite, `FakeGateway` के विरुद्ध और इसके sandbox में हर वास्तविक adapter के विरुद्ध चलाई गई, उन्हें ईमानदार रखती है।

अलगाव परतें कई उपकरणों में से एक हैं। अन्य उतने ही मायने रखते हैं:

- **जहाँ वे मौजूद हैं open standards और portable formats को प्राथमिकता दें**: एक मालिकाना query भाषा पर SQL, instrumentation के लिए [OpenTelemetry](https://en.wikipedia.org/wiki/OpenTelemetry), container images जो Open Container Initiative विनिर्देश का पालन करती हैं।
- **अपने data के स्वामी बनें।** व्यवसाय-महत्वपूर्ण data की एक प्रति एक format में रखें जिसे आप नियंत्रित करते हैं, और परीक्षण करें कि export वास्तव में काम करता है।
- **निर्णय लिखें।** एक [आर्किटेक्चर डिसीज़न रिकॉर्ड](../आर्किटेक्चर-डिसीज़न-रिकॉर्ड/) में दर्ज करें कि आपने कौन सी मालिकाना features सीधे उपयोग करना चुना, क्यों, और छोड़ने की क्या लागत होगी।
- **निकास का मूल्य लगाएँ।** Hohpe का तर्क है कि lock-in से बचना स्वयं महँगा है। portability को एक विकल्प के रूप में मानें जिसे आप ख़रीदते हैं: इसके लिए वहाँ भुगतान करें जहाँ बदलना संभव है और फँसे रहने की लागत ऊँची है, और जानबूझकर lock-in स्वीकार करें जहाँ प्रबंधित सर्विस लचीलेपन से अधिक मूल्यवान है।

अति-सुधार न करें। एक “cloud-agnostic” अमूर्तन जो हर provider को न्यूनतम सामान्य हर तक घटाता है, आपकी टीम द्वारा बनाया और बनाए रखा, किसी भी migration से अधिक खर्च कर सकता है जो आप कभी करेंगे, और यह होने की प्रतीक्षा में एक [इनर-प्लेटफ़ॉर्म इफ़ेक्ट](../इनर-प्लेटफ़ॉर्म-इफ़ेक्ट/) है।

## कब उपयोग करें

एक vendor से गहरा coupling स्वीकार करना एक ठोस, जानबूझकर चुनाव हो सकता है:

- **वेंडर की क्षमता आपका प्रतिस्पर्धी लाभ है।** एक प्रबंधित डेटाबेस या मशीन लर्निंग सेवा जो आपको विशेषज्ञों की एक टीम बचाती है कपलिंग के लायक है, जब तक आपने यह जानते हुए तय किया।
- **प्रारंभिक-चरण उत्पाद।** जब प्रश्न यह है कि क्या कोई उत्पाद चाहता है, तो गति पोर्टेबिलिटी को हराती है। उत्पाद के बचने के बाद फिर से विचार करने की योजना बनाएँ।
- **बदलना वैसे भी असंभव है।** अगर विनियमन, अनुबंध, या व्यवसाय मॉडल आपको वर्षों के लिए एक प्रदाता से बाँधते हैं, तो अमूर्तन केवल लागत जोड़ता है।
- **अमूर्तन नक़ली होगा।** अगर किसी दूसरे प्रदाता का समतुल्य शब्दार्थ नहीं, तो एक इंटरफ़ेस जो अन्यथा दिखावा करता है झूठा आराम देता है। ईमानदारी से जोड़ें और इसे प्रलेखित करें।

## कब उपयोग न करें

- **मूल domain तर्क।** व्यावसायिक नियम कभी एक vendor के types या स्थिति codes पर निर्भर नहीं होने चाहिए; उन्हें अलग करें भले ही आप एक vendor के साथ रहें।
- **कई providers वाली सामान्य क्षमताएँ।** भुगतान, email delivery, object storage, और SMS (Short Message Service) के प्रतिस्पर्धी बाज़ार हैं। एक पतला port आपका लाभ बनाए रखता है।
- **data जो vendor से अधिक जीवित रहना चाहिए।** ग्राहक records, वित्तीय इतिहास, और audit trails को एक निकास पथ चाहिए जिसका आपने परीक्षण किया है।
- **जब एक vendor की pricing या व्यवहार्यता अनिश्चित है।** एक आपूर्तिकर्ता पर जोखिम केंद्रित करना जिसे आप बदल नहीं सकते एक व्यावसायिक निर्णय है, एक तकनीकी shortcut नहीं।
- **जब परीक्षण vendor के network पर निर्भर हैं।** वह अकेले एक seam को उचित ठहराता है।

## संबंधित पैटर्न

- [अडैप्टर](../अडैप्टर/): vendor को आपके interface के पीछे लपेटने के लिए उपयोग किया संरचनात्मक pattern।
- [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/): एक समृद्ध अलगाव परत जब vendor का model आपकी में अवधारणाएँ लीक करेगा।
- [हेक्सागोनल आर्किटेक्चर](../हेक्सागोनल-आर्किटेक्चर/): एक समग्र शैली के रूप में ports और adapters, जो हर बाहरी निर्भरता को बदलने योग्य बनाता है।
- [डिपेंडेंसी इनवर्ज़न सिद्धांत](../डिपेंडेंसी-इनवर्ज़न-सिद्धांत/): vendor के implementation के बजाय आपके अमूर्तन पर निर्भर होने के पीछे का सिद्धांत।
- [स्टोवपाइप सिस्टम](../स्टोवपाइप-सिस्टम/): मालिकाना interfaces के विरुद्ध तदर्थ एकीकरण lock-in में एक सामान्य मार्ग हैं।
- [गोल्डन हैमर](../गोल्डन-हैमर/): एक product को अच्छी तरह जानने वाली टीम इसे हर जगह लागू करती है, lock-in को गहरा करते हुए।
- [बोट एंकर](../बोट-एंकर/): एक ख़रीदा product जो अब अपनी जगह नहीं कमाता लेकिन हटाने के लिए बहुत उलझा है।
- [स्ट्रैंगलर फ़िग एप्लिकेशन](../स्ट्रैंगलर-फ़िग-एप्लिकेशन/): एक बार आपके पास एक अलगाव परत हो तो एक product से migrate करने का क्रमिक तरीका।

## संदर्भ और आगे पढ़ने के लिए

- William J. Brown, Raphael C. Malveau, Hays W. “Skip” McCormick III, और Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998। मूल Vendor Lock-In प्रविष्टि और इसका अलगाव परत समाधान।
- Gregor Hohpe, “Don't get locked up into avoiding lock-in”, martinfowler.com, 2019। <https://martinfowler.com/articles/oss-lockin.html>
- Gregor Hohpe, *The Software Architect Elevator*, O'Reilly Media, 2020। विकल्प सोच और lock-in से बचने की लागत पर चर्चा करता है।
- Alistair Cockburn, “Hexagonal Architecture”। <https://alistair.cockburn.us/hexagonal-architecture/>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। Anti-Corruption Layer pattern।
- Microsoft, “Anti-corruption Layer pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer>
- Neal Ford, Rebecca Parsons, और Patrick Kua, *Building Evolutionary Architectures*, O'Reilly Media, 2017। बदल सकने वाला architecture, निर्भरता नियमों के लिए fitness functions सहित।
- Carl Shapiro और Hal R. Varian, *Information Rules: A Strategic Guide to the Network Economy*, Harvard Business School Press, 1999। बदलने की लागतों और lock-in का अर्थशास्त्र।
- Wikipedia, “Vendor lock-in”। <https://en.wikipedia.org/wiki/Vendor_lock-in>
