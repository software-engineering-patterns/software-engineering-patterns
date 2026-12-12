---
title: लीडर और फ़ॉलोअर
slug: लीडर-और-फ़ॉलोअर
category: distributed-systems
kind: pattern
summary: एक cluster में एक node से सभी अपडेट स्वीकार और क्रमबद्ध करवाएँ, और अन्य nodes से उसके निर्णय कॉपी करवाएँ, ताकि cluster एक अकेला सुसंगत इतिहास रखे।
aliases:
  - लीडर एंड फ़ॉलोअर्स
  - अग्रणी और अनुयायी
  - Leader and Followers
  - Leader-Follower
  - Single Leader
tags:
  - replication
  - consensus
  - coordination
  - distributed-systems
related:
  - लीडर-चुनाव
  - रेप्लिकेटेड-लॉग
  - हाई-वॉटर-मार्क
  - हार्टबीट
  - जनरेशन-क्लॉक
  - कोरम
  - प्राइमरी-रेप्लिका-रेप्लिकेशन
  - फ़ॉलोअर-रीड
---
# लीडर और फ़ॉलोअर

## सारांश

एक cluster में जिसे अपडेट के एक क्रम पर सहमत होना है, एक node को leader चुना जाता है। यह writes स्वीकार करने वाला एकमात्र node है; यह उन्हें अपने log में क्रमबद्ध करता है और अन्य nodes, followers, को stream करता है, जो उन्हें उसी क्रम में लागू करते हैं। जब leader विफल होता है, तो followers ध्यान देते हैं और एक नया चुनते हैं। परिणाम कई कॉपियों के लचीलेपन के साथ एक निर्णयकर्ता की सरलता है।

## अन्य नाम

Leader-Follower, अकेला leader (Single Leader)। डेटाबेस साहित्य अक्सर उन्हीं भूमिकाओं के लिए primary और secondary (या replica) कहता है। इसे *Pattern-Oriented Software Architecture, Volume 2* के Leader/Followers समवर्तिता पैटर्न से भ्रमित न करें, जिसमें एक pool के threads I/O इवेंट की प्रतीक्षा में बारी लेते हैं: एक ही नाम, असंबंधित समस्या।

## उद्देश्य

एक प्रतिकृत सिस्टम को ठीक एक जगह दें जहाँ विरोधी अपडेट क्रमबद्ध होते हैं, जबकि डेटा की पर्याप्त कॉपियाँ रखें कि किसी भी अकेले node को खोना, leader सहित, कुछ भी स्वीकृत न खोए।

## समस्या

एक ऑर्डर-प्रबंधन cluster तीन nodes पर चलता है ताकि एक बिना रुकावट के विफल हो सके। दो ग्राहक एक ही क्षण में एक सीमित-संस्करण जैकेट की अंतिम इकाई ख़रीदने की कोशिश करते हैं। ग्राहक A का request node 1 पर पहुँचता है; ग्राहक B का node 3 पर। हर node अपनी स्थानीय कॉपी जाँचता है, एक इकाई बची देखता है, और ऑर्डर स्वीकार करता है। कुछ मिलीसेकंड बाद वे अपडेट का आदान-प्रदान करते हैं और पाते हैं कि जैकेट दो बार बिकी है।

आप हर node से write स्वीकार करने से पहले हर दूसरे node से पूछवा सकते थे, लेकिन वह संदेश गुणा करता है, और यह तय नहीं करता कि जब दो nodes एक ही समय पूछें तो क्या होता है। आप सामने एक lock सर्विस रख सकते थे, लेकिन तब lock सर्विस को स्वयं प्रतिकृति और failover चाहिए। cluster को जो चाहिए वह है हर अपडेट का एक बिंदु से गुज़रना जो क्रम तय करे, और उस बिंदु का विफल होने पर बदले जाने योग्य होना।

## संदर्भ और प्रभावी कारक

- **विरोधी writes को एक अकेला क्रम चाहिए।** “अंतिम जैकेट आरक्षित करो” दो बार केवल तभी हल हो सकता है जब कोई तय करे कि कौन पहले आया।
- **हर node विफल हो सकता है।** जो भी node निर्णय ले रहा है उसमें भी।
- **नेटवर्क विभाजित होते हैं।** एक node जो दूसरों तक नहीं पहुँच सकता वह अभी भी चल रहा हो सकता है और अभी भी मान सकता है कि वह प्रभारी है।
- **latency मायने रखती है।** हर write का हर node के साथ समन्वय धीमा है; एक बहुमत के साथ समन्वय सुरक्षा के लिए व्यावहारिक न्यूनतम है।
- **reads writes से अधिक बार होते हैं।** किसी भी node से reads परोसना लुभावना है, जो बासीपन के बारे में प्रश्न उठाता है।
- **सरलता मायने रखती है।** multi-leader और leaderless डिज़ाइन मौजूद हैं, लेकिन वे विवाद समाधान को application पर धकेलते हैं।

## समाधान

[लीडर चुनाव](../लीडर-चुनाव/) के ज़रिए एक node को leader चुनें। बाक़ी सभी nodes followers हैं। फिर:

1. **clients writes leader को भेजते हैं।** write प्राप्त करने वाला एक follower उसे अस्वीकार करता है और client को बताता है कि leader कौन है, या उसे आगे भेजता है।
2. **leader write को अपने [राइट-अहेड लॉग](../राइट-अहेड-लॉग/) में जोड़ता है**, अगले index और वर्तमान पीढ़ी (term या epoch) के साथ।
3. **leader प्रविष्टि की अपने followers तक प्रतिकृति बनाता है।** हर follower जाँचता है कि प्रविष्टि वर्तमान या एक नई पीढ़ी के leader से आती है, कि उसका अपना log पिछले index तक leader से मेल खाता है, और फिर जोड़ता है।
4. **एक बार एक [कोरम](../कोरम/) के पास प्रविष्टि हो, तो वह committed है।** leader अपना [हाई-वॉटर मार्क](../हाई-वॉटर-मार्क/) आगे बढ़ाता है, प्रविष्टि लागू करता है, और client को उत्तर देता है।
5. **leader नियमित [हार्टबीट](../हार्टबीट/) संदेश भेजता है**, आमतौर पर ख़ाली प्रतिकृति requests जो high-water mark भी ढोते हैं।
6. **एक election timeout तक heartbeats चूकने वाले followers अगली पीढ़ी के लिए एक चुनाव शुरू करते हैं।** एक leader जो एक ऊँची पीढ़ी के बारे में सुनता है वह तुरंत पद छोड़ देता है।

प्रतिभागी हैं:

- **Leader**: writes स्वीकार करता है, उन्हें क्रमबद्ध करता है, उनकी प्रतिकृति बनाता है, तय करता है कि वे कब committed हैं।
- **Followers**: leader के log को संग्रहीत और लागू करते हैं, उसके heartbeats की निगरानी करते हैं, और clients को पुनर्निर्देशित करते हैं।
- **पीढ़ी**: एक संख्या जो हर नए leader के साथ बढ़ती है, हर संदेश से जुड़ी, ताकि बासी leaders पहचाने और अनदेखे किए जाएँ। [जनरेशन क्लॉक](../जनरेशन-क्लॉक/) देखें।
- **Client**: leader ढूँढता है, पुनर्निर्देश या विफलता पर कहीं और पुनःप्रयास करता है।

प्रतिकृति push-आधारित (leader प्रविष्टियाँ भेजता है, जैसे Raft में) या pull-आधारित (followers leader से लाते हैं, जैसे Kafka में) हो सकती है। पैटर्न किसी भी तरह एक जैसा है: एक node तय करता है, बाक़ी अनुसरण करते हैं।

## संरचना

```mermaid
flowchart LR
    C1[Client A] -->|write| L
    C2[Client B] -->|write| F2
    F2 -.->|"redirect: leader is node-1"| C2
    subgraph Cluster, generation 5
      L["node-1<br/>leader"]
      F1["node-2<br/>follower"]
      F2["node-3<br/>follower"]
    end
    L -->|append entries + high-water mark| F1
    L -->|append entries + high-water mark| F2
    F1 -.->|ack| L
    F2 -.->|ack| L
```

Client A सीधे leader को लिखता है। Client B एक follower तक पहुँचता है, जो उसे node-1 पर पुनर्निर्देशित करता है। leader दोनों followers को प्रविष्टियों और heartbeats की प्रतिकृति बनाता है और स्वीकृतियाँ गिनता है; तीन nodes के साथ, एक follower स्वीकृति और leader की अपनी कॉपी एक बहुमत है। अगर node-1 चुप हो जाता है, तो node-2 या node-3 पीढ़ी 6 के लिए एक चुनाव शुरू करता है।

## उदाहरण

यह node एक ऑर्डर सर्विस के लिए दोनों भूमिकाएँ संभालता है। follower होने पर यह writes पुनर्निर्देशित करता है, leader होने पर एक पीढ़ी जाँच के साथ प्रतिकृति बनाता है, और heartbeats रुकने पर एक चुनाव module को कॉल करता है। चुनाव स्वयं [लीडर चुनाव](../लीडर-चुनाव/) में कवर है।

```typescript
export type OrderCommand =
  | { type: "place-order"; orderId: string; sku: string; quantity: number }
  | { type: "cancel-order"; orderId: string };

export interface LogEntry {
  index: number;
  generation: number;
  command: OrderCommand;
}

export interface AppendRequest {
  generation: number;
  leaderId: string;
  prevIndex: number;
  prevGeneration: number;
  entries: LogEntry[];
  highWaterMark: number;
}

export interface AppendResponse {
  generation: number;
  success: boolean;
  matchIndex: number;
}

export interface PeerTransport {
  append(peerId: string, request: AppendRequest): Promise<AppendResponse>;
}

export class NotLeaderError extends Error {
  constructor(readonly leaderHint: string | undefined) {
    super("Not the leader" + (leaderHint ? "; try " + leaderHint : ""));
    this.name = "NotLeaderError";
  }
}

export class ClusterNode {
  role: "leader" | "follower" = "follower";
  generation = 0;
  leaderId: string | undefined;
  highWaterMark = 0;
  private readonly log: LogEntry[] = [];
  private readonly matchIndex = new Map<string, number>();
  private lastHeartbeatAt: number;

  constructor(
    readonly id: string,
    private readonly peers: readonly string[],
    private readonly transport: PeerTransport,
    private readonly electionTimeoutMs: number,
    private readonly startElection: (nextGeneration: number) => void,
    private readonly now: () => number = Date.now,
  ) {
    this.lastHeartbeatAt = now();
  }

  /** Client entry point for writes. */
  async submit(command: OrderCommand): Promise<LogEntry> {
    if (this.role !== "leader") throw new NotLeaderError(this.leaderId);
    const entry: LogEntry = { index: this.log.length + 1, generation: this.generation, command };
    this.log.push(entry); // a real node appends durably here
    await this.replicateUntilMajority(entry.index);
    return entry;
  }

  /** Called by the election module once this node has won. */
  becomeLeader(generation: number): void {
    this.role = "leader";
    this.generation = generation;
    this.leaderId = this.id;
    for (const peer of this.peers) this.matchIndex.set(peer, 0);
  }

  /** Follower side of replication and heartbeats. */
  handleAppend(request: AppendRequest): AppendResponse {
    if (request.generation < this.generation) {
      return { generation: this.generation, success: false, matchIndex: 0 }; // stale leader
    }
    this.generation = request.generation;
    this.role = "follower";
    this.leaderId = request.leaderId;
    this.lastHeartbeatAt = this.now();

    const prev = this.log[request.prevIndex - 1];
    if (request.prevIndex > 0 && prev?.generation !== request.prevGeneration) {
      return { generation: this.generation, success: false, matchIndex: Math.min(this.log.length, request.prevIndex - 1) };
    }
    for (const entry of request.entries) {
      const existing = this.log[entry.index - 1];
      if (existing?.generation === entry.generation) continue; // already have it
      if (existing) this.log.length = entry.index - 1; // conflicting suffix from an old leader
      this.log.push(entry);
    }
    const lastNew = request.prevIndex + request.entries.length;
    this.highWaterMark = Math.max(this.highWaterMark, Math.min(request.highWaterMark, lastNew));
    return { generation: this.generation, success: true, matchIndex: lastNew };
  }

  /** Called on a timer: leaders send heartbeats, followers watch for silence. */
  tick(): void {
    if (this.role === "leader") {
      void this.replicateUntilMajority(this.log.length).catch(() => undefined);
    } else if (this.now() - this.lastHeartbeatAt > this.electionTimeoutMs) {
      this.lastHeartbeatAt = this.now();
      this.startElection(this.generation + 1);
    }
  }

  private replicateUntilMajority(index: number): Promise<void> {
    const needed = Math.floor((this.peers.length + 1) / 2); // acks needed besides our own
    if (needed === 0) return Promise.resolve();
    return new Promise((resolve, reject) => {
      let acks = 0;
      let failures = 0;
      for (const peer of this.peers) {
        this.replicateTo(peer)
          .then((matched) => {
            if (matched >= index && ++acks === needed) {
              this.highWaterMark = Math.max(this.highWaterMark, index);
              resolve();
            } else if (matched < index && ++failures > this.peers.length - needed) {
              reject(new Error("Could not reach a majority for entry " + index));
            }
          })
          .catch((error: unknown) => {
            if (++failures > this.peers.length - needed) reject(error);
          });
      }
    });
  }

  private async replicateTo(peer: string): Promise<number> {
    const from = this.matchIndex.get(peer) ?? 0;
    const response = await this.transport.append(peer, {
      generation: this.generation,
      leaderId: this.id,
      prevIndex: from,
      prevGeneration: this.log[from - 1]?.generation ?? 0,
      entries: this.log.slice(from),
      highWaterMark: this.highWaterMark,
    });
    if (response.generation > this.generation) {
      this.role = "follower"; // a newer leader exists: step down
      this.generation = response.generation;
      this.leaderId = undefined;
      throw new NotLeaderError(undefined);
    }
    this.matchIndex.set(peer, response.matchIndex);
    return response.success ? response.matchIndex : -1;
  }
}
```

clients वर्तमान leader का एक संकेत रखते हैं और पुनर्निर्देशों का पालन करते हैं। प्रयासों की एक सीमित संख्या एक चुनाव के बीच में cluster को एक अनंत loop में बदलने से रोकती है।

```typescript
type NodeDirectory = Map<string, Pick<ClusterNode, "submit">>;

export async function placeOrder(
  nodes: NodeDirectory,
  command: OrderCommand,
  startWith: string,
): Promise<LogEntry> {
  let target: string | undefined = startWith;
  for (let attempt = 0; attempt < 5; attempt++) {
    const node = target ? nodes.get(target) : undefined;
    const candidate = node ?? [...nodes.values()][attempt % nodes.size]!;
    try {
      return await candidate.submit(command);
    } catch (error) {
      if (!(error instanceof NotLeaderError)) throw error;
      target = error.leaderHint;
      await new Promise((r) => setTimeout(r, 50 * 2 ** attempt)); // election may be in progress
    }
  }
  throw new Error("No leader available for order " + command.orderId);
}
```

उदाहरण टिकाऊ भंडारण, अलग followers के पुनःप्रयास, और committed प्रविष्टियों को ऑर्डर स्टेट पर लागू करना छोड़ता है, जिनमें से हर एक की अपनी सूची प्रविष्टि है। इसका मुद्दा आकार है: writes एक node से गुज़रते हैं, हर संदेश एक पीढ़ी ढोता है, और एक पुरानी पीढ़ी से कुछ भी अस्वीकार किया जाता है।

## कब उपयोग करें

- कई nodes एक ही डेटा की कॉपियाँ रखते हैं और अपडेट टकरा सकते हैं, इसलिए उन्हें एक अकेला क्रम चाहिए।
- आप एक समन्वय सर्विस, metadata भंडार, या प्रतिकृत state machine बनाते हैं जिसे विफलताओं के पार सुसंगत रहना होगा।
- आप डेटा को partition करते हैं और प्रति partition एक प्राधिकरण चाहिए, जैसा Kafka प्रति topic partition करता है।
- writes मात्रा में मध्यम हैं और एक बाधा बने बिना एक node (प्रति partition) से गुज़ारे जा सकते हैं।
- आप चाहते हैं कि clients application कोड में विवाद हल किए बिना linearizable writes देखें।

## कब उपयोग न करें

- nodes को एक-दूसरे से डिस्कनेक्ट रहते writes स्वीकार करने होंगे, जैसे बहु-क्षेत्र active-active या offline-first applications में। [मल्टी-लीडर रेप्लिकेशन](../मल्टी-लीडर-रेप्लिकेशन/) या एक [कॉन्फ़्लिक्ट-फ़्री रेप्लिकेटेड डेटा टाइप](../कॉन्फ़्लिक्ट-फ़्री-रेप्लिकेटेड-डेटा-टाइप/) उपयोग करें।
- विभाजन के तहत उपलब्धता एक अकेले क्रम से अधिक मायने रखती है, और प्रति-key विवाद स्वीकार्य हैं: [लीडरलेस रेप्लिकेशन](../लीडरलेस-रेप्लिकेशन/) failover विराम पूरी तरह टालता है।
- आपको केवल asynchronous कॉपी और मैनुअल या उपकरण-चालित failover के साथ एक डेटाबेस की read replicas चाहिए। वह [प्राइमरी-रेप्लिका रेप्लिकेशन](../प्राइमरी-रेप्लिका-रेप्लिकेशन/) है, बिना quorum commit की एक संकरी, डेटाबेस-विशिष्ट व्यवस्था।
- केवल एक इंस्टेंस को एक कार्य चलाना चाहिए, और किसी डेटा की प्रतिकृति नहीं बनती। अपने आप में [लीडर चुनाव](../लीडर-चुनाव/) पर्याप्त है।
- write मात्रा एक node की संभाल से अधिक है। पहले partition करें, फिर प्रति partition पैटर्न लागू करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| एक node writes क्रमबद्ध करता है, इसलिए विवाद उत्पन्न नहीं हो सकते | leader writes के लिए एक throughput बाधा है |
| committed डेटा किसी भी अल्पमत के नुक़सान से बचता है | एक चुनाव के दौरान कोई writes स्वीकार नहीं होते, आमतौर पर एक सेकंड या अधिक |
| clients और संचालकों के लिए सरल मानसिक मॉडल | clients को leader खोज और पुनर्निर्देश प्रबंधन चाहिए |
| followers अतिरेक देते हैं और reads परोस सकते हैं | जब तक अतिरिक्त क़दम न उठाए जाएँ, follower reads बासी हो सकते हैं |
| पीढ़ियाँ बासी leaders को हानिरहित बनाती हैं | एक बहुमत पहुँच योग्य होना चाहिए; एक विभाजन का अल्पमत पक्ष रुक जाता है |

केंद्रीय तनाव विफलता के तहत सुसंगतता और उपलब्धता के बीच है, वह व्यापार जिसका नाम [CAP theorem](https://en.wikipedia.org/wiki/CAP_theorem) देता है। एक बहुमत की ज़रूरत वाले एक leader से writes गुज़ारना आपको एक अकेला, linearizable इतिहास देता है, और जब भी leader बदला जा रहा हो या बहुमत अपहुँच हो, आपको write उपलब्धता की क़ीमत चुकानी पड़ती है। हर नेटवर्क हिचकी पर चुनाव ट्रिगर किए बिना उस खिड़की को छोटा रखने के लिए election timeouts tune करें, और डेटा को partition करें ताकि एक leader की विफलता केवल उसके एक टुकड़े को प्रभावित करे।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **हर चीज़ से पीढ़ी जोड़ें।** requests, responses, और संग्रहीत प्रविष्टियाँ। एक node जो एक ऊँची पीढ़ी देखता है वह उसे अपनाता है और पद छोड़ता है; जो एक निचली पीढ़ी देखता है वह संदेश अस्वीकार करता है।
- **केवल पीढ़ी नहीं, log सुसंगतता जाँचें।** `prevIndex` और `prevGeneration` जाँच वह है जो गारंटी देती है कि followers के logs leader के उपसर्ग हैं।
- **election timeouts यादृच्छिक करें।** Raft यादृच्छिक timeouts उपयोग करता है ताकि followers सभी एक साथ चुनाव शुरू न करें और वोट न बाँटें।
- **leaders leader होने के बारे में ग़लत हो सकते हैं।** एक विभाजित leader ऐसे writes स्वीकार करता रह सकता है जिन्हें वह कभी commit नहीं कर सकता। उसे अपनी स्टेट से reads का उत्तर वर्तमान के रूप में नहीं देना चाहिए जब तक उसने हाल ही में एक बहुमत के साथ अपना नेतृत्व पुष्ट न किया हो या एक [लीज़](../लीज़/) न रखता हो।
- **batch और pipeline करें।** प्रति request कई प्रविष्टियाँ भेजें और अगला शुरू करने से पहले एक round trip के ख़त्म होने की प्रतीक्षा न करें; सूची की Request Batch और Request Pipeline प्रविष्टियाँ देखें।
- **fault injection से टेस्ट करें।** leader को विभाजित करें, उसे एक debugger या `SIGSTOP` से रोकें, और बाद में फिर शुरू करें। Jepsen जैसे उपकरणों ने इस तरह कई production सिस्टम में वास्तविक बग पाए हैं।

## ज्ञात उपयोग

- ईटीसीडी, हाशीकॉर्प Consul, कॉकरोचडीबी, और टीआईकेवी जैसे Raft-आधारित सिस्टम प्रति समूह एक leader चुनते हैं और उसके log की followers तक प्रतिकृति बनाते हैं।
- अपाचे ज़ूकीपर के ensemble में एक leader है जो Zab protocol के ज़रिए सभी writes क्रमबद्ध करता है।
- अपाचे काफ़्का प्रति partition एक leader replica चुनता है; followers उससे लाते हैं, और controller ट्रैक करता है कि कौन से replicas in sync हैं। KRaft मोड में controllers स्वयं एक Raft-शैली quorum बनाते हैं।
- मोंगोडीबी replica sets में एक primary है जो writes स्वीकार करता है और secondaries जो उसके operation log की प्रतिकृति बनाते हैं।

## संबंधित पैटर्न

- [लीडर चुनाव](../लीडर-चुनाव/): leader कैसे चुना और बदला जाता है।
- [रेप्लिकेटेड लॉग](../रेप्लिकेटेड-लॉग/): followers को कॉपी किया leader का log, ऊपर सहमति नियमों के साथ।
- [हाई-वॉटर मार्क](../हाई-वॉटर-मार्क/): leader कैसे तय करता है कि एक प्रविष्टि committed है और followers को बताता है।
- [हार्टबीट](../हार्टबीट/): followers कैसे जानते हैं कि leader जीवित है।
- [जनरेशन क्लॉक](../जनरेशन-क्लॉक/): वर्तमान leaders को बासी से अलग करता है।
- [कोरम](../कोरम/): वह बहुमत जिसके पास गिने जाने से पहले एक प्रविष्टि होनी चाहिए।
- [प्राइमरी-रेप्लिका रेप्लिकेशन](../प्राइमरी-रेप्लिका-रेप्लिकेशन/): डेटाबेस-प्रतिकृति संबंधी, आमतौर पर asynchronous और quorum commit के बिना।
- [फ़ॉलोअर रीड](../फ़ॉलोअर-रीड/): followers से reads परोसना, और वह सुसंगतता के साथ क्या करता है।

## संदर्भ और आगे पढ़ने के लिए

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023। अध्याय “Leader and Followers”। <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, “Leader and Followers”, martinfowler.com। <https://martinfowler.com/articles/patterns-of-distributed-systems/leader-follower.html>
- Diego Ongaro और John Ousterhout, “In Search of an Understandable Consensus Algorithm”, USENIX Annual Technical Conference, 2014। <https://raft.github.io/raft.pdf>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, अध्याय 5, “Replication”। <https://dataintensive.net/>
- Patrick Hunt, Mahadev Konar, Flavio Junqueira, और Benjamin Reed, “ZooKeeper: Wait-free Coordination for Internet-scale Systems”, USENIX Annual Technical Conference, 2010। <https://www.usenix.org/conference/usenix-atc-10/zookeeper-wait-free-coordination-internet-scale-systems>
- Flavio Junqueira, Benjamin Reed, और Marco Serafini, “Zab: High-performance broadcast for primary-backup systems”, IEEE/IFIP International Conference on Dependable Systems and Networks (DSN), 2011।
- Apache Kafka दस्तावेज़ीकरण, “Replication” डिज़ाइन अनुभाग। <https://kafka.apache.org/documentation/>
- MongoDB दस्तावेज़ीकरण, “Replication”। <https://www.mongodb.com/docs/manual/replication/>
- Douglas Schmidt, Michael Stal, Hans Rohnert, और Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000 (उसी नाम के असंबंधित समवर्तिता पैटर्न के लिए)।
