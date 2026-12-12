---
title: फ़ेंसिंग टोकन
slug: फ़ेंसिंग-टोकन
category: distributed-systems
kind: pattern
summary: हर lock या lease अनुदान के साथ एक एकरस रूप से बढ़ती संख्या जारी करें, और संरक्षित संसाधन से हर उस request को अस्वीकार करवाएँ जो पहले देखी संख्या से कम संख्या ढोती है।
aliases:
  - फ़ेंसिंग टोकन
  - बाड़ टोकन
  - Fencing Token
  - Fencing Number
  - Lock Sequencer
tags:
  - coordination
  - leases
  - split-brain
  - safety
related:
  - डिस्ट्रिब्यूटेड-लॉक
  - लीज़
  - जनरेशन-क्लॉक
  - लीडर-चुनाव
  - ऑप्टिमिस्टिक-कॉनकरेंसी-कंट्रोल
  - प्राइमरी-रेप्लिका-रेप्लिकेशन
  - आइडेम्पोटेंट-रिसीवर
---
# फ़ेंसिंग टोकन

## सारांश

एक fencing token एक संख्या है जो एक lock सर्विस हर lock या lease के साथ देती है, हर बार बढ़ती हुई। धारक token को संरक्षित संसाधन पर हर write के साथ भेजता है, और संसाधन अपने द्वारा स्वीकृत सबसे ऊँचा token याद रखता है और कुछ भी पुराना अस्वीकार करता है। एक प्रक्रिया जिसने बिना जाने अपना lock खो दिया, क्योंकि वह रुकी या विभाजित हुई, इस तरह “बाड़ से बाहर” कर दी जाती है और डेटा भ्रष्ट नहीं कर सकती।

## अन्य नाम

फ़ेंसिंग संख्या (fencing number)। गूगल का Chubby समकक्ष को “sequencer” कहता है। सहमति protocols और Joshi का [जनरेशन क्लॉक](../जनरेशन-क्लॉक/) यही विचार epoch, term, या generation नामों से उपयोग करते हैं।

## उद्देश्य

परस्पर अपवर्जन को तब भी सुरक्षित बनाएँ जब lock धारक ठप हो सकें, अपनी lease खो सकें, और बिना नोटिस किए फिर शुरू हो सकें, अंतिम जाँच को client से, जो नहीं जान सकता कि वह रुका था, संसाधन पर ले जाकर, जो हर write देखता है।

## समस्या

एक भुगतान कंपनी एक settlement exporter चलाती है: एक प्रक्रिया जो, प्रति घंटे एक बार, एक [डिस्ट्रिब्यूटेड लॉक](../डिस्ट्रिब्यूटेड-लॉक/) पकड़ती है और घंटे की settlement file एक साझा भंडार में लिखती है जहाँ से बैंक उसे उठाता है। अतिरेक के लिए दो instances चलते हैं; lock सुनिश्चित करता है कि केवल एक लिखे।

एक दिन, instance A 30-सेकंड lease के साथ lock प्राप्त करता है और लिखना शुरू करता है। बीच में, उसका runtime एक लंबा [garbage collection](https://en.wikipedia.org/wiki/Tracing_garbage_collection) विराम करता है, उसकी virtual machine live-migrate होती है, और वह 40 सेकंड के लिए जम जाता है। lease समाप्त होती है। Instance B lock प्राप्त करता है, एक पूरी, सही file लिखता है, और समाप्त करता है। फिर A जागता है। A के दृष्टिकोण से कोई समय नहीं बीता; वह अभी भी lock “पकड़े” है, और वह अपनी आधी-अधूरी, अब बासी settlement rows B की file पर लिख देता है। बैंक एक भ्रष्ट file उठाता है।

A ने लिखने से पहले lock जाँचा, और उसने समय पर अपनी lease नवीनीकृत की। उसमें से कुछ भी मदद नहीं करता, क्योंकि विराम जाँच और write के बीच हुआ। client-पक्ष जाँच की कोई मात्रा उस window को बंद नहीं करती: एक प्रक्रिया अपने विराम को उस क्षण नहीं पहचान सकती जब वह रुकी है। यह वह अंतराल है जिसे Martin Kleppmann ने वितरित locking के अपने 2016 के विश्लेषण में उजागर किया।

## संदर्भ और प्रभावी कारक

- **प्रक्रियाएँ बिना चेतावनी रुकती हैं।** garbage collection, virtual machine निलंबन, swapping, और अवरुद्ध I/O एक प्रक्रिया को सेकंडों या मिनटों तक रोक सकते हैं।
- **नेटवर्क संदेशों में देरी करते हैं।** lease समाप्त होने से पहले भेजा write उसके समाप्त होने के बाद पहुँच सकता है।
- **leases को समाप्त होना होगा।** समाप्ति के बिना एक crash हुआ धारक सबको हमेशा के लिए रोकता है; समाप्ति के साथ, दो प्रक्रियाएँ मान सकती हैं कि वे lock पकड़े हैं।
- **केवल संसाधन सच देखता है।** भंडारण सिस्टम writes को उस क्रम में देखता है जिसमें वह उन्हें लागू करता है, चाहे हर client कुछ भी माने।
- **संसाधनों की क्षमता अलग है।** कुछ एक token संग्रहीत और तुलना कर सकते हैं; कुछ तृतीय-पक्ष APIs नहीं।
- **tokens को पूर्ण रूप से क्रमित होना चाहिए।** संसाधन को lock सर्विस से परामर्श किए बिना “नया या पुराना” तय करना होगा।

## समाधान

lock सर्विस से हर अनुदान के साथ एक एकरस रूप से बढ़ती संख्या जुड़वाएँ। हर सफल प्राप्ति को उस lock की किसी भी पिछली प्राप्ति से ऊँची संख्या मिलती है। सहमति-आधारित lock सर्विसों के पास पहले से ऐसी संख्याएँ हैं: ZooKeeper की transaction ID (zxid) या एक znode का वर्ज़न, etcd का revision, एक Raft term, एक डेटाबेस sequence।

client संरक्षित संसाधन पर हर request में अपना token शामिल करता है। संसाधन, प्रति संरक्षित वस्तु, अपने द्वारा स्वीकृत सबसे ऊँचा token रखता है। यह एक request केवल तभी लागू करता है जब request का token उस संग्रहीत मान से बड़ा या बराबर हो, साथ में संग्रहीत मान अपडेट करते हुए, और अन्यथा request अस्वीकार करता है। जाँच और write एक atomic चरण होने चाहिए, आमतौर पर एक सशर्त अपडेट।

अब समस्या फिर से चलाएँ। A token 33 प्राप्त करता है। B बाद में token 34 प्राप्त करता है और उससे लिखता है; भंडार 34 रिकॉर्ड करता है। A जागता है और token 33 से लिखता है। भंडार 33 < 34 देखता है और write अस्वीकार करता है। A जानता है कि उसने lock खो दिया है और रुकता है। B की file अक्षुण्ण है।

प्रतिभागी हैं:

- **Token जारीकर्ता**: lock या lease सर्विस; प्रति lock सख़्ती से बढ़ते tokens की गारंटी देती है।
- **Client**: lock प्राप्त करता है, token प्राप्त करता है, और उसे हर write के साथ भेजता है।
- **संरक्षित संसाधन**: प्रति वस्तु देखा सबसे ऊँचा token संग्रहीत करता है और पुराने tokens atomic रूप से अस्वीकार करता है।
- **Token**: एक पूर्णांक, या (term, sequence) जैसा एक tuple, एक पूर्ण क्रम के साथ।

## संरचना

```mermaid
sequenceDiagram
    participant A as Exporter A
    participant L as Lock service
    participant B as Exporter B
    participant S as Settlement store
    A->>L: acquire lock
    L-->>A: granted, token 33
    Note over A: long pause, lease expires
    B->>L: acquire lock
    L-->>B: granted, token 34
    B->>S: write file, token 34
    S-->>B: ok (highest = 34)
    A->>S: write file, token 33
    S-->>A: rejected, 33 < 34
```

lock सर्विस tokens जारी करने वाला एकमात्र पक्ष है, और वह उन्हें केवल बढ़ाती है। भंडार उन्हें लागू करने वाला एकमात्र पक्ष है। कोई भी घड़ियों पर निर्भर नहीं, और किसी को यह जानने की ज़रूरत नहीं कि A रुका था, विभाजित था, या बस धीमा था: एक नया token उपयोग होने के बाद एक पुराना token हमेशा मना किया जाता है।

## उदाहरण

निम्न TypeScript दोनों भूमिकाओं के लिए PostgreSQL उपयोग करता है, जो कई टीमों के लिए यथार्थवादी है: एक sequence वाली एक `locks` table tokens जारी करती है, और `settlement_files` table उन्हें लागू करती है। वही structure tokens के रूप में etcd revisions या ZooKeeper zxids और सशर्त writes का समर्थन करने वाले किसी भी भंडार के साथ काम करता है।

```typescript
export interface SqlClient {
  query<Row>(sql: string, params?: unknown[]): Promise<Row[]>;
}

export interface Grant { name: string; owner: string; token: bigint }

export class StaleTokenError extends Error {
  constructor(public readonly fileId: string, public readonly token: bigint) {
    super(`write to ${fileId} rejected: token ${token} is older than the latest accepted`);
    this.name = "StaleTokenError";
  }
}

// Schema:
//   CREATE SEQUENCE lock_tokens;
//   CREATE TABLE locks (name text PRIMARY KEY, owner text NOT NULL, token bigint NOT NULL, expires_at timestamptz NOT NULL);
//   CREATE TABLE settlement_files (id text PRIMARY KEY, body text NOT NULL, fencing_token bigint NOT NULL);

export class LeaseLockService {
  constructor(private readonly db: SqlClient) {}

  /** Grants the lock with a fresh, strictly higher token, or returns undefined if it is held. */
  async acquire(name: string, ttlMs: number): Promise<Grant | undefined> {
    const owner = crypto.randomUUID();
    const rows = await this.db.query<{ token: string }>(
      `INSERT INTO locks (name, owner, token, expires_at)
       VALUES ($1, $2, nextval('lock_tokens'), now() + $3 * interval '1 millisecond')
       ON CONFLICT (name) DO UPDATE
         SET owner = EXCLUDED.owner, token = EXCLUDED.token, expires_at = EXCLUDED.expires_at
         WHERE locks.expires_at < now()
       RETURNING token::text AS token`,
      [name, owner, ttlMs],
    );
    return rows[0] ? { name, owner, token: BigInt(rows[0].token) } : undefined;
  }
}

export class SettlementStore {
  constructor(private readonly db: SqlClient) {}

  /** Writes only if no newer token has already written this file. */
  async writeFile(fileId: string, body: string, token: bigint): Promise<void> {
    const rows = await this.db.query<{ id: string }>(
      `INSERT INTO settlement_files (id, body, fencing_token)
       VALUES ($1, $2, $3)
       ON CONFLICT (id) DO UPDATE
         SET body = EXCLUDED.body, fencing_token = EXCLUDED.fencing_token
         WHERE settlement_files.fencing_token <= EXCLUDED.fencing_token
       RETURNING id`,
      [fileId, body, token.toString()],
    );
    if (rows.length === 0) throw new StaleTokenError(fileId, token);
  }
}
```

exporter एक अनुदान प्राप्त करता है और हर write पर अपना token देता है। अगर write अस्वीकार होता है, तो exporter निश्चित रूप से जानता है कि किसी और के पास एक नया lock है, और रुकता है।

```typescript
declare const db: SqlClient;
declare function buildSettlementFile(hour: string): Promise<string>;

const lockService = new LeaseLockService(db);
const store = new SettlementStore(db);

export async function exportSettlement(hour: string): Promise<"written" | "skipped" | "fenced"> {
  const grant = await lockService.acquire(`settlement:${hour}`, 30_000);
  if (!grant) return "skipped";

  const body = await buildSettlementFile(hour); // may take a while; we might pause here

  try {
    await store.writeFile(`settlement-${hour}`, body, grant.token);
    return "written";
  } catch (error) {
    if (error instanceof StaleTokenError) {
      console.warn(`exporter fenced off for ${hour}: a newer holder has written`);
      return "fenced";
    }
    throw error;
  }
}
```

भंडार `<` के बजाय `<=` उपयोग करता है ताकि एक धारक अपने token से एक ही file कई बार लिख सके, उदाहरण के लिए टुकड़ों में या पुनःप्रयास पर। क्योंकि तुलना और अपडेट एक statement में होते हैं, जाँच और write के बीच कोई window नहीं, जो ठीक वह window है जिसने केवल-lock डिज़ाइन तोड़ा।

## कब उपयोग करें

- एक [डिस्ट्रिब्यूटेड लॉक](../डिस्ट्रिब्यूटेड-लॉक/) या [लीज़](../लीज़/) ऐसे डेटा की रक्षा करता है जिसका भ्रष्टाचार अस्वीकार्य होगा, केवल दोहराया काम नहीं।
- [प्राइमरी-रेप्लिका रेप्लिकेशन](../प्राइमरी-रेप्लिका-रेप्लिकेशन/) में failover के बाद, एक हटाए गए primary को writes स्वीकार करने या भेजने से रोकने के लिए।
- [लीडर चुनाव](../लीडर-चुनाव/) से चुना एक leader साझा भंडारण पर लिखता है, और एक पुराना leader अभी भी चल रहा हो सकता है।
- संरक्षित संसाधन आपके नियंत्रण में है और एक संख्या संग्रहीत और atomic रूप से तुलना कर सकता है।
- लेखक अप्रत्याशित अवधियों के लिए रुक सकते हैं: garbage-collected runtimes, virtual machines, व्यस्त hosts पर containers।

## कब उपयोग न करें

- lock केवल दोहराया काम रोकता है, और काम idempotent है। इसके बजाय ऑपरेशन को एक [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) बनाएँ और token plumbing छोड़ें।
- संसाधन tokens नहीं जाँच सकता, जैसे एक तृतीय-पक्ष API जिसे आप नियंत्रित नहीं करते। fencing वहाँ मदद नहीं कर सकता; आपको idempotency keys, मिलान, या एक अलग डिज़ाइन चाहिए।
- एक अकेला डेटाबेस पहले से लेखकों को क्रमबद्ध करता है। एक version column के साथ [ऑप्टिमिस्टिक कॉनकरेंसी कंट्रोल](../ऑप्टिमिस्टिक-कॉनकरेंसी-कंट्रोल/) एक अलग lock सर्विस के बिना प्रति row वही सुरक्षा देता है।
- token जारीकर्ता स्वयं सुरक्षित नहीं। एक lock सर्विस से tokens जो एक ही lock दो बार दे सकती है, जैसे asynchronous failover वाला एक अकेला node, बढ़ने की गारंटी नहीं रखते।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| विरामों और देरी के बावजूद lock-आधारित अपवर्जन को सुरक्षित बनाता है | हर संरक्षित संसाधन को tokens संग्रहीत और जाँचने होंगे |
| समकालिक घड़ियों की ज़रूरत नहीं | आपके नियंत्रण के बाहर के संसाधनों की रक्षा नहीं कर सकता |
| संसाधन पर सरल, स्थानीय जाँच | एक ऐसी lock सर्विस चाहिए जो सख़्ती से बढ़ती संख्याएँ जारी करे |
| बासी धारक निश्चित रूप से जानते हैं कि उन्होंने lock खो दिया | tokens को client और भंडारण के बीच हर परत से बहना होगा |
| वही तंत्र leader failover के बाद डेटा की रक्षा करता है | अस्वीकृति से पहले बासी धारक द्वारा किया काम व्यर्थ है |

केंद्रीय तनाव इस बारे में है कि सुरक्षा कहाँ रहती है। एक lock एक client-पक्ष वादा है: “मुझे लगता है कि मैं इसे पकड़े हूँ”। एक fencing token उस वादे को एक सर्वर-पक्ष जाँच में बदलता है: “मैं केवल नवीनतम धारक स्वीकार करूँगा”। वह बदलाव ही इसे सही बनाता है, और वही इसे दख़ल देने वाला भी बनाता है, क्योंकि संरक्षित पथ के हर संसाधन को भाग लेना होगा। व्यवहार में इसका मतलब है fencing को उन कुछ संसाधनों पर लागू करना जहाँ एक बासी write एक आपदा है, और बाक़ी के लिए idempotency पर निर्भर रहना।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **lock सर्विस का अपना counter उपयोग करें।** lock key का etcd revision, ZooKeeper का zxid या znode वर्ज़न, और एक Raft term पहले से सहमति के तहत एकरस रूप से बढ़ते हैं। एक wall clock से tokens न बनाएँ।
- **tokens को प्रति lock सीमित करें।** असंबंधित locks के पार tokens की तुलना अर्थहीन है; प्रति संरक्षित वस्तु देखा सबसे ऊँचा token संग्रहीत करें।
- **जाँच-और-write को atomic बनाएँ।** संग्रहीत token का एक अलग read और फिर एक write race को फिर से लाता है।
- **हर hop से प्रसारित करें।** अगर client एक queue या दूसरी सर्विस के ज़रिए लिखता है, तो token को संदेश के साथ यात्रा करनी होगी और अंतिम भंडार पर जाँचा जाना होगा।
- **समाप्ति प्रबंधन के साथ जोड़ें।** नवीनीकरण विफल होने पर clients को फिर भी काम रोकना चाहिए; fencing सुरक्षा जाल है, अच्छे व्यवहार का विकल्प नहीं।
- **replicas के लिए fencing।** failover में, नए primary का term या epoch token के रूप में कार्य करता है, और replicas या भंडारण nodes पुराने terms के writes अस्वीकार करते हैं। यही [जनरेशन क्लॉक](../जनरेशन-क्लॉक/) वर्णित करता है।
- **inject किए विरामों से टेस्ट करें।** एक client को जमाएँ (उदाहरण के लिए SIGSTOP से), उसकी lease समाप्त होने दें, उसे फिर शुरू करें, और assert करें कि भंडार उसके writes अस्वीकार करता है।

## ज्ञात उपयोग

- गूगल की Chubby lock सर्विस sequencers जारी करती है जिन्हें clients सर्वरों को देते हैं, जो कार्य करने से पहले उन्हें जाँचते हैं।
- अपाचे ज़ूकीपर के zxid और znode वर्ज़न आमतौर पर fencing tokens के रूप में उपयोग होते हैं, जैसा Kleppmann वर्णित करते हैं।
- ईटीसीडी revisions उसकी leases और locks के लिए fencing tokens के रूप में कार्य करते हैं।
- एचडीएफ़एस NameNode उच्च उपलब्धता Quorum Journal Manager epoch संख्याएँ उपयोग करता है ताकि journal nodes एक पिछले सक्रिय NameNode के writes अस्वीकार करें।
- अपाचे काफ़्का बासी controllers और partition leaders के requests अस्वीकार करने के लिए controller और leader epochs उपयोग करता है।

## संबंधित पैटर्न

- [डिस्ट्रिब्यूटेड लॉक](../डिस्ट्रिब्यूटेड-लॉक/): सामान्य परिस्थितियों में परस्पर अपवर्जन देता है; fencing इसे विरामों और देरी के तहत सुरक्षित बनाता है।
- [लीज़](../लीज़/): वह समय-सीमित अनुदान जिसकी समाप्ति वह अंतराल बनाती है जिसे fencing बंद करता है।
- [जनरेशन क्लॉक](../जनरेशन-क्लॉक/): cluster-स्तर समकक्ष, एक एकरस रूप से बढ़ता epoch जो हर नए leader को चिह्नित करता है।
- [लीडर चुनाव](../लीडर-चुनाव/): एक नए leader का term उसके fencing token के रूप में कार्य करता है।
- [ऑप्टिमिस्टिक कॉनकरेंसी कंट्रोल](../ऑप्टिमिस्टिक-कॉनकरेंसी-कंट्रोल/): एक प्रति-record वर्ज़न जाँच; समान यांत्रिकी, लेकिन यह lock धारकों को क्रमबद्ध करने के बजाय किसी भी समवर्ती बदलाव का पता लगाता है।
- [प्राइमरी-रेप्लिका रेप्लिकेशन](../प्राइमरी-रेप्लिका-रेप्लिकेशन/): failover के बाद एक हटाए गए primary को रोकने के लिए fencing उपयोग करता है।
- [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/): सस्ता विकल्प जब दोहराया निष्पादन हानिरहित हो।

## संदर्भ और आगे पढ़ने के लिए

- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, अध्याय 8, “The Trouble with Distributed Systems”, खंड “The Truth Is Defined by the Majority”। <https://dataintensive.net/>
- Martin Kleppmann, “How to do distributed locking”, 2016। <https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html>
- Mike Burrows, “The Chubby lock service for loosely-coupled distributed systems”, 7th USENIX Symposium on Operating Systems Design and Implementation (OSDI), 2006। <https://www.usenix.org/legacy/event/osdi06/tech/burrows.html>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023; “Generation Clock” पैटर्न martinfowler.com पर online है। <https://martinfowler.com/articles/patterns-of-distributed-systems/generation.html>
- Unmesh Joshi, “Lease”, Patterns of Distributed Systems, martinfowler.com। <https://martinfowler.com/articles/patterns-of-distributed-systems/time-bound-lease.html>
- Salvatore Sanfilippo, “Is Redlock safe?”, antirez.com, 2016। एक lock सर्विस को कितने fencing की ज़रूरत है इस पर एक प्रतिवाद। <http://antirez.com/news/101>
- etcd, “API reference: concurrency”, etcd दस्तावेज़ीकरण। <https://etcd.io/docs/v3.5/dev-guide/api_concurrency_reference_v3/>
- Wikipedia, “Fencing (computing)”। <https://en.wikipedia.org/wiki/Fencing_(computing)>
