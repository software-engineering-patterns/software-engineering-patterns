---
title: टेस्ट मैसेज
slug: टेस्ट-मैसेज
category: enterprise-integration
kind: pattern
summary: ज्ञात अपेक्षित परिणामों वाले विशेष रूप से चिह्नित संदेशों को एक live संदेश प्रवाह में डालें, फिर परिणामों को अलग करके जाँचें ताकि साबित हो कि एक घटक अभी भी सही ढंग से संसाधित कर रहा है।
aliases:
  - टेस्ट मैसेज
  - परीक्षण संदेश
  - Test Message
  - Probe Message
  - Heartbeat Message
tags:
  - messaging
  - system-management
  - monitoring
  - testing
related:
  - सिंथेटिक-मॉनिटरिंग
  - हेल्थ-एंडपॉइंट-मॉनिटरिंग
  - स्मोक-टेस्ट
  - कंटेंट-आधारित-राउटर
  - कंट्रोल-बस
  - चैनल-पर्जर
  - मैसेज-फ़िल्टर
  - रिटर्न-एड्रेस
---
# टेस्ट मैसेज

## सारांश

एक test message वह संदेश है जिसे आप जानबूझकर एक चलते integration में भेजते हैं, आपके चुने input और एक ऐसे उत्तर के साथ जो आप पहले से जानते हैं। यह किसी और संदेश की तरह घटक से गुज़रता है, चिह्नित होता है ताकि उसे वास्तविक ट्रैफ़िक से अलग बताया जा सके, और output stream से निकालकर अपेक्षित परिणाम से तुलना की जाती है। अगर उत्तर ग़लत है या कभी नहीं आता, तो आप जानते हैं कि घटक टूटा है भले ही वह अभी भी जीवित दिखे।

## अन्य नाम

जाँच संदेश (Probe Message)। कुछ टीमें Heartbeat Message कहती हैं, हालाँकि एक सच्चा heartbeat केवल जीवितता साबित करता है, जबकि एक test message परिणाम जाँचता है।

## उद्देश्य

ऐसे घटकों का पता लगाएँ जो चल रहे हैं लेकिन ग़लत परिणाम दे रहे हैं, ज्ञात inputs के साथ उनके वास्तविक प्रसंस्करण पथ का अभ्यास करके और outputs सत्यापित करके, लगातार और production में।

## समस्या

एक ऑनलाइन खुदरा विक्रेता पर विचार करें जिसके ऑर्डर प्रवाह में एक कर गणना घटक शामिल है। ऑर्डर `orders.priced` पर आते हैं, कर घटक उनका उपभोग करता है, एक बाहरी कर-दर प्रदाता को कॉल करता है, कर पंक्तियाँ जोड़ता है, और `orders.taxed` पर प्रकाशित करता है। निगरानी दिखाती है कि प्रक्रिया चालू है, CPU सामान्य है, queue गहराई शून्य के पास है, और health endpoint `200 OK` लौटाता है।

फिर वित्त ध्यान देता है कि पिछले नौ घंटों से, Colorado को ship हुए हर ऑर्डर पर शून्य कर लगा। प्रदाता ने एक राज्य के लिए अपना response फ़ॉर्मेट बदल दिया था, और घटक ने चुपचाप अज्ञात फ़ील्ड को “कोई कर नहीं” माना। कोई exception नहीं, कोई crash नहीं, कोई backlog नहीं। हर परिचालन संकेत ने कहा कि सिस्टम स्वस्थ था।

जीवितता जाँचें इस प्रकार की विफलता नहीं पकड़ सकतीं। एक प्रक्रिया जीवित, जुड़ी, अपनी queue ख़ाली करती, और ग़लत हो सकती है। आप घटक के अंदर assertions जोड़ सकते थे, लेकिन आप पहले से नहीं जानते कि ग़लत कैसा दिखता है, और घटक के पास अपने output का न्याय करने की जानकारी नहीं हो सकती। आपको एक बाहरी पर्यवेक्षक चाहिए जो घटक से एक ज्ञात उत्तर वाला प्रश्न पूछे और reply जाँचे।

## संदर्भ और प्रभावी कारक

- **स्वास्थ्य जीवितता से अधिक है।** “क्या प्रक्रिया चल रही है?” और “क्या यह सही परिणाम गणना करती है?” अलग प्रश्न हैं, और मायने रखने वाली विफलताएँ अक्सर उनका अलग उत्तर देती हैं।
- **वास्तविक पथ का अभ्यास होना चाहिए।** एक staging परिवेश में घटक की एक कॉपी टेस्ट करना साबित नहीं करता कि production इंस्टेंस, अपने वास्तविक कॉन्फ़िगरेशन और वास्तविक निर्भरताओं के साथ, सही है।
- **टेस्ट ट्रैफ़िक लीक नहीं होना चाहिए।** गोदाम, invoice सिस्टम, या ग्राहक ईमेल सर्विस तक पहुँचने वाला एक टेस्ट ऑर्डर वास्तविक नुक़सान करता है।
- **चिह्नित करने को सहयोग चाहिए।** टेस्ट संदेशों को वास्तविक से अलग करना एक header के साथ आसान है और कठिन अगर आपको चिह्न को बिज़नेस फ़ील्ड के अंदर encode करना पड़े।
- **अपेक्षित परिणाम स्थिर होने चाहिए।** अगर सही उत्तर हर सप्ताह बदलता है (कर दरें, क़ीमतें, विनिमय दरें), तो सत्यापनकर्ता को जानना होगा, वरना वह झूठे alarms उठाता है।
- **आवृत्ति पैसे ख़र्च करती है।** अधिक test messages समस्याओं का तेज़ी से पता लगाते हैं लेकिन भार, संभवतः तृतीय-पक्ष सर्विस को शुल्क, और बिज़नेस रिपोर्टों में शोर जोड़ते हैं।

## समाधान

Hohpe और Woolf चार सहयोगी भाग वर्णित करते हैं:

- **टेस्ट डेटा जनरेटर।** टेस्ट inputs बनाता है। वे निश्चित, एक फ़ाइल से पढ़े, या generated हो सकते हैं, जब तक हर एक के लिए अपेक्षित परिणाम ज्ञात हो।
- **Test message injector।** टेस्ट संदेशों को घटक की नियमित stream में डालता है और उन्हें टैग करता है, आदर्श रूप से `x-test-message: true` जैसे एक header के साथ, ताकि उन्हें बाद में पहचाना जा सके। अगर आप headers नहीं जोड़ सकते, तो आप एक आरक्षित बिज़नेस मान (एक विशेष ग्राहक ID) उपयोग कर सकते हैं, लेकिन वह एक बिज़नेस फ़ील्ड पर अधिभार डालता है और अंतिम उपाय होना चाहिए।
- **Test message separator।** घटक की output stream से टेस्ट परिणाम निकालता है, आमतौर पर एक [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/) के साथ, और उन्हें एक टेस्ट output चैनल पर भेजता है ताकि वे कभी वास्तविक उपभोक्ताओं तक न पहुँचें। अगर घटक एक [रिटर्न एड्रेस](../रिटर्न-एड्रेस/) सपोर्ट करता है, तो injector सीधे टेस्ट output चैनल का नाम दे सकता है और separator छोड़ सकता है।
- **टेस्ट डेटा सत्यापनकर्ता।** हर परिणाम की अपेक्षित परिणाम से तुलना करता है, बेमेल और लापता replies को चिह्नित करता है, और [कंट्रोल बस](../कंट्रोल-बस/) या आपके alerting सिस्टम के ज़रिए रिपोर्ट करता है।

टेस्ट किया जा रहा घटक नहीं जानता कि उसे टेस्ट किया जा रहा है, जो मुद्दा है: टेस्ट production व्यवहार साबित करता है, न कि एक टेस्ट मोड।

यह [सिंथेटिक मॉनिटरिंग](../सिंथेटिक-मॉनिटरिंग/) से भिन्न है, जो सिस्टम के बाहर से एक उपयोगकर्ता का अनुकरण करता है, आमतौर पर सार्वजनिक HTTP endpoints के ज़रिए, यह जाँचने के लिए कि एक उपयोगकर्ता यात्रा शुरू से अंत तक काम करती है। एक test message integration के अंदर से एक messaging घटक को लक्षित करता है, और एक विशिष्ट गणना जाँचता है। यह [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/) से भी भिन्न है, जहाँ एक घटक स्वयं पर रिपोर्ट करता है, और एक [स्मोक टेस्ट](../स्मोक-टेस्ट/) से, जो लगातार के बजाय एक deployment के बाद एक बार चलता है।

## संरचना

```mermaid
flowchart LR
    Gen[Test data generator] --> Inj[Test message injector]
    App[Order pricing] --> Inj
    Inj --> In[(orders.priced)]
    In --> Tax[Tax component]
    Tax --> Out[(orders.taxed raw)]
    Out --> Sep{Test message separator}
    Sep -->|real| Down[Fulfillment]
    Sep -->|test| TOut[(tests.tax.results)]
    TOut --> Ver[Test data verifier]
    Gen -. expected results .-> Ver
    Ver --> Alert[Alerts via control bus]
```

वास्तविक ऑर्डर और टेस्ट ऑर्डर एक ही input चैनल और एक ही घटक साझा करते हैं। separator output को टेस्ट टैग से विभाजित करता है। सत्यापनकर्ता टेस्ट परिणाम और जनरेटर से अपेक्षित परिणाम प्राप्त करता है, और बेमेल के लिए या कभी वापस न आए test messages के लिए एक alert उठाता है।

## उदाहरण

कर घटक अपरिवर्तित है। जनरेटर, injector, separator, और सत्यापनकर्ता application-पक्ष कोड हैं जिनका मालिक संचालन है।

```typescript
export interface OrderMessage {
  messageId: string;
  headers: Record<string, string>;
  body: {
    orderId: string;
    shipToState: string;
    lines: { sku: string; amountCents: number }[];
    taxCents?: number;
  };
}

export interface Broker {
  send(channel: string, message: OrderMessage): Promise<void>;
  subscribe(channel: string, handler: (message: OrderMessage) => Promise<void>): void;
}

export const TEST_HEADER = "x-test-message";

interface TestCase {
  name: string;
  shipToState: string;
  lines: { sku: string; amountCents: number }[];
  expectedTaxCents: number;
}

// Kept in version control and reviewed when tax rates change.
const TAX_TEST_CASES: TestCase[] = [
  { name: "colorado-basic", shipToState: "CO", lines: [{ sku: "TEST-BOOK", amountCents: 10_000 }], expectedTaxCents: 290 },
  { name: "oregon-no-sales-tax", shipToState: "OR", lines: [{ sku: "TEST-BOOK", amountCents: 10_000 }], expectedTaxCents: 0 },
  { name: "texas-two-lines", shipToState: "TX", lines: [
    { sku: "TEST-LAMP", amountCents: 4_000 },
    { sku: "TEST-BULB", amountCents: 1_000 },
  ], expectedTaxCents: 313 },
];
```

injector और सत्यापनकर्ता बकाया टेस्ट की एक तालिका साझा करते हैं ताकि सत्यापनकर्ता ग़लत उत्तर और लापता दोनों रिपोर्ट कर सके।

```typescript
export interface TestReporter {
  passed(testName: string, latencyMs: number): void;
  failed(testName: string, reason: string): void;
}

export class TaxTestMessageMonitor {
  private readonly outstanding = new Map<string, { testCase: TestCase; sentAt: number }>();

  constructor(
    private readonly broker: Broker,
    private readonly reporter: TestReporter,
    private readonly timeoutMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  // Injector: tag the message and remember what we expect.
  async injectAll(): Promise<void> {
    for (const testCase of TAX_TEST_CASES) {
      const orderId = `test-${testCase.name}-${crypto.randomUUID()}`;
      this.outstanding.set(orderId, { testCase, sentAt: this.now() });
      await this.broker.send("orders.priced", {
        messageId: crypto.randomUUID(),
        headers: { [TEST_HEADER]: "true", "x-test-case": testCase.name },
        body: { orderId, shipToState: testCase.shipToState, lines: testCase.lines },
      });
    }
  }

  // Verifier: called for each message on the test output channel.
  async verify(result: OrderMessage): Promise<void> {
    const entry = this.outstanding.get(result.body.orderId);
    if (!entry) return; // a result from an earlier run that already timed out
    this.outstanding.delete(result.body.orderId);

    const { testCase, sentAt } = entry;
    if (result.body.taxCents === testCase.expectedTaxCents) {
      this.reporter.passed(testCase.name, this.now() - sentAt);
    } else {
      this.reporter.failed(
        testCase.name,
        `expected tax ${testCase.expectedTaxCents}, got ${result.body.taxCents ?? "none"}`,
      );
    }
  }

  // Missing results are failures too.
  sweepTimeouts(): void {
    for (const [orderId, { testCase, sentAt }] of this.outstanding) {
      if (this.now() - sentAt > this.timeoutMs) {
        this.outstanding.delete(orderId);
        this.reporter.failed(testCase.name, `no result within ${this.timeoutMs} ms`);
      }
    }
  }
}

// Separator: a content-based router on the component's output.
export function startSeparator(broker: Broker): void {
  broker.subscribe("orders.taxed.raw", async (message) => {
    const target = message.headers[TEST_HEADER] === "true" ? "tests.tax.results" : "orders.taxed";
    await broker.send(target, message);
  });
}
```

उपयोग हर पाँच मिनट में जाँच चलाता है और विफलता पर alert करता है।

```typescript
declare const broker: Broker;
declare function pageOnCall(summary: string): void;

const monitor = new TaxTestMessageMonitor(
  broker,
  {
    passed: (name, ms) => console.info(`tax probe ${name} ok in ${ms} ms`),
    failed: (name, reason) => pageOnCall(`Tax component probe ${name} failed: ${reason}`),
  },
  60_000,
);

startSeparator(broker);
broker.subscribe("tests.tax.results", (message) => monitor.verify(message));

setInterval(() => {
  monitor.sweepTimeouts();
  void monitor.injectAll();
}, 5 * 60_000);
```

इसके रहते, समस्या अनुभाग की Colorado विफलता ने वित्त द्वारा नौ घंटे बाद पाए जाने के बजाय मिनटों के भीतर किसी को page किया होता। टेस्ट SKUs `TEST-` से शुरू होते हैं, जो downstream सिस्टम को रक्षा की एक दूसरी पंक्ति देता है अगर एक test message कभी separator से फिसल जाए।

## कब उपयोग करें

- एक घटक चालू, जुड़ा, और तेज़ रहते हुए ग़लत output देकर विफल हो सकता है।
- घटक बाहरी सर्विस या संदर्भ डेटा पर निर्भर है जिनका व्यवहार आपके नीचे बदल सकता है, जैसे दर तालिकाएँ या साझेदार APIs।
- आपको विशेष रूप से production इंस्टेंस में विश्वास चाहिए, उसके कॉन्फ़िगरेशन और credentials सहित।
- वास्तविक ट्रैफ़िक विरल है, इसलिए अगर आप एक वास्तविक संदेश की प्रतीक्षा करें तो एक विफलता घंटों तक अनदेखी रह सकती है।
- आप एक service-level objective के विरुद्ध रिपोर्ट करने के लिए शुद्धता का एक वस्तुनिष्ठ, निरंतर माप चाहते हैं।

## कब उपयोग न करें

- आप टेस्ट परिणामों को वास्तविक उपभोक्ताओं से विश्वसनीय रूप से दूर नहीं रख सकते। ship होने वाला एक टेस्ट ऑर्डर बिना टेस्ट से बुरा है।
- घटक के ऐसे साइड इफ़ेक्ट हैं जिन्हें दबाया या उलटा नहीं जा सकता, जैसे एक कार्ड चार्ज करना या एक नियामक रिपोर्ट दाख़िल करना, और टेस्ट डेटा के लिए कोई sandbox मोड नहीं।
- अपेक्षित परिणाम पहले से ज्ञात नहीं हो सकते, या इतनी बार बदलते हैं कि सत्यापनकर्ता ज़्यादातर अपना बासीपन रिपोर्ट करेगा।
- एक जीवितता संकेत पर्याप्त है, उदाहरण के लिए एक stateless relay जिसका एकमात्र विफलता मोड “बंद” है।
- हर जाँच की एक वास्तविक लागत है, जैसे एक भुगतान वाली तृतीय-पक्ष कॉल, और जोखिम उसे उचित नहीं ठहराता। कम बार जाँचें या एक सस्ती जाँच उपयोग करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| health checks द्वारा चूकी गई मौन शुद्धता विफलताओं का पता लगाता है | अलगाव विफल होने पर टेस्ट ट्रैफ़िक बिज़नेस सिस्टम में लीक हो सकता है |
| वास्तविक production पथ और निर्भरताओं का अभ्यास करता है | बिज़नेस नियम बदलावों को ट्रैक करने वाले बनाए रखे अपेक्षित परिणाम चाहिए |
| टेस्ट किए जा रहे घटक को बदले बिना काम करता है | भार और संभवतः तृतीय-पक्ष लागत जोड़ता है |
| एक साइड इफ़ेक्ट के रूप में latency डेटा देता है | जब तक रिपोर्ट टेस्ट डेटा बाहर न करें, बिज़नेस metrics को प्रदूषित करता है |
| पहचान समय जाँच आवृत्ति से सीमित है, वास्तविक ट्रैफ़िक से नहीं | एक header या चिह्न चाहिए जो घटक के प्रसंस्करण से बचे |

केंद्रीय तनाव यथार्थवाद और सुरक्षा के बीच है। एक test message जितना अधिक वास्तविक ट्रैफ़िक जैसा दिखता है, उतना अधिक साबित करता है, और उतनी अधिक संभावना है कि वह downstream कहीं वास्तविक प्रभाव पैदा करे। separator को घटक के जितना क़रीब हो सके धकेलें, एक बिज़नेस फ़ील्ड के बजाय एक header उपयोग करें, स्पष्ट रूप से नक़ली डेटा (आरक्षित SKUs, टेस्ट ग्राहक खाते) उपयोग करें, और एक बिज़नेस सिस्टम में देखे गए किसी भी test message को एक production घटना मानें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **सुनिश्चित करें कि टैग बचे।** कई घटक input संशोधित करने के बजाय एक नया output संदेश बनाते हैं। पुष्टि करें कि वे headers कॉपी करते हैं, या एक ऐसे फ़ील्ड से टैग करें जिसे वे पास करते हैं।
- **अपेक्षित परिणामों का वर्ज़न रखें।** टेस्ट केस उन नियमों के बगल में version control में रखें जिन्हें वे जाँचते हैं, और उन्हें उसी बदलाव में अपडेट करें जो नियमों को अपडेट करता है।
- **रिपोर्टों से टेस्ट डेटा बाहर करें।** analytics, बिलिंग, और [मैसेज स्टोर](../मैसेज-स्टोर/) में टैग या आरक्षित पहचानकर्ताओं से फ़िल्टर करें।
- **विफलताओं के बाद साफ़ करें।** अगर separator विफल होता है, तो test messages ग़लत चैनल पर जमा हो सकते हैं। downstream पक्ष पर एक [चैनल पर्जर](../चैनल-पर्जर/) या एक [मैसेज फ़िल्टर](../मैसेज-फ़िल्टर/) उन्हें साफ़ या रोक सकता है।
- **चूकों को बेमेल से अलग रिपोर्ट करें।** “कोई reply नहीं” एक अटके या crash हुए घटक की ओर इशारा करता है; “ग़लत reply” लॉजिक या डेटा की ओर।
- **टेस्टर को टेस्ट करना।** एक staging run में जानबूझकर एक ग़लत अपेक्षित परिणाम डालें यह पुष्टि करने के लिए कि alert वास्तव में चलता है।

## ज्ञात उपयोग

- *Enterprise Integration Patterns* में, सिस्टम प्रबंधन केस स्टडी तृतीय-पक्ष credit bureau को आवधिक रूप से test messages भेजती है यह सत्यापित करने के लिए कि वह अभी भी सही ढंग से काम कर रहा है।
- अमेज़न CloudWatch Synthetics canaries endpoints और APIs की जाँच के लिए एक schedule पर scripts चलाते हैं; टीमें messaging जाँचें चलाने के लिए वही scheduling और alerting मॉडल उपयोग करती हैं, हालाँकि उत्पाद स्वयं HTTP endpoints को लक्षित करता है।

## संबंधित पैटर्न

- [सिंथेटिक मॉनिटरिंग](../सिंथेटिक-मॉनिटरिंग/): बाहर-से-अंदर, उपयोगकर्ता-यात्रा समकक्ष; test messages अंदर से अलग messaging घटकों की जाँच करते हैं।
- [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/): स्व-रिपोर्ट किया स्वास्थ्य, जीवितता के लिए अच्छा लेकिन ग़लत उत्तरों के लिए अंधा।
- [स्मोक टेस्ट](../स्मोक-टेस्ट/): deployment के बाद एक बार की जाँच, जबकि test messages लगातार चलते हैं।
- [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/): test message separator का सामान्य कार्यान्वयन।
- [कंट्रोल बस](../कंट्रोल-बस/): जहाँ सत्यापनकर्ता परिणाम और alerts रिपोर्ट होते हैं।
- [रिटर्न एड्रेस](../रिटर्न-एड्रेस/): injector को टेस्ट replies को सीधे सत्यापनकर्ता तक route करने देता है।
- [चैनल पर्जर](../चैनल-पर्जर/): भटके test messages साफ़ करता है।
- [मैसेज फ़िल्टर](../मैसेज-फ़िल्टर/): एक रक्षक जो संवेदनशील उपभोक्ताओं से पहले test messages गिराता है।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe और Bobby Woolf, “Test Message”, enterpriseintegrationpatterns.com। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/TestMessage.html>
- Gregor Hohpe और Bobby Woolf, “Loan Broker System Management”, enterpriseintegrationpatterns.com। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/SystemManagementExample.html>
- Microsoft, “Health Endpoint Monitoring pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/health-endpoint-monitoring>
- Amazon Web Services, “Synthetic monitoring (canaries)”, Amazon CloudWatch User Guide। <https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/CloudWatch_Synthetics_Canaries.html>
- Betsy Beyer, Chris Jones, Jennifer Petoff, और Niall Richard Murphy (संपादक), *Site Reliability Engineering*, O'Reilly, 2016, अध्याय 6, “Monitoring Distributed Systems”। <https://sre.google/sre-book/monitoring-distributed-systems/>
- Ham Vocke, “The Practical Test Pyramid”, martinfowler.com, 2018। <https://martinfowler.com/articles/practical-test-pyramid.html>
- Wikipedia, “Synthetic monitoring”। <https://en.wikipedia.org/wiki/Synthetic_monitoring>
