---
title: फ़ॉलोअर रीड
slug: फ़ॉलोअर-रीड
category: distributed-systems
kind: pattern
summary: भार फैलाने और latency घटाने के लिए read requests को leader के बजाय follower replicas से परोसें, जबकि यह नियंत्रित करें कि उत्तर कितने बासी हो सकते हैं।
aliases:
  - फ़ॉलोअर रीड्स
  - अनुयायी पठन
  - Follower Reads
  - Replica reads
  - Read from followers
tags:
  - distributed-systems
  - replication
  - consistency
  - latency
related:
  - लीडर-और-फ़ॉलोअर
  - प्राइमरी-रेप्लिका-रेप्लिकेशन
  - हाई-वॉटर-मार्क
  - वर्ज़न्ड-वैल्यू
  - हाइब्रिड-लॉजिकल-क्लॉक
  - लीज़
  - कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन
  - कोरम
---
# फ़ॉलोअर रीड

## सारांश

Follower reads clients को हमेशा leader पर जाने के बजाय follower replicas से पढ़ने देते हैं। followers के पास पहले से डेटा की कॉपियाँ हैं, इसलिए reads के लिए उनका उपयोग cluster में भार फैलाता है और दूरस्थ क्षेत्रों के clients को पास की कॉपी से पढ़ने देता है। क़ीमत यह है कि एक follower leader से पिछड़ सकता है, इसलिए पैटर्न हमेशा इस बारे में एक नियम के साथ आता है कि एक read कितना बासी हो सकता है, और अक्सर एक ऐसे तंत्र के साथ जो एक client को अपने writes पढ़ने देता है।

## अन्य नाम

प्रतिकृति पठन (replica reads), followers से पढ़ना (read from followers), secondaries से पढ़ना। MongoDB इसे read preference के रूप में उजागर करता है; CockroachDB इसे follower reads कहता है।

## उद्देश्य

follower replicas की read क्षमता और भौगोलिक फैलाव का उपयोग करें, जबकि हर client को एक सुसंगतता गारंटी दें जिस पर वह भरोसा कर सके, जैसे सीमित बासीपन या read-your-writes।

## समस्या

एक product catalog एक ऐसे cluster पर चलता है जो [लीडर और फ़ॉलोअर](../लीडर-और-फ़ॉलोअर/) प्रतिकृति उपयोग करता है: Virginia में एक leader और Frankfurt और Singapore में followers। हर read और write leader पर जाता है, क्योंकि leader के पास हमेशा नवीनतम डेटा होता है।

दो चीज़ें चोट पहुँचाती हैं। पहली, leader संतृप्त है। catalog हर write के लिए लगभग सौ reads परोसता है, और वे सभी एक node पर पड़ते हैं जबकि followers लगभग निष्क्रिय बैठे हैं, वही डेटा रखते हुए। दूसरी, Singapore में ख़रीदार हर product lookup के लिए 200 मिलीसेकंड से अधिक प्रतीक्षा करते हैं, क्योंकि हर एक Pacific पार Virginia तक और वापस जाता है, भले ही catalog की एक पूरी कॉपी ख़रीदार के ही क्षेत्र में बैठी है।

reads को निकटतम follower पर भेजना दोनों समस्याएँ ठीक करता है और एक तीसरी लाता है। Singapore में एक व्यापारी एक क़ीमत अपडेट करता है, write leader पर जाता है, प्रतिकृति के बराबर पहुँचने से पहले पेज Singapore follower से फिर load होता है, और व्यापारी पुरानी क़ीमत देखता है। वह उसे फिर से अपडेट करता है, यह मानते हुए कि पहला प्रयास विफल हुआ। अब log में दो क़ीमत बदलाव हैं। किसी ने डेटा नहीं खोया, लेकिन सिस्टम ने एक ऐसी गारंटी का उल्लंघन किया जिसे उपयोगकर्ता स्वाभाविक मानते हैं: कि आप वह देख सकते हैं जो आपने अभी लिखा।

## संदर्भ और प्रभावी कारक

- **reads आमतौर पर writes से अधिक होते हैं**, अक्सर परिमाण के एक या दो क्रम से, इसलिए leader एक write bottleneck बनने से बहुत पहले एक read bottleneck बन जाता है।
- **latency दूरी का अनुसरण करती है।** client के क्षेत्र में एक replica दूसरे महाद्वीप पर एक leader से कहीं तेज़ उत्तर देती है।
- **प्रतिकृति asynchronous है या पिछड़ती है।** synchronous quorum प्रतिकृति के साथ भी, कुछ followers leader से पीछे रहते हैं, कभी भार के तहत या एक नेटवर्क अड़चन के दौरान सेकंडों तक।
- **अलग reads को अलग गारंटियाँ चाहिए।** एक product सूची कुछ सेकंड पुरानी हो सकती है। एक उपयोगकर्ता के अपने settings पेज को उसका अंतिम save दर्शाना होगा। एक भुगतान अधिकृत करने के लिए उपयोग किया खाता शेष वर्तमान होना चाहिए।
- **एकदिश व्यवहार मायने रखता है।** followers के बीच बदलता एक client डेटा को प्रकट होते और फिर ग़ायब होते देख सकता है अगर एक follower दूसरे से पीछे हो।
- **failover को फिर भी काम करना होगा।** reads परोसने वाले follower को यह भी जानना होगा कि वह कब बहुत पीछे गिर गया या leader से संपर्क खो दिया।

## समाधान

followers को read requests का उत्तर देने दें, और हर read से एक सुसंगतता आवश्यकता जोड़ें ताकि एक follower तय कर सके कि उसे उत्तर देने की अनुमति है या नहीं।

प्रतिभागी हैं:

- **Leader**: सभी writes स्वीकार करता है, हर एक को log में एक स्थान (एक index या timestamp) सौंपता है, और followers तक प्रतिकृति बनाता है।
- **Followers**: log को क्रम में लागू करते हैं और ट्रैक करते हैं कि उन्होंने कितना लागू किया, उनका लागू index, और उन्होंने हाल में leader से कब सुना।
- **Read router**: client पक्ष पर या एक proxy में, हर read के लिए एक replica चुनता है, आमतौर पर निकटतम स्वस्थ follower।
- **सुसंगतता token**: client अपने इतिहास के बारे में क्या जानता है, आमतौर पर उसके अंतिम write का log index या [वर्ज़न्ड वैल्यू](../वर्ज़न्ड-वैल्यू/)।
- **बासीपन नियम**: तय करता है कि एक follower एक read परोस सकता है या नहीं। आम नियम हैं:
  - **कोई भी follower (अंतिम सुसंगतता)।** तुरंत उत्तर दें। सूचियों, सिफ़ारिशों, और विश्लेषण के लिए ठीक।
  - **सीमित बासीपन।** केवल तब उत्तर दें जब follower leader से एक कॉन्फ़िगर किए अंतराल से अधिक पीछे न होना ज्ञात हो, heartbeats या घड़ी-आधारित timestamps उपयोग करते हुए।
  - **Read-your-writes।** केवल तब उत्तर दें जब follower का लागू index कम से कम client के token जितना हो; अन्यथा थोड़ी देर प्रतीक्षा करें या leader पर redirect करें।
  - **[Linearizable](https://en.wikipedia.org/wiki/Linearizability)।** leader पर जाएँ, या follower से उत्तर देने से पहले leader के वर्तमान commit index की पुष्टि करवाएँ (Raft का ReadIndex दृष्टिकोण)।

Read-your-writes Terry और सहयोगियों द्वारा परिभाषित session गारंटियों में से एक है, monotonic reads, writes follow reads, और monotonic writes के साथ। एक client को प्रति session एक follower से चिपकाना सस्ते में monotonic reads देता है; client द्वारा देखा सबसे ऊँचा index पास करना यह followers के पार भी देता है।

## संरचना

```mermaid
sequenceDiagram
    participant C as Client (Singapore)
    participant L as Leader (Virginia)
    participant F as Follower (Singapore)
    C->>L: update price of SKU-42
    L-->>C: ok, written at index 9001
    L->>F: replicate entries (in progress)
    C->>F: read SKU-42, min index 9001
    alt follower has applied 9001
        F-->>C: price as of 9001
    else follower behind
        F->>F: wait up to 50 ms for index 9001
        F-->>C: price, or redirect to leader
    end
```

client अपने write से log index याद रखता है और उसे अगले read के साथ भेजता है। पास का follower read सीधे परोसता है अगर उसने वह index लागू कर लिया है। अगर नहीं, तो वह प्रतिकृति के बराबर पहुँचने के लिए थोड़ी देर प्रतीक्षा करता है, और अगर वह विफल हो, तो client को leader से पढ़ने को कहता है। बिना token वाले reads, जैसे अनाम product browsing, सीधे follower से परोसे जाते हैं।

## उदाहरण

नीचे का client सुसंगतता स्तर से reads route करता है और read-your-writes के लिए एक session token ढोता है। followers हर response पर अपना लागू index उजागर करते हैं, इसलिए client monotonic reads भी बनाए रख सकता है।

```typescript
type ReadConsistency =
  | { level: "eventual" }
  | { level: "bounded"; maxStalenessMs: number }
  | { level: "read-your-writes" }
  | { level: "strong" };

interface ReplicaReadResponse<T> {
  value: T | undefined;
  appliedIndex: number;
  stalenessMs: number; // time since this replica last heard from the leader
}

interface Replica {
  id: string;
  isLeader: boolean;
  latencyMs: number;
  read<T>(key: string, minIndex: number, waitMs: number): Promise<ReplicaReadResponse<T> | "behind">;
  write(key: string, value: unknown): Promise<{ index: number }>;
}

export class CatalogClient {
  private sessionIndex = 0; // highest log index this session has written or observed

  constructor(private readonly replicas: Replica[]) {}

  private get leader(): Replica {
    const leader = this.replicas.find((r) => r.isLeader);
    if (!leader) throw new Error("no known leader");
    return leader;
  }

  private nearestFollower(): Replica | undefined {
    return this.replicas
      .filter((r) => !r.isLeader)
      .sort((a, b) => a.latencyMs - b.latencyMs)[0];
  }

  async write(key: string, value: unknown): Promise<void> {
    const { index } = await this.leader.write(key, value);
    this.sessionIndex = Math.max(this.sessionIndex, index);
  }

  async read<T>(key: string, consistency: ReadConsistency): Promise<T | undefined> {
    const follower = this.nearestFollower();
    if (consistency.level === "strong" || !follower) return this.readFrom<T>(this.leader, key, 0);

    // Eventual and bounded reads still respect monotonic reads within the session.
    const minIndex = this.sessionIndex;
    const waitMs = consistency.level === "read-your-writes" ? 50 : 0;
    const response = await follower.read<T>(key, minIndex, waitMs);

    if (response === "behind") return this.readFrom<T>(this.leader, key, minIndex);
    if (consistency.level === "bounded" && response.stalenessMs > consistency.maxStalenessMs) {
      return this.readFrom<T>(this.leader, key, minIndex);
    }
    this.sessionIndex = Math.max(this.sessionIndex, response.appliedIndex);
    return response.value;
  }

  private async readFrom<T>(replica: Replica, key: string, minIndex: number): Promise<T | undefined> {
    const response = await replica.read<T>(key, minIndex, 0);
    if (response === "behind") throw new Error(`replica ${replica.id} cannot serve index ${minIndex}`);
    this.sessionIndex = Math.max(this.sessionIndex, response.appliedIndex);
    return response.value;
  }
}
```

व्यापारी dashboard और सार्वजनिक storefront अलग गारंटियों के साथ एक ही client उपयोग करते हैं।

```typescript
interface Product { sku: string; name: string; priceCents: number }
declare const replicas: Replica[];

const merchantSession = new CatalogClient(replicas);
await merchantSession.write("product:SKU-42", { sku: "SKU-42", name: "Trail Shoe", priceCents: 12_900 });
const updated = await merchantSession.read<Product>("product:SKU-42", { level: "read-your-writes" });
console.log(`merchant sees ${updated?.priceCents}`); // always 12900

const storefront = new CatalogClient(replicas);
const listing = await storefront.read<Product>("product:SKU-42", { level: "bounded", maxStalenessMs: 5_000 });
console.log(`shopper sees ${listing?.priceCents}`); // at most five seconds old
```

follower पर, `read` `minIndex` की अपने लागू index से तुलना करता है। अगर वह पीछे है, तो वह log लागू होने के लिए `waitMs` तक प्रतीक्षा करता है (index से key की एक छोटी [रिक्वेस्ट वेटिंग लिस्ट](../रिक्वेस्ट-वेटिंग-लिस्ट/) अच्छी तरह काम करती है) और प्रतीक्षा समाप्त होने पर `"behind"` लौटाता है। एक वास्तविक सर्विस में, session index एक cookie या एक response header में यात्रा करेगा ताकि वह requests और सर्वर instances के पार बचे।

## कब उपयोग करें

- reads writes से बहुत अधिक हैं और leader read bottleneck है।
- clients क्षेत्रों में फैले हैं और एक follower उनमें से कई के पास बैठा है।
- कई reads कुछ सेकंड पुराना डेटा सह सकते हैं: catalogs, feeds, खोज परिणाम, dashboards, रिपोर्टें।
- आप उन reads को पहचान सकते हैं जिन्हें ताज़ा डेटा चाहिए और उन्हें एक मज़बूत नियम दे सकते हैं (read-your-writes या leader reads)।
- आप चाहते हैं कि followers एक संक्षिप्त leader election के दौरान reads परोसते रहें, एक outage के बजाय बासीपन स्वीकार करते हुए।

## कब उपयोग न करें

- reads को linearizable होना चाहिए, जैसे एक भुगतान अधिकृत करने से पहले शेष जाँचना या एक lock प्राप्त करना, और आपके पास कोई ReadIndex या lease तंत्र नहीं। leader से पढ़ें।
- reads की तुलना में write मात्रा ऊँची है, इसलिए followers शायद ही कभी वर्तमान होते हैं और अधिकांश reads वैसे भी redirect होते हैं।
- application एक session token नहीं ढो सकता, फिर भी उपयोगकर्ता अपने बदलाव तुरंत देखने की अपेक्षा करते हैं।
- आपको reads के लिए एक अलग डेटा आकार चाहिए, केवल अधिक कॉपियाँ नहीं। उसके लिए एक अलग read model के साथ [कमांड क्वेरी रिस्पॉन्सिबिलिटी सेग्रीगेशन](../कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन/) या एक [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/) चाहिए।
- गर्म, शायद ही बदलने वाली keys का एक छोटा समूह leader पर अधिभार डालता है। उसके सामने एक [कैश-असाइड](../कैश-असाइड/) cache कम तंत्र के साथ भार कम कर सकता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| सभी replicas में read भार फैलाता है | reads बासी डेटा लौटा सकते हैं |
| एक follower के पास clients के लिए कम latency | read-your-writes और monotonic reads को tokens या session चिपचिपाहट चाहिए |
| एक leader election के दौरान reads जारी रह सकते हैं | बासीपन सीमाएँ heartbeats या घड़ी सटीकता पर निर्भर हैं |
| टिकाऊपन के लिए वैसे भी मौजूद replicas का उपयोग करता है | पिछड़ने पर leader तक redirects latency उछाल जोड़ते हैं |
| सुसंगतता स्तर का प्रति-request चुनाव | application डेवलपरों को सुसंगतता स्तर समझने और सही चुनने होंगे |

केंद्रीय तनाव ताज़गी बनाम लागत है। “अंतिम” से मज़बूत हर गारंटी के लिए follower को leader की प्रगति के बारे में कुछ जानना होगा, प्रतीक्षा करके, जाँचकर, या घड़ियों पर भरोसा करके, और उनमें से हर एक latency ख़र्च करता है या धारणाएँ जोड़ता है। सस्ते पथ को केवल उन reads के लिए डिफ़ॉल्ट बनाएँ जो वास्तव में बासीपन सहते हैं, और मज़बूत स्तरों को माँगना आसान बनाएँ। प्रतिकृति पिछड़न की निगरानी करें, क्योंकि एक पिछड़ता follower चुपचाप सीमित-बासीपन reads को leader reads में बदल देता है और भार को वहीं वापस ले जाता है जहाँ से वह शुरू हुआ।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **Follower Reads बनाम Primary-Replica Replication।** [प्राइमरी-रेप्लिका रेप्लिकेशन](../प्राइमरी-रेप्लिका-रेप्लिकेशन/) वर्णन करता है कि डेटा कैसे कॉपी होता है। Follower Reads उन कॉपियों से reads परोसने का निर्णय और वे सुसंगतता नियम हैं जो इसे सुरक्षित बनाते हैं।
- **प्राप्त index नहीं, लागू index ट्रैक करें।** एक follower को tokens की तुलना उस index से करनी चाहिए जिसे उसने अपनी स्टेट पर लागू किया है, केवल अपने log में लिखे से नहीं। quorum सिस्टम के साथ, उसे केवल [हाई-वॉटर मार्क](../हाई-वॉटर-मार्क/) पर या नीचे की प्रविष्टियाँ भी उजागर करनी चाहिए, ताकि एक read कभी ऐसा डेटा न लौटाए जो अभी भी roll back हो सकता है।
- **घड़ियों के साथ सीमित बासीपन।** CockroachDB और Spanner अतीत में थोड़े पहले के एक timestamp पर reads परोसते हैं जो followers के पास होने की गारंटी है, closed timestamps या safe time उपयोग करते हुए। [हाइब्रिड लॉजिकल क्लॉक](../हाइब्रिड-लॉजिकल-क्लॉक/) timestamps इसे atomic घड़ियों के बिना व्यावहारिक बनाते हैं।
- **followers से linearizable reads।** Raft में, एक follower leader से उसका commit index (ReadIndex) माँग सकता है, उस तक लागू करने की प्रतीक्षा कर सकता है, और फिर उत्तर दे सकता है। एक [लीज़](../लीज़/) रखने वाला leader बिना round trip के स्थानीय रूप से reads का उत्तर दे सकता है।
- **वर्ज़न tokens।** अगर मान वर्ज़न ढोते हैं, जैसे [वर्ज़न्ड वैल्यू](../वर्ज़न्ड-वैल्यू/) में, तो client अपना अंतिम देखा वर्ज़न पास कर सकता है और follower उस वर्ज़न या नए पर एक read परोस सकता है।
- **टेस्टिंग।** एक follower तक प्रतिकृति रोककर पिछड़न का अनुकरण करें। assert करें कि read-your-writes reads या तो प्रतीक्षा करते हैं, redirect करते हैं, या नया मान लौटाते हैं, और कभी पुराना नहीं लौटाते।

## ज्ञात उपयोग

- पोस्टग्रेएसक्यूएल hot standby सर्वर primary का WAL लागू करते हुए read-only queries का उत्तर देते हैं।
- मोंगोडीबी read preferences (`primary`, `primaryPreferred`, `secondary`, `secondaryPreferred`, `nearest`) reads को secondaries पर route करती हैं, सीमित बासीपन के लिए `maxStalenessSeconds` के साथ।
- कॉकरोचडीबी follower reads `AS OF SYSTEM TIME` उपयोग करते हुए निकटतम replica से थोड़े बासी reads परोसते हैं।
- अपाचे काफ़्का, संस्करण 2.4 से, consumers को निकटतम replica से fetch करने देता है (KIP-392)।
- अपाचे ज़ूकीपर उस सर्वर से reads परोसता है जिससे एक client जुड़ा है, और नवीनतम डेटा चाहने वाले clients के लिए `sync` देता है।
- अमेज़न RDS read replicas और अमेज़न Aurora replicas asynchronous रूप से अपडेट होने वाली कॉपियों से read ट्रैफ़िक परोसती हैं।

## संबंधित पैटर्न

- [लीडर और फ़ॉलोअर](../लीडर-और-फ़ॉलोअर/): वह प्रतिकृति व्यवस्था जिस पर follower reads बनते हैं।
- [प्राइमरी-रेप्लिका रेप्लिकेशन](../प्राइमरी-रेप्लिका-रेप्लिकेशन/): कॉपी करने का तंत्र; यह पैटर्न कॉपियों से पढ़ने के बारे में है।
- [हाई-वॉटर मार्क](../हाई-वॉटर-मार्क/): सीमित करता है कि एक follower पाठकों को क्या उजागर कर सकता है।
- [वर्ज़न्ड वैल्यू](../वर्ज़न्ड-वैल्यू/): clients को पढ़ने के लिए एक वर्ज़न देता है जिस पर या बाद में।
- [हाइब्रिड लॉजिकल क्लॉक](../हाइब्रिड-लॉजिकल-क्लॉक/): timestamp-आधारित सीमित-बासीपन reads सक्षम करता है।
- [लीज़](../लीज़/): एक leader को quorum round trip के बिना linearizable reads परोसने देता है।
- [कोरम](../कोरम/): quorum reads विकल्प हैं जब किसी एक follower पर वर्तमान होने का भरोसा नहीं किया जा सकता।
- [कमांड क्वेरी रिस्पॉन्सिबिलिटी सेग्रीगेशन](../कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन/): replicas से पढ़ने के बजाय read models को पूरी तरह अलग करता है।

## संदर्भ और आगे पढ़ने के लिए

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023। <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, “Follower Reads”, martinfowler.com। <https://martinfowler.com/articles/patterns-of-distributed-systems/follower-reads.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, अध्याय 5, “Replication”। <https://dataintensive.net/>
- Douglas B. Terry, Alan J. Demers, Karin Petersen, Mike J. Spreitzer, Marvin M. Theimer, और Brent B. Welch, “Session Guarantees for Weakly Consistent Replicated Data”, Parallel and Distributed Information Systems (PDIS), 1994।
- Diego Ongaro और John Ousterhout, “In Search of an Understandable Consensus Algorithm”, USENIX Annual Technical Conference, 2014। <https://raft.github.io/raft.pdf>
- MongoDB दस्तावेज़ीकरण, “Read Preference”। <https://www.mongodb.com/docs/manual/core/read-preference/>
- CockroachDB दस्तावेज़ीकरण, “Follower Reads”। <https://www.cockroachlabs.com/docs/stable/follower-reads>
- PostgreSQL दस्तावेज़ीकरण, “Hot Standby”। <https://www.postgresql.org/docs/current/hot-standby.html>
- Wikipedia, “Eventual consistency”। <https://en.wikipedia.org/wiki/Eventual_consistency>
