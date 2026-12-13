---
title: लो-वॉटर मार्क
slug: लो-वॉटर-मार्क
category: distributed-systems
kind: pattern
summary: वह सबसे निचला log index ट्रैक करें जिसकी किसी को अभी भी ज़रूरत है, और उसके नीचे सब कुछ फेंकने के लिए सुरक्षित मानें।
aliases:
  - लो-वॉटर मार्क
  - निम्न जल चिह्न
  - Low-Water Mark
  - Low Watermark
  - Log Start Offset
tags:
  - log-management
  - storage
  - replication
  - distributed-systems
related:
  - राइट-अहेड-लॉग
  - सेगमेंटेड-लॉग
  - हाई-वॉटर-मार्क
  - रेप्लिकेटेड-लॉग
  - स्नैपशॉट
  - लीडर-और-फ़ॉलोअर
  - फ़ॉलोअर-रीड
---
# लो-वॉटर मार्क

## सारांश

एक low-water mark एक log में एक index है जो कहता है “इस बिंदु के नीचे किसी चीज़ की अब ज़रूरत नहीं”। चिह्न के नीचे सब कुछ एक snapshot द्वारा कवर है, एक retention खिड़की से बाहर हो गया है, या मायने रखने वाले हर पाठक द्वारा उपभोग किया गया है, इसलिए एक सफ़ाईकर्ता उसे हटा सकता है। यह पैटर्न log सफ़ाई को एक अनुमान से एक ऐसे नियम में बदलता है जिसके बारे में पूरा सिस्टम तर्क कर सकता है।

## अन्य नाम

निम्न जल चिह्न (Low Watermark)। Apache Kafka इसे प्रति partition log start offset के रूप में उजागर करता है। Raft कार्यान्वयनों में यह आमतौर पर snapshot के अंतिम शामिल index के रूप में दिखता है।

## उद्देश्य

एक [राइट-अहेड लॉग](../राइट-अहेड-लॉग/) को सुरक्षित रूप से सिकुड़ने दें: log पर अभी भी निर्भर हर चीज़ से, सबसे निचला index गणना करें जिसे रखना होगा, और केवल उस index के नीचे की प्रविष्टियों को हटाने की अनुमति दें।

## समस्या

एक तीन-node ऑर्डर-मिलान सर्विस की कल्पना करें जो अपने log की एक leader से दो followers तक प्रतिकृति बनाती है। हर 10 मिनट में हर node अपनी ऑर्डर बुक का snapshot लेता है। डिस्क पर log बढ़ता रहता है, इसलिए एक इंजीनियर एक cron job जोड़ता है जो नवीनतम snapshot से पुराने log segments हटाता है।

यह हफ़्तों तक काम करता है। फिर एक follower को एक kernel upgrade के लिए रोका जाता है जो 25 मिनट लेता है। जब वह बंद है, leader दो snapshots लेता है और उनके पीछे का log हटा देता है। जब follower वापस आता है और index 1,804,220 से आगे की प्रविष्टियाँ माँगता है, तो वे जा चुकी हैं। leader मदद नहीं कर सकता, follower बराबरी नहीं कर सकता, और एक संचालक को सुबह 3 बजे उसे हाथ से फिर से बनाना पड़ता है।

उलटी ग़लती भी उतनी ही वास्तविक है। एक सेवानिवृत्त analytics replica के लिए एक PostgreSQL replication slot primary को कोई भी WAL हटाने से रोकता है जिसे उसने उपभोग नहीं किया। किसी का ध्यान तब तक नहीं जाता जब तक primary की डिस्क भर न जाए और डेटाबेस writes स्वीकार करना बंद न कर दे।

दोनों विफलताएँ एक ही अंतराल से आती हैं: कोई अकेला, स्पष्ट मान नहीं कहता कि log को कितना पीछे पहुँचना होगा, इस आधार पर गणना किया कि अभी भी किसे उसकी ज़रूरत है।

## संदर्भ और प्रभावी कारक

- **डिस्क सीमित हैं।** एक log जो कभी साफ़ नहीं होता वह अंततः सर्विस रोक देता है।
- **कई पक्ष पुरानी प्रविष्टियों पर निर्भर हैं।** पुनर्प्राप्ति को अंतिम snapshot के बाद की प्रविष्टियाँ चाहिए; पीछे रहे followers को वे प्रविष्टियाँ चाहिए जो उन्होंने नहीं लाईं; उपभोक्ताओं को वे प्रविष्टियाँ चाहिए जो उन्होंने संसाधित नहीं कीं।
- **कुछ आश्रितों को वीटो नहीं मिलना चाहिए।** एक दिन से ऑफ़लाइन follower को एक snapshot से फिर से बनाया जाना चाहिए, log को हमेशा के लिए पिन करने की अनुमति नहीं।
- **सफ़ाई सस्ती होनी चाहिए।** अलग प्रविष्टियाँ हटाना महँगा है; पूरी फ़ाइलें हटाना नहीं।
- **चिह्न पीछे नहीं जाने चाहिए।** एक बार प्रविष्टियाँ हटा दी जाएँ तो वे वापस नहीं आ सकतीं, इसलिए हटाने के बाद गणना किया कोई भी मान कम से कम पहले जितना ऊँचा होना चाहिए।

## समाधान

प्रति log एक low-water mark बनाए रखें। इसे आवधिक रूप से उन स्थितियों के न्यूनतम के रूप में गणना करें जो अभी भी मायने रखती हैं, इसे सीमित करें ताकि यह कभी कम न हो, और एक पृष्ठभूमि सफ़ाईकर्ता को उसके सख़्ती से नीचे सब कुछ हटाने दें।

इसकी गणना के दो आम तरीक़े हैं, और कई सिस्टम उन्हें जोड़ते हैं:

- **Snapshot-आधारित।** index N तक हर प्रविष्टि शामिल करने वाले एक snapshot के बाद, पुनर्प्राप्ति को प्रविष्टियों 1 से N की अब ज़रूरत नहीं, इसलिए उम्मीदवार चिह्न N + 1 है। Raft, etcd, और Apache ZooKeeper इसी तरह काम करते हैं।
- **समय-आधारित या आकार-आधारित।** एक retention अवधि से पुरानी, या एक कुल आकार बजट से परे की प्रविष्टियाँ चिह्न के नीचे हैं चाहे किसने उन्हें पढ़ा हो। Kafka की डिफ़ॉल्ट retention इसी तरह काम करती है, क्योंकि उपभोक्ताओं से बराबरी रखने या डेटा खोने की अपेक्षा की जाती है।

दोनों के ऊपर, एक leader जो अपना log followers या उपभोक्ताओं को stream करता है वह उम्मीदवार को अभी भी पढ़ी जा रही सबसे पुरानी स्थिति तक नीचे करता है, लेकिन केवल उन पाठकों के लिए जो सक्रिय हैं और बहुत पीछे नहीं। एक सीमा से आगे गिरे पाठक अपना वीटो खो देते हैं और उन्हें एक snapshot से बराबरी करनी होगी।

प्रतिभागी हैं:

- **Log**: आमतौर पर एक [सेगमेंटेड लॉग](../सेगमेंटेड-लॉग/), ताकि सफ़ाई पूरी फ़ाइलें हटाए।
- **Snapshot भंडार**: नवीनतम टिकाऊ snapshot द्वारा कवर किया index रिपोर्ट करता है।
- **प्रगति ट्रैकर**: रिपोर्ट करता है कि हर follower या उपभोक्ता कौन सा अगला index पढ़ेगा, और उसे अंतिम बार कब देखा गया।
- **Low-water mark गणक**: उन inputs को नीति (lag सीमा, बासीपन timeout, retention) के साथ एक अकेले index में जोड़ता है।
- **सफ़ाईकर्ता**: चिह्न को log पर लागू करता है और रिपोर्ट करता है कि किसने उसे सीमित किया, ताकि संचालक देख सकें कि डिस्क क्यों नहीं सिकुड़ रही।

## संरचना

```mermaid
flowchart LR
    D["Deleted segments<br/>(below low-water mark)"] --- L["Low-water mark<br/>first index kept"]
    L --- K["Entries kept for recovery<br/>and lagging followers"]
    K --- H["High-water mark<br/>last committed index"]
    H --- U["Uncommitted tail"]
```

log को बाएँ से दाएँ पढ़ें। low-water mark से पहले सब कुछ चला गया है। low-water mark और [हाई-वॉटर मार्क](../हाई-वॉटर-मार्क/) के बीच committed प्रविष्टियाँ हैं जो अभी भी रखी जाती हैं, या तो क्योंकि नवीनतम snapshot उन्हें शामिल नहीं करता या क्योंकि एक follower को अभी भी उनकी ज़रूरत है। high-water mark के बाद वे प्रविष्टियाँ हैं जो leader पर मौजूद हैं लेकिन अभी committed नहीं। दोनों चिह्न केवल दाईं ओर चलते हैं।

## उदाहरण

नीचे का सफ़ाईकर्ता एक ऑर्डर-मिलान सर्विस के leader पर चलता है। यह snapshot से शुरू करता है, lag सीमा के भीतर सक्रिय followers के लिए चिह्न नीचे करता है, कभी चिह्न को पीछे नहीं ले जाता, और रिपोर्ट करता है कि किस input ने उसे सीमित किया।

```typescript
export interface TruncatableLog {
  readonly firstIndex: number;
  readonly lastIndex: number;
  removeSegmentsBelow(lowWaterMark: number): Promise<number>;
}

export interface SnapshotStore {
  latest(): Promise<{ lastIncludedIndex: number } | undefined>;
}

export interface ReaderProgress {
  readerId: string;
  nextIndex: number; // next entry this reader will request
  lastSeenAt: number; // epoch milliseconds
}

export interface CleanerOptions {
  maxLagEntries: number; // readers further behind must use a snapshot
  staleReaderMs: number; // readers silent this long lose their veto
  now?: () => number;
}

export interface CleanResult {
  lowWaterMark: number;
  limitedBy: string;
  segmentsRemoved: number;
}

export class LogCleaner {
  private lowWaterMark: number;
  private readonly now: () => number;

  constructor(
    private readonly log: TruncatableLog,
    private readonly snapshots: SnapshotStore,
    private readonly readers: () => ReaderProgress[],
    private readonly options: CleanerOptions,
  ) {
    this.lowWaterMark = log.firstIndex;
    this.now = options.now ?? Date.now;
  }

  get current(): number {
    return this.lowWaterMark;
  }

  async runOnce(): Promise<CleanResult> {
    const snapshot = await this.snapshots.latest();
    if (!snapshot) {
      return { lowWaterMark: this.lowWaterMark, limitedBy: "no snapshot yet", segmentsRemoved: 0 };
    }

    let candidate = snapshot.lastIncludedIndex + 1;
    let limitedBy = "snapshot";
    const now = this.now();

    for (const reader of this.readers()) {
      const active = now - reader.lastSeenAt <= this.options.staleReaderMs;
      const withinLag = this.log.lastIndex - reader.nextIndex <= this.options.maxLagEntries;
      if (active && withinLag && reader.nextIndex < candidate) {
        candidate = reader.nextIndex;
        limitedBy = "reader " + reader.readerId;
      }
    }

    if (candidate <= this.lowWaterMark) {
      return { lowWaterMark: this.lowWaterMark, limitedBy, segmentsRemoved: 0 };
    }
    this.lowWaterMark = candidate; // monotonic: only ever moves forward
    const segmentsRemoved = await this.log.removeSegmentsBelow(candidate);
    return { lowWaterMark: candidate, limitedBy, segmentsRemoved };
  }

  start(intervalMs: number, onResult: (result: CleanResult) => void): () => void {
    let running = false;
    const timer = setInterval(async () => {
      if (running) return; // skip a tick rather than overlap
      running = true;
      try {
        onResult(await this.runOnce());
      } catch (error) {
        console.error("log cleaner failed", error);
      } finally {
        running = false;
      }
    }, intervalMs);
    return () => clearInterval(timer);
  }
}
```

leader सफ़ाईकर्ता को अपने log, अपने snapshot भंडार, और follower प्रगति से जोड़ता है जिसे वह पहले से प्रतिकृति के लिए ट्रैक करता है। जब एक follower low-water mark के नीचे की प्रविष्टि माँगता है, तो leader इसके बजाय एक snapshot के साथ उत्तर देता है।

```typescript
declare const orderLog: TruncatableLog & { read(from: number, max: number): Promise<unknown[]> };
declare const snapshotStore: SnapshotStore & { open(): Promise<ReadableStream<Uint8Array>> };
declare const followerProgress: Map<string, ReaderProgress>;

const cleaner = new LogCleaner(orderLog, snapshotStore, () => [...followerProgress.values()], {
  maxLagEntries: 5_000_000,
  staleReaderMs: 15 * 60_000,
});

const stopCleaner = cleaner.start(30_000, (result) => {
  if (result.segmentsRemoved > 0 || result.limitedBy.startsWith("reader")) {
    console.info("low-water mark " + result.lowWaterMark + " (limited by " + result.limitedBy + ")");
  }
});

type FetchReply =
  | { kind: "entries"; entries: unknown[] }
  | { kind: "install-snapshot"; stream: ReadableStream<Uint8Array> };

async function handleFetch(followerId: string, fromIndex: number): Promise<FetchReply> {
  followerProgress.set(followerId, { readerId: followerId, nextIndex: fromIndex, lastSeenAt: Date.now() });
  if (fromIndex < cleaner.current) {
    return { kind: "install-snapshot", stream: await snapshotStore.open() };
  }
  return { kind: "entries", entries: await orderLog.read(fromIndex, 1_000) };
}

process.once("SIGTERM", stopCleaner);
```

समस्या कहानी का follower, 25 मिनट बाद वापस, या तो अभी भी lag सीमा के भीतर है (और उसकी स्थिति ने उसके लिए log रखा) या उससे परे (और उसे एक snapshot मिलता है)। किसी भी तरह, वह बिना इंसान के ठीक हो जाता है।

## कब उपयोग करें

- आप एक [राइट-अहेड लॉग](../राइट-अहेड-लॉग/) या [रेप्लिकेटेड लॉग](../रेप्लिकेटेड-लॉग/) रखते हैं और सिस्टम चलते समय जगह वापस लेनी होगी।
- आप आवधिक snapshots लेते हैं और चाहते हैं कि पुनर्प्राप्ति उनसे शुरू हो।
- followers, replicas, या उपभोक्ता आपके log को अलग गति से पढ़ते हैं, और उनमें से कुछ कुछ देर ऑफ़लाइन जा सकते हैं।
- आपको संचालकों को समझाना है कि log क्यों सिकुड़ रहा है या नहीं।
- आपका log केवल-जोड़ने वाला है और segments में संग्रहीत है, इसलिए एक उपसर्ग फेंकना सस्ता है।

## कब उपयोग न करें

- log स्थायी रिकॉर्ड है और कभी काटा नहीं जाना चाहिए, जैसे एक [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/) भंडार या एक audit trail में। वहाँ snapshots reads तेज़ करते हैं लेकिन हटाने का लाइसेंस नहीं देते।
- आपको तय करना है कि पाठक कौन सी प्रविष्टियाँ देख सकते हैं। वह [हाई-वॉटर मार्क](../हाई-वॉटर-मार्क/) है, जो log के दूसरे छोर पर commit बिंदु चिह्नित करता है।
- आपको एक उपसर्ग नहीं, विशिष्ट रिकॉर्ड हटाने हैं: उदाहरण के लिए हर key के अधिक्रमित मान। वह key से log compaction है, जो segments फिर से लिखता है।
- आप एक stream प्रोसेसर में इवेंट-समय प्रगति ट्रैक कर रहे हैं (Apache Flink या Apache Beam का “watermark”)। वह एक अलग अवधारणा है जो संयोग से एक नाम साझा करती है: यह अनुमान लगाती है कि input कितना पूर्ण है, न कि क्या हटाया जा सकता है।
- हर पाठक एक टिकाऊ उपभोक्ता है जिसका डेटा कभी खोना नहीं चाहिए, और आप एक snapshot पथ का ख़र्च नहीं उठा सकते। तब retention को सबसे धीमे उपभोक्ता का पालन करना होगा, और आपको lag को सीमित करने के बजाय उस पर alert करना चाहिए।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| डिस्क उपयोग सीमित और पूर्वानुमेय है | सफ़ाई केवल नवीनतम snapshot जितनी ताज़ा है |
| एक अकेला, समझाने योग्य मान हटाने को नियंत्रित करता है | सीमा से आगे गिरे पाठकों को एक snapshot स्थानांतरण चाहिए, जो महँगा है |
| पीछे रहे followers को जानबूझकर बचाया जा सकता है | पाठकों के लिए चिह्न रोकना उनकी सुविधा के लिए डिस्क जगह का व्यापार करता है |
| segmented logs के साथ स्वाभाविक रूप से काम करता है | snapshot-आधारित चिह्नों को निर्धारक, सुसंगत snapshots चाहिए |
| एकदिश चिह्न तर्क और टेस्टिंग को सरल बनाते हैं | निगरानी और tune करने के लिए एक और पृष्ठभूमि प्रक्रिया |

केंद्रीय तनाव जगह वापस लेने और धीमे पाठकों की सेवा के बीच है। केवल snapshot का पालन करने वाला चिह्न डिस्क छोटी रखता है लेकिन हर पीछे रहे follower को एक पूर्ण snapshot स्थानांतरण से गुज़रने पर मजबूर करता है, जो उसके चूके log से कहीं बड़ा हो सकता है। हर पाठक की प्रतीक्षा करने वाला चिह्न followers के प्रति दयालु है जब तक उनमें से एक मर न जाए और डिस्क भर न जाए। एक lag सीमा (प्रविष्टियों, bytes, या समय में) और एक बासीपन timeout आपको दोनों के बीच एक स्पष्ट dial देते हैं। PostgreSQL की `max_slot_wal_keep_size` सेटिंग ठीक इसी कारण से मौजूद है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **पहले snapshot, फिर आगे बढ़ें।** चिह्न को केवल snapshot के टिकाऊ होने के बाद उठाएँ, एक flushed directory प्रविष्टि सहित। एक खोए snapshot से आगे चलने वाला चिह्न डेटा खोता है।
- **कभी पीछे न जाएँ।** चिह्न को स्थायी करें, या startup पर पहले शेष segment से उसे व्युत्पन्न करें, और हर गणना किए उम्मीदवार को कम से कम वर्तमान मान तक सीमित करें।
- **रिपोर्ट करें कि चिह्न को क्या सीमित करता है।** एक dashboard पर “पाठक follower-3 द्वारा सीमित” डिस्क बढ़ने पर बहुत debugging बचाता है।
- **snapshot स्थानांतरणों को सीमित करें।** एक snapshot स्थापित करना bandwidth के लिए सामान्य प्रतिकृति से प्रतिस्पर्धा करता है। उसे टुकड़ों में stream करें और दर-सीमित करें।
- **retention के साथ जोड़ें।** समय-आधारित retention उपभोक्ताओं को एक पूर्वानुमेय गारंटी देती है (“7 दिन का इतिहास”), जबकि snapshot-आधारित चिह्न पुनर्प्राप्ति की रक्षा करते हैं। कई सिस्टम दोनों में से बाद वाला रखते हैं।
- **किनारे को टेस्ट करें।** एक follower का अनुकरण करें जो सीमा के ठीक नीचे रुकता है, ठीक ऊपर, और एक जो ठीक तब लौटता है जब उसका segment हटाया जा रहा हो।

## ज्ञात उपयोग

- Raft पेपर snapshots के ज़रिए log compaction का वर्णन करता है: एक बार snapshot लिखा जाए, तो उसके अंतिम शामिल index तक का log फेंका जा सकता है, और पीछे रहे followers एक InstallSnapshot कॉल के ज़रिए snapshot प्राप्त करते हैं।
- ईटीसीडी Raft snapshots लेता है और पुरानी write-ahead log फ़ाइलें छोड़ता है; अलग से, इसका key-value भंडार एक चुने revision के नीचे revision इतिहास compact करता है।
- अपाचे ज़ूकीपर आवधिक snapshots और transaction logs लिखता है, और इसकी purge सेटिंग्स हाल के snapshots की एक कॉन्फ़िगर की संख्या रखते हुए पुराने हटाती हैं।
- अपाचे काफ़्का समय-आधारित या आकार-आधारित retention के ज़रिए, या स्पष्ट रूप से DeleteRecords API के ज़रिए, हर partition का log start offset आगे बढ़ाता है।
- पोस्टग्रेएसक्यूएल checkpoints के बाद WAL segments हटाता या फिर से उपयोग करता है, replication slots के लिए अतिरिक्त WAL रखता है, और उस retention को `max_slot_wal_keep_size` से सीमित करता है।

## संबंधित पैटर्न

- [राइट-अहेड लॉग](../राइट-अहेड-लॉग/): वह log जिसका उपसर्ग low-water mark आपको फेंकने देता है।
- [सेगमेंटेड लॉग](../सेगमेंटेड-लॉग/): एक उपसर्ग फेंकने को फ़ाइलें हटाने का मामला बनाता है।
- [हाई-वॉटर मार्क](../हाई-वॉटर-मार्क/): दूसरे छोर पर commit बिंदु; low-water mark हमेशा उस पर या उसके नीचे है।
- [स्नैपशॉट](../स्नैपशॉट/): वह checkpoint जो पुरानी प्रविष्टियों को अनावश्यक बनाता है।
- [रेप्लिकेटेड लॉग](../रेप्लिकेटेड-लॉग/): एक प्रतिकृत log में पीछे रहे followers चिह्न को रोकने का मुख्य कारण हैं।
- [लीडर और फ़ॉलोअर](../लीडर-और-फ़ॉलोअर/): leader follower प्रगति ट्रैक करता है और पीछे रहने वालों को snapshots देता है।
- [फ़ॉलोअर रीड](../फ़ॉलोअर-रीड/): reads परोसने वाले followers को उचित रूप से वर्तमान रहना होगा, जो lag सीमाओं को उपयोगकर्ताओं के लिए दृश्यमान बनाता है।

## संदर्भ और आगे पढ़ने के लिए

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023। अध्याय “Low-Water Mark”। <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, “Low-Water Mark”, martinfowler.com। <https://martinfowler.com/articles/patterns-of-distributed-systems/low-watermark.html>
- Diego Ongaro और John Ousterhout, “In Search of an Understandable Consensus Algorithm”, USENIX Annual Technical Conference, 2014, log compaction पर खंड 7। <https://raft.github.io/raft.pdf>
- Diego Ongaro, *Consensus: Bridging Theory and Practice*, PhD शोध प्रबंध, Stanford University, 2014।
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017। <https://dataintensive.net/>
- etcd दस्तावेज़ीकरण, “Maintenance” (इतिहास compaction और defragmentation)। <https://etcd.io/docs/v3.5/op-guide/maintenance/>
- PostgreSQL दस्तावेज़ीकरण, “Replication” कॉन्फ़िगरेशन, `max_slot_wal_keep_size` सहित। <https://www.postgresql.org/docs/current/runtime-config-replication.html>
- Apache Kafka दस्तावेज़ीकरण, log retention सेटिंग्स। <https://kafka.apache.org/documentation/>
