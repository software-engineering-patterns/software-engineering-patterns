---
title: डिस्ट्रिब्यूटेड लॉक
slug: डिस्ट्रिब्यूटेड-लॉक
category: distributed-systems
kind: pattern
summary: एक साझा, दोष-सहिष्णु lock सर्विस उपयोग करें ताकि कई मशीनों में से केवल एक प्रक्रिया एक समय में एक दिया काम करे।
aliases:
  - डिस्ट्रिब्यूटेड लॉक
  - वितरित लॉक
  - Distributed Lock
  - Distributed Mutex
  - Cluster Lock
tags:
  - coordination
  - concurrency
  - mutual-exclusion
  - leases
related:
  - लीज़
  - फ़ेंसिंग-टोकन
  - लीडर-चुनाव
  - पेसिमिस्टिक-ऑफ़लाइन-लॉक
  - ऑप्टिमिस्टिक-कॉनकरेंसी-कंट्रोल
  - हार्टबीट
  - कोरम
---
# डिस्ट्रिब्यूटेड लॉक

## सारांश

एक वितरित lock अलग मशीनों पर प्रक्रियाओं के पार [mutual exclusion](https://en.wikipedia.org/wiki/Mutual_exclusion) देता है। एक प्रक्रिया एक साझा संसाधन छूने से पहले एक साझा lock सर्विस से lock प्राप्त करती है और बाद में उसे छोड़ती है। क्योंकि धारक crash या ठप हो सकता है, lock एक time-to-live के बाद समाप्त होता है, जिसका मतलब है कि यह वास्तव में एक lease है, और तब शुद्धता को एक [फ़ेंसिंग टोकन](../फ़ेंसिंग-टोकन/) भी चाहिए।

## अन्य नाम

वितरित म्यूटेक्स (distributed mutex), क्लस्टर लॉक (cluster lock)। lock सर्विसें आमतौर पर इसे एक [लीज़](../लीज़/) से लागू करती हैं।

## उद्देश्य

सुनिश्चित करें कि एक समय में अधिकतम एक प्रक्रिया एक ऐसा ऑपरेशन करे जो समवर्ती रूप से नहीं चलना चाहिए, भले ही प्रक्रियाएँ अलग मशीनों पर चलें और उनमें से कोई भी विफल हो सके।

## समस्या

एक billing प्लेटफ़ॉर्म अतिरेक के लिए अपना रात्रिकालीन invoice job छह एक जैसे worker instances पर चलाता है। हर worker 02:00 पर जागता है और उन ग्राहकों के लिए invoices बनाता है जिनकी billing अवधि समाप्त हुई है। पहली रात, सभी छह यह करते हैं: हर ग्राहक को छह invoices और उनके card पर छह charges मिलते हैं।

एक in-process mutex मदद नहीं करता, क्योंकि छह workers कोई memory साझा नहीं करते। पूरे run के लिए एक डेटाबेस ट्रांज़ैक्शन के अंदर रखा एक row lock तब तक काम करता है जब तक run चालीस मिनट न ले और ट्रांज़ैक्शन vacuum, प्रतिकृति, और उस table के हर दूसरे लेखक को न रोके। workers को जो चाहिए वह एक lock है जो उन सबके बाहर रहता है, जिसे उनमें से हर एक देख सकता है, और जो हमेशा के लिए बंद नहीं रहता अगर उसे पकड़ने वाला worker बीच में crash हो जाए।

समस्या का वही आकार हर जगह दिखता है: केवल एक instance को एक schema migration चलाना, एक cache फिर से बनाना, एक credential घुमाना, या एक साझा bucket से files प्रोसेस करना चाहिए।

## संदर्भ और प्रभावी कारक

- **कोई साझा memory नहीं।** प्रक्रियाएँ केवल संदेशों या एक साझा भंडार के ज़रिए समन्वय करती हैं।
- **धारक विफल होते हैं।** एक प्रक्रिया lock पकड़े हुए crash हो सकती है, इसलिए lock को अंततः स्वयं को मुक्त करना होगा।
- **धारक ठप होते हैं।** एक garbage collection विराम, एक swap-out हुआ पेज, या एक जमी हुई virtual machine एक प्रक्रिया को बिना उसके नोटिस किए सेकंडों तक रोक सकती है। जब वह फिर शुरू होती है, तो वह मान सकती है कि वह अभी भी एक ऐसा lock पकड़े है जो समाप्त हो चुका है।
- **घड़ियाँ अविश्वसनीय हैं।** समाप्ति समय पर निर्भर है, और मशीनों के बीच [clock skew](https://en.wikipedia.org/wiki/Clock_skew) भोले समाप्ति लॉजिक को तोड़ता है।
- **दक्षता बनाम शुद्धता।** कभी एक lock केवल दोहराए काम को रोकता है (परेशान करने वाला लेकिन हानिरहित); कभी वह भ्रष्टाचार रोकता है (अस्वीकार्य)। दोनों को बहुत अलग मज़बूती चाहिए।
- **lock सर्विस भी विफल हो सकती है।** एक अकेले node पर संग्रहीत lock उसके साथ ग़ायब हो जाता है, या, एक बासी replica पर failover के बाद, दो बार दिया जा सकता है।

## समाधान

lock स्टेट को एक साझा सर्विस में संग्रहीत करें और उसे एक atomic सशर्त write से प्राप्त करें: “इस key को मेरी अद्वितीय owner ID पर सेट करो केवल अगर यह मौजूद नहीं”, एक time-to-live (TTL) के साथ। धारक अपना काम करता है, अगर काम लंबा है तो TTL आवधिक रूप से नवीनीकृत करता है, और lock को एक और सशर्त ऑपरेशन से छोड़ता है: “इस key को हटाओ केवल अगर इसमें अभी भी मेरी owner ID है”। owner ID जाँच एक ऐसी प्रक्रिया को जिसका lock समाप्त हो चुका है किसी और का lock हटाने से रोकती है।

Martin Kleppmann का विश्लेषण दो उद्देश्यों को अलग करता है, और आपको जानना चाहिए कि आपके पास कौन सा है:

- **दक्षता।** lock दोहराया काम रोकता है। अगर यह कभी-कभी विफल होता है और दो प्रक्रियाएँ चलती हैं, तो आप कुछ व्यर्थ गणना या एक दोहराया email चुकाते हैं। एक अकेला Redis node या एक डेटाबेस row आमतौर पर पर्याप्त है।
- **शुद्धता।** दो समवर्ती धारक डेटा भ्रष्ट करेंगे या एक ग्राहक से दो बार शुल्क लेंगे। तब आपको सहमति पर बनी एक lock सर्विस (ZooKeeper, etcd, Consul, या Chubby) चाहिए, और आपको संरक्षित संसाधन पर हर write को एक [फ़ेंसिंग टोकन](../फ़ेंसिंग-टोकन/) ढोना चाहिए जिसे संसाधन जाँचता है। एक अकेला TTL-आधारित lock सही नहीं हो सकता, क्योंकि एक रुका हुआ धारक नहीं जान सकता कि उसकी lease समाप्त हो गई।

प्रतिभागी हैं:

- **Lock सर्विस**: lock स्टेट रखती है, atomic प्राप्ति और छोड़ना लागू करती है, और छोड़े गए locks समाप्त करती है। आदर्श रूप से सहमति के साथ प्रतिकृत।
- **Lock client**: एक अद्वितीय owner ID बनाता है, प्राप्त करता है, नवीनीकृत करता है, और छोड़ता है।
- **संरक्षित संसाधन**: रक्षित किया जा रहा डेटाबेस, file भंडार, या बाहरी API; शुद्धता के लिए इसे fencing tokens मान्य करने होंगे।
- **Lease**: वह TTL जो सीमित करता है कि एक मृत धारक दूसरों को कितनी देर रोक सकता है।

## संरचना

```mermaid
sequenceDiagram
    participant W1 as Worker 1
    participant L as Lock service
    participant W2 as Worker 2
    W1->>L: SET lock:invoices owner=w1 NX PX 30000
    L-->>W1: OK
    W2->>L: SET lock:invoices owner=w2 NX PX 30000
    L-->>W2: nil (held)
    loop every 10 s while working
        W1->>L: extend if owner=w1
    end
    W1->>L: delete if owner=w1
    L-->>W1: released
    W2->>L: SET lock:invoices owner=w2 NX PX 30000
    L-->>W2: OK
```

Worker 1 atomic रूप से lock प्राप्त करता है; Worker 2 का प्रयास विफल होता है क्योंकि key मौजूद है। Worker 1 काम करते हुए नवीनीकृत करता है और key को केवल यह जाँचने के बाद हटाता है कि वह अभी भी उसका मालिक है। अगले प्रयास पर, Worker 2 lock प्राप्त करता है। अगर Worker 1 crash हुआ होता, तो key 30 सेकंड बाद समाप्त होती और Worker 2 तब उसे प्राप्त करता।

## उदाहरण

यह TypeScript lock एक छोटे client interface के ज़रिए Redis commands उपयोग करता है: प्राप्त करने के लिए `SET key value NX PX ttl`, और केवल तब बढ़ाने और छोड़ने के लिए Lua scripts जब caller अभी भी मालिक हो। यह दक्षता locks के लिए उपयुक्त है। उपयोग खंड दिखाता है कि एक शुद्धता lock कहाँ fencing जोड़ेगा।

```typescript
export interface RedisLike {
  set(key: string, value: string, mode: "NX", expiry: "PX", ttlMs: number): Promise<"OK" | null>;
  eval(script: string, keys: string[], args: (string | number)[]): Promise<number>;
}

const EXTEND_IF_OWNER = `
  if redis.call("GET", KEYS[1]) == ARGV[1] then
    return redis.call("PEXPIRE", KEYS[1], ARGV[2])
  end
  return 0
`;

const RELEASE_IF_OWNER = `
  if redis.call("GET", KEYS[1]) == ARGV[1] then
    return redis.call("DEL", KEYS[1])
  end
  return 0
`;

export class LockLostError extends Error {}

export class DistributedLock {
  constructor(
    private readonly redis: RedisLike,
    private readonly ttlMs = 30_000,
  ) {}

  /** Runs work while holding the lock; returns undefined if another process holds it. */
  async withLock<T>(name: string, work: (signal: AbortSignal) => Promise<T>): Promise<T | undefined> {
    const key = `lock:${name}`;
    const owner = crypto.randomUUID();

    const acquired = await this.redis.set(key, owner, "NX", "PX", this.ttlMs);
    if (acquired !== "OK") return undefined;

    const lost = new AbortController();
    const renew = setInterval(async () => {
      try {
        const extended = await this.redis.eval(EXTEND_IF_OWNER, [key], [owner, this.ttlMs]);
        if (extended !== 1) lost.abort(new LockLostError(`lost lock ${name}`));
      } catch (error) {
        lost.abort(error); // cannot confirm ownership: assume it is gone
      }
    }, Math.floor(this.ttlMs / 3));

    try {
      return await work(lost.signal);
    } finally {
      clearInterval(renew);
      await this.redis.eval(RELEASE_IF_OWNER, [key], [owner]).catch(() => 0); // expiry cleans up anyway
    }
  }
}
```

रात्रिकालीन invoice job इसे उपयोग करता है ताकि छह workers में से केवल एक run करे। काम ग्राहकों के बीच abort संकेत जाँचता है, इसलिए अपना lock खोने वाला worker आँख मूँदकर चलते रहने के बजाय जल्दी रुकता है।

```typescript
interface Customer { id: string }

declare const redis: RedisLike;
declare function customersDueForInvoice(): AsyncIterable<Customer>;
declare function generateInvoice(customerId: string, period: string): Promise<void>;

const locks = new DistributedLock(redis, 30_000);

export async function runNightlyInvoicing(period: string): Promise<void> {
  const result = await locks.withLock(`invoicing:${period}`, async (signal) => {
    let count = 0;
    for await (const customer of customersDueForInvoice()) {
      signal.throwIfAborted();
      // generateInvoice is idempotent per (customer, period), so a rare double run is harmless.
      await generateInvoice(customer.id, period);
      count++;
    }
    return count;
  });

  if (result === undefined) console.info(`invoicing ${period}: another worker holds the lock`);
  else console.info(`invoicing ${period}: ${result} invoices generated`);
}
```

`generateInvoice` पर टिप्पणी पर ध्यान दें। abort जाँच उस window को संकरा करती है जिसमें दो workers अतिव्याप्त होते हैं, लेकिन उसे बंद नहीं कर सकती: एक worker `throwIfAborted` लौटने के ठीक बाद रुक सकता है, उसका lock समाप्त हो सकता है, और दूसरा worker शुरू हो सकता है। इसीलिए यह lock एक idempotent ऑपरेशन (ग्राहक और अवधि पर एक अद्वितीय constraint) के साथ जोड़ा गया है। अगर आप ऑपरेशन को idempotent नहीं बना सकते, तो प्राप्ति पर एक fencing token जारी करें और डेटाबेस से बासी tokens अस्वीकार करवाएँ; [फ़ेंसिंग टोकन](../फ़ेंसिंग-टोकन/) देखें।

## कब उपयोग करें

- एक सर्विस के कई instances एक ही निर्धारित job चला सकते हैं, और आप चाहते हैं कि एक उसे करे।
- एक समय में ठीक एक प्रक्रिया को एक migration, एक cache पुनर्निर्माण, एक credential घुमाव, या एक compaction करना चाहिए।
- एक साझा बाहरी संसाधन (एक file, एक तृतीय-पक्ष account, एक legacy सिस्टम) समवर्ती लेखकों को नहीं संभाल सकता और अपने स्वयं के कोई ट्रांज़ैक्शन नहीं देता।
- आपको सर्विसों के पार एक छोटा critical section चाहिए, और आप उसके संरक्षित writes को fence या idempotent भी बना सकते हैं।

## कब उपयोग न करें

- संसाधन एक डेटाबेस है जो ट्रांज़ैक्शन या सशर्त writes का समर्थन करता है। इसके बजाय [ऑप्टिमिस्टिक कॉनकरेंसी कंट्रोल](../ऑप्टिमिस्टिक-कॉनकरेंसी-कंट्रोल/), एक अद्वितीय constraint, या एक छोटे ट्रांज़ैक्शन में एक row lock उपयोग करें।
- आपको एक लंबे समय तक रहने वाला अकेला सक्रिय instance चाहिए, जैसे एक scheduler या primary। [लीडर चुनाव](../लीडर-चुनाव/) उद्देश्य-निर्मित पैटर्न है, हालाँकि यह आमतौर पर उसी lease तंत्र पर टिका है।
- आप एक बिज़नेस record को lock कर रहे हैं जबकि एक उपयोगकर्ता उसे मिनटों या घंटों में संपादित करता है; वह एक [पेसिमिस्टिक ऑफ़लाइन लॉक](../पेसिमिस्टिक-ऑफ़लाइन-लॉक/) है, एक अलग, application-स्तर चिंता।
- आपको शुद्धता चाहिए, लेकिन आपकी lock सर्विस एक अकेला node या सहमति के बिना एक प्रतिकृत भंडार है, और आप fencing नहीं जोड़ सकते।
- ऊँचे-throughput काम जो इसके बजाय विभाजित हो सकता है: हर worker को keys का अपना shard दें और lock से पूरी तरह बचें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| सरल मानसिक model: प्राप्त करो, काम करो, छोड़ो | अपने आप अपवर्जन की गारंटी नहीं दे सकता; विराम और घड़ी समस्याएँ इसे तोड़ती हैं |
| भाषाओं, hosts, और सर्विसों के पार काम करता है | lock सर्विस की उपलब्धता पर एक निर्भरता जोड़ता है |
| समाप्ति crash हुए धारकों को हमेशा के लिए रोकने से बचाती है | TTL समायोजन पुनर्प्राप्ति समय और झूठी समाप्ति के बीच एक व्यापार है |
| सहमति-आधारित सर्विसें मज़बूत गारंटियाँ देती हैं | सहमति-आधारित सर्विसें latency और परिचालन लागत जोड़ती हैं |
| दक्षता उपयोग मामलों के लिए जोड़ना सस्ता | एक दक्षता lock को एक शुद्धता lock समझने की भूल आसान |

केंद्रीय तनाव जीवंतता और सुरक्षा के बीच है। एक lock जो कभी समाप्त नहीं होता, अपने धारक के जीवित रहते सुरक्षित है और उसके मरने पर सिस्टम को हमेशा के लिए रोकता है। एक lock जो समाप्त होता है सिस्टम को चलाता रखता है लेकिन, दुर्लभ समय में, दो धारकों की अनुमति देता है। कोई TTL मान उस window को नहीं हटाता, क्योंकि एक प्रक्रिया अपना विराम नहीं पहचान सकती। ईमानदार समाधान यह तय करना है कि आपको किस प्रकार का lock चाहिए: दुर्लभ अतिव्यापन स्वीकार करें और काम को idempotent बनाएँ, या संरक्षित संसाधन से fencing tokens के साथ अपवर्जन लागू करवाएँ।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **प्रति प्राप्ति अद्वितीय owner।** प्रति प्राप्ति एक यादृच्छिक मान उपयोग करें, hostname नहीं, ताकि एक restart हुई प्रक्रिया वह lock न छोड़ सके जो वह अब नहीं पकड़ती।
- **केवल owner होने पर छोड़ें।** समाप्ति के बाद सादा `DEL` दूसरी प्रक्रिया का lock हटाता है। हमेशा atomic रूप से तुलना करें और हटाएँ।
- **TTL के एक अंश पर नवीनीकृत करें।** एक-तिहाई पर नवीनीकरण एक छूटे नवीनीकरण के लिए जगह छोड़ता है। नवीनीकरण विफल होने पर काम रोकें।
- **TTL सोच-समझकर चुनें।** यह एक crash के बाद आपका सबसे बुरा पुनर्प्राप्ति समय है, और वह न्यूनतम विराम भी जो अतिव्यापन पैदा करता है।
- **अपनी lock सर्विस का विफलता model जानें।** asynchronous प्रतिकृति वाला Redis failover पर एक lock खो सकता है। Redlock एल्गोरिदम, जो स्वतंत्र Redis nodes के एक बहुमत को प्राप्त करता है, पर Kleppmann और Redis के लेखक Salvatore Sanfilippo ने विस्तार से बहस की; शुद्धता के लिए उस पर निर्भर होने से पहले दोनों पक्ष पढ़ें।
- **शुद्धता के लिए सहमति सर्विसों को प्राथमिकता दें।** ZooKeeper ephemeral sequential nodes, `Lock` API के साथ etcd leases, और Consul sessions इसके लिए बने हैं, और वे एकरस रूप से बढ़ते revisions उजागर करते हैं जिन्हें आप fencing tokens के रूप में उपयोग कर सकते हैं।
- **जहाँ संभव हो धीमे I/O के पार lock पकड़ने से बचें**; छोटे critical sections विरामों के लिए कम जगह छोड़ते हैं।

## ज्ञात उपयोग

- गूगल की Chubby lock सर्विस, जिसे Bigtable और GFS ने leader election और मोटे-दाने locking के लिए उपयोग किया।
- अपाचे ज़ूकीपर, जिसकी lock recipe ephemeral sequential znodes उपयोग करती है।
- ईटीसीडी, जिसका concurrency API एक lease से बँधे `Lock` और `Unlock` देता है।
- हाशीकॉर्प Consul sessions और `consul lock` command।
- रेडिस `SET NX PX` locks और Redlock एल्गोरिदम।
- पोस्टग्रेएसक्यूएल advisory locks, उन प्रक्रियाओं के लिए जो पहले से एक डेटाबेस साझा करती हैं।

## संबंधित पैटर्न

- [लीज़](../लीज़/): एक समय-सीमित अनुदान; अधिकांश वितरित locks leases हैं, और lease की समाप्ति वहीं है जहाँ से सुरक्षा अंतराल आता है।
- [फ़ेंसिंग टोकन](../फ़ेंसिंग-टोकन/): वह एकरस रूप से बढ़ती संख्या जो संरक्षित संसाधन को एक बासी lock धारक अस्वीकार करने देती है; शुद्धता के लिए आवश्यक।
- [लीडर चुनाव](../लीडर-चुनाव/): एक लंबे समय तक रहने वाला lock जो एक instance को leader बनाता है; वही तंत्र, अलग जीवनकाल और उद्देश्य।
- [पेसिमिस्टिक ऑफ़लाइन लॉक](../पेसिमिस्टिक-ऑफ़लाइन-लॉक/): एक application के डेटाबेस के अंदर उपयोगकर्ता sessions के पार बिज़नेस records lock करता है।
- [ऑप्टिमिस्टिक कॉनकरेंसी कंट्रोल](../ऑप्टिमिस्टिक-कॉनकरेंसी-कंट्रोल/): विरोधी writes को रोकने के बजाय commit पर पहचानता है; अक्सर बेहतर फ़िट जब संसाधन एक डेटाबेस हो।
- [हार्टबीट](../हार्टबीट/): lock सर्विसें कैसे जानती हैं कि एक धारक अभी भी जीवित है और उसकी lease रखती हैं।
- [कोरम](../कोरम/): वह बहुमत सहमति जो सहमति-आधारित lock सर्विसों को node विफलताओं के पार सुरक्षित बनाती है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Kleppmann, “How to do distributed locking”, 2016। <https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html>
- Salvatore Sanfilippo, “Is Redlock safe?”, antirez.com, 2016। <http://antirez.com/news/101>
- Mike Burrows, “The Chubby lock service for loosely-coupled distributed systems”, 7th USENIX Symposium on Operating Systems Design and Implementation (OSDI), 2006। <https://research.google/pubs/the-chubby-lock-service-for-loosely-coupled-distributed-systems/>
- Patrick Hunt, Mahadev Konar, Flavio P. Junqueira, और Benjamin Reed, “ZooKeeper: Wait-free coordination for Internet-scale systems”, USENIX Annual Technical Conference, 2010। <https://www.usenix.org/conference/usenix-atc-10/zookeeper-wait-free-coordination-internet-scale-systems>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, अध्याय 8, “The Trouble with Distributed Systems”। <https://dataintensive.net/>
- Redis, “Distributed Locks with Redis”, Redis दस्तावेज़ीकरण। <https://redis.io/docs/latest/develop/clients/patterns/distributed-locks/>
- etcd, “API reference: concurrency”, etcd दस्तावेज़ीकरण। <https://etcd.io/docs/v3.5/dev-guide/api_concurrency_reference_v3/>
- Cary G. Gray और David R. Cheriton, “Leases: An Efficient Fault-Tolerant Mechanism for Distributed File Cache Consistency”, Proceedings of the 12th ACM Symposium on Operating Systems Principles (SOSP), 1989।
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023; “Lease” पैटर्न martinfowler.com पर online है। <https://martinfowler.com/articles/patterns-of-distributed-systems/time-bound-lease.html>
- Wikipedia, “Distributed lock manager”। <https://en.wikipedia.org/wiki/Distributed_lock_manager>
