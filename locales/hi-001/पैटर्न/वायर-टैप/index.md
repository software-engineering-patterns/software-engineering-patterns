---
title: वायर टैप
slug: वायर-टैप
category: enterprise-integration
kind: pattern
summary: एक चैनल के हर संदेश को निरीक्षण के लिए एक दूसरे चैनल पर कॉपी करें, मूल प्राप्तकर्ता को मिलने वाली चीज़ बदले बिना।
aliases:
  - वायर टैप
  - संदेश टैप
  - Wire Tap
  - Tap
  - Message tap
tags:
  - messaging
  - system-management
  - monitoring
  - debugging
related:
  - डिटूर
  - मैसेज-स्टोर
  - रेसिपिएंट-लिस्ट
  - पॉइंट-टू-पॉइंट-चैनल
  - पब्लिश-सब्सक्राइब-चैनल
  - कंट्रोल-बस
  - मैसेज-हिस्ट्री
  - इंटरसेप्टर
---
# वायर टैप

## सारांश

एक Wire Tap एक संदेश चैनल पर बैठता है और प्राप्त हर संदेश को दो जगह भेजता है: मूल गंतव्य और एक द्वितीयक चैनल। मुख्य प्रवाह अपरिवर्तित जारी रहता है, जबकि कॉपी एक मॉनिटर, एक ऑडिट log, एक debugger, या एक analytics सिस्टम को जाती है। यह एक [network tap](https://en.wikipedia.org/wiki/Network_tap) का messaging समकक्ष है: आप ट्रैफ़िक का हिस्सा बने बिना उसे देख पाते हैं।

## अन्य नाम

टैप (tap) या संदेश टैप (message tap)। HTTP इन्फ्रास्ट्रक्चर में live requests को किसी अन्य सर्विस पर कॉपी करने का निकट संबंधित विचार traffic mirroring या shadowing कहलाता है।

## उद्देश्य

एक चैनल, विशेष रूप से एक point-to-point चैनल, पर बहने वाले संदेशों का निरीक्षण, रिकॉर्ड, या विश्लेषण करें, उन्हें उनके इच्छित प्राप्तकर्ता से दूर उपभोग किए बिना और प्रेषक या प्राप्तकर्ता को बदले बिना।

## समस्या

आपकी ऑर्डर सर्विस एक [पॉइंट-टू-पॉइंट चैनल](../पॉइंट-टू-पॉइंट-चैनल/) पर पूर्ति सर्विस को `OrderPlaced` दस्तावेज़ संदेश भेजती है। एक point-to-point चैनल गारंटी देता है कि ठीक एक उपभोक्ता को हर संदेश मिलता है, जो पूर्ति के लिए ठीक वही है जो आप चाहते हैं। अब तीन नई ज़रूरतें एक साथ आती हैं। अनुपालन चाहता है कि हर ऑर्डर एक ऑडिट भंडार में दर्ज हो। डेटा टीम analytics pipeline में ऑर्डर इवेंट चाहती है। और एक बग का पीछा करने वाला इंजीनियर एक घंटे के लिए कच्चे संदेश देखना चाहता है।

अगर उनमें से कोई भी बस queue से एक उपभोक्ता जोड़ता है, तो वे एक प्रतिस्पर्धी उपभोक्ता बन जाते हैं: हर संदेश या तो पूर्ति को जाता है या नए उपभोक्ता को, कभी दोनों को नहीं। आधे ऑर्डर ship होना बंद हो जाते हैं। ऑर्डर सर्विस को एक दूसरी कॉपी प्रकाशित करने के लिए बदलना काम करता है, लेकिन यह प्रेषक को हर नए पर्यवेक्षक से बाँधता है और महत्वपूर्ण पथ में एक दूसरा भेजना (अपने विफलता मोड के साथ) डालता है। पूर्ति को कॉपियाँ आगे भेजने के लिए बदलना एक असंबंधित ज़िम्मेदारी को एक ऐसी सर्विस में मिलाता है जिसे केवल ऑर्डर ship करने चाहिए।

आपको प्राप्तकर्ता से चुराए बिना और किसी भी छोर को छुए बिना चैनल से हर संदेश की एक कॉपी निकालने का एक तरीक़ा चाहिए।

## संदर्भ और प्रभावी कारक

- **point-to-point चैनल हर संदेश एक बार पहुँचाते हैं।** कोई भी अतिरिक्त उपभोक्ता संदेशों को देखने के बजाय उनके लिए प्रतिस्पर्धा करता है।
- **प्रेषकों और प्राप्तकर्ताओं को पर्यवेक्षकों से अनजान रहना चाहिए।** निगरानी की ज़रूरतें बिज़नेस कोड बदलावों से तेज़ी से आती-जाती हैं।
- **अवलोकन को मुख्य प्रवाह को नुक़सान नहीं पहुँचाना चाहिए।** एक धीमा या टूटा ऑडिट भंडार ऑर्डर पूर्ति में देरी या विफलता नहीं करना चाहिए।
- **कॉपियों की लागत है।** हर टैप किया संदेश कुछ ट्रैफ़िक और भंडारण दोगुना करता है, और संवेदनशील डेटा की कॉपियाँ उस डेटा को और फैलाती हैं।
- **क्रम और पूर्णता की अपेक्षाएँ भिन्न हैं।** debugging गिराव सह सकती है; अनुपालन ऑडिटिंग आमतौर पर नहीं।
- **टैप अक्सर अस्थायी होते हैं।** आप एक जाँच के लिए एक जोड़ना और बाद में उसे सुरक्षित रूप से हटाना चाहते हैं।

## समाधान

चैनल में एक छोटा घटक डालें जो हर आने वाला संदेश पढ़ता है और उसे अपरिवर्तित दो output चैनलों पर प्रकाशित करता है: प्राथमिक चैनल, जिससे मूल प्राप्तकर्ता अब उपभोग करता है, और एक द्वितीयक टैप चैनल। Hohpe और Woolf इसे ठीक दो outputs वाली एक निश्चित [रेसिपिएंट लिस्ट](../रेसिपिएंट-लिस्ट/) के रूप में वर्णित करते हैं।

टैप डालने के लिए आप एक चैनल जोड़ते हैं: प्रेषक मूल चैनल पर प्रकाशित करता रहता है, टैप उससे उपभोग करता है, और प्राप्तकर्ता को टैप के प्राथमिक output की ओर इंगित किया जाता है। क्योंकि सारा निरीक्षण लॉजिक टैप चैनल के पीछे रहता है, टैप स्वयं सामान्य है और किसी भी चैनल पर फिर से उपयोग किया जा सकता है।

प्रतिभागी हैं:

- **Input चैनल**: जहाँ प्रेषक प्रकाशित करता है, अपरिवर्तित।
- **Wire tap**: हर संदेश का उपभोग करता है और उसे दोनों outputs पर आगे भेजता है।
- **प्राथमिक output**: वह चैनल जिसे मूल प्राप्तकर्ता अब पढ़ता है।
- **टैप चैनल**: जहाँ कॉपियाँ जाती हैं; अक्सर एक [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/) ताकि कई पर्यवेक्षक एक टैप साझा कर सकें।
- **पर्यवेक्षक**: auditors, एक [मैसेज स्टोर](../मैसेज-स्टोर/), debuggers, analytics loaders।

अगर चैनल पहले से publish-subscribe है, तो आपको आमतौर पर टैप की बिल्कुल ज़रूरत नहीं: एक और सदस्य जोड़ें। Wire Tap उन चैनलों के लिए है जिनका अर्थ अन्यथा एक पर्यवेक्षक को प्राप्तकर्ता से प्रतिस्पर्धा कराएगा।

## संरचना

```mermaid
flowchart LR
    O[Order service] --> IN[(orders.placed)]
    IN --> W[Wire Tap]
    W --> MAIN[(orders.placed.primary)]
    MAIN --> F[Fulfillment service]
    W -. copy .-> TAP[(orders.placed.tap)]
    TAP --> A[Audit store]
    TAP --> D[Analytics loader]
    CB[Control Bus] -. enable / sample rate .-> W
```

ऑर्डर सर्विस पहले की तरह प्रकाशित करती है। टैप हर संदेश को पहले `orders.placed.primary` पर आगे भेजता है, फिर एक कॉपी `orders.placed.tap` पर भेजता है, दो सदस्यों वाला एक publish-subscribe चैनल। पूर्ति प्राथमिक चैनल से पढ़ती है और वही संदेश देखती है जो उसने हमेशा देखे। एक [कंट्रोल बस](../कंट्रोल-बस/) फिर से deploy किए बिना कॉपी चालू और बंद कर सकता है या एक sampling दर बदल सकता है।

## उदाहरण

यह TypeScript wire tap पहले प्राथमिक चैनल पर आगे भेजता है और कॉपी को best effort मानता है, ताकि एक टूटा पर्यवेक्षक ऑर्डर को रोक न सके। एक फ़िल्टर और sampling दर सीमित करते हैं कि क्या कॉपी होता है, और एक redaction फ़ंक्शन वह डेटा हटाता है जो पर्यवेक्षकों को नहीं देखना चाहिए।

```typescript
interface Message<T> {
  id: string;
  headers: Record<string, string>;
  body: T;
}

interface Channel<T> {
  send(message: Message<T>): Promise<void>;
}

interface OrderPlaced {
  orderId: string;
  customerId: string;
  email: string;
  lines: { sku: string; quantity: number; priceCents: number }[];
  totalCents: number;
}

interface WireTapOptions<T> {
  enabled: () => boolean;
  sampleRate: () => number; // 0..1
  include?: (message: Message<T>) => boolean;
  redact?: (body: T) => T;
  onTapFailure?: (error: unknown, message: Message<T>) => void;
}

export class WireTap<T> {
  private copied = 0;
  private tapFailures = 0;

  constructor(
    private readonly primary: Channel<T>,
    private readonly tap: Channel<T>,
    private readonly options: WireTapOptions<T>,
  ) {}

  async receive(message: Message<T>): Promise<void> {
    // The main flow comes first and its failure is the caller's failure.
    await this.primary.send(message);

    if (!this.shouldCopy(message)) return;
    const copy: Message<T> = {
      id: message.id,
      headers: { ...message.headers, "x-tapped-at": new Date().toISOString() },
      body: this.options.redact ? this.options.redact(structuredClone(message.body)) : structuredClone(message.body),
    };
    // Fire and forget: never let the observer slow down or fail the primary path.
    this.tap.send(copy).then(
      () => { this.copied++; },
      (error: unknown) => {
        this.tapFailures++;
        this.options.onTapFailure?.(error, message);
      },
    );
  }

  get stats(): { copied: number; tapFailures: number } {
    return { copied: this.copied, tapFailures: this.tapFailures };
  }

  private shouldCopy(message: Message<T>): boolean {
    if (!this.options.enabled()) return false;
    if (this.options.include && !this.options.include(message)) return false;
    return Math.random() < this.options.sampleRate();
  }
}
```

टैप को ऑर्डर प्रवाह में जोड़ना। टैप कॉन्फ़िगरेशन एक छोटे settings object में रहता है जिसे एक नियंत्रण एजेंट runtime पर बदल सकता है।

```typescript
declare const fulfillmentChannel: Channel<OrderPlaced>; // orders.placed.primary
declare const tapChannel: Channel<OrderPlaced>;         // orders.placed.tap (publish-subscribe)
declare function consume(queue: string, handler: (m: Message<OrderPlaced>) => Promise<void>): void;

const tapSettings = { enabled: true, sampleRate: 1.0 };

const orderTap = new WireTap<OrderPlaced>(fulfillmentChannel, tapChannel, {
  enabled: () => tapSettings.enabled,
  sampleRate: () => tapSettings.sampleRate,
  redact: (order) => ({ ...order, email: "redacted" }),
  onTapFailure: (error, message) =>
    console.warn(JSON.stringify({ event: "wire-tap-failed", id: message.id, error: String(error) })),
});

consume("orders.placed", (message) => orderTap.receive(message));
```

प्राथमिक भेजने की प्रतीक्षा की जाती है और टैप भेजने की नहीं। अगर प्राथमिक भेजना विफल होता है, तो त्रुटि फैलती है और broker संदेश फिर से पहुँचाता है, जो टैप चैनल पर एक डुप्लिकेट कॉपी बना सकता है, इसलिए पर्यवेक्षकों को भी idempotent होना चाहिए ([आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) देखें)। अगर टैप भेजना विफल होता है, तो ऑर्डर फिर भी ship होता है और विफलता गिनी और log की जाती है। अनुपालन ऑडिटिंग के लिए, जहाँ एक लापता कॉपी अस्वीकार्य है, आप इसके बजाय एक broker ट्रांज़ैक्शन के अंदर दोनों भेजने की प्रतीक्षा करेंगे और स्वीकार करेंगे कि एक ऑडिट रुकावट ऑर्डर रोकती है। वह चुनाव एक बिज़नेस निर्णय है, तकनीकी विवरण नहीं।

## कब उपयोग करें

- आपको एक [पॉइंट-टू-पॉइंट चैनल](../पॉइंट-टू-पॉइंट-चैनल/) पर ट्रैफ़िक को उसके उपभोक्ता से प्रतिस्पर्धा किए बिना देखना है।
- आप प्रेषकों या प्राप्तकर्ताओं को बदले बिना live ट्रैफ़िक से एक ऑडिट log, [मैसेज स्टोर](../मैसेज-स्टोर/), या analytics सिस्टम को डेटा देना चाहते हैं।
- आप एक production प्रवाह debug कर रहे हैं और कुछ देर के लिए वास्तविक संदेश देखने हैं।
- आप एक नए उपभोक्ता वर्ज़न को live ट्रैफ़िक के विरुद्ध कॉपियाँ देकर टेस्ट करना चाहते हैं, उसके outputs फेंके जाते हुए।
- कई पर्यवेक्षकों को एक ही कॉपी चाहिए; एक publish-subscribe चैनल को डेटा देने वाला एक टैप उन सभी की सेवा करता है।

## कब उपयोग न करें

- चैनल पहले से एक [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/) है या consumer groups वाले Kafka topic जैसा एक log है। एक सदस्य या एक नया consumer group जोड़ें; एक टैप बेकार में एक hop जोड़ता है।
- आपको संदेश बदलने, रोकने, या फिर से route करने हैं। एक टैप केवल कॉपी करता है। एक [डिटूर](../डिटूर/) उपयोग करें, जो संदेशों को अतिरिक्त प्रसंस्करण चरणों से भेज सकता है।
- आपको जानना है कि एक संदेश किन घटकों से गुज़रा। एक टैप प्रवाह में एक बिंदु दिखाता है; [मैसेज हिस्ट्री](../मैसेज-हिस्ट्री/) या [डिस्ट्रिब्यूटेड ट्रेसिंग](../डिस्ट्रिब्यूटेड-ट्रेसिंग/) पूरा पथ दर्ज करता है।
- संदेशों में ऐसा डेटा है जिसे एक नियंत्रित सीमा नहीं छोड़नी चाहिए, और आप उसे विश्वसनीय रूप से redact नहीं कर सकते।
- latency बजट इतने तंग हैं कि मुख्य पथ पर एक अतिरिक्त hop भी अस्वीकार्य है। इसके बजाय broker-स्तर mirroring या tracing सुविधाएँ उपयोग करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| पर्यवेक्षक प्राप्तकर्ता से चुराए बिना हर संदेश देखते हैं | मुख्य पथ में एक hop और एक चैनल जोड़ता है |
| प्रेषक और प्राप्तकर्ता को कोई बदलाव नहीं चाहिए | कॉपियाँ संवेदनशील डेटा को अधिक जगहों पर फैलाती हैं |
| सामान्य और किसी भी चैनल पर फिर से उपयोग योग्य | टैप किए चैनलों के लिए ट्रैफ़िक दोगुना करता है, जो throughput और भंडारण ख़र्च करता है |
| जोड़ना और हटाना आसान, विशेष रूप से Control Bus नियंत्रण के तहत | best-effort टैप चुपचाप संदेश चूक सकते हैं; विश्वसनीय टैप मुख्य प्रवाह को पर्यवेक्षकों से बाँधते हैं |
| ऑडिट, analytics, और message stores के लिए स्वाभाविक feed | टैप डालने का मतलब प्राप्तकर्ता को फिर से इंगित करना है, जो एक deployment बदलाव है |

केंद्रीय तनाव अलगाव और पूर्णता के बीच है। एक टैप जो कभी मुख्य प्रवाह को नहीं रोकता (भेजो और भूल जाओ, जैसा उदाहरण में) पूर्ति को एक धीमे auditor से बचाता है, लेकिन यह कॉपियाँ गिरा सकता है। एक टैप जो हर कॉपी की गारंटी देता है (दोनों को एक ट्रांज़ैक्शन में भेजते हुए) auditors को एक पूर्ण रिकॉर्ड देता है, लेकिन अब एक ऑडिट रुकावट ऑर्डर रोकती है। प्रति टैप तय करें कि कौन सा पक्ष अधिक मायने रखता है, उस निर्णय को लिखें, और उसे मापें: बनी कॉपियाँ और विफल कॉपियाँ गिनें, और जब वे अलग हों तो alert करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **पहले प्राथमिक को आगे भेजें।** टैप से पहले प्राथमिक चैनल पर भेजें, ताकि एक विफल टैप मुख्य संदेश में देरी या रोक न कर सके।
- **कॉपी करें, साझा न करें।** टैप को सौंपने से पहले संदेश का clone बनाएँ ताकि एक पर्यवेक्षक वह न बदल सके जो प्राप्तकर्ता देखता है, विशेष रूप से in-process कार्यान्वयनों में।
- **टैप पर redact करें।** व्यक्तिगत और भुगतान डेटा को उन पर्यवेक्षकों तक पहुँचने से पहले हटाएँ या छिपाएँ जिन्हें उसकी ज़रूरत नहीं।
- **कॉपियों को चिह्नित करें।** `x-tapped-at` जैसा एक header पर्यवेक्षकों को कॉपियों को मूल मानने से रोकता है और मदद करता है अगर एक कॉपी कभी ग़लती से मुख्य प्रवाह में वापस route हो जाए।
- **मात्रा अधिक होने पर sample करें।** एक debugging टैप को शायद ही हर संदेश चाहिए; runtime पर नियंत्रित एक sampling दर लागत को सीमित रखती है।
- **टैप डालना एक topology बदलाव है।** इसकी योजना एक की तरह बनाएँ: पहले टैप और प्राथमिक चैनल deploy करें, फिर प्राप्तकर्ता को नए चैनल पर switch करें, फिर सत्यापित करें कि पुराने पथ पर कोई संदेश नहीं बचा।

## ज्ञात उपयोग

- अपाचे कैमल का Wire Tap EIP exchange की एक कॉपी एक अलग thread पर एक टैप endpoint को भेजता है, ताकि मूल route रुके नहीं।
- स्प्रिंग इंटीग्रेशन एक `WireTap` चैनल interceptor देता है, जिसमें सशर्त और वैश्विक wire taps शामिल हैं जो नाम पैटर्न से कई चैनलों पर लागू होते हैं।
- रैबिटएमक्यू का Firehose tracer एक virtual host से गुज़रने वाले हर संदेश की एक कॉपी एक समर्पित exchange पर प्रकाशित करता है।
- एनवॉय का tap फ़िल्टर और इस्टियो का traffic mirroring HTTP ट्रैफ़िक को किसी अन्य गंतव्य पर कॉपी करते हैं, पैटर्न का request-response समरूप।
- नेटवर्क इंजीनियर packet स्तर पर उसी उद्देश्य के लिए hardware [port mirroring](https://en.wikipedia.org/wiki/Port_mirroring) और network taps उपयोग करते हैं।

## संबंधित पैटर्न

- [डिटूर](../डिटूर/): संदेशों को उन अतिरिक्त चरणों से फिर से route करता है जो उन्हें बदल या रोक सकते हैं; एक Wire Tap केवल कॉपी करता है।
- [रेसिपिएंट लिस्ट](../रेसिपिएंट-लिस्ट/): सामान्य पैटर्न; एक Wire Tap दो outputs वाली एक निश्चित recipient list है।
- [मैसेज स्टोर](../मैसेज-स्टोर/): एक टैप का सबसे आम उपभोक्ता, बाद के विश्लेषण के लिए संदेश रखते हुए।
- [पॉइंट-टू-पॉइंट चैनल](../पॉइंट-टू-पॉइंट-चैनल/): वह चैनल टाइप जो एक टैप को आवश्यक बनाता है।
- [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/): अवलोकन के लिए एक टैप को अनावश्यक बनाता है, और अक्सर स्वयं टैप चैनल के रूप में उपयोग होता है।
- [कंट्रोल बस](../कंट्रोल-बस/): runtime पर टैप चालू और बंद करता है और sampling समायोजित करता है।
- [मैसेज हिस्ट्री](../मैसेज-हिस्ट्री/): एक संदेश का पथ दर्ज करता है, जबकि एक टैप एक बिंदु पर ट्रैफ़िक दिखाता है।
- [इंटरसेप्टर](../इंटरसेप्टर/): वह in-process तंत्र जिसे कई फ़्रेमवर्क एक चैनल पर टैप लागू करने के लिए उपयोग करते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। अध्याय 11, “System Management”, Wire Tap का परिचय देता है। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe और Bobby Woolf, “Wire Tap”, enterpriseintegrationpatterns.com। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/WireTap.html>
- Apache Camel दस्तावेज़ीकरण, “Wire Tap”। <https://camel.apache.org/components/latest/eips/wireTap-eip.html>
- Spring Integration संदर्भ दस्तावेज़ीकरण, “Configuring Message Channels”, Wire Tap अनुभाग सहित। <https://docs.spring.io/spring-integration/reference/channel/configuration.html>
- RabbitMQ दस्तावेज़ीकरण, “Firehose Tracer”। <https://www.rabbitmq.com/docs/firehose>
- Istio दस्तावेज़ीकरण, “Mirroring”। <https://istio.io/latest/docs/tasks/traffic-management/mirroring/>
- Envoy दस्तावेज़ीकरण, “Tap” HTTP फ़िल्टर। <https://www.envoyproxy.io/docs/envoy/latest/configuration/http/http_filters/tap_filter>
- Wikipedia, “Network tap”। <https://en.wikipedia.org/wiki/Network_tap>
