---
title: कनेक्शन पूल
slug: कनेक्शन-पूल
category: data
kind: pattern
summary: खुले डेटाबेस या network connections का एक सीमित समूह रखें और उन्हें अनुरोधों को उधार दें, कार्य की हर इकाई के लिए एक connection खोलने और बंद करने के बजाय।
aliases:
  - कनेक्शन पूल
  - संयोजन पूल
  - डेटाबेस कनेक्शन पूल
  - कनेक्शन पूलिंग
  - Connection Pool
  - Database Connection Pool
  - Connection Pooling
tags:
  - performance
  - resource-management
  - databases
  - concurrency
related:
  - ऑब्जेक्ट-पूल
  - थ्रेड-पूल
  - बल्कहेड
  - टाइमआउट
  - रिसोर्स-एक्विज़िशन-इज़-इनिशियलाइज़ेशन
  - बैकप्रेशर
  - सर्किट-ब्रेकर
  - लीज़
---
# कनेक्शन पूल

## सारांश

एक connection pool एक डेटाबेस या दूसरे server से पहले से खुले connections की एक छोटी संख्या रखता है और उन्हें कार्य की एक इकाई की अवधि के लिए callers को उधार देता है। जब caller समाप्त करता है, तो connection बंद होने के बजाय pool में वापस जाता है। pool सीमित करता है कि कितने connections मौजूद हैं, सभी व्यस्त होने पर callers को (एक timeout के साथ) प्रतीक्षा करवाता है, और ख़राब हो चुके connections को चुपचाप बदल देता है।

## अन्य नाम

डेटाबेस कनेक्शन पूल (database connection pool), कनेक्शन पूलिंग (connection pooling)। एक अलग प्रक्रिया में रहने वाले pools, जैसे PostgreSQL के लिए PgBouncer या MySQL के लिए ProxySQL, बाहरी poolers या connection proxies कहलाते हैं।

## उद्देश्य

connections स्थापित करने की ऊँची लागत को परिशोधित करें, और एक client द्वारा खोले जा सकने वाले समवर्ती connections की संख्या सीमित करें, ताकि server अधिभार से सुरक्षित रहे और हर अनुरोध केवल उस query के लिए भुगतान करे जो वह चलाता है।

## समस्या

आपकी ऑर्डर सर्विस Node.js पर चलती है और PostgreSQL से बात करती है। पहला version हर HTTP अनुरोध की शुरुआत में एक connection खोलता है और अंत में उसे बंद करता है। हल्के भार में कोई ध्यान नहीं देता।

फिर एक marketing अभियान traffic तिगुना करता है। हर नए PostgreSQL connection का मतलब एक TCP handshake, एक TLS handshake, प्रमाणीकरण, और server का एक नई backend प्रक्रिया fork करना है: आसानी से कई milliseconds, क्षेत्रों के पार अधिक। 1-millisecond query की ज़रूरत वाले अनुरोध अब अपना अधिकांश समय connect करने में बिताते हैं। बदतर, कोई सीमा नहीं। 800 समवर्ती अनुरोधों पर सर्विस 800 connections रखने की कोशिश करती है; डेटाबेस का `max_connections` 200 है, इसलिए बाक़ी “too many clients” के साथ विफल होते हैं। आठ सर्विस instances में से हर एक का वही व्यवहार है, और वे उन्हीं 200 slots के लिए प्रतिस्पर्धा करते हैं। डेटाबेस, अब सैकड़ों प्रक्रियाएँ चलाते हुए जो अधिकतर प्रतीक्षा करती हैं, सबके लिए धीमा होता है, उन रिपोर्टिंग jobs सहित जिनका अभियान से कोई लेना-देना नहीं था।

यहाँ दो समस्याएँ उलझी हैं: connect करना महँगा है, और असीमित connect करना ख़तरनाक है। एक connection pool दोनों को संबोधित करता है।

## संदर्भ और प्रभावी कारक

- **connections बनाना महँगा है।** network round trips, encryption, प्रमाणीकरण, और server-पक्ष प्रक्रिया या memory आवंटन जुड़ते जाते हैं।
- **connections रखना भी महँगा है।** हर खुला connection server पर memory उपभोग करता है; PostgreSQL हर एक को एक प्रक्रिया समर्पित करता है।
- **servers की कठोर सीमाएँ हैं।** डेटाबेस अपनी कॉन्फ़िगर की गई अधिकतम से परे connections अस्वीकार करता है, और उससे काफ़ी पहले ख़राब होता है।
- **माँग अचानक बढ़ती है।** traffic spikes को थोड़ी देर कतार में लगना चाहिए, तुरंत विफल होना या connections गुणा करना नहीं।
- **connections बासी हो जाते हैं।** firewalls निष्क्रिय connections गिराते हैं, servers restart होते हैं, और failovers primary को स्थानांतरित करते हैं।
- **connections स्थिति ले जाते हैं।** session settings, अस्थायी tables, खुले transactions, और prepared statements एक उधारकर्ता से अगले तक रिस सकते हैं।

## समाधान

connections पहले से (या आलस्य से, एक सीमा तक) बनाएँ और उन्हें एक pool में रखें। callers एक connection **प्राप्त** करते हैं, उसका उपयोग करते हैं, और उसे **छोड़ते** हैं। pool लागू करता है:

- **एक अधिकतम आकार।** एक समय में `max` से अधिक connections मौजूद नहीं होते।
- **एक timeout के साथ एक प्रतीक्षा कतार।** जब सभी connections व्यस्त हों, तो callers first-in, first-out क्रम में प्रतीक्षा करते हैं; अगर `acquireTimeoutMs` के भीतर कोई मुक्त नहीं होता, तो caller को हमेशा प्रतीक्षा करने के बजाय एक त्रुटि मिलती है।
- **सत्यापन।** उधार देने से पहले या समय-समय पर, pool जाँचता है कि एक connection अभी भी जीवित है, और अगर नहीं तो उसे त्याग देता है।
- **निष्क्रिय निष्कासन और अधिकतम जीवनकाल।** बहुत देर निष्क्रिय, या एक निर्धारित जीवनकाल से पुराने connections बंद और बदले जाते हैं, ताकि pool bursts के बाद सिकुड़े और DNS या failover बदलाव पकड़े।
- **वापसी पर reset।** connection को एक स्वच्छ स्थिति में लौटाया जाता है, उदाहरण के लिए एक खुले transaction को rollback करके।

प्रतिभागी हैं:

- **Pool**: connections, सीमाओं, और प्रतीक्षा कतार का स्वामी।
- **Connection factory**: connections बनाता, मान्य करता, और नष्ट करता है।
- **Pooled connection**: वास्तविक connection, साथ में निर्माण समय और अंतिम उपयोग जैसा metadata।
- **उधारकर्ता**: अनुरोध handler या job जिसे कार्य की एक इकाई के लिए एक connection चाहिए।

एक connection pool विशेष गुणों वाले एक प्रकार के object के लिए [ऑब्जेक्ट पूल](../ऑब्जेक्ट-पूल/) पैटर्न का एक विशेषीकरण है: बनाने में महँगा, नाज़ुक, स्थितिपूर्ण, और एक दूरस्थ server द्वारा सीमित। यह एक प्रकार का [बल्कहेड](../बल्कहेड/) भी है, क्योंकि इसका अधिकतम आकार सीमित करता है कि कोई एक सर्विस डेटाबेस का कितना उपभोग कर सकती है। यह एक [थ्रेड पूल](../थ्रेड-पूल/) से भिन्न है, जो कार्य निष्पादित करने वाले workers को pool करता है; एक connection pool उन चैनलों को pool करता है जिनसे वे workers बात करते हैं।

## संरचना

```mermaid
sequenceDiagram
    participant H as Request handler
    participant P as Pool
    participant F as Connection factory
    participant DB as Database
    H->>P: acquire()
    alt idle connection available
        P-->>H: connection
    else below max size
        P->>F: create()
        F->>DB: connect, authenticate
        F-->>P: new connection
        P-->>H: connection
    else pool exhausted
        P-->>P: enqueue waiter (with timeout)
    end
    H->>DB: query
    H->>P: release(connection)
    P-->>P: hand to next waiter or mark idle
```

handler कभी सीधे एक connection नहीं खोलता या बंद करता। अगर एक निष्क्रिय connection मौजूद है, तो उसे वह लगभग बिना लागत के मिलता है। अगर pool अपनी सीमा से नीचे है, तो pool एक नया बनाता है। अगर pool भरा है, तो handler कतार में प्रतीक्षा करता है, और या तो अगला छोड़ा गया connection पाता है या time out होता है। छोड़ना या तो connection को सीधे अगले प्रतीक्षक को सौंपता है या उसे निष्क्रिय चिह्नित करता है।

## उदाहरण

अधिकांश drivers एक pool के साथ आते हैं, और आपको उसे उपयोग करना चाहिए। एक छोटा pool लिखना दिखाता है कि महत्वपूर्ण निर्णय कहाँ हैं। यह सामान्य pool एक factory के ज़रिए किसी भी connection प्रकार के साथ काम करता है।

```typescript
export interface ConnectionFactory<C> {
  create(): Promise<C>;
  destroy(conn: C): Promise<void>;
  validate(conn: C): Promise<boolean>;
}

export interface PoolOptions {
  max: number;
  acquireTimeoutMs: number;
  idleTimeoutMs: number;
  maxLifetimeMs: number;
}

export class PoolTimeoutError extends Error {
  constructor(waitedMs: number) {
    super(`Timed out after ${waitedMs} ms waiting for a connection`);
    this.name = "PoolTimeoutError";
  }
}

interface Entry<C> { conn: C; createdAt: number; lastUsedAt: number }
interface Waiter<C> { resolve: (e: Entry<C>) => void; reject: (err: Error) => void; timer: ReturnType<typeof setTimeout> }

export class ConnectionPool<C> {
  private readonly idle: Entry<C>[] = [];
  private readonly waiters: Waiter<C>[] = [];
  private total = 0; // idle + in use + being created
  private readonly reaper: ReturnType<typeof setInterval>;

  constructor(private readonly factory: ConnectionFactory<C>, private readonly options: PoolOptions) {
    this.reaper = setInterval(() => void this.evictIdle(), Math.min(options.idleTimeoutMs, 30_000));
    this.reaper.unref?.();
  }

  async use<T>(work: (conn: C) => Promise<T>): Promise<T> {
    const entry = await this.acquire();
    let healthy = true;
    try {
      return await work(entry.conn);
    } catch (error) {
      healthy = await this.factory.validate(entry.conn).catch(() => false);
      throw error;
    } finally {
      if (healthy) this.release(entry);
      else void this.discard(entry);
    }
  }

  private async acquire(): Promise<Entry<C>> {
    while (this.idle.length > 0) {
      const entry = this.idle.pop()!; // most recently used first keeps hot connections warm
      if (this.expired(entry)) { void this.discard(entry); continue; }
      return entry;
    }
    if (this.total < this.options.max) {
      this.total++;
      try {
        const now = Date.now();
        return { conn: await this.factory.create(), createdAt: now, lastUsedAt: now };
      } catch (error) {
        this.total--;
        throw error;
      }
    }
    return new Promise<Entry<C>>((resolve, reject) => {
      const waiter: Waiter<C> = {
        resolve,
        reject,
        timer: setTimeout(() => {
          const index = this.waiters.indexOf(waiter);
          if (index < 0) return; // already served
          this.waiters.splice(index, 1);
          reject(new PoolTimeoutError(this.options.acquireTimeoutMs));
        }, this.options.acquireTimeoutMs),
      };
      this.waiters.push(waiter);
    });
  }

  private release(entry: Entry<C>): void {
    entry.lastUsedAt = Date.now();
    const waiter = this.waiters.shift();
    if (waiter) {
      clearTimeout(waiter.timer);
      waiter.resolve(entry);
    } else {
      this.idle.push(entry);
    }
  }

  private async discard(entry: Entry<C>): Promise<void> {
    this.total--;
    await this.factory.destroy(entry.conn).catch(() => undefined);
    if (this.waiters.length > 0 && this.total < this.options.max) {
      // Capacity freed while callers wait: create a replacement and hand it over.
      this.total++;
      this.factory.create().then(
        (conn) => { const now = Date.now(); this.release({ conn, createdAt: now, lastUsedAt: now }); },
        () => { this.total--; },
      );
    }
  }

  private expired(entry: Entry<C>): boolean {
    const now = Date.now();
    return now - entry.createdAt > this.options.maxLifetimeMs || now - entry.lastUsedAt > this.options.idleTimeoutMs;
  }

  private async evictIdle(): Promise<void> {
    const keep = this.idle.filter((e) => !this.expired(e));
    const drop = this.idle.filter((e) => this.expired(e));
    this.idle.splice(0, this.idle.length, ...keep);
    await Promise.all(drop.map((e) => this.discard(e)));
  }

  async close(): Promise<void> {
    clearInterval(this.reaper);
    for (const w of this.waiters.splice(0)) { clearTimeout(w.timer); w.reject(new Error("Pool closed")); }
    await Promise.all(this.idle.splice(0).map((e) => this.discard(e)));
  }
}
```

यहाँ यह एक ऑर्डर सर्विस में एक डेटाबेस driver के कच्चे connection को लपेटता है। `use` helper release की गारंटी देता है तब भी जब कार्य throw करता है, जो किसी भी pool API का अकेला सबसे महत्वपूर्ण गुण है।

```typescript
interface DbConnection {
  query<R>(sql: string, params?: unknown[]): Promise<{ rows: R[] }>;
  end(): Promise<void>;
}
declare function openConnection(url: string): Promise<DbConnection>;

const pool = new ConnectionPool<DbConnection>(
  {
    create: () => openConnection(process.env.DATABASE_URL!),
    destroy: (c) => c.end(),
    validate: async (c) => {
      try { await c.query("SELECT 1"); return true; } catch { return false; }
    },
  },
  { max: 10, acquireTimeoutMs: 2_000, idleTimeoutMs: 60_000, maxLifetimeMs: 30 * 60_000 },
);

export async function getOrderTotal(orderId: string): Promise<number> {
  return pool.use(async (db) => {
    const { rows } = await db.query<{ total_cents: string }>(
      "SELECT sum(quantity * unit_price_cents) AS total_cents FROM order_lines WHERE order_id = $1",
      [orderId],
    );
    return Number(rows[0]?.total_cents ?? 0);
  });
}

export async function placeOrder(orderId: string, customerId: string): Promise<void> {
  await pool.use(async (db) => {
    await db.query("BEGIN");
    try {
      await db.query("INSERT INTO orders (id, customer_id) VALUES ($1, $2)", [orderId, customerId]);
      await db.query("COMMIT");
    } catch (error) {
      await db.query("ROLLBACK"); // never return a connection mid-transaction
      throw error;
    }
  });
}
```

आकार पर ध्यान दें: 10, 100 नहीं। आठ instances के साथ, वह 80 connections है, डेटाबेस की सीमा से आराम से नीचे, और cores की एक मामूली संख्या वाले डेटाबेस को संतृप्त करने के लिए पर्याप्त। दो-सेकंड का acquire timeout pool थकावट को एक तेज़, दृश्यमान त्रुटि में बदलता है जिसे एक caller एक “503 Service Unavailable” response पर map कर सकता है, अनुरोधों के अनिश्चित काल तक ढेर होने के बजाय।

## कब उपयोग करें

- कोई भी सर्विस जो समवर्ती भार में एक relational डेटाबेस, एक cache server, या महँगे connection setup वाले दूसरे protocol से बात करती है।
- आपको सीमित करना है कि हर instance कितने connections खोलता है, ताकि सभी instances का कुल server की सीमा से नीचे रहे।
- अनुरोध latency मायने रखती है और connection setup उसका एक उल्लेखनीय अंश है।
- कार्य की कई छोटी इकाइयों (वेब अनुरोध, कतार संदेश) में से हर एक को संक्षेप में एक connection चाहिए।
- कई clients द्वारा साझा एक डेटाबेस के सामने, एक बाहरी pooler के रूप में, हज़ारों client connections को कुछ सौ server connections पर multiplex करने के लिए।

## कब उपयोग न करें

- अल्पकालिक scripts और command-line उपकरण जो एक query चलाते और बाहर निकलते हैं; एक अकेला connection सरल है।
- कई अल्पकालिक instances वाले serverless फ़ंक्शन: प्रति instance एक in-process pool connections को गुणा करता है; इसके बजाय एक बाहरी pooler या एक डेटा API उपयोग करें।
- protocols जो एक connection पर कई अनुरोधों को multiplex करते हैं, जैसे HTTP/2 या gRPC; एक या कुछ दीर्घकालिक connections आमतौर पर पर्याप्त हैं, और client libraries उन्हें प्रबंधित करती हैं।
- कार्यभार जिन्हें लंबे समय तक समर्पित session स्थिति चाहिए, जैसे एक लंबे चलने वाला migration या एक `LISTEN` subscription; pool के बाहर एक समर्पित connection उपयोग करें।
- धीमी queries के समाधान के रूप में। एक संतृप्त डेटाबेस के सामने एक बड़ा pool सब कुछ धीमा बनाता है; queries ठीक करें या डेटाबेस को स्केल करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| अनुरोध पथ से connection setup हटाता है | निष्क्रिय connections अप्रयुक्त होने पर भी server संसाधन रखते हैं |
| प्रति client instance server पर भार सीमित करता है | एक ख़राब आकार का pool या तो callers को भूखा रखता है या server को अधिभारित करता है |
| bursts को विफल करने के बजाय थोड़ी देर कतार में लगाता है | प्रतीक्षा latency जोड़ती है जिसे metrics के बिना देखना कठिन हो सकता है |
| टूटे connections को पारदर्शी रूप से बदलता है | reset न होने पर session स्थिति उधारकर्ताओं के बीच रिस सकती है |
| metrics और back-pressure के लिए एक स्वाभाविक बिंदु देता है | रिसे (कभी न छोड़े गए) connections pool को धीरे-धीरे और चुपचाप थका देते हैं |

केंद्रीय तनाव pool आकार है। बहुत छोटा और अनुरोध कतार में लगते हैं जबकि डेटाबेस निष्क्रिय बैठा है; बहुत बड़ा और डेटाबेस अपना समय सैकड़ों अधिकतर-प्रतीक्षारत sessions के बीच context-switching में बिताता है, जो हर query को धीमा बनाता है। प्रति-सहज पाठ, HikariCP project के “About Pool Sizing” लेख में अच्छी तरह समझाया गया, यह है कि एक डेटाबेस अपने CPU cores और disks द्वारा सीमित है, इसलिए सक्रिय connections की इष्टतम कुल संख्या छोटी है, अक्सर core गिनती के कुछ गुना। पहले अनुमान के लिए [Little's law](https://en.wikipedia.org/wiki/Little%27s_law) उपयोग करें (आवश्यक connections मोटे तौर पर अनुरोध दर गुणा औसत समय है जो हर अनुरोध एक connection रखता है), फिर acquire प्रतीक्षा समय और डेटाबेस भार मापें और समायोजित करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **हमेशा एक `finally` में छोड़ें।** एक `use(fn)` या callback-शैली API, [रिसोर्स एक्विज़िशन इज़ इनिशियलाइज़ेशन](../रिसोर्स-एक्विज़िशन-इज़-इनिशियलाइज़ेशन/) की भावना में, सादे `acquire` और `release` से बेहतर रिसाव रोकती है। development में रिसाव पहचान (एक चेतावनी जब एक connection एक सीमा से अधिक देर रखा जाता है) सक्षम करें।
- **एक acquire timeout सेट करें।** हमेशा प्रतीक्षा करना डेटाबेस परेशानी को आपकी सर्विस में thread या memory थकावट में बदलता है। इसे एक query [टाइमआउट](../टाइमआउट/) के साथ जोड़ें।
- **connections का वैश्विक बजट बनाएँ।** सभी instances, workers, और पृष्ठभूमि jobs में `max` का योग करें, और इसे प्रशासन और migrations के लिए गुंजाइश के साथ server की सीमा से नीचे रखें।
- **infrastructure timeouts से छोटा एक अधिकतम जीवनकाल सेट करें।** load balancers, NAT gateways, और firewalls निष्क्रिय connections चुपचाप गिराते हैं। उससे पहले, और failovers के बाद, connections सेवानिवृत्त करना पहली query पर “connection reset” त्रुटियों से बचाता है।
- **session स्थिति reset करें।** वापसी पर खुले transactions rollback करें और session settings reset करें। transaction मोड में बाहरी poolers session-स्तरीय prepared statements या advisory locks जैसी session सुविधाएँ संरक्षित नहीं कर सकते, जो कई टीमों को आश्चर्यचकित करता है।
- **metrics देखें।** सक्रिय, निष्क्रिय, और लंबित गिनतियाँ, acquire प्रतीक्षा समय, और timeouts ट्रैक करें। एक निष्क्रिय डेटाबेस के साथ बढ़ता प्रतीक्षा समय का मतलब है pool बहुत छोटा है; एक व्यस्त डेटाबेस के साथ बढ़ता प्रतीक्षा समय का मतलब है pool समस्या नहीं।
- **pool को एक धीमी निर्भरता से बचाएँ।** अलग डेटाबेस या कार्यभारों के लिए अलग pools bulkheads के रूप में कार्य करते हैं; एक [सर्किट ब्रेकर](../सर्किट-ब्रेकर/) callers को एक बंद डेटाबेस के लिए कतार में लगने से रोकता है।
- **pool को एक back-pressure संकेत के रूप में उपयोग करें।** जब acquire time out हो, तो तुरंत पुनः प्रयास करने के बजाय ऊपर की ओर भार कम करें, जैसा [बैकप्रेशर](../बैकप्रेशर/) में वर्णित है।

## ज्ञात उपयोग

- हिकारीसीपी (HikariCP) JDBC के लिए Spring Boot में डिफ़ॉल्ट connection pool है।
- नोड-पोस्टग्रेस (node-postgres) `max`, idle timeout, और connection timeout settings के साथ `pg.Pool` देता है।
- एडीओ.नेट SQL Server और दूसरे providers में प्रति connection string स्वचालित रूप से connections pool करता है।
- पीजीबाउंसर और अमेज़न आरडीएस प्रॉक्सी application के बाहर PostgreSQL connections pool और multiplex करते हैं।
- गो का `database/sql` package हर `sql.DB` handle के अंदर एक pool प्रबंधित करता है, `SetMaxOpenConns` और `SetConnMaxLifetime` से कॉन्फ़िगर किया गया।

## संबंधित पैटर्न

- [ऑब्जेक्ट पूल](../ऑब्जेक्ट-पूल/): सामान्य पैटर्न; एक connection pool सत्यापन, जीवनकाल, और server-पक्ष सीमाएँ जोड़ता है।
- [थ्रेड पूल](../थ्रेड-पूल/): connections के बजाय workers को pool करता है; दोनों का आकार साथ तय करें, क्योंकि हर व्यस्त worker एक connection रख सकता है।
- [बल्कहेड](../बल्कहेड/): प्रति कार्यभार अलग pools विफलताओं और विवाद को अलग करते हैं।
- [टाइमआउट](../टाइमआउट/): एक connection की प्रतीक्षा और उस पर चलने वाली query दोनों को सीमित करता है।
- [रिसोर्स एक्विज़िशन इज़ इनिशियलाइज़ेशन](../रिसोर्स-एक्विज़िशन-इज़-इनिशियलाइज़ेशन/): connection release को scope से बाँधता है, रिसाव रोकता है।
- [बैकप्रेशर](../बैकप्रेशर/): एक थका हुआ pool उत्पादकों को धीमा करने का एक संकेत है।
- [सर्किट ब्रेकर](../सर्किट-ब्रेकर/): विफल हो रहे एक डेटाबेस पर प्रतीक्षा बंद करता है।
- [लीज़](../लीज़/): एक समय-सीमित उधार, जो रिसाव पहचान के साथ एक उधार लिया connection प्रभावी रूप से बन जाता है।

## संदर्भ और आगे पढ़ने के लिए

- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes, और Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006। अध्याय 5 दिखाता है कि गिनती semaphores connection pools जैसे संसाधन pools को कैसे सीमित करते हैं।
- Brett Wooldridge, “About Pool Sizing”, HikariCP wiki। <https://github.com/brettwooldridge/HikariCP/wiki/About-Pool-Sizing>
- node-postgres दस्तावेज़ीकरण, “Pooling”। <https://node-postgres.com/features/pooling>
- PgBouncer दस्तावेज़ीकरण। <https://www.pgbouncer.org/>
- Microsoft, “SQL Server connection pooling (ADO.NET)”। <https://learn.microsoft.com/en-us/dotnet/framework/data/adonet/sql-server-connection-pooling>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, दूसरा संस्करण, Pragmatic Bookshelf, 2018। अवरुद्ध threads और संसाधन pool थकावट को स्थिरता anti-patterns के रूप में चर्चा करती है। <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- PostgreSQL दस्तावेज़ीकरण, “Connections and Authentication” (`max_connections`)। <https://www.postgresql.org/docs/current/runtime-config-connection.html>
- Wikipedia, “Connection pool”। <https://en.wikipedia.org/wiki/Connection_pool>
