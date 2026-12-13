---
title: कोरम
slug: कोरम
category: distributed-systems
kind: pattern
summary: एक निर्णय को लिया गया मानने से पहले replicas की एक न्यूनतम संख्या से उसकी स्वीकृति माँगें, ऐसे चुनी गई कि ऐसे कोई भी दो समूह अतिव्याप्त हों।
aliases:
  - कोरम
  - गणपूर्ति
  - Quorum
  - Majority quorum
  - Quorum consensus
tags:
  - replication
  - consistency
  - fault-tolerance
  - distributed-systems
related:
  - लीडरलेस-रेप्लिकेशन
  - लीडर-और-फ़ॉलोअर
  - पैक्सोस
  - रेप्लिकेटेड-लॉग
  - लीडर-चुनाव
  - हाई-वॉटर-मार्क
  - वर्ज़न्ड-वैल्यू
  - टू-फ़ेज़-कमिट
---
# कोरम

## सारांश

एक quorum nodes की वह सबसे छोटी संख्या है जिसे एक cluster के एक निर्णय पर कार्य करने से पहले सहमत होना होगा, ऐसे आकार का कि कोई भी दो quorums कम से कम एक node साझा करें। क्लासिक चुनाव एक बहुमत है: पाँच replicas के साथ, एक write के गिने जाने से पहले तीन को उसकी स्वीकृति देनी होगी, और कोई भी बाद का बहुमत कम से कम एक ऐसा node शामिल करने की गारंटी है जिसने उसे देखा। quorums एक प्रतिकृत सिस्टम को कुछ nodes बंद होने पर काम करते रहने देते हैं जबकि फिर भी एक विभाजित cluster के दो आधों को विरोधी निर्णय लेने से रोकते हैं।

## अन्य नाम

बहुमत quorum (majority quorum), quorum सहमति (quorum consensus)। जब replicas अलग संख्या में वोट ढोते हैं, तो Gifford का मूल नाम weighted voting है।

## उद्देश्य

हर replica की प्रतीक्षा किए बिना एक निर्णय को टिकाऊ और हर बाद के निर्णय के लिए दृश्यमान बनाएँ, और गारंटी दें कि nodes के दो डिस्कनेक्ट समूह कभी दोनों यह नहीं मान सकते कि उनके पास निर्णय लेने का अधिकार है।

## समस्या

मान लीजिए आप गोदाम स्टॉक स्तर तीन उपलब्धता क्षेत्रों में तीन replicas पर संग्रहीत करते हैं, ताकि एक क्षेत्र खोना डेटा न खोए। सबसे सरल नियम, “तीनों पर लिखो और तीनों की प्रतीक्षा करो”, का मतलब है एक धीमा या विफल क्षेत्र हर write रोकता है। उलटा नियम, “किसी एक पर लिखो और लौटो”, तेज़ और हमेशा उपलब्ध है, लेकिन एक पाठक जो संयोग से किसी अलग replica से पूछता है पुरानी स्टॉक गिनती देखता है, और एक नेटवर्क विभाजन के बाद दोनों पक्ष एक-दूसरे का खंडन करने वाले writes स्वीकार करते रहते हैं। एक गोदाम जो अंतिम इकाई दो बार बेचता है उसके पास एक ग्राहक सेवा समस्या है, सैद्धांतिक नहीं।

आपको बीच में एक नियम चाहिए: पर्याप्त replicas की प्रतीक्षा करें कि एक पाठक को नवीनतम write मिलने की गारंटी हो, और इतने कम कि एक या दो विफलताएँ सिस्टम न रोकें। आपको नियम से नेतृत्व विवाद भी निपटाने हैं: एक [network partition](https://en.wikipedia.org/wiki/Network_partition) के दौरान, अधिकतम एक पक्ष एक leader चुन सकता है, वरना आप [split-brain](https://en.wikipedia.org/wiki/Split-brain_(computing)) में पहुँचते हैं जहाँ दो leaders writes स्वीकार करते हैं।

## संदर्भ और प्रभावी कारक

- **उपलब्धता छोटे समूह चाहती है।** आप जितनी कम स्वीकृतियों की प्रतीक्षा करते हैं, उतनी अधिक विफलताएँ सहते हैं और उतनी कम आपकी latency।
- **सुसंगतता अतिव्यापन चाहती है।** एक read नवीनतम write केवल तभी पाता है जब वह जिन nodes से पूछता है उनका समूह write स्वीकृत करने वाले समूह से प्रतिच्छेद करता है।
- **tail latency उस सबसे धीमे सदस्य से तय होती है जिसकी आप प्रतीक्षा करते हैं।** सबसे तेज़ बहुमत की प्रतीक्षा एक धीमी replica छिपाती है; सभी की प्रतीक्षा उसे उजागर करती है।
- **विभाजन अपरिहार्य हैं।** किसी भी नियम को cluster के दो में विभाजित होने पर फिर भी एक अकेला उत्तर देना होगा।
- **cluster आकार पैसे ख़र्च करता है।** अधिक विफलताएँ सहने के लिए अधिक replicas चाहिए: बहुमतों के साथ `f` crash विफलताओं से बचने के लिए `2f + 1` nodes।
- **reads और writes के अलग मिश्रण हैं।** एक read-भारी कार्यभार छोटे read quorums और बड़े write quorums को प्राथमिकता दे सकता है, या उलटा।

## समाधान

हर ऑपरेशन को एक quorum आकार दें और उसे केवल तभी पूरा मानें जब उतने अलग nodes ने उसकी स्वीकृति दी हो। `N` replicas, एक write quorum `W`, और एक read quorum `R` के साथ, आकार ऐसे चुनें कि:

- `W + R > N`: हर read quorum हर write quorum से अतिव्याप्त होता है, इसलिए एक read नवीनतम स्वीकृत write की कम से कम एक कॉपी देखता है।
- `W > N / 2`: कोई भी दो write quorums अतिव्याप्त होते हैं, इसलिए दो विरोधी writes दोनों तब तक स्वीकृत नहीं हो सकते जब तक उनमें से एक दूसरे को दृश्यमान न हो।

एक बहुमत, `floor(N / 2) + 1`, reads और writes दोनों के लिए दोनों को संतुष्ट करता है, यही कारण है कि [पैक्सोस](../पैक्सोस/) और Raft जैसे सहमति protocols इसे leader election और log प्रतिकृति के लिए उपयोग करते हैं। अतिव्यापन [pigeonhole principle](https://en.wikipedia.org/wiki/Pigeonhole_principle) का एक सीधा अनुप्रयोग है: `N` के आधे से बड़े दो समूह एक node साझा किए बिना `N` nodes में नहीं समा सकते।

प्रतिभागी हैं:

- **Replicas**: वे nodes जो डेटा संग्रहीत करते हैं या वोट देते हैं।
- **समन्वयक**: client library, proxy, या leader जो replicas को एक request भेजता है और responses गिनता है।
- **Quorum नीति**: `N`, `R`, और `W` (या वोट भार) के मान और यह चुनने का नियम कि किन replicas से पूछना है।
- **वर्ज़न**: हर संग्रहीत मान एक वर्ज़न ढोता है, ताकि समन्वयक बता सके कि उसे प्राप्त responses में से कौन सा सबसे नया है। [वर्ज़न्ड वैल्यू](../वर्ज़न्ड-वैल्यू/) देखें।

Quorum एक building block है, पूरा protocol नहीं। [लीडर और फ़ॉलोअर](../लीडर-और-फ़ॉलोअर/) में, leader यह तय करने के लिए follower स्वीकृतियाँ गिनता है कि एक प्रविष्टि कब committed है, और उसके अनुसार अपना [हाई-वॉटर मार्क](../हाई-वॉटर-मार्क/) आगे बढ़ाता है। [लीडरलेस रेप्लिकेशन](../लीडरलेस-रेप्लिकेशन/) में, clients या समन्वयक replica responses सीधे गिनते हैं। [लीडर चुनाव](../लीडर-चुनाव/) में, एक उम्मीदवार को जीतने के लिए एक quorum से वोट चाहिए।

## संरचना

```mermaid
sequenceDiagram
    participant C as Coordinator
    participant A as Replica A
    participant B as Replica B
    participant D as Replica C (slow)
    C->>A: put(sku-42, 17, v8)
    C->>B: put(sku-42, 17, v8)
    C->>D: put(sku-42, 17, v8)
    A-->>C: ack
    B-->>C: ack
    Note over C: W = 2 reached, write succeeds
    D-->>C: ack (late, ignored)
    C->>A: get(sku-42)
    C->>D: get(sku-42)
    A-->>C: 17 @ v8
    D-->>C: 17 @ v8
    Note over C: R = 2 reached, return newest version
```

`N = 3`, `W = 2`, और `R = 2` के साथ, समन्वयक हर request सभी replicas को भेजता है और पर्याप्त के उत्तर देते ही लौटता है। write तब सफल होता है जब A और B उसकी स्वीकृति देते हैं। एक बाद का read जो संयोग से A और C तक पहुँचता है फिर भी A शामिल करता है, जो वर्ज़न 8 रखता है, इसलिए समन्वयक उसे लौटाता है। अगर C ने एक पुराने वर्ज़न से उत्तर दिया होता, तो समन्वयक वर्ज़न 8 को C पर भी वापस लिखता (read repair)।

## उदाहरण

उदाहरण तीन क्षेत्रों में प्रतिकृत स्टॉक स्तरों के लिए एक समन्वयक है। इसका हृदय एक सहायक है जो `needed` कॉल सफल होते ही resolve होता है और एक quorum असंभव होते ही विफल होता है।

```typescript
interface Versioned<T> {
  value: T;
  version: number; // assigned by the writer, for example from a Lamport or hybrid clock
}

interface Replica<T> {
  readonly id: string;
  put(key: string, entry: Versioned<T>): Promise<void>;
  get(key: string): Promise<Versioned<T> | undefined>;
}

export class QuorumNotReachedError extends Error {
  constructor(
    readonly needed: number,
    readonly succeeded: number,
    readonly failures: readonly unknown[],
  ) {
    super(`quorum not reached: needed ${needed}, got ${succeeded}`);
    this.name = "QuorumNotReachedError";
  }
}

function awaitQuorum<T>(calls: Promise<T>[], needed: number, timeoutMs: number): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const results: T[] = [];
    const failures: unknown[] = [];
    let done = false;

    const finish = (error?: Error) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (error) reject(error);
      else resolve([...results]);
    };
    const timer = setTimeout(
      () => finish(new QuorumNotReachedError(needed, results.length, failures)),
      timeoutMs,
    );

    for (const call of calls) {
      call.then(
        (result) => {
          results.push(result);
          if (results.length >= needed) finish();
        },
        (error: unknown) => {
          failures.push(error);
          if (calls.length - failures.length < needed) {
            finish(new QuorumNotReachedError(needed, results.length, failures));
          }
        },
      );
    }
  });
}

interface QuorumPolicy {
  writeQuorum: number;
  readQuorum: number;
  timeoutMs: number;
}

export class QuorumStore<T> {
  constructor(
    private readonly replicas: readonly Replica<T>[],
    private readonly policy: QuorumPolicy,
  ) {
    const n = replicas.length;
    if (policy.writeQuorum + policy.readQuorum <= n) throw new Error("R + W must exceed N");
    if (policy.writeQuorum * 2 <= n) throw new Error("W must be a majority of N");
  }

  async write(key: string, entry: Versioned<T>): Promise<void> {
    const calls = this.replicas.map((r) => r.put(key, entry));
    await awaitQuorum(calls, this.policy.writeQuorum, this.policy.timeoutMs);
  }

  async read(key: string): Promise<Versioned<T> | undefined> {
    const calls = this.replicas.map(async (replica) => ({ replica, entry: await replica.get(key) }));
    const responses = await awaitQuorum(calls, this.policy.readQuorum, this.policy.timeoutMs);

    let newest: Versioned<T> | undefined;
    for (const { entry } of responses) {
      if (entry && (!newest || entry.version > newest.version)) newest = entry;
    }
    if (newest) this.repair(key, newest, responses);
    return newest;
  }

  private repair(
    key: string,
    newest: Versioned<T>,
    responses: { replica: Replica<T>; entry: Versioned<T> | undefined }[],
  ): void {
    for (const { replica, entry } of responses) {
      if (!entry || entry.version < newest.version) {
        replica.put(key, newest).catch(() => undefined); // best effort; anti-entropy catches the rest
      }
    }
  }
}
```

स्टॉक स्तरों के लिए इसका उपयोग ऐसा दिखता है। replicas `put` पर वर्ज़न की तुलना करते हैं और ऊँचा रखते हैं, इसलिए एक देर से आया या दोहराया write नए डेटा को ओवरराइट नहीं कर सकता।

```typescript
interface StockLevel { sku: string; onHand: number; warehouse: string }

declare function replicaClient(zone: string): Replica<StockLevel>;
declare function nextVersion(): number; // from a hybrid logical clock in practice

const stock = new QuorumStore<StockLevel>(
  [replicaClient("us-east-1a"), replicaClient("us-east-1b"), replicaClient("us-east-1c")],
  { writeQuorum: 2, readQuorum: 2, timeoutMs: 250 },
);

export async function recordPick(sku: string, quantity: number): Promise<StockLevel> {
  const current = await stock.read(sku);
  const onHand = (current?.value.onHand ?? 0) - quantity;
  if (onHand < 0) throw new Error(`insufficient stock for ${sku}`);
  const next = { sku, onHand, warehouse: "reno-1" };
  await stock.write(sku, { value: next, version: nextVersion() });
  return next;
}
```

इस बारे में ईमानदार रहें कि यह कोड क्या गारंटी देता है। quorum reads और writes सुनिश्चित करते हैं कि एक write पूरा होने के बाद शुरू होने वाला read उस write को देखता है। वे `recordPick` को सुरक्षित नहीं बनाते जब दो pickers उसे समवर्ती रूप से चलाते हैं: दोनों 5 पढ़ सकते हैं, दोनों 4 लिख सकते हैं। read-modify-write को एक सशर्त write (पढ़े वर्ज़न की तुलना करें), प्रति key एक अकेला leader, या सहमति चाहिए। इसीलिए मज़बूत गारंटियों की ज़रूरत वाले अधिकांश सिस्टम quorums को अकेले के बजाय एक leader-आधारित protocol के अंदर उपयोग करते हैं।

## कब उपयोग करें

- आप विफलता क्षेत्रों के पार डेटा की प्रतिकृति बनाते हैं और चाहते हैं कि replicas का एक अल्पमत बंद होने पर writes जारी रहें।
- आप एक leader चुनते हैं या एक lock देते हैं और गारंटी देनी होगी कि अधिकतम एक उम्मीदवार जीते, एक विभाजन के दौरान भी।
- आप एक प्रतिकृत log में प्रविष्टियाँ commit करते हैं और एक नियम चाहिए कि एक प्रविष्टि कब टिकाऊ है।
- आप सबसे तेज़ बहुमत के उत्तर देने के बाद लौटकर एक धीमी replica की tail latency छिपाना चाहते हैं।
- आपको प्रति ऑपरेशन समायोज्य सुसंगतता चाहिए, latency के लिए read और write quorum आकारों का व्यापार करते हुए।

## कब उपयोग न करें

- एक अकेला node, या asynchronous backups वाला एक primary, पहले से आपकी टिकाऊपन ज़रूरतें पूरी करता है, और अतिरिक्त round trips कुछ नहीं ख़रीदते।
- आपके पास केवल दो replicas हैं। दो का बहुमत दो है, इसलिए एक quorum कोई विफलता नहीं सहता; एक तीसरा node या एक हल्का witness जोड़ें।
- आपको अलग डेटा समूहों के पार atomic commitment चाहिए, जिनमें से हर एक को हाँ कहना होगा; वह [टू-फ़ेज़ कमिट](../टू-फ़ेज़-कमिट/) है, जहाँ हर प्रतिभागी वोट देता है, बहुमत नहीं।
- nodes झूठ बोल सकते हैं या समझौता किए जा सकते हैं। crash-fault quorums ईमानदार nodes मानते हैं; [Byzantine fault](https://en.wikipedia.org/wiki/Byzantine_fault) सहनशीलता को बड़े quorums चाहिए (आमतौर पर `3f + 1` nodes)।
- आपके writes स्वाभाविक रूप से विवाद-मुक्त हैं और आप सबसे ऊपर उपलब्धता पसंद करते हैं; “किसी भी replica पर लिखो” के साथ एक [कॉन्फ़्लिक्ट-फ़्री रेप्लिकेटेड डेटा टाइप](../कॉन्फ़्लिक्ट-फ़्री-रेप्लिकेटेड-डेटा-टाइप/) बेहतर फ़िट हो सकता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| डेटा या उपलब्धता खोए बिना nodes के एक अल्पमत की विफलता सहता है | `f` विफलताओं से बचने के लिए `2f + 1` replicas चाहिए, hardware लागत बढ़ाते हुए |
| split-brain रोकता है: एक विभाजन का केवल एक पक्ष बहुमत बना सकता है | एक विभाजन का अल्पमत पक्ष writes के लिए अनुपलब्ध हो जाता है |
| latency सबसे तेज़ quorum का अनुसरण करती है, एक धीमी replica छिपाते हुए | हर ऑपरेशन कई nodes से संपर्क करता है, नेटवर्क भार बढ़ाते हुए |
| समायोज्य: `R` और `W` read latency का write latency से व्यापार करते हैं | अकेला quorum अतिव्यापन linearizability या सुरक्षित read-modify-write नहीं देता |
| सरल, गणितीय रूप से स्पष्ट सुरक्षा तर्क | बड़े clusters धीमे होते हैं: नौ का बहुमत पाँच round trips है |

केंद्रीय तनाव उपलब्धता और सहमति के बीच है। [CAP theorem](https://en.wikipedia.org/wiki/CAP_theorem) कहता है कि एक विभाजन के दौरान आपको चुनना होगा, और एक quorum चुनने का एक सटीक तरीक़ा है: बहुमत पक्ष सुसंगत और उपलब्ध रहता है, और अल्पमत पक्ष रुक जाता है। metadata, नेतृत्व, और पैसे के लिए आमतौर पर यही आप चाहते हैं। ऐसे डेटा के लिए जहाँ हर जगह लिखने योग्य रहना सहमति से अधिक मायने रखता है, quorum को ढीला करें (sloppy quorums, hinted handoff) और बाद में [वर्ज़न वेक्टर](../वर्ज़न-वेक्टर/) या CRDTs से विवाद हल करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **विषम cluster आकार उपयोग करें।** चार nodes एक विफलता सहते हैं, तीन जितनी ही, अधिक लागत पर।
- **अलग nodes गिनें, responses नहीं।** एक पुनःप्रयास किया request जिसका उसी replica द्वारा दो बार उत्तर दिया गया एक वोट है।
- **हर चीज़ का वर्ज़न रखें।** वर्ज़न के बिना, समन्वयक नहीं बता सकता कि कौन सा response सबसे नया है। एक [लैम्पोर्ट क्लॉक](../लैम्पोर्ट-क्लॉक/), एक [हाइब्रिड लॉजिकल क्लॉक](../हाइब्रिड-लॉजिकल-क्लॉक/), या एक leader-दिया index उपयोग करें।
- **लचीले quorums।** Howard, Malkhi, और Spiegelman ने दिखाया कि Paxos को केवल leader-election quorums को प्रतिकृति quorums से प्रतिच्छेद करने की ज़रूरत है, प्रतिकृति quorums को एक-दूसरे से नहीं। यह आपको सामान्य-मामले write quorum को छोटा करने देता है।
- **Sloppy quorums।** Dynamo-शैली भंडार विफलताओं के दौरान स्थानापन्न nodes पर writes स्वीकार करते हैं और उन्हें बाद में वापस सौंपते हैं। उपलब्धता सुधरती है; hints बकाया रहते अतिव्यापन गारंटी नहीं टिकती।
- **भारित वोट।** Gifford की योजना replicas को अलग भार देती है, इसलिए एक अच्छी तरह जुड़ा डेटा केंद्र एक दूरस्थ से अधिक गिना जा सकता है। प्रतिच्छेदन नियम भारों के योग पर लागू होता है।
- **सदस्यता बदलाव ख़तरनाक हैं।** ऑपरेशन उड़ान में रहते `N` बदलना दो ऐसे quorums बना सकता है जो अतिव्याप्त नहीं। Raft का joint consensus और single-server बदलाव इसे संभालने के लिए मौजूद हैं।
- **विभाजन टेस्ट करें।** एक पाँच-node cluster में 2-3 विभाजन का अनुकरण करें और सत्यापित करें कि केवल तीन-node पक्ष writes स्वीकार करता है।

## ज्ञात उपयोग

- ईटीसीडी, Consul, और कॉकरोचडीबी जैसे Raft-आधारित भंडार replicas के एक बहुमत के पास होते ही log प्रविष्टियाँ commit करते हैं।
- अपाचे ज़ूकीपर का Zab protocol leader election और अपडेट commit करने के लिए एक बहुमत आवश्यक करता है।
- अपाचे कैसेंड्रा `QUORUM` और `LOCAL_QUORUM` जैसे प्रति-request सुसंगतता स्तर देता है।
- अमेज़न का Dynamo पेपर sloppy quorums और hinted handoff के साथ कॉन्फ़िगर करने योग्य `N`, `R`, और `W` का वर्णन करता है; Riak वही knobs उजागर करता है।
- अपाचे काफ़्का का KRaft controller quorum cluster metadata के लिए बहुमत वोटिंग उपयोग करता है।

## संबंधित पैटर्न

- [लीडरलेस रेप्लिकेशन](../लीडरलेस-रेप्लिकेशन/): पथ में बिना leader के, read और write quorums सीधे लागू करता है।
- [लीडर और फ़ॉलोअर](../लीडर-और-फ़ॉलोअर/): leader यह तय करने के लिए एक quorum के विरुद्ध follower स्वीकृतियाँ गिनता है कि क्या committed है।
- [पैक्सोस](../पैक्सोस/): एक सहमति protocol जिसकी सुरक्षा चरणों के पार प्रतिच्छेदी quorums पर टिकी है।
- [रेप्लिकेटेड लॉग](../रेप्लिकेटेड-लॉग/): हर log प्रविष्टि को एक quorum के पास होते ही commit करता है।
- [लीडर चुनाव](../लीडर-चुनाव/): एक उम्मीदवार केवल एक quorum से वोटों के साथ leader बनता है।
- [हाई-वॉटर मार्क](../हाई-वॉटर-मार्क/): वह अंतिम log index चिह्नित करता है जिसे एक quorum ने स्वीकृत किया है।
- [वर्ज़न्ड वैल्यू](../वर्ज़न्ड-वैल्यू/): एक समन्वयक को कई quorum responses में से सबसे नया चुनने देता है।
- [टू-फ़ेज़ कमिट](../टू-फ़ेज़-कमिट/): replicas के बहुमत के बजाय अलग प्रतिभागियों से सर्वसम्मत वोट आवश्यक करता है।

## संदर्भ और आगे पढ़ने के लिए

- David K. Gifford, “Weighted Voting for Replicated Data”, Proceedings of the 7th ACM Symposium on Operating Systems Principles (SOSP), 1979।
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023। अध्याय “Quorum”। <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, “Quorum”, martinfowler.com। <https://martinfowler.com/articles/patterns-of-distributed-systems/quorum.html>
- Giuseppe DeCandia और सहयोगी, “Dynamo: Amazon's Highly Available Key-value Store”, SOSP, 2007। <https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf>
- Heidi Howard, Dahlia Malkhi, और Alexander Spiegelman, “Flexible Paxos: Quorum intersection revisited”, 2016। <https://arxiv.org/abs/1608.06696>
- Diego Ongaro और John Ousterhout, “In Search of an Understandable Consensus Algorithm”, USENIX Annual Technical Conference, 2014। <https://raft.github.io/raft.pdf>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, अध्याय 5, “Replication”। <https://dataintensive.net/>
- Apache Cassandra दस्तावेज़ीकरण, “Dynamo”। <https://cassandra.apache.org/doc/latest/cassandra/architecture/dynamo.html>
- Wikipedia, “Quorum (distributed computing)”। <https://en.wikipedia.org/wiki/Quorum_(distributed_computing)>
