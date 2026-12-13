---
title: स्ट्रीम प्रोसेसिंग
slug: स्ट्रीम-प्रोसेसिंग
category: data
kind: pattern
summary: इवेंट्स की असीमित streams पर उनके आते ही लगातार परिणामों की गणना करें, इवेंट्स के बीच स्थिति रखते हुए, संग्रहीत डेटा को batches में संसाधित करने की प्रतीक्षा करने के बजाय।
aliases:
  - स्ट्रीम प्रोसेसिंग
  - धारा संसाधन
  - इवेंट स्ट्रीम प्रोसेसिंग
  - स्ट्रीमिंग
  - डेटाफ़्लो प्रोसेसिंग
  - Stream Processing
  - Event stream processing
  - Streaming
  - Dataflow processing
tags:
  - streaming
  - real-time
  - event-driven
  - stateful-processing
related:
  - कप्पा-आर्किटेक्चर
  - लैम्ब्डा-आर्किटेक्चर
  - विंडोइंग
  - वॉटरमार्क
  - mapreduce
  - इवेंट-ड्रिवन-कंज़्यूमर
  - चेंज-डेटा-कैप्चर
  - बैकप्रेशर
---
# स्ट्रीम प्रोसेसिंग

## सारांश

stream processing डेटा को इवेंट्स के एक असीमित अनुक्रम के रूप में मानता है और उस पर लगातार गणना करता है: हर इवेंट को उसके होने के क्षणों बाद छानना, संवर्धित करना, जोड़ना, और aggregate करना। एक stream processor इवेंट्स के बीच स्थिति (गिनतियाँ, sessions, lookup tables) रखता है, उस स्थिति को workers में key द्वारा विभाजित करता है, और उसे checkpoint करता है ताकि विफलताएँ परिणाम न खोएँ या दोहरी गिनती न करें। यह “कल क्या हुआ” प्रश्नों को “अभी क्या हो रहा है” उत्तरों में बदलता है।

## अन्य नाम

इवेंट स्ट्रीम प्रोसेसिंग (event stream processing), स्ट्रीमिंग (streaming), डेटाफ़्लो प्रोसेसिंग (dataflow processing)। [Complex event processing](https://en.wikipedia.org/wiki/Complex_event_processing) एक संबंधित विशेषता है जो इवेंट्स में पैटर्न पहचानने पर केंद्रित है।

## उद्देश्य

कभी न रुकने वाले डेटा से सही, कम-latency परिणाम उत्पन्न करें, हर इवेंट को वृद्धिशील रूप से संसाधित करके और टिकाऊ, विभाजित स्थिति बनाए रखकर, संग्रहीत डेटा पर बार-बार पुनः गणना करने के बजाय।

## समस्या

एक भुगतान कंपनी card-testing धोखाधड़ी रोकना चाहती है: एक हमलावर जिसने card numbers की एक सूची चुराई है हर एक को एक छोटी ख़रीद से आज़माता है यह देखने के लिए कि कौन काम करते हैं। संकेत बाद में स्पष्ट है: एक card पर, या एक device से, कुछ मिनटों के भीतर दर्जनों authorization प्रयास, उनमें से अधिकांश अस्वीकृत।

वर्तमान व्यवस्था हर घंटे authorization records को warehouse में कॉपी करती है, और एक [batch job](https://en.wikipedia.org/wiki/Batch_processing) संदिग्ध cards को चिह्नित करता है। जब तक यह चलता है, हमलावर समाप्त करके आगे बढ़ चुका होता है। batch job को हर मिनट चलाना बहुत मदद नहीं करता: यह एक लगातार बढ़ती table को फिर से scan करता है, बहुत महँगा पड़ता है, और फिर भी दो runs के बीच फैले हमलों को चूकता है।

“real time” का पहला प्रयास एक उपभोक्ता है जो एक queue से authorization इवेंट्स पढ़ता है और एक hash map में प्रति-card counters रखता है। यह परीक्षण में काम करता है। production में, एक deployment प्रक्रिया को फिर से शुरू करता है और हर counter शून्य पर reset होता है। एक mobile app से इवेंट्स एक network outage के बाद मिनटों देर से आते हैं और ग़लत पाँच-मिनट bucket में गिने जाते हैं। एक instance peak traffic के साथ नहीं चल सकता, और काम को तीन instances में विभाजित करना गिनतियाँ तोड़ता है, क्योंकि उसी card के इवेंट्स अलग instances को जाते हैं।

टीम को ऐसी स्थिति के साथ सतत गणना चाहिए जो restarts से बचे, key द्वारा स्केल हो, और इवेंट्स वास्तव में कब हुए इसका सम्मान करे।

## संदर्भ और प्रभावी कारक

- **latency का व्यावसायिक मूल्य है।** धोखाधड़ी, inventory, मूल्य निर्धारण, और निगरानी निर्णय मिनट दर मिनट मूल्य खोते हैं।
- **डेटा असीमित है।** कोई “इनपुट का अंत” नहीं जिस पर एक अंतिम उत्तर की गणना हो।
- **स्थिति आवश्यक है।** aggregations, joins, और पैटर्न पहचान को पिछले इवेंट्स की स्मृति चाहिए।
- **विफलताएँ stream के बीच होती हैं।** restarts को स्थिति नहीं खोनी चाहिए या इवेंट्स की दोहरी गिनती नहीं करनी चाहिए।
- **इवेंट्स देर से और क्रम से बाहर आते हैं।** mobile clients, पुनः प्रयास, और partitions सभी इवेंट्स को पुनः क्रमित करते हैं।
- **throughput बढ़ता है।** processor को प्रति-key सहीपन तोड़े बिना scale out करना होगा।
- **परिणामों को सुधार की ज़रूरत हो सकती है।** जल्दी उत्सर्जित एक गिनती देर से आए इवेंट्स आने पर बदल सकती है।

## समाधान

संसाधन को operators के एक graph के रूप में मॉडल करें जो एक या अधिक इनपुट streams उपभोग करते हैं और output streams उत्पन्न करते हैं, और उस graph को एक framework पर लगातार चलाएँ जो स्थिति, partitioning, समय, और recovery प्रबंधित करता है।

प्रतिभागी हैं:

- **टिकाऊ इनपुट stream**: एक क्रमित, विभाजित, फिर से चलाने योग्य log (Apache Kafka, Amazon Kinesis, Apache Pulsar), अक्सर applications द्वारा सीधे या [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/) द्वारा भरा।
- **Operators**: stateless (map, filter, enrich) और stateful (aggregate, join, deduplicate, पैटर्न पहचान)।
- **Keyed partitioning**: इवेंट्स key (card number, ऑर्डर ID) द्वारा भेजे जाते हैं ताकि एक key के सभी इवेंट्स उसी operator instance और उसकी स्थिति तक पहुँचें।
- **स्थिति भंडार**: प्रति key स्थानीय, तेज़ स्थिति (memory में या RocksDB जैसे एक embedded भंडार में), आवधिक checkpoints या एक changelog द्वारा समर्थित।
- **समय संभालना**: operators *event time* में काम करते हैं, वह समय जब एक इवेंट हुआ, *processing time* के बजाय। [विंडोइंग](../विंडोइंग/) इवेंट्स को सीमित buckets में समूहित करता है, और [वॉटरमार्क](../वॉटरमार्क/) अनुमान लगाते हैं कि एक window उत्सर्जित करने के लिए कब पर्याप्त पूर्ण है।
- **Checkpointing**: processor समय-समय पर और परमाणु रूप से अपने इनपुट offsets को अपनी स्थिति के साथ दर्ज करता है, इसलिए विफलता पर यह दोनों को पुनर्स्थापित करता है और सहेजे offsets से फिर से चलाता है। idempotent या लेनदेन संबंधी sinks के साथ मिलकर, यह प्रभावी रूप से-एक-बार परिणाम देता है।
- **Sinks**: डेटाबेस, caches, topics, या चेतावनी सिस्टम जो परिणाम प्राप्त करते हैं।

मुख्य विचार, जैसा Tyler Akidau और सहकर्मियों ने Dataflow Model में कहा, यह अलग करना है कि आप *क्या* गणना करते हैं, event time में *कहाँ*, processing time में परिणाम *कब* उत्सर्जित होते हैं, और बाद के परिशोधन पहले वालों से *कैसे* संबंधित हैं।

## संरचना

```mermaid
flowchart LR
    A[Card authorizations] --> T[(Partitioned log)]
    T -->|partition by card| P1[Operator instance 1]
    T -->|partition by card| P2[Operator instance 2]
    P1 <--> S1[(Local state: counts per card and window)]
    P2 <--> S2[(Local state)]
    S1 -.checkpoint offsets and state.-> CK[(Checkpoint storage)]
    S2 -.-> CK
    P1 --> O[(Alerts topic)]
    P2 --> O
    O --> B[Blocking service]
```

log authorizations को card number द्वारा विभाजित करता है, इसलिए हर operator instance अपने cards के हर इवेंट को देखता है। हर instance प्रति card और window स्थानीय स्थिति अपडेट करता है और एक सीमा पार होने पर एक चेतावनी उत्सर्जित करता है। समय-समय पर, हर instance अपने इनपुट offsets और अपनी स्थिति को एक संगत snapshot के रूप में checkpoint भंडारण में लिखता है। एक crash के बाद, एक प्रतिस्थापन instance अंतिम snapshot load करता है और दर्ज offsets से पढ़ना फिर से शुरू करता है।

## उदाहरण

नीचे का TypeScript card-testing पहचान के लिए एक keyed, event-time stream operator है। यह पाँच-मिनट tumbling windows, दो मिनट की देरी सहने वाला एक watermark, और checkpoints उपयोग करता है जो स्थिति और offsets साथ सहेजते हैं। production सिस्टम इस तर्क को Apache Flink, Kafka Streams, या एक प्रबंधित सेवा पर चलाएँगे; संरचना वही है।

```typescript
interface Authorization {
  authId: string;
  cardFingerprint: string;
  merchantId: string;
  amountCents: number;
  approved: boolean;
  occurredAt: number; // epoch ms, event time from the card network
}

interface CardTestingAlert { cardFingerprint: string; windowStart: number; attempts: number; declineRate: number }

interface WindowState { attempts: number; declines: number; alerted: boolean }

interface Checkpoint {
  offsets: Record<number, string>;                   // partition -> next offset to read
  windows: [string, WindowState][];
  watermark: number;
}

const WINDOW_MS = 5 * 60_000;
const ALLOWED_LATENESS_MS = 2 * 60_000;
const MIN_ATTEMPTS = 8;
const MIN_DECLINE_RATE = 0.6;

export class CardTestingDetector {
  private windows = new Map<string, WindowState>();
  private maxEventTime = 0;
  private watermark = 0;
  private offsets: Record<number, string> = {};

  constructor(private readonly emit: (alert: CardTestingAlert) => Promise<void>,
              private readonly onLate: (a: Authorization) => void) {}

  static restore(cp: Checkpoint, emit: (a: CardTestingAlert) => Promise<void>, onLate: (a: Authorization) => void): CardTestingDetector {
    const d = new CardTestingDetector(emit, onLate);
    d.windows = new Map(cp.windows);
    d.watermark = cp.watermark;
    d.maxEventTime = cp.watermark + ALLOWED_LATENESS_MS;
    d.offsets = { ...cp.offsets };
    return d;
  }

  async process(event: Authorization, partition: number, nextOffset: string): Promise<void> {
    this.offsets[partition] = nextOffset;
    const windowStart = event.occurredAt - (event.occurredAt % WINDOW_MS);

    if (windowStart + WINDOW_MS <= this.watermark) {
      this.onLate(event); // window already closed: send to a side output for audit
      return;
    }

    const key = `${event.cardFingerprint}|${windowStart}`;
    const state = this.windows.get(key) ?? { attempts: 0, declines: 0, alerted: false };
    state.attempts += 1;
    if (!event.approved) state.declines += 1;
    this.windows.set(key, state);

    // Emit early, as soon as the pattern is clear; do not wait for the window to close.
    const declineRate = state.declines / state.attempts;
    if (!state.alerted && state.attempts >= MIN_ATTEMPTS && declineRate >= MIN_DECLINE_RATE) {
      state.alerted = true;
      await this.emit({ cardFingerprint: event.cardFingerprint, windowStart, attempts: state.attempts, declineRate });
    }

    this.advanceWatermark(event.occurredAt);
  }

  private advanceWatermark(eventTime: number): void {
    this.maxEventTime = Math.max(this.maxEventTime, eventTime);
    this.watermark = this.maxEventTime - ALLOWED_LATENESS_MS;
    for (const [key] of this.windows) {
      const windowStart = Number(key.slice(key.lastIndexOf("|") + 1));
      if (windowStart + WINDOW_MS <= this.watermark) this.windows.delete(key); // state cleanup
    }
  }

  checkpoint(): Checkpoint {
    return { offsets: { ...this.offsets }, windows: [...this.windows], watermark: this.watermark };
  }
}

// Usage: one detector per assigned set of partitions, checkpointing every 10 seconds.
interface Consumer {
  assign(offsets: Record<number, string>): Promise<void>;
  records(): AsyncIterable<{ partition: number; nextOffset: string; value: Authorization }>;
}
interface CheckpointStore { load(job: string): Promise<Checkpoint | undefined>; save(job: string, cp: Checkpoint): Promise<void> }
declare const consumer: Consumer;
declare const checkpoints: CheckpointStore;
declare function publishAlert(alert: CardTestingAlert): Promise<void>; // idempotent on (card, windowStart)

const saved = await checkpoints.load("card-testing");
const detector = saved
  ? CardTestingDetector.restore(saved, publishAlert, (e) => console.warn(`late event ${e.authId}`))
  : new CardTestingDetector(publishAlert, (e) => console.warn(`late event ${e.authId}`));
await consumer.assign(saved?.offsets ?? {});

let lastCheckpoint = Date.now();
for await (const record of consumer.records()) {
  await detector.process(record.value, record.partition, record.nextOffset);
  if (Date.now() - lastCheckpoint > 10_000) {
    await checkpoints.save("card-testing", detector.checkpoint()); // offsets and state together
    lastCheckpoint = Date.now();
  }
}
```

तीन विकल्प इसे केवल तेज़ के बजाय सही बनाते हैं। windows event time द्वारा keyed हैं, इसलिए एक देर से आया mobile इवेंट उस पाँच-मिनट bucket में उतरता है जब वह वास्तव में हुआ। offsets और स्थिति एक checkpoint में सहेजे जाते हैं, इसलिए एक crash के बाद detector ठीक वही इवेंट्स फिर से चलाता है जो उसकी पुनर्स्थापित स्थिति ने नहीं देखे। और क्योंकि replay crash से पहले उत्सर्जित एक चेतावनी को फिर से trigger कर सकता है, `publishAlert` card और window पर idempotent है ([आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) देखें)। यहाँ watermark एक सरल “अधिकतम event time घटा अनुमत देरी” अनुमान है; वास्तविक frameworks इसे प्रति partition गणना करते हैं और न्यूनतम लेते हैं।

## कब उपयोग करें

- परिणाम जल्दी मूल्य खोते हैं: धोखाधड़ी पहचान, चेतावनी, गतिशील मूल्य निर्धारण, inventory आरक्षण, वैयक्तिकरण।
- डेटा लगातार आता है और आप बार-बार पूर्ण पुनः गणना के बजाय वृद्धिशील गणना चाहते हैं।
- आपको व्युत्पन्न views (search indexes, caches, read मॉडल) को बदलावों की एक stream के साथ तालमेल में रखना है।
- आप समय windows के भीतर कई स्रोतों से इवेंट्स जोड़ या सहसंबंधित कर रहे हैं।
- आप एक [कप्पा आर्किटेक्चर](../कप्पा-आर्किटेक्चर/) बना रहे हैं, जहाँ streaming एकमात्र संसाधन पथ है।

## कब उपयोग न करें

- प्रति घंटा या दैनिक ताज़गी पर्याप्त है; एक batch [एक्सट्रैक्ट, लोड, ट्रांसफ़ॉर्म](../एक्सट्रैक्ट-लोड-ट्रांसफ़ॉर्म/) job बनाने, परखने, और चलाने में सरल है।
- हर इवेंट को इवेंट्स में बिना स्थिति के केवल एक स्वतंत्र प्रतिक्रिया चाहिए; एक सादा [इवेंट-ड्रिवन कंज़्यूमर](../इवेंट-ड्रिवन-कंज़्यूमर/) पर्याप्त है।
- विश्लेषण ऐतिहासिक डेटा पर खोजपूर्ण या ad hoc है; एक warehouse query या एक [MapReduce](../mapreduce/)-शैली batch job बेहतर फिट है।
- आपकी टीम अभी एक टिकाऊ log, एक stateful processor, और checkpoint भंडारण नहीं चला सकती; परिचालन लागत वास्तविक है।
- सभी इवेंट्स में सटीक वैश्विक क्रम एक कठोर आवश्यकता है; streams प्रति-partition क्रम देती हैं, कुल क्रम नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| घंटों के बजाय सेकंडों में परिणाम | stateful, वितरित, हमेशा-चालू सिस्टम चलाना कठिन है |
| वृद्धिशील काम बार-बार पुनः गणना से सस्ता है | event time, देर से आया डेटा, और windows वैचारिक जटिलता जोड़ते हैं |
| key द्वारा क्षैतिज रूप से स्केल होता है | गर्म keys असंतुलन बनाती हैं जिसे partitioning अकेले ठीक नहीं कर सकता |
| checkpointed स्थिति प्रभावी रूप से-एक-बार परिणामों के साथ विफलताओं से बचती है | प्रभावी रूप से-एक-बार को शुरू से अंत तक idempotent या लेनदेन संबंधी sinks चाहिए |
| जब processor इतिहास फिर से चला सके तो batch के साथ एकीकृत होता है | सतत सिस्टमों का परीक्षण और debugging batch jobs से कठिन है |

केंद्रीय तनाव latency और पूर्णता के बीच है। जल्दी उत्सर्जित करें और आप तेज़ कार्य करते हैं, लेकिन ऐसे डेटा पर जो अपूर्ण हो सकता है; watermark की प्रतीक्षा करें और आप अधिक पूर्ण हैं, लेकिन धीमे, और कुछ डेटा फिर भी देर से होगा। अच्छे stream डिज़ाइन उस सौदे को प्रति output स्पष्ट बनाते हैं: चेतावनियों के लिए जल्दी, अनुमानित परिणाम; billing के लिए अंतिम, सुधारे परिणाम; और जितनी आप प्रतीक्षा करने को तैयार हैं उससे देर से आने वाली किसी भी चीज़ के लिए एक पार्श्व output।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **key सावधानी से चुनें।** उस entity द्वारा विभाजित करें जिसकी स्थिति आपको चाहिए। pipeline के बीच फिर से विभाजित करना संभव है लेकिन एक network shuffle की लागत लेता है।
- **अपनी स्थिति सीमित करें।** हर stateful operator को एक सफ़ाई नियम (window समाप्ति, time-to-live) चाहिए, वरना memory हमेशा बढ़ती है।
- **स्थिति और offsets को परमाणु रूप से checkpoint करें।** एक को दूसरे के बिना सहेजना हानि या दोहरी गिनती करता है।
- **sinks को idempotent या लेनदेन संबंधी बनाएँ।** विफलता के बाद replays हाल के output को फिर से उत्सर्जित करेंगे।
- **[बैकप्रेशर](../बैकप्रेशर/) संभालें।** जब sinks धीमे होते हैं, तो processor को असीमित buffer करने के बजाय अपने reads धीमे करने होंगे।
- **देर से आए डेटा को स्पष्ट रूप से भेजें।** watermark के पीछे के इवेंट्स को एक पार्श्व output में भेजें ताकि आप देरी माप सकें और अनुमत विलंब tune कर सकें।
- **नियंत्रित समय के साथ परखें।** wall-clock समय पर निर्भर रहने के बजाय, चुने timestamps के साथ इवेंट्स दें और watermark को स्पष्ट रूप से आगे बढ़ाएँ।

## ज्ञात उपयोग

- अपाचे Flink, event-time windows, watermarks, और exactly-once स्थिति के लिए वितरित snapshots वाला एक stateful stream processor।
- काफ़्का Streams, एक Java library जो साधारण applications के अंदर stream processing चलाती है, changelog topics द्वारा समर्थित स्थिति के साथ।
- गूगल Cloud Dataflow और Apache Beam, जो Akidau और सहकर्मियों द्वारा वर्णित Dataflow Model लागू करते हैं।
- अपाचे Spark Structured Streaming, जो Spark engine पर streaming queries चलाता है।
- एज़्योर Stream Analytics और Amazon Managed Service for Apache Flink, streaming jobs के लिए प्रबंधित सेवाएँ।

## संबंधित पैटर्न

- [कप्पा आर्किटेक्चर](../कप्पा-आर्किटेक्चर/): एक आर्किटेक्चर जो stream processing को एकमात्र संसाधन पथ बनाता है, log फिर से चलाकर इतिहास का पुनः संसाधन करता हुआ।
- [लैम्ब्डा आर्किटेक्चर](../लैम्ब्डा-आर्किटेक्चर/): एक streaming speed परत को एक batch परत के साथ जोड़ता है।
- [विंडोइंग](../विंडोइंग/): एक stream processor aggregation के लिए असीमित इवेंट्स को सीमित buckets में कैसे समूहित करता है।
- [वॉटरमार्क](../वॉटरमार्क/): एक stream processor कैसे तय करता है कि एक window उत्सर्जित करने के लिए पर्याप्त पूर्ण है।
- [MapReduce](../mapreduce/): batch समकक्ष; stream processing समान keyed operators को लगातार लागू करता है।
- [इवेंट-ड्रिवन कंज़्यूमर](../इवेंट-ड्रिवन-कंज़्यूमर/): स्थिति, समय, और checkpointing मशीनरी के बिना एक-एक करके संदेशों पर प्रतिक्रिया करता है।
- [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/): डेटाबेस बदलावों को streams में बदलता है जिन्हें processors उपभोग कर सकें।
- [बैकप्रेशर](../बैकप्रेशर/): एक तेज़ स्रोत को एक धीमे operator या sink को अभिभूत करने से रोकता है।

## संदर्भ और आगे पढ़ने के लिए

- Tyler Akidau, Slava Chernyak, और Reuven Lax, *Streaming Systems: The What, Where, When, and How of Large-Scale Data Processing*, O'Reilly Media, 2018। <https://www.oreilly.com/library/view/streaming-systems/9781491983867/>
- Tyler Akidau et al., “The Dataflow Model: A Practical Approach to Balancing Correctness, Latency, and Cost in Massive-Scale, Unbounded, Out-of-Order Data Processing”, *Proceedings of the VLDB Endowment* 8(12), 2015। <https://www.vldb.org/pvldb/vol8/p1792-Akidau.pdf>
- Tyler Akidau, “The world beyond batch: Streaming 101”, O'Reilly Radar, 2015। <https://www.oreilly.com/radar/the-world-beyond-batch-streaming-101/>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, अध्याय 11, “Stream Processing”। <https://dataintensive.net/>
- Jay Kreps, *I Heart Logs: Event Data, Stream Processing, and Data Integration*, O'Reilly Media, 2014। <https://www.oreilly.com/library/view/i-heart-logs/9781491909379/>
- Apache Flink दस्तावेज़ीकरण। <https://nightlies.apache.org/flink/flink-docs-stable/>
- Apache Kafka दस्तावेज़ीकरण, “Kafka Streams”। <https://kafka.apache.org/documentation/streams/>
- Wikipedia, “Stream processing”। <https://en.wikipedia.org/wiki/Stream_processing>
