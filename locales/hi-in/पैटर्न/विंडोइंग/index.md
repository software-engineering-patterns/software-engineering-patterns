---
title: विंडोइंग
slug: विंडोइंग
category: data
kind: pattern
summary: इवेंट्स की एक असीमित stream को सीमित, समय-आधारित समूहों में काटें ताकि आप लगातार aggregate, join, और परिणाम उत्सर्जित कर सकें।
aliases:
  - विंडोइंग
  - खिड़की-विभाजन
  - स्ट्रीम विंडोइंग
  - विंडो-आधारित एकत्रीकरण
  - Windowing
  - Stream windowing
  - Windowed aggregation
tags:
  - stream-processing
  - event-time
  - aggregation
  - data-engineering
related:
  - स्ट्रीम-प्रोसेसिंग
  - वॉटरमार्क
  - कप्पा-आर्किटेक्चर
  - लैम्ब्डा-आर्किटेक्चर
  - मटीरियलाइज़्ड-व्यू
  - चेंज-डेटा-कैप्चर
  - बैकप्रेशर
---
# विंडोइंग

## सारांश

windowing एक असीमित stream के इवेंट्स को सीमित टुकड़ों में समूहित करता है, आमतौर पर समय द्वारा, ताकि ऐसे ऑपरेशनों (योग, गिनतियाँ, औसत, joins, top-N) के पास काम करने के लिए कुछ सीमित हो जिन्हें एक शुरुआत और अंत चाहिए। तीन मुख्य आकार हैं tumbling windows, hopping (sliding) windows, और session windows। हर window इवेंट्स एकत्र करती है, स्थिति में आंशिक aggregates रखती है, और जब सिस्टम तय करता है कि window पूर्ण है तो एक परिणाम उत्सर्जित करती है।

## अन्य नाम

स्ट्रीम विंडोइंग (stream windowing), विंडो-आधारित एकत्रीकरण (windowed aggregation)। कुछ उत्पाद उसके लिए “sliding window” कहते हैं जिसे यह पृष्ठ एक hopping window कहता है, और “sliding” को हर इवेंट के साथ चलने वाली window के लिए आरक्षित रखते हैं।

## उद्देश्य

एक अंतहीन stream पर aggregation को समय (या गिनती) में सीमित करके सुपरिभाषित बनाएँ, और हर इवेंट को उस समय द्वारा windows में सौंपें जब इवेंट हुआ न कि जब वह आया, ताकि परिणाम सही और पुनः उत्पन्न करने योग्य हों भले ही डेटा देर से या क्रम से बाहर आए।

## समस्या

मान लीजिए आप एक card भुगतान platform चलाते हैं और धोखाधड़ी टीम एक सरल नियम माँगती है: किसी भी card को चिह्नित करें जो दस मिनट में पाँच से अधिक ख़रीदारियाँ करे। एक और टीम एक लाइव dashboard पर प्रति merchant प्रति मिनट राजस्व चाहती है। एक तीसरी जानना चाहती है कि ख़रीदार ख़रीदने से पहले कितनी देर browse करते हैं।

एक batch job में ये आसान हैं: कल का डेटा load करें, card और दस-मिनट bucket द्वारा समूहित करें, और गिनें। एक stream पर कोई “कल का डेटा” नहीं। इवेंट्स आना कभी नहीं रुकते, इसलिए “प्रति card ख़रीदारियाँ गिनें” का कोई उत्तर नहीं, केवल अब तक का उत्तर। अगर आप हमेशा के लिए एक चालू योग रखते हैं, तो संख्या असीमित बढ़ती है और आपको पिछले दस मिनटों के बारे में कभी कुछ नहीं बताती। अगर आप संसाधन machine की wall clock उपयोग करते हैं (“पिछले दस मिनटों में जो आया उसे गिनें”), तो उत्तर network देरी, उपभोक्ता lag, और इस पर निर्भर बदलता है कि क्या आप एक bug सुधार के बाद पिछले सप्ताह का डेटा फिर से चला रहे हैं। एक फ़ोन जिसने एक सुरंग में offline रहते हुए तीन ख़रीदारियाँ buffer कीं उन्हें बीस मिनट देर से देता है, और एक processing-time window उन्हें ग़लत bucket में रखती है या धोखाधड़ी पैटर्न को पूरी तरह चूक जाती है।

आपको यह कहने का एक तरीक़ा चाहिए कि “ये इवेंट्स साथ हैं” जो सटीक, सीमित, और इस पर आधारित हो कि चीज़ें वास्तव में कब हुईं।

## संदर्भ और प्रभावी कारक

- **असीमित इनपुट।** एक [stream](https://en.wikipedia.org/wiki/Stream_processing) का कोई अंत नहीं, इसलिए किसी भी aggregate को उसके एक सीमित टुकड़े तक सीमित करना होगा।
- **event time processing time से भिन्न है।** इवेंट्स वह समय ले जाते हैं जब वे हुए; वे बाद में आते हैं, कभी-कभी बहुत बाद में, और क्रम में नहीं।
- **latency मायने रखती है।** dashboards और धोखाधड़ी नियम सेकंडों में परिणाम चाहते हैं, एक रात्रि batch के बाद नहीं।
- **सहीपन भी मायने रखता है।** finance चाहता है कि प्रति-मिनट राजस्व ledger से मेल खाए, देर से आए इवेंट्स सहित।
- **स्थिति memory की लागत लेती है।** हर खुली window हर key के लिए आंशिक aggregates रखती है, और लंबी या अतिव्यापी windows उस स्थिति को कई गुना करती हैं।
- **replays को लाइव runs से सहमत होना चाहिए।** जब आप एक bug सुधार के बाद इतिहास का पुनः संसाधन करते हैं, तो आप वही उत्तर चाहते हैं जो आपको लाइव मिलते।
- **व्यावसायिक प्रश्न अलग आकारों में आते हैं।** निश्चित रिपोर्टिंग अंतराल, सुचारु rolling metrics, और निष्क्रिय समय से अलग गतिविधि विस्फोट हर एक को एक अलग window आकार चाहिए।

## समाधान

एक **window assigner** के साथ stream को विभाजित करें, प्रति-window स्थिति रखें, और हर window को तब fire करें जब एक **trigger** कहे कि वह तैयार है। आवंटन को **event time** पर आधारित करें, इवेंट के अंदर का timestamp, ताकि वही इनपुट हमेशा उन्हीं windows में उतरे चाहे वह कब संसाधित हो।

सामान्य window आकार हैं:

- **Tumbling windows।** निश्चित आकार, कोई ओवरलैप नहीं, कोई अंतराल नहीं: 12:00 से 12:01, 12:01 से 12:02। हर इवेंट ठीक एक window का है। प्रति मिनट राजस्व जैसे रिपोर्टिंग अंतरालों के लिए उनका उपयोग करें।
- **Hopping windows।** निश्चित आकार, एक छोटे क़दम से आगे बढ़ती: दस मिनट लंबी, हर मिनट शुरू होती। हर इवेंट आकार भाग क़दम windows (यहाँ दस) का है। “पिछले दस मिनटों में ख़रीदारियाँ, हर मिनट अपडेट” जैसे rolling metrics के लिए उनका उपयोग करें। Apache Beam और Apache Flink इन्हें sliding windows कहते हैं।
- **Session windows।** परिवर्तनशील आकार, प्रति key, निष्क्रियता के एक अंतराल से बंद: एक session तब समाप्त होता है जब एक उपयोगकर्ता ने तीस मिनट तक कुछ नहीं किया। sessions तब merge होते हैं जब एक नया इवेंट उनमें से दो को जोड़ता है।
- **कस्टम triggers के साथ global window।** प्रति key सभी समय के लिए एक window, एक गिनती या एक timer पर fire होती। एक बचाव मार्ग के रूप में उपयोगी, शायद ही कभी पहली पसंद।
- **Count windows।** एक समय अवधि के बजाय “हर 100 इवेंट्स”। सरल, लेकिन परिणाम आगमन क्रम पर निर्भर करते हैं और उन पर तर्क करना कठिन है।

प्रतिभागी हैं:

- **Window assigner**: एक इवेंट के timestamp को शून्य या अधिक windows से map करता है।
- **Window स्थिति**: प्रति key और window, एक आंशिक aggregate (जहाँ संभव हो, इवेंट्स की एक सूची के बजाय एक चालू योग)।
- **Aggregation फ़ंक्शन**: `init`, `add`, और, sessions के लिए, `merge` के साथ एक वृद्धिशील fold।
- **Trigger**: तय करता है कि कब उत्सर्जित करना है। आमतौर पर “[वॉटरमार्क](../वॉटरमार्क/) window के अंत को पार कर गया है”, कभी-कभी जल्दी अनुमानित परिणामों या देर से updates के साथ।
- **देरी नीति**: उस इवेंट के साथ क्या करें जिसकी window पहले ही fire हो चुकी: उसे गिराएँ, उसे एक पार्श्व output में भेजें, या परिणाम अपडेट करें।

windowing उत्तर देता है कि event time में *कहाँ* हर परिणाम की गणना होती है। watermark उत्तर देता है कि processing time में उसे उत्सर्जित करना *कब* सुरक्षित है। आपको दोनों चाहिए, यही कारण है कि वे अलग catalog प्रविष्टियाँ हैं।

## संरचना

```mermaid
flowchart LR
    Source["Event source<br/>(Kafka topic, Kinesis stream)"] --> Assign["Window assigner<br/>tumbling / hopping / session"]
    Assign --> State["Per-key, per-window state<br/>(partial aggregates)"]
    WM["Watermark<br/>(event-time progress)"] --> Trigger["Trigger"]
    State --> Trigger
    Trigger -->|"window complete"| Sink["Results sink<br/>(table, topic, dashboard)"]
    Trigger -->|"late event"| Late["Side output or update"]
```

इवेंट्स किसी सार्थक चीज़ (card, merchant, उपयोगकर्ता) द्वारा keyed प्रवेश करते हैं। assigner इवेंट timestamp पढ़ता है और इवेंट को एक window (tumbling), कई (hopping), या एक नए session में रखता है जो मौजूदा के साथ merge हो सकता है। केवल आंशिक aggregate संग्रहीत होता है। trigger event-time प्रगति देखता है, और जब watermark एक window के अंत को पार करता है तो यह परिणाम उत्सर्जित करता है और स्थिति मुक्त करता है। अपनी window fire होने के बाद आने वाले इवेंट्स चुपचाप खोने के बजाय एक देरी नीति को जाते हैं।

## उदाहरण

निम्नलिखित TypeScript event-time window assigners, एक वृद्धिशील windowed aggregator, और एक session windower लागू करता है। यह वह तर्क है जो Flink, Beam, और Kafka Streams जैसे frameworks देते हैं; इसे लिखना ठीक-ठीक दिखाता है कि वे frameworks स्थिति में क्या रखते हैं।

```typescript
/** A half-open event-time interval [start, end), in epoch milliseconds. */
export interface TimeWindow {
  readonly start: number;
  readonly end: number;
}

export interface WindowAssigner {
  assign(timestamp: number): TimeWindow[];
}

const floorTo = (ts: number, step: number, offset = 0): number =>
  ts - ((((ts - offset) % step) + step) % step);

export class TumblingWindows implements WindowAssigner {
  constructor(private readonly sizeMs: number, private readonly offsetMs = 0) {}

  assign(timestamp: number): TimeWindow[] {
    const start = floorTo(timestamp, this.sizeMs, this.offsetMs);
    return [{ start, end: start + this.sizeMs }];
  }
}

export class HoppingWindows implements WindowAssigner {
  constructor(private readonly sizeMs: number, private readonly advanceMs: number) {
    if (sizeMs % advanceMs !== 0) throw new Error("size must be a multiple of advance");
  }

  assign(timestamp: number): TimeWindow[] {
    const windows: TimeWindow[] = [];
    for (let start = floorTo(timestamp, this.advanceMs); start > timestamp - this.sizeMs; start -= this.advanceMs) {
      windows.push({ start, end: start + this.sizeMs });
    }
    return windows;
  }
}

export interface Aggregation<E, A> {
  init(): A;
  add(acc: A, event: E): A;
  merge(a: A, b: A): A;
}

export interface WindowResult<A> {
  key: string;
  window: TimeWindow;
  value: A;
}

interface Pane<A> {
  window: TimeWindow;
  acc: A;
}

export class WindowedAggregator<E, A> {
  private readonly panes = new Map<string, Pane<A>>(); // "key|start|end" -> pane
  private watermark = Number.NEGATIVE_INFINITY;
  lateEvents = 0;

  constructor(
    private readonly assigner: WindowAssigner,
    private readonly keyOf: (event: E) => string,
    private readonly timeOf: (event: E) => number,
    private readonly aggregation: Aggregation<E, A>,
    private readonly emit: (result: WindowResult<A>) => void,
  ) {}

  add(event: E): void {
    const key = this.keyOf(event);
    for (const window of this.assigner.assign(this.timeOf(event))) {
      if (window.end <= this.watermark) {
        this.lateEvents++; // window already fired; a real system might route this to a side output
        continue;
      }
      const id = `${key}|${window.start}|${window.end}`;
      const pane = this.panes.get(id) ?? { window, acc: this.aggregation.init() };
      pane.acc = this.aggregation.add(pane.acc, event);
      this.panes.set(id, pane);
    }
  }

  /** Called when the watermark advances: fire and discard every window that is now complete. */
  advanceWatermark(watermark: number): void {
    if (watermark <= this.watermark) return;
    this.watermark = watermark;
    const ready = [...this.panes.entries()]
      .filter(([, pane]) => pane.window.end <= watermark)
      .sort(([, a], [, b]) => a.window.end - b.window.end);
    for (const [id, pane] of ready) {
      this.panes.delete(id);
      this.emit({ key: id.split("|")[0], window: pane.window, value: pane.acc });
    }
  }
}

export class SessionWindower<E, A> {
  private readonly sessions = new Map<string, Pane<A>[]>();
  private watermark = Number.NEGATIVE_INFINITY;

  constructor(
    private readonly gapMs: number,
    private readonly keyOf: (event: E) => string,
    private readonly timeOf: (event: E) => number,
    private readonly aggregation: Aggregation<E, A>,
    private readonly emit: (result: WindowResult<A>) => void,
  ) {}

  add(event: E): void {
    const key = this.keyOf(event);
    const ts = this.timeOf(event);
    if (ts + this.gapMs <= this.watermark) return; // too late to open or extend a session

    let merged: Pane<A> = {
      window: { start: ts, end: ts + this.gapMs },
      acc: this.aggregation.add(this.aggregation.init(), event),
    };
    const keep: Pane<A>[] = [];
    for (const s of this.sessions.get(key) ?? []) {
      const overlaps = s.window.start < merged.window.end && merged.window.start < s.window.end;
      if (!overlaps) {
        keep.push(s);
        continue;
      }
      merged = {
        window: {
          start: Math.min(s.window.start, merged.window.start),
          end: Math.max(s.window.end, merged.window.end),
        },
        acc: this.aggregation.merge(s.acc, merged.acc),
      };
    }
    keep.push(merged);
    this.sessions.set(key, keep);
  }

  advanceWatermark(watermark: number): void {
    this.watermark = Math.max(this.watermark, watermark);
    for (const [key, list] of this.sessions) {
      const open = list.filter((s) => s.window.end > this.watermark);
      for (const s of list) if (s.window.end <= this.watermark) this.emit({ key, window: s.window, value: s.acc });
      if (open.length) this.sessions.set(key, open);
      else this.sessions.delete(key);
    }
  }
}
```

यहाँ धोखाधड़ी नियम और एक browsing-session metric जुड़े हैं। production में watermark स्रोत से आता है ([वॉटरमार्क](../वॉटरमार्क/) देखें); यहाँ उदाहरण को आत्मनिर्भर रखने के लिए इसे हाथ से आगे बढ़ाया गया है।

```typescript
interface CardPayment {
  cardId: string;
  merchantId: string;
  amountCents: number;
  occurredAt: number; // event time from the terminal, not arrival time
}

interface PageView {
  userId: string;
  path: string;
  occurredAt: number;
}

const MINUTE = 60_000;

const countPayments: Aggregation<CardPayment, number> = {
  init: () => 0,
  add: (n) => n + 1,
  merge: (a, b) => a + b,
};

const fraudCheck = new WindowedAggregator<CardPayment, number>(
  new HoppingWindows(10 * MINUTE, MINUTE),
  (p) => p.cardId,
  (p) => p.occurredAt,
  countPayments,
  ({ key, window, value }) => {
    if (value > 5) console.warn(`card ${key}: ${value} payments in [${new Date(window.start).toISOString()}, +10m)`);
  },
);

const sessions = new SessionWindower<PageView, { views: number; paths: Set<string> }>(
  30 * MINUTE,
  (v) => v.userId,
  (v) => v.occurredAt,
  {
    init: () => ({ views: 0, paths: new Set<string>() }),
    add: (acc, v) => ({ views: acc.views + 1, paths: new Set([...acc.paths, v.path]) }),
    merge: (a, b) => ({ views: a.views + b.views, paths: new Set([...a.paths, ...b.paths]) }),
  },
  ({ key, window, value }) =>
    console.log(`user ${key}: ${value.views} views over ${(window.end - window.start) / MINUTE} min`),
);

const t0 = Date.UTC(2026, 5, 1, 12, 0);
for (let i = 0; i < 7; i++) {
  fraudCheck.add({ cardId: "card-42", merchantId: "m-9", amountCents: 1_999, occurredAt: t0 + i * 45_000 });
}
sessions.add({ userId: "u-7", path: "/shoes", occurredAt: t0 });
sessions.add({ userId: "u-7", path: "/cart", occurredAt: t0 + 20 * MINUTE });

fraudCheck.advanceWatermark(t0 + 11 * MINUTE); // fires the windows that ended by 12:11
sessions.advanceWatermark(t0 + 51 * MINUTE);   // session ended at 12:50, so it fires
```

तीन विवरण मायने रखते हैं। timestamps भुगतान terminal से आते हैं, इसलिए अगले सप्ताह उन्हीं इवेंट्स को फिर से चलाना वही windows देता है। प्रति window स्थिति एक संख्या है, भुगतानों की सूची नहीं, जो memory को इवेंट मात्रा के बजाय keys गुणा खुली windows के अनुपात में रखती है। और session windower अतिव्यापी sessions को merge करता है, यही कारण है कि उसके aggregation को एक `merge` फ़ंक्शन चाहिए।

## कब उपयोग करें

- आप एक असीमित stream पर aggregate या join करते हैं और व्यावसायिक प्रश्न का एक स्वाभाविक समय दायरा है: प्रति मिनट, प्रति घंटा, पिछले दस मिनट, प्रति visit।
- इवेंट्स देर से या क्रम से बाहर आ सकते हैं, और आप इस पर आधारित परिणाम चाहते हैं कि चीज़ें कब हुईं।
- आपको dashboards, चेतावनी, धोखाधड़ी नियमों, या Internet of Things (IoT) telemetry के लिए लगभग-real-time metrics चाहिए।
- आप चाहते हैं कि ऐतिहासिक डेटा का पुनः संसाधन लाइव pipeline जैसे ही परिणाम दे, जैसे एक [कप्पा आर्किटेक्चर](../कप्पा-आर्किटेक्चर/) में।
- आप दो streams जोड़ रहे हैं (clicks के साथ impressions, shipments के साथ ऑर्डर) और सीमित करना है कि आप एक मिलान के लिए कितनी देर प्रतीक्षा करते हैं।

## कब उपयोग न करें

- प्रश्न पूरे इतिहास के बारे में है, जैसे एक ग्राहक का आजीवन ख़र्च। इसके बजाय एक चालू aggregate या एक [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/) रखें।
- डेटा सीमित है और batches में आता है जिन्हें आप बाद में संसाधित कर सकते हैं। एक table पर एक सादा `GROUP BY` सरल है।
- आपको एक entity का वर्तमान मान चाहिए (एक खाता शेष, एक inventory गिनती), एक समय-सीमित सारांश नहीं। वह एक table या स्थिति भंडार है, window नहीं।
- आगमन द्वारा क्रम वही है जो व्यवसाय का वास्तव में अर्थ है, उदाहरण के लिए अनुरोधों को rate limit करना जैसे server उन्हें प्राप्त करता है। processing-time तर्क वहाँ सरल और सही है।
- एक लंबे आकार पर एक बहुत छोटे क़दम वाली hopping windows (हर सेकंड आगे बढ़ती एक 24-घंटे window) प्रति इवेंट दसियों हज़ार windows बनाएँगी। एक अलग संरचना उपयोग करें, जैसे read पर जोड़े जाने वाले पूर्व-aggregated buckets।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| एक अंतहीन stream को सीमित, उत्तर देने योग्य प्रश्नों में बदलता है | प्रति key और window स्थिति जोड़ता है जिसे checkpoint और पुनर्स्थापित करना होगा |
| event-time windows replays में पुनः उत्पन्न करने योग्य परिणाम देती हैं | एक watermark रणनीति और एक देरी नीति चाहिए, दोनों tune करने में कठिन |
| वृद्धिशील aggregation memory को छोटा रखता है | कुछ aggregates (सटीक अलग गिनतियाँ, medians) एक छोटे accumulator में नहीं घटते |
| window आकार सीधे व्यावसायिक प्रश्नों से map होते हैं | hopping windows काम को आकार भाग क़दम से गुणा करती हैं |
| session windows निश्चित सीमाओं के बिना उपयोगकर्ता व्यवहार पकड़ती हैं | session merges स्थिति को जटिल बनाते हैं और परिणामों को समझाना कठिन बनाते हैं |

केंद्रीय तनाव latency, पूर्णता, और लागत के बीच है, वही तीन-तरफ़ा सौदा जिसे Dataflow Model शोध-पत्र अपने केंद्र में रखता है। छोटी windows और जल्दी firing ताज़ा संख्याएँ देती हैं जो बाद में संशोधित हो सकती हैं। पिछड़ने वालों के लिए अधिक प्रतीक्षा पूर्ण संख्याएँ देती है जो देर से आती हैं। windows को अधिक देर खुला रखना, या कई अतिव्यापी रखना, memory की लागत लेता है। पूछे जा रहे प्रश्न से window आकार चुनें, फिर तय करें कि आप कितनी देर होने को तैयार हैं, और डेटा के क्रम में आने की आशा करने के बजाय उस विकल्प को trigger और देरी नीति में स्पष्ट करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **वृद्धिशील aggregation को प्राथमिकता दें।** एक accumulator संग्रहीत करें, इवेंट्स नहीं। जब aggregate वृद्धिशील नहीं हो सकता (एक percentile, एक अलग गिनती), तो HyperLogLog या t-digest जैसे एक sketch पर विचार करें।
- **windows को जान-बूझकर संरेखित करें।** epoch से संरेखित tumbling windows हर key की windows को उन्हीं सीमाओं पर रखती हैं, जो हर सीमा पर output के विस्फोट उत्पन्न करता है। अधिकांश frameworks समय क्षेत्रों के लिए एक offset स्वीकार करते हैं (स्थानीय मध्यरात्रि से संरेखित एक दैनिक window)।
- **windows को अर्ध-खुले अंतरालों के रूप में मानें।** `[start, end)` ठीक एक सीमा पर उतरने वाले इवेंट की दोहरी गिनती से बचाता है।
- **देर से आए डेटा पर पहले से निर्णय लें।** विकल्प हैं गिराएँ, गिनें और गिराएँ, पार्श्व output, या अनुमत देरी जो एक अपडेट परिणाम को फिर से fire करती है। अगर आप अंतिम चुनते हैं तो downstream उपभोक्ताओं को updates संभालने होंगे, आमतौर पर key और window पर upsert करके।
- **स्थिति वृद्धि पर नज़र रखें।** लाखों उपयोगकर्ताओं के लिए sessions, या लंबी hopping windows, memory समाप्त कर सकती हैं। एक स्थिति backend उपयोग करें जो disk पर फैलता है (Flink इसके लिए RocksDB उपयोग करता है) और स्थिति आकार की निगरानी करें।
- **एक नियंत्रणीय घड़ी के साथ परखें।** स्पष्ट timestamps के साथ इवेंट्स दें और watermark को हाथ से आगे बढ़ाएँ, जैसा उदाहरण करता है। हर test में क्रम से बाहर और देर से आए इवेंट्स शामिल करें।
- **processing-time windows केवल उद्देश्य से उपयोग करें।** वे “प्रति सेकंड उपभोग किए संदेश” जैसे परिचालन metrics के लिए ठीक हैं, जहाँ आगमन ही आपका अर्थ है।

## ज्ञात उपयोग

- अपाचे Flink keyed streams पर tumbling, sliding, session, और global windows देता है, triggers, evictors, और अनुमत देरी के साथ।
- अपाचे Beam, और उसे चलाने वाला Google Cloud Dataflow, Dataflow Model पर आधारित fixed, sliding, और session windows देता है।
- काफ़्का Streams देर से आए records के लिए एक grace अवधि के साथ tumbling, hopping, sliding, और session windows का समर्थन करता है।
- एज़्योर Stream Analytics tumbling, hopping, sliding, session, और snapshot windows को SQL फ़ंक्शनों के रूप में उजागर करता है।
- स्पार्क Structured Streaming watermarks के साथ event-time columns पर `window()` और `session_window()` द्वारा समूहित करता है।

## संबंधित पैटर्न

- [स्ट्रीम प्रोसेसिंग](../स्ट्रीम-प्रोसेसिंग/): व्यापक पैटर्न; windowing वह है जिससे stream processors aggregation को सीमित बनाते हैं।
- [वॉटरमार्क](../वॉटरमार्क/): तय करता है कि एक event-time window fire करने के लिए कब पर्याप्त पूर्ण है; windowing तय करता है कि एक इवेंट किस window का है।
- [कप्पा आर्किटेक्चर](../कप्पा-आर्किटेक्चर/): event-time windows पर निर्भर करता है ताकि log फिर से चलाना पिछले परिणामों को पुनः उत्पन्न करे।
- [लैम्ब्डा आर्किटेक्चर](../लैम्ब्डा-आर्किटेक्चर/): एक windowed speed परत को एक batch परत के साथ जोड़ता है जो बाद में उसे सुधारती है।
- [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/): window परिणामों के लिए एक सामान्य sink, और विकल्प जब आपको सभी-समय aggregates चाहिए।
- [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/): windowed की जा रही इवेंट streams का एक बार-बार स्रोत।
- [बैकप्रेशर](../बैकप्रेशर/): एक धीमे windowed aggregation को अभिभूत होने से रोकता है जब इनपुट उससे आगे निकल जाए।

## संदर्भ और आगे पढ़ने के लिए

- Tyler Akidau, Slava Chernyak, और Reuven Lax, *Streaming Systems: The What, Where, When, and How of Large-Scale Data Processing*, O'Reilly Media, 2018। अध्याय 2 और 4 windowing को गहराई से कवर करते हैं।
- Tyler Akidau et al., “The Dataflow Model: A Practical Approach to Balancing Correctness, Latency, and Cost in Massive-Scale, Unbounded, Out-of-Order Data Processing”, *Proceedings of the VLDB Endowment* 8(12), 2015। <https://doi.org/10.14778/2824032.2824076>
- Tyler Akidau, “The world beyond batch: Streaming 101”, O'Reilly Radar, 2015। <https://www.oreilly.com/radar/the-world-beyond-batch-streaming-101/>
- Tyler Akidau, “The world beyond batch: Streaming 102”, O'Reilly Radar, 2016। <https://www.oreilly.com/radar/the-world-beyond-batch-streaming-102/>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, अध्याय 11, “Stream Processing”। <https://dataintensive.net/>
- Apache Flink दस्तावेज़ीकरण, “Windows”। <https://nightlies.apache.org/flink/flink-docs-stable/docs/dev/datastream/operators/windows/>
- Apache Beam दस्तावेज़ीकरण, “Beam Programming Guide”, windowing पर खंड। <https://beam.apache.org/documentation/programming-guide/>
- Apache Kafka दस्तावेज़ीकरण, “Streams DSL”, windowing पर खंड। <https://kafka.apache.org/documentation/streams/developer-guide/dsl-api.html>
- Microsoft, “Introduction to Stream Analytics windowing functions”, Azure दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/azure/stream-analytics/stream-analytics-window-functions>
