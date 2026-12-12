---
title: हाइब्रिड लॉजिकल क्लॉक
slug: हाइब्रिड-लॉजिकल-क्लॉक
category: distributed-systems
kind: pattern
summary: एक node की भौतिक घड़ी को एक Lamport-शैली counter के साथ जोड़ें ताकि timestamps wall समय के क़रीब रहें, कभी पीछे न जाएँ, और फिर भी nodes के पार कारण को प्रभाव से पहले क्रमबद्ध करें।
aliases:
  - हाइब्रिड लॉजिकल क्लॉक
  - संकर तार्किक घड़ी
  - Hybrid Logical Clock
  - HLC
  - Hybrid clock
  - Hybrid time
tags:
  - logical-time
  - causality
  - multiversion-concurrency-control
  - distributed-systems
related:
  - लैम्पोर्ट-क्लॉक
  - क्लॉक-बाउंड-वेट
  - वर्ज़न्ड-वैल्यू
  - वर्ज़न-वेक्टर
  - जनरेशन-क्लॉक
  - फ़ॉलोअर-रीड
  - रेप्लिकेटेड-लॉग
---
# हाइब्रिड लॉजिकल क्लॉक

## सारांश

एक hybrid logical clock (HLC) दो हिस्सों से बने timestamps देता है: node द्वारा देखा सबसे बड़ा भौतिक समय, और एक छोटा counter जो बराबरी तोड़ता है। यह एक [लैम्पोर्ट क्लॉक](../लैम्पोर्ट-क्लॉक/) की तरह व्यवहार करता है, इसलिए एक प्रभाव को हमेशा उसके कारण से बड़ा timestamp मिलता है, लेकिन इसके timestamps वास्तविक समय की घड़ी-सिंक्रनाइज़ेशन त्रुटि के भीतर भी रहते हैं। आपको ऐसे timestamps मिलते हैं जिन्हें आप क्रमबद्ध कर सकते हैं, जो कार्य-कारण का सम्मान करते हैं, और जिन्हें आप फिर भी “लगभग 14:03:07 UTC” के रूप में पढ़ सकते हैं।

## अन्य नाम

HLC, संकर घड़ी (hybrid clock, Joshi का नाम), संकर समय (hybrid time)। Kulkarni और सहयोगियों ने 2014 में “Logical Physical Clocks” शीर्षक के तहत एल्गोरिदम प्रस्तुत किया।

## उद्देश्य

हर इवेंट को एक संक्षिप्त, एकदिश timestamp दें जो एक तार्किक घड़ी की तरह कार्य-कारण का सम्मान करे और एक भौतिक घड़ी की तरह wall समय का अनुमान लगाए, ताकि वही मान डेटा का वर्ज़न रख सके, इवेंट क्रमबद्ध कर सके, और “as of” समय queries का उत्तर दे सके।

## समस्या

एक भुगतान ledger दो क्षेत्रों में चलता है। हर क्षेत्र की डेटाबेस replica ledger प्रविष्टियों पर मुहर लगाती है ताकि वह सुसंगत snapshot reads परोस सके, [multiversion concurrency control](https://en.wikipedia.org/wiki/Multiversion_concurrency_control) की रीढ़: “इस खाते का 15:00 के समय का शेष दिखाओ”। वित्त भी wall-clock समय से दिन-अंत रिपोर्टें चाहता है।

आप पहले wall-clock timestamps आज़माते हैं। क्षेत्र B की घड़ी क्षेत्र A की से 40 मिलीसेकंड पीछे चलती है। एक ग्राहक क्षेत्र A में $100 जमा करता है, 15:00:00.010 मुहर। जमा क्षेत्र B तक प्रतिकृत होता है, जहाँ उस पर निर्भर $80 की एक निकासी पर B की पिछड़ी घड़ी 14:59:59.995 की मुहर लगाती है। अब एक snapshot “15:00:00.000 के समय” जमा के बिना निकासी दिखाता है, और खाता overdrawn दिखता है। इससे भी बुरा, जब NTP B की घड़ी को पीछे करता है, तो B पर दो क्रमागत writes को घटते timestamps मिल सकते हैं।

आप फिर एक Lamport clock आज़माते हैं। कार्य-कारण ठीक हो जाता है, लेकिन timestamps नंगे counters हैं। क्षेत्र A का counter 8,412,331 पर है और B का 2,190,004 पर; कोई भी वित्त टीम के लिए कुछ अर्थ नहीं रखता, और “15:00 के समय” को एक counter मान में अनुवादित नहीं किया जा सकता।

आपको एक timestamp में दोनों गुण चाहिए।

## संदर्भ और प्रभावी कारक

- **कार्य-कारण का सम्मान होना चाहिए।** अगर एक write दूसरे पर निर्भर है, तो उसका timestamp बड़ा होना चाहिए, hardware घड़ियाँ जो भी कहें।
- **timestamps का कुछ अर्थ होना चाहिए।** snapshot reads, time-to-live, audit trails, और debugging सभी वास्तविक समय के क़रीब एक timestamp चाहते हैं।
- **घड़ियाँ केवल ढीले रूप से सिंक्रनाइज़ हैं।** [NTP](https://en.wikipedia.org/wiki/Network_Time_Protocol) एक अच्छे दिन विचलन को मिलीसेकंड के भीतर और एक बुरे दिन कहीं अधिक रखता है। atomic घड़ियों जैसा विशेष hardware अधिकांश टीमों के लिए उपलब्ध नहीं।
- **timestamps को भंडारण फ़ॉर्मेट में फ़िट होना चाहिए।** एक अकेला 64-bit पूर्णांक keys और indexes के लिए आदर्श है।
- **स्थानीय रूप से एकदिशता आवश्यक है।** एक node को कभी ऐसा timestamp जारी नहीं करना चाहिए जो उसके पहले जारी किए से कम हो, भले ही उसकी घड़ी पीछे की जाए।
- **दोषपूर्ण घड़ियाँ मौजूद हैं।** एक घंटा आगे घड़ी वाला एक node पूरे cluster के timestamps को भविष्य में नहीं घसीटना चाहिए।

## समाधान

हर node अपना पिछला जारी timestamp रखता है, एक जोड़ी `(wallTime, logical)`। `wallTime` node द्वारा देखा सबसे बड़ा भौतिक समय है, अपनी घड़ी से या संदेशों से। `logical` उसी `wallTime` को साझा करने वाले इवेंट गिनता है।

एक स्थानीय या भेजने वाले इवेंट के लिए, भौतिक घड़ी `pt` पढ़ें:

- अगर `pt` `wallTime` से बड़ा है, तो `wallTime = pt` और `logical = 0` सेट करें।
- अन्यथा, `wallTime` रखें और `logical` बढ़ाएँ। इसी तरह घड़ी एकदिश रहती है जब भौतिक समय रुकता है या पीछे जाता है।

`(remoteWall, remoteLogical)` ढोने वाले एक प्राप्ति इवेंट के लिए, `wallTime` को स्थानीय `wallTime`, `remoteWall`, और `pt` के अधिकतम पर सेट करें। फिर इस आधार पर `logical` सेट करें कि उनमें से किसने अधिकतम दिया: मेल खाते counters में से बड़े से एक अधिक, या शून्य अगर अकेला भौतिक समय आगे बढ़ा।

timestamps की तुलना पहले `wallTime` से और दूसरे `logical` से करें। Kulkarni और सहयोगी साबित करते हैं कि `wallTime` कभी वास्तविक भौतिक समय से घड़ी-सिंक्रनाइज़ेशन सीमा से अधिक नहीं भटकता, और कि counter छोटा रहता है। यह जोड़ी को 64 bits में फ़िट करता है: मिलीसेकंड के 48 bits और counter के 16 bits।

प्रतिभागी हैं:

- **भौतिक घड़ी**: node की साधारण wall clock, NTP या समान से सिंक्रनाइज़।
- **संकर घड़ी**: प्रति-node स्टेट और दो अपडेट नियम।
- **संकर timestamp**: `(wallTime, logical)` जोड़ी, अक्सर एक पूर्णांक में पैक।
- **अधिकतम offset**: घड़ी विचलन पर एक कॉन्फ़िगर की सीमा; भविष्य में बहुत आगे का एक दूरस्थ timestamp अपनाने के बजाय अस्वीकार किया जाता है।

HLC अनिश्चितता का इलाज नहीं। अलग nodes पर दो कार्य-कारण से असंबंधित इवेंट अभी भी उनकी अपूर्ण भौतिक घड़ियों से क्रमबद्ध होते हैं। जिन सिस्टम को बाहरी सुसंगतता चाहिए (अगर ट्रांज़ैक्शन T1 वास्तविक समय में T2 के शुरू होने से पहले commit होता है, तो T1 का timestamp कम है) वे HLC के ऊपर एक अनिश्चितता अंतराल या एक [क्लॉक-बाउंड वेट](../क्लॉक-बाउंड-वेट/) जोड़ते हैं।

## संरचना

```mermaid
sequenceDiagram
    participant A as Region A (clock 15:00:00.010)
    participant B as Region B (clock 14:59:59.970)
    Note over A: deposit stamped (15:00:00.010, 0)
    A->>B: replicate deposit (15:00:00.010, 0)
    Note over B: wallTime = max(own, remote, pt) = 15:00:00.010
    Note over B: logical = remote + 1 = 1
    Note over B: withdrawal stamped (15:00:00.010, 2)
    B->>A: replicate withdrawal (15:00:00.010, 2)
    Note over A,B: snapshot at 15:00:00.000 shows neither; at 15:00:00.011 shows both
```

क्षेत्र B की भौतिक घड़ी पिछड़ती है, लेकिन जमा प्राप्त करना B के `wallTime` को A के मान तक आगे खींचता है। B का अगला स्थानीय इवेंट, निकासी, वही `wallTime` और एक बड़ा counter पाता है, इसलिए वह जमा के बाद क्रमबद्ध होता है। एक बार B की भौतिक घड़ी 15:00:00.010 पार कर ले, तो उसके timestamps शून्य counter के साथ अपनी घड़ी को ट्रैक करने लौट आते हैं।

## उदाहरण

घड़ी एक injectable भौतिक घड़ी और एक विचलन रक्षक वाली एक छोटी class है।

```typescript
export interface HybridTimestamp {
  readonly wallTime: number; // milliseconds since the Unix epoch
  readonly logical: number;
}

export function compareHlc(a: HybridTimestamp, b: HybridTimestamp): number {
  return a.wallTime !== b.wallTime ? a.wallTime - b.wallTime : a.logical - b.logical;
}

const LOGICAL_BITS = 16n;
const MAX_LOGICAL = (1 << 16) - 1;

/** Packs into a sortable 64-bit value: 48 bits of milliseconds, 16 bits of counter. */
export function encodeHlc(ts: HybridTimestamp): bigint {
  if (ts.logical > MAX_LOGICAL) throw new RangeError("logical counter overflow");
  return (BigInt(ts.wallTime) << LOGICAL_BITS) | BigInt(ts.logical);
}

export function decodeHlc(value: bigint): HybridTimestamp {
  return { wallTime: Number(value >> LOGICAL_BITS), logical: Number(value & BigInt(MAX_LOGICAL)) };
}

export class ClockSkewError extends Error {
  constructor(readonly remote: HybridTimestamp, readonly localPhysical: number) {
    super(`remote timestamp is ${remote.wallTime - localPhysical} ms ahead of local clock`);
    this.name = "ClockSkewError";
  }
}

export class HybridLogicalClock {
  private last: HybridTimestamp = { wallTime: 0, logical: 0 };

  constructor(
    private readonly maxOffsetMs: number,
    private readonly physicalNow: () => number = Date.now,
  ) {}

  /** Timestamp for a local event or an outgoing message. */
  now(): HybridTimestamp {
    const pt = this.physicalNow();
    this.last =
      pt > this.last.wallTime
        ? { wallTime: pt, logical: 0 }
        : { wallTime: this.last.wallTime, logical: this.last.logical + 1 };
    return this.last;
  }

  /** Timestamp for an event caused by a message stamped elsewhere. */
  update(remote: HybridTimestamp): HybridTimestamp {
    const pt = this.physicalNow();
    if (remote.wallTime - pt > this.maxOffsetMs) throw new ClockSkewError(remote, pt);

    const local = this.last;
    const wallTime = Math.max(local.wallTime, remote.wallTime, pt);
    let logical: number;
    if (wallTime === local.wallTime && wallTime === remote.wallTime) {
      logical = Math.max(local.logical, remote.logical) + 1;
    } else if (wallTime === local.wallTime) {
      logical = local.logical + 1;
    } else if (wallTime === remote.wallTime) {
      logical = remote.logical + 1;
    } else {
      logical = 0;
    }
    this.last = { wallTime, logical };
    return this.last;
  }
}
```

एक ledger replica HLC timestamps को प्रविष्टि वर्ज़न के रूप में उपयोग करती है, प्रतिकृत प्रविष्टियों से timestamps अपनाती है, और wall-clock समयों के साथ “के समय शेष” queries का उत्तर देती है।

```typescript
interface LedgerEntry {
  entryId: string;
  accountId: string;
  amountCents: number; // positive for credits, negative for debits
  stamp: HybridTimestamp;
}

export class LedgerReplica {
  private readonly entries: LedgerEntry[] = [];

  constructor(readonly region: string, private readonly clock: HybridLogicalClock) {}

  post(accountId: string, amountCents: number): LedgerEntry {
    const entry = { entryId: crypto.randomUUID(), accountId, amountCents, stamp: this.clock.now() };
    this.entries.push(entry);
    return entry;
  }

  applyReplicated(entry: LedgerEntry): void {
    this.clock.update(entry.stamp); // pulls our clock past the cause
    this.entries.push(entry);
  }

  balanceAsOf(accountId: string, wallTimeMs: number): number {
    const cutoff: HybridTimestamp = { wallTime: wallTimeMs, logical: MAX_LOGICAL };
    return this.entries
      .filter((e) => e.accountId === accountId && compareHlc(e.stamp, cutoff) <= 0)
      .reduce((sum, e) => sum + e.amountCents, 0);
  }
}

// Region B's clock runs 40 ms behind region A's.
const base = Date.parse("2026-03-02T15:00:00.010Z");
const regionA = new LedgerReplica("eu-west", new HybridLogicalClock(500, () => base));
const regionB = new LedgerReplica("us-east", new HybridLogicalClock(500, () => base - 40));

const deposit = regionA.post("acct-118", 10_000);
regionB.applyReplicated(deposit);
const withdrawal = regionB.post("acct-118", -8_000);
regionA.applyReplicated(withdrawal);

console.log(compareHlc(deposit.stamp, withdrawal.stamp) < 0);                 // true
console.log(regionB.balanceAsOf("acct-118", Date.parse("2026-03-02T15:00:00.011Z"))); // 2000
console.log(encodeHlc(withdrawal.stamp).toString(16)); // sortable key for storage
```

निकासी जमा के बाद क्रमबद्ध होती है भले ही क्षेत्र B की भौतिक घड़ी कहती है कि वह पहले हुई, और हर replica किसी भी “के समय” के लिए एक ही उत्तर देती है। `maxOffsetMs` रक्षक एक बुरी तरह ग़लत घड़ी को मौन timestamp स्फीति के बजाय एक दृश्यमान त्रुटि में बदलता है; उदाहरण के लिए, CockroachDB उस node को बंद करता है जिसकी घड़ी बाक़ी cluster से बहुत अधिक out of sync है।

## कब उपयोग करें

- आप snapshot reads या MVCC के लिए timestamps से डेटा का वर्ज़न रखते हैं और वर्ज़न को nodes के पार कार्य-कारण का सम्मान करना चाहिए।
- उपयोगकर्ता या downstream सिस्टम wall-clock समय से पूछताछ करते हैं (“के समय”, time-to-live, retention) और आपको सही कार्य-कारण क्रम भी चाहिए।
- आप एक 64-bit, क्रमबद्ध करने योग्य timestamp चाहते हैं जो एक डेटाबेस key, एक इवेंट क्रम, और इंसानों द्वारा पढ़ने योग्य एक log फ़ील्ड के रूप में काम करे।
- आपकी घड़ियाँ NTP या एक cloud समय सर्विस से सिंक्रनाइज़ हैं, एक विचलन सीमा के साथ जिसकी आप निगरानी कर सकते हैं, लेकिन आपके पास कोई विशेष समय hardware नहीं।
- आप कई सर्विस से इवेंट विलय करते हैं और कार्य-कारण क्रम और अनुमानित वास्तविक-समय स्थान दोनों चाहते हैं।

## कब उपयोग न करें

- आपको समवर्ती अपडेट का पता लगाना और दोनों रखने हैं। HLC उन्हें मनमाने ढंग से क्रमबद्ध करता है, जैसे Lamport clocks करते हैं; एक [वर्ज़न वेक्टर](../वर्ज़न-वेक्टर/) उपयोग करें।
- आपको संवाद न करने वाले ट्रांज़ैक्शन के लिए सख़्त बाहरी सुसंगतता चाहिए। अकेला HLC पर्याप्त नहीं; अनिश्चितता प्रबंधन या एक [क्लॉक-बाउंड वेट](../क्लॉक-बाउंड-वेट/) जोड़ें।
- आप घड़ी विचलन को बिल्कुल सीमित नहीं कर सकते, उदाहरण के लिए मनमानी घड़ियों वाले उपयोगकर्ता उपकरणों पर। तब `wallTime` हिस्से का बहुत कम अर्थ है, और एक शुद्ध Lamport clock अधिक ईमानदार है।
- wall-clock अर्थ आपके लिए अप्रासंगिक है। एक सादा [लैम्पोर्ट क्लॉक](../लैम्पोर्ट-क्लॉक/) सरल और छोटा है।
- एक अकेला leader पहले से हर वर्ज़न देता है, जैसे एक [रेप्लिकेटेड लॉग](../रेप्लिकेटेड-लॉग/) में; उसका index ही क्रम है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| एक Lamport clock की तरह कार्य-कारण का सम्मान करता है | अभी भी उचित रूप से सिंक्रनाइज़ भौतिक घड़ियों पर निर्भर है |
| timestamps वास्तविक समय के क़रीब हैं और तारीख़ों के रूप में पढ़ने योग्य | समवर्ती इवेंट सत्य से नहीं, विचलित घड़ियों से क्रमबद्ध होते हैं |
| भौतिक घड़ी के पीछे जाने पर भी एकदिश | एक तेज़ घड़ी वाला node दूसरों को तब तक आगे खींचता है जब तक वास्तविक समय बराबर न हो |
| 64 bits में फ़िट होता है; एक sort key और MVCC वर्ज़न के रूप में उपयोग योग्य | एक कॉन्फ़िगर किया अधिकतम offset और उसे लागू करने के लिए निगरानी चाहिए |
| किसी विशेष hardware की ज़रूरत नहीं | अपने आप बाहरी सुसंगतता नहीं देता |

केंद्रीय तनाव इसके बीच है कि आप भौतिक घड़ियों पर कितना भरोसा करते हैं और timestamps से आपको कितना चाहिए। HLC घड़ियों पर बस इतना भरोसा करता है कि timestamps सार्थक रहें, और कभी इतना नहीं कि एक पिछड़ी घड़ी कारण और प्रभाव को फिर से क्रमबद्ध कर सके। क़ीमत यह है कि असंबंधित इवेंट के लिए शुद्धता अभी भी एक विचलन सीमा पर टिकी है। Spanner एक hardware-समर्थित अनिश्चितता अंतराल की प्रतीक्षा करके उस निर्भरता को हटाता है; HLC-आधारित सिस्टम इसके बजाय सीमा को स्पष्ट करते हैं, उसकी निगरानी करते हैं, और उसके भीतर आने वाले reads को पुनःप्रयास या अनिश्चितता restarts से संभालते हैं। HLC तब चुनें जब सीमित विचलन एक ऐसी धारणा है जिसका आप बचाव और निगरानी कर सकते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **restart पर पिछला timestamp स्थायी करें या सीमित करें।** एक crash के बाद, या तो अंतिम जारी `wallTime` फिर से load करें या भौतिक घड़ी के उसे पार करने तक प्रतीक्षा करें, ताकि node कभी एक कम timestamp जारी न करे।
- **अधिकतम offset लागू करें।** उन संदेशों को अस्वीकार या अलग करें जिनका timestamp बहुत आगे है, और भटकती घड़ियों वाले nodes पर alert करें। अन्यथा एक ख़राब घड़ी हर node को आगे घसीटती है।
- **सुसंगत रूप से पैक करें।** bit विभाजन एक बार चुनें (उदाहरण के लिए मिलीसेकंड के 48 bits और counter के 16 bits) और counter के overflow को एक बग संकेतक मानें।
- **हर संदेश से timestamps गुज़ारें,** client responses सहित, ताकि clients Lamport clocks की तरह nodes के पार कार्य-कारण ढो सकें।
- **टेस्ट में एक समर्पित समय सोर्स उपयोग करें।** उदाहरण की तरह भौतिक घड़ी inject करें; विचलन, पीछे की ओर क़दम, और एक घंटा तेज़ घड़ी वाले node का अनुकरण करें।
- **Read अनिश्चितता।** जब timestamp `t` पर एक read `t` से थोड़ा ऊपर लेकिन अधिकतम offset के भीतर मुहर वाला एक मान देखता है, तो आप नहीं बता सकते कि वह वास्तविक समय में read से पहले हुआ या नहीं। CockroachDB ऐसे reads को एक ऊँचे timestamp पर restart करता है।

## ज्ञात उपयोग

- कॉकरोचडीबी MVCC वर्ज़न और ट्रांज़ैक्शन क्रम के लिए HLC timestamps उपयोग करता है, एक कॉन्फ़िगर किए अधिकतम घड़ी offset के साथ।
- युगाबाइटडीबी अपने वितरित ट्रांज़ैक्शन और MVCC के लिए hybrid logical clocks उपयोग करता है।
- मोंगोडीबी का cluster time, संस्करण 3.6 से causal consistency sessions के लिए उपयोग, Tyulenev और सहयोगियों द्वारा वर्णित एक hybrid logical clock है।
- जोशी की सूची Lamport clocks पर बनाते हुए, एक key-value भंडार में मानों का वर्ज़न रखने के लिए एक hybrid clock का वर्णन करती है।

## संबंधित पैटर्न

- [लैम्पोर्ट क्लॉक](../लैम्पोर्ट-क्लॉक/): विशुद्ध तार्किक पूर्वज; HLC उसमें भौतिक समय जोड़ता है।
- [क्लॉक-बाउंड वेट](../क्लॉक-बाउंड-वेट/): बाहरी सुसंगतता देने के लिए घड़ी अनिश्चितता की प्रतीक्षा करता है, अक्सर HLC timestamps के ऊपर।
- [वर्ज़न्ड वैल्यू](../वर्ज़न्ड-वैल्यू/): मानों को वर्ज़न के तहत संग्रहीत करता है; HLC timestamps एक आम वर्ज़न फ़ॉर्मेट हैं।
- [वर्ज़न वेक्टर](../वर्ज़न-वेक्टर/): समवर्तिता का पता लगाने के लिए प्रति-node इतिहास ट्रैक करता है, जो HLC नहीं कर सकता।
- [जनरेशन क्लॉक](../जनरेशन-क्लॉक/): अलग इवेंट के बजाय नेतृत्व अवधियाँ क्रमबद्ध करता है।
- [फ़ॉलोअर रीड](../फ़ॉलोअर-रीड/): एक सुरक्षित HLC timestamp पर followers से reads परोसना घड़ी उपयोग करने का एक आम तरीक़ा है।
- [रेप्लिकेटेड लॉग](../रेप्लिकेटेड-लॉग/): total order का एक वैकल्पिक सोर्स जब एक अकेला leader writes को क्रमबद्ध करता है।

## संदर्भ और आगे पढ़ने के लिए

- Sandeep S. Kulkarni, Murat Demirbas, Deepak Madappa, Bharadwaj Avva, और Marcelo Leone, “Logical Physical Clocks”, Proceedings of the 18th International Conference on Principles of Distributed Systems (OPODIS), Springer, 2014। University at Buffalo तकनीकी रिपोर्ट के रूप में विस्तारित संस्करण: <https://cse.buffalo.edu/tech-reports/2014-04.pdf>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023। अध्याय “Hybrid Clock”। <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, “Hybrid Clock”, martinfowler.com। <https://martinfowler.com/articles/patterns-of-distributed-systems/hybrid-clock.html>
- Leslie Lamport, “Time, Clocks, and the Ordering of Events in a Distributed System”, *Communications of the ACM* 21(7), 1978। <https://lamport.azurewebsites.net/pubs/time-clocks.pdf>
- Spencer Kimball और Irfan Sharif, “Living without atomic clocks: Where CockroachDB and Spanner diverge”, Cockroach Labs blog। <https://www.cockroachlabs.com/blog/living-without-atomic-clocks/>
- James C. Corbett और सहयोगी, “Spanner: Google's Globally-Distributed Database”, OSDI, 2012। <https://research.google/pubs/spanner-googles-globally-distributed-database-2/>
- Misha Tyulenev और सहयोगी, “Implementation of Cluster-wide Logical Clock and Causal Consistency in MongoDB”, Proceedings of the ACM SIGMOD International Conference on Management of Data, 2019।
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, अध्याय 8, “Unreliable Clocks”। <https://dataintensive.net/>
- Wikipedia, “Clock synchronization”। <https://en.wikipedia.org/wiki/Clock_synchronization>
