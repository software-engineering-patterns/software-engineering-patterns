---
title: गॉसिप प्रसार
slug: गॉसिप-प्रसार
category: distributed-systems
kind: pattern
summary: हर node को समय-समय पर कुछ यादृच्छिक रूप से चुने साथियों के साथ अपनी जानकारी का आदान-प्रदान करवाकर cluster स्टेट फैलाएँ, ताकि जानकारी एक केंद्रीय प्रसारक के बिना सभी nodes तक जल्दी पहुँचे।
aliases:
  - गॉसिप प्रसार
  - गपशप प्रोटोकॉल
  - Gossip Dissemination
  - Gossip Protocol
  - Epidemic Protocol
  - Anti-Entropy
tags:
  - distributed-systems
  - membership
  - failure-detection
  - eventual-consistency
related:
  - हार्टबीट
  - वर्ज़न-वेक्टर
  - लीडरलेस-रेप्लिकेशन
  - इमर्जेंट-लीडर
  - कॉन्फ़्लिक्ट-फ़्री-रेप्लिकेटेड-डेटा-टाइप
  - कंसिस्टेंट-हैशिंग
  - पीयर-टू-पीयर-आर्किटेक्चर
  - पब्लिश-सब्सक्राइब-चैनल
---
# गॉसिप प्रसार

## सारांश

Gossip Dissemination एक cluster में जानकारी वैसे फैलाता है जैसे एक अफ़वाह एक दफ़्तर में फैलती है। एक निश्चित अंतराल पर, हर node यादृच्छिक रूप से कुछ साथी चुनता है और उनके साथ cluster के बारे में अपनी जानकारी का आदान-प्रदान करता है; उनमें से हर साथी अपने अगले दौर में वही करता है। cluster आकार के लघुगणक के साथ बढ़ने वाले दौरों की एक संख्या के भीतर, हर node ने हर अपडेट सुन लिया होता है, और किसी अकेले node को कभी सबसे बात नहीं करनी पड़ती।

## अन्य नाम

गपशप प्रोटोकॉल (gossip protocol), महामारी प्रोटोकॉल (epidemic protocol)। वह रूप जहाँ nodes पूरी स्टेट की तुलना करते हैं और अंतर सुधारते हैं, उसे अक्सर anti-entropy कहा जाता है, Demers और सहयोगियों के उस पेपर का एक शब्द जिसने प्रतिकृत डेटाबेस के लिए यह विचार प्रस्तुत किया।

## उद्देश्य

एक बड़े cluster में हर node को हर दूसरे node की स्टेट (सदस्यता, जीवंतता, भार, schema वर्ज़न, token स्वामित्व) सीखने दें, सीमित प्रति-node नेटवर्क लागत के साथ, विफलता के किसी अकेले बिंदु के बिना, और खोए संदेशों और crash हुए साथियों के प्रति सहनशीलता के साथ।

## समस्या

300 nodes पर चलने वाली एक इन्वेंटरी सर्विस की कल्पना करें जो स्टॉक डेटा को आपस में विभाजित करती है। हर node को जानना है कि कौन से दूसरे nodes जीवित हैं, वे किन key श्रेणियों के मालिक हैं, और वे कौन सा schema वर्ज़न चलाते हैं, ताकि वह requests route कर सके और एक migration के दौरान writes अस्वीकार कर सके।

स्पष्ट डिज़ाइन है हर node से अपनी स्थिति हर दूसरे node को भिजवाना। 300 nodes के साथ, यह प्रति दौर लगभग 90,000 संदेश है, और गिनती cluster आकार के वर्ग के साथ बढ़ती है। अगला विचार है सब कुछ एक केंद्रीय registry को भेजना और nodes से उसे poll करवाना। यह तब तक काम करता है जब तक registry धीमी, विभाजित, या बंद न हो, और तब पूरा cluster उसी क्षण अंधा होता है जब उसे ताज़ा जानकारी की सबसे अधिक ज़रूरत है।

आप बीच में कुछ चाहते हैं: हर node प्रति दौर थोड़ा, स्थिर काम करता है, कोई विशेष node नहीं, और एक अपडेट फिर भी सेकंडों में सब तक पहुँचता है भले ही कुछ संदेश गिर जाएँ और कुछ nodes बंद हों।

## संदर्भ और प्रभावी कारक

- **cluster आकार गणित बदलता है।** सब-से-सब messaging 5 nodes के लिए ठीक और 500 के लिए विनाशकारी है।
- **केंद्रीय समन्वयक नाज़ुक हैं।** एक registry के बारे में सोचना सरल है, लेकिन यह विफलता का एक अकेला बिंदु और एक hotspot है।
- **नेटवर्क संदेश गिराते हैं।** कोई भी योजना जो मानती है कि हर संदेश पहुँचता है, कुछ nodes को स्थायी रूप से पुराना छोड़ देगी।
- **ताज़गी सापेक्ष है।** nodes आमतौर पर एक बदलाव कुछ सेकंड देर से देखना सह सकते हैं, जब तक वे अंततः सहमत हों।
- **विफलता पहचान को कई स्थानों से साक्ष्य चाहिए।** एक node का दूसरे से संपर्क खोना उसकी अपनी नेटवर्क समस्या हो सकती है, दूसरे node का crash नहीं।
- **bandwidth मुफ़्त नहीं।** लगभग कुछ न बदलने पर हर दौर पूरी स्टेट भेजना क्षमता बर्बाद करता है।

## समाधान

हर node cluster के हर node के बारे में अपनी मान्यता का एक स्थानीय map रखता है, स्वयं सहित। हर प्रविष्टि एक वर्ज़न ढोती है जिसे केवल उसका मालिक बढ़ाता है, इसलिए किसी प्रविष्टि की किन्हीं दो कॉपियों की तुलना बिना घड़ी के की जा सकती है। एक timer पर, आमतौर पर हर सेकंड, एक node:

1. अपना heartbeat counter बढ़ाता है, जो एक वर्ज़न उछाल है जो साबित करता है कि वह जीवित है।
2. यादृच्छिक रूप से थोड़ी संख्या में साथी चुनता है (fanout, अक्सर 1 से 3)।
3. हर साथी को एक digest भेजता है: हर ज्ञात node के लिए, उसके पास मौजूद नवीनतम वर्ज़न।
4. साथी digest से नई अपनी प्रविष्टियों के साथ उत्तर देता है, और उन प्रविष्टियों की सूची देता है जिनमें प्रेषक आगे है।
5. प्रेषक प्राप्त चीज़ विलय करता है और साथी द्वारा माँगी प्रविष्टियाँ वापस धकेलता है।

इस push-pull आदान-प्रदान का मतलब है कि हर दौर अनजान nodes के समूह को तेज़ी से सिकोड़ता है। फैलाव एक [epidemic model](https://en.wikipedia.org/wiki/Epidemic_model) जैसे ही वक्र का अनुसरण करता है: पहले धीमा, फिर विस्फोटक, फिर अंतिम कुछ nodes को समेटता। सभी N nodes तक पहुँचने के अपेक्षित दौरों की संख्या log N के अनुपाती है।

प्रतिभागी हैं:

- **Node स्टेट**: प्रति cluster सदस्य एक प्रविष्टि, एक पीढ़ी (restart पर बढ़ाई), एक वर्ज़न, एक heartbeat, और application गुण रखती।
- **Gossiper**: timer-संचालित loop जो साथी चुनता है और आदान-प्रदान चलाता है।
- **Digest**: एक node की जानकारी का एक संक्षिप्त सारांश, ताकि आदान-प्रदान केवल अंतर भेजें।
- **विलय नियम**: ऊँची पीढ़ी, फिर ऊँचे वर्ज़न वाली प्रविष्टि रखें। क्योंकि केवल मालिक अपनी प्रविष्टि लिखता है, यह नियम कभी एक अपडेट नहीं खोता।
- **Seed nodes**: कुछ जाने-माने पते जिनसे एक नया node cluster में शामिल होने के लिए पहले संपर्क करता है।
- **विफलता पहचानकर्ता**: एक स्थानीय निर्णय कि एक node संदिग्ध है जब उसका heartbeat कुछ समय से आगे नहीं बढ़ा। सिद्धांत के लिए [failure detector](https://en.wikipedia.org/wiki/Failure_detector) देखें।

क्योंकि हर प्रविष्टि का एक लेखक मालिक है और “सबसे ऊँचा वर्ज़न जीतता है” से विलय होती है, स्टेट एक सरल [कॉन्फ़्लिक्ट-फ़्री रेप्लिकेटेड डेटा टाइप](../कॉन्फ़्लिक्ट-फ़्री-रेप्लिकेटेड-डेटा-टाइप/) की तरह व्यवहार करती है। समृद्ध योजनाएँ प्रति मान एक [वर्ज़न वेक्टर](../वर्ज़न-वेक्टर/) उपयोग करती हैं जब कई nodes एक ही key अपडेट कर सकते हैं।

## संरचना

```mermaid
sequenceDiagram
    participant A as Node A
    participant B as Node B (random peer)
    participant C as Node C (random peer)
    Note over A: round tick, heartbeat++
    A->>B: digest {A: v12, B: v7, C: v3}
    B-->>A: newer entries {B: v9}, wants [A]
    A->>B: push {A: v12}
    Note over B: next tick
    B->>C: digest {A: v12, B: v10, C: v3}
    C-->>B: newer entries {C: v5}, wants [A, B]
    B->>C: push {A: v12, B: v10}
```

Node A का अपडेट एक आदान-प्रदान में B तक और अगले में C तक पहुँचता है, A के कभी C से संपर्क किए बिना। हर आदान-प्रदान सममित है, इसलिए दोनों पक्ष अपनी जानकारी के संघ के साथ समाप्त होते हैं। चूँकि हर node वही loop चलाता है और यादृच्छिक रूप से साथी चुनता है, कोई node विशेष नहीं और किसी एक node को खोना फैलाव नहीं रोकता।

## उदाहरण

उदाहरण उस इन्वेंटरी cluster के लिए एक gossiper का केंद्र दिखाता है। हर node अपनी स्वामित्व वाली key श्रेणी और schema वर्ज़न विज्ञापित करता है। transport एक interface है, इसलिए आप उसे HTTP, gRPC, या UDP datagrams से समर्थित कर सकते हैं, और टेस्ट एक in-memory संस्करण उपयोग कर सकते हैं।

```typescript
type NodeId = string;

interface Version { generation: number; version: number }

interface NodeState extends Version {
  nodeId: NodeId;
  attributes: Readonly<Record<string, string>>;
}

type Digest = Record<NodeId, Version>;

interface ExchangeReply { newer: NodeState[]; wanted: NodeId[] }

interface GossipTransport {
  exchange(peer: NodeId, digest: Digest): Promise<ExchangeReply>;
  push(peer: NodeId, states: NodeState[]): Promise<void>;
}

interface GossipOptions {
  fanout: number;
  suspectAfterMs: number;
  seeds: NodeId[];
  now?: () => number;
  random?: () => number;
}

const isNewer = (a: Version, b: Version): boolean =>
  a.generation > b.generation || (a.generation === b.generation && a.version > b.version);

export class GossipNode {
  private readonly states = new Map<NodeId, NodeState>();
  private readonly lastAdvancedAt = new Map<NodeId, number>();
  private readonly now: () => number;
  private readonly random: () => number;

  constructor(
    readonly self: NodeId,
    private readonly transport: GossipTransport,
    private readonly options: GossipOptions,
  ) {
    this.now = options.now ?? Date.now;
    this.random = options.random ?? Math.random;
    // A new generation on every start lets peers discard state from a previous incarnation.
    this.states.set(self, { nodeId: self, generation: this.now(), version: 0, attributes: {} });
    this.lastAdvancedAt.set(self, this.now());
  }

  setLocal(key: string, value: string): void {
    const me = this.states.get(this.self)!;
    this.states.set(this.self, { ...me, version: me.version + 1, attributes: { ...me.attributes, [key]: value } });
    this.lastAdvancedAt.set(this.self, this.now());
  }

  digest(): Digest {
    const d: Digest = {};
    for (const [id, s] of this.states) d[id] = { generation: s.generation, version: s.version };
    return d;
  }

  // Called by the transport when a peer starts an exchange with us.
  handleExchange(remote: Digest): ExchangeReply {
    const newer = [...this.states.values()].filter((s) => !remote[s.nodeId] || isNewer(s, remote[s.nodeId]));
    const wanted = Object.entries(remote)
      .filter(([id, v]) => !this.states.has(id) || isNewer(v, this.states.get(id)!))
      .map(([id]) => id);
    return { newer, wanted };
  }

  merge(incoming: NodeState[]): void {
    for (const s of incoming) {
      if (s.nodeId === this.self) continue; // only we write our own entry
      const local = this.states.get(s.nodeId);
      if (!local || isNewer(s, local)) {
        this.states.set(s.nodeId, s);
        this.lastAdvancedAt.set(s.nodeId, this.now());
      }
    }
  }

  async gossipOnce(): Promise<void> {
    this.setLocal("heartbeat", String(this.now())); // proves liveness by advancing our version
    await Promise.allSettled(
      this.pickPeers().map(async (peer) => {
        const reply = await this.transport.exchange(peer, this.digest());
        this.merge(reply.newer);
        const toPush = reply.wanted.flatMap((id) => this.states.get(id) ?? []);
        if (toPush.length > 0) await this.transport.push(peer, toPush);
      }),
    );
  }

  liveMembers(): NodeState[] {
    const cutoff = this.now() - this.options.suspectAfterMs;
    return [...this.states.values()].filter((s) => (this.lastAdvancedAt.get(s.nodeId) ?? 0) >= cutoff);
  }

  private pickPeers(): NodeId[] {
    const known = [...this.states.keys()].filter((id) => id !== this.self);
    const candidates = known.length > 0 ? known : this.options.seeds.filter((id) => id !== this.self);
    // Partial Fisher-Yates shuffle: pick `fanout` distinct peers uniformly.
    const pool = [...candidates];
    const count = Math.min(this.options.fanout, pool.length);
    for (let i = 0; i < count; i++) {
      const j = i + Math.floor(this.random() * (pool.length - i));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, count);
  }
}
```

यहाँ एक in-memory transport से जुड़ा एक छोटा cluster है, जो वैसे ही है जैसे आप अभिसरण टेस्ट करेंगे:

```typescript
const nodes = new Map<NodeId, GossipNode>();

const inMemory: GossipTransport = {
  async exchange(peer, digest) {
    return nodes.get(peer)!.handleExchange(digest);
  },
  async push(peer, states) {
    nodes.get(peer)!.merge(states);
  },
};

const ids = Array.from({ length: 50 }, (_, i) => `inventory-${i}`);
for (const id of ids) {
  nodes.set(id, new GossipNode(id, inMemory, { fanout: 2, suspectAfterMs: 10_000, seeds: ["inventory-0"] }));
}

nodes.get("inventory-17")!.setLocal("schemaVersion", "42");

let rounds = 0;
const everyoneKnows = () =>
  [...nodes.values()].every((n) =>
    n.liveMembers().some((s) => s.nodeId === "inventory-17" && s.attributes.schemaVersion === "42"),
  );

while (!everyoneKnows() && rounds < 50) {
  await Promise.all([...nodes.values()].map((n) => n.gossipOnce()));
  rounds++;
}
console.log(`schema change reached all ${ids.length} nodes in ${rounds} rounds`);
```

production में, हर node एक-सेकंड अंतराल पर `gossipOnce` चलाएगा, transport एक [टाइमआउट](../टाइमआउट/) के साथ नेटवर्क कॉल करेगा, और nodes एक seed के साथ gossip करके तब तक शामिल होंगे जब तक वे बाक़ी cluster के बारे में न सीख लें।

## कब उपयोग करें

- दसियों से हज़ारों nodes के एक cluster को सदस्यता, जीवंतता, या भार, स्वामित्व, या वर्ज़न जैसा छोटा metadata साझा करना है।
- आप कोई अकेला समन्वयक नहीं चाहते जिसकी विफलता cluster को अंधा करे।
- सेकंडों के भीतर अंतिम सहमति स्वीकार्य है, और किसी निर्णय के लिए सभी nodes का एक क्षण में सहमत होना आवश्यक नहीं।
- संदेश खो सकते हैं या nodes अस्थायी रूप से अपहुँच हो सकते हैं, और आप चाहते हैं कि protocol स्वयं ठीक हो।
- आपको विकेंद्रीकृत विफलता पहचान चाहिए, जहाँ एक node के स्वास्थ्य का साक्ष्य कई पर्यवेक्षकों से आता है।
- एक डेटाबेस की replicas को भिन्न डेटा की पृष्ठभूमि मरम्मत (anti-entropy) चाहिए, जैसे [लीडरलेस रेप्लिकेशन](../लीडरलेस-रेप्लिकेशन/) में।

## कब उपयोग न करें

- आपको एक मज़बूती से सुसंगत निर्णय चाहिए, जैसे lock किसके पास है या कौन सा write जीतता है। इसके बजाय [पैक्सोस](../पैक्सोस/) या एक [रेप्लिकेटेड लॉग](../रेप्लिकेटेड-लॉग/) जैसा सहमति-आधारित केंद्र उपयोग करें।
- cluster छोटा है (मुट्ठी भर nodes)। हर साथी को सीधे [हार्टबीट](../हार्टबीट/) संदेश सरल और उतने ही सस्ते हैं।
- payload बड़ा है या लगातार बदलता है। gossip हर अपडेट को हर node पर कॉपी करता है, इसलिए यह metadata के लिए उपयुक्त है, थोक डेटा के लिए नहीं।
- clients को ज्ञात subscribers तक बिज़नेस इवेंट की गारंटीकृत, क्रमित डिलीवरी चाहिए। एक broker पर एक [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/) वह देता है; gossip संभाव्य, अक्रमित फैलाव देता है।
- आपका नेटवर्क peer-to-peer ट्रैफ़िक निषिद्ध करता है, उदाहरण के लिए सख़्त firewalls के पीछे nodes जो केवल एक केंद्रीय सर्विस तक पहुँच सकते हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| cluster आकार की परवाह किए बिना, प्रति node प्रति दौर स्थिर काम | अभिसरण संभाव्य है और कई दौर लेता है |
| विफलता का कोई अकेला बिंदु नहीं; कोई भी node खोया जा सकता है | nodes कुछ समय के लिए cluster के अलग दृश्य देखते हैं |
| संदेश हानि और धीमे साथियों को स्वाभाविक रूप से सहता है | “किसे क्या, कब पता था” debug करना कठिन है |
| विफलता पहचान कई पर्यवेक्षकों से लेती है | digests उपयोग न करने पर पूरी-स्टेट आदान-प्रदान bandwidth बर्बाद करते हैं |
| जुड़ना और जाना बिना पुनर्विन्यास के फैलते हैं | ख़राब डेटा (एक बगी node की स्टेट) भी सब तक जल्दी फैलता है |

केंद्रीय तनाव विकेंद्रीकरण और तात्कालिकता के बीच है। gossip किसी भी ऐसे क्षण को छोड़कर लचीलापन और पैमाना ख़रीदता है जिस पर सभी nodes के सहमत होने की गारंटी हो। यह उस metadata के लिए सही व्यापार है जहाँ कुछ सेकंड की असहमति हानिरहित है, और उन निर्णयों के लिए ग़लत जो ठीक एक बार लिए जाने चाहिए। कई सिस्टम दोनों को जोड़ते हैं: सदस्यता और संकेतों के लिए gossip, और उन कुछ तथ्यों के लिए एक छोटा सहमति समूह जिन्हें आधिकारिक होना चाहिए।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **digests भेजें, स्टेट नहीं।** पहले वर्ज़न का आदान-प्रदान और केवल वहाँ पूरी प्रविष्टियाँ जहाँ वे भिन्न हों, स्थिर-अवस्था ट्रैफ़िक को बहुत छोटा रखता है। van Renesse और सहयोगियों का Scuttlebutt protocol इसे औपचारिक बनाता है।
- **पीढ़ियाँ उपयोग करें।** restart होने वाला node अपना वर्ज़न शून्य पर reset करता है। एक पीढ़ी संख्या (अक्सर प्रारंभ समय) उसकी नई स्टेट को पिछले अवतार की बासी प्रविष्टियों पर जिताती है।
- **एक छूटी धड़कन पर कभी मृत्यु घोषित न करें।** पहले nodes को संदिग्ध चिह्नित करें, और उन्हें संदेह का खंडन करने दें। SWIM किसी पर संदेह करने से पहले दूसरे nodes के ज़रिए अप्रत्यक्ष probes जोड़ता है।
- **मृत nodes को सावधानी से हटाएँ।** अगर आप एक प्रविष्टि तुरंत हटाते हैं, तो एक पिछड़ा साथी उसे वापस gossip करता है। कुछ समय के लिए एक tombstone रखें, फिर garbage-collect करें।
- **topology मायने रखने पर साथी चयन को झुकाएँ।** महँगे ट्रैफ़िक को सीमित करने के लिए, अधिकांश समय उसी rack या zone के साथियों को प्राथमिकता दें, कभी-कभी cross-zone आदान-प्रदान के साथ।
- **संदेश आकार सीमित करें।** एक आदान-प्रदान कितनी प्रविष्टियाँ ढोए इसकी सीमा रखें, ताकि लंबी अनुपस्थिति के बाद फिर जुड़ने वाला node एक विशाल payload न भेजे।
- **अनुकरण से टेस्ट करें।** एक वास्तविक नेटवर्क पर protocol पर भरोसा करने से पहले, उदाहरण की तरह, संदेश हानि के साथ सैकड़ों in-memory nodes चलाएँ और अभिसरण तक के दौर मापें।

## ज्ञात उपयोग

- अपाचे कैसेंड्रा सदस्यता, token स्वामित्व, schema वर्ज़न, और node स्थिति साझा करने के लिए gossip उपयोग करता है।
- अमेज़न का Dynamo, 2007 के SOSP पेपर में वर्णित, सदस्यता और विफलता पहचान के लिए gossip उपयोग करता था।
- हाशीकॉर्प Serf और Consul सदस्यता और विफलता पहचान के लिए memberlist library उपयोग करते हैं, SWIM-शैली gossip का एक कार्यान्वयन।
- रेडिस Cluster nodes एक gossip-आधारित cluster bus पर cluster स्टेट का आदान-प्रदान करते हैं।
- अक्का Cluster एक gossip protocol से nodes के बीच सदस्यता स्टेट फैलाता है।

## संबंधित पैटर्न

- [हार्टबीट](../हार्टबीट/): एक ज्ञात साथी या leader को सीधे जीवंतता संदेश; gossip heartbeats साथ ले जाता है और उन्हें अप्रत्यक्ष रूप से फैलाता है।
- [वर्ज़न वेक्टर](../वर्ज़न-वेक्टर/): कई nodes के एक ही मान लिखने पर समवर्ती अपडेट ट्रैक करता है; एकल-मालिक प्रविष्टियों वाले gossip को केवल एक प्रति-node वर्ज़न चाहिए।
- [लीडरलेस रेप्लिकेशन](../लीडरलेस-रेप्लिकेशन/): अक्सर पृष्ठभूमि में replicas की मरम्मत के लिए gossip-शैली anti-entropy उपयोग करता है।
- [इमर्जेंट लीडर](../इमर्जेंट-लीडर/): gossip की गई सदस्यता से एक समन्वयक चुनता है (उदाहरण के लिए, सबसे पुराना सदस्य) बिना चुनाव के।
- [कॉन्फ़्लिक्ट-फ़्री रेप्लिकेटेड डेटा टाइप](../कॉन्फ़्लिक्ट-फ़्री-रेप्लिकेटेड-डेटा-टाइप/): वह विलय नियम जो gossip की गई स्टेट को संदेश क्रम की परवाह किए बिना अभिसरित करता है।
- [कंसिस्टेंट हैशिंग](../कंसिस्टेंट-हैशिंग/): वह ring जिसके बारे में nodes अक्सर gossip से सीखते हैं।
- [पीयर-टू-पीयर आर्किटेक्चर](../पीयर-टू-पीयर-आर्किटेक्चर/): वह आर्किटेक्चरल शैली जिसमें gossip स्वाभाविक रूप से रहता है।
- [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/): संदेशों का broker-आधारित, विश्वसनीय fan-out, gossip के संभाव्य, broker-रहित फैलाव के विपरीत।

## संदर्भ और आगे पढ़ने के लिए

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023। Gossip Dissemination पैटर्न शामिल है। <https://martinfowler.com/articles/patterns-of-distributed-systems/gossip-dissemination.html>
- Alan Demers, Dan Greene, Carl Hauser, Wes Irish, John Larson, Scott Shenker, Howard Sturgis, Dan Swinehart, और Doug Terry, “Epidemic Algorithms for Replicated Database Maintenance”, *Proceedings of the Sixth ACM Symposium on Principles of Distributed Computing* (PODC), 1987। <https://doi.org/10.1145/41840.41841>
- Abhinandan Das, Indranil Gupta, और Ashish Motivala, “SWIM: Scalable Weakly-consistent Infection-style Process Group Membership Protocol”, *Proceedings of the International Conference on Dependable Systems and Networks* (DSN), 2002। <https://doi.org/10.1109/DSN.2002.1028914>
- Robbert van Renesse, Dan Dumitriu, Valient Gough, और Chris Thomas, “Efficient Reconciliation and Flow Control for Anti-Entropy Protocols”, LADIS workshop, 2008। <https://www.cs.cornell.edu/home/rvr/papers/flowgossip.pdf>
- Giuseppe DeCandia और सहयोगी, “Dynamo: Amazon's Highly Available Key-value Store”, *Proceedings of the 21st ACM Symposium on Operating Systems Principles* (SOSP), 2007। <https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf>
- HashiCorp, “Gossip protocol”, Consul दस्तावेज़ीकरण। <https://developer.hashicorp.com/consul/docs/architecture/gossip>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017। <https://dataintensive.net/>
- Wikipedia, “Gossip protocol”। <https://en.wikipedia.org/wiki/Gossip_protocol>
