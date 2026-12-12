---
title: जनरेशन क्लॉक
slug: जनरेशन-क्लॉक
category: distributed-systems
kind: pattern
summary: हर नेतृत्व अवधि को एक एकदिश बढ़ती पीढ़ी से संख्यांकित करें, उसे स्थायी करें, और हर संदेश से जोड़ें ताकि nodes पहले से बदले जा चुके leader के requests अस्वीकार कर सकें।
aliases:
  - जेनरेशन क्लॉक
  - पीढ़ी घड़ी
  - Generation Clock
  - Epoch
  - Term
  - Leader epoch
tags:
  - leadership
  - consensus
  - distributed-systems
  - split-brain
related:
  - लीडर-चुनाव
  - लीडर-और-फ़ॉलोअर
  - फ़ेंसिंग-टोकन
  - लीज़
  - हार्टबीट
  - लैम्पोर्ट-क्लॉक
  - रेप्लिकेटेड-लॉग
  - कोरम
---
# जनरेशन क्लॉक

## सारांश

एक generation clock एक अकेला counter है जो हर बार एक cluster को एक नया leader मिलने पर एक बढ़ता है। leader अपने भेजे हर request पर अपनी पीढ़ी की मुहर लगाता है, और हर दूसरा node अपनी देखी सबसे ऊँची पीढ़ी याद रखता है और कुछ भी पुराना अस्वीकार करता है। एक leader जो रोका गया, विभाजित हुआ, या बस अपने प्रतिस्थापन को नोटिस करने में धीमा था, तब हानिरहित है: जिस क्षण वह बोलता है, उसकी बासी पीढ़ी उसे पकड़वा देती है और cluster उसे पद छोड़ने को कहता है।

## अन्य नाम

युग (epoch, ज़ूकीपर के Zab में, और काफ़्का के controller epoch और leader epoch में), अवधि (term, Raft में), मतपत्र संख्या या प्रस्ताव संख्या (ballot या proposal number, पैक्सोस में, एक संबंधित भूमिका में)। “Generation Clock” नाम Unmesh Joshi की सूची से आता है।

## उद्देश्य

हर नेतृत्व अवधि को एक अद्वितीय, क्रमित पहचान देकर बासी leaders का पता लगाएँ और उन्हें निष्प्रभावी करें, जिसकी सभी nodes सस्ते में तुलना कर सकें और जो restarts से बचे।

## समस्या

तीन nodes वाले एक प्रतिकृत ऑर्डर-इवेंट log की कल्पना करें। Node A leader है और हर नए ऑर्डर की B और C तक प्रतिकृति बनाता है। एक लंबा [garbage collection](https://en.wikipedia.org/wiki/Garbage_collection_(computer_science)) विराम A को बारह सेकंड के लिए जमा देता है। B और C [हार्टबीट](../हार्टबीट/) प्राप्त करना बंद करते हैं, तय करते हैं कि A मृत है, और B को नया leader चुनते हैं। B ऑर्डर स्वीकार करना शुरू करता है।

फिर A जागता है। A के दृष्टिकोण से, कुछ नहीं हुआ: उसका अंतिम निर्देश था “ऑर्डर 9001 की followers तक प्रतिकृति बनाओ”, इसलिए वह बनाता है। C को उसी log स्थिति के लिए A से एक append request और B से एक append request मिलता है। उसे कौन सा स्वीकार करना चाहिए?

अतिरिक्त जानकारी के बिना, C नहीं बता सकता। दोनों leader होने का दावा करते हैं। अगर C A का write स्वीकार करता है, तो वह एक ऐसा ऑर्डर ओवरराइट कर सकता है जिसे B पहले ही एक ग्राहक को स्वीकृत कर चुका है। timestamps के ज़रिए “leader कौन है?” पूछना भी मदद नहीं करता: A और B की wall clocks असहमत हैं, और A की घड़ी उसके विराम के दौरान नहीं रुकी। C को एक ऐसा मान चाहिए जो बताए कि कौन सा leader नया है, घड़ियों से और किसी एक node के अपने बारे में मानने से स्वतंत्र।

## संदर्भ और प्रभावी कारक

- **leaders को बिना जाने बदला जा सकता है।** विराम, विभाजन, और धीमे नेटवर्क एक पुराने leader को cluster के आगे बढ़ जाने के बाद कार्य करते रहने देते हैं।
- **wall clocks नेतृत्व को क्रमबद्ध नहीं कर सकतीं।** [Clock drift](https://en.wikipedia.org/wiki/Clock_drift) और समय सिंक्रनाइज़ेशन समायोजन इसके लिए timestamps को अविश्वसनीय बनाते हैं।
- **जाँच सस्ती होनी चाहिए।** यह एक follower को मिलने वाले हर request पर चलती है।
- **restarts को इतिहास reset नहीं करना चाहिए।** एक node जो restart होता है और वर्तमान पीढ़ी भूल जाता है वह फिर से एक बासी leader स्वीकार कर सकता है।
- **यहाँ केवल नेतृत्व बदलाव मायने रखते हैं।** आपको हर इवेंट को क्रमबद्ध करने की ज़रूरत नहीं, केवल एक नेतृत्व अवधि को अगली से अलग बताने की।

## समाधान

हर node पर एक पूर्णांक, पीढ़ी, रखें, और उसे टिकाऊ रूप से संग्रहीत करें। जब भी एक node एक चुनाव शुरू करता है या leader बनता है, तो वह पीढ़ी को अपने देखे किसी भी मान से आगे बढ़ाता है और उसे उपयोग करने से पहले नया मान स्थायी करता है। वोटों के एक [कोरम](../कोरम/) के ज़रिए एक चुनाव जीतने वाला node इसलिए एक ऐसी पीढ़ी रखता है जो किसी पहले के leader के पास कभी नहीं थी।

एक leader का हर संदेश उसकी पीढ़ी ढोता है। हर प्राप्तकर्ता तीन नियम लागू करता है:

1. **मेरे से कम**: अस्वीकार करें, और अपनी वर्तमान पीढ़ी के साथ उत्तर दें ताकि प्रेषक सीखे कि वह बासी है।
2. **मेरे से अधिक**: नई पीढ़ी अपनाएँ, उसे स्थायी करें, और अगर मैं एक leader या उम्मीदवार था, तो follower बनकर पद छोड़ें।
3. **मेरे बराबर**: सामान्य रूप से संसाधित करें।

हटाया गया leader, एक ऊँची पीढ़ी ढोने वाली एक अस्वीकृति प्राप्त करने पर, तुरंत पद छोड़ देता है। log द्वारा लिखे डेटा को भी उसे बनाने वाली पीढ़ी से टैग किया जा सकता है, जो followers को एक ऐसे leader द्वारा लिखी प्रविष्टियाँ ढूँढने और काटने में मदद करता है जिसने उन्हें कभी committed नहीं करवाया।

प्रतिभागी हैं:

- **पीढ़ी**: एक एकदिश बढ़ता पूर्णांक, हर node पर टिकाऊ रूप से संग्रहीत।
- **Leader**: चुनाव पर एक ताज़ा पीढ़ी प्राप्त करता है और उसे हर request से जोड़ता है।
- **Followers**: आने वाली पीढ़ियों की अपनी से तुलना करते हैं और बासी वाली अस्वीकार करते हैं।
- **चुनाव तंत्र**: तय करता है कि किस node को नई पीढ़ी मिलती है; [लीडर चुनाव](../लीडर-चुनाव/) देखें।

generation clock [लैम्पोर्ट क्लॉक](../लैम्पोर्ट-क्लॉक/) का एक संकरा चचेरा भाई है। दोनों तार्किक counters हैं जो wall समय के बिना चीज़ों को क्रमबद्ध करते हैं, लेकिन एक Lamport clock सभी को क्रमबद्ध करने के लिए हर इवेंट पर टिक करता है, जबकि एक पीढ़ी केवल नेतृत्व बदलने पर टिक करती है, leaders को क्रमबद्ध करने के लिए।

## संरचना

```mermaid
sequenceDiagram
    participant A as Node A (old leader)
    participant B as Node B
    participant C as Node C
    Note over A,C: generation 4, A is leader
    Note over A: long GC pause
    B->>C: request vote, generation 5
    C-->>B: vote granted, C now at generation 5
    Note over B: B is leader in generation 5
    B->>C: append(order 9001), generation 5
    C-->>B: ok
    Note over A: A resumes
    A->>C: append(order 9001), generation 4
    C-->>A: rejected, current generation is 5
    Note over A: A steps down to follower
```

B का चुनाव cluster को पीढ़ी 5 पर ले जाता है। C वोट देते ही 5 को स्थायी करता है। जब A जागता है और पीढ़ी 4 से एक request भेजता है, तो C उसे अस्वीकार करता है और A को वर्तमान पीढ़ी बताता है। A सीखता है कि उसे बदल दिया गया है और follower बन जाता है, किसी node को एक घड़ी से परामर्श किए बिना।

## उदाहरण

उदाहरण ऑर्डर-इवेंट log की एक replica दिखाता है। पीढ़ी शुरू होने पर टिकाऊ भंडारण से load की जाती है और उपयोग से पहले सहेजी जाती है, इसलिए एक crash node को उसे भुलवा नहीं सकता।

```typescript
interface OrderEvent {
  orderId: string;
  type: "placed" | "paid" | "shipped";
  generation: number; // the leadership period that wrote this entry
}

interface GenerationStore {
  load(): Promise<number>;
  save(generation: number): Promise<void>; // must be durable (fsync) before resolving
}

interface AppendRequest {
  leaderId: string;
  generation: number;
  entries: Omit<OrderEvent, "generation">[];
}

type AppendResponse =
  | { ok: true; generation: number }
  | { ok: false; generation: number; reason: "stale-generation" };

export class StaleLeaderError extends Error {
  constructor(readonly currentGeneration: number) {
    super(`leadership lost: cluster is at generation ${currentGeneration}`);
    this.name = "StaleLeaderError";
  }
}

export class OrderLogReplica {
  private role: "leader" | "follower" = "follower";
  private readonly log: OrderEvent[] = [];

  private constructor(
    readonly id: string,
    private generation: number,
    private readonly store: GenerationStore,
  ) {}

  static async open(id: string, store: GenerationStore): Promise<OrderLogReplica> {
    return new OrderLogReplica(id, await store.load(), store);
  }

  get currentGeneration(): number {
    return this.generation;
  }

  // Called when this node starts an election; votes are collected elsewhere.
  async nextGenerationForElection(): Promise<number> {
    const next = this.generation + 1;
    await this.store.save(next);
    this.generation = next;
    return next;
  }

  becomeLeader(wonGeneration: number): void {
    if (wonGeneration !== this.generation) throw new StaleLeaderError(this.generation);
    this.role = "leader";
  }

  async handleAppend(request: AppendRequest): Promise<AppendResponse> {
    if (request.generation < this.generation) {
      return { ok: false, generation: this.generation, reason: "stale-generation" };
    }
    if (request.generation > this.generation) {
      await this.adopt(request.generation);
    }
    for (const entry of request.entries) this.log.push({ ...entry, generation: request.generation });
    return { ok: true, generation: this.generation };
  }

  async replicate(
    entries: Omit<OrderEvent, "generation">[],
    followers: { send(request: AppendRequest): Promise<AppendResponse> }[],
  ): Promise<void> {
    if (this.role !== "leader") throw new StaleLeaderError(this.generation);
    const request: AppendRequest = { leaderId: this.id, generation: this.generation, entries };
    const responses = await Promise.allSettled(followers.map((f) => f.send(request)));

    for (const result of responses) {
      if (result.status === "fulfilled" && !result.value.ok && result.value.generation > this.generation) {
        await this.adopt(result.value.generation);
        throw new StaleLeaderError(result.value.generation);
      }
    }
    for (const entry of entries) this.log.push({ ...entry, generation: this.generation });
  }

  private async adopt(generation: number): Promise<void> {
    await this.store.save(generation); // persist before acting on it
    this.generation = generation;
    this.role = "follower";
  }
}
```

यहाँ समस्या का परिदृश्य है, class के विरुद्ध खेला गया। एक वास्तविक सिस्टम commit करने से पहले स्वीकृतियों के एक quorum की भी प्रतीक्षा करेगा, जिसे यह उदाहरण [लीडर और फ़ॉलोअर](../लीडर-और-फ़ॉलोअर/) पर छोड़ता है।

```typescript
declare function fileStore(path: string): GenerationStore;

const c = await OrderLogReplica.open("node-c", fileStore("/var/lib/orders/c/generation"));

// B won the election for generation 5 and replicates first.
const fromB = await c.handleAppend({
  leaderId: "node-b",
  generation: 5,
  entries: [{ orderId: "9001", type: "placed" }],
});
console.log(fromB); // { ok: true, generation: 5 }

// A wakes from its pause, still believing it leads generation 4.
const fromA = await c.handleAppend({
  leaderId: "node-a",
  generation: 4,
  entries: [{ orderId: "9001", type: "paid" }],
});
console.log(fromA); // { ok: false, generation: 5, reason: "stale-generation" }
```

जब A की `replicate` कॉल वह response देखती है, तो वह पीढ़ी 5 अपनाता है, follower बनता है, और `StaleLeaderError` throw करता है, जिसे उसके request handlers clients को एक “leader नहीं, node-b के विरुद्ध पुनःप्रयास करें” reply में बदलते हैं।

## कब उपयोग करें

- एक cluster एक leader चुनता है, और एक पुराना leader बदले जाने के बाद कार्य करता रह सकता है।
- followers को प्रति संदेश तय करना होगा कि प्रेषक की आज्ञा मानें या नहीं।
- आप एक log की प्रतिकृति बनाते हैं और failover के बाद विरोधी प्रविष्टियाँ काटने के लिए एक leader के तहत लिखी प्रविष्टियों को दूसरे के तहत लिखी से अलग बताना होगा।
- controllers या समन्वयक आवंटन (partitions, shards, jobs) देते हैं, और एक हटाए गए controller के आवंटन अनदेखे किए जाने चाहिए।
- clients “leader कौन है” cache करते हैं और उन्हें यह जानने का एक सस्ता तरीक़ा चाहिए कि उनका cache बासी है।

## कब उपयोग न करें

- कोई leader नहीं। कहीं भी writes स्वीकार करने वाले peer-to-peer सिस्टम को प्रति-replica इतिहास चाहिए, जैसे एक [वर्ज़न वेक्टर](../वर्ज़न-वेक्टर/), न कि एक अकेला नेतृत्व counter।
- आपको सामान्य इवेंट क्रमबद्ध करने हैं, नेतृत्व अवधियाँ नहीं; वह एक [लैम्पोर्ट क्लॉक](../लैम्पोर्ट-क्लॉक/) या [हाइब्रिड लॉजिकल क्लॉक](../हाइब्रिड-लॉजिकल-क्लॉक/) है।
- संरक्षित किया जा रहा संसाधन cluster के बाहर है (एक फ़ाइल भंडार, एक भुगतान API) और आपकी पीढ़ी संख्याओं को नहीं समझता। संख्या को एक [फ़ेंसिंग टोकन](../फ़ेंसिंग-टोकन/) के रूप में दें और संसाधन से उसे जँचवाएँ।
- आप counter को टिकाऊ रूप से संग्रहीत नहीं कर सकते। restart पर reset होने वाली पीढ़ी गारंटी तोड़ती है; पहले भंडारण ठीक करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| किसी घड़ी पर भरोसा किए बिना बासी leaders का पता लगाता है | हर पीढ़ी बदलाव पर एक टिकाऊ write चाहिए |
| प्रति संदेश एक अकेली पूर्णांक तुलना, सस्ती और log करने में आसान | केवल उन घटकों की रक्षा करता है जो पीढ़ी जाँचते हैं |
| हटाए गए leaders जल्दी सीखते हैं और स्वयं पद छोड़ते हैं | एक विभाजित पुराना leader cluster से सुनने तक फिर भी बासी reads परोस सकता है |
| डेटा को पीढ़ियों से टैग करना failover के बाद log मिलान को सरल बनाता है | बार-बार विफल होते चुनाव पीढ़ियाँ जलाते हैं और अस्थिरता छिपा सकते हैं |
| किसी भी चुनाव तंत्र के साथ काम करता है | एक पीढ़ी के भीतर इवेंट का कोई क्रम नहीं देता |

केंद्रीय तनाव यह है कि एक generation clock विशुद्ध रूप से प्रतिक्रियात्मक है। यह एक पुराने leader को कार्य करने से नहीं रोक सकता; यह केवल सुनिश्चित करता है कि पुराने leader से सुनने वाला हर node उसे अनदेखा करे। पुराना leader नई पीढ़ी जानने वाले किसी node से संपर्क किए बिना जो कुछ भी करता है (स्थानीय स्टेट से reads परोसना, एक बाहरी API को कॉल करना) फिसल जाता है। उस अंतराल को पीढ़ियों को एक [लीज़](../लीज़/) के साथ जोड़कर बंद करें जिसे पुराने leader को reads परोसने के लिए रखना होगा, और बाहरी संसाधनों पर fencing tokens के साथ।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **उपयोग से पहले स्थायी करें।** एक नई पीढ़ी को ढोने वाला कोई भी संदेश भेजने से पहले, और उसे उठाने वाले एक request की स्वीकृति से पहले, उसे टिकाऊ रूप से सहेजें।
- **अस्वीकृति पर अपनी पीढ़ी के साथ उत्तर दें।** इसी तरह एक बासी leader सीखता है कि वह बासी है।
- **followers किसी भी संदेश से ऊँची पीढ़ियाँ अपनाते हैं,** वोट और heartbeats सहित, केवल append requests से नहीं।
- **log प्रविष्टियों को टैग करें।** Raft हर प्रविष्टि के साथ term संग्रहीत करता है; विवाद पर, एक follower उन प्रविष्टियों को काटता है जिनका term leader के से मेल नहीं खाता।
- **पीढ़ियाँ प्रति समूह हैं।** एक partitioned सिस्टम में, हर partition के replica समूह की अपनी पीढ़ी होती है; Kafka प्रति partition एक leader epoch और controller के लिए एक अलग controller epoch रखता है।
- **clients भी इसे ढो सकते हैं।** client-दृश्य metadata में पीढ़ी शामिल करना clients को एक leader बदलाव का पता लगाने और अपनी routing ताज़ा करने देता है।
- **inject किए विरामों से टेस्ट करें।** एक टेस्ट cluster में leader की प्रक्रिया जमाएँ और पुष्टि करें कि फिर शुरू होने पर उसके writes अस्वीकार होते हैं।

## ज्ञात उपयोग

- Raft पीढ़ी को “term” कहता है; हर RPC उसे ढोता है, और एक ऊँचा term देखने वाला node follower में लौट जाता है। ईटीसीडी, Consul, और टीआईकेवी Raft उपयोग करते हैं।
- अपाचे ज़ूकीपर का Zab protocol एक epoch उपयोग करता है, हर transaction ID (zxid) के ऊँचे 32 bits में अंतर्निहित।
- अपाचे काफ़्का एक बासी controller के commands अस्वीकार करने के लिए एक controller epoch और leader बदलावों के बाद replica logs का मिलान करने के लिए एक प्रति-partition leader epoch उपयोग करता है।
- पैक्सोस प्रस्तावक ballot संख्याएँ उपयोग करते हैं ताकि स्वीकारकर्ता अधिक्रमित दौरों के प्रस्ताव अस्वीकार कर सकें।

## संबंधित पैटर्न

- [लीडर चुनाव](../लीडर-चुनाव/): तय करता है कि कौन नेतृत्व करता है; generation clock सबको बताता है कि कौन सा चुनाव सबसे हाल का था।
- [लीडर और फ़ॉलोअर](../लीडर-और-फ़ॉलोअर/): वह प्रतिकृति संरचना जिसके संदेश पीढ़ी ढोते हैं।
- [फ़ेंसिंग टोकन](../फ़ेंसिंग-टोकन/): एक बाहरी संसाधन पर लागू वही विचार, आमतौर पर एक lock सर्विस द्वारा जारी।
- [लीज़](../लीज़/): सीमित करता है कि एक leader पुष्टि के बिना कितनी देर कार्य कर सकता है; पीढ़ी की बाद-की-अस्वीकृति का पूरक।
- [हार्टबीट](../हार्टबीट/): leader heartbeats पीढ़ी ढोते हैं, जो अक्सर वह तरीक़ा है जिससे एक बासी leader अपने प्रतिस्थापन के बारे में सीखता है।
- [लैम्पोर्ट क्लॉक](../लैम्पोर्ट-क्लॉक/): नेतृत्व बदलावों के बजाय सभी इवेंट के लिए एक तार्किक घड़ी।
- [रेप्लिकेटेड लॉग](../रेप्लिकेटेड-लॉग/): failover के बाद विवाद हल करने के लिए हर प्रविष्टि को उसकी पीढ़ी से टैग करता है।
- [कोरम](../कोरम/): गारंटी देता है कि केवल एक उम्मीदवार एक दी पीढ़ी जीत सकता है।

## संदर्भ और आगे पढ़ने के लिए

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023। अध्याय “Generation Clock”। <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, “Generation Clock”, martinfowler.com। <https://martinfowler.com/articles/patterns-of-distributed-systems/generation.html>
- Diego Ongaro और John Ousterhout, “In Search of an Understandable Consensus Algorithm”, USENIX Annual Technical Conference, 2014। खंड 5.1 terms का परिचय देता है। <https://raft.github.io/raft.pdf>
- Leslie Lamport, “Paxos Made Simple”, *ACM SIGACT News* 32(4), 2001।
- Flavio P. Junqueira, Benjamin C. Reed, और Marco Serafini, “Zab: High-performance broadcast for primary-backup systems”, Proceedings of the IEEE/IFIP International Conference on Dependable Systems and Networks (DSN), 2011।
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, fencing tokens और epoch संख्याओं पर अध्याय 8 और 9। <https://dataintensive.net/>
- Apache Kafka दस्तावेज़ीकरण। <https://kafka.apache.org/documentation/>
- Wikipedia, “Raft (algorithm)”। <https://en.wikipedia.org/wiki/Raft_(algorithm)>
