---
title: इमर्जेंट लीडर
slug: इमर्जेंट-लीडर
category: distributed-systems
kind: pattern
summary: cluster सदस्यों को आयु से क्रमबद्ध करें और सबसे पुराने जीवित सदस्य को leader मानें, ताकि एक स्पष्ट चुनाव चलाए बिना साझा सदस्यता डेटा से एक leader उभरे।
aliases:
  - इमर्जेंट लीडर
  - उभरता नेता
  - Emergent Leader
  - Oldest Member as Leader
  - Age-Based Leader
tags:
  - leadership
  - membership
  - coordination
  - distributed-systems
related:
  - लीडर-चुनाव
  - हार्टबीट
  - गॉसिप-प्रसार
  - फ़िक्स्ड-पार्टिशन
  - जनरेशन-क्लॉक
  - कोरम
  - लीडर-और-फ़ॉलोअर
  - लीज़
---
# इमर्जेंट लीडर

## सारांश

Emergent Leader एक अलग चुनाव protocol से बचता है। हर node एक ही सदस्यता सूची रखता है, इस आधार पर क्रमबद्ध कि हर सदस्य cluster में कब जुड़ा। सबसे पुराना सदस्य जो अभी भी जीवित है वह leader है। जब वह विफल होता है, तो हर node उसे सूची से हटाता है और अगला सबसे पुराना सदस्य अपने आप leader बन जाता है, क्योंकि हर node एक ही डेटा पर एक ही नियम लागू करता है।

## अन्य नाम

सबसे पुराना सदस्य नेता के रूप में (oldest member as leader), आयु-आधारित नेता (age-based leader)। Hazelcast इस node को master (या oldest member) कहता है; Akka Cluster इसे leader कहता है।

## उद्देश्य

एक peer-to-peer cluster को cluster-व्यापी निर्णयों, जैसे सदस्यों को प्रवेश देना या partitions सौंपना, के लिए एक अकेला समन्वयक दें, एक मतदान protocol चलाए बिना, cluster द्वारा पहले से बनाए सदस्यता जानकारी से नेतृत्व निर्धारक रूप से निकालकर।

## समस्या

आप एक बारह-node in-memory cache cluster चलाते हैं। nodes साथी हैं: कोई भी अपने स्वामित्व वाले partitions के लिए reads और writes परोसता है। कुछ निर्णय, हालाँकि, ठीक एक node द्वारा लिए जाने चाहिए। जब एक node जुड़ता है, तो किसी को उसे सदस्यता सूची में एक स्थान सौंपना और उसे partitions देने होंगे। जब एक node मरता है, तो किसी को उसके partitions बचे हुओं को फिर से सौंपने होंगे। अगर हर node यह स्वतंत्र रूप से करता, तो दो nodes एक ही partition को अलग स्थानों पर हिला सकते थे।

पाठ्यपुस्तक उत्तर एक सहमति एल्गोरिदम के साथ [लीडर चुनाव](../लीडर-चुनाव/) है, जिसे हर term के लिए एक बहुमत [कोरम](../कोरम/) चाहिए और जो एक ऐसा protocol जोड़ता है जिसे आपकी टीम को समझना और संचालित करना होगा। एक cache के लिए, यह बहुत तंत्र है। cluster पहले से ट्रैक करता है कि उसके सदस्य कौन हैं, कौन कब जुड़ा, और किसने heartbeats भेजना बंद किया। क्या यह बस उनमें से एक को नेतृत्व करने देने पर सहमत हो सकता है, वोट के बजाय नियम से?

## संदर्भ और प्रभावी कारक

- **साथी सरलता चाहते हैं।** एक सहमति protocol, या एक अलग समन्वय सर्विस चलाना परिचालन प्रयास और latency ख़र्च करता है।
- **किसी को समन्वय करना होगा।** सदस्यों को प्रवेश देने और partitions सौंपने के लिए एक समय में एक निर्णयकर्ता चाहिए।
- **सदस्यता पहले से साझा है।** nodes वैसे भी सदस्यता सूचियों और heartbeats का आदान-प्रदान करते हैं, इसलिए उस सूची पर एक निर्धारक नियम लगभग कुछ ख़र्च नहीं करता।
- **failover तेज़ होना चाहिए।** जब समन्वयक मरता है, तो विफलता पहचाने जाते ही अगले को संभालना चाहिए, बिना चुनाव दौर के।
- **नेटवर्क विभाजित होते हैं।** एक बहुमत नियम के बिना, एक [network partition](https://en.wikipedia.org/wiki/Network_partition) के दोनों पक्ष हर एक एक leader चुन सकते हैं।
- **स्थिरता मायने रखती है।** साधारण सदस्यों के जुड़ने या जाने पर नेतृत्व नहीं हिलना चाहिए, क्योंकि हर बदलाव काम ख़र्च करता है।

## समाधान

एक सदस्यता सूची बनाए रखें जिसमें हर सदस्य एक **आयु** ढोता है: जुड़ने पर सौंपी एक संख्या, हर जुड़ाव के साथ बढ़ती। आयु से क्रमबद्ध करना हर node को सदस्यों का एक ही, पूर्ण क्रम देता है। leader उस क्रम में पहला जीवित सदस्य है, सबसे पुराना।

protocol के कुछ चलते हिस्से हैं:

1. **आरंभ।** पहला node स्वयं के साथ आयु 1 पर cluster शुरू करता है और इसलिए leader है।
2. **जुड़ना।** एक नया node एक ज्ञात seed node से संपर्क करता है, जो request को वर्तमान leader को अग्रेषित करता है। leader अगली आयु सौंपता है, सदस्य जोड़ता है, सूची की वर्ज़न संख्या बढ़ाता है, और नई सूची हर सदस्य को भेजता है।
3. **सूची पर सहमति।** सदस्य एक सदस्यता सूची केवल तभी स्वीकार करते हैं जब उसका वर्ज़न उनके से नया हो, इसलिए बासी अपडेट किसी को पीछे नहीं ले जा सकते। सूचियाँ leader द्वारा धकेली जा सकती हैं या [गॉसिप प्रसार](../गॉसिप-प्रसार/) से फैलाई जा सकती हैं।
4. **विफलता पहचान।** सदस्य [हार्टबीट](../हार्टबीट/) का आदान-प्रदान करते हैं। जब leader पहचानता है कि एक सदस्य विफल हुआ, तो वह सदस्य हटाता है, वर्ज़न बढ़ाता है, और प्रसारित करता है।
5. **Leader विफलता।** जब सदस्य पहचानते हैं कि leader स्वयं विफल हुआ, तो उनमें से हर एक उसे अपनी स्थानीय सूची से हटाता है। अगला सबसे पुराना सदस्य अब स्वयं को सूची के शीर्ष पर देखता है, संभालता है, और एक ऊँचे वर्ज़न के साथ अपडेट की सूची प्रकाशित करता है।

नेतृत्व “उभरता” है क्योंकि किसी चीज़ पर वोट नहीं हुआ। हर node एक ही डेटा पर एक ही निर्धारक फ़ंक्शन, “सबसे पुराना जीवित सदस्य”, चलाता है। नेतृत्व केवल तब बदलता है जब leader जाता है, क्योंकि नए सदस्य हमेशा छोटे होते हैं।

प्रतिभागी हैं:

- **सदस्य**: एक ID, एक पता, और एक आयु वाला एक node।
- **सदस्यता सूची**: आयु-क्रमित सदस्य और एक वर्ज़न संख्या।
- **विफलता पहचानकर्ता**: heartbeat ट्रैकिंग जो सदस्यों को संदिग्ध या विफल चिह्नित करती है।
- **Leader**: सबसे पुराना जीवित सदस्य; नए सदस्यों को प्रवेश देता है, विफल वालों को हटाता है, और partition आवंटन जैसे cluster-व्यापी कार्य करता है।
- **Seed nodes**: जाने-माने पते जिन्हें नए nodes cluster ढूँढने के लिए उपयोग करते हैं।

## संरचना

```mermaid
flowchart LR
    subgraph List["Membership list v7 ordered by age"]
        A["cache-a age 1 (leader)"] --> B["cache-b age 2"] --> C["cache-c age 3"] --> D["cache-d age 4"]
    end
    New["cache-e"] -->|"join via seed"| B
    B -->|"forward join"| A
    A -->|"v8: add cache-e age 5"| C
    A -->|"v8"| D
    A -->|"v8"| B
```

cache-a सबसे पुराना सदस्य है और इसलिए leader है। एक नया node cache-b, एक seed, से जुड़ने को कहता है; cache-b request को cache-a को अग्रेषित करता है, जो आयु 5 सौंपता है और सूची का वर्ज़न 8 प्रसारित करता है। अगर cache-a heartbeats भेजना बंद करता है, तो हर सदस्य उसे सूची से हटाता है, और cache-b, अब सबसे पुराना, वर्ज़न 9 प्रकाशित करता है और leader के रूप में कार्य करना शुरू करता है।

## उदाहरण

यह model एक प्रक्रिया में एक छोटा cache cluster चलाता है। नेटवर्क nodes का एक map है, heartbeats timestamps हैं, और leader जब भी सदस्यता बदलती है आयु क्रम में सदस्यों पर round-robin [फ़िक्स्ड पार्टिशन](../फ़िक्स्ड-पार्टिशन/) सौंपता है।

```typescript
export interface Member {
  readonly id: string;
  readonly address: string;
  readonly age: number;
}

export interface MembershipList {
  readonly version: number;
  readonly members: readonly Member[]; // always sorted by age
}

interface Network {
  send(to: string, list: MembershipList): void;
  forwardJoin(to: string, joiner: Omit<Member, "age">): MembershipList;
}

const PARTITIONS = 12;

export class CacheNode {
  private membership: MembershipList = { version: 0, members: [] };
  private readonly lastHeard = new Map<string, number>();
  partitionOwners: string[] = [];

  constructor(
    readonly id: string,
    readonly address: string,
    private readonly network: Network,
    private readonly failureTimeoutMs = 3_000,
  ) {}

  get members(): readonly Member[] {
    return this.membership.members;
  }

  leader(): Member | undefined {
    return this.membership.members[0]; // oldest first
  }

  isLeader(): boolean {
    return this.leader()?.id === this.id;
  }

  bootstrap(): void {
    this.publish([{ id: this.id, address: this.address, age: 1 }]);
  }

  join(seedId: string): void {
    this.accept(this.network.forwardJoin(seedId, { id: this.id, address: this.address }));
  }

  handleJoin(joiner: Omit<Member, "age">): MembershipList {
    if (!this.isLeader()) return this.network.forwardJoin(this.leader()!.id, joiner);
    const nextAge = Math.max(...this.membership.members.map((m) => m.age)) + 1;
    this.publish([...this.membership.members, { ...joiner, age: nextAge }]);
    return this.membership;
  }

  accept(list: MembershipList): void {
    if (list.version <= this.membership.version) return; // stale or duplicate
    this.membership = list;
    for (const m of list.members) if (!this.lastHeard.has(m.id)) this.lastHeard.set(m.id, Date.now());
    this.partitionOwners = assignPartitions(list.members);
  }

  heartbeatFrom(memberId: string, at = Date.now()): void {
    this.lastHeard.set(memberId, at);
  }

  /** Run periodically: drop silent members; whoever is oldest afterward publishes. */
  detectFailures(now = Date.now()): void {
    const alive = this.membership.members.filter(
      (m) => m.id === this.id || now - (this.lastHeard.get(m.id) ?? 0) < this.failureTimeoutMs,
    );
    if (alive.length === this.membership.members.length) return;
    if (alive[0]?.id === this.id) this.publish(alive); // I am now the oldest live member
  }

  private publish(members: Member[]): void {
    const list: MembershipList = {
      version: this.membership.version + 1,
      members: [...members].sort((a, b) => a.age - b.age),
    };
    this.accept(list);
    for (const m of list.members) if (m.id !== this.id) this.network.send(m.id, list);
  }
}

function assignPartitions(members: readonly Member[]): string[] {
  return Array.from({ length: PARTITIONS }, (_, p) => members[p % members.length].id);
}
```

तीन nodes को जोड़ना एक जुड़ाव, एक leader crash, और अगले सबसे पुराने सदस्य का बिना किसी वोट के संभालना दिखाता है।

```typescript
const nodes = new Map<string, CacheNode>();
const network: Network = {
  send: (to, list) => nodes.get(to)?.accept(list),
  forwardJoin: (to, joiner) => nodes.get(to)!.handleJoin(joiner),
};

for (const [id, address] of [["cache-a", "10.0.3.1"], ["cache-b", "10.0.3.2"], ["cache-c", "10.0.3.3"]]) {
  nodes.set(id, new CacheNode(id, address, network));
}
const [a, b, c] = [...nodes.values()];

a.bootstrap();
b.join("cache-a");
c.join("cache-b"); // cache-b is not the leader, so it forwards to cache-a

console.log(c.leader()?.id, c.members.map((m) => `${m.id}:${m.age}`)); // cache-a ["cache-a:1", "cache-b:2", "cache-c:3"]
console.log(b.partitionOwners.filter((o) => o === "cache-c").length);     // 4 of 12 partitions

// cache-a crashes. Survivors keep hearing from each other but not from cache-a.
nodes.delete("cache-a");
const later = Date.now() + 5_000;
for (const node of [b, c]) {
  for (const peer of [b, c]) node.heartbeatFrom(peer.id, later);
}
c.detectFailures(later); // cache-c is not the oldest survivor, so it waits for the update
b.detectFailures(later); // cache-b is now the oldest and publishes version 4

console.log(c.leader()?.id, b.isLeader(), c.partitionOwners.slice(0, 4)); // cache-b true [b, c, b, c]
```

एक production कार्यान्वयन वास्तविक networking, आवधिक heartbeat भेजना, और एक सदस्य को मृत घोषित करने से पहले संदेह जोड़ता है, लेकिन केंद्र वही रहता है: नेतृत्व साझा, संस्करणित सदस्यता सूची का एक शुद्ध फ़ंक्शन है।

## कब उपयोग करें

- आप एक peer-to-peer cluster (cache, data grid, actor सिस्टम) चलाते हैं जो पहले से एक सदस्यता सूची और heartbeats बनाए रखता है।
- नेतृत्व समन्वय कार्यों के लिए चाहिए, जैसे सदस्यों को प्रवेश देना और partitions सौंपना, जिन्हें दो leaders के संक्षेप में अतिव्याप्त होने पर सुरक्षित रूप से फिर चलाया जा सकता है।
- आप चाहते हैं कि साधारण सदस्यों के आने-जाने पर नेतृत्व अपनी जगह रहे, ताकि rebalancing और समन्वय काम हर बदलाव पर फिर शुरू न हो।
- clusters छोटे से मध्यम आकार के हैं और एक नेटवर्क में बैठे हैं, जहाँ विभाजन दुर्लभ और छोटे हैं।
- आप तेज़ हस्तांतरण चाहते हैं: अगला leader वर्तमान के विफल होने से पहले ही ज्ञात है।

## कब उपयोग न करें

- दो एक साथ leaders डेटा भ्रष्ट करेंगे, उदाहरण के लिए एक leader जो एक [रेप्लिकेटेड लॉग](../रेप्लिकेटेड-लॉग/) में writes क्रमबद्ध करता है। इसके बजाय एक बहुमत quorum के साथ [लीडर चुनाव](../लीडर-चुनाव/) उपयोग करें।
- cluster अविश्वसनीय links या कई क्षेत्रों में फैला है जहाँ नेटवर्क विभाजन संभावित हैं; हर पक्ष अपने सबसे पुराने सदस्य को ताज पहनाएगा।
- सदस्यता सूचियाँ nodes के पार विश्वसनीय रूप से सुसंगत नहीं। नियम केवल तभी काम करता है जब हर कोई एक ही सूची देखे।
- आप पहले से एक सुसंगत समन्वय सर्विस (etcd, ZooKeeper, Consul) चलाते हैं। वहाँ एक [लीज़](../लीज़/) लेना सदस्यता लॉजिक आविष्कार करने से सरल और सुरक्षित है।
- बहुत बड़े clusters जहाँ एक leader जुड़ावों, विफलता प्रबंधन, और प्रसारणों के साथ नहीं चल सकता; इसके बजाय समन्वय को partition से बाँटें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कोई चुनाव protocol नहीं: नेतृत्व पहले से साझा डेटा से आता है | कोई बहुमत नियम नहीं, इसलिए नेटवर्क विभाजन दो leaders बना सकते हैं (split brain) |
| एक विफलता पहचाने जाते ही हस्तांतरण तत्काल है | शुद्धता इस पर निर्भर है कि सभी nodes एक ही सदस्यता सूची पर अभिसरित हों |
| नेतृत्व स्थिर है: नए सदस्य कभी leader को विस्थापित नहीं करते | सबसे पुराना node सबसे कमज़ोर hardware या सबसे व्यस्त host पर हो सकता है |
| समझाने, टेस्ट करने, और debug करने में सरल | leader काम (जुड़ाव, rebalancing) एक node पर केंद्रित होता है |
| एक अलग समन्वय सर्विस के बिना clusters में अच्छी तरह काम करता है | झूठी विफलता पहचान एक स्वस्थ leader को हटाती है और अनावश्यक उथल-पुथल पैदा करती है |

केंद्रीय तनाव सरलता बनाम विभाजनों के तहत सुरक्षा है। एक सहमति-आधारित चुनाव हर बदलाव पर एक quorum की लागत पर प्रति term अधिकतम एक leader की गारंटी देता है; Emergent Leader quorum छोड़ता है और सरलता पाता है, लेकिन एक [split-brain](https://en.wikipedia.org/wiki/Split-brain_(computing)) विभाजन दो leaders बना सकता है जो दोनों मानते हैं कि वे प्रभारी हैं। आप इसे स्वीकार्य बनाते हैं leader को उन कार्यों तक सीमित करके जो इसे सहते हैं, कार्य करने से पहले एक quorum जाँच जोड़कर (एक leader जो अंतिम ज्ञात सदस्यों का एक बहुमत नहीं देख सकता हट जाता है), या जहाँ आपका प्लेटफ़ॉर्म देता है वहाँ split-brain सुरक्षा सुविधाएँ उपयोग करके।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **आयु केंद्रीय रूप से सौंपें।** केवल leader आयु देता है, और वह उन्हें बढ़ते क्रम में देता है, इसलिए कभी बराबरी नहीं होती। अगर आयु टकरा सकती हैं, तो बराबरी निर्धारक रूप से तोड़ें (node ID से)।
- **सदस्यता सूची का वर्ज़न रखें।** हर बदलाव वर्ज़न बढ़ाता है, और nodes कम वर्ज़न अनदेखे करते हैं। यह सदस्यता पर लागू एक [जनरेशन क्लॉक](../जनरेशन-क्लॉक/) जैसा ही विचार है।
- **कार्य करने से पहले अभिसरण की प्रतीक्षा करें।** Akka Cluster का leader अपने कर्तव्य केवल तब करता है जब gossip अभिसरित हो चुका हो, यानी सभी सदस्यों ने वर्तमान स्थिति देख ली हो। यह एक leader को उस सूची पर कार्य करने से रोकता है जो दूसरों को नहीं मिली।
- **संदेह को विफलता से अलग मानें।** एक छूटी heartbeat को पहले एक सदस्य को संदिग्ध चिह्नित करना चाहिए। एक node को बहुत उत्सुकता से विफल घोषित करना भार या garbage collection विरामों के तहत नेतृत्व को डगमगाता है।
- **split brain से बचाव करें।** एक नए leader के कार्य करने से पहले, जाँचें कि वह अंतिम सहमत सदस्यता के एक बहुमत तक पहुँच सकता है, या एक न्यूनतम cluster आकार आवश्यक करें। Hazelcast और Akka दोनों इसी कारण split-brain प्रबंधन सुविधाएँ देते हैं।
- **फिर जुड़ने वाले nodes को युवा लौटाएँ।** एक restart हुए node को एक ताज़ा आयु के साथ एक नए सदस्य के रूप में जुड़ना होगा। अगर वह अपनी पुरानी आयु रखता, तो वह नेतृत्व वापस छीन लेता और अनावश्यक rebalancing ट्रिगर करता।
- **leader कार्यों को idempotent बनाएँ।** सदस्यता सूची के एक शुद्ध फ़ंक्शन के रूप में गणना किया partition आवंटन, जैसे उदाहरण में, एक ही उत्तर देता है चाहे कोई भी leader उसकी गणना करे।

## ज्ञात उपयोग

- अक्का Cluster अपना leader अभिसरित सदस्यता स्थिति से निर्धारित करता है: leader भूमिका ले सकने वाले सदस्यों के एक क्रमबद्ध क्रम में पहला सदस्य है, बिना चुनाव के।
- हेज़लकास्ट cluster में सबसे पुराने सदस्य को master मानता है जो सदस्यता और partition आवंटन प्रबंधित करता है; जब वह जाता है, तो अगला सबसे पुराना संभालता है।
- अपाचे इग्नाइट अपने discovery protocol में सबसे पुराने सर्वर node को समन्वयक के रूप में चुनता है।

## संबंधित पैटर्न

- [लीडर चुनाव](../लीडर-चुनाव/): मज़बूत गारंटियों और अधिक तंत्र के साथ स्पष्ट, वोट-आधारित नेतृत्व।
- [हार्टबीट](../हार्टबीट/): वह विफलता पहचान जो तय करती है कि सबसे पुराना सदस्य कब चला गया।
- [गॉसिप प्रसार](../गॉसिप-प्रसार/): सदस्यता सूची फैलाने का एक तरीक़ा ताकि हर node एक ही leader की गणना करे।
- [फ़िक्स्ड पार्टिशन](../फ़िक्स्ड-पार्टिशन/): उभरता leader आमतौर पर partition आवंटनों की गणना और प्रकाशन करता है।
- [जनरेशन क्लॉक](../जनरेशन-क्लॉक/): सदस्यता सूची का वर्ज़न रखना बासी अपडेट को सदस्यों को पीछे ले जाने से रोकता है।
- [कोरम](../कोरम/): एक बहुमत जाँच जोड़ना split brain के विरुद्ध सामान्य बचाव है।
- [लीडर और फ़ॉलोअर](../लीडर-और-फ़ॉलोअर/): एक अकेले leader के साथ प्रतिकृति; उभरता नेतृत्व यह चुनने का एक तरीक़ा है कि कौन समन्वय करे, हालाँकि डेटा प्रतिकृति को आमतौर पर एक quorum-आधारित चुनाव चाहिए।
- [लीज़](../लीज़/): एक विकल्प जब एक सुसंगत समन्वय सर्विस उपलब्ध हो।

## संदर्भ और आगे पढ़ने के लिए

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023। <https://martinfowler.com/books/patterns-distributed.html>
- Unmesh Joshi, “Emergent Leader”, martinfowler.com। <https://martinfowler.com/articles/patterns-of-distributed-systems/emergent-leader.html>
- Akka दस्तावेज़ीकरण, “Cluster Specification” (सदस्यता, gossip अभिसरण, और leader)। <https://doc.akka.io/libraries/akka-core/current/typed/cluster-concepts.html>
- Hazelcast दस्तावेज़ीकरण, “Data Partitioning”। <https://docs.hazelcast.com/hazelcast/latest/architecture/data-partitioning>
- Abhinandan Das, Indranil Gupta, और Ashish Motivala, “SWIM: Scalable Weakly-consistent Infection-style Process Group Membership Protocol”, International Conference on Dependable Systems and Networks (DSN), 2002।
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, अध्याय 8, “The Trouble with Distributed Systems”। <https://dataintensive.net/>
- Wikipedia, “Leader election”। <https://en.wikipedia.org/wiki/Leader_election>
- Wikipedia, “Split-brain (computing)”। <https://en.wikipedia.org/wiki/Split-brain_(computing)>
