---
title: प्राइमरी-रेप्लिका रेप्लिकेशन
slug: प्राइमरी-रेप्लिका-रेप्लिकेशन
category: distributed-systems
kind: pattern
summary: हर write एक primary node पर भेजें, जो अपने बदलाव read-only replicas तक stream करता है जो reads परोसती हैं और failover के लिए तैयार रहती हैं।
aliases:
  - प्राइमरी-रेप्लिका प्रतिकृति
  - प्राथमिक-प्रतिकृति
  - Primary-Replica Replication
  - Leader-Based Replication
  - Master-Slave Replication
  - Active-Passive Replication
  - Single-Leader Replication
tags:
  - replication
  - databases
  - high-availability
  - read-scaling
related:
  - लीडर-और-फ़ॉलोअर
  - लीडर-चुनाव
  - फ़ॉलोअर-रीड
  - राइट-अहेड-लॉग
  - रेप्लिकेटेड-लॉग
  - मल्टी-लीडर-रेप्लिकेशन
  - लीडरलेस-रेप्लिकेशन
  - फ़ेंसिंग-टोकन
---
# प्राइमरी-रेप्लिका रेप्लिकेशन

## सारांश

एक node, primary, सभी writes स्वीकार करता है और उन्हें एक क्रमित बदलाव log में रिकॉर्ड करता है। replicas उस log को कॉपी करती हैं और उसी क्रम में लागू करती हैं, इसलिए वे थोड़ी देर बाद वही डेटा रखती हैं। clients primary पर लिखते हैं और किसी भी replica से पढ़ सकते हैं, और जब primary मरता है तो एक replica को उसकी जगह लेने के लिए पदोन्नत किया जाता है।

## अन्य नाम

नेता-आधारित प्रतिकृति (leader-based replication), एकल-नेता प्रतिकृति (single-leader replication), सक्रिय-निष्क्रिय प्रतिकृति (active-passive replication), और (पुराने दस्तावेज़ीकरण में) master-slave प्रतिकृति। Kleppmann की *Designing Data-Intensive Applications* “leader” और “follower” उपयोग करती है; अधिकांश डेटाबेस उत्पाद अब “primary” और “replica” या “standby” कहते हैं।

## उद्देश्य

एक डेटासेट की कई कॉपियों को writes के एक अकेले, स्पष्ट क्रम के साथ क़दम में रखें, ताकि आप reads बढ़ा सकें, एक मशीन की हानि से बच सकें, और डेटा को पाठकों के पास रख सकें, कभी विरोधी writes हल किए बिना।

## समस्या

एक PostgreSQL सर्वर पर चलने वाली एक online किताबों की दुकान की कल्पना करें। catalog पेज, खोज, और ऑर्डर इतिहास सभी उससे पढ़ते हैं, और checkout उसमें लिखता है। जैसे-जैसे बिज़नेस बढ़ता है दो चीज़ें ग़लत होती हैं।

पहली, reads सर्वर को डुबो देते हैं। पचानवे प्रतिशत queries reads हैं, और एक sale के दौरान CPU 100 प्रतिशत पर बैठता है जबकि checkout writes catalog lookups के पीछे कतार में लगते हैं। आप एक बड़ी मशीन ख़रीद सकते हैं, लेकिन एक छत है, और उसके पास क़ीमत वक्र तेज़ हो जाता है।

दूसरी, सर्वर विफलता का एक अकेला बिंदु है। जब उसका disk controller सुबह 3 बजे विफल होता है, तो दुकान तब तक बंद है जब तक कोई पिछली रात का backup नए hardware पर बहाल न करे, और उस backup के बाद लिया हर ऑर्डर चला गया।

आप डेटा की अधिक कॉपियाँ चाहते हैं, reads फैलाने और एक crash से बचने दोनों के लिए। जिस क्षण आपके पास एक से अधिक कॉपी हो, हालाँकि, आपको एक कठिन प्रश्न का उत्तर देना होगा: अगर दो कॉपियाँ दोनों writes स्वीकार करती हैं, तो उनके असहमत होने पर क्या होता है? सबसे सरल उत्तर यह सुनिश्चित करना है कि वे कभी न कर सकें।

## संदर्भ और प्रभावी कारक

- **reads writes से अधिक हैं।** अधिकांश बिज़नेस applications लिखने से कहीं अधिक पढ़ते हैं, इसलिए read क्षमता पहली चीज़ है जो ख़त्म होती है।
- **writes को एक क्रम चाहिए।** “स्टॉक शून्य से नीचे नहीं जा सकता” या अद्वितीय email पते जैसे constraints लागू करना आसान है जब एक node हर write को क्रम में देखे, और अन्यथा कठिन।
- **hardware हानि के विरुद्ध टिकाऊपन।** दूसरी मशीन पर एक कॉपी, आदर्श रूप से एक दूसरे विफलता क्षेत्र में, एक disk विफलता को एक restore के बजाय एक failover में बदलती है।
- **कॉपी करने की latency।** हर write की पुष्टि के लिए replicas की प्रतीक्षा writes को धीमा बनाती है; प्रतीक्षा न करने का मतलब है एक replica पीछे हो सकती है।
- **failover जोखिम भरा है।** एक replica को पदोन्नत करना सरल लगता है, लेकिन यह तय करना कि primary वास्तव में मृत है, और सुनिश्चित करना कि वह writes स्वीकार करना बंद करे, [distributed computing](https://en.wikipedia.org/wiki/Distributed_computing) की क्लासिक कठिन समस्याओं में से एक है।
- **application अपेक्षाएँ।** उपयोगकर्ता वह देखने की अपेक्षा करते हैं जो उन्होंने अभी लिखा। एक बासी replica उस अपेक्षा को तोड़ सकती है।

## समाधान

एक node को primary नामित करें। हर write उस पर जाता है। primary write को स्थानीय रूप से लागू करता है और उसे एक बदलाव stream में जोड़ता है, आमतौर पर उसका [write-ahead log](https://en.wikipedia.org/wiki/Write-ahead_logging) या एक तार्किक row-बदलाव log। replicas primary से जुड़ती हैं, वह stream प्राप्त करती हैं, और उसे ठीक उसी क्रम में लागू करती हैं जिसमें primary ने उसे बनाया। क्योंकि केवल एक node क्रम तय करता है, सभी replicas स्थितियों के एक ही अनुक्रम से गुज़रती हैं और हल करने को कोई write विवाद नहीं।

प्रतिकृति हो सकती है:

- **Synchronous**: primary commit स्वीकृत करने से पहले एक या अधिक replicas की पुष्टि की प्रतीक्षा करता है। primary के मरने पर आप कोई स्वीकृत write नहीं खोते, write latency और उस replica के अनुपलब्ध होने पर रुकने की लागत पर।
- **Asynchronous**: primary तुरंत स्वीकृत करता है और replicas बराबर पहुँचती हैं। writes तेज़ हैं, लेकिन एक failover सबसे हाल के writes खो सकता है।
- **Semi-synchronous**: एक replica synchronous है और बाक़ी asynchronous, इसलिए कम से कम दो nodes हमेशा हर स्वीकृत write रखते हैं।

प्रतिभागी हैं:

- **Primary**: writes स्वीकार करता है, उनका क्रम परिभाषित करता है, और बदलाव stream प्रकाशित करता है।
- **Replicas**: stream लागू करती हैं, अनुमति होने पर reads परोसती हैं, और पदोन्नति के लिए उम्मीदवार हैं।
- **बदलाव stream**: बदलावों का क्रमित log, एक log sequence number (LSN) जैसे स्थान से पहचाना।
- **Router**: client library, proxy, या connection string लॉजिक जो writes को primary और reads को replicas पर भेजता है।
- **Failover समन्वयक**: एक मानव runbook, एक cluster प्रबंधक, या एक सहमति सर्विस जो primary विफलता पहचानता है, एक replica को पदोन्नत करता है, और clients को फिर से इंगित करता है। [लीडर चुनाव](../लीडर-चुनाव/) देखें।

## संरचना

```mermaid
flowchart LR
    App[Application] -->|writes| Router
    App -->|reads| Router
    Router -->|INSERT, UPDATE, DELETE| Primary[(Primary)]
    Router -->|SELECT| R1[(Replica 1)]
    Router -->|SELECT| R2[(Replica 2)]
    Primary -->|change log, sync| R1
    Primary -->|change log, async| R2
    Coord[Failover coordinator] -.->|health checks| Primary
    Coord -.->|promote on failure| R1
```

application एक router से बात करता है। writes primary पर जाते हैं, जो अपना बदलाव log दोनों replicas को भेजता है; यहाँ Replica 1 synchronous और Replica 2 asynchronous है। reads replicas पर जाते हैं। failover समन्वयक primary पर नज़र रखता है और, अगर वह ग़ायब हो, तो synchronous replica (जो हर स्वीकृत write रखती है) को पदोन्नत करता है और router को नई topology के बारे में बताता है।

## उदाहरण

asynchronous replicas के साथ सबसे कठिन application-स्तर समस्या [replication lag](https://en.wikipedia.org/wiki/Replication_(computing)) है: एक ग्राहक अपना shipping पता अपडेट करता है, पेज एक replica से फिर load होता है, और पुराना पता प्रकट होता है। नीचे का router हर session को एक write के बाद primary की log स्थिति याद रखकर और केवल उस replica से पढ़कर जिसने कम से कम उतना replay किया हो, read-your-writes सुसंगतता देता है। SQL PostgreSQL के LSN फ़ंक्शन उपयोग करता है; client interface जानबूझकर न्यूनतम है।

```typescript
export interface SqlClient {
  query<Row>(sql: string, params?: unknown[]): Promise<Row[]>;
}

export interface Session {
  id: string;
  lastWriteLsn?: string; // primary log position after this session's latest write
}

export class ReplicationAwareRouter {
  private nextReplica = 0;

  constructor(
    private readonly primary: SqlClient,
    private readonly replicas: SqlClient[],
  ) {}

  async write<Row>(session: Session, sql: string, params: unknown[] = []): Promise<Row[]> {
    const rows = await this.primary.query<Row>(sql, params);
    const [{ lsn }] = await this.primary.query<{ lsn: string }>("SELECT pg_current_wal_lsn()::text AS lsn");
    session.lastWriteLsn = lsn;
    return rows;
  }

  async read<Row>(session: Session, sql: string, params: unknown[] = []): Promise<Row[]> {
    for (let attempt = 0; attempt < this.replicas.length; attempt++) {
      const replica = this.pickReplica();
      if (await this.hasCaughtUp(replica, session.lastWriteLsn)) {
        return replica.query<Row>(sql, params);
      }
    }
    // No replica has our writes yet: fall back to the primary rather than show stale data.
    return this.primary.query<Row>(sql, params);
  }

  private pickReplica(): SqlClient {
    const replica = this.replicas[this.nextReplica % this.replicas.length];
    this.nextReplica++;
    return replica;
  }

  private async hasCaughtUp(replica: SqlClient, lsn: string | undefined): Promise<boolean> {
    if (lsn === undefined) return true; // session has not written anything
    try {
      const [row] = await replica.query<{ ok: boolean }>(
        "SELECT pg_last_wal_replay_lsn() >= $1::pg_lsn AS ok",
        [lsn],
      );
      return row?.ok === true;
    } catch {
      return false; // treat an unreachable replica as not caught up
    }
  }
}
```

एक account सर्विस में इसका उपयोग:

```typescript
interface Address { line1: string; city: string; postalCode: string }

declare const primaryClient: SqlClient;
declare const replicaClients: SqlClient[];

const router = new ReplicationAwareRouter(primaryClient, replicaClients);

async function updateShippingAddress(session: Session, customerId: string, address: Address) {
  await router.write(
    session,
    "UPDATE customers SET line1 = $2, city = $3, postal_code = $4 WHERE id = $1",
    [customerId, address.line1, address.city, address.postalCode],
  );
}

async function loadAccountPage(session: Session, customerId: string) {
  // Guaranteed to include the address this session just saved.
  const [customer] = await router.read<{ line1: string; city: string }>(
    session,
    "SELECT line1, city FROM customers WHERE id = $1",
    [customerId],
  );
  return customer;
}
```

एक web application में session का `lastWriteLsn` एक cookie या सर्वर-पक्ष session भंडार में रहता है, इसलिए यह requests और application instances के पार भी बचता है। अतिरिक्त LSN जाँच एक सस्ती query ख़र्च करती है; एक production router हर read पर पूछने के बजाय हर replica की replay स्थिति कुछ सौ मिलीसेकंड के लिए cache करेगा।

## कब उपयोग करें

- आपका कार्यभार read-भारी है और एक अकेले node की read क्षमता bottleneck है।
- आपको एक hot standby चाहिए ताकि एक सर्वर खोना घंटों के restore के बजाय मिनटों का failover ख़र्च करे।
- आपको मज़बूत अपरिवर्तनीय नियम (अद्वितीयता, शेष, स्टॉक स्तर) चाहिए जो writes की एक क्रमित stream से लागू करने में सबसे सरल हैं।
- आप चाहते हैं कि विश्लेषण, रिपोर्टिंग, या backups production writes को धीमा किए बिना एक कॉपी के विरुद्ध चलें।
- आपके लेखक एक क्षेत्र में केंद्रित हैं, या आप writes के लिए cross-region latency सह सकते हैं।

## कब उपयोग न करें

- write throughput bottleneck है। replicas केवल read क्षमता जोड़ती हैं; हर write फिर भी एक node पर पड़ता है। इसके बजाय डेटा विभाजित करें ([फ़िक्स्ड पार्टिशन](../फ़िक्स्ड-पार्टिशन/) और [की-रेंज पार्टिशन](../की-रेंज-पार्टिशन/) देखें), प्रति partition एक primary के साथ।
- कई क्षेत्रों में उपयोगकर्ताओं को कम latency के साथ लिखना होगा, या disconnected रहते लिखते रहना होगा। [मल्टी-लीडर रेप्लिकेशन](../मल्टी-लीडर-रेप्लिकेशन/) पर विचार करें।
- आप failover के दौरान कोई write अनुपलब्धता स्वीकार नहीं कर सकते। [लीडरलेस रेप्लिकेशन](../लीडरलेस-रेप्लिकेशन/) पर विचार करें और उसकी कमज़ोर सुसंगतता स्वीकार करें।
- आपके reads हमेशा अद्यतन होने चाहिए और आप पिछड़न के चारों ओर route नहीं कर सकते। primary से पढ़ें या synchronous प्रतिकृति उपयोग करें, जो लाभ को घिसती है।
- डेटासेट छोटा है और एक प्रबंधित डेटाबेस पहले से backups और point-in-time पुनर्प्राप्ति देता है जो आपके पुनर्प्राप्ति उद्देश्य पूरे करते हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कोई write विवाद नहीं: एक node सभी writes क्रमबद्ध करता है | write throughput उतने तक सीमित जितना एक primary संभाल सकता है |
| सरल मानसिक model, लगभग हर डेटाबेस द्वारा समर्थित | asynchronous replicas बासी reads परोसती हैं |
| replicas जोड़कर read क्षमता बढ़ती है | प्रतिकृति asynchronous होने पर failover हाल के writes खो सकता है |
| hot standby पुनर्प्राप्ति नाटकीय रूप से छोटी करता है | failover को सुरक्षित रूप से स्वचालित करना कठिन है; split brain एक वास्तविक जोखिम है |
| replicas backups, विश्लेषण, और रिपोर्टिंग होस्ट कर सकती हैं | synchronous प्रतिकृति latency जोड़ती है और writes रोक सकती है |

केंद्रीय तनाव write पथ पर टिकाऊपन और latency के बीच है। synchronous प्रतिकृति गारंटी देती है कि एक पदोन्नत replica के पास हर स्वीकृत write है, लेकिन हर commit एक नेटवर्क round trip की प्रतीक्षा करता है, और एक धीमी replica सबको धीमा करती है। asynchronous प्रतिकृति writes तेज़ रखती है, लेकिन writes के अंतिम कुछ सेकंड एक failover में ग़ायब हो सकते हैं, और replicas से reads बासी हो सकते हैं। अधिकांश टीमें एक क्षेत्र के भीतर semi-synchronous प्रतिकृति और क्षेत्रों के पार asynchronous प्रतिकृति पर ठहरती हैं, फिर ऊपर के read-your-writes router जैसी तकनीकों से application को पिछड़न-सहिष्णु बनाती हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **failover को fencing चाहिए।** एक primary जो केवल धीमा था, मृत नहीं, जाग सकता है और एक replica के पदोन्नत होने के बाद writes स्वीकार करता रह सकता है। वह [split brain](https://en.wikipedia.org/wiki/Split-brain_(computing)) है। इसे पुराने primary से एक lease के ज़रिए उसकी भूमिका छिनवाकर, उसे बंद करके (STONITH, “shoot the other node in the head”), या एक [फ़ेंसिंग टोकन](../फ़ेंसिंग-टोकन/) से उसके writes अस्वीकार करके रोकें।
- **केवल timeouts पर भरोसा न करें।** दो-सेकंड के विराम पर ट्रिगर होने वाला एक विफलता पहचानकर्ता garbage collection विरामों या नेटवर्क अड़चनों के दौरान failover करेगा। timeout को एक अनावश्यक failover की लागत के अनुसार समायोजित करें।
- **पिछड़न की निगरानी करें।** replica पिछड़न को सेकंड और bytes में उजागर करें, उस पर alert करें, और बुरी तरह पिछड़ी replicas को read pool से बाहर करें।
- **दूसरी सुसंगतता विसंगतियाँ जानें।** read-your-writes के अलावा, उपयोगकर्ता समय को पीछे जाते देख सकते हैं अगर क्रमागत reads अलग पिछड़न वाली replicas पर पड़ें। एक session को एक replica से बाँधना monotonic reads देता है।
- **Statement बनाम row प्रतिकृति।** SQL statements की प्रतिकृति `now()` या यादृच्छिक मानों जैसे अनिर्धारक फ़ंक्शनों पर टूटती है; भौतिक log या तार्किक row बदलाव भेजना इससे बचता है।
- **replicas फिर से बनाना।** एक नई replica एक log स्थिति से टैग किए एक सुसंगत snapshot से शुरू होती है, फिर उस स्थिति से आगे बदलाव stream करती है।
- **failover नियमित रूप से टेस्ट करें।** एक failover पथ जो कभी production में नहीं चला, ज़रूरत पड़ने पर विफल होगा।

## ज्ञात उपयोग

- पोस्टग्रेएसक्यूएल streaming प्रतिकृति, hot standby replicas के साथ।
- माईएसक्यूएल source-replica प्रतिकृति, semi-synchronous प्रतिकृति सहित।
- मोंगोडीबी replica sets, जो स्वचालित रूप से एक primary चुनते हैं।
- रेडिस प्रतिकृति, अक्सर failover के लिए Redis Sentinel के साथ जोड़ी गई।
- अपाचे काफ़्का, जहाँ हर partition की एक leader replica और follower replicas होती हैं।
- माइक्रोसॉफ़्ट SQL Server Always On availability groups।

## संबंधित पैटर्न

- [लीडर और फ़ॉलोअर](../लीडर-और-फ़ॉलोअर/): उसी विचार का cluster-समन्वय संस्करण, आमतौर पर सहमति पर बना ताकि नेतृत्व बदलाव सुरक्षित हों; यह प्रविष्टि डेटाबेस प्रतिकृति topology का वर्णन करती है।
- [लीडर चुनाव](../लीडर-चुनाव/): एक cluster कैसे सहमत होता है कि कौन सी replica नया primary बने।
- [फ़ॉलोअर रीड](../फ़ॉलोअर-रीड/): replicas से reads परोसना, और वे सुसंगतता नियम जो इसे सुरक्षित बनाते हैं।
- [राइट-अहेड लॉग](../राइट-अहेड-लॉग/): वह बदलाव stream जो अधिकांश primaries अपनी replicas को भेजते हैं।
- [रेप्लिकेटेड लॉग](../रेप्लिकेटेड-लॉग/): सहमति से प्रतिकृत एक log, जो asynchronous failover की डेटा-हानि window हटाता है।
- [मल्टी-लीडर रेप्लिकेशन](../मल्टी-लीडर-रेप्लिकेशन/): कई nodes writes स्वीकार करते हैं, write उपलब्धता के लिए विवाद प्रबंधन का व्यापार करते हुए।
- [लीडरलेस रेप्लिकेशन](../लीडरलेस-रेप्लिकेशन/): कोई primary बिल्कुल नहीं; clients replicas के एक quorum पर लिखते हैं।
- [फ़ेंसिंग टोकन](../फ़ेंसिंग-टोकन/): एक हटाए गए primary को failover के बाद डेटा भ्रष्ट करने से रोकता है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, अध्याय 5, “Replication”। <https://dataintensive.net/>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023; “Leader and Followers” पैटर्न martinfowler.com पर online है। <https://martinfowler.com/articles/patterns-of-distributed-systems/leader-follower.html>
- PostgreSQL Global Development Group, “High Availability, Load Balancing, and Replication”, PostgreSQL दस्तावेज़ीकरण। <https://www.postgresql.org/docs/current/high-availability.html>
- PostgreSQL Global Development Group, “Log-Shipping Standby Servers”, PostgreSQL दस्तावेज़ीकरण। <https://www.postgresql.org/docs/current/warm-standby.html>
- MongoDB, “Replication”, MongoDB manual। <https://www.mongodb.com/docs/manual/replication/>
- Redis, “Redis replication”, Redis दस्तावेज़ीकरण। <https://redis.io/docs/latest/operate/oss_and_stack/management/replication/>
- Douglas B. Terry, Alan J. Demers, Karin Petersen, Mike J. Spreitzer, Marvin M. Theimer, और Brent B. Welch, “Session Guarantees for Weakly Consistent Replicated Data”, Proceedings of the Third International Conference on Parallel and Distributed Information Systems, 1994। read-your-writes और monotonic reads का उद्गम।
- Microsoft, “Leader Election pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/leader-election>
- Wikipedia, “Replication (computing)”। <https://en.wikipedia.org/wiki/Replication_(computing)>
