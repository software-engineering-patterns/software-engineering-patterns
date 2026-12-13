---
title: एग्रीगेटर
slug: एग्रीगेटर
category: enterprise-integration
kind: pattern
summary: संबंधित संदेश इकट्ठा करें, तय करें कि समूह कब पूरा है, और उन्हें एक अकेले संदेश में जोड़ें।
aliases:
  - एग्रीगेटर
  - संदेश संग्राहक
  - Aggregator
  - Message Aggregator
  - Gather
tags:
  - messaging
  - integration
  - stateful
  - correlation
related:
  - स्प्लिटर
  - कोरिलेशन-आइडेंटिफ़ायर
  - स्कैटर-गैदर
  - कंपोज़्ड-मैसेज-प्रोसेसर
  - रीसीक्वेंसर
  - प्रोसेस-मैनेजर
  - विंडोइंग
  - आइडेम्पोटेंट-रिसीवर
---
# एग्रीगेटर

## सारांश

एक Aggregator एक stateful फ़िल्टर है जो संदेशों की एक stream प्राप्त करता है, संबंधित संदेशों को एक correlation identifier से समूहित करता है, और जब एक समूह पूरा होता है, तो समूह से बना एक संयुक्त संदेश प्रकाशित करता है। हर aggregator को जिन तीन प्रश्नों का उत्तर देना होता है वे हैं: कौन से संदेश साथ हैं, एक समूह कब पूरा है, और आप उसे कैसे जोड़ते हैं। अधिकांश कठिनाई दूसरे प्रश्न में रहती है।

## अन्य नाम

संदेश संग्राहक (Message Aggregator)। scatter-gather व्यवस्थाओं में एकत्र करने वाला क़दम अक्सर बस “gather” या “join” कहलाता है।

इसे domain-driven design के [एग्रीगेट](../एग्रीगेट/) से भ्रमित न करें, जो domain objects के चारों ओर एक संगति सीमा है, या [गेटवे एग्रीगेशन](../गेटवे-एग्रीगेशन/) से, जो एक अकेले अनुरोध के अंदर synchronous API कॉल जोड़ता है।

## उद्देश्य

कई अलग लेकिन संबंधित संदेशों को वापस एक संदेश में बदलें जिसे downstream उपभोक्ता एक पूरे के रूप में संभाल सकें, उन उपभोक्ताओं को यह जानने की ज़रूरत के बिना कि काम कभी विभाजित हुआ था।

## समस्या

आपका ऑर्डर सिस्टम हर ऑर्डर को पंक्ति आइटम में विभाजित करता है ताकि गोदाम समानांतर में स्टॉक आरक्षित कर सकें ([स्प्लिटर](../स्प्लिटर/) देखें)। हर गोदाम worker एक परिणाम प्रकाशित करता है: आरक्षित, backordered, या विफल। हालाँकि, ग्राहक को एक ईमेल मिलना चाहिए जो कहे “तीन आइटम आज ship होते हैं, एक backordered है”, यादृच्छिक क्रम में चार अलग ईमेल नहीं। बिलिंग को जो वास्तव में ship होता है उसके लिए एक बार शुल्क लेना चाहिए।

इसलिए किसी चीज़ को परिणाम stream सुननी होगी, जो हज़ारों ऑर्डर की पंक्तियों को मिलाती है, और पता लगाना होगा कि ये चार परिणाम ऑर्डर 81723 के हैं और उनमें से चार होने चाहिए। फिर उसे प्रतीक्षा करनी होगी, क्योंकि परिणाम अलग समय पर आते हैं। और उसे अटपटे मामलों से निपटना होगा: एक गोदाम बंद है और उसका परिणाम कभी नहीं आता; एक परिणाम दो बार पहुँचाया जाता है; एक परिणाम आपके हार मानकर ईमेल भेजने के दस मिनट बाद आता है।

इनमें से कोई भी विदेशी नहीं। किसी भी सिस्टम में जहाँ संदेश स्वतंत्र रूप से यात्रा करते हैं, वे सामान्य मामला हैं।

## संदर्भ और प्रभावी कारक

- **संबंधित संदेश आपस में मिले और क्रम से बाहर आते हैं।** aggregator एक मिश्रित stream देखता है और उसे correlation से छाँटना होगा।
- **पूर्णता एक बिज़नेस निर्णय है।** “सभी चार पंक्तियों ने उत्तर दिया” एक नियम है; “दो सेकंड के भीतर सबसे अच्छे तीन quotes” दूसरा; “शाम 6 बजे हमारे पास जो कुछ है” तीसरा।
- **कुछ संदेश कभी नहीं आते।** हमेशा प्रतीक्षा करना memory लीक करता है और ग्राहकों को बिना उत्तर छोड़ता है, इसलिए आपको एक timeout और आंशिक परिणामों के लिए एक नीति चाहिए।
- **संदेश डुप्लिकेट हो सकते हैं।** कम-से-कम-एक-बार डिलीवरी का मतलब है एक ही भाग दो बार दिख सकता है और उसे दो बार नहीं गिना जाना चाहिए।
- **स्टेट को restarts से बचना होगा।** केवल memory में समूह रखने वाला aggregator deploy पर उन्हें खो देता है।
- **देर से आने वालों को एक घर चाहिए।** अपने समूह के जारी होने के बाद आने वाले भाग को एक नया, कभी पूरा न होने वाला समूह शुरू नहीं करना चाहिए।

## समाधान

उस चैनल पर एक Aggregator रखें जहाँ संबंधित संदेश आते हैं। यह correlation identifier से keyed खुले समूहों का एक भंडार रखता है। हर आने वाले संदेश के लिए, यह:

1. **सहसंबंधित करता है**: [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/) पढ़ता है और समूह ढूँढता या बनाता है। अगर समूह पहले से बंद था, तो यह संदेश को देर से आने वाले के रूप में संभालता है (आमतौर पर उसे लॉग करके फेंकता है, या कहीं और route करता है)।
2. **डुप्लिकेट हटाता है**: ऐसे भाग को अनदेखा करता है जिसका message ID उसने पहले से संग्रहीत किया है।
3. **संग्रहीत करता है**: भाग को समूह में और समूह को स्थायी रूप से।
4. **पूर्णता जाँचता है** चुनी रणनीति से।
5. **जारी करता है** पूरा होने पर समूह: एकत्रीकरण एल्गोरिदम से भागों को जोड़ता है, परिणाम प्रकाशित करता है, समूह हटाता है, और correlation ID को बंद के रूप में दर्ज करता है।

एक अलग timer खुले समूहों की जाँच करता है और बहुत देर प्रतीक्षा कर चुके समूहों को जारी (या विफल) करता है।

Hohpe और Woolf कई पूर्णता रणनीतियाँ सूचीबद्ध करते हैं, और आप उन सभी से मिलेंगे:

- **सभी की प्रतीक्षा**: अपेक्षित संख्या में भाग आने पर पूरा। अपेक्षित गिनती आमतौर पर splitter के क्रम metadata से आती है।
- **Timeout**: एक निश्चित समय के बाद पूरा, जो भी आया उसके साथ।
- **पहला सबसे अच्छा**: पहला स्वीकार्य उत्तर आते ही पूरा।
- **ओवरराइड के साथ timeout**: timeout तक प्रतीक्षा, लेकिन अगर पर्याप्त अच्छा उत्तर दिखे तो जल्दी जारी।
- **बाहरी इवेंट**: तब पूरा जब एक अलग संदेश ऐसा कहे, जैसे एक दिन-के-अंत संकेत।

एकत्रीकरण एल्गोरिदम उतना ही विविध है: सबसे अच्छा भाग चुनें (सबसे कम quote), भागों को एक सारांश में संक्षिप्त करें (कुल राशि, औसत), या बाद के मूल्यांकन के लिए उन सभी को एक सूची में इकट्ठा करें।

प्रतिभागी हैं इनपुट चैनल, अपने समूह भंडार के साथ aggregator, पूर्णता रणनीति, एकत्रीकरण फ़ंक्शन, एक timer, और आउटपुट चैनल।

## संरचना

```mermaid
flowchart LR
    IN[(line-results)] --> A{{Aggregator}}
    A <--> ST[(Group store)]
    T[Timeout sweeper] --> A
    A -->|complete group| OUT[(order-confirmations)]
    A -->|timed-out group| OUT
    A -. late or duplicate .-> LOG[Discard and log]
```

कई ऑर्डर के परिणाम एक चैनल पर आपस में मिले आते हैं। aggregator हर एक को एक टिकाऊ भंडार में एक समूह में दर्ज करता है। जब एक समूह अपना पूर्णता नियम पूरा करता है, तो aggregator उसे जोड़ता है और एक पुष्टि प्रकाशित करता है। एक sweeper समय-समय पर बहुत देर प्रतीक्षा कर चुके समूहों को अधूरे के रूप में चिह्नित करके जारी करता है। पहले से बंद समूहों के संदेश, और सटीक डुप्लिकेट, लॉग करके गिराए जाते हैं।

## उदाहरण

नीचे का aggregator भाग टाइप और आउटपुट टाइप पर सामान्य है। यह एक पूर्णता predicate, आंशिक रिलीज़ के साथ एक timeout, message ID से deduplication, और देर से आने वालों के लिए बंद-समूह ट्रैकिंग सपोर्ट करता है। भंडार एक interface है; स्पष्टता के लिए एक in-memory वर्ज़न दिखाया गया है, लेकिन production में आप इसे एक डेटाबेस या broker की अपनी स्टेट से समर्थित करेंगे।

```typescript
export interface Part<T> {
  messageId: string;
  correlationId: string;
  sequence?: { position: number; size?: number; last: boolean };
  body: T;
}

export interface Group<T> {
  correlationId: string;
  parts: Map<string, Part<T>>;
  openedAt: number;
  expectedSize?: number;
}

export interface GroupStore<T> {
  load(correlationId: string): Promise<Group<T> | undefined>;
  save(group: Group<T>): Promise<void>;
  close(correlationId: string): Promise<void>; // removes the group and remembers it as closed
  isClosed(correlationId: string): Promise<boolean>;
  openedBefore(timestamp: number): Promise<Group<T>[]>;
}

export type IsComplete<T> = (group: Group<T>) => boolean;
export type Combine<T, R> = (correlationId: string, parts: T[], complete: boolean, expectedSize?: number) => R;

export const waitForAll = <T>(): IsComplete<T> => (group) =>
  group.expectedSize !== undefined && group.parts.size >= group.expectedSize;

export type AcceptOutcome = "pending" | "released" | "duplicate" | "late";

export class Aggregator<T, R> {
  private readonly now: () => number;

  constructor(
    private readonly options: {
      store: GroupStore<T>;
      isComplete: IsComplete<T>;
      combine: Combine<T, R>;
      emit: (result: R, correlationId: string) => Promise<void>;
      timeoutMs: number;
      now?: () => number;
    },
  ) {
    this.now = options.now ?? Date.now;
  }

  async accept(part: Part<T>): Promise<AcceptOutcome> {
    const { store } = this.options;
    if (await store.isClosed(part.correlationId)) return "late";

    const group = (await store.load(part.correlationId)) ?? {
      correlationId: part.correlationId,
      parts: new Map<string, Part<T>>(),
      openedAt: this.now(),
    };
    if (group.parts.has(part.messageId)) return "duplicate";

    group.parts.set(part.messageId, part);
    if (part.sequence?.size !== undefined) group.expectedSize = part.sequence.size;
    else if (part.sequence?.last) group.expectedSize = part.sequence.position;

    if (this.options.isComplete(group)) {
      await this.release(group, true);
      return "released";
    }
    await store.save(group);
    return "pending";
  }

  /** Call periodically; releases groups that waited longer than the timeout. */
  async sweep(): Promise<number> {
    const stale = await this.options.store.openedBefore(this.now() - this.options.timeoutMs);
    for (const group of stale) await this.release(group, false);
    return stale.length;
  }

  private async release(group: Group<T>, complete: boolean): Promise<void> {
    const ordered = [...group.parts.values()].sort(
      (a, b) => (a.sequence?.position ?? 0) - (b.sequence?.position ?? 0),
    );
    const result = this.options.combine(group.correlationId, ordered.map((p) => p.body), complete, group.expectedSize);
    await this.options.emit(result, group.correlationId);
    await this.options.store.close(group.correlationId);
  }
}

export class InMemoryGroupStore<T> implements GroupStore<T> {
  private readonly open = new Map<string, Group<T>>();
  private readonly closed = new Set<string>();

  async load(id: string) { return this.open.get(id); }
  async save(group: Group<T>) { this.open.set(group.correlationId, group); }
  async close(id: string) { this.open.delete(id); this.closed.add(id); }
  async isClosed(id: string) { return this.closed.has(id); }
  async openedBefore(ts: number) { return [...this.open.values()].filter((g) => g.openedAt < ts); }
}
```

यहाँ यह गोदाम परिणामों को एक ऑर्डर पुष्टि में एकत्र कर रहा है। अगर एक गोदाम 15 मिनट के भीतर कभी उत्तर नहीं देता, तो ग्राहक को फिर भी एक पुष्टि मिलती है, आंशिक के रूप में चिह्नित ताकि ग्राहक सेवा अनुवर्ती कार्रवाई कर सके।

```typescript
interface LineResult {
  lineNumber: number;
  sku: string;
  status: "reserved" | "backordered" | "failed";
  warehouse?: string;
}

interface OrderConfirmation {
  orderId: string;
  complete: boolean;
  shipping: LineResult[];
  backordered: LineResult[];
  failed: LineResult[];
  missingLines: number;
}

declare function publish(channel: string, payload: unknown): Promise<void>;

const confirmations = new Aggregator<LineResult, OrderConfirmation>({
  store: new InMemoryGroupStore<LineResult>(),
  isComplete: waitForAll(),
  timeoutMs: 15 * 60_000,
  combine: (orderId, results, complete, expectedSize) => ({
    orderId,
    complete,
    shipping: results.filter((r) => r.status === "reserved"),
    backordered: results.filter((r) => r.status === "backordered"),
    failed: results.filter((r) => r.status === "failed"),
    missingLines: expectedSize === undefined ? 0 : Math.max(0, expectedSize - results.length),
  }),
  emit: (confirmation) => publish("order-confirmations", confirmation),
});

export async function onLineResult(message: Part<LineResult>): Promise<void> {
  const outcome = await confirmations.accept(message);
  if (outcome === "late") console.warn("late line result discarded", message.messageId);
}

setInterval(() => {
  confirmations.sweep().catch((error: unknown) => console.error("aggregator sweep failed", error));
}, 30_000);
```

तीन विवरण दिखने से अधिक मायने रखते हैं। aggregator स्वयं भागों से अपेक्षित आकार सीखता है, इसलिए उसे splitter तक किसी अलग चैनल की ज़रूरत नहीं। यह बंद correlation IDs दर्ज करता है, इसलिए एक पिछड़ा संदेश एक zombie समूह नहीं खोल सकता जो कभी पूरा न हो। और यह जोड़ने से पहले भागों को स्थिति से sort करता है, इसलिए आउटपुट निर्धारक है भले ही आगमन क्रम न था।

## कब उपयोग करें

- आपने पहले एक संदेश विभाजित किया और बाद में एक संयुक्त परिणाम चाहिए।
- आपने कई उत्तरदाताओं को एक अनुरोध भेजा और उत्तरों को मिलाना या उनमें से चुनना है, जैसे [स्कैटर-गैदर](../स्कैटर-गैदर/) में।
- downstream सिस्टम batches चाहते हैं: उदाहरण के लिए, अलग भुगतान इवेंट को प्रति व्यापारी प्रति दिन एक settlement फ़ाइल में जोड़ें।
- आपको asynchronous उत्तरदाताओं के पार “पहला स्वीकार्य उत्तर” या “एक समय-सीमा के भीतर सबसे अच्छा उत्तर” अर्थ चाहिए।
- संबंधित संदेश एक correlation identifier या कुछ ऐसा ढोते हैं जो एक के रूप में काम कर सके।

## कब उपयोग न करें

- आपको केवल संदेश सही क्रम में चाहिए, जुड़े नहीं। एक [रीसीक्वेंसर](../रीसीक्वेंसर/) उपयोग करें।
- आप निरंतर, असीमित इवेंट streams को समय buckets में जोड़ रहे हैं (उदाहरण के लिए, प्रति मिनट क्लिक)। stream प्रसंस्करण windows, जैसे [विंडोइंग](../विंडोइंग/) में, इवेंट समय, watermarks, और देर से डेटा अधिक मज़बूती से संभालती हैं।
- उत्तर एक अकेले synchronous अनुरोध के भीतर वापस आते हैं। सादे समवर्ती कॉल, जैसे [API कंपोज़िशन](../api-कंपोज़िशन/) या [गेटवे एग्रीगेशन](../गेटवे-एग्रीगेशन/) में, टिकाऊ एकत्रीकरण स्टेट से सरल हैं।
- जोड़ने के बाद, आपको आगे के क़दमों पर निर्णय, क्षतिपूर्ति, या शाखा बनानी है। वह एक [प्रोसेस मैनेजर](../प्रोसेस-मैनेजर/) या [सागा](../सागा/) है, जिसका एक aggregator एक संकीर्ण विशेष मामला है।
- कोई आपको नहीं बता सकता कि एक समूह कब पूरा है। पूर्णता नियम के बिना एक aggregator बस एक timeout तक स्टेट जमा करता है, जो भेस में एक batch job है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| समानांतर या वितरित काम के बाद एक अकेला, सुसंगत परिणाम बहाल करता है | stateful: एक टिकाऊ भंडार, सफ़ाई, और क्षमता योजना चाहिए |
| downstream उपभोक्ता कभी विभाजन नहीं देखते | पूर्णता नियम और timeouts सही करना कठिन है |
| लचीली नीतियाँ सपोर्ट करता है: सभी, पहला, सबसे अच्छा, समय-सीमा से | एक ही समूह पर समवर्तिता को locking या partitioning चाहिए |
| deduplication और देर-से-आगमन प्रबंधन एक जगह रहते हैं | latency लाता है: परिणाम सबसे धीमे भाग की प्रतीक्षा करता है |
| जोड़ने का लॉजिक एक शुद्ध फ़ंक्शन है और टेस्ट करना आसान है | आंशिक परिणाम कठिन निर्णय बिज़नेस पर धकेलते हैं |

केंद्रीय तनाव पूर्णता और समयबद्धता के बीच है। हर भाग की प्रतीक्षा सबसे सटीक परिणाम और सबसे ख़राब latency देती है, और अगर कोई भाग खो जाए तो कोई परिणाम नहीं देती। जल्दी जारी करना तेज़ उत्तर देता है जो ग़लत या अधूरे हो सकते हैं। इसका कोई तकनीकी उत्तर नहीं: बिज़नेस से पूछें कि एक आंशिक परिणाम का क्या मूल्य है और एक ग्राहक कितनी देर प्रतीक्षा कर सकता है, फिर उसे एक timeout और एक “आंशिक” flag के रूप में encode करें जिसे downstream सिस्टम को स्पष्ट रूप से संभालना होगा।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **समवर्ती अपडेट से बचाव करें।** अगर दो उपभोक्ता एक ही समूह के भाग एक साथ संसाधित करते हैं, तो दोनों load, add, और save कर सकते हैं, और एक write जीतता है। इनपुट चैनल को correlation ID से partition करें ताकि एक उपभोक्ता हर समूह का मालिक हो, या समूह रिकॉर्ड पर optimistic concurrency उपयोग करें।
- **स्टेट स्थायी रखें, और उसे सीमित करें।** restarts से बचने वाला भंडार उपयोग करें। बंद-ID markers को एक समझदार अवधि के बाद समाप्त करें, वरना वे बिना सीमा बढ़ेंगे।
- **ठीक एक बार जारी करें।** परिणाम निकालना और समूह बंद करना दो क़दम हैं। अगर आप उनके बीच crash होते हैं, तो समूह फिर से जारी होगा; आउटपुट को idempotent बनाएँ, उदाहरण के लिए correlation ID को आउटपुट के message ID के रूप में उपयोग करके।
- **ख़ाली समूह से सावधान रहें।** अगर एक splitter शून्य भाग बनाता है, तो aggregator कभी कुछ नहीं देखता और कभी नहीं चलता। उसे splitter पर संभालें।
- **timeout सबसे धीमे स्वस्थ उत्तरदाता के सापेक्ष चुनें**, औसत वाले के नहीं, और मापें कि समूह कितनी बार time out होते हैं। एक ऊँची दर का मतलब एक टूटा उत्तरदाता है, tuning समस्या नहीं।
- **जोड़ने का क़दम शुद्ध रखें।** एक ही क्रम में एक ही भाग दिए जाने पर, उसे एक ही आउटपुट देना चाहिए। यह इसे unit-test करना आसान और replays को सुरक्षित बनाता है।
- **एक inject करने योग्य clock से टेस्ट करें।** `now` विकल्प टेस्ट को sleep किए बिना sweeper चलाने के लिए समय आगे बढ़ाने देता है।

## ज्ञात उपयोग

- अपाचे कैमल का `aggregate` processor एक pluggable `AggregationStrategy`, size, timeout, interval, और predicate जैसी पूर्णता शर्तें, और स्थायी स्टेट के लिए एक pluggable `AggregationRepository` उपयोग करता है।
- स्प्रिंग इंटीग्रेशन का aggregator एक `MessageGroupStore`, एक release रणनीति, और एक correlation रणनीति उपयोग करता है, समूह timeouts और देर से आने वाले संदेशों को फेंकने के सपोर्ट के साथ।
- म्यूलसॉफ़्ट का Scatter-Gather router अपने समानांतर routes के परिणामों को एक अकेले संदेश में एकत्र करता है।
- अपाचे फ़्लिंक और काफ़्का Streams जैसे stream processors windowed एकत्रीकरण देते हैं, इस पैटर्न का एक समय-उन्मुख रिश्तेदार।

## संबंधित पैटर्न

- [स्प्लिटर](../स्प्लिटर/): वे भाग बनाता है जिन्हें एक aggregator बाद में फिर से जोड़ता है।
- [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/): aggregator कैसे जानता है कि कौन से संदेश साथ हैं।
- [स्कैटर-गैदर](../स्कैटर-गैदर/): एक अनुरोध प्रसारित करता है और उत्तर इकट्ठा करने के लिए एक aggregator उपयोग करता है।
- [कंपोज़्ड मैसेज प्रोसेसर](../कंपोज़्ड-मैसेज-प्रोसेसर/): splitter, router, और aggregator साथ काम करते हुए।
- [रीसीक्वेंसर](../रीसीक्वेंसर/): यह भी stateful और correlation-चालित, लेकिन संदेशों को जोड़ने के बजाय फिर से क्रमबद्ध करता है।
- [प्रोसेस मैनेजर](../प्रोसेस-मैनेजर/): एक सामान्य stateful समन्वयक; एक aggregator एक विशेष है जो केवल प्रतीक्षा करता और जोड़ता है।
- [विंडोइंग](../विंडोइंग/): stream प्रसंस्करण में समय windows पर एकत्रीकरण।
- [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/): वह deduplication जो aggregator प्रति भाग करता है।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। “Aggregator” पैटर्न, पूर्णता शर्तों और एकत्रीकरण एल्गोरिदम सहित। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe और Bobby Woolf, “Aggregator”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Aggregator.html>
- Apache Camel दस्तावेज़ीकरण, “Aggregate”। <https://camel.apache.org/components/latest/eips/aggregate-eip.html>
- Spring Integration संदर्भ, “Aggregator”। <https://docs.spring.io/spring-integration/reference/aggregator.html>
- Claus Ibsen और Jonathan Anstey, *Camel in Action*, दूसरा संस्करण, Manning, 2018। <https://www.manning.com/books/camel-in-action-second-edition>
- Apache Flink दस्तावेज़ीकरण, “Windows”। <https://nightlies.apache.org/flink/flink-docs-stable/docs/dev/datastream/operators/windows/>
- Microsoft, “Gateway Aggregation pattern”, Azure Architecture Center। synchronous, अनुरोध-समय का चचेरा भाई। <https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-aggregation>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017। अध्याय 11, “Stream Processing”, stateful stream operators के लिए joins, windows, और fault tolerance कवर करता है।
