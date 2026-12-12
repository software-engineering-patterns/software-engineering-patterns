---
title: सेपरेटेड इंटरफ़ेस
slug: सेपरेटेड-इंटरफ़ेस
category: enterprise-application
kind: pattern
summary: एक इंटरफ़ेस को एक पैकेज में घोषित करें और दूसरे में लागू करें, ताकि इंटरफ़ेस उपयोग करने वाला कोड कभी उसे लागू करने वाले पैकेज पर निर्भर न हो।
aliases:
  - सेपरेटेड इंटरफ़ेस
  - पृथक इंटरफ़ेस
  - Separated Interface
tags:
  - poeaa
  - modularity
  - dependency-management
  - interfaces
related:
  - डिपेंडेंसी-इनवर्ज़न-सिद्धांत
  - प्लगइन
  - डिपेंडेंसी-इंजेक्शन
  - हेक्सागोनल-आर्किटेक्चर
  - गेटवे
  - सर्विस-स्टब
  - रजिस्ट्री
  - अचक्रीय-निर्भरता-सिद्धांत
---
# सेपरेटेड इंटरफ़ेस

## सारांश

Separated Interface एक इंटरफ़ेस को उसके कार्यान्वयन से अलग पैकेज में रखता है। आमतौर पर इंटरफ़ेस उस कोड के पास रहता है जो उसे कॉल करता है (अक्सर डोमेन), और कार्यान्वयन एक बाहरी पैकेज में रहता है जो डोमेन पर निर्भर है, उल्टा नहीं। पैटर्न ग़लत दिशा में इशारा करने वाली एक निर्भरता को सही दिशा में इशारा करने वाली में बदल देता है, रन टाइम पर जो होता है उसे बदले बिना।

## उद्देश्य

पैकेजों के बीच coupling कम करें, एक क्लाइंट को केवल उस इंटरफ़ेस पर निर्भर होने देकर जिसका वह मालिक है, जबकि कार्यान्वयन, और वह सब जो कार्यान्वयन साथ घसीटता है, एक ऐसे पैकेज में बैठता है जिसे क्लाइंट कभी import नहीं करता।

## समस्या

एक बड़े कॉमर्स सिस्टम के अंदर एक बिलिंग मॉड्यूल की कल्पना करें। जब एक इनवॉइस जारी होता है, तो बिलिंग को उसे ग्राहक तक पहुँचाना होगा। पहला कार्यान्वयन स्पष्ट वाला है: `InvoiceService` टीम का ईमेल क्लाइंट import करता है, जो एक बाहरी ईमेल प्रदाता की HTTP API लपेटता है, और उसे सीधे कॉल करता है।

महीनों बाद उस import की लागतें दिखती हैं:

- बिलिंग पैकेज अब ईमेल पैकेज पर निर्भर है, जो एक HTTP लाइब्रेरी, एक templating इंजन, और प्रदाता के कॉन्फ़िगरेशन पर निर्भर है। बिलिंग को build या टेस्ट करने का मतलब वह सब build करना है।
- ईमेल पैकेज को संदेश render करने के लिए `Invoice` चाहिए, इसलिए वह बिलिंग import करता है। अब आपके पास दो पैकेजों के बीच एक [dependency cycle](https://en.wikipedia.org/wiki/Circular_dependency) है, और build टूल या bundler circular imports के बारे में चेतावनी देने लगता है। (कैटलॉग इसे [सर्कुलर डिपेंडेंसी](../सर्कुलर-डिपेंडेंसी/) कहता है।)
- वित्त चाहता है कि कुछ ग्राहकों के लिए इनवॉइस एक ग्राहक पोर्टल के ज़रिए और दूसरों के लिए डाक से पहुँचाए जाएँ। हर नए चैनल का मतलब बिलिंग संपादित करना है।
- इनवॉइसिंग के unit tests या तो असली ईमेल भेजते हैं या मॉड्यूल imports patch करते हैं, जो नाज़ुक है।

बिलिंग में बिज़नेस नियमों को परवाह नहीं कि एक इनवॉइस कैसे यात्रा करता है। उन्हें परवाह है कि वह पहुँचाया जाए और वे डिलीवरी संदर्भ जानें। निर्भरता स्थिर, मूल्यवान कोड से अस्थिर इन्फ़्रास्ट्रक्चर की ओर इशारा करती है, जो उल्टा है।

## संदर्भ और प्रभावी कारक

- **पैकेजों की निर्भरता दिशाएँ होती हैं।** आप चाहते हैं कि स्थिर, उच्च-मूल्य कोड (डोमेन नियम) किसी अस्थिर चीज़ पर निर्भर न हो, जैसा [स्थिर निर्भरता सिद्धांत](../स्थिर-निर्भरता-सिद्धांत/) कहता है।
- **कुछ कॉल को फिर भी बाहर जाना होगा।** डोमेन कोड को वास्तव में ईमेल भेजना, विनिमय दरें लाना, या फ़ाइलें लिखना है।
- **cycles महँगे हैं।** पैकेजों के बीच एक cycle का मतलब है कि उन्हें एक साथ build, वर्ज़न, और समझा जाना होगा, जिसे [अचक्रीय निर्भरता सिद्धांत](../अचक्रीय-निर्भरता-सिद्धांत/) मना करता है।
- **कार्यान्वयन गुणा होते हैं।** production, टेस्ट नक़लें, और वैकल्पिक प्रदाता हर एक उसी contract को संतुष्ट करना चाहते हैं।
- **किसी को फिर भी कार्यान्वयन बनाना होगा।** क्लाइंट से import हटाने का मतलब है कि सिस्टम में किसी और जगह को ठोस क्लास जाननी होगी।
- **अप्रत्यक्षता पढ़ने का समय लेती है।** एक इंटरफ़ेस पर “definition पर जाएँ” contract दिखाता है, चलने वाला कोड नहीं।

## समाधान

उस क्षमता के लिए एक इंटरफ़ेस परिभाषित करें जिसकी क्लाइंट को ज़रूरत है, और उस इंटरफ़ेस को क्लाइंट के पैकेज में रखें (या, जब कई क्लाइंट उसे साझा करते हैं, तो उसके अपने एक छोटे पैकेज में)। कार्यान्वयन को एक अलग पैकेज में रखें जो इंटरफ़ेस के पैकेज पर निर्भर है। रन टाइम पर क्लाइंट को कार्यान्वयन का एक इंस्टेंस, इंटरफ़ेस के रूप में टाइप्ड, दोनों के बाहर की किसी चीज़ से मिलता है: एक composition root में जुड़ा एक constructor argument, एक factory, एक [प्लगइन](../प्लगइन/) lookup, या एक [रजिस्ट्री](../रजिस्ट्री/)।

प्रतिभागी हैं:

- **क्लाइंट**: वह कोड जिसे क्षमता चाहिए, जैसे बिलिंग पैकेज में `InvoiceService`।
- **पृथक इंटरफ़ेस**: contract, जैसे `InvoiceDelivery`, वहाँ घोषित जहाँ क्लाइंट उसे कुछ और import किए बिना import कर सके।
- **कार्यान्वयन**: दूसरे पैकेजों में एक या अधिक क्लास, जैसे `EmailInvoiceDelivery`, जो इंटरफ़ेस import करती हैं और उसे लागू करती हैं।
- **Assembler**: वह कोड जो एक कार्यान्वयन चुनता है और उसे क्लाइंट को सौंपता है। Fowler बताते हैं कि यह बची हुई coupling है: किसी को ठोस क्लास जाननी होगी, और पैटर्न सबसे अच्छा तब काम करता है जब वह कोई एक अकेली, सबसे बाहरी जगह हो।

यह [डिपेंडेंसी इनवर्ज़न सिद्धांत](../डिपेंडेंसी-इनवर्ज़न-सिद्धांत/) का पैकेजिंग आधा हिस्सा है। सिद्धांत कहता है कि उच्च-स्तरीय मॉड्यूल को निम्न-स्तरीय मॉड्यूल पर निर्भर नहीं होना चाहिए, और दोनों को उच्च-स्तरीय पक्ष के स्वामित्व वाले abstractions पर निर्भर होना चाहिए। Separated Interface वह ठोस क़दम है जो इसे आपकी फ़ोल्डर संरचना में प्राप्त करता है, और यह [हेक्सागोनल आर्किटेक्चर](../हेक्सागोनल-आर्किटेक्चर/) में हर “port” के पीछे की क्रियाविधि है।

## संरचना

```mermaid
flowchart LR
    subgraph billing["package: billing"]
        InvoiceService --> InvoiceDelivery["«interface» InvoiceDelivery"]
    end
    subgraph email["package: email-delivery"]
        EmailInvoiceDelivery
    end
    subgraph app["package: app (composition root)"]
        main
    end
    EmailInvoiceDelivery -. implements .-> InvoiceDelivery
    email --> billing
    app --> billing
    app --> email
```

बिलिंग सर्विस और इंटरफ़ेस दोनों का मालिक है, और दूसरे पैकेजों से कुछ import नहीं करता। email-delivery पैकेज इंटरफ़ेस लागू करने और `Invoice` टाइप पढ़ने के लिए बिलिंग import करता है। एप्लिकेशन पैकेज दोनों import करता है और उन्हें जोड़ता है। हर तीर बिलिंग की ओर इशारा करता है, इसलिए बिलिंग को अपने आप compile, टेस्ट, और समझा जा सकता है।

## उदाहरण

उदाहरण तीन workspace पैकेजों वाला एक TypeScript monorepo उपयोग करता है। टिप्पणियों में फ़ाइल पथ दिखाते हैं कि हर हिस्सा कहाँ रहता है; import पथ ही मुद्दा हैं।

बिलिंग पैकेज अपनी शब्दावली में घोषित करता है कि उसे क्या चाहिए:

```typescript
// packages/billing/src/invoice.ts
export interface Invoice {
  readonly number: string;
  readonly customerEmail: string;
  readonly customerName: string;
  readonly totalCents: number;
  readonly currency: string;
  readonly dueDate: Date;
}

// packages/billing/src/invoice-delivery.ts  (the separated interface)
export interface DeliveryReceipt {
  readonly channel: "email" | "portal" | "post";
  readonly reference: string;
}

export interface InvoiceDelivery {
  deliver(invoice: Invoice): Promise<DeliveryReceipt>;
}

// packages/billing/src/invoice-service.ts
import type { Invoice } from "./invoice.js";
import type { InvoiceDelivery, DeliveryReceipt } from "./invoice-delivery.js";

export interface InvoiceLog {
  markIssued(invoiceNumber: string, receipt: DeliveryReceipt): Promise<void>;
}

export class InvoiceService {
  constructor(private readonly delivery: InvoiceDelivery, private readonly log: InvoiceLog) {}

  async issue(invoice: Invoice): Promise<DeliveryReceipt> {
    if (invoice.totalCents <= 0) throw new Error(`Invoice ${invoice.number} has no amount due`);
    const receipt = await this.delivery.deliver(invoice);
    await this.log.markIssued(invoice.number, receipt);
    return receipt;
  }
}

// packages/billing/src/index.ts
export type { Invoice } from "./invoice.js";
export type { InvoiceDelivery, DeliveryReceipt } from "./invoice-delivery.js";
export { InvoiceService, type InvoiceLog } from "./invoice-service.js";
```

बिलिंग में कुछ भी HTTP, ईमेल प्रदाताओं, या templates का उल्लेख नहीं करता। कार्यान्वयन एक ऐसे पैकेज में रहता है जो बिलिंग पर निर्भर है:

```typescript
// packages/email-delivery/src/email-invoice-delivery.ts
import type { Invoice, InvoiceDelivery, DeliveryReceipt } from "@acme/billing";

export interface EmailApiConfig {
  baseUrl: string;
  apiKey: string;
  fromAddress: string;
}

export class EmailInvoiceDelivery implements InvoiceDelivery {
  constructor(private readonly config: EmailApiConfig) {}

  async deliver(invoice: Invoice): Promise<DeliveryReceipt> {
    const amount = new Intl.NumberFormat("en-US", { style: "currency", currency: invoice.currency })
      .format(invoice.totalCents / 100);

    const response = await fetch(new URL("/v1/messages", this.config.baseUrl), {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${this.config.apiKey}` },
      body: JSON.stringify({
        from: this.config.fromAddress,
        to: invoice.customerEmail,
        subject: `Invoice ${invoice.number}`,
        text: `Hello ${invoice.customerName}, your invoice for ${amount} is due ${invoice.dueDate.toDateString()}.`,
      }),
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) throw new Error(`Email provider rejected invoice ${invoice.number}: ${response.status}`);

    const { id } = (await response.json()) as { id: string };
    return { channel: "email", reference: id };
  }
}
```

एप्लिकेशन पैकेज एकमात्र जगह है जो दोनों पक्षों को जानती है। यह एक कार्यान्वयन चुनता है और उसे inject करता है:

```typescript
// packages/app/src/main.ts
import { InvoiceService, type InvoiceLog } from "@acme/billing";
import { EmailInvoiceDelivery } from "@acme/email-delivery";

declare const invoiceLog: InvoiceLog; // backed by the database in the real app

const delivery = new EmailInvoiceDelivery({
  baseUrl: "https://api.mail-provider.example",
  apiKey: "loaded-from-secret-store",
  fromAddress: "billing@acme.example",
});

const invoices = new InvoiceService(delivery, invoiceLog);

const receipt = await invoices.issue({
  number: "INV-2026-0042",
  customerEmail: "pat@example.com",
  customerName: "Pat",
  totalCents: 12_950,
  currency: "USD",
  dueDate: new Date("2026-12-31"),
});
console.log(receipt); // { channel: "email", reference: "msg_..." }
```

बिलिंग के टेस्ट कभी ईमेल पैकेज लोड नहीं करते। वही इंटरफ़ेस लागू करने वाली एक नक़ल पर्याप्त है, जो [सर्विस स्टब](../सर्विस-स्टब/) पैटर्न है:

```typescript
// packages/billing/test/invoice-service.test.ts
import { InvoiceService, type InvoiceDelivery, type Invoice } from "../src/index.js";

const sent: Invoice[] = [];
const fakeDelivery: InvoiceDelivery = {
  deliver: async (invoice) => {
    sent.push(invoice);
    return { channel: "email", reference: "test-1" };
  },
};
const service = new InvoiceService(fakeDelivery, { markIssued: async () => {} });
// await service.issue(sampleInvoice); then assert on sent
```

जब वित्त पोर्टल डिलीवरी माँगता है, तो एक नया `PortalInvoiceDelivery` अपने पैकेज में जाता है, और composition root हर ग्राहक के लिए चुनता है। बिलिंग नहीं बदलता, और वह कभी नहीं जानता कि पोर्टल मौजूद है।

## कब उपयोग करें

- एक डोमेन या एप्लिकेशन पैकेज को इन्फ़्रास्ट्रक्चर (ईमेल, भुगतान, storage, एक तृतीय-पक्ष API) कॉल करना है और आप चाहते हैं कि डोमेन उस इन्फ़्रास्ट्रक्चर की निर्भरताओं से मुक्त रहे।
- दो पैकेज एक-दूसरे को import करने लगे हैं, और आपको cycle तोड़नी है।
- आप एक क्षमता के कई कार्यान्वयन की अपेक्षा करते हैं: production, टेस्ट नक़लें, और वैकल्पिक विक्रेता।
- कार्यान्वयन build या लोड करने में भारी है (native drivers, बड़े SDKs), और आप चाहते हैं कि क्लाइंट उसके बिना compile और टेस्ट हो।
- आप एक लाइब्रेरी या फ़्रेमवर्क प्रकाशित कर रहे हैं और चाहते हैं कि तीसरे पक्ष आपके द्वारा परिभाषित contracts के कार्यान्वयन दें।

## कब उपयोग न करें

- क्लाइंट और कार्यान्वयन एक ही पैकेज में रहते हैं और हमेशा एक साथ बदलते हैं। अपने एकमात्र कार्यान्वयन से केवल एक फ़ाइल से अलग किया गया एक इंटरफ़ेस औपचारिकता जोड़ता है और कोई decoupling नहीं।
- निर्भरता पहले से सही दिशा में इशारा करती है: एक स्थिर, सामान्य-उद्देश्य लाइब्रेरी (एक तिथि लाइब्रेरी, एक JSON parser) को कॉल करने वाले एप्लिकेशन कोड को अपने इंटरफ़ेस की ज़रूरत नहीं।
- एक कार्यान्वयन है, कोई टेस्टिंग दर्द नहीं, और कोई यथार्थवादी दूसरा कार्यान्वयन नहीं। उनमें से एक के दिखने तक प्रतीक्षा करें; यह [आपको इसकी ज़रूरत नहीं पड़ेगी](../आपको-इसकी-ज़रूरत-नहीं-पड़ेगी/) है।
- “इंटरफ़ेस” बस एक विक्रेता SDK की मेथड-दर-मेथड नक़ल होगा। वह बस coupling खिसकाता है; contract को क्लाइंट के शब्दों में परिभाषित करें, या पहले विक्रेता को एक [गेटवे](../गेटवे/) में लपेटें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| निर्भरताएँ स्थिर कोड की ओर इशारा करती हैं; क्लाइंट अकेले build और टेस्ट होता है | नाम देने और बनाए रखने को एक और टाइप, और अक्सर एक और पैकेज |
| पैकेज cycles तोड़ता है | ठोस क्लास को फिर भी कहीं चुना जाना होगा, जिसके लिए wiring कोड या एक container चाहिए |
| कई कार्यान्वयन, टेस्ट नक़लों सहित, एक contract को संतुष्ट कर सकते हैं | कॉलर से चलने वाले कोड तक नेविगेट करने में एक अतिरिक्त क़दम लगता है |
| contract क्लाइंट की शब्दावली में है, विक्रेता की नहीं | बहुत जल्दी डिज़ाइन किया इंटरफ़ेस पहले कार्यान्वयन में फ़िट होता है और किसी और में नहीं |
| कार्यान्वयन पैकेज बदले या चुनिंदा रूप से लोड किए जा सकते हैं | पैकेज सीमाएँ लागू करनी होंगी, वरना कोई कार्यान्वयन को सीधे import करेगा |

केंद्रीय तनाव decoupling और प्रत्यक्षता के बीच है। हर पृथक इंटरफ़ेस एक अतिरिक्त abstraction और एक assembly क़दम की लागत पर क्लाइंट के लिए स्वतंत्रता ख़रीदता है। लाभ बड़ा है जब क्लाइंट मूल्यवान और स्थिर हो और कार्यान्वयन अस्थिर या भारी, जो लगभग हर डोमेन-से-इन्फ़्रास्ट्रक्चर कॉल का वर्णन करता है। यह शून्य के क़रीब है जब दोनों पक्ष छोटे हों और एक साथ बदलें। पूछें कि आप तीर को किस ओर इशारा करते देखना चाहते हैं, और इंटरफ़ेस केवल वहाँ लाएँ जहाँ वर्तमान तीर ग़लत दिशा में इशारा करता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **क्लाइंट को contract का मालिक होने दें।** मेथड को क्लाइंट के शब्दों में नाम दें (`deliver(invoice)`), प्रदाता के नहीं (`postMessage(payload)`)। यह विक्रेता बदलने पर इंटरफ़ेस को स्थिर रखता है।
- **चुनें कि इंटरफ़ेस कहाँ रहता है।** क्लाइंट पैकेज में डिफ़ॉल्ट है। इसे एक अलग, छोटे contracts पैकेज में ले जाएँ जब कई असंबंधित क्लाइंट इसे उपयोग करें या जब कार्यान्वयन को पूरे क्लाइंट पर निर्भर नहीं होना चाहिए।
- **केवल-टाइप imports उपयोग करें।** TypeScript में, `import type` गारंटी देता है कि कार्यान्वयन पैकेज को क्लाइंट पैकेज की केवल इंटरफ़ेस के लिए compile time पर ज़रूरत है, जो bundles को छोटा रखता है और load-order के आश्चर्यों से बचाता है।
- **सीमा लागू करें।** एक lint नियम (उदाहरण के लिए, eslint-plugin-import से `import/no-restricted-paths`) या CI में एक निर्भरता जाँचक किसी को कार्यान्वयन को वापस क्लाइंट में import करने से रोकता है।
- **assembly एक जगह रखें।** constructors के ज़रिए [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/), एक composition root में जुड़ा, सबसे सरल assembler है। एक [प्लगइन](../प्लगइन/) कार्यान्वयन चुनने के लिए कॉन्फ़िगरेशन पढ़ता है; एक [रजिस्ट्री](../रजिस्ट्री/) या [सर्विस लोकेटर](../सर्विस-लोकेटर/) क्लाइंट को उसे खोजने देता है, एक छिपी निर्भरता की लागत पर।
- **इंटरफ़ेस संकीर्ण रखें।** क्लाइंट को जिस क्षमता की ज़रूरत है उसके लिए एक इंटरफ़ेस, न कि एक विक्रेता जो कुछ भी देता है उस सबके लिए एक इंटरफ़ेस। यह [इंटरफ़ेस पृथक्करण सिद्धांत](../इंटरफ़ेस-पृथक्करण-सिद्धांत/) है।
- **हर क्लास को अलग न करें।** एक ही पैकेज में दूसरे डोमेन ऑब्जेक्ट को कॉल करने वाले डोमेन ऑब्जेक्ट को किसी इंटरफ़ेस की ज़रूरत नहीं।

## ज्ञात उपयोग

- JDBC: `java.sql` इंटरफ़ेस (`Connection`, `Statement`, `ResultSet`) Java प्लेटफ़ॉर्म के साथ आते हैं, और हर डेटाबेस विक्रेता का driver उन्हें एक अलग artifact में लागू करता है। एप्लिकेशन केवल इंटरफ़ेस के विरुद्ध compile होते हैं।
- SLF4J: एप्लिकेशन और लाइब्रेरी कोड `slf4j-api` artifact पर निर्भर है, और logging कार्यान्वयन (Logback, Log4j, और अन्य) deployment के समय अलग से दिया जाता है।
- OpenTelemetry: विनिर्देश उन API पैकेजों को, जिन पर instrumented लाइब्रेरी निर्भर हैं, उन SDK पैकेजों से अलग करता है जिन्हें एप्लिकेशन वास्तव में telemetry एकत्र और export करने के लिए install करते हैं।
- Go का code review मार्गदर्शन अनुशंसा करता है कि इंटरफ़ेस सामान्यतः उस पैकेज के हों जो इंटरफ़ेस टाइप के मान उपयोग करता है, न कि उस पैकेज के जो उन्हें लागू करता है, जो एक भाषा परिपाटी के रूप में यही पैटर्न है।
- Hexagonal Architecture के ports एप्लिकेशन कोर के स्वामित्व वाले पृथक इंटरफ़ेस हैं, जिन्हें बाहरी पैकेजों में adapters लागू करते हैं।

## संबंधित पैटर्न

- [डिपेंडेंसी इनवर्ज़न सिद्धांत](../डिपेंडेंसी-इनवर्ज़न-सिद्धांत/): सिद्धांत; Separated Interface उसे लागू करने वाली पैकेजिंग तकनीक है।
- [प्लगइन](../प्लगइन/): एक पृथक इंटरफ़ेस का कार्यान्वयन कोड के बजाय startup पर कॉन्फ़िगरेशन से चुनता है।
- [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/): क्लाइंट को कार्यान्वयन सौंपने का सबसे आम तरीका।
- [हेक्सागोनल आर्किटेक्चर](../हेक्सागोनल-आर्किटेक्चर/): पृथक इंटरफ़ेस को एप्लिकेशन कोर के चारों ओर ports के रूप में व्यवस्थित रूप से लागू करता है।
- [गेटवे](../गेटवे/): एक पृथक इंटरफ़ेस के पीछे का कार्यान्वयन अक्सर एक बाहरी सिस्टम का gateway होता है।
- [सर्विस स्टब](../सर्विस-स्टब/): एक पृथक इंटरफ़ेस का एक टेस्ट कार्यान्वयन जो एक धीमी या अनुपलब्ध निर्भरता हटाता है।
- [रजिस्ट्री](../रजिस्ट्री/): क्लाइंट के लिए एक कार्यान्वयन को import किए बिना रन टाइम पर खोजने का एक तरीका।
- [अचक्रीय निर्भरता सिद्धांत](../अचक्रीय-निर्भरता-सिद्धांत/): पृथक इंटरफ़ेस पैकेज cycles तोड़ने का मानक टूल हैं।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। मूल कैटलॉग प्रविष्टि, “Separated Interface”। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Separated Interface”, martinfowler.com पर कैटलॉग सारांश। <https://martinfowler.com/eaaCatalog/separatedInterface.html>
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002। Dependency Inversion Principle और पैकेज सिद्धांत, Acyclic Dependencies Principle सहित।
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017। घटक सिद्धांत और निर्भरता नियम।
- Alistair Cockburn, “Hexagonal Architecture”। <https://alistair.cockburn.us/hexagonal-architecture>
- Martin Fowler, “Inversion of Control Containers and the Dependency Injection pattern”, martinfowler.com, 2004। चर्चा करता है कि इंटरफ़ेस के पीछे कार्यान्वयन कैसे जोड़े जाते हैं। <https://martinfowler.com/articles/injection.html>
- The Go Authors, “Go Code Review Comments”, खंड “Interfaces”। <https://go.dev/wiki/CodeReviewComments>
- SLF4J उपयोगकर्ता मैनुअल। <https://www.slf4j.org/manual.html>
- OpenTelemetry, “Overview” (विनिर्देश), API और SDK पृथक्करण का वर्णन करता है। <https://opentelemetry.io/docs/specs/otel/overview/>
- Wikipedia, “Dependency inversion principle”। <https://en.wikipedia.org/wiki/Dependency_inversion_principle>
