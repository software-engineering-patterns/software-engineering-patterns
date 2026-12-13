---
title: मैसेज एक्सपायरेशन
slug: मैसेज-एक्सपायरेशन
category: enterprise-integration
kind: pattern
summary: एक संदेश पर वह समय लगाएँ जिसके बाद वह उपयोगी नहीं रहता, ताकि messaging सिस्टम या प्राप्तकर्ता बासी डेटा पर कार्य करने के बजाय उसे फेंक दे।
aliases:
  - मैसेज एक्सपिरेशन
  - संदेश समाप्ति
  - Message Expiration
  - Message Time-to-Live
  - Message TTL
tags:
  - messaging
  - integration
  - freshness
  - time-to-live
related:
  - डेड-लेटर-चैनल
  - मैसेज
  - टाइमआउट
  - डेडलाइन-प्रोपेगेशन
  - रिक्वेस्ट-रिप्लाई
  - अमान्य-मैसेज-चैनल
  - क्यू-आधारित-लोड-लेवलिंग
  - आइडेम्पोटेंट-रिसीवर
---
# मैसेज एक्सपायरेशन

## सारांश

Message Expiration एक संदेश से एक जीवनकाल जोड़ता है: या तो एक अवधि, संदेश का [time to live](https://en.wikipedia.org/wiki/Time_to_live) (TTL), या एक निरपेक्ष समाप्ति टाइमस्टैम्प। अगर तब तक संदेश का उपभोग नहीं हुआ, तो messaging सिस्टम उसे गिरा देता है या एक [डेड लेटर चैनल](../डेड-लेटर-चैनल/) पर ले जाता है, और एक सावधान प्राप्तकर्ता भी उस पर कार्य करने से मना करता है। उद्देश्य बासी संदेशों को ऐसे कार्य ट्रिगर करने से रोकना है जिनका अब कोई अर्थ नहीं।

## अन्य नाम

संदेश जीवनकाल (Message Time-to-Live, Message TTL), निरपेक्ष समाप्ति समय।

## उद्देश्य

भेजने वाले को बताने दें कि एक संदेश कितनी देर सार्थक रहता है, ताकि देर से डिलीवरी एक ग़लत कार्य के बजाय एक साफ़, देखने योग्य त्याग में बदल जाए।

## समस्या

एक ride-hailing प्लेटफ़ॉर्म एक queue के ज़रिए एक ड्राइवर के ऐप को एक “trip offer” कमांड भेजता है: दो ब्लॉक दूर एक यात्री को सवारी चाहिए, 20 सेकंड के भीतर स्वीकार करें। एक शाम push notification सर्विस चार मिनट के लिए अटक जाती है। जब वह ठीक होती है, तो पूरी गति से queue ख़ाली करती है, और सैकड़ों ड्राइवरों को उन यात्रियों के offers मिलते हैं जिन्हें पहले ही एक कार मिल गई, जिन्होंने रद्द कर दिया, या चले गए। ड्राइवर स्वीकार करते हैं, ख़ाली कोनों तक गाड़ी चलाते हैं, और सहायता queue भर जाती है।

कुछ भी खोया नहीं; यही समस्या थी। [Message-oriented middleware](https://en.wikipedia.org/wiki/Message-oriented_middleware) [गारंटीड डिलीवरी](../गारंटीड-डिलीवरी/) के लिए बना है: यह संदेशों को तब तक रखता है जब तक कोई उन्हें न ले, चाहे कितनी भी देर हो। कई संदेशों के लिए यह बिल्कुल सही है। एक इनवॉइस कल भी एक इनवॉइस है। लेकिन एक quote, एक offer, एक बार का कोड, एक cache अमान्यकरण, या एक “उपयोगकर्ता टाइप कर रहा है” संकेतक की एक शेल्फ़ लाइफ़ होती है। देर से पहुँचाया जाए, तो यह बिल्कुल न पहुँचाए जाने से बदतर है, क्योंकि प्राप्तकर्ता एक ताज़ा संदेश को एक बासी से तब तक अलग नहीं बता सकता जब तक संदेश ऐसा न कहे।

## संदर्भ और प्रभावी कारक

- **queues जानबूझकर देरी सोखती हैं।** outages के दौरान buffering messaging उपयोग करने के मुख्य कारणों में से एक है, और यह गारंटी देता है कि कुछ संदेश पहुँचने पर पुराने होंगे।
- **मूल्य समय के साथ घटता है।** कुछ संदेश धीरे-धीरे मूल्य खोते हैं (एक stock quote), दूसरे एक चट्टान पर शून्य या नीचे गिरते हैं (एक offer जो समाप्त हो गया)।
- **केवल भेजने वाला शेल्फ़ लाइफ़ जानता है।** प्राप्तकर्ता एक संदेश देखता है, वह बिज़नेस संदर्भ नहीं जो कहता है “यह 20 सेकंड के लिए मायने रखता है”।
- **घड़ियाँ असहमत होती हैं।** भेजने वाले, broker, और प्राप्तकर्ता की घड़ियाँ बहकती हैं, इसलिए एक निरपेक्ष टाइमस्टैम्प केवल घड़ी समकालन जितना अच्छा है।
- **चुपचाप गिराना परेशानी छिपाता है।** अगर समाप्त संदेश बिना निशान के ग़ायब हो जाते हैं, तो कोई नहीं देखता कि एक उपभोक्ता पूरी शाम चार मिनट पीछे रहा।
- **backlogs को राहत चाहिए।** एक outage के बाद, अप्रचलित संदेशों के एक पहाड़ को संसाधित करना उनके पीछे के ताज़ा संदेशों में देरी करता है।

## समाधान

भेजने वाले से हर उस संदेश पर एक समाप्ति सेट करवाएँ जिसका मूल्य समय-सीमित है, और infrastructure और प्राप्तकर्ता दोनों से उसका सम्मान करवाएँ।

- **भेजने वाला**: या तो एक सापेक्ष TTL (“20 सेकंड के लिए वैध”) या एक निरपेक्ष समाप्ति (“18:04:12Z तक वैध”) सेट करता है। जो brokers एक TTL स्वीकार करते हैं वे संदेश भेजे जाने पर उसे एक निरपेक्ष समय में बदलते हैं।
- **Messaging सिस्टम**: डिलीवरी से पहले समाप्त होने वाले संदेशों को फेंकता है, या उन्हें एक dead letter चैनल पर ले जाता है ताकि कोई देख सके कि वे समाप्त हुए।
- **प्राप्तकर्ता**: प्राप्ति पर समाप्ति फिर से जाँचता है, क्योंकि brokers शायद हर संदेश को तुरंत समाप्त न करें, और क्योंकि संदेश उपभोक्ता के अपने prefetch buffer या प्रक्रिया-के-भीतर queue में प्रतीक्षा करते समय समाप्त हो सकता है।
- **Dead letter चैनल या metric**: समाप्तियाँ दर्ज करता है, ताकि समाप्त संदेशों में वृद्धि एक रहस्य के बजाय एक alert बन जाए।

समाप्ति उत्तर देती है “क्या यह संदेश अभी भी संसाधित करने लायक़ है?”। यह उत्तर नहीं देती “भेजने वाले को एक उत्तर के लिए कितनी देर प्रतीक्षा करनी चाहिए?”; वह भेजने वाले की तरफ़ एक [टाइमआउट](../टाइमआउट/) है, अक्सर उसी मान पर सेट। एक [रिक्वेस्ट-रिप्लाई](../रिक्वेस्ट-रिप्लाई/) आदान-प्रदान में, दोनों साथ आते हैं: अगर अनुरोधकर्ता 5 सेकंड के बाद प्रतीक्षा बंद करता है, तो अनुरोध भी 5 सेकंड के बाद समाप्त होना चाहिए, ताकि उत्तरदाता ऐसा काम न करे जिसे कोई नहीं पढ़ेगा।

## संरचना

```mermaid
flowchart LR
    S[Sender] -->|"message, expires 18:04:12Z"| Q[(Channel)]
    Q -->|delivered before expiry| R[Receiver]
    Q -->|expired in channel| DLC[(Dead Letter Channel)]
    R -->|expired on receipt| DROP[Discard and count]
    R -->|still fresh| H[Business handler]
```

भेजने वाला एक समाप्ति लगाता है। जब संदेश चैनल में प्रतीक्षा करता है, तो broker उसे समाप्त करके एक dead letter चैनल पर route कर सकता है। अगर broker उसे पहुँचाता है, तो प्राप्तकर्ता बिज़नेस लॉजिक कॉल करने से पहले समाप्ति एक बार और जाँचता है, और किसी भी देर से हुए त्याग को दर्ज करता है। ताज़ा संदेश अछूते बहते हैं।

## उदाहरण

dispatch सर्विस एक निरपेक्ष समाप्ति header के साथ ड्राइवर offers प्रकाशित करती है। सूचना सर्विस में उपभोक्ता ड्राइवर के फ़ोन पर push करने से पहले समाप्ति जाँचता है, थोड़े घड़ी विचलन को सहन करते हुए।

```typescript
import { randomUUID } from "node:crypto";

interface MessageHeaders {
  messageId: string;
  type: string;
  createdAt: string; // ISO 8601
  expiresAt?: string; // ISO 8601; absent means "never expires"
}

interface Message<T> {
  headers: MessageHeaders;
  body: T;
}

interface TripOffer {
  offerId: string;
  driverId: string;
  pickup: { lat: number; lng: number };
  fareCents: number;
}

interface Producer {
  send(queue: string, message: Message<unknown>, options?: { ttlMs?: number }): Promise<void>;
}

export async function offerTrip(producer: Producer, offer: TripOffer, validForMs = 20_000): Promise<void> {
  const now = Date.now();
  const message: Message<TripOffer> = {
    headers: {
      messageId: randomUUID(),
      type: "dispatch.trip-offer",
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + validForMs).toISOString(),
    },
    body: offer,
  };
  // Pass the TTL to the broker too, so it can drop the message while it waits in the queue.
  await producer.send("driver-notifications", message, { ttlMs: validForMs });
}
```

उपभोक्ता पक्ष बिज़नेस handler को एक समाप्ति जाँच में लपेटता है। यह एक छोटा, पुनः उपयोग योग्य decorator है, इसलिए हर उपभोक्ता एक ही नियम लागू करता है।

```typescript
type Handler<T> = (message: Message<T>) => Promise<void>;

interface ExpiryOptions {
  clockSkewToleranceMs: number;
  now?: () => number;
  onExpired: (message: Message<unknown>, lateByMs: number) => Promise<void>;
}

export function rejectExpired<T>(handler: Handler<T>, options: ExpiryOptions): Handler<T> {
  const now = options.now ?? Date.now;
  return async (message) => {
    const { expiresAt } = message.headers;
    if (expiresAt) {
      const expiry = Date.parse(expiresAt);
      if (Number.isNaN(expiry)) throw new Error(`Unparseable expiresAt: ${expiresAt}`);
      const lateBy = now() - expiry - options.clockSkewToleranceMs;
      if (lateBy > 0) {
        await options.onExpired(message, lateBy);
        return; // acknowledge and drop: retrying an expired message never helps
      }
    }
    await handler(message);
  };
}

// Usage in the notification service
const handleOffer = rejectExpired<TripOffer>(
  async ({ body }) => {
    await pushToDriver(body.driverId, {
      title: "New trip nearby",
      offerId: body.offerId,
      fareCents: body.fareCents,
    });
  },
  {
    clockSkewToleranceMs: 500,
    onExpired: async (message, lateByMs) => {
      metrics.increment("messages.expired", { type: message.headers.type });
      if (lateByMs > 60_000) console.warn(`Offer ${message.headers.messageId} arrived ${lateByMs} ms late`);
      await deadLetters.send("driver-notifications.expired", message);
    },
  },
);

consume("driver-notifications", handleOffer);

declare function pushToDriver(driverId: string, payload: Record<string, unknown>): Promise<void>;
declare function consume<T>(queue: string, handler: Handler<T>): void;
declare const metrics: { increment(name: string, tags: Record<string, string>): void };
declare const deadLetters: { send(queue: string, message: Message<unknown>): Promise<void> };
```

दो चुनाव कॉपी करने लायक़ हैं। समाप्त संदेश स्वीकार किया जाता है, पुनः डिलीवरी के लिए अस्वीकार नहीं, क्योंकि उसे फिर से पहुँचाना उसे केवल और पुराना बना सकता है। और समाप्ति जाँच side effect से ठीक पहले होती है, जब संदेश पहली बार broker से निकाला जाता है तब नहीं, क्योंकि एक व्यस्त उपभोक्ता एक prefetch किए संदेश को उसके समाप्त होने तक रख सकता है।

## कब उपयोग करें

- संदेश एक बिज़नेस समय-सीमा वाले एक offer, quote, bid, या आरक्षण hold को दर्शाता है।
- संदेश एक अनुरोध है जिसका अनुरोधकर्ता एक ज्ञात समय के बाद हार मान चुका होगा।
- संदेश एक snapshot (एक क़ीमत, एक स्थान, एक स्थिति) ढोता है जो नए संदेशों से अधिक्रमित होता है, इसलिए एक पुरानी कॉपी शोर है।
- एक outage के बाद, आप चाहते हैं कि backlog अप्रचलित काम को फिर से चलाने के बजाय अपने आप सिकुड़े।
- संदेश एक उपयोगकर्ता-सामने की सूचना ट्रिगर करता है जो देर से पहुँचने पर भ्रमित या परेशान करेगी।

## कब उपयोग न करें

- संदेश एक ऐसा तथ्य दर्ज करता है जो सच रहता है, जैसे “ऑर्डर 1182 दिया गया” या “भुगतान capture हुआ”। उसे समाप्त करना ऐसा डेटा खोता है जिस पर दूसरे सिस्टम निर्भर हैं।
- संदेश एक कमांड है जो अंततः चलनी चाहिए, जैसे “रिफ़ंड जारी करो”। इसके बजाय [गारंटीड डिलीवरी](../गारंटीड-डिलीवरी/), retries, और alerting उपयोग करें।
- आप एक धीमे उपभोक्ता को ठीक करने की कोशिश कर रहे हैं। समाप्ति लक्षण छिपाती है; उपभोक्ता को scale या ठीक करें, और [क्यू-आधारित लोड लेवलिंग](../क्यू-आधारित-लोड-लेवलिंग/) या backpressure पर विचार करें।
- भेजने वाले और प्राप्तकर्ता के बीच घड़ियाँ अविश्वसनीय हैं और जीवनकाल इतना छोटा (दसियों मिलीसेकंड) है कि विचलन उस पर हावी हो।
- आप अनुपालन के लिए सीमित करना चाहते हैं कि डेटा कितनी देर संग्रहीत रहे। प्रति-संदेश TTL के बजाय चैनल और भंडारण पर अवधारण नीतियाँ उपयोग करें, जो सभी संदेशों पर लागू होती हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| बासी डेटा पर आधारित कार्यों को रोकता है | संदेश जानबूझकर फेंके जाते हैं; एक ग़लत TTL वास्तविक काम खोता है |
| एक outage के बाद backlogs अपने आप सिकुड़ते हैं | उचित रूप से समकालित घड़ियों पर निर्भर है |
| भेजने वाला, जो बिज़नेस समय-सीमा जानता है, उसे सेट करता है | brokers इसमें भिन्न हैं कि वे संदेशों को कब और कितनी विश्वसनीयता से समाप्त करते हैं |
| समाप्त संदेश दृश्यता के लिए एक dead letter चैनल को डेटा दे सकते हैं | metrics के बिना चुपचाप समाप्ति उपभोक्ता lag छिपाती है |
| अनुरोधकर्ता और उत्तरदाता एक ही समय-सीमा पर सहमत हो सकते हैं | एक header जोड़ता है जिसका हर producer और उपभोक्ता को सुसंगत रूप से सम्मान करना होगा |

केंद्रीय तनाव ताज़गी और पूर्णता के बीच है। messaging आमतौर पर इसलिए चुनी जाती है क्योंकि यह चीज़ें नहीं खोती; समाप्ति जानबूझकर चीज़ें खोती है। यह केवल तब सही है जब एक देर से आया संदेश कोई संदेश न होने से कम मूल्य का हो। TTLs को बिज़नेस समय-सीमा से सेट करें, उपभोक्ता कितने तेज़ हैं इसके अनुमान से नहीं, और हमेशा समाप्तियाँ गिनें। अगर गिनती कभी कभार से अधिक हो, तो TTL आपकी समस्या नहीं: आपके उपभोक्ता बहुत धीमे हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **wire पर निरपेक्ष समाप्ति को प्राथमिकता दें।** एक सापेक्ष TTL एक बार संदेश के कॉपी, bridge, या पुनःप्रयास होने के बाद अस्पष्ट है, क्योंकि कोई नहीं जानता कि घड़ी कब शुरू हुई। भेजने वाले पर एक निरपेक्ष टाइमस्टैम्प में बदलें।
- **अपने broker के अर्थ जानें।** कुछ brokers संदेशों को केवल तब समाप्त करते हैं जब वे queue के शीर्ष पर पहुँचते हैं, इसलिए समाप्त संदेश एक धीमे उपभोक्ता के पीछे जगह घेर सकते हैं। कुछ समाप्त संदेशों को एक dead letter गंतव्य पर केवल तब ले जाते हैं जब आप इसे सक्षम करें। मान लेने के बजाय अपने broker का दस्तावेज़ीकरण पढ़ें।
- **उपभोक्ता में फिर से जाँचें।** broker समाप्ति एक सर्वोत्तम-प्रयास अनुकूलन है। उपभोक्ता जाँच गारंटी है।
- **[clock skew](https://en.wikipedia.org/wiki/Clock_skew) की गुंजाइश रखें।** सर्वरों को NTP से समकालित रखें और तुलना में सैकड़ों मिलीसेकंड में मापी एक छोटी सहनशीलता जोड़ें।
- **समाप्त संदेशों का पुनःप्रयास न करें।** उन्हें स्वीकार करें और दर्ज करें। retry और dead letter queues के बीच उछलता एक समाप्त संदेश शुद्ध बर्बादी है।
- **समय-सीमाएँ फैलाएँ।** अगर एक संदेश संसाधित करना downstream सर्विस को कॉल करता है, तो शेष समय आगे दें, जैसे [डेडलाइन प्रोपेगेशन](../डेडलाइन-प्रोपेगेशन/) में, ताकि संदेश के मायने बंद होने पर पूरी श्रृंखला रुक जाए।
- **एक injectable घड़ी के साथ टेस्ट करें।** उदाहरण में `now` विकल्प “यह संदेश 25 सेकंड पुराना है” को एक-पंक्ति टेस्ट सेटअप बनाता है।

## ज्ञात उपयोग

- जेएमएस एक producer को एक time to live सेट करने देता है; provider उससे `JMSExpiration` header की गणना करता है और उस समय के बाद संदेश नहीं पहुँचाना चाहिए।
- एएमक्यूपी 1.0 संदेश header में एक `ttl` फ़ील्ड और संदेश properties में एक `absolute-expiry-time` फ़ील्ड परिभाषित करता है।
- रैबिटएमक्यू प्रति-queue और प्रति-संदेश TTL सपोर्ट करता है, और एक dead letter exchange के ज़रिए समाप्त संदेशों को dead-letter कर सकता है।
- एज़्योर सर्विस बस हर संदेश को एक time to live देता है, और समाप्ति पर dead-lettering सक्षम होने पर समाप्त संदेशों को entity की dead-letter subqueue पर ले जा सकता है।
- डीएनएस रिकॉर्ड और IP packets TTL नाम से वही विचार उपयोग करते हैं: एक resolver अपने TTL के बाद एक cached रिकॉर्ड पर भरोसा करना बंद कर देता है, और routers उन packets को गिराते हैं जिनकी hop गिनती शून्य पर पहुँचती है।

## संबंधित पैटर्न

- [डेड लेटर चैनल](../डेड-लेटर-चैनल/): वह जगह जहाँ समाप्त संदेश जाते हैं जब आप उनका निरीक्षण करना चाहते हैं।
- [अमान्य मैसेज चैनल](../अमान्य-मैसेज-चैनल/): विकृत संदेशों के लिए, केवल देर से आए संदेशों के विपरीत।
- [टाइमआउट](../टाइमआउट/): प्रतीक्षा पर भेजने-पक्ष की सीमा; समाप्ति उपयोगिता पर संदेश-पक्ष की सीमा है।
- [डेडलाइन प्रोपेगेशन](../डेडलाइन-प्रोपेगेशन/): वही समय-सीमा synchronous downstream कॉल के ज़रिए ढोता है।
- [रिक्वेस्ट-रिप्लाई](../रिक्वेस्ट-रिप्लाई/): अनुरोध तब समाप्त होने चाहिए जब अनुरोधकर्ता प्रतीक्षा बंद करे।
- [गारंटीड डिलीवरी](../गारंटीड-डिलीवरी/): विपरीत डिफ़ॉल्ट, संदेशों को उपभोग होने तक रखना।
- [क्यू-आधारित लोड लेवलिंग](../क्यू-आधारित-लोड-लेवलिंग/): जानबूझकर काम buffer करता है; समाप्ति तय करती है कि कौन सा buffered काम अभी भी मायने रखता है।
- [मैसेज](../मैसेज/): समाप्ति उन मानक header फ़ील्ड में से एक है जिन्हें एक संदेश ढो सकता है।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686> संदेश निर्माण पैटर्न में Message Expiration प्रस्तुत करता है।
- Gregor Hohpe, “Message Expiration”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageExpiration.html>
- Jakarta Messaging 3.1 विनिर्देश, Eclipse Foundation। संदेश time to live और `JMSExpiration` header परिभाषित करता है। <https://jakarta.ee/specifications/messaging/3.1/>
- OASIS, *Advanced Message Queuing Protocol (AMQP) Version 1.0*, Part 3: Messaging, 2012। <https://docs.oasis-open.org/amqp/core/v1.0/os/amqp-core-messaging-v1.0-os.html>
- RabbitMQ दस्तावेज़ीकरण, “Time-to-Live and Expiration”। <https://www.rabbitmq.com/docs/ttl>
- RabbitMQ दस्तावेज़ीकरण, “Dead Letter Exchanges”। <https://www.rabbitmq.com/docs/dlx>
- Microsoft, “Message expiration (Time to Live)”, Azure Service Bus दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/azure/service-bus-messaging/message-expiration>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, दूसरा संस्करण, Pragmatic Bookshelf, 2018। <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Wikipedia, “Time to live”। <https://en.wikipedia.org/wiki/Time_to_live>
