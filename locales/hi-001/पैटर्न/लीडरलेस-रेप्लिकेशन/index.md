---
title: लीडरलेस रेप्लिकेशन
slug: लीडरलेस-रेप्लिकेशन
category: distributed-systems
kind: pattern
summary: clients को बिना leader के, कई replicas पर सीधे लिखने और उनसे पढ़ने दें, और कॉपियों को अभिसरित रखने के लिए अतिव्याप्त quorums और मरम्मत उपयोग करें।
aliases:
  - लीडरलेस प्रतिकृति
  - नेतृत्वहीन प्रतिकृति
  - Leaderless Replication
  - Dynamo-Style Replication
  - Quorum Replication
tags:
  - replication
  - databases
  - high-availability
  - eventual-consistency
  - quorum
related:
  - कोरम
  - वर्ज़न-वेक्टर
  - गॉसिप-प्रसार
  - कंसिस्टेंट-हैशिंग
  - प्राइमरी-रेप्लिका-रेप्लिकेशन
  - मल्टी-लीडर-रेप्लिकेशन
  - कॉन्फ़्लिक्ट-फ़्री-रेप्लिकेटेड-डेटा-टाइप
  - हार्टबीट
---
# लीडरलेस रेप्लिकेशन

## सारांश

leaderless प्रतिकृति में हर replica reads और writes स्वीकार करती है। एक client, या उसकी ओर से कार्य करने वाला एक समन्वयक node, हर write को एक key की सभी N replicas को भेजता है और उनमें से W की स्वीकृति की प्रतीक्षा करता है; यह हर read को replicas को भेजता है और R उत्तरों की प्रतीक्षा करता है। जब W + R > N, तो हर read नवीनतम सफल write से अतिव्याप्त होता है, और पृष्ठभूमि मरम्मत पिछड़ी replicas को अद्यतन लाती है।

## अन्य नाम

डायनमो-शैली प्रतिकृति (Dynamo-style replication), Amazon के 2007 के Dynamo पेपर के बाद, और कोरम प्रतिकृति (quorum replication)।

## उद्देश्य

अलग nodes के बंद या धीमे होने पर reads और writes के लिए उपलब्ध रहें, एक ऐसे leader के बिना जिसकी विफलता को पहचान और failover चाहिए, और हर ऑपरेशन को चुनने दें कि वह कितनी सुसंगतता का भुगतान करता है।

## समस्या

एक online retailer हर ग्राहक का shopping cart एक प्रतिकृत भंडार में रखता है। carts लगातार लिखे जाते हैं, और एक sale के दौरान “cart में जोड़ो” स्वीकार न कर सकने वाला cart असली पैसा खोता है। [प्राइमरी-रेप्लिका रेप्लिकेशन](../प्राइमरी-रेप्लिका-रेप्लिकेशन/) के साथ, हर cart write प्रति partition एक primary से गुज़रता है। जब उस primary का host मरता है, तो उसके carts पर writes तब तक विफल होते हैं जब तक विफलता पहचान नोटिस न करे (कई सेकंड) और एक replica पदोन्नत न हो। एक peak के दौरान, हज़ारों carts पर कुछ सेकंड के विफल writes बहुत सारे छोड़े गए checkouts हैं। और एक primary जो केवल धीमा है, एक लंबे garbage collection विराम या एक शोरगुल वाले पड़ोसी के कारण, एक मृत से बदतर है: यह failover ट्रिगर करने लायक़ धीमा नहीं, फिर भी हर request को चोट पहुँचाने लायक़ धीमा है।

retailer जो चाहता है वह एक भंडार है जहाँ कोई अकेला node मायने नहीं रखता, जहाँ एक write तब तक सफल होता है जब तक पर्याप्त replicas पहुँच योग्य हों, और जहाँ एक धीमी replica बस मतों से हार जाती है।

## संदर्भ और प्रभावी कारक

- **सख़्त सुसंगतता से ऊपर उपलब्धता।** बिज़नेस एक ऐसे write को स्वीकार करना पसंद करता है जिसे मिलान की ज़रूरत हो सकती है, उसे अस्वीकार करने के बजाय।
- **विफलता पहचान धीमी और त्रुटि-प्रवण है।** leader failover उन timeouts पर टिका है जो या तो बहुत उत्सुक हैं (झूठे failovers) या बहुत आलसी (लंबे outages)।
- **Tail latency।** N में से सबसे तेज़ W की प्रतीक्षा एक धीमे node को छिपाती है; एक विशिष्ट leader की प्रतीक्षा आपको उसके सबसे बुरे क्षणों के प्रति उजागर करती है।
- **समवर्ती writes।** बिना एक अकेले क्रमकर्ता के, दो clients एक ही key को समवर्ती रूप से लिख सकते हैं, और सिस्टम को नोटिस और मिलान करना होगा।
- **बासी replicas।** एक node जो बंद था writes छोड़ गया, और उसे reads रोके बिना बराबर पहुँचना होगा।
- **समायोज्य ज़रूरतें।** कुछ ऑपरेशन तेज़ और ढीला चाहते हैं; दूसरे मज़बूत गारंटियाँ चाहते हैं। एक निश्चित स्तर शायद ही सबके लिए उपयुक्त है।

## समाधान

हर key को N replicas को सौंपें, आमतौर पर एक ring के चारों ओर [कंसिस्टेंट हैशिंग](../कंसिस्टेंट-हैशिंग/) से। कोई भी node एक request का समन्वय कर सकता है। एक write के लिए, समन्वयक वर्ज़न metadata से टैग किया नया मान सभी N replicas को भेजता है और W के स्वीकृत करते ही सफलता रिपोर्ट करता है। एक read के लिए, वह replicas से पूछता है और R के उत्तर देते ही लौटता है, उनमें से नवीनतम वर्ज़न चुनते हुए। जब W + R > N, तो अंतिम write स्वीकृत करने वाले nodes का समूह और read का उत्तर देने वाला समूह कम से कम एक node साझा करना ज़रूरी है, जो केंद्रीय [quorum](https://en.wikipedia.org/wiki/Quorum_(distributed_computing)) तर्क है। एक आम चुनाव N = 3, W = 2, R = 2 है।

तीन तंत्र replicas को अभिसरित रखते हैं:

- **Read repair।** जब एक read देखता है कि कुछ replicas ने एक पुराना वर्ज़न लौटाया, तो समन्वयक नवीनतम वर्ज़न उन पर वापस लिखता है।
- **Anti-entropy।** एक पृष्ठभूमि प्रक्रिया replicas की तुलना करती है, अक्सर [Merkle trees](https://en.wikipedia.org/wiki/Merkle_tree) के साथ ताकि केवल भिन्न श्रेणियों का आदान-प्रदान हो, और लापता डेटा कॉपी करती है।
- **Hinted handoff।** जब एक लक्ष्य replica बंद है, तो दूसरा node उसकी ओर से एक “hint” के साथ write स्वीकार करता है और लक्ष्य के लौटने पर उसे अग्रेषित करता है। एक “sloppy quorum” (उन स्थानापन्न nodes को W में गिनना) के साथ जोड़कर, यह विफलताओं के दौरान writes उपलब्ध रखता है, W + R > N अतिव्यापन गारंटी की लागत पर।

समवर्ती writes प्रति-key कार्य-कारण metadata से पहचाने जाते हैं, आमतौर पर एक [वर्ज़न वेक्टर](../वर्ज़न-वेक्टर/)। जब दो वर्ज़न समवर्ती हों, तो भंडार या तो client के विलय करने के लिए दोनों को siblings के रूप में रखता है, या timestamp से एक चुनता है (अंतिम लेखक जीतता है), या एक [कॉन्फ़्लिक्ट-फ़्री रेप्लिकेटेड डेटा टाइप](../कॉन्फ़्लिक्ट-फ़्री-रेप्लिकेटेड-डेटा-टाइप/) उपयोग करके उन्हें स्वचालित रूप से विलय करता है।

प्रतिभागी हैं:

- **Replicas**: हर key के लिए ज़िम्मेदार N nodes; सभी reads और writes स्वीकार करती हैं।
- **समन्वयक**: वह node या client library जो एक request फैलाती है और responses गिनती है।
- **Quorum पैरामीटर**: N, W, और R, संभवतः प्रति request चुने।
- **वर्ज़न metadata**: हर मान से जुड़े version vectors या timestamps।
- **मरम्मत प्रक्रियाएँ**: read repair, anti-entropy, और hinted handoff।
- **सदस्यता**: कौन से nodes मौजूद और जीवित हैं, अक्सर [गॉसिप प्रसार](../गॉसिप-प्रसार/) और [हार्टबीट](../हार्टबीट/) से फैलाया।

## संरचना

```mermaid
sequenceDiagram
    participant C as Coordinator
    participant A as Replica A
    participant B as Replica B
    participant D as Replica C
    C->>A: write cart v7
    C->>B: write cart v7
    C-xD: write cart v7 (node down)
    A-->>C: ack
    B-->>C: ack
    Note over C: W=2 reached, success
    C->>B: read cart
    C->>D: read cart
    B-->>C: v7
    D-->>C: v6 (stale)
    Note over C: R=2 reached, return v7
    C->>D: read repair: v7
```

N = 3 और W = 2 के साथ, write तब सफल होता है जब replica C बंद है। बाद में, C वापस है लेकिन बासी। R = 2 वाला एक read संयोग से B और C तक पहुँचता है। क्योंकि write quorum और read quorum अतिव्याप्त हैं (B), समन्वयक v7 देखता है, उसे लौटाता है, और रास्ते में C की मरम्मत करता है।

## उदाहरण

यह TypeScript समन्वयक read repair के साथ quorum writes और reads लागू करता है। हर मान एक version vector ढोता है ताकि समवर्ती writes चुपचाप एक-दूसरे को ओवरराइट करने के बजाय siblings बनें। नेटवर्क कॉल एक छोटे `ReplicaClient` interface से गुज़रती हैं।

```typescript
type VersionVector = Record<string, number>;

interface Versioned<T> { value: T; vector: VersionVector }

interface ReplicaClient {
  readonly nodeId: string;
  put<T>(key: string, item: Versioned<T>, signal: AbortSignal): Promise<void>;
  get<T>(key: string, signal: AbortSignal): Promise<Versioned<T>[]>; // siblings, possibly empty
}

export class QuorumNotReachedError extends Error {
  constructor(op: string, needed: number, got: number) {
    super(`${op} quorum not reached: needed ${needed}, got ${got}`);
  }
}

function dominates(a: VersionVector, b: VersionVector): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  let strictlyGreater = false;
  for (const k of keys) {
    if ((a[k] ?? 0) < (b[k] ?? 0)) return false;
    if ((a[k] ?? 0) > (b[k] ?? 0)) strictlyGreater = true;
  }
  return strictlyGreater;
}

function sameVector(a: VersionVector, b: VersionVector): boolean {
  return !dominates(a, b) && !dominates(b, a) &&
    Object.keys({ ...a, ...b }).every((k) => (a[k] ?? 0) === (b[k] ?? 0));
}

/** Keep only versions not dominated by another; concurrent versions survive as siblings. */
function reconcile<T>(versions: Versioned<T>[]): Versioned<T>[] {
  const survivors: Versioned<T>[] = [];
  for (const v of versions) {
    if (versions.some((o) => dominates(o.vector, v.vector))) continue;
    if (survivors.some((s) => sameVector(s.vector, v.vector))) continue;
    survivors.push(v);
  }
  return survivors;
}

/** Resolves once `needed` promises fulfill; rejects with the failure count once that becomes impossible. */
function firstN<T>(promises: Promise<T>[], needed: number): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const results: T[] = [];
    let failures = 0;
    for (const p of promises) {
      p.then(
        (r) => { results.push(r); if (results.length === needed) resolve([...results]); },
        () => { failures++; if (promises.length - failures < needed) reject(failures); },
      );
    }
  });
}

export class QuorumCoordinator {
  constructor(
    private readonly preferenceList: (key: string) => ReplicaClient[], // N replicas for this key
    private readonly w: number,
    private readonly r: number,
    private readonly timeoutMs = 500,
  ) {}

  async write<T>(key: string, item: Versioned<T>): Promise<void> {
    const replicas = this.preferenceList(key);
    const signal = AbortSignal.timeout(this.timeoutMs);
    await firstN(replicas.map((rep) => rep.put(key, item, signal)), this.w).catch((failures: number) => {
      throw new QuorumNotReachedError("write", this.w, replicas.length - failures);
    });
  }

  async read<T>(key: string): Promise<Versioned<T>[]> {
    const replicas = this.preferenceList(key);
    const signal = AbortSignal.timeout(this.timeoutMs);
    const responses = await firstN(
      replicas.map(async (rep) => ({ rep, versions: await rep.get<T>(key, signal) })),
      this.r,
    ).catch((failures: number) => {
      throw new QuorumNotReachedError("read", this.r, replicas.length - failures);
    });

    const latest = reconcile(responses.flatMap((resp) => resp.versions));

    // Read repair: push the reconciled versions to any responder that lacked one of them.
    for (const { rep, versions } of responses) {
      const missing = latest.filter((l) => !versions.some((v) => sameVector(v.vector, l.vector)));
      for (const m of missing) void rep.put(key, m, AbortSignal.timeout(this.timeoutMs)).catch(() => {});
    }
    return latest;
  }
}
```

इसे shopping carts के लिए उपयोग करना, जहाँ siblings items का संघ लेकर विलय होते हैं, वही रणनीति जो Dynamo पेपर Amazon के cart के लिए वर्णित करता है:

```typescript
interface Cart { items: Record<string, number> } // sku -> quantity

declare const ring: { replicasFor(key: string): ReplicaClient[] };
const carts = new QuorumCoordinator((key) => ring.replicasFor(key), 2, 2);

function mergeCarts(siblings: Versioned<Cart>[], writer: string): Versioned<Cart> {
  const items: Record<string, number> = {};
  const vector: VersionVector = {};
  for (const s of siblings) {
    for (const [sku, qty] of Object.entries(s.value.items)) items[sku] = Math.max(items[sku] ?? 0, qty);
    for (const [node, n] of Object.entries(s.vector)) vector[node] = Math.max(vector[node] ?? 0, n);
  }
  vector[writer] = (vector[writer] ?? 0) + 1;
  return { value: { items }, vector };
}

async function addToCart(customerId: string, sku: string, qty: number, writer: string) {
  const key = `cart:${customerId}`;
  const siblings = await carts.read<Cart>(key);
  const merged = mergeCarts(siblings.length ? siblings : [{ value: { items: {} }, vector: {} }], writer);
  merged.value.items[sku] = (merged.value.items[sku] ?? 0) + qty;
  await carts.write(key, merged);
}
```

संघ विलय में एक ज्ञात दोष है जिसे Dynamo लेखकों ने स्वीकार किया: एक पक्ष पर हटाया और दूसरे पर रखा item फिर प्रकट हो सकता है। एक cart के लिए, यह एक जोड़े item को खोने से बेहतर विफलता है। अगर हटाना मायने रखता है, तो [कॉन्फ़्लिक्ट-फ़्री रेप्लिकेटेड डेटा टाइप](../कॉन्फ़्लिक्ट-फ़्री-रेप्लिकेटेड-डेटा-टाइप/) परिवार से एक observed-remove set उपयोग करें।

## कब उपयोग करें

- ऊँची write उपलब्धता बिल्कुल नवीनतम मान पढ़ने से अधिक मायने रखती है, जैसे carts, session भंडार, sensor डेटा, और activity feeds में।
- आप बिना किसी failover चरण के node विफलताओं और धीमे nodes को सहना चाहते हैं।
- tail latency मायने रखती है, और सबसे तेज़ W या R replicas से उत्तर देना मदद करता है।
- आपको प्रति ऑपरेशन सुसंगतता समायोजित करनी है, उदाहरण के लिए telemetry के लिए W = 1 और कॉन्फ़िगरेशन के लिए W = N।
- आपके मानों के विलय अर्थ हैं, या अंतिम लेखक जीतता है उनके लिए वास्तव में स्वीकार्य है।

## कब उपयोग न करें

- आपको [linearizability](https://en.wikipedia.org/wiki/Linearizability), अद्वितीयता constraints, या keys के पार ट्रांज़ैक्शन चाहिए। सख़्त quorums के साथ भी, किनारे के मामले (समवर्ती writes, आंशिक रूप से विफल writes, sloppy quorums) उन गारंटियों को तोड़ते हैं। सहमति या एक अकेला leader उपयोग करें।
- आपकी टीम application कोड में siblings और विलय नहीं संभाल सकती, और अंतिम लेखक जीतता है महत्वपूर्ण writes खोएगा।
- डेटा replicas वाले एक primary पर आराम से फ़िट होता है और failover समय स्वीकार्य हैं; [प्राइमरी-रेप्लिका रेप्लिकेशन](../प्राइमरी-रेप्लिका-रेप्लिकेशन/) सरल है।
- read-modify-write अनुक्रम, जैसे शेष अपडेट, atomic होने चाहिए। quorums समवर्ती clients के बीच कोई अलगाव नहीं देते।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कोई leader नहीं, कोई failover नहीं, कोई चुनाव नहीं | कमज़ोर सुसंगतता; किनारे के मामलों में quorums के साथ भी बासी reads संभव |
| N - W तक replicas बंद रहते writes उपलब्ध रहते हैं | समवर्ती writes विवाद पैदा करते हैं जिन्हें application को हल करना होगा |
| धीमी replicas मतों से हारती हैं, tail latency सुधारते हुए | हर request N nodes तक फैलता है, नेटवर्क ट्रैफ़िक गुणा करते हुए |
| W और R से प्रति request समायोज्य सुसंगतता | मरम्मत प्रक्रियाएँ (read repair, anti-entropy, hints) परिचालन भार जोड़ती हैं |
| consistent hashing के साथ क्षैतिज रूप से बढ़ता है | शुद्धता के बारे में तर्क एक क्रमित log की तुलना में कठिन है |

केंद्रीय तनाव यह है कि वही स्वतंत्रता जो leader हटाती है writes का अकेला क्रम भी हटाती है। एक leader आपको एक इतिहास मुफ़्त देता है; उसके बिना आपको कई आंशिक इतिहास मिलते हैं जिन्हें विलय करना होगा। quorum अतिव्यापन अंतराल संकरा करता है, इसलिए अधिकांश reads नवीनतम write देखते हैं, लेकिन यह आपको ट्रांज़ैक्शन या linearizability नहीं देता। leaderless प्रतिकृति तब फलदायी है जब आपका डेटा समझदारी से विलय हो सकता है और आपका बिज़नेस “हमेशा लिखने योग्य” को “हमेशा वर्तमान” से अधिक महत्व देता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **W + R > N आवश्यक है, पर्याप्त नहीं।** sloppy quorums, W से कम nodes पर सफल लेकिन roll back न हुए writes, और समवर्ती writes फिर भी बासी या आश्चर्यजनक reads पैदा कर सकते हैं।
- **wall-clock अंतिम लेखक जीतता है तब तक उपयोग न करें जब तक writes खोना स्वीकार्य न हो।** घड़ी विचलन चुपचाप समवर्ती अपडेट त्यागता है। Cassandra प्रति-cell timestamps उपयोग करता है; जानें कि आपके डेटा के लिए इसका क्या अर्थ है।
- **deletes को tombstones चाहिए**, इतनी देर रखे कि हर replica उन्हें देखे; अन्यथा anti-entropy हटाए डेटा को फिर से जीवित करता है।
- **version vectors सीमित करें।** replica से key किए vectors उपयोग करें (client से नहीं) वरना vectors असीमित बढ़ते हैं।
- **मरम्मत पर नज़र रखें।** hinted handoff backlogs और anti-entropy प्रगति की निगरानी करें; कभी मरम्मत न होने वाली replica और दूर भटकती है।
- **दोष injection से टेस्ट करें।** writes के दौरान nodes मारें, नेटवर्क विभाजित करें, और जाँचें कि reads अभिसरित होते हैं।

## ज्ञात उपयोग

- अमेज़न का आंतरिक Dynamo key-value भंडार, 2007 के SOSP पेपर में वर्णित।
- अपाचे कैसेंड्रा, ONE, QUORUM, और ALL जैसे समायोज्य सुसंगतता स्तरों के साथ।
- रियाक, जो siblings रखता था और CRDT डेटा टाइप देता था।
- सिला-डीबी, जो Cassandra के प्रतिकृति model का अनुसरण करता है।
- प्रोजेक्ट वोल्डेमॉर्ट, LinkedIn का Dynamo-प्रेरित भंडार।

## संबंधित पैटर्न

- [कोरम](../कोरम/): वे बहुमत और अतिव्यापन नियम जो W और R का आधार हैं।
- [वर्ज़न वेक्टर](../वर्ज़न-वेक्टर/): एक ही key पर समवर्ती writes का पता लगाता है।
- [कंसिस्टेंट हैशिंग](../कंसिस्टेंट-हैशिंग/): हर key को उसकी N replicas को सौंपता है।
- [गॉसिप प्रसार](../गॉसिप-प्रसार/): एक केंद्रीय समन्वयक के बिना सदस्यता और विफलता जानकारी फैलाता है।
- [हार्टबीट](../हार्टबीट/): hinted handoff निर्णयों के लिए nodes को बताता है कि कौन से साथी जीवित हैं।
- [प्राइमरी-रेप्लिका रेप्लिकेशन](../प्राइमरी-रेप्लिका-रेप्लिकेशन/): एक leader writes क्रमबद्ध करता है; सरल और मज़बूत, कम उपलब्ध।
- [मल्टी-लीडर रेप्लिकेशन](../मल्टी-लीडर-रेप्लिकेशन/): कुछ leaders writes स्वीकार करते हैं और मिलान करते हैं; समान विवाद प्रबंधन, अलग topology।
- [कॉन्फ़्लिक्ट-फ़्री रेप्लिकेटेड डेटा टाइप](../कॉन्फ़्लिक्ट-फ़्री-रेप्लिकेटेड-डेटा-टाइप/): ऐसे मान जो siblings को स्वचालित और सही ढंग से विलय करते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Giuseppe DeCandia, Deniz Hastorun, Madan Jampani, Gunavardhan Kakulapati, Avinash Lakshman, Alex Pilchin, Swaminathan Sivasubramanian, Peter Vosshall, और Werner Vogels, “Dynamo: Amazon's Highly Available Key-value Store”, Proceedings of the 21st ACM Symposium on Operating Systems Principles (SOSP), 2007। <https://doi.org/10.1145/1294261.1294281>
- Werner Vogels, “Amazon's Dynamo”, All Things Distributed, 2007। <https://www.allthingsdistributed.com/2007/10/amazons_dynamo.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, अध्याय 5, “Replication”, खंड “Leaderless Replication”। <https://dataintensive.net/>
- Avinash Lakshman और Prashant Malik, “Cassandra: A Decentralized Structured Storage System”, ACM SIGOPS Operating Systems Review 44(2), 2010। <https://doi.org/10.1145/1773912.1773922>
- Apache Cassandra, “Dynamo”, Cassandra आर्किटेक्चर दस्तावेज़ीकरण। <https://cassandra.apache.org/doc/latest/cassandra/architecture/dynamo.html>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023; “Quorum” पैटर्न martinfowler.com पर online है। <https://martinfowler.com/articles/patterns-of-distributed-systems/quorum.html>
- Peter Bailis और Ali Ghodsi, “Eventual Consistency Today: Limitations, Extensions, and Beyond”, ACM Queue 11(3), 2013।
- Wikipedia, “Dynamo (storage system)”। <https://en.wikipedia.org/wiki/Dynamo_(storage_system)>
- Wikipedia, “Eventual consistency”। <https://en.wikipedia.org/wiki/Eventual_consistency>
