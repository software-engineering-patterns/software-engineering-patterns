---
title: क्लॉक-बाउंड वेट
slug: क्लॉक-बाउंड-वेट
category: distributed-systems
kind: pattern
summary: ऐसी घड़ियाँ उपयोग करें जो एक सीमित त्रुटि अंतराल रिपोर्ट करें, और एक write स्वीकृत करने या एक read परोसने से पहले उस अनिश्चितता की प्रतीक्षा करें, ताकि अलग nodes के timestamps इवेंट को उसी तरह क्रमबद्ध करें जैसे वास्तविक समय करता है।
aliases:
  - क्लॉक-बाउंड वेट
  - घड़ी-सीमित प्रतीक्षा
  - Clock-Bound Wait
  - Commit Wait
tags:
  - time
  - clocks
  - consistency
  - distributed-systems
related:
  - हाइब्रिड-लॉजिकल-क्लॉक
  - लैम्पोर्ट-क्लॉक
  - वर्ज़न्ड-वैल्यू
  - लीज़
  - रेप्लिकेटेड-लॉग
  - टू-फ़ेज़-कमिट
  - फ़ॉलोअर-रीड
---
# क्लॉक-बाउंड वेट

## सारांश

Clock-Bound Wait स्वीकार करता है कि हर node की घड़ी किसी सीमित मात्रा से अनिश्चित है, और उस अनिश्चितता का भुगतान संदेशों के बजाय समय से करता है। एक timestamp सौंपने वाला node write स्वीकृत करने से पहले तब तक प्रतीक्षा करता है जब तक cluster की हर घड़ी के उसे पार कर चुकने की गारंटी न हो, और एक timestamp पर पढ़ने को कहा गया node तब तक प्रतीक्षा करता है जब तक उसकी अपनी घड़ी के उस timestamp को पार कर चुकने की गारंटी न हो। प्रतीक्षा के बाद, timestamp क्रम पूरे cluster में वास्तविक-समय क्रम से मेल खाता है।

## अन्य नाम

कमिट प्रतीक्षा (commit wait), पैटर्न के write-पक्ष आधे के लिए Google के Spanner पेपर में उपयोग किया नाम।

## उद्देश्य

अलग nodes के timestamps को तुलनीय बनाएँ, ताकि अगर एक ऑपरेशन दूसरे के शुरू होने से पहले (वास्तविक समय में) समाप्त होता है, तो पहले को हमेशा छोटा timestamp मिले, भले ही cluster में कोई दो घड़ियाँ ठीक सहमत न हों।

## समस्या

एक बैंक खाता शेष एक बहु-क्षेत्र डेटाबेस में संग्रहीत करता है जो हर key के लिए एक [वर्ज़न्ड वैल्यू](../वर्ज़न्ड-वैल्यू/) रखता है, write के wall-clock समय से टैग किया। एक ग्राहक Frankfurt में $500 जमा करता है; write पर Frankfurt node की घड़ी की मुहर लगती है और उसे स्वीकृत किया जाता है। एक सेकंड बाद, ग्राहक का फ़ोन Virginia node से शेष माँगता है, और Virginia अपने वर्तमान समय से बाद न होने वाले timestamp के साथ नवीनतम वर्ज़न पढ़ता है।

Virginia की घड़ी Frankfurt की से 3 मिलीसेकंड पीछे चलती है। यह [Network Time Protocol](https://en.wikipedia.org/wiki/Network_Time_Protocol) से सिंक्रनाइज़ सर्वरों के लिए एक पूरी तरह सामान्य [clock skew](https://en.wikipedia.org/wiki/Clock_skew) है। जमा के बाद उन 3 मिलीसेकंड के लिए, Virginia का “अभी” जमा के timestamp से पहले है, इसलिए Virginia पुराना शेष लौटाता है। जमा हुआ, स्वीकृत हुआ, और फिर एक बाद के read ने उसे नहीं देखा। यह [linearizability](https://en.wikipedia.org/wiki/Linearizability) तोड़ता है, और यह ठीक उस प्रकार की विसंगति है जो साल में एक बार एक हैरान करने वाले सपोर्ट टिकट के रूप में प्रकट होती है।

एक [लैम्पोर्ट क्लॉक](../लैम्पोर्ट-क्लॉक/) जैसी तार्किक घड़ियाँ इवेंट को क्रमबद्ध करेंगी अगर read जमा का timestamp ढोता। यहाँ ऐसा नहीं: फ़ोन ने दो अलग क्षेत्रों से बात की और उनके बीच कुछ पास नहीं किया। आपको ऐसे timestamps चाहिए जो दोनों ऑपरेशनों को जोड़ने वाले किसी संदेश के बिना वास्तविक-समय क्रम का सम्मान करें।

## संदर्भ और प्रभावी कारक

- **घड़ियाँ असहमत हैं।** सिंक्रनाइज़ेशन विचलन संकरा करता है लेकिन कभी हटाता नहीं; भटकाव, नेटवर्क विलंब, और leap smearing सभी त्रुटि जोड़ते हैं।
- **वास्तविक-समय क्रम उपयोगकर्ताओं के लिए मायने रखता है।** एक write स्वीकृत होने के बाद, कहीं भी हर बाद के read को उसे देखना चाहिए।
- **क्षेत्रों के पार समन्वय महँगा है।** महाद्वीपों के बीच एक round trip दसियों मिलीसेकंड ख़र्च करता है; प्रति read एक से बचना मूल्यवान है।
- **अनिश्चितता मापी जा सकती है।** अच्छा समय infrastructure केवल समय नहीं बल्कि यह भी रिपोर्ट कर सकता है कि वह कितना ग़लत हो सकता है।
- **प्रतीक्षा latency ख़र्च करती है।** अनिश्चितता का हर मिलीसेकंड writes, reads, या दोनों में जोड़ा एक मिलीसेकंड बन जाता है।
- **सीमाएँ भरोसेमंद होनी चाहिए।** अगर वास्तविक त्रुटि कभी रिपोर्ट की सीमा से अधिक हो, तो गारंटी चुपचाप टूट जाती है।

## समाधान

“कितना समय है?” को “यह सबसे जल्दी और सबसे देर कितना हो सकता है?” से बदलें। एक सीमित घड़ी एक अंतराल `[earliest, latest]` लौटाती है जिसमें वास्तविक समय होने की गारंटी है। अंतराल की चौड़ाई वर्तमान अनिश्चितता है, आमतौर पर एक अच्छे समय सोर्स के साथ कुछ मिलीसेकंड और समर्पित hardware के साथ एक मिलीसेकंड से कम।

फिर दो नियम लागू करें:

1. **Write प्रतीक्षा (commit wait)।** जब एक node एक write commit करता है, तो वह timestamp `ts = now().latest` सौंपता है, जो वास्तविक समय पर या उसके बाद है। वह write को टिकाऊ और प्रतिकृत बनाता है, और फिर client को स्वीकृत करने से पहले `now().earliest > ts` होने तक प्रतीक्षा करता है। उस बिंदु पर, cluster के हर सही ढंग से सिंक्रनाइज़ node पर वास्तविक समय `ts` से आगे है, इसलिए कहीं भी बाद में शुरू होने वाला कोई भी read `ts` से बड़ा read timestamp चुनेगा।
2. **Read प्रतीक्षा।** जब एक node से एक timestamp पर पढ़ने को कहा जाता है, उदाहरण के लिए एक client द्वारा दिया या दूसरे node द्वारा चुना, और वह timestamp इस node पर अभी सुरक्षित रूप से अतीत में नहीं है, तो node `now().earliest > readTs` होने तक प्रतीक्षा करता है। प्रतीक्षा के बाद, इस node द्वारा भविष्य में स्वीकार किया कोई write `readTs` पर या नीचे timestamp नहीं पा सकता, इसलिए read परिणाम बाद में प्रकट होने वाले write से अमान्य नहीं हो सकता।

दोनों प्रतीक्षाएँ अधिकतम लगभग अनिश्चितता अंतराल की चौड़ाई जितनी चलती हैं। पैटर्न घड़ी अनिश्चितता को latency में बदलता है, यही कारण है कि इस पर निर्भर सिस्टम उस अनिश्चितता को छोटा रखने में निवेश करते हैं।

प्रतिभागी हैं:

- **सीमित घड़ी**: एक समय सोर्स जो वास्तविक समय रखने की गारंटी वाला एक अंतराल लौटाता है (Spanner का TrueTime, AWS का ClockBound daemon, या NTP आँकड़ों से एक सतर्क अनुमान)।
- **संस्करणित भंडार**: प्रति key कई timestamped वर्ज़न रखता है ताकि एक timestamp पर reads संभव हों।
- **लेखक (ट्रांज़ैक्शन समन्वयक)**: commit timestamp सौंपता है और commit wait करता है।
- **पाठक**: एक read timestamp चुनता या प्राप्त करता है और पढ़ने से पहले उसके सुरक्षित रूप से अतीत में होने तक प्रतीक्षा करता है।

## संरचना

```mermaid
sequenceDiagram
    participant C as Client
    participant F as Frankfurt node
    participant V as Virginia node
    C->>F: deposit 500
    Note over F: now() = [100, 107], ts = 107
    F->>V: replicate balance at ts 107
    Note over F: wait until now().earliest > 107
    F-->>C: acknowledged at ts 107
    C->>V: read balance
    Note over V: now() = [105, 112], read at 112
    V-->>C: balance includes deposit
```

Frankfurt की घड़ी कहती है कि वास्तविक समय 100 और 107 के बीच कहीं है, इसलिए वह जमा पर 107 की मुहर लगाता है, सबसे देर संभव वर्तमान समय। वह write की प्रतिकृति बनाता है, फिर स्वीकृत करने से पहले तब तक प्रतीक्षा करता है जब तक उसका सबसे जल्दी अनुमान भी 107 पार न कर ले। जब तक client “हो गया” सुनता है, वास्तविक समय 107 से आगे है। जब client फिर Virginia से पूछता है, तो Virginia के अंतराल में वास्तविक समय होना चाहिए, इसलिए उसकी सबसे देर सीमा 107 से ऊपर है, और उस timestamp पर एक read जमा शामिल करता है, commit के दौरान हुई प्रतिकृति के अलावा दोनों ऑपरेशनों के बीच किसी संदेश के बिना।

## उदाहरण

नीचे की सीमित घड़ी अपना अंतराल system घड़ी और एक कॉन्फ़िगर की अधिकतम त्रुटि से निकालती है। production में आप वास्तविक त्रुटि सीमा के लिए एक समय daemon से पूछेंगे; interface वही रहता है।

```typescript
import { performance } from "node:perf_hooks";
import { setTimeout as sleep } from "node:timers/promises";

export interface TimeInterval {
  readonly earliest: number; // milliseconds since the Unix epoch
  readonly latest: number;
}

export interface BoundedClock {
  now(): TimeInterval;
}

export class SystemBoundedClock implements BoundedClock {
  constructor(private readonly maxErrorMs: number, private readonly offsetMs = 0) {}

  now(): TimeInterval {
    const t = performance.timeOrigin + performance.now() + this.offsetMs;
    return { earliest: t - this.maxErrorMs, latest: t + this.maxErrorMs };
  }
}

/** Resolve once every correctly synchronized clock has passed the timestamp. */
export async function waitUntilPast(clock: BoundedClock, ts: number): Promise<number> {
  const started = performance.now();
  for (let now = clock.now(); now.earliest <= ts; now = clock.now()) {
    await sleep(Math.max(1, Math.ceil(ts - now.earliest)));
  }
  return performance.now() - started;
}

interface Version {
  readonly ts: number;
  readonly value: number;
}

export class VersionedStore {
  private readonly versions = new Map<string, Version[]>();

  put(key: string, ts: number, value: number): void {
    const list = this.versions.get(key) ?? [];
    list.push({ ts, value });
    list.sort((a, b) => a.ts - b.ts);
    this.versions.set(key, list);
  }

  getAt(key: string, ts: number): Version | undefined {
    const list = this.versions.get(key) ?? [];
    for (let i = list.length - 1; i >= 0; i--) if (list[i].ts <= ts) return list[i];
    return undefined;
  }
}
```

हर क्षेत्र अपनी घड़ी और अपनी replica के साथ एक node चलाता है। इस सरलीकृत model में writes synchronous रूप से प्रतिकृत होते हैं, फिर commit wait करते हैं; एक दिए timestamp पर reads read wait करते हैं।

```typescript
export class RegionNode {
  readonly store = new VersionedStore();
  private peers: RegionNode[] = [];

  constructor(readonly region: string, private readonly clock: BoundedClock) {}

  snapshotTimestamp(): number {
    return this.clock.now().latest;
  }

  connect(peers: RegionNode[]): void {
    this.peers = peers.filter((p) => p !== this);
  }

  async write(key: string, value: number): Promise<{ ts: number; waitedMs: number }> {
    const ts = this.clock.now().latest;
    this.store.put(key, ts, value);
    for (const peer of this.peers) peer.store.put(key, ts, value); // stands in for consensus replication
    const waitedMs = await waitUntilPast(this.clock, ts); // commit wait
    return { ts, waitedMs };
  }

  async read(key: string, atTs?: number): Promise<number | undefined> {
    const readTs = atTs ?? this.clock.now().latest;
    await waitUntilPast(this.clock, readTs); // read wait: no future local write can land at or below readTs
    return this.store.getAt(key, readTs)?.value;
  }
}

// Frankfurt's clock runs 3 ms ahead of Virginia's; both promise an error bound of 4 ms.
const frankfurt = new RegionNode("eu-central", new SystemBoundedClock(4, +1.5));
const virginia = new RegionNode("us-east", new SystemBoundedClock(4, -1.5));
const cluster = [frankfurt, virginia];
cluster.forEach((node) => node.connect(cluster));

await frankfurt.write("acct-7731:balance", 1_200);
const deposit = await frankfurt.write("acct-7731:balance", 1_700);
console.log(`deposit at ${deposit.ts.toFixed(1)}, commit wait ${deposit.waitedMs.toFixed(1)} ms`);

// A read that starts after the acknowledgment sees the deposit in any region.
console.log(await virginia.read("acct-7731:balance")); // 1700

// A snapshot read at a timestamp picked by Frankfurt waits on Virginia if needed.
const reportTs = frankfurt.snapshotTimestamp();
console.log(await virginia.read("acct-7731:balance", reportTs)); // 1700
```

4 मिलीसेकंड की त्रुटि सीमा के साथ, हर commit wait लगभग 8 मिलीसेकंड चलती है: timestamp अंतराल के शीर्ष पर लिया गया था, और node अंतराल के तल के उसे पार करने तक प्रतीक्षा करता है। वह क़ीमत है, हर write पर चुकाई, क्षेत्रों के पार दो ऑपरेशनों को क्रमबद्ध करने के लिए कभी एक संदेश की ज़रूरत न होने की।

## कब उपयोग करें

- आपको nodes या क्षेत्रों के पार linearizable या बाहरी रूप से सुसंगत reads और writes चाहिए, और आप हर read पर एक समन्वय round trip से बचना चाहते हैं।
- आपका infrastructure कसी, भरोसेमंद घड़ी-त्रुटि सीमाएँ देता है, उदाहरण के लिए GPS और atomic-घड़ी संदर्भ, एक cloud प्रदाता की सटीक समय सर्विस, या एक समय daemon जो अपनी त्रुटि रिपोर्ट करता है।
- आप किसी भी replica से एक चुने timestamp पर सुसंगत snapshot reads परोसते हैं, जैसे backups, विश्लेषण queries, या cross-region रिपोर्टें।
- write latency कुछ मिलीसेकंड सोख सकती है, लेकिन cross-region read latency एक पूरा round trip नहीं सोख सकती।
- आप एक बहु-संस्करण डेटाबेस बना या चुन रहे हैं जहाँ timestamps ट्रांज़ैक्शन क्रमबद्ध करते हैं।

## कब उपयोग न करें

- आपकी घड़ियों की कोई विश्वसनीय त्रुटि सीमा नहीं। एक अनुमानित सीमा पर आधारित प्रतीक्षा शुद्धता का एक झूठा भाव देती है। हर ऑपरेशन पर सहमति या कमज़ोर गारंटियों वाला एक [हाइब्रिड लॉजिकल क्लॉक](../हाइब्रिड-लॉजिकल-क्लॉक/) उपयोग करें।
- अनिश्चितता बड़ी है (दसियों या सैकड़ों मिलीसेकंड)। हर write उतनी देर प्रतीक्षा करेगा; साधारण सहमति तेज़ हो सकती है।
- आपको केवल उन ऑपरेशनों के बीच कार्य-कारण क्रम चाहिए जो पहले से संदेशों का आदान-प्रदान करते हैं। एक [लैम्पोर्ट क्लॉक](../लैम्पोर्ट-क्लॉक/) या hybrid clock कोई प्रतीक्षा ख़र्च नहीं करता।
- एक अकेला leader एक key के सभी reads और writes परोसता है। leader पहले से ऑपरेशन क्रमबद्ध करता है; कोई cross-node घड़ी तुलना आवश्यक नहीं।
- आपका कार्यभार write-भारी और latency-संवेदी है जबकि reads बासीपन सह सकते हैं, जैसे telemetry ingestion।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| प्रति read बिना अतिरिक्त संदेशों के nodes के पार वास्तविक-समय क्रम | हर write (या read) घड़ी अनिश्चितता के अनुपाती एक प्रतीक्षा चुकाता है |
| किसी भी timestamp पर किसी भी replica से सुसंगत snapshot reads | शुद्धता इस पर निर्भर है कि घड़ी सीमा का कभी उल्लंघन न हो |
| सीमा टिकने पर कहने और तर्क करने में सरल | अच्छा समय infrastructure और घड़ी त्रुटि की निगरानी चाहिए |
| एक केंद्रीय timestamp oracle के बिना वैश्विक रूप से बढ़ता है | टेस्ट करना कठिन: उल्लंघन केवल घड़ियों के दुर्व्यवहार पर प्रकट होते हैं |
| बहु-संस्करण भंडारण और two-phase commit के साथ जुड़ता है | बड़ी या उतार-चढ़ाव वाली अनिश्चितता सीधे latency बिगाड़ती है |

केंद्रीय तनाव समय infrastructure और latency के बीच है। आप अपनी घड़ियों से जो हर मिलीसेकंड अनिश्चितता हटाते हैं, वह हर write से एक मिलीसेकंड प्रतीक्षा हटाता है। Google ने TrueTime की अनिश्चितता छोटी रखने के लिए Spanner के लिए GPS receivers और atomic घड़ियों में निवेश किया; CockroachDB ने विशेष hardware आवश्यक न करना चुना और इसके बजाय एक चौड़ा कॉन्फ़िगर किया अधिकतम offset, एक [हाइब्रिड लॉजिकल क्लॉक](../हाइब्रिड-लॉजिकल-क्लॉक/), और एक अनिश्चितता window के भीतर read restarts उपयोग करता है, हर write पर प्रतीक्षा के बजाय कभी-कभी पुनःप्रयास स्वीकार करते हुए। आप कौन सा पक्ष चुनते हैं यह इस पर निर्भर है कि आपका प्लेटफ़ॉर्म समय के बारे में क्या गारंटी दे सकता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **केवल रिपोर्ट की सीमाओं पर भरोसा करें।** अंतराल समय daemon के अपने त्रुटि अनुमान से निकालें, उस स्थिरांक से नहीं जिसके सुरक्षित होने की आप आशा करते हैं। AWS का open-source ClockBound daemon ठीक इसी प्रकार का अंतराल उजागर करता है।
- **production में घड़ी सीमा पर नज़र रखें।** रिपोर्ट की अनिश्चितता बढ़ने पर alert करें, और nodes से उनकी घड़ी असिंक्रनाइज़ होने पर परोसना बंद करवाएँ (या धीमे समन्वय पर लौटवाएँ)। एक टूटी घड़ी वाले node को क्रम का उल्लंघन करने के बजाय स्वयं को हटाना होगा।
- **प्रतीक्षा को उपयोगी काम से अतिव्याप्त करें।** Spanner commit wait को Paxos के ज़रिए प्रतिकृति के समानांतर चलाता है, इसलिए प्रतिकृति समाप्त होने तक प्रतीक्षा अक्सर पहले ही समाप्त हो चुकी होती है।
- **reads के लिए उड़ान-में writes ट्रैक करें।** एक वास्तविक भंडार को उन writes की भी प्रतीक्षा करनी होगी जिन्हें read timestamp से नीचे एक timestamp सौंपा गया लेकिन अभी लागू नहीं हुए। Spanner उस बिंदु को जिस तक एक replica पूर्ण है उसका safe time कहता है।
- **अंतराल के शीर्ष से timestamps उपयोग करें।** writes को `latest` सौंपना और प्रतीक्षा करते समय `earliest` से तुलना करना वह है जो तर्क को काम करवाता है; दोनों को मिला देना उसे चुपचाप तोड़ता है।
- **read-restart विकल्प पर विचार करें।** प्रतीक्षा के बजाय, अपनी अनिश्चितता window के भीतर एक मान पाने वाला पाठक एक ऊँचे timestamp पर फिर शुरू कर सकता है। यह लागत को हर write से कभी-कभार के read पर ले जाता है।
- **नेतृत्व के लिए leases सावधानी से उपयोग करें।** leader [लीज़](../लीज़/) भी सीमित घड़ी भटकाव पर निर्भर हैं; दोनों उपयोग करने वाले सिस्टम को अपनी सीमाएँ एक ही सोर्स से निकालनी चाहिए।

## ज्ञात उपयोग

- गूगल स्पैनर TrueTime API उपयोग करता है, जो एक सीमित त्रुटि के साथ एक अंतराल लौटाता है, और बाहरी सुसंगतता देने के लिए commit wait करता है।
- कॉकरोचडीबी एक कॉन्फ़िगर किए अधिकतम घड़ी offset पर आधारित एक अनिश्चितता अंतराल ट्रैक करता है और उसके भीतर मान पाने वाले reads को restart करता है; global tables के लिए यह भविष्य के timestamps पर भी लिखता है और ट्रांज़ैक्शन से अंतर की प्रतीक्षा करवाता है, एक commit-wait शैली विलंब।
- युगाबाइटडीबी एक कॉन्फ़िगर किए अधिकतम घड़ी विचलन के साथ hybrid time उपयोग करता है और अनिश्चितता window के भीतर reads संभालता है।
- एडब्ल्यूएस ClockBound प्रकाशित करता है, एक open-source daemon और client library जो ठीक इसी प्रकार के एल्गोरिदम में उपयोग के लिए घड़ी त्रुटि सीमाएँ रिपोर्ट करती है।

## संबंधित पैटर्न

- [हाइब्रिड लॉजिकल क्लॉक](../हाइब्रिड-लॉजिकल-क्लॉक/): भौतिक समय को एक तार्किक counter के साथ जोड़ता है; बिना प्रतीक्षा के कार्य-कारण सुरक्षित रखता है, लेकिन असंबंधित ऑपरेशनों के बीच वास्तविक-समय क्रम की गारंटी नहीं देता।
- [लैम्पोर्ट क्लॉक](../लैम्पोर्ट-क्लॉक/): संदेशों से विशुद्ध तार्किक क्रम; कोई घड़ी धारणाएँ नहीं और कोई प्रतीक्षा नहीं।
- [वर्ज़न्ड वैल्यू](../वर्ज़न्ड-वैल्यू/): वह बहु-संस्करण भंडारण जो एक timestamp पर reads होने देता है।
- [लीज़](../लीज़/): एक और पैटर्न जिसकी सुरक्षा सीमित घड़ी भटकाव पर निर्भर है।
- [रेप्लिकेटेड लॉग](../रेप्लिकेटेड-लॉग/): timestamped writes की प्रतिकृति बनाता है; commit wait log प्रतिकृति से अतिव्याप्त हो सकती है।
- [टू-फ़ेज़ कमिट](../टू-फ़ेज़-कमिट/): वितरित ट्रांज़ैक्शन प्रतिभागियों के पार एक commit timestamp चुनते हैं और फिर प्रतीक्षा करते हैं।
- [फ़ॉलोअर रीड](../फ़ॉलोअर-रीड/): सीमित घड़ियाँ followers को एक सुरक्षित timestamp पर सुसंगत reads परोसने देती हैं।

## संदर्भ और आगे पढ़ने के लिए

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023। <https://martinfowler.com/books/patterns-distributed.html>
- Unmesh Joshi, “Clock-Bound Wait”, martinfowler.com। <https://martinfowler.com/articles/patterns-of-distributed-systems/clock-bound-wait.html>
- James C. Corbett और सहयोगी, “Spanner: Google's Globally-Distributed Database”, OSDI 2012। <https://www.usenix.org/conference/osdi12/technical-sessions/presentation/corbett>
- Barbara Liskov, “Practical Uses of Synchronized Clocks in Distributed Systems”, Proceedings of the Tenth Annual ACM Symposium on Principles of Distributed Computing (PODC), 1991।
- Cockroach Labs, “Transaction Layer”, CockroachDB दस्तावेज़ीकरण। <https://www.cockroachlabs.com/docs/stable/architecture/transaction-layer>
- Amazon Web Services, ClockBound। <https://github.com/aws/clock-bound>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, अध्याय 8, “The Trouble with Distributed Systems”। <https://dataintensive.net/>
- Wikipedia, “Clock synchronization”। <https://en.wikipedia.org/wiki/Clock_synchronization>
- Wikipedia, “Spanner (database)”। <https://en.wikipedia.org/wiki/Spanner_(database)>
