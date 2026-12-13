---
title: वॉटरमार्क
slug: वॉटरमार्क
category: data
kind: pattern
summary: ट्रैक करें कि एक stream में event time कितना आगे बढ़ा है, ताकि operators जानें कि एक समय window उत्सर्जित करने के लिए कब पर्याप्त पूर्ण है और कौन सा डेटा देर से गिना जाता है।
aliases:
  - वॉटरमार्क
  - जलचिह्न
  - इवेंट-टाइम वॉटरमार्क
  - लो वॉटरमार्क
  - Watermark
  - Event-time watermark
  - Low watermark
tags:
  - stream-processing
  - event-time
  - late-data
  - data-engineering
related:
  - विंडोइंग
  - स्ट्रीम-प्रोसेसिंग
  - कप्पा-आर्किटेक्चर
  - लैम्ब्डा-आर्किटेक्चर
  - चेंज-डेटा-कैप्चर
  - बैकप्रेशर
---
# वॉटरमार्क

## सारांश

एक watermark एक timestamp है जो डेटा के साथ एक stream processing pipeline से बहता है और दावा करता है “इससे पहले के event time वाले और इवेंट्स अपेक्षित नहीं हैं”। operators इसका उपयोग यह तय करने के लिए करते हैं कि एक event-time window कब बंद की जा सकती है और उसका परिणाम उत्सर्जित किया जा सकता है, और उसके पीछे आने वाली किसी भी चीज़ को देर से वर्गीकृत करने के लिए। एक watermark पूर्णता के बारे में एक निर्णय है, गारंटी नहीं, इसलिए एक अच्छा डिज़ाइन इसे उन पिछड़ने वालों के लिए एक स्पष्ट नीति के साथ जोड़ता है जिन्हें यह ग़लत करता है।

## अन्य नाम

इवेंट-टाइम वॉटरमार्क (event-time watermark), लो वॉटरमार्क (low watermark)। वृद्धिशील batch loads में उपयोग किए “high-water mark” (अब तक कॉपी की सबसे बड़ी key या timestamp) से असंबंधित, हालाँकि विचार मेल खाते हैं: दोनों प्रगति को एक अकेले मान के रूप में सारांशित करते हैं।

## उद्देश्य

एक pipeline में हर operator को event-time प्रगति का एक साझा, एकदिश बढ़ता अनुमान दें, ताकि समय-आधारित गणनाएँ हमेशा प्रतीक्षा करने के बजाय एक पूर्वानुमेय क्षण पर परिणाम उत्पन्न कर सकें, और ताकि देर से आया डेटा चुपचाप मिलाए या खोए जाने के बजाय जान-बूझकर पहचाना और संभाला जाए।

## समस्या

एक उपयोगिता कंपनी बीस लाख smart बिजली meters से readings Kafka में stream करती है। हर reading वह समय ले जाती है जब meter ने उसे लिया। billing टीम प्रति meter प्रति 15-मिनट अंतराल खपत चाहती है, और grid operators हर अंतराल समाप्त होने के एक मिनट के भीतर प्रति substation वही योग चाहते हैं।

pipeline meter timestamp पर tumbling 15-मिनट windows उपयोग करती है ([विंडोइंग](../विंडोइंग/) देखें)। प्रश्न यह है कि 12:00 से 12:15 का योग कब उत्सर्जित करें। server घड़ी के अनुसार 12:15 पर नहीं: meters अपने uploads batch करते हैं, cellular links गिरते हैं, एक Kafka partition दूसरों से पीछे है, और 12:14:58 पर ली गई एक reading 12:16 पर आ सकती है या, ख़राब reception वाले एक तहख़ाने में एक meter से, 13:40 पर। बहुत जल्दी उत्सर्जित करें और योग ग़लत हैं। “सभी” डेटा की प्रतीक्षा करें और आप हमेशा प्रतीक्षा करते हैं, क्योंकि एक असीमित stream पर आप नहीं जान सकते कि अंतिम 12:14 reading आ गई है।

बदतर, एक bug सुधार के बाद पिछले महीने के डेटा के replay के दौरान, server घड़ी event time के बारे में कुछ नहीं कहती: पूरे दिन की readings कुछ मिनटों में बह जाती हैं। आपको “समय” की एक धारणा चाहिए जो स्वयं डेटा से आए।

## संदर्भ और प्रभावी कारक

- **event time और processing time अलग होते हैं।** उनके बीच का अंतर (skew) स्रोत द्वारा, partition द्वारा, और दिन भर में भिन्न होता है।
- **पूर्णता सामान्यतः अज्ञेय है।** कुछ इनपुट, जैसे क्रमित timestamps वाली एक log file, एक पूर्ण अनुमान की अनुमति देते हैं। अधिकांश वास्तविक स्रोत नहीं।
- **ताज़गी का मूल्य है।** grid operator कल के 100 प्रतिशत उत्तर की तुलना में अभी एक 99.5 प्रतिशत उत्तर पसंद करता है।
- **सहीपन का भी मूल्य है।** billing को अंततः हर reading शामिल करनी होगी।
- **partitions असमान रूप से आगे बढ़ते हैं।** एक धीमा या निष्क्रिय partition भोलेपन से संभालने पर downstream सब कुछ रोक सकता है।
- **स्थिति मुक्त करनी होगी।** पिछड़ने वालों की प्रतीक्षा में खुली रखी हर window memory की लागत लेती है।
- **replays को लाइव runs की तरह व्यवहार करना चाहिए।** wall-clock समय से बँधा तर्क एक replay के दौरान अलग व्यवहार करता है।

## समाधान

स्रोत के पास एक watermark उत्पन्न करें और उसे [dataflow](https://en.wikipedia.org/wiki/Dataflow_programming) graph के ज़रिए प्रसारित करें। मान *W* वाला एक watermark एक वादा है, पूर्ण या अनुमानित, कि operator *W* से पहले के timestamps वाले और इवेंट्स नहीं देखेगा। operators उन event-time windows को fire करते हैं जिनका अंत *W* पर या उससे पहले है, और *W* से नीचे timestamp के साथ बाद में आने वाली किसी भी चीज़ को देर से मानते हैं।

दो प्रकार हैं:

- **पूर्ण watermarks** तब संभव हैं जब स्रोत आपको पूरा ज्ञान दे, उदाहरण के लिए एक अकेला क्रमित log या एक विभाजित स्रोत जहाँ हर partition timestamp क्रम में है। कुछ भी कभी देर से नहीं होता।
- **अनुमानित watermarks** अनुमान हैं। सबसे सामान्य है *bounded out-of-orderness*: watermark अब तक देखे सबसे बड़े event time से एक निश्चित विलंब से पीछे चलता है, जैसे 30 सेकंड। स्मार्ट स्रोत अपने इनपुट के बारे में ज्ञान उपयोग करते हैं, जैसे एक directory में सबसे पुरानी असंसाधित file या एक queue में backlog। अनुमानित watermarks बहुत तेज़ (इवेंट्स उनके पीछे आते हैं और देर से होते हैं) या बहुत धीमे (परिणाम विलंबित होते हैं) हो सकते हैं।

प्रतिभागी हैं:

- **Watermark generator**: स्रोत पर, प्रति partition, देखे timestamps और स्रोत metadata से watermark की गणना करता है।
- **Watermark combiner**: जहाँ भी streams merge होती हैं (कई partitions, एक join, एक union), संयुक्त watermark इनपुट का *न्यूनतम* है, क्योंकि सबसे धीमा इनपुट सीमित करता है कि क्या वादा किया जा सकता है।
- **निष्क्रियता detector**: एक partition को निष्क्रिय चिह्नित करता है जिसने कुछ समय से कुछ उत्पन्न नहीं किया, ताकि वह न्यूनतम को रोकना बंद करे।
- **Event-time operators और triggers**: जब watermark उन्हें पार करता है तो windows और timers fire करते हैं।
- **देरी नीति**: एक अनुमत-देरी क्षितिज जिसके दौरान देर से आए इवेंट्स पहले से fire हुए परिणामों को अपडेट करते हैं, और उससे बाद की किसी भी चीज़ के लिए एक पार्श्व output।

watermarks को कभी पीछे नहीं जाना चाहिए। एक operator जो पहले से देखे से कम मान प्राप्त करता है उसे अनदेखा करता है।

## संरचना

```mermaid
flowchart LR
    P0["Partition 0<br/>wm = max(ts) - delay"] --> C["Combiner<br/>min over active partitions"]
    P1["Partition 1<br/>wm = max(ts) - delay"] --> C
    P2["Partition 2 (idle)<br/>excluded"] -.-> C
    C -->|"watermark W"| Op["Window operator"]
    Op -->|"window ended by W: on-time result"| Out["Results"]
    Op -->|"late, within allowed lateness: updated result"| Out
    Op -->|"later than allowed lateness"| Side["Late side output"]
```

हर partition reader अपने देखे timestamps से अपना watermark निकालता है। combiner उन partitions पर न्यूनतम लेता है जो अभी भी सक्रिय हैं, इसलिए एक धीमा partition परिणामों में (सही ढंग से) देरी करता है जबकि एक ख़ाली partition उन्हें हमेशा के लिए नहीं रोकता। window operator हर window को एक बार उत्सर्जित करता है जब watermark उसके अंत को पार करता है, देर से आए इवेंट्स सोखने और सुधार उत्सर्जित करने के लिए window की स्थिति थोड़ी देर और रखता है, फिर उसे गिराता है और उससे बाद की किसी भी चीज़ को audit या batch मरम्मत के लिए एक पार्श्व output में भेजता है।

## उदाहरण

नीचे का TypeScript निष्क्रियता पहचान के साथ प्रति-partition bounded out-of-orderness watermarks, और अनुमत देरी के साथ एक 15-मिनट window operator लागू करता है। frameworks दोनों देते हैं; उद्देश्य उन नियमों को दिखाना है जिनका वे पालन करते हैं।

```typescript
export class BoundedOutOfOrderness {
  private maxTimestamp = Number.NEGATIVE_INFINITY;

  constructor(private readonly maxDelayMs: number) {}

  observe(eventTime: number): void {
    this.maxTimestamp = Math.max(this.maxTimestamp, eventTime);
  }

  /** Events at or below this time are not expected any more. */
  current(): number {
    return this.maxTimestamp - this.maxDelayMs - 1;
  }
}

interface PartitionState {
  generator: BoundedOutOfOrderness;
  lastActivity: number; // processing time
}

export class PartitionedWatermark {
  private readonly partitions = new Map<number, PartitionState>();
  private emitted = Number.NEGATIVE_INFINITY;

  constructor(
    private readonly maxDelayMs: number,
    private readonly idleTimeoutMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  observe(partition: number, eventTime: number): void {
    let state = this.partitions.get(partition);
    if (!state) {
      state = { generator: new BoundedOutOfOrderness(this.maxDelayMs), lastActivity: 0 };
      this.partitions.set(partition, state);
    }
    state.generator.observe(eventTime);
    state.lastActivity = this.now();
  }

  /** Minimum over active partitions; never moves backward. */
  current(): number {
    const active = [...this.partitions.values()].filter(
      (p) => this.now() - p.lastActivity < this.idleTimeoutMs,
    );
    if (active.length > 0) {
      const candidate = Math.min(...active.map((p) => p.generator.current()));
      this.emitted = Math.max(this.emitted, candidate);
    }
    return this.emitted; // all idle: hold the watermark where it is
  }
}

export type WindowOutput =
  | { kind: "on-time" | "late-update"; meterId: string; windowStart: number; kwh: number }
  | { kind: "dropped"; meterId: string; eventTime: number; kwh: number };

export class MeterIntervalTotals {
  private readonly totals = new Map<string, { meterId: string; windowStart: number; kwh: number; fired: boolean }>();
  private watermark = Number.NEGATIVE_INFINITY;

  constructor(
    private readonly windowMs: number,
    private readonly allowedLatenessMs: number,
    private readonly output: (result: WindowOutput) => void,
  ) {}

  add(meterId: string, eventTime: number, kwh: number): void {
    const windowStart = eventTime - (eventTime % this.windowMs);
    const windowEnd = windowStart + this.windowMs;
    if (windowEnd + this.allowedLatenessMs <= this.watermark) {
      this.output({ kind: "dropped", meterId, eventTime, kwh }); // state is gone; send to repair job
      return;
    }
    const id = `${meterId}|${windowStart}`;
    const entry = this.totals.get(id) ?? { meterId, windowStart, kwh: 0, fired: false };
    entry.kwh += kwh;
    this.totals.set(id, entry);
    if (entry.fired) this.output({ kind: "late-update", meterId, windowStart, kwh: entry.kwh });
  }

  onWatermark(watermark: number): void {
    if (watermark <= this.watermark) return;
    this.watermark = watermark;
    for (const [id, entry] of this.totals) {
      const windowEnd = entry.windowStart + this.windowMs;
      if (!entry.fired && windowEnd <= watermark) {
        entry.fired = true;
        this.output({ kind: "on-time", meterId: entry.meterId, windowStart: entry.windowStart, kwh: entry.kwh });
      }
      if (windowEnd + this.allowedLatenessMs <= watermark) this.totals.delete(id); // free state
    }
  }
}
```

इसे एक विभाजित स्रोत से जोड़ना ऐसा दिखता है। sink meter और window पर upsert करता है, इसलिए एक `late-update` बस पहले के योग को अधिलेखित करता है।

```typescript
interface MeterReading {
  meterId: string;
  takenAt: number; // event time, set by the meter
  kwh: number;
}

const MINUTE = 60_000;
const watermarks = new PartitionedWatermark(2 * MINUTE, 5 * MINUTE);
const totals = new MeterIntervalTotals(15 * MINUTE, 60 * MINUTE, (result) => {
  if (result.kind === "dropped") void sendToRepairQueue(result);
  else void upsertIntervalTotal(result.meterId, result.windowStart, result.kwh, result.kind);
});

export function onRecord(partition: number, reading: MeterReading): void {
  watermarks.observe(partition, reading.takenAt);
  totals.add(reading.meterId, reading.takenAt, reading.kwh);
}

// Called after each poll batch and on a periodic timer, so idle partitions are noticed.
export function onTick(): void {
  totals.onWatermark(watermarks.current());
}

declare function upsertIntervalTotal(meterId: string, windowStart: number, kwh: number, kind: string): Promise<void>;
declare function sendToRepairQueue(result: WindowOutput): Promise<void>;
```

दो-मिनट की सीमा grid dashboard के लिए तेज़, आमतौर पर पूर्ण परिणाम उत्पन्न करती है। एक-घंटे की अनुमत देरी billing को अस्थिर connections वाले meters से readings सोखने देती है। उससे बाद की कोई भी चीज़ एक मरम्मत queue में जाती है, जहाँ एक batch job कच्चे archive से प्रभावित अंतराल की पुनः गणना करता है। तीनों संख्याओं में से हर एक कोड में व्यक्त एक व्यावसायिक निर्णय है।

## कब उपयोग करें

- आप एक stream पर event-time windows, timers, या joins की गणना करते हैं जिसके इवेंट्स क्रम से बाहर आ सकते हैं।
- परिणामों को “जब job समाप्त हो” के बजाय एक पूर्वानुमेय बिंदु पर उत्सर्जित होना चाहिए, क्योंकि job कभी समाप्त नहीं होता।
- आप उसी pipeline से ऐतिहासिक डेटा फिर से चलाते हैं और चाहते हैं कि वह लाइव जैसा व्यवहार करे।
- आपके स्रोत में कई partitions या इनपुट हैं जो अलग गति से आगे बढ़ते हैं।
- आपको जानना, और मापना, है कि कितना डेटा देर से आता है।

## कब उपयोग न करें

- आपको केवल processing-time व्यवहार चाहिए, जैसे throughput counters या इस पर चेतावनियाँ कि एक उपभोक्ता कितना पीछे है। wall clock उपयोग करें।
- डेटा सीमित है और एक batch के रूप में संसाधित होता है। इनपुट का अंत एक पूर्ण watermark है, और आपको कुछ और नहीं चाहिए।
- सटीकता आवश्यक है और देरी असीमित है, उदाहरण के लिए वित्तीय निपटान जहाँ एक देर से सुधार सप्ताहों बाद आ सकता है। सत्य के स्रोत के रूप में एक batch मिलान (या एक [लैम्ब्डा आर्किटेक्चर](../लैम्ब्डा-आर्किटेक्चर/) batch परत) उपयोग करें और streaming परिणामों को अनंतिम मानें।
- हर key को प्रगति की अपनी धारणा चाहिए, उदाहरण के लिए ऐसे devices जिनकी घड़ियाँ बेतहाशा ग़लत हैं। एक अकेला watermark वह व्यक्त नहीं कर सकता; प्रति-key timers या processing-time triggers बेहतर सेवा कर सकते हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| event-time windows को एक सुपरिभाषित क्षण पर fire होने देता है | अनुमानित watermarks अनुमान हैं और कभी-कभी ग़लत होंगे |
| लाइव और replay के दौरान समान परिणाम | एक धीमा partition पूरी pipeline के output में देरी करता है |
| windows को एक बिंदु देकर स्थिति सीमित करता है जिसके बाद उन्हें मुक्त किया जा सके | निष्क्रिय-partition संभालना ऐसे डेटा को देर से घोषित कर सकता है जो केवल शांत था |
| देरी को मापने योग्य और स्पष्ट बनाता है | अनुमत देरी का मतलब है downstream उपभोक्ताओं को updates स्वीकार करने होंगे |
| “समय में कहाँ” को “कब उत्सर्जित करें” से साफ़ अलग करता है | विलंब और देरी tune करने के लिए डेटा के skew वितरण का ज्ञान चाहिए |

केंद्रीय तनाव latency और पूर्णता के बीच है। एक watermark जो डेटा के क़रीब पीछे चलता है ताज़ा परिणाम उत्सर्जित करता है और अधिक डेटा को देर से घोषित करता है; एक जो बहुत पीछे चलता है शायद ही कभी ग़लत होता है लेकिन सबको प्रतीक्षा कराता है। Dataflow Model का उत्तर, और सही डिफ़ॉल्ट, इसे एक अकेले knob के रूप में मानना बंद करना है: मुख्य समय पर परिणाम के लिए watermark उपयोग करें, अगर आपको जल्दी अनुमानित संख्याएँ चाहिए तो जल्दी triggers जोड़ें, और सहीपन के लिए अनुमत देरी साथ में updates (या एक batch मरम्मत पथ) जोड़ें। अपने स्रोतों के वास्तविक विलंब वितरण को मापें और सीमा अंतर्ज्ञान से नहीं, डेटा से चुनें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **स्रोत के अंदर, प्रति partition watermarks उत्पन्न करें।** partitions merge होने के बाद उत्पन्न एक watermark interleaved timestamps देखता है और या तो बहुत आक्रामक या अर्थहीन बन जाता है।
- **merges पर हमेशा न्यूनतम लें।** joins, unions, और पुनः विभाजन (shuffles) इनपुट को जोड़ते हैं; उनका output watermark उनके इनपुट का न्यूनतम है।
- **निष्क्रियता को स्पष्ट रूप से संभालें।** इसके बिना, कोई traffic न पाने वाला एक Kafka partition हर window को रोक देता है। इसके साथ, एक शांत अवधि के बाद फिर से शुरू होने वाला partition ऐसा डेटा दे सकता है जिसे pipeline पहले से देर से मानती है। idle timeout का आकार उसी अनुसार रखें।
- **producers में घड़ी skew से बचाव करें।** अगले वर्ष पर सेट घड़ी वाला एक device अधिकतम timestamp, और इसलिए watermark, को भविष्य में बहुत आगे धकेलेगा, बाक़ी सब को देर से बनाता हुआ। ingestion पर अविश्वसनीय timestamps को clamp या अस्वीकार करें।
- **watermark की निगरानी करें।** watermark lag (processing time घटा watermark) और देर से और गिराए इवेंट्स की गिनती plot करें। एक अटका watermark एक deadlock का stream processing समतुल्य है, और यह तब तक मौन है जब तक आप इसे न देखें।
- **sinks को idempotent बनाएँ।** देर से updates और replays का मतलब है कि वही window एक से अधिक बार लिखी जा सकती है; key और window द्वारा upsert करें।
- **कृत्रिम अव्यवस्था के साथ परखें।** tests में timestamps फेंटें, एक partition में देरी करें, और दूसरे को रोकें, फिर समय पर, देर से, और गिराई गिनतियों का दावा करें।

## ज्ञात उपयोग

- गूगल MillWheel ने Google में production में low watermarks पेश किए, और Google Cloud Dataflow और Apache Beam अवधारणा को आगे ले जाते हैं।
- अपाचे Flink `WatermarkStrategy` के ज़रिए watermarks उत्पन्न करता है, bounded out-of-orderness और निष्क्रियता पहचान सहित, और देर से आए डेटा के लिए अनुमत देरी और पार्श्व outputs का समर्थन करता है।
- स्पार्क Structured Streaming event-time aggregations और joins के लिए स्थिति सीमित करने के लिए `withWatermark` उपयोग करता है।
- एज़्योर Stream Analytics क्रम से बाहर और देर-आगमन सहिष्णुता नीतियाँ लागू करता है, जो एक watermark की तरह कार्य करती हैं।
- काफ़्का Streams प्रति task stream time ट्रैक करता है और एक window grace अवधि लागू करता है, एक निकट संबंधित तंत्र।

## संबंधित पैटर्न

- [विंडोइंग](../विंडोइंग/): परिभाषित करता है कि एक इवेंट किस event-time window का है; watermark तय करता है कि वह window कब पूरी हुई।
- [स्ट्रीम प्रोसेसिंग](../स्ट्रीम-प्रोसेसिंग/): व्यापक पैटर्न जिसे watermarks क्रम से बाहर डेटा के लिए सही बनाते हैं।
- [कप्पा आर्किटेक्चर](../कप्पा-आर्किटेक्चर/): event-time प्रगति पर निर्भर करता है ताकि log फिर से चलाना पिछले परिणामों को पुनः उत्पन्न करे।
- [लैम्ब्डा आर्किटेक्चर](../लैम्ब्डा-आर्किटेक्चर/): एक विकल्प जो अपूर्ण streaming परिणामों को स्वीकार करता है और उन्हें batch पुनः गणना से सुधारता है।
- [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/): एक स्रोत जिसकी क्रमित log स्थितियाँ लगभग-पूर्ण watermarks का समर्थन कर सकती हैं।
- [बैकप्रेशर](../बैकप्रेशर/): जब operators पीछे पड़ते हैं तो producers को धीमा करता है, जो watermark प्रगति को भी धीमा करता है।

## संदर्भ और आगे पढ़ने के लिए

- Tyler Akidau, Slava Chernyak, और Reuven Lax, *Streaming Systems: The What, Where, When, and How of Large-Scale Data Processing*, O'Reilly Media, 2018। अध्याय 3 watermarks को समर्पित है।
- Tyler Akidau et al., “The Dataflow Model: A Practical Approach to Balancing Correctness, Latency, and Cost in Massive-Scale, Unbounded, Out-of-Order Data Processing”, *Proceedings of the VLDB Endowment* 8(12), 2015। <https://doi.org/10.14778/2824032.2824076>
- Tyler Akidau et al., “Watermarks in Stream Processing Systems: Semantics and Comparative Analysis of Apache Flink and Google Cloud Dataflow”, *Proceedings of the VLDB Endowment* 14(12), 2021। <https://doi.org/10.14778/3476311.3476389>
- Tyler Akidau et al., “MillWheel: Fault-Tolerant Stream Processing at Internet Scale”, *Proceedings of the VLDB Endowment* 6(11), 2013।
- Tyler Akidau, “The world beyond batch: Streaming 102”, O'Reilly Radar, 2016। <https://www.oreilly.com/radar/the-world-beyond-batch-streaming-102/>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, अध्याय 11, “Stream Processing”। <https://dataintensive.net/>
- Apache Flink दस्तावेज़ीकरण, “Timely Stream Processing”। <https://nightlies.apache.org/flink/flink-docs-stable/docs/concepts/time/>
- Apache Beam दस्तावेज़ीकरण, “Beam Programming Guide”, watermarks और देर से आए डेटा पर खंड। <https://beam.apache.org/documentation/programming-guide/>
- Microsoft, “Understand time handling in Azure Stream Analytics”, Azure दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/azure/stream-analytics/stream-analytics-time-handling>
