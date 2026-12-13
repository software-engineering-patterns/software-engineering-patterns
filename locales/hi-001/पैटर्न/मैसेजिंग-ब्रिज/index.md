---
title: मैसेजिंग ब्रिज
slug: मैसेजिंग-ब्रिज
category: enterprise-integration
kind: pattern
summary: दो अलग messaging सिस्टम को एक ऐसे घटक से जोड़ें जो एक के चैनलों से संदेशों का उपभोग करता है और उन्हें, अपरिवर्तित, दूसरे के मेल खाते चैनलों पर फिर से प्रकाशित करता है।
aliases:
  - मैसेजिंग ब्रिज
  - संदेश सेतु
  - Messaging Bridge
  - Message bridge
  - Broker bridge
  - Shovel
tags:
  - messaging
  - integration
  - migration
  - hybrid-cloud
related:
  - चैनल-अडैप्टर
  - मैसेज-ट्रांसलेटर
  - मैसेज-ब्रोकर
  - गारंटीड-डिलीवरी
  - आइडेम्पोटेंट-रिसीवर
  - डेड-लेटर-चैनल
  - प्रतिस्पर्धी-कंज़्यूमर
  - सर्किट-ब्रेकर
---
# मैसेजिंग ब्रिज

## सारांश

एक Messaging Bridge दो ऐसे messaging सिस्टम को जोड़ता है जो एक-दूसरे से बात नहीं कर सकते। यह एक सिस्टम में चुने हुए चैनलों की सदस्यता लेता है और हर संदेश को दूसरे में एक संगत चैनल पर फिर से प्रकाशित करता है, payload और पहचान संरक्षित करते हुए। हर तरफ़ के एप्लिकेशन अपना messaging सिस्टम उपयोग करते रहते हैं और नहीं जानते कि bridge मौजूद है। Bridges विलयों, hybrid cloud सेटअप, और एक broker से दूसरे पर क्रमिक migrations का मुख्य आधार हैं।

## अन्य नाम

संदेश सेतु (message bridge), broker bridge। RabbitMQ अपने अंतर्निहित bridging टूल को “shovel” कहता है, और यह शब्द कभी-कभी सामान्य रूप से उपयोग होता है।

## उद्देश्य

अलग messaging सिस्टम से जुड़े एप्लिकेशन को संदेशों का आदान-प्रदान करने दें जैसे वे एक साझा करते हों, किसी भी एप्लिकेशन को बदले बिना और सभी को एक अकेले प्रोडक्ट पर मजबूर किए बिना।

## समस्या

एक logistics कंपनी एक छोटे प्रतिस्पर्धी का अधिग्रहण करती है। मूल कंपनी की सर्विस एक cloud message broker पर चलती हैं। अधिग्रहित कंपनी अपना depot सॉफ़्टवेयर एक अलग निर्माता के on-premises broker पर चलाती है, एक अलग protocol उपयोग करते हुए, अपने data center के अंदर।

बिज़नेस चाहता है कि depots मूल की routing सर्विस से dispatch ऑर्डर प्राप्त करें, और चाहता है कि मूल की tracking सर्विस depots के parcel scan इवेंट प्राप्त करे। हर तरफ़ एक काम करता सिस्टम है जिसका अपना deployment, अपनी संचालन टीम है, और फिर से लिखने का कोई बजट नहीं।

लुभावना शॉर्टकट routing सर्विस से depot सिस्टम में एक HTTP endpoint कॉल करवाना है। इसका मतलब दोनों सिस्टम बदलना, नए endpoints host और सुरक्षित करना, और एक अस्थिर site-to-site link के लिए पुनःप्रयास लॉजिक लिखना है, सब कुछ उस चीज़ को बदलने के लिए जो messaging पहले से अच्छी तरह करती है। दूसरा शॉर्टकट, हर depot एप्लिकेशन को एक साथ मूल के broker पर ले जाना, एक बड़े-धमाके वाले जोखिम के साथ एक बड़े-धमाके वाला migration है।

दोनों पक्ष जिस पर पहले से सहमत हैं वह messaging है। बस उनके पास दो अलग messaging सिस्टम हैं, और एक पर एक संदेश दूसरे के लिए अदृश्य है।

## संदर्भ और प्रभावी कारक

- **Messaging सिस्टम डिफ़ॉल्ट रूप से परस्पर संचालित नहीं होते।** अलग प्रोडक्ट अलग protocols, क्लाइंट लाइब्रेरी, addressing योजनाएँ, और header परिपाटियाँ उपयोग करते हैं। [AMQP](https://en.wikipedia.org/wiki/Advanced_Message_Queuing_Protocol) जैसे मानकों के भी असंगत वर्ज़न हैं।
- **एप्लिकेशन को नहीं बदलना चाहिए।** हर तरफ़ अपने broker के विरुद्ध टेस्ट और deploy किया गया है।
- **विश्वसनीयता को पार करने से बचना होगा।** दोनों तरफ़ कम-से-कम-एक-बार डिलीवरी दे सकते हैं; bridge को वह कमज़ोर कड़ी नहीं बनना चाहिए जो बीच में संदेश खो दे।
- **सुविधाएँ भिन्न हैं।** अधिकतम संदेश आकार, header टाइप, sessions, क्रम, निर्धारित डिलीवरी, और ट्रांज़ैक्शन प्रोडक्ट के बीच भिन्न हैं।
- **sites के बीच links अविश्वसनीय हैं।** bridge को नेटवर्क विभाजनों के दौरान काम करते रहना होगा और बाद में पकड़ना होगा।
- **Migration चरणों में होता है।** आप उपभोक्ताओं को एक-एक करके ले जाना चाहते हैं जबकि संदेश अब भी पुराने और नए के बीच बहते हैं।

## समाधान

एक bridge चलाएँ: एक प्रक्रिया (या एक broker सुविधा) जो एक साथ दोनों messaging सिस्टम से जुड़ी है। हर bridged route के लिए, यह सिस्टम A में एक सोर्स चैनल से संदेशों का उपभोग करता है और उन्हें सिस्टम B में एक लक्ष्य चैनल पर प्रकाशित करता है। यह बिज़नेस payload की व्याख्या या रूपांतरण नहीं करता। यह केवल वही मैप करता है जो मैप करना ज़रूरी है, जैसे header नाम और गंतव्य पते।

प्रतिभागी हैं:

- **सोर्स messaging सिस्टम** और **लक्ष्य messaging सिस्टम**: दो स्वतंत्र brokers, संभवतः अलग प्रोडक्ट।
- **Bridge**: सोर्स पर एक उपभोक्ता और लक्ष्य पर एक producer रखता है। यह throughput और उपलब्धता के लिए कई इंस्टेंस को [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/) के रूप में चला सकता है।
- **Route टेबल**: bridge करने को चैनलों के कॉन्फ़िगर किए जोड़े, जैसे cloud में `dispatch.orders` से on premises `DEPOT.DISPATCH.IN` तक।
- **Header मैपिंग**: message identifiers, correlation identifiers, content types, और कस्टम headers को लक्ष्य सिस्टम के समकक्षों में कॉपी करती है।
- **Bridge त्रुटि चैनल**: जहाँ संदेश जाते हैं अगर लक्ष्य उन्हें बिल्कुल स्वीकार नहीं कर सकता (बहुत बड़े, असमर्थित header), ताकि वे खोएँ नहीं।

दो आम topologies मौजूद हैं। पहली में, भेजने वाले अपने broker में एक समर्पित “bridge queue” को संबोधित करते हैं, और bridge उससे आगे भेजता है। दूसरी में, bridge दूसरे में हर वास्तविक गंतव्य के लिए एक सिस्टम में एक छाया queue बनाए रखता है, ताकि भेजने वाले उसे संबोधित करें जो वास्तविक गंतव्य जैसा दिखता है और कभी न जानें कि एक bridge शामिल है। दूसरी migrations के लिए अधिक अनुकूल है: जब एक उपभोक्ता नए broker पर जाता है, तो आप केवल bridge कॉन्फ़िगरेशन बदलते हैं।

पास के पैटर्न के साथ सीमाएँ सावधानी से खींचें। एक [चैनल अडैप्टर](../चैनल-अडैप्टर/) एक messaging सिस्टम को एक ऐसे *एप्लिकेशन* से जोड़ता है जो messaging नहीं बोलता; एक bridge एक messaging सिस्टम को *दूसरे messaging सिस्टम* से जोड़ता है। एक [मैसेज ट्रांसलेटर](../मैसेज-ट्रांसलेटर/) एक संदेश का फ़ॉर्मेट बदलता है; एक bridge जानबूझकर नहीं बदलता, और अगर फ़ॉर्मेट भिन्न हैं तो आप एक तरफ़ एक translator जोड़ते हैं। एक [मैसेज ब्रोकर](../मैसेज-ब्रोकर/) नियमों और सामग्री के आधार पर संदेशों को गंतव्यों पर route करता है; एक bridge बस सिस्टम के पार चैनलों के स्थिर जोड़े जोड़ता है।

## संरचना

```mermaid
flowchart LR
    subgraph Cloud[Cloud broker]
        RS[Routing service] --> DQ[(dispatch.orders)]
        SQ[(parcel.scans)] --> TS[Tracking service]
    end
    subgraph Bridge[Messaging bridge, N instances]
        F1[Forward: dispatch.orders to DEPOT.DISPATCH.IN]
        F2[Forward: DEPOT.SCANS.OUT to parcel.scans]
        ERR[(bridge.errors)]
    end
    subgraph OnPrem[On-premises broker]
        DI[(DEPOT.DISPATCH.IN)] --> DP[Depot software]
        DP --> DO[(DEPOT.SCANS.OUT)]
    end
    DQ --> F1 --> DI
    DO --> F2 --> SQ
    F1 -.-> ERR
    F2 -.-> ERR
```

routing सर्विस हमेशा की तरह अपने broker पर dispatch ऑर्डर प्रकाशित करती है। bridge उनका उपभोग करता है, हर एक को on-premises queue पर प्रकाशित करता है, और सोर्स को केवल तब स्वीकार करता है जब लक्ष्य ने पुष्टि कर दी हो। depot सॉफ़्टवेयर अपनी स्थानीय queue से उपभोग करता है और scan इवेंट स्थानीय रूप से प्रकाशित करता है, जिन्हें bridge विपरीत दिशा में cloud पर आगे भेजता है। जिन संदेशों को लक्ष्य स्वीकार नहीं कर सकता वे एक व्याख्या के साथ bridge के त्रुटि चैनल पर जाते हैं।

## उदाहरण

नीचे का bridge दो transport इंटरफ़ेस के विरुद्ध काम करता है, इसलिए वही कोड brokers के किसी भी जोड़े को bridge कर सकता है। यह downstream deduplication के लिए message identifier संरक्षित करता है, संदेशों को दो द्विदिशीय routes के बीच loop करने से रोकने के लिए एक hop header लगाता है, लक्ष्य की आकार सीमा जाँचता है, और retries में घूमने के बजाय लक्ष्य के अस्वस्थ रहते एक route को रोकता है।

```typescript
interface BridgedMessage {
  id: string;
  body: Uint8Array;
  headers: Record<string, string>;
}

interface SourceTransport {
  consume(channel: string, handler: (message: BridgedMessage) => Promise<"ack" | "retry">): () => Promise<void>;
}

interface TargetTransport {
  readonly maxMessageBytes: number;
  publish(channel: string, message: BridgedMessage): Promise<void>; // resolves after the broker confirms
}

interface Route {
  name: string;
  from: string;
  to: string;
}

export class MessagingBridge {
  private readonly stoppers: (() => Promise<void>)[] = [];

  constructor(
    private readonly bridgeId: string,
    private readonly source: SourceTransport,
    private readonly target: TargetTransport,
    private readonly errorChannel: string,
    private readonly log: (entry: Record<string, unknown>) => void,
  ) {}

  start(routes: Route[]): void {
    for (const route of routes) {
      let pausedUntil = 0;
      const stop = this.source.consume(route.from, async (message) => {
        if (Date.now() < pausedUntil) return "retry";

        const hops = (message.headers["x-bridge-hops"] ?? "").split(",").filter(Boolean);
        if (hops.includes(this.bridgeId)) {
          this.log({ level: "warn", event: "loop-dropped", route: route.name, messageId: message.id });
          return "ack"; // this message already crossed this bridge once
        }

        const forwarded: BridgedMessage = {
          id: message.id, // same id on both sides: receivers can dedupe
          body: message.body,
          headers: {
            ...message.headers,
            "x-bridge-hops": [...hops, this.bridgeId].join(","),
            "x-bridge-source": route.from,
          },
        };

        if (message.body.byteLength > this.target.maxMessageBytes) {
          await this.target.publish(this.errorChannel, {
            ...forwarded,
            headers: { ...forwarded.headers, "x-bridge-error": `body exceeds ${this.target.maxMessageBytes} bytes` },
          });
          return "ack";
        }

        try {
          await this.target.publish(route.to, forwarded);
          return "ack";
        } catch (error) {
          // Infrastructure failure on the far side: back off without burning delivery attempts.
          pausedUntil = Date.now() + 15_000;
          this.log({ level: "error", event: "target-unavailable", route: route.name, error: String(error) });
          return "retry";
        }
      });
      this.stoppers.push(stop);
    }
  }

  async stop(): Promise<void> {
    await Promise.all(this.stoppers.map((stop) => stop()));
  }
}
```

अधिग्रहण परिदृश्य के लिए इसे जोड़ने में प्रति दिशा एक bridge लगता है, क्योंकि हर दिशा का एक अलग सोर्स और लक्ष्य है।

```typescript
declare function connectCloudBroker(): Promise<SourceTransport & TargetTransport>;
declare function connectDepotBroker(): Promise<SourceTransport & TargetTransport>;

const [cloud, depot] = await Promise.all([connectCloudBroker(), connectDepotBroker()]);
const log = (entry: Record<string, unknown>) => console.log(JSON.stringify(entry));

const toDepot = new MessagingBridge("bridge-dc1", cloud, depot, "BRIDGE.ERRORS", log);
toDepot.start([{ name: "dispatch-orders", from: "dispatch.orders", to: "DEPOT.DISPATCH.IN" }]);

const toCloud = new MessagingBridge("bridge-dc1", depot, cloud, "bridge.errors", log);
toCloud.start([{ name: "parcel-scans", from: "DEPOT.SCANS.OUT", to: "parcel.scans" }]);

process.once("SIGTERM", async () => {
  await Promise.all([toDepot.stop(), toCloud.stop()]);
});
```

क्योंकि bridge सोर्स को केवल लक्ष्य की पुष्टि के बाद स्वीकार करता है, दोनों क़दमों के बीच एक crash संदेश फिर से भेजता है। यह bridge के पार कम-से-कम-एक-बार डिलीवरी है, और यही कारण है कि दोनों तरफ़ के प्राप्तकर्ताओं को संरक्षित message identifier पर keyed [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) होना चाहिए।

## कब उपयोग करें

- दो संगठन, या एक के दो हिस्से, अलग messaging प्रोडक्ट चलाते हैं और उन्हें किसी के फिर से लिखे बिना संदेशों का आदान-प्रदान करना है।
- आप एक broker से दूसरे पर migrate कर रहे हैं और ट्रैफ़िक बहते रहते producers और उपभोक्ताओं को एक-एक करके ले जाना चाहते हैं।
- आप एक on-premises सिस्टम को cloud-hosted घटकों से बढ़ाते हैं, और हर तरफ़ को latency और लचीलेपन के लिए अपना स्थानीय broker रखना चाहिए।
- sites एक अविश्वसनीय link से जुड़ी हैं, और आप चाहते हैं कि हर site स्थानीय रूप से काम करती रहे और link लौटने पर पकड़ ले।
- एक legacy एप्लिकेशन केवल एक पुराने broker से बात कर सकता है, और नई सर्विस को ऐसा नहीं करना चाहिए।

## कब उपयोग न करें

- जब दूसरी तरफ़ एक messaging सिस्टम नहीं, एक एप्लिकेशन है। एक [चैनल अडैप्टर](../चैनल-अडैप्टर/) उपयोग करें।
- जब दोनों पक्षों को एक synchronous अनुरोध और एक तत्काल उत्तर चाहिए। एक bridge asynchronous hops और latency जोड़ता है।
- जब एक एप्लिकेशन एक ऐसी broker सुविधा पर निर्भर है जिसे दूसरी तरफ़ पुनः नहीं बना सकती, जैसे वितरित ट्रांज़ैक्शन, सख़्त sessions, या बहुत बड़े संदेश। bridge लापता अर्थ का आविष्कार नहीं कर सकता।
- जब आप दोनों तरफ़ नियंत्रित करते हैं और उचित समय में एक messaging सिस्टम पर समेकित कर सकते हैं। एक स्थायी bridge स्थायी परिचालन लागत है।
- जब संदेश मात्रा इतनी अधिक है कि हर संदेश के broker काम को दोगुना करना वहनीय नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| दोनों तरफ़ के एप्लिकेशन अपरिवर्तित रहते हैं | हर bridged संदेश दो brokers और एक और प्रक्रिया द्वारा संभाला जाता है |
| क्रमिक, कम-जोखिम broker migrations सक्षम करता है | केवल एक तरफ़ मौजूद सुविधाएँ bridged route पर खो जाती हैं |
| हर site नेटवर्क विभाजनों के दौरान काम करती रहती है | latency और backlogs बनने की एक और जगह जोड़ता है |
| मौजूदा कम-से-कम-एक-बार डिलीवरी गारंटियों का पुनः उपयोग करता है | डुप्लिकेट संभव हैं और प्राप्तकर्ताओं को deduplicate करना होगा |
| प्रतिस्पर्धी bridge इंस्टेंस के साथ scale out किया जा सकता है | इंस्टेंस के पार क्रम संरक्षित नहीं होता जब तक आप विभाजित न करें |

केंद्रीय तनाव सुविधा और स्थायित्व के बीच है। एक bridge दो messaging दुनियाओं को जोड़ने का सबसे कम दख़लंदाज़ तरीक़ा है, और ठीक यही कारण है कि यह बना रहता है। इसे या तो एक जानबूझकर दीर्घकालिक सीमा (कंपनियों या sites के बीच, अपने मालिक, निगरानी, और क्षमता योजना के साथ) या एक समाप्ति तिथि और retire करने को routes की एक सूची वाले अस्थायी migration टूल के रूप में मानें। सबसे बुरा bridge वह है जो तीन महीने के migration के लिए लगाया गया और पाँच साल बाद भी चल रहा है, और किसी को उसकी route टेबल याद नहीं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **केवल पुष्टि के बाद ack करें।** bridge एक [गारंटीड डिलीवरी](../गारंटीड-डिलीवरी/) hop है। हाथ से स्वीकृति के साथ उपभोग करें और confirms के साथ प्रकाशित करें।
- **पहचान संरक्षित करें।** message identifier और correlation identifier को अपरिवर्तित पार ले जाएँ ताकि deduplication और tracing शुरू से अंत तक काम करें।
- **headers को स्पष्ट रूप से मैप करें।** header टाइप और आरक्षित नाम प्रोडक्ट के बीच भिन्न हैं। अंधाधुंध कॉपी करने के बजाय एक टेस्ट की गई मैपिंग रखें।
- **loops रोकें।** द्विदिशीय routes संदेशों को हमेशा के लिए आगे-पीछे उछाल सकते हैं। hop या origin headers लगाएँ और पहले से पार कर चुके संदेश गिराएँ।
- **कमज़ोर तरफ़ की सीमाओं का सम्मान करें।** प्रकाशित करने से पहले लक्ष्य का आकार, header गिनती, और दर सीमाएँ जाँचें, और अस्वीकृतियों को एक bridge त्रुटि चैनल या [डेड लेटर चैनल](../डेड-लेटर-चैनल/) पर भेजें।
- **infrastructure विफलताओं को विष से अलग करें।** अगर लक्ष्य बंद है, तो हर संदेश विफल होता है; यह हज़ारों अच्छे संदेशों को dead-letter करने का कारण नहीं। route रोकें, जैसे एक [सर्किट ब्रेकर](../सर्किट-ब्रेकर/) के साथ, और व्यक्तिगत रूप से विफल होने वाले संदेशों के लिए सामान्य डिलीवरी सीमाएँ रखें।
- **हटाने से पहले ख़ाली करें।** migrate करते समय, bridge को तब तक रखें जब तक पुराने broker पर चल रहे संदेश, retry और त्रुटि queues में प्रतीक्षा करने वालों सहित, पहुँचा न दिए जाएँ।
- **दोनों छोरों की निगरानी करें।** प्रति route सोर्स queue गहराई, आगे भेजने की दर, और शुरू-से-अंत आयु ट्रैक करें।

## ज्ञात उपयोग

- रैबिटएमक्यू का Shovel एक broker पर एक queue से दूसरे पर एक exchange या queue तक संदेश ले जाता है, AMQP 0-9-1 और AMQP 1.0 के पार सहित।
- रैबिटएमक्यू का Federation अविश्वसनीय नेटवर्क पर brokers और sites के पार exchanges और queues को जोड़ता है।
- अपाचे काफ़्का का MirrorMaker 2 geo-replication और migration के लिए Kafka clusters के बीच topics replicate करता है।
- एनसर्विसबस (NServiceBus) Messaging Bridge अलग transports उपयोग करने वाले endpoints को जोड़ता है, और Microsoft का Azure Architecture Center इसे पैटर्न के एक कार्यान्वयन के रूप में वर्णित करता है।
- अपाचे कैमल और स्प्रिंग इंटीग्रेशन चैनलों और endpoints को जोड़ने के लिए bridge घटक देते हैं।

## संबंधित पैटर्न

- [चैनल अडैप्टर](../चैनल-अडैप्टर/): एक messaging सिस्टम को दूसरे messaging सिस्टम के बजाय एक एप्लिकेशन से जोड़ता है।
- [मैसेज ट्रांसलेटर](../मैसेज-ट्रांसलेटर/): जब दोनों तरफ़ को अलग फ़ॉर्मेट चाहिए तो एक जोड़ें; bridge स्वयं payloads को आगे बढ़ाता है।
- [मैसेज ब्रोकर](../मैसेज-ब्रोकर/): नियमों और सामग्री से route करता है; एक bridge सिस्टम के पार चैनलों के स्थिर जोड़े जोड़ता है।
- [गारंटीड डिलीवरी](../गारंटीड-डिलीवरी/): वह गुण जिसे bridge को पार करते समय संरक्षित करना होगा।
- [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/): उन डुप्लिकेट को संभालता है जो कम-से-कम-एक-बार bridging पैदा करती है।
- [डेड लेटर चैनल](../डेड-लेटर-चैनल/): जहाँ वे संदेश जाते हैं जिन्हें लक्ष्य कभी स्वीकार नहीं कर सकता।
- [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/): bridge इंस्टेंस को कैसे scale करें।
- [सर्किट ब्रेकर](../सर्किट-ब्रेकर/): लक्ष्य सिस्टम के बंद रहते आगे भेजना रोकता है।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe और Bobby Woolf, “Messaging Bridge”, enterpriseintegrationpatterns.com। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessagingBridge.html>
- Microsoft, “Messaging Bridge pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/messaging-bridge>
- RabbitMQ दस्तावेज़ीकरण, “Shovel plugin”। <https://www.rabbitmq.com/docs/shovel>
- RabbitMQ दस्तावेज़ीकरण, “Federation plugin”। <https://www.rabbitmq.com/docs/federation>
- Apache Kafka दस्तावेज़ीकरण, “Geo-Replication (Cross-Cluster Data Mirroring)”। <https://kafka.apache.org/documentation/#georeplication>
- Apache Camel दस्तावेज़ीकरण, “Messaging Bridge”। <https://camel.apache.org/components/latest/eips/messaging-bridge.html>
- Spring Integration संदर्भ, “Messaging Bridge”। <https://docs.spring.io/spring-integration/reference/bridge.html>
- Wikipedia, “Message-oriented middleware”। <https://en.wikipedia.org/wiki/Message-oriented_middleware>
