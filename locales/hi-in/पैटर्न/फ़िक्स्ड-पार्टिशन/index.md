---
title: फ़िक्स्ड पार्टिशन
slug: फ़िक्स्ड-पार्टिशन
category: distributed-systems
kind: pattern
summary: key space को पहले से एक निश्चित, उदार संख्या के partitions में बाँटें, keys को hash से partitions पर map करें, और cluster बदलने पर पूरे partitions को nodes के बीच हिलाएँ।
aliases:
  - फ़िक्स्ड पार्टिशन
  - निश्चित विभाजन
  - Fixed Partitions
  - Virtual Partitions
  - Virtual Buckets
  - Pre-Split Hash Partitioning
tags:
  - partitioning
  - sharding
  - scalability
  - distributed-systems
related:
  - की-रेंज-पार्टिशन
  - कंसिस्टेंट-हैशिंग
  - लीडर-और-फ़ॉलोअर
  - गॉसिप-प्रसार
  - हार्टबीट
  - प्राइमरी-रेप्लिका-रेप्लिकेशन
  - रेप्लिकेटेड-लॉग
---
# फ़िक्स्ड पार्टिशन

## सारांश

Fixed Partitions डेटा को आपके nodes से कहीं अधिक तार्किक partitions में बाँटता है, और वह संख्या cluster के जीवनकाल के लिए निश्चित करता है। एक key हमेशा एक ही partition पर hash होती है, इसलिए key-से-partition mapping कभी नहीं बदलती। जब nodes जुड़ते या जाते हैं, तो cluster अलग keys को rehash और फेरबदल करने के बजाय पूरे partitions को nodes के बीच हिलाता है और एक छोटी partition तालिका अपडेट करता है।

## अन्य नाम

आभासी विभाजन (virtual partitions), आभासी बकेट (काउचबेस उन्हें वी-बकेट कहता है), स्लॉट (रेडिस क्लस्टर के 16,384 हैश स्लॉट), या पूर्व-विभाजित हैश विभाजन।

## उद्देश्य

एक key से उसके partition तक mapping को हमेशा स्थिर रखें, ताकि cluster बढ़ाना केवल यह बदले कि कौन सा node हर partition का मालिक है, और ताकि rebalancing के दौरान हिलने वाला डेटा सीमित, पूर्वानुमेय हो, और बड़ी, प्रबंधनीय इकाइयों में हिले।

## समस्या

मान लीजिए आप तीन nodes पर एक ऑर्डर भंडार चलाते हैं और स्पष्ट सूत्र से node चुनते हैं: ऑर्डर ID को hash करो, फिर परिणाम का nodes की संख्या से modulo लो। यह पहले दिन काम करता है। फिर Black Friday पास आता है, आप एक चौथा node जोड़ते हैं, और सूत्र `hash % 3` से `hash % 4` बदल जाता है। सभी keys का लगभग तीन चौथाई अब एक अलग node पर map होता है। हर node अपने अधिकांश डेटा को हर दूसरे node पर stream करना शुरू करता है, caches ठंडे होते हैं, और migration के घंटों के दौरान, cluster निश्चितता से नहीं कह सकता कि कोई दिया ऑर्डर कहाँ रहता है।

मूल कारण यह है कि node गिनती key-स्थान सूत्र के अंदर बैठी है। cluster आकार में कोई भी बदलाव अधिकांश keys के लिए उत्तर बदलता है। आप एक ऐसी स्थान योजना चाहते हैं जहाँ चार में से एक node जोड़ना लगभग एक चौथाई डेटा हिलाए, सब नए node पर, और जहाँ “ऑर्डर 81723 किस node पर है?” का उत्तर एक छोटी तालिका में एक lookup से मिले जो atomic रूप से बदलती है।

## संदर्भ और प्रभावी कारक

- **clusters आकार बदलते हैं।** nodes क्षमता के लिए जोड़े जाते हैं, लागत के लिए हटाए जाते हैं, और विफलताओं में खोए जाते हैं। स्थान को तीनों से बचना होगा।
- **डेटा हिलाना महँगा है।** डेटा कॉपी करना नेटवर्क, disk, और CPU उपभोग करता है, और live ट्रैफ़िक से प्रतिस्पर्धा करता है। आप यथासंभव कम, और ट्रैक की जा सकने वाली इकाइयों में हिलाना चाहते हैं।
- **routing सस्ती होनी चाहिए।** हर request को सही node ढूँढना है। एक छोटी, cache करने योग्य तालिका एक प्रति-key निर्देशिका से सस्ती है।
- **भार समान रहना चाहिए।** partitions को nodes में समान रूप से फैलना चाहिए, भले ही समय के साथ nodes की संख्या भिन्न हो।
- **कुछ metadata पर सहमति होनी चाहिए।** हर client और node को इसका एक ही दृश्य चाहिए कि किसका मालिक कौन है, वरना requests ग़लत स्थान पर जाते हैं।
- **partition गिनती बाद में बदलना कठिन है।** इसे बहुत कम चुनना आपकी वृद्धि सीमित करता है; बेतुका ऊँचा चुनना प्रति-partition अतिरिक्त भार बर्बाद करता है।

## समाधान

पहले से एक partition गिनती चुनें जो आपके अपेक्षित nodes की संख्या से बहुत बड़ी हो, उदाहरण के लिए 271, 1,024, या 16,384, और उसे कभी न बदलें। एक स्थिर [hash function](https://en.wikipedia.org/wiki/Hash_function) से एक key को एक partition पर map करें: `partition = hash(key) % partitionCount`। क्योंकि `partitionCount` स्थिर है, एक key का partition भी स्थिर है।

अलग से, एक **partition तालिका** रखें जो हर partition को एक node सौंपती है। वह तालिका एकमात्र चीज़ है जो cluster बदलने पर बदलती है। जब एक node जुड़ता है, तो cluster सबसे व्यस्त nodes से कुछ partitions चुनता है, उन्हें नए node पर कॉपी करता है, और फिर तालिका में स्वामित्व पलटता है। जब एक node मरता है, तो उसके partitions बचे हुओं को फिर से सौंपे जाते हैं (आमतौर पर उन nodes को जिनके पास पहले से उनकी replicas हैं)।

प्रतिभागी हैं:

- **Partition फ़ंक्शन**: key से partition ID तक एक निर्धारक hash। यह भाषाओं और client के संस्करणों के पार समान होना चाहिए, इसलिए एक सुविनिर्दिष्ट hash चुनें, किसी runtime का अंतर्निहित नहीं।
- **Partition तालिका**: हर partition ID को उसके मालिक (और, प्रतिकृति के साथ, उसके followers) पर map करती है। यह एक वर्ज़न संख्या ढोती है ताकि बासी कॉपियों का पता लगाया जा सके।
- **समन्वयक**: वह घटक जो आवंटनों की गणना करता है और नए तालिका वर्ज़न प्रकाशित करता है। कई सिस्टम में यह एक छोटा, मज़बूती से सुसंगत cluster है (Joshi इसे Consistent Core कहते हैं) या एक चुना leader।
- **भंडारण nodes**: अपने स्वामित्व वाले partitions का डेटा रखते हैं और उन partitions के requests अस्वीकार करते हैं जिनके वे मालिक नहीं।
- **Clients या routers**: partition तालिका cache करते हैं और हर request को सीधे मालिक तक route करते हैं, जब एक node “मेरा नहीं” कहे तब तालिका ताज़ा करते हैं।

यह [partitioning](https://en.wikipedia.org/wiki/Partition_(database)) है, जिसे अक्सर [sharding](https://en.wikipedia.org/wiki/Shard_(database_architecture)) कहा जाता है, अप्रत्यक्षता की एक अतिरिक्त परत के साथ। परत एक तालिका lookup ख़र्च करती है और आपको स्थिर key स्थान ख़रीदती है।

## संरचना

```mermaid
flowchart LR
    Client["Client or router"] -->|"hash(key) % 1024"| PID["Partition ID"]
    PID -->|"lookup"| Table["Partition table v42"]
    Table -->|"partition 17 owned by node B"| NodeB["Node B"]
    Coordinator["Coordinator"] -->|"publishes new versions"| Table
    Coordinator -->|"move partition 17 to node D"| NodeB
    NodeB -->|"copy partition data"| NodeD["Node D"]
```

client request पथ पर कभी समन्वयक से नहीं पूछता कि एक key कहाँ रहती है। वह key को hash करता है, अपनी cached तालिका में partition देखता है, और request उस node को भेजता है। समन्वयक केवल सदस्यता बदलने पर शामिल होता है: वह तय करता है कि कौन से partitions हिलें, कॉपी का संचालन करता है, और एक नया तालिका वर्ज़न प्रकाशित करता है। एक node जिसे एक ऐसे partition का request मिलता है जिसका वह अब मालिक नहीं, अपने नए तालिका वर्ज़न को ढोने वाली एक त्रुटि से उत्तर देता है, और client ताज़ा करता है और पुनःप्रयास करता है।

## उदाहरण

partition फ़ंक्शन FNV-1a उपयोग करता है, एक सरल hash जिसे किसी भी भाषा में समान रूप से पुनः बनाना आसान है। rebalancer हर partition को वहीं रखता है जहाँ वह है जब तक उसका मालिक चला न गया हो या अपने उचित हिस्से से अधिक न हो, जो गतिविधि को न्यूनतम रखता है।

```typescript
export type NodeId = string;

export const PARTITION_COUNT = 1024;

export function fnv1a32(input: string): number {
  let hash = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(input)) {
    hash ^= byte;
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0; // unsigned 32-bit
}

export function partitionFor(key: string, partitionCount = PARTITION_COUNT): number {
  return fnv1a32(key) % partitionCount;
}

export interface PartitionTable {
  readonly version: number;
  readonly owners: readonly NodeId[]; // index is the partition ID
}

export interface PartitionMove {
  partition: number;
  from: NodeId | undefined;
  to: NodeId;
}

function quotas(nodes: readonly NodeId[], partitionCount: number): Map<NodeId, number> {
  const sorted = [...nodes].sort();
  const base = Math.floor(partitionCount / sorted.length);
  const remainder = partitionCount % sorted.length;
  return new Map(sorted.map((node, i) => [node, base + (i < remainder ? 1 : 0)]));
}

export function rebalance(
  current: PartitionTable | undefined,
  nodes: readonly NodeId[],
  partitionCount = PARTITION_COUNT,
): { table: PartitionTable; moves: PartitionMove[] } {
  if (nodes.length === 0) throw new Error("cannot assign partitions to an empty cluster");
  const quota = quotas(nodes, partitionCount);
  const counts = new Map<NodeId, number>(nodes.map((n) => [n, 0]));
  const owners: (NodeId | undefined)[] = new Array(partitionCount).fill(undefined);
  const orphans: number[] = [];

  // Pass 1: keep partitions on live owners that are within their quota.
  for (let p = 0; p < partitionCount; p++) {
    const owner = current?.owners[p];
    if (owner !== undefined && quota.has(owner) && counts.get(owner)! < quota.get(owner)!) {
      owners[p] = owner;
      counts.set(owner, counts.get(owner)! + 1);
    } else {
      orphans.push(p);
    }
  }

  // Pass 2: hand orphaned or excess partitions to nodes below quota.
  const moves: PartitionMove[] = [];
  const underloaded = [...quota.keys()];
  for (const p of orphans) {
    const target = underloaded.find((n) => counts.get(n)! < quota.get(n)!)!;
    owners[p] = target;
    counts.set(target, counts.get(target)! + 1);
    moves.push({ partition: p, from: current?.owners[p], to: target });
  }

  return {
    table: { version: (current?.version ?? 0) + 1, owners: owners as NodeId[] },
    moves,
  };
}
```

router एक तालिका cache करता है और जब एक node एक नया वर्ज़न रिपोर्ट करे तब उसे ताज़ा करता है।

```typescript
export class WrongOwnerError extends Error {
  constructor(public readonly partition: number, public readonly latestVersion: number) {
    super(`partition ${partition} has moved; table version ${latestVersion}`);
  }
}

interface NodeClient {
  get(node: NodeId, partition: number, key: string): Promise<string | undefined>;
}

export class PartitionRouter {
  constructor(
    private table: PartitionTable,
    private readonly fetchTable: () => Promise<PartitionTable>,
    private readonly nodes: NodeClient,
  ) {}

  async get(key: string): Promise<string | undefined> {
    const partition = partitionFor(key);
    for (let attempt = 0; attempt < 3; attempt++) {
      const owner = this.table.owners[partition];
      try {
        return await this.nodes.get(owner, partition, key);
      } catch (error) {
        if (!(error instanceof WrongOwnerError)) throw error;
        if (error.latestVersion > this.table.version) this.table = await this.fetchTable();
      }
    }
    throw new Error(`could not reach the owner of partition ${partition}`);
  }
}

// Growing an order store from three nodes to four.
const { table: v1 } = rebalance(undefined, ["orders-a", "orders-b", "orders-c"]);
const { table: v2, moves } = rebalance(v1, ["orders-a", "orders-b", "orders-c", "orders-d"]);

console.log(partitionFor("order-81723"));                  // stable forever
console.log(moves.length);                                 // 256 of 1024 partitions move
console.log(moves.every((m) => m.to === "orders-d"));      // true: only the new node receives data
console.log(v2.version);                                   // 2
```

इसकी तुलना node-गिनती से modulo स्थान से करें, जहाँ तीन nodes से चार पर जाना लगभग 768 partitions जितनी keys हिलाता, और एक साथ हर दिशा में। यहाँ ठीक एक चौथाई डेटा हिलता है, और सब उस node पर जाता है जिसमें क्षमता है।

डेटा कॉपी स्वयं infrastructure है, यहाँ नहीं दिखाई गई। एक सामान्य अनुक्रम है: नया मालिक एक replica के रूप में partition के log का अनुसरण करना शुरू करता है, बराबर पहुँचता है, समन्वयक वह तालिका वर्ज़न प्रकाशित करता है जो उसे मालिक बनाता है, और पुराना मालिक फिर उड़ान-में requests ख़त्म होने पर अपनी कॉपी हटाता है।

## कब उपयोग करें

- आप hash से विभाजित करते हैं क्योंकि पहुँच सटीक key से है (ID से ऑर्डर, token से sessions, उपयोगकर्ता से carts) और आपको शायद ही कभी range scans चाहिए।
- cluster समय के साथ बढ़ता और सिकुड़ता है, और आप चाहते हैं कि rebalancing डेटा की एक पूर्वानुमेय, सीमित मात्रा हिलाए।
- आप अधिकतम cluster आकार का अनुमान लगा सकते हैं, ताकि आप गुंजाइश के साथ एक partition गिनती चुन सकें (एक आम नियम आपके पूर्वानुमानित सबसे बड़े आकार पर प्रति node कम से कम दस partitions है)।
- आपके पास पहले से, या आप चला सकते हैं, partition तालिका संग्रहीत करने के लिए एक मज़बूती से सुसंगत स्थान।
- आप परिचालन इकाइयाँ चाहते हैं: “partition 17” को हिलाना, प्रतिकृत करना, backup लेना, या throttle करना keys के एक धुंधले समूह को हिलाने से तर्क करने में आसान है।

## कब उपयोग न करें

- आपका कार्यभार क्रमित keys पर range queries पर निर्भर है (time series, वर्णानुक्रमिक सूचियाँ, उपसर्ग से scans)। hashing पड़ोसियों को partitions में बिखेरता है; इसके बजाय [की-रेंज पार्टिशन](../की-रेंज-पार्टिशन/) उपयोग करें।
- आप वृद्धि का बिल्कुल अनुमान नहीं लगा सकते और प्रति partition डेटा अंततः हिलाने के लिए बहुत बड़ा हो सकता है। key-range partitioning partitions को गतिशील रूप से विभाजित कर सकता है; fixed partitions एक विघटनकारी पुनर्विभाजन के बिना नहीं कर सकते।
- डेटासेट एक अकेले node या replicas वाले एक अकेले primary के लिए काफ़ी छोटा है। partitioning routing और परिचालन लागत जोड़ता है जिसकी आपको ज़रूरत नहीं।
- आपके पास partition तालिका पर सहमति के लिए कोई विश्वसनीय स्थान नहीं। सहमति के बिना, दो nodes दोनों मान सकते हैं कि वे एक partition के मालिक हैं।
- आपको किसी केंद्रीय तालिका के बिना peer-to-peer स्थान चाहिए। [कंसिस्टेंट हैशिंग](../कंसिस्टेंट-हैशिंग/) हर node को अकेले सदस्यता से स्थान की गणना करने देता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| एक key का partition कभी नहीं बदलता, इसलिए routing लॉजिक तुच्छ और स्थिर है | partition गिनती निश्चित है; उसे बदलने का मतलब एक पूरा पुनर्विभाजन है |
| rebalancing पूरे partitions हिलाता है, इसलिए केवल वह डेटा हिलता है जिसे हिलना है | बहुत कम partitions वृद्धि सीमित करते हैं; बहुत अधिक प्रति-partition memory, फ़ाइल, और प्रतिकृति अतिरिक्त भार जोड़ते हैं |
| partitions प्रतिकृति, backup, और throttling की स्वाभाविक इकाइयाँ हैं | एक मज़बूती से सुसंगत partition तालिका और उसे प्रबंधित करने वाला कोई चाहिए |
| nodes में समान फैलाव गणना और सत्यापित करना आसान है | hashing key क्रम नष्ट करता है, इसलिए range scans हर partition पर पड़ते हैं |
| clients एक छोटी cached तालिका के साथ सीधे मालिकों तक route कर सकते हैं | एक गर्म key फिर भी एक partition पर पड़ती है; अधिक partitions उसे नहीं फैलाते |

केंद्रीय तनाव partition गिनती का चुनाव है। एक बड़ी गिनती आपको सूक्ष्म balancing और बढ़ने की जगह देती है, लेकिन हर partition निश्चित लागतें ढोता है: खुली फ़ाइलें, प्रतिकृति streams, metadata प्रविष्टियाँ, और leader elections अगर हर partition एक प्रतिकृत समूह है। एक छोटी गिनती चलाने में सस्ती है लेकिन उपयोगी रूप से भाग ले सकने वाले nodes की संख्या सीमित करती है और हर गतिविधि को बड़ा बनाती है। गिनती अपने सबसे बड़े पूर्वानुमेय cluster से चुनें, गुंजाइश के लिए गुणा करें, और स्वीकार करें कि चुनाव लगभग स्थायी है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **एक portable hash चुनें।** भाषा runtimes अक्सर अपने अंतर्निहित string hash को संस्करणों के बीच यादृच्छिक या परिवर्तित करते हैं। एक प्रकाशित एल्गोरिदम (FNV-1a, MurmurHash3, CRC32, xxHash) उपयोग करें और टेस्ट करें कि हर client keys की एक निश्चित सूची के लिए एक ही partition देता है।
- **key के सही हिस्से को hash करें।** अगर संबंधित records को साथ रहना है (एक ऑर्डर और उसके line items), तो केवल साझा उपसर्ग, जैसे ग्राहक ID, hash करें। Redis Cluster के hash tags इस विचार का एक उदाहरण हैं।
- **तालिका का वर्ज़न रखें।** nodes को उन partitions के requests अस्वीकार करने चाहिए जिनके वे मालिक नहीं और अपना ज्ञात नवीनतम तालिका वर्ज़न शामिल करना चाहिए। एक नया वर्ज़न देखने वाले clients ताज़ा करते हैं। यह तालिका के लिए एक अलग push channel से बचाता है।
- **partitions को चरणों में हिलाएँ।** कॉपी करें, बराबर पहुँचें, स्वामित्व बदलें, फिर हटाएँ। सोर्स को तब तक कभी न हटाएँ जब तक नया तालिका वर्ज़न committed न हो और नए मालिक ने पुष्टि न की हो कि वह परोस रहा है।
- **migrations को throttle करें।** सीमित करें कि एक साथ कितने partitions हिलें ताकि rebalancing live ट्रैफ़िक को भूखा न रखे।
- **प्रतिकृति के साथ जोड़ें।** हर partition का आमतौर पर एक leader और followers होते हैं ([लीडर और फ़ॉलोअर](../लीडर-और-फ़ॉलोअर/))। जब एक node विफल होता है, तो शुरू से डेटा कॉपी करने के बजाय मौजूदा followers को पदोन्नत करें।
- **सदस्यता बदलाव सावधानी से फैलाएँ।** बिना केंद्रीय समन्वयक के clusters में, partition तालिका [गॉसिप प्रसार](../गॉसिप-प्रसार/) से प्रसारित की जा सकती है, लेकिन तब आपको विरोधी वर्ज़न निपटाने का एक तरीक़ा चाहिए।

## ज्ञात उपयोग

- अपाचे काफ़्का निर्माण समय पर प्रति topic partitions की संख्या निश्चित करता है और record keys को hash से partitions पर map करता है; उसे बाद में बढ़ाना keyed records के लिए mapping बदलता है, यही कारण है कि गिनती सावधानी से चुनी जाती है।
- हेज़लकास्ट डिफ़ॉल्ट रूप से डेटा को 271 partitions में वितरित करता है और सदस्यों के जुड़ने या जाने पर पूरे partitions migrate करता है।
- काउचबेस सर्वर keys को 1,024 vBuckets पर map करता है और rebalance के दौरान vBuckets को nodes के बीच हिलाता है।
- रेडिस Cluster key space को 16,384 hash slots में बाँटता है और slots को nodes के बीच migrate करता है।
- रियाक cluster निर्माण पर चुनी partitions (virtual nodes) की एक निश्चित-आकार ring उपयोग करता है।
- अमेज़न का Dynamo पेपर Q समान-आकार partitions वाले एक रूप को सर्वश्रेष्ठ balancing और bootstrap गुणों वाली रणनीति के रूप में वर्णित करता है।

## संबंधित पैटर्न

- [की-रेंज पार्टिशन](../की-रेंज-पार्टिशन/): जब आपको क्रमित scans चाहिए तब विकल्प; partitions पहले से निश्चित होने के बजाय key श्रेणी से विभाजित और विलय होते हैं।
- [कंसिस्टेंट हैशिंग](../कंसिस्टेंट-हैशिंग/): keys को nodes की एक ring पर hash करके रखता है ताकि स्थान एक केंद्रीय तालिका के बिना गणना किया जा सके; fixed partitions उसका व्यापार एक स्पष्ट, नियंत्रणीय तालिका से करता है।
- [लीडर और फ़ॉलोअर](../लीडर-और-फ़ॉलोअर/): हर partition आमतौर पर एक leader और followers के साथ प्रतिकृत होता है।
- [प्राइमरी-रेप्लिका रेप्लिकेशन](../प्राइमरी-रेप्लिका-रेप्लिकेशन/): वह प्रतिकृति model जो अधिकांश fixed-partition भंडार प्रति partition उपयोग करते हैं।
- [रेप्लिकेटेड लॉग](../रेप्लिकेटेड-लॉग/): partition तालिका का मालिक समन्वयक अक्सर एक log की प्रतिकृति बनाने वाला एक छोटा cluster होता है।
- [हार्टबीट](../हार्टबीट/): समन्वयक कैसे सीखता है कि एक node मर गया और उसके partitions को नए मालिक चाहिए।
- [गॉसिप प्रसार](../गॉसिप-प्रसार/): एक केंद्रीय सर्वर के बिना सदस्यता और partition-तालिका अपडेट फैलाने का एक तरीक़ा।

## संदर्भ और आगे पढ़ने के लिए

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023। <https://martinfowler.com/books/patterns-distributed.html>
- Unmesh Joshi, “Fixed Partitions”, martinfowler.com। <https://martinfowler.com/articles/patterns-of-distributed-systems/fixed-partitions.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, अध्याय 6, “Partitioning”। <https://dataintensive.net/>
- Giuseppe DeCandia और सहयोगी, “Dynamo: Amazon's Highly Available Key-value Store”, SOSP 2007। <https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf>
- Hazelcast दस्तावेज़ीकरण, “Data Partitioning”। <https://docs.hazelcast.com/hazelcast/latest/architecture/data-partitioning>
- Apache Kafka दस्तावेज़ीकरण। <https://kafka.apache.org/documentation/>
- Wikipedia, “Shard (database architecture)”। <https://en.wikipedia.org/wiki/Shard_(database_architecture)>
- Wikipedia, “Partition (database)”। <https://en.wikipedia.org/wiki/Partition_(database)>
