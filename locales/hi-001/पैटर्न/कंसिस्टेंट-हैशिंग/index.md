---
title: कंसिस्टेंट हैशिंग
slug: कंसिस्टेंट-हैशिंग
category: distributed-systems
kind: pattern
summary: keys और सर्वरों को एक ही hash ring पर map करें ताकि एक सर्वर जोड़ना या हटाना लगभग सब कुछ फेरबदल करने के बजाय केवल उसके बगल की keys को हिलाए।
aliases:
  - कंसिस्टेंट हैशिंग
  - सुसंगत हैशिंग
  - Consistent Hashing
  - Hash Ring
  - Ring Hashing
tags:
  - distributed-systems
  - partitioning
  - sharding
  - caching
  - load-balancing
related:
  - फ़िक्स्ड-पार्टिशन
  - की-रेंज-पार्टिशन
  - लीडरलेस-रेप्लिकेशन
  - गॉसिप-प्रसार
  - शफ़ल-शार्डिंग
  - रीड-थ्रू-कैश
  - मल्टीटेनेंसी
---
# कंसिस्टेंट हैशिंग

## सारांश

Consistent hashing सर्वरों और keys दोनों को एक वृत्ताकार hash space पर स्थानों पर रखता है, और हर key को उस पहले सर्वर को सौंपता है जो key के स्थान से घड़ी की दिशा में चलने पर मिलता है। जब एक सर्वर जुड़ता या जाता है, तो केवल उसके बगल के चाप की keys मालिक बदलती हैं, उनमें से लगभग 1/N, जबकि हर दूसरी key अपनी जगह रहती है। Virtual nodes, जहाँ हर सर्वर ring पर कई स्थान लेता है, भार को समतल करते हैं।

## अन्य नाम

Hash ring, ring hashing। Rendezvous hashing (highest random weight) और jump consistent hash अलग यांत्रिकी से वही समस्या हल करते हैं और अक्सर उसी नाम के तहत समूहित किए जाते हैं।

## उद्देश्य

keys को सर्वरों के एक बदलते समूह में वितरित करें ताकि भार संतुलित हो और सदस्यता बदलाव यथासंभव कम keys हिलाएँ, बिना एक केंद्रीय lookup तालिका के जिससे हर client को परामर्श करना पड़े।

## समस्या

मान लीजिए आपकी session सर्विस shopping carts को आठ cache सर्वरों में cache करती है। client library `hash(cartId) % 8` से एक सर्वर चुनती है। यह तेज़, सरल, और संतुलित है।

फिर Black Friday आता है और आप एक नौवाँ सर्वर जोड़ते हैं। अब सूत्र `hash(cartId) % 9` है, और लगभग हर key के लिए उत्तर बदल जाता है: नौ में से लगभग आठ keys हिलती हैं। हर cache lookup एक साथ चूकता है, हर चूक डेटाबेस तक गिरती है, और डेटाबेस, पहले से छुट्टियों के भार में, गिर जाता है। एक cache सर्वर crash होने पर उलटा वही होता है: modulus सिकुड़ता है और लगभग हर key फिर से map होती है, इसलिए एक अकेली विफलता पूरा cache ख़ाली कर देती है।

परेशानी यह है कि modulo hashing हर key की स्थिति को सर्वरों की कुल संख्या पर निर्भर बनाता है। आपको एक स्थान नियम चाहिए जिसमें एक key का सर्वर केवल उस key और किसी निश्चित space पर उसके पड़ोसियों पर निर्भर हो, ताकि बदलाव स्थानीय रहें।

## संदर्भ और प्रभावी कारक

- **सदस्यता बदलाव नियमित हैं।** सर्वर क्षमता के लिए जोड़े जाते हैं, रखरखाव के लिए हटाए जाते हैं, और विफलता में खोए जाते हैं, अक्सर दिन में कई बार।
- **डेटा हिलाना महँगा है।** हर हिली key एक cache चूक, एक नेटवर्क कॉपी, या एक rebalancing stream है जो live ट्रैफ़िक से प्रतिस्पर्धा करती है।
- **भार समान होना चाहिए।** एक योजना जो एक सर्वर को दूसरे से दोगुनी keys के साथ छोड़ती है, क्षमता बर्बाद करती है और hotspots बनाती है।
- **clients बिना पूछे route करना चाहते हैं।** हर request पर एक lookup सर्विस latency और एक निर्भरता जोड़ती है।
- **सर्वर आकार में भिन्न हैं।** एक नई मशीन में पुरानी से दोगुनी memory हो सकती है और उसे आनुपातिक रूप से अधिक का मालिक होना चाहिए।
- **प्रतिकृति को अलग सर्वर चाहिए।** तीन कॉपियाँ संग्रहीत करना व्यर्थ है अगर दो एक ही मशीन पर पड़ें।

## समाधान

एक बड़े output space वाला एक [hash function](https://en.wikipedia.org/wiki/Hash_function) चुनें, उदाहरण के लिए 32 bits, और उस space को एक वृत्त मानें। हर सर्वर के identifier को hash करके उसे वृत्त पर रखें। एक key का मालिक ढूँढने के लिए, key को hash करें और एक सर्वर मिलने तक घड़ी की दिशा में चलें।

जब एक सर्वर जोड़ा जाता है, तो वह केवल अपने स्थान और अपने वामावर्त पड़ोसी के बीच का चाप लेता है; वे keys पड़ोसी से नए सर्वर पर जाती हैं और कुछ और नहीं बदलता। जब एक सर्वर हटाया जाता है, तो उसका चाप उसके दक्षिणावर्त उत्तराधिकारी को जाता है। अपेक्षा में, N में से एक सर्वर का बदलाव लगभग 1/N keys हिलाता है, न्यूनतम संभव।

प्रति सर्वर एक स्थान के साथ, चापों की लंबाई बहुत भिन्न होती है, इसलिए भार असमान है। मानक सुधार **virtual nodes** है: हर सर्वर को कई बार hash करें (`cache-3#0`, `cache-3#1`, इत्यादि) ताकि वह ring पर बिखरे कई छोटे चापों का मालिक हो। प्रति सर्वर 100 से 200 virtual nodes के साथ, भार समतल होता है, और जब एक सर्वर जाता है, तो उसकी keys सब एक पर गिरने के बजाय कई उत्तराधिकारियों में फैलती हैं। भारण स्वाभाविक रूप से आता है: एक बड़े सर्वर को अधिक virtual nodes दें।

प्रतिभागी हैं:

- **Ring**: (स्थान, सर्वर) जोड़ियों का एक क्रमबद्ध array, binary search से खोजा गया।
- **Hash function**: keys और virtual node लेबल दोनों को स्थानों पर map करता है; इसे प्रक्रियाओं और भाषाओं के पार स्थिर होना चाहिए, इसलिए कभी किसी भाषा का अंतर्निहित, प्रति-प्रक्रिया यादृच्छिक hash उपयोग न करें।
- **सदस्यता सोर्स**: हर client को बताता है कि कौन से सर्वर मौजूद हैं, उदाहरण के लिए कॉन्फ़िगरेशन, एक registry, या [गॉसिप प्रसार](../गॉसिप-प्रसार/)।
- **वरीयता सूची**: प्रतिकृति के लिए, key से घड़ी की दिशा में चलते हुए मिले पहले R अलग भौतिक सर्वर।

## संरचना

```mermaid
flowchart LR
    K1([key cart:981]) -->|hash, walk clockwise| V1[cache-2 vnode 17]
    K2([key cart:442]) -->|hash, walk clockwise| V2[cache-1 vnode 3]
    V1 --> S2[(cache-2)]
    V2 --> S1[(cache-1)]
    subgraph Ring[Sorted ring of virtual node positions]
        V2 --> V3[cache-3 vnode 40] --> V1 --> V4[cache-1 vnode 88] --> V2
    end
```

ring पर स्थान क्रमबद्ध हैं। एक key का hash दो स्थानों के बीच पड़ता है, और घड़ी की दिशा में अगला स्थान उसका virtual node बताता है, जो एक भौतिक सर्वर का है। एक सर्वर जोड़ना उसके virtual nodes को बिखरे स्थानों पर डालता है; हर प्रविष्टि एक पड़ोसी से एक छोटा टुकड़ा चुराती है।

## उदाहरण

उदाहरण भारित virtual nodes वाला एक ring, मालिक सर्वर के लिए एक lookup, और प्रतिकृति के लिए एक वरीयता सूची लागू करता है। यह एक स्थिर hash के लिए Node का अंतर्निहित `crypto` module उपयोग करता है।

```typescript
import { createHash } from "node:crypto";

interface RingEntry { position: number; server: string }

function hash32(value: string): number {
  // First 4 bytes of MD5: stable everywhere and well distributed. Not used for security.
  return createHash("md5").update(value).digest().readUInt32BE(0);
}

export class HashRing {
  private entries: RingEntry[] = [];
  private readonly weights = new Map<string, number>();

  constructor(private readonly vnodesPerWeight = 160) {}

  addServer(server: string, weight = 1): void {
    if (this.weights.has(server)) throw new Error(`${server} already on ring`);
    this.weights.set(server, weight);
    const count = Math.round(weight * this.vnodesPerWeight);
    for (let i = 0; i < count; i++) {
      this.entries.push({ position: hash32(`${server}#${i}`), server });
    }
    this.entries.sort((a, b) => a.position - b.position || a.server.localeCompare(b.server));
  }

  removeServer(server: string): void {
    if (!this.weights.delete(server)) return;
    this.entries = this.entries.filter((e) => e.server !== server);
  }

  serverFor(key: string): string {
    const [first] = this.preferenceList(key, 1);
    if (!first) throw new Error("ring is empty");
    return first;
  }

  // The first `count` distinct physical servers clockwise from the key.
  preferenceList(key: string, count: number): string[] {
    if (this.entries.length === 0) return [];
    const wanted = Math.min(count, this.weights.size);
    const result: string[] = [];
    let index = this.firstAtOrAfter(hash32(key));
    while (result.length < wanted) {
      const { server } = this.entries[index % this.entries.length]!;
      if (!result.includes(server)) result.push(server);
      index++;
    }
    return result;
  }

  private firstAtOrAfter(position: number): number {
    let lo = 0;
    let hi = this.entries.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (this.entries[mid]!.position < position) lo = mid + 1;
      else hi = mid;
    }
    return lo === this.entries.length ? 0 : lo; // wrap around the circle
  }
}
```

एक cart cache client हर request route करने के लिए ring उपयोग करता है, और हर cart को दो सर्वरों पर संग्रहीत करता है ताकि एक अकेली विफलता उसे न खोए:

```typescript
interface CacheConnection {
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
}

class CartCache {
  constructor(
    private readonly ring: HashRing,
    private readonly connections: ReadonlyMap<string, CacheConnection>,
  ) {}

  async save(cartId: string, cartJson: string): Promise<void> {
    const targets = this.ring.preferenceList(`cart:${cartId}`, 2);
    await Promise.all(targets.map((s) => this.connections.get(s)!.set(`cart:${cartId}`, cartJson, 3_600)));
  }

  async load(cartId: string): Promise<string | undefined> {
    for (const server of this.ring.preferenceList(`cart:${cartId}`, 2)) {
      try {
        const value = await this.connections.get(server)!.get(`cart:${cartId}`);
        if (value !== undefined) return value;
      } catch {
        // fall through to the replica
      }
    }
    return undefined;
  }
}
```

आप केंद्रीय वादा सीधे जाँच सकते हैं। एक नौवाँ सर्वर जोड़ें और गिनें कि 100,000 keys में से कितनी मालिक बदलती हैं:

```typescript
const ring = new HashRing();
for (let i = 1; i <= 8; i++) ring.addServer(`cache-${i}`);

const keys = Array.from({ length: 100_000 }, (_, i) => `cart:${i}`);
const before = new Map(keys.map((k) => [k, ring.serverFor(k)]));

ring.addServer("cache-9", 2); // a bigger machine takes a double share
const moved = keys.filter((k) => ring.serverFor(k) !== before.get(k)).length;

console.log(`${((moved / keys.length) * 100).toFixed(1)}% of keys moved`);
// Roughly 20% (2 of 10 weight units), and every moved key went to cache-9.
// With hash % 9 it would be close to 89%.
```

## कब उपयोग करें

- keys को समय के साथ बदलते सर्वरों के एक समूह में फैलाना है: cache clusters, sharded key-value भंडार, partitioned queues।
- हर client को request पथ पर किसी lookup सर्विस के बिना, एक साझा सदस्यता सूची से स्थानीय रूप से स्थान की गणना करनी चाहिए।
- डेटा हिलाना महँगा है, इसलिए एक सदस्यता बदलाव को यथासंभव कम keys को परेशान करना चाहिए।
- आपको एक load balancer में चिपचिपी routing चाहिए, ताकि एक ही उपयोगकर्ता या session के requests backends के बढ़ने पर भी एक ही backend तक पहुँचने की प्रवृत्ति रखें।
- सर्वरों की अलग क्षमताएँ हैं और उन्हें आनुपातिक हिस्सों का मालिक होना चाहिए।

## कब उपयोग न करें

- सर्वर समूह डेटा के जीवनकाल के लिए निश्चित है। सादा modulo hashing सरल और पूरी तरह संतुलित है।
- आपको क्रमित keys पर range scans चाहिए। hashing क्रम नष्ट करता है; [की-रेंज पार्टिशन](../की-रेंज-पार्टिशन/) उपयोग करें।
- आप स्पष्ट, ऑपरेटर-नियंत्रित स्थान और पूरे partitions हिलाने की क्षमता चाहते हैं। एक mapping तालिका के साथ [फ़िक्स्ड पार्टिशन](../फ़िक्स्ड-पार्टिशन/) आपको वह देता है, और कई डेटाबेस ठीक इसी कारण शुद्ध rings से निश्चित partition गिनतियों पर चले गए।
- कुछ keys अत्यंत गर्म हैं। consistent hashing key गिनतियों को संतुलित करता है, request दरों को नहीं, इसलिए एक celebrity key फिर भी एक सर्वर पर पड़ती है।
- आपका लक्ष्य एक शोरगुल वाले tenant के blast radius को सीमित करना है। [शफ़ल शार्डिंग](../शफ़ल-शार्डिंग/) अलगाव के लिए हर tenant को सर्वरों का एक यादृच्छिक उपसमूह सौंपता है, जो एक ring नहीं करता।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| एक सदस्यता बदलाव लगभग 1/N keys हिलाता है | कई virtual nodes के बिना, भार उल्लेखनीय रूप से असमान है |
| कोई केंद्रीय निर्देशिका नहीं; clients स्थानीय रूप से route करते हैं | हर client को एक ही सदस्यता देखनी होगी, वरना keys अलग स्थानों पर जाती हैं |
| क्षमता से भारण सीधा है | virtual nodes memory ख़र्च करते हैं और lookups को एक binary search बनाते हैं |
| अलग सर्वरों पर replicas वरीयता सूची से स्वाभाविक रूप से आती हैं | गर्म keys को बिल्कुल मदद नहीं मिलती |
| किसी भी स्थिर hash और किसी भी सर्वर identifier के साथ काम करता है | क्रम-आधारित queries असंभव हैं |

केंद्रीय तनाव बदलाव की स्थानीयता और नियंत्रण के बीच है। consistent hashing rebalancing को स्वचालित और न्यूनतम बनाता है, लेकिन यह स्थान एक hash function को सौंपता है, इसलिए आप आसानी से “इन keys को वहाँ हिलाओ” नहीं कह सकते या गारंटी नहीं दे सकते कि एक विशेष सर्वर का हिस्सा ठीक सही है। जिन सिस्टम को परिचालन नियंत्रण चाहिए वे अक्सर भावना रखते हैं (keys को एक निश्चित space में hash करना) और ring को एक समन्वयक द्वारा सर्वरों को सौंपे निश्चित संख्या के partitions से बदल देते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **सदस्यता पर सहमत हों।** अलग सर्वर सूचियों वाले दो clients एक ही key को अलग सर्वरों पर route करते हैं। सदस्यता एक सोर्स से वितरित करें, और बदलावों के दौरान संक्षिप्त असहमति सहें।
- **एक स्थिर hash उपयोग करें।** MD5, MurmurHash, xxHash, और CRC32 आम हैं। आप जो भी चुनें, हर भाषा में हर client को समान मान गणना करने होंगे।
- **virtual node गिनतियाँ समायोजित करें।** प्रति सर्वर लगभग 100 से 200 कुछ प्रतिशत असंतुलन देता है; अपनी वास्तविक सर्वर गिनती से मापें।
- **बराबरी निर्धारक रूप से तोड़ें।** दो virtual nodes एक ही स्थान पर hash हो सकते हैं; सर्वर नाम से भी क्रमबद्ध करें, जैसा उदाहरण करता है।
- **डेटा गतिविधि की योजना बनाएँ।** rings आपको बताते हैं कि अभी एक key का मालिक कौन है। stateful भंडारों के लिए आपको फिर भी reads बदलने से पहले हिले चापों को उनके नए मालिकों तक stream करना होगा।
- **विकल्पों पर विचार करें।** Rendezvous hashing प्रति key हर सर्वर को अंक देता है और सबसे ऊँचा चुनता है; इसे कोई ring नहीं चाहिए और यह प्रति lookup O(N) पर भारों को साफ़ संभालता है। Jump consistent hash को बिल्कुल memory नहीं चाहिए, लेकिन केवल सबसे ऊँची संख्या वाली bucket जोड़ने या हटाने का समर्थन करता है।

## ज्ञात उपयोग

- कार्गर और सहयोगियों ने web caches वितरित करने के लिए 1997 में consistent hashing प्रस्तुत किया, और यह कार्य Akamai के content delivery network की नींव बना।
- अमेज़न का Dynamo virtual nodes वाले एक consistent hash ring पर डेटा विभाजित करता है और उससे वरीयता सूचियाँ बनाता है, जैसा उसके 2007 के पेपर में वर्णित है।
- अपाचे कैसेंड्रा प्रति सर्वर virtual nodes (vnodes) के साथ, एक ring पर token श्रेणियाँ सौंपता है।
- कॉर्ड वितरित hash table एक consistent hashing ring से keys खोजती है।
- एनवॉय चिपचिपी routing के लिए ring hash और Maglev load balancing नीतियाँ देता है।
- मेमकैश्ड clients में ketama एल्गोरिदम ने cache clusters के लिए consistent hashing को लोकप्रिय बनाया।

## संबंधित पैटर्न

- [फ़िक्स्ड पार्टिशन](../फ़िक्स्ड-पार्टिशन/): keys को एक निश्चित संख्या के partitions में hash करता है और partitions को सर्वरों पर स्पष्ट रूप से map करता है; अधिक नियंत्रण, कम स्वचालित।
- [की-रेंज पार्टिशन](../की-रेंज-पार्टिशन/): क्रमित key श्रेणियों से विभाजित करता है, range scans संभव रखते हुए।
- [लीडरलेस रेप्लिकेशन](../लीडरलेस-रेप्लिकेशन/): Dynamo-शैली भंडार replicas चुनने के लिए ring की वरीयता सूची उपयोग करते हैं।
- [गॉसिप प्रसार](../गॉसिप-प्रसार/): हर node को यह बताने का एक आम तरीक़ा कि कौन से सर्वर किन स्थानों के मालिक हैं।
- [शफ़ल शार्डिंग](../शफ़ल-शार्डिंग/): विफलताओं को अलग करने के लिए हर ग्राहक को एक यादृच्छिक सर्वर उपसमूह सौंपता है, keys संतुलित करने से एक अलग लक्ष्य।
- [रीड-थ्रू कैश](../रीड-थ्रू-कैश/): वह caching पैटर्न जो सबसे अधिक एक consistently hashed cache cluster के ऊपर बैठता है।
- [मल्टीटेनेंसी](../मल्टीटेनेंसी/): shards के पार tenant स्थान hashing योजनाओं का एक बार-बार उपयोग है।

## संदर्भ और आगे पढ़ने के लिए

- David Karger, Eric Lehman, Tom Leighton, Rina Panigrahy, Matthew Levine, और Daniel Lewin, “Consistent Hashing and Random Trees: Distributed Caching Protocols for Relieving Hot Spots on the World Wide Web”, *Proceedings of the 29th ACM Symposium on Theory of Computing* (STOC), 1997। <https://doi.org/10.1145/258533.258660>
- Giuseppe DeCandia और सहयोगी, “Dynamo: Amazon's Highly Available Key-value Store”, SOSP, 2007। <https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf>
- John Lamping और Eric Veach, “A Fast, Minimal Memory, Consistent Hash Algorithm”, 2014। <https://arxiv.org/abs/1406.2294>
- David G. Thaler और Chinya V. Ravishankar, “Using Name-Based Mappings to Increase Hit Rates”, *IEEE/ACM Transactions on Networking*, 1998। rendezvous hashing पेपर।
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023। Fixed Partitions देखें, कई डेटा भंडारों में एक hash ring का मुख्य विकल्प। <https://martinfowler.com/articles/patterns-of-distributed-systems/fixed-partitions.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, अध्याय 6, “Partitioning”। <https://dataintensive.net/>
- Apache Cassandra दस्तावेज़ीकरण, “Dynamo”। <https://cassandra.apache.org/doc/latest/cassandra/architecture/dynamo.html>
- Wikipedia, “Consistent hashing”। <https://en.wikipedia.org/wiki/Consistent_hashing>
- Wikipedia, “Rendezvous hashing”। <https://en.wikipedia.org/wiki/Rendezvous_hashing>
