---
title: लैम्पोर्ट क्लॉक
slug: लैम्पोर्ट-क्लॉक
category: distributed-systems
kind: pattern
summary: nodes के पार इवेंट को एक तार्किक counter से क्रमबद्ध करें जिसे हर node हर इवेंट पर बढ़ाता है और प्राप्त किसी भी बड़े मान से आगे ले जाता है, ताकि कारणों को उनके प्रभावों से हमेशा छोटे timestamps मिलें।
aliases:
  - लैम्पोर्ट क्लॉक
  - लैम्पोर्ट घड़ी
  - Lamport Clock
  - Lamport timestamp
  - Logical clock
tags:
  - logical-time
  - causality
  - ordering
  - distributed-systems
related:
  - हाइब्रिड-लॉजिकल-क्लॉक
  - वर्ज़न-वेक्टर
  - जनरेशन-क्लॉक
  - वर्ज़न्ड-वैल्यू
  - रेप्लिकेटेड-लॉग
  - कोरम
  - लीडरलेस-रेप्लिकेशन
---
# लैम्पोर्ट क्लॉक

## सारांश

एक Lamport clock हर node द्वारा रखा एक पूर्णांक counter है। node हर स्थानीय इवेंट के लिए इसे बढ़ाता है, हर संदेश के साथ इसे भेजता है, और एक संदेश प्राप्त करने पर अपने counter को अपने मान और प्राप्त मान में से बड़े से एक अधिक पर सेट करता है। परिणामी timestamps कार्य-कारण का सम्मान करते हैं: अगर एक इवेंट ने दूसरे को प्रभावित किया हो सकता था, तो पहले को छोटी संख्या मिलती है। node ID से बराबरी तोड़ें और आपको सभी इवेंट का एक [total order](https://en.wikipedia.org/wiki/Total_order) मिलता है जिस पर हर node सहमत है, किसी भौतिक घड़ी पर भरोसा किए बिना।

## अन्य नाम

Lamport timestamp, अदिश तार्किक घड़ी (scalar logical clock)। “तार्किक घड़ी” किसी भी ऐसी घड़ी के लिए सामान्य शब्द है जो सेकंड के बजाय इवेंट गिनती है; Lamport के 1978 के पेपर ने यह विचार प्रस्तुत किया।

## उद्देश्य

एक वितरित सिस्टम में हर इवेंट को एक ऐसा timestamp दें जो कारण और प्रभाव के अनुरूप हो, केवल counters और उन संदेशों का उपयोग करके जो सिस्टम पहले से भेजता है।

## समस्या

एक ऑर्डर सर्विस पर विचार करें जो एक load balancer के पीछे दो सर्वरों पर चलती है, हर एक ऑर्डर स्थिति को अपनी replica में संग्रहीत करता है। एक ग्राहक सपोर्ट एजेंट ऑर्डर 7731 को “रोका गया” चिह्नित करता है और request सर्वर 1 पर पहुँचता है। एक सेकंड बाद, एजेंट “छोड़ो” पर क्लिक करता है, और load balancer वह request सर्वर 2 को भेजता है। प्रतिकृति के दौरान, दोनों सर्वर दोनों अपडेट के बारे में जानते हैं। कौन जीतता है?

अगर हर सर्वर writes पर अपनी wall clock की मुहर लगाता है, तो उत्तर [clock synchronization](https://en.wikipedia.org/wiki/Clock_synchronization) पर निर्भर है। सर्वर 2 की घड़ी सर्वर 1 की से 400 मिलीसेकंड पीछे है, इसलिए “छोड़ो” को “रोका गया” से पहले का timestamp मिलता है, और सिस्टम निष्कर्ष निकालता है कि ऑर्डर रोका रहना चाहिए। एजेंट ने छोड़ना होते देखा और अब उसे पूर्ववत देखता है। रास्ते में कुछ नहीं खोया; समस्या यह है कि wall clocks “यह उसके कारण हुआ” व्यक्त नहीं कर सकतीं।

एजेंट का दूसरा क्लिक पहले का परिणाम था: एजेंट ने “छोड़ो” पर क्लिक करने से पहले “रोका गया” response देखा। वह संबंध वह है जिसे Lamport ने [happened-before](https://en.wikipedia.org/wiki/Happened-before) कहा। आपको ऐसे timestamps चाहिए जो उसका सम्मान करें, quartz crystals जो भी कहें।

## संदर्भ और प्रभावी कारक

- **भौतिक घड़ियाँ भटकती और उछलती हैं।** NTP के साथ भी, मिलीसेकंड से सेकंड का विचलन सामान्य है, और सुधार समय को पीछे ले जा सकते हैं।
- **कार्य-कारण संदेशों से बहता है।** अगर जानकारी इवेंट A से इवेंट B तक गई, तो B को A के बाद क्रमबद्ध होना चाहिए।
- **कई सिस्टम को एक अकेला क्रम चाहिए।** writes लागू करती replicas, विलय होते logs, और दिए जाते locks सभी को हर node का एक क्रम पर सहमत होना चाहिए।
- **अतिरिक्त भार बहुत छोटा होना चाहिए।** एक timestamp हर संदेश और हर संग्रहीत मान से जुड़ता है।
- **समवर्ती इवेंट मौजूद हैं।** दो इवेंट जिनके बीच कोई जानकारी प्रवाह नहीं, उनका कोई “सच्चा” क्रम नहीं; कोई भी क्रम स्वीकार्य है, जब तक हर कोई एक ही चुने।

## समाधान

हर node एक पूर्णांक रखता है, शुरू में शून्य, और तीन नियमों का पालन करता है:

1. **हर स्थानीय इवेंट से पहले** (एक write, एक स्टेट बदलाव), counter बढ़ाएँ और इवेंट पर नए मान की मुहर लगाएँ।
2. **एक संदेश भेजते समय**, वर्तमान counter शामिल करें।
3. **timestamp `t` वाला एक संदेश प्राप्त करते समय**, counter को `max(counter, t) + 1` पर सेट करें, और प्राप्ति इवेंट पर उसकी मुहर लगाएँ।

ये नियम घड़ी शर्त की गारंटी देते हैं: अगर इवेंट `a` इवेंट `b` से पहले हुआ, तो `C(a) < C(b)`। एक total order पाने के लिए, जोड़ी `(counter, nodeId)` की तुलना करें: पहले counters, node IDs केवल बराबरी तोड़ने के लिए।

उलटा सत्य नहीं। `C(a) < C(b)` आपको नहीं बताता कि `a` ने `b` का कारण बना; दोनों इवेंट समवर्ती हो सकते हैं और संयोग से उनकी वे संख्याएँ हों। यह पैटर्न की परिभाषित सीमा है, और [वर्ज़न वेक्टर](../वर्ज़न-वेक्टर/) के मौजूद होने का कारण।

प्रतिभागी हैं:

- **घड़ी**: प्रति-node counter और उसके तीन नियम।
- **Timestamp**: इवेंट और संग्रहीत मानों से जुड़ी counter और node ID की जोड़ी।
- **संदेश**: nodes के बीच timestamps ढोते हैं। clients भी nodes गिने जाते हैं: एक client जो अपना देखा सबसे ऊँचा timestamp याद रखता है और उसे अपने अगले request के साथ भेजता है, कार्य-कारण को client से बहने देता है, जो ठीक वही है जो सपोर्ट एजेंट के क्लिकों को चाहिए।

## संरचना

```mermaid
sequenceDiagram
    participant S1 as Server 1 (clock 6)
    participant Agent as Support agent
    participant S2 as Server 2 (clock 3)
    Agent->>S1: hold order 7731
    Note over S1: clock = 7, write stamped (7, s1)
    S1-->>Agent: ok, timestamp 7
    Agent->>S2: release order 7731, seen 7
    Note over S2: clock = max(3, 7) + 1 = 8, write stamped (8, s2)
    S2-->>Agent: ok, timestamp 8
    Note over S1,S2: replication: (8, s2) > (7, s1), "release" wins everywhere
```

सर्वर 1 रोक पर 7 की मुहर लगाता है। एजेंट का client 7 याद रखता है और उसे छोड़ने के साथ भेजता है। सर्वर 2 का अपना counter केवल 3 था, लेकिन नियम `max(3, 7) + 1` उसे 8 पर ले जाता है। जब replicas writes का आदान-प्रदान करती हैं, तो दोनों देखती हैं कि `(8, s2)` `(7, s1)` से बाद का है, इसलिए दोनों “छोड़ा गया” पर ठहरती हैं, एजेंट ने जो किया उससे मेल खाते हुए।

## उदाहरण

घड़ी स्वयं कुछ पंक्तियाँ है। दिलचस्प हिस्सा उसे सर्वरों और clients से जोड़ना है ताकि कार्य-कारण वास्तव में यात्रा करे।

```typescript
export interface LamportTimestamp {
  readonly counter: number;
  readonly nodeId: string;
}

export function compareTimestamps(a: LamportTimestamp, b: LamportTimestamp): number {
  if (a.counter !== b.counter) return a.counter - b.counter;
  return a.nodeId < b.nodeId ? -1 : a.nodeId > b.nodeId ? 1 : 0;
}

export class LamportClock {
  private counter = 0;

  constructor(readonly nodeId: string) {}

  /** A local event: a write, or sending a message. */
  tick(): LamportTimestamp {
    this.counter += 1;
    return { counter: this.counter, nodeId: this.nodeId };
  }

  /** An event caused by something stamped elsewhere. */
  receive(remoteCounter: number): LamportTimestamp {
    this.counter = Math.max(this.counter, remoteCounter) + 1;
    return { counter: this.counter, nodeId: this.nodeId };
  }

  get current(): number {
    return this.counter;
  }
}
```

हर सर्वर अपनी घड़ी से writes पर मुहर लगाता है और सबसे ऊँचे timestamp वाला वर्ज़न रखता है। प्रतिकृत writes उसी तुलना से गुज़रते हैं, इसलिए हर replica एक ही विजेता पर अभिसरित होती है (अंतिम लेखक जीतता है, जहाँ “अंतिम” का मतलब “Lamport क्रम में नवीनतम” है)।

```typescript
type OrderStatus = "placed" | "on-hold" | "released" | "shipped";

interface StatusRecord {
  status: OrderStatus;
  stamp: LamportTimestamp;
}

export class OrderStatusServer {
  private readonly clock: LamportClock;
  private readonly records = new Map<string, StatusRecord>();

  private readonly peers: OrderStatusServer[] = [];

  constructor(nodeId: string) {
    this.clock = new LamportClock(nodeId);
  }

  connect(peer: OrderStatusServer): void {
    this.peers.push(peer);
  }

  /** Client request. `seen` is the highest timestamp the client has observed. */
  setStatus(orderId: string, status: OrderStatus, seen: number): LamportTimestamp {
    const stamp = this.clock.receive(seen);
    this.apply(orderId, { status, stamp });
    for (const peer of this.peers) peer.replicate(orderId, { status, stamp });
    return stamp;
  }

  replicate(orderId: string, record: StatusRecord): void {
    this.clock.receive(record.stamp.counter); // keep our clock ahead of what we have seen
    this.apply(orderId, record);
  }

  getStatus(orderId: string): StatusRecord | undefined {
    return this.records.get(orderId);
  }

  private apply(orderId: string, incoming: StatusRecord): void {
    const existing = this.records.get(orderId);
    if (!existing || compareTimestamps(incoming.stamp, existing.stamp) > 0) {
      this.records.set(orderId, incoming);
    }
  }
}

/** The client session carries causality between servers. */
export class SupportSession {
  private seen = 0;

  async update(server: OrderStatusServer, orderId: string, status: OrderStatus): Promise<void> {
    const stamp = server.setStatus(orderId, status, this.seen);
    this.seen = Math.max(this.seen, stamp.counter);
  }
}
```

समस्या को फिर से चलाना: जब सर्वर 2 एक छोटे counter से शुरू करता है तब भी, छोड़ना रोक के बाद पहुँचता है।

```typescript
const s1 = new OrderStatusServer("s1");
const s2 = new OrderStatusServer("s2");
s1.connect(s2);
s2.connect(s1);

const agent = new SupportSession();
await agent.update(s1, "7731", "on-hold");
await agent.update(s2, "7731", "released");

console.log(s1.getStatus("7731")?.status); // "released"
console.log(s2.getStatus("7731")?.status); // "released"
```

demo छोटा रखने के लिए यहाँ प्रतिकृति एक सीधी method कॉल है; production में यह एक asynchronous संदेश है, और `replicate` में नियम वह है जो प्राप्त करने वाली घड़ियों को आगे रखता है। ध्यान दें कि उदाहरण क्या नहीं करता: अगर दो एजेंट एक ही क्षण में अलग सर्वरों पर एक ही ऑर्डर संपादित करते हैं, उनके बीच कोई संदेश के बिना, तो एक write counter और node ID से चुपचाप जीतता है। Lamport clocks समवर्ती writes को क्रमबद्ध करते हैं; वे उनका पता नहीं लगाते।

## कब उपयोग करें

- replicas को writes के एक अकेले क्रम पर सहमत होना होगा, और “कार्य-कारण क्रम में नवीनतम” “अंतिम लेखक” की एक स्वीकार्य परिभाषा है।
- आप कई nodes से logs या इवेंट streams विलय करते हैं और एक विलय क्रम चाहिए जो कभी एक प्रभाव को उसके कारण से पहले न रखे।
- clients सर्वरों के बीच घूमते हैं, और एक client के बाद के request को उसके पहले वाले के बाद क्रमबद्ध होना चाहिए।
- आप पारस्परिक बहिष्करण, total-order broadcast, या Lamport के पेपर में वर्णित समान एल्गोरिदम लागू करते हैं।
- संदेश बार-बार हैं और आपको सबसे सस्ता संभव कार्य-कारण-सम्मानी मुहर चाहिए: एक पूर्णांक।

## कब उपयोग न करें

- आपको जानना है कि दो writes समवर्ती थे या नहीं, उदाहरण के लिए दोनों shopping-cart वर्ज़न रखना और उन्हें विलय करना। एक [वर्ज़न वेक्टर](../वर्ज़न-वेक्टर/) उपयोग करें।
- timestamps को तारीख़ों के रूप में पढ़ने योग्य होना चाहिए, या snapshots, TTLs, या ऑडिट के लिए भौतिक समय से तुलना योग्य। एक [हाइब्रिड लॉजिकल क्लॉक](../हाइब्रिड-लॉजिकल-क्लॉक/) उपयोग करें।
- आपको केवल नेतृत्व अवधियाँ क्रमबद्ध करनी हैं, हर इवेंट नहीं। एक [जनरेशन क्लॉक](../जनरेशन-क्लॉक/) सरल है।
- कार्य-कारण उन चैनलों से बहता है जिन्हें आप नियंत्रित नहीं करते (एक उपयोगकर्ता का एक app से दूसरे में एक मान कॉपी करना, एक फ़ोन कॉल)। कोई तार्किक घड़ी उन्हें नहीं देख सकती।
- एक अकेला leader पहले से सभी writes को अनुक्रम संख्याएँ देता है, जैसे एक [रेप्लिकेटेड लॉग](../रेप्लिकेटेड-लॉग/) में; log index ही क्रम है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| भौतिक घड़ियों या उनके सिंक्रनाइज़ेशन पर कोई निर्भरता नहीं | समवर्तिता का पता नहीं लगा सकता: `C(a) < C(b)` कार्य-कारण नहीं दर्शाता |
| प्रति संदेश और प्रति मान एक पूर्णांक; तुच्छ अतिरिक्त भार | Lamport क्रम पर अंतिम-लेखक-जीतता है समवर्ती writes चुपचाप गिराता है |
| बराबरी के लिए node ID उपयोग करते हुए, एक total order देता है जिस पर हर node सहमत है | timestamps का wall समय से कोई संबंध नहीं, इसलिए कोई “दोपहर 3 बजे क्या हुआ” नहीं |
| लागू करने और सत्यापित करने में आसान | कार्य-कारण केवल तभी पकड़ा जाता है जब हर प्रतिभागी, clients सहित, मुहर ढोए |
| अच्छी तरह जुड़ता है: HLCs, total-order broadcast, और पारस्परिक बहिष्करण का आधार | व्यस्त nodes पर counters निष्क्रिय वालों से आगे दौड़ते हैं, जो logs में आश्चर्यजनक लग सकता है |

केंद्रीय तनाव लागत और जानकारी के बीच है। एक अकेला पूर्णांक वह न्यूनतम है जो आप भेज सकते हैं और फिर भी कार्य-कारण का सम्मान करें, और यह लगभग बिना लागत के एक सुसंगत क्रम ख़रीदता है। यह जो छोड़ता है वह “ये दोनों स्वतंत्र रूप से हुए” कहने की क्षमता है, जो ठीक वही है जो एक सिस्टम को विवादों को मनमाने ढंग से हल करने के बजाय उनका पता लगाने के लिए चाहिए। अगर समवर्ती writes के बीच मनमाना समाधान स्वीकार्य है, तो Lamport clocks आदर्श हैं। अगर यह ऐसा डेटा खोता है जिसकी आपके उपयोगकर्ता परवाह करते हैं, तो एक version vector के लिए भुगतान करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **counter स्थायी करें** या उसे node द्वारा जारी किए जा सकने वाले किसी भी मान से ऊपर restart करें, उदाहरण के लिए आवधिक रूप से एक high-water mark संग्रहीत करके और startup पर एक margin जोड़कर। restart के बाद पीछे जाने वाली घड़ी गारंटी तोड़ती है।
- **भेजने से पहले मुहर लगाएँ।** भेजना एक इवेंट है; timestamp जोड़ने से पहले टिक करें।
- **clients से मुहर ढुलवाएँ।** responses में timestamp लौटाएँ और clients से अपना देखा सबसे ऊँचा भिजवाएँ। इसके बिना, सर्वरों के बीच session कार्य-कारण अदृश्य है।
- **एक निर्धारक बराबरी-तोड़क उपयोग करें।** node IDs अद्वितीय और हर जगह एक ही तरह तुलनीय होने चाहिए।
- **overflow पर केवल सिद्धांत में ध्यान दें:** एक 64-bit पूर्णांक, या `Number.MAX_SAFE_INTEGER` के भीतर एक JavaScript संख्या, व्यवहार में overflow नहीं होगी, लेकिन अविश्वसनीय साथी counter को विशाल मानों तक धकेल सकते हैं, इसलिए inputs सत्यापित करें।
- **विचलित और प्रतिकूल schedules से टेस्ट करें।** संदेश क्रम से बाहर पहुँचाएँ और जाँचें कि प्रभाव कभी अपने कारणों से पहले क्रमबद्ध न हों।

## ज्ञात उपयोग

- लेस्ली लैम्पोर्ट के 1978 के पेपर ने इन घड़ियों का उपयोग एक वितरित पारस्परिक बहिष्करण एल्गोरिदम बनाने के लिए किया, और यह विचार total-order broadcast का आधार है।
- जोशी की सूची एक key-value भंडार के लिए Lamport-clock versioning का वर्णन करती है जिसमें clients अपना देखा सबसे ऊँचा timestamp पास करते हैं, ऊपर के उदाहरण जैसी ही संरचना।
- कई CRDT और सहयोगी-संपादन कार्यान्वयन ऑपरेशनों को क्रमबद्ध करने के लिए Lamport timestamps (replica IDs के साथ) उपयोग करते हैं, उदाहरण के लिए sequence CRDTs में जहाँ समवर्ती inserts को एक निर्धारक क्रम चाहिए।
- कॉकरोचडीबी, मोंगोडीबी, और युगाबाइटडीबी में hybrid logical clocks एक भौतिक-समय घटक जोड़े Lamport clocks हैं।

## संबंधित पैटर्न

- [हाइब्रिड लॉजिकल क्लॉक](../हाइब्रिड-लॉजिकल-क्लॉक/): एक Lamport clock जो भौतिक समय के क़रीब रहता है, ताकि timestamps सार्थक तारीख़ें भी हों।
- [वर्ज़न वेक्टर](../वर्ज़न-वेक्टर/): प्रति सिस्टम एक के बजाय प्रति node एक counter, जो आपको समवर्ती अपडेट का पता लगाने देता है।
- [जनरेशन क्लॉक](../जनरेशन-क्लॉक/): एक तार्किक counter जो केवल नेतृत्व बदलावों पर टिक करता है।
- [वर्ज़न्ड वैल्यू](../वर्ज़न्ड-वैल्यू/): हर मान को एक वर्ज़न के साथ संग्रहीत करता है; Lamport timestamps वर्ज़न का एक आम चुनाव हैं।
- [रेप्लिकेटेड लॉग](../रेप्लिकेटेड-लॉग/): एक leader-दिया index तार्किक घड़ियों के बिना एक total order देता है।
- [कोरम](../कोरम/): quorum reads सबसे नया response चुनते हैं, जिसके लिए Lamport timestamps जैसे तुलनीय वर्ज़न चाहिए।
- [लीडरलेस रेप्लिकेशन](../लीडरलेस-रेप्लिकेशन/): अक्सर तार्किक या hybrid timestamps पर अंतिम-लेखक-जीतता है से विवाद हल करता है।

## संदर्भ और आगे पढ़ने के लिए

- Leslie Lamport, “Time, Clocks, and the Ordering of Events in a Distributed System”, *Communications of the ACM* 21(7), 1978। <https://lamport.azurewebsites.net/pubs/time-clocks.pdf>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023। अध्याय “Lamport Clock”। <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, “Lamport Clock”, martinfowler.com। <https://martinfowler.com/articles/patterns-of-distributed-systems/lamport-clock.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, अध्याय 9, “Sequence Number Ordering”। <https://dataintensive.net/>
- Colin J. Fidge, “Timestamps in Message-Passing Systems That Preserve the Partial Ordering”, Proceedings of the 11th Australian Computer Science Conference, 1988।
- Friedemann Mattern, “Virtual Time and Global States of Distributed Systems”, Proceedings of the International Workshop on Parallel and Distributed Algorithms, 1989।
- Wikipedia, “Lamport timestamp”। <https://en.wikipedia.org/wiki/Lamport_timestamp>
- Wikipedia, “Logical clock”। <https://en.wikipedia.org/wiki/Logical_clock>
