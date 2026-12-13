---
title: अनुचित इंस्टैंशिएशन
slug: अनुचित-इंस्टैंशिएशन
category: anti-patterns
kind: anti-pattern
summary: एक ऐसे object का हर अनुरोध पर एक नया instance बनाना जिसे एक बार बनाकर साझा किया जाना है, जैसे एक database pool या HTTP client।
aliases:
  - अनुचित इंस्टैंशिएशन
  - प्रति-अनुरोध क्लाइंट
  - प्रति-कॉल इंस्टैंशिएशन
  - Improper Instantiation
  - Client-per-Request
  - Per-Call Instantiation
tags:
  - performance
  - cloud
  - connection-management
  - resource-management
related:
  - कनेक्शन-पूल
  - ऑब्जेक्ट-पूल
  - सिंगलटन
  - डिपेंडेंसी-इंजेक्शन
  - फ़्लाईवेट
  - लेज़ी-इनिशियलाइज़ेशन
  - बिज़ी-डेटाबेस
  - चैटी-i-o
---
# अनुचित इंस्टैंशिएशन

## सारांश

Improper Instantiation एक महँगे, साझा करने योग्य object, जैसे एक database connection pool, एक HTTP client, एक cloud SDK client, या एक compiled template, को उस कोड पथ के अंदर बनाने की आदत है जो हर अनुरोध के लिए चलता है, और एक पल बाद इसे फेंक देना। हर निर्माण एक setup लागत (sockets, TLS handshakes, authentication, metadata lookups) चुकाता है जिसे object हज़ारों calls में बाँटने के लिए डिज़ाइन किया गया था। हल्के भार में कुछ भी ग़लत नहीं दिखता; वास्तविक भार में सर्विस sockets, connections, या memory से बाहर हो जाती है और latency बिना किसी स्पष्ट कारण के चढ़ती है।

## अन्य नाम

Microsoft का Azure प्रदर्शन antipatterns catalog नाम Improper Instantiation का उपयोग करता है। आप “प्रति-अनुरोध client” (client-per-request), “handler में pool को new करना”, या, .NET दुनिया में, विशिष्ट “प्रति अनुरोध `HttpClient`” समस्या भी सुनेंगे जिसने pattern को प्रसिद्ध बनाया।

## लक्षण

- **throughput CPU से पहले ढहता है।** सर्विस एक मामूली अनुरोध दर पर संतृप्त होती है जबकि CPU और memory ठीक दिखते हैं। सीमा कुछ गिनने योग्य है: sockets, database connections, file handles।
- **socket समाप्ति त्रुटियाँ।** `EADDRNOTAVAIL`, “address already in use”, या “cannot assign requested address” जैसी त्रुटियाँ client की तरफ़ दिखती हैं। हज़ारों sockets `TIME_WAIT` में बैठे हैं, हर एक बंद होने के बाद एक मिनट या अधिक के लिए एक [ephemeral port](https://en.wikipedia.org/wiki/Ephemeral_port) पकड़े।
- **database “too many connections” की रिपोर्ट करता है।** हर अनुरोध ने एक नया pool खोला, इसलिए database एक छोटी, स्थिर संख्या के बजाय समवर्ती अनुरोधों को instances से गुणा के अनुपात में connection गिनती देखता है।
- **पहले byte पर उच्च latency।** traces हर बाहर जाने वाली call पर एक TCP connect और एक TLS handshake दिखाते हैं, जहाँ आपने एक पुन: उपयोग किए [persistent connection](https://en.wikipedia.org/wiki/HTTP_persistent_connection) की अपेक्षा की थी।
- **memory वृद्धि और garbage-collection दबाव।** बड़े objects (pools, parsers, SDK clients के अंदर caches) प्रति अनुरोध आवंटित और त्यागे जाते हैं।
- **load tests पास होते हैं, production विफल होता है।** कम concurrency वाला एक छोटा परीक्षण कभी उन सीमाओं तक नहीं पहुँचता जिन तक एक निरंतर production भार पहुँचता है।

## कारण

- **कॉपी-पेस्ट quick starts।** दस्तावेज़ीकरण अक्सर कुछ पंक्तियों में “एक client बनाएँ, एक call करें” दिखाता है। एक अनुरोध handler में paste करने पर, “बनाएँ” चरण हर बार चलता है।
- **ग़लत जगह सफ़ाई प्रवृत्तियाँ।** जो developers जो कुछ वे बनाते हैं उसे dispose करना सिखाए गए हैं वे हर call के आसपास `try { ... } finally { client.close() }` लिखते हैं, जो एक pool से उधार लिए connection के लिए सही है और pool स्वयं के लिए ग़लत।
- **साझा स्थिति का डर।** कुछ टीमें लंबे समय तक रहने वाले objects से बचती हैं क्योंकि वे एक बार एक thread-safety bug से टकराईं। अधिकांश आधुनिक clients और pools समवर्ती उपयोग के लिए डिज़ाइन किए गए हैं, और उनका दस्तावेज़ीकरण ऐसा कहता है।
- **छिपा निर्माण।** एक helper function या एक transient जीवनकाल वाला एक dependency injection पंजीकरण हर बार resolve होने पर एक नया client बनाता है, इसलिए समस्या call site पर अदृश्य है।
- **serverless और प्रति-आह्वान सोच।** function platforms में, handler के अंदर कोड प्रति आह्वान चलता है, जबकि module-स्तरीय कोड प्रति container एक बार चलता है। client setup को handler में रखना एक सामान्य ग़लती है।

## परिणाम

- **संसाधन समाप्ति।** ephemeral ports, file descriptors, और database connection slots सीमित हैं। उनका समाप्त होना एक प्रदर्शन समस्या को एक outage में बदल देता है।
- **बर्बाद latency।** एक दूरस्थ region के लिए एक TLS handshake दसियों milliseconds की लागत ले सकता है, प्रति connection जीवनकाल एक बार के बजाय हर अनुरोध पर चुकाया।
- **निर्भरताओं पर स्थानांतरित भार।** हर नया pool database को authenticate करता है, जो queries के बजाय connection setup पर CPU खर्च करता है। यह अक्सर एक [बिज़ी डेटाबेस](../बिज़ी-डेटाबेस/) के रूप में दिखता है भले ही queries सस्ती हैं।
- **scale-out के अंतर्गत अप्रत्याशित विफलताएँ।** instances जोड़ना connection गिनती को गुणा करता है, इसलिए बाहर scale करने का “सुधार” database सीमा को जल्दी लाता है।
- **खोए optimizations।** पुन: उपयोग के लिए बने objects अक्सर caches (DNS परिणाम, prepared statements, authentication tokens, schema metadata) रखते हैं जिन्हें कभी गर्म होने का मौका नहीं मिलता।

## उदाहरण

एक inventory सर्विस एक endpoint उजागर करती है जो एक SKU (stock-keeping unit) के लिए stock स्तर लौटाता है। developer handler के अंदर एक PostgreSQL pool बनाता है और पूरा होने पर इसे समाप्त करता है, यह मानते हुए कि यह संसाधनों को व्यवस्थित रखता है।

```typescript
import { createServer } from "node:http";
import { Pool } from "pg";

interface StockLevel {
  sku: string;
  warehouseId: string;
  onHand: number;
}

async function getStockLevels(sku: string): Promise<StockLevel[]> {
  // Anti-pattern: a brand-new pool (and TCP + TLS + auth handshake) per request.
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 10 });
  try {
    const result = await pool.query<{ sku: string; warehouse_id: string; on_hand: number }>(
      "SELECT sku, warehouse_id, on_hand FROM stock WHERE sku = $1",
      [sku],
    );
    return result.rows.map((r) => ({ sku: r.sku, warehouseId: r.warehouse_id, onHand: r.on_hand }));
  } finally {
    await pool.end();
  }
}

async function notifyReorder(sku: string): Promise<void> {
  // Same mistake for HTTP: a new keep-alive agent per call means nothing is ever kept alive.
  const { Agent, request } = await import("node:https");
  const agent = new Agent({ keepAlive: true });
  await new Promise<void>((resolve, reject) => {
    const req = request("https://purchasing.example.com/reorders", { method: "POST", agent }, (res) => {
      res.resume();
      res.on("end", () => resolve());
    });
    req.on("error", reject);
    req.end(JSON.stringify({ sku }));
  });
  agent.destroy();
}

createServer(async (req, res) => {
  const sku = new URL(req.url ?? "/", "http://localhost").searchParams.get("sku") ?? "";
  const levels = await getStockLevels(sku);
  if (levels.every((l) => l.onHand === 0)) await notifyReorder(sku);
  res.writeHead(200, { "content-type": "application/json" });
  res.end(JSON.stringify(levels));
}).listen(8080);
```

प्रति सेकंड 20 अनुरोधों पर यह काम करता है। दस instances में प्रति सेकंड 500 अनुरोधों पर, database प्रति सेकंड हज़ारों connection प्रयास देखता है, हर एक authenticate और नष्ट किया गया, और purchasing सर्विस हर reorder के लिए एक नया TLS handshake देखती है। `max: 10` setting अर्थहीन है, क्योंकि हर pool ठीक एक query की सेवा करता है।

## रीफ़ैक्टर किया गया समाधान

साझा करने योग्य objects को प्रति process एक बार बनाएँ, उन्हें उस कोड को पास करें जिसे उनकी ज़रूरत है, और उन्हें केवल process बंद होने पर बंद करें। pool connections देता है और वापस लेता है; agent calls के बीच sockets खुले रखता है।

```typescript
import { createServer } from "node:http";
import { Agent, request } from "node:https";
import { Pool } from "pg";

interface StockLevel {
  sku: string;
  warehouseId: string;
  onHand: number;
}

// Long-lived, shared, safe for concurrent use. Created once at startup.
class InventoryRepository {
  constructor(private readonly pool: Pool) {}

  async stockFor(sku: string): Promise<StockLevel[]> {
    const result = await this.pool.query<{ sku: string; warehouse_id: string; on_hand: number }>(
      "SELECT sku, warehouse_id, on_hand FROM stock WHERE sku = $1",
      [sku],
    );
    return result.rows.map((r) => ({ sku: r.sku, warehouseId: r.warehouse_id, onHand: r.on_hand }));
  }
}

class PurchasingClient {
  constructor(private readonly agent: Agent, private readonly baseUrl: string) {}

  requestReorder(sku: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const req = request(
        new URL("/reorders", this.baseUrl),
        { method: "POST", agent: this.agent, headers: { "content-type": "application/json" }, timeout: 2_000 },
        (res) => {
          res.resume();
          res.on("end", () => (res.statusCode && res.statusCode < 300 ? resolve() : reject(new Error(`HTTP ${res.statusCode}`))));
        },
      );
      req.on("timeout", () => req.destroy(new Error("reorder request timed out")));
      req.on("error", reject);
      req.end(JSON.stringify({ sku }));
    });
  }
}

// Composition root: the only place that constructs infrastructure.
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 20, idleTimeoutMillis: 30_000 });
const agent = new Agent({ keepAlive: true, maxSockets: 50 });
const inventory = new InventoryRepository(pool);
const purchasing = new PurchasingClient(agent, "https://purchasing.example.com");

const server = createServer(async (req, res) => {
  try {
    const sku = new URL(req.url ?? "/", "http://localhost").searchParams.get("sku") ?? "";
    const levels = await inventory.stockFor(sku);
    if (levels.every((l) => l.onHand === 0)) await purchasing.requestReorder(sku);
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify(levels));
  } catch {
    res.writeHead(503).end();
  }
}).listen(8080);

// Close shared resources once, on shutdown.
process.on("SIGTERM", () => {
  server.close(async () => {
    agent.destroy();
    await pool.end();
  });
});
```

बदलाव छोटे हैं लेकिन वे संसाधन profile को पूरी तरह बदलते हैं:

- pool एक बार, startup पर, एक जानबूझकर आकार के साथ बनाया जाता है। database अब प्रति instance अधिकतम 20 connections देखता है, और आप अंकगणित कर सकते हैं: instances गुणा pool आकार को database की connection सीमा के अंदर फ़िट होना चाहिए।
- बाहर जाने वाला HTTP sockets का पुन: उपयोग करता है, इसलिए TLS handshake प्रति connection एक बार होता है, और `maxSockets` सीमित करता है कि सर्विस purchasing के लिए कितने connections खोल सकती है।
- निर्माण एक स्थान पर रहता है, composition root, जो जीवनकालों को दृश्य और परीक्षण योग्य बनाता है। एक [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/) container के साथ, इन objects को एक transient के बजाय एक singleton जीवनकाल के साथ पंजीकृत करें।
- सफ़ाई अभी भी होती है, लेकिन सही granularity पर: एक बार, जब process बंद होता है।

सुधार को कहीं और लागू करने के लिए कुछ नोट्स:

- **thread safety और जीवनकाल पर client का दस्तावेज़ीकरण पढ़ें।** अधिकांश आधिकारिक SDK clients (databases, object storage, message brokers, और HTTP के लिए) स्पष्ट रूप से कहते हैं कि एक instance का application के जीवन के लिए पुन: उपयोग किया जाना चाहिए। .NET के `HttpClient` के लिए Microsoft का मार्गदर्शन एक प्रसिद्ध उदाहरण है।
- **लंबे समय तक रहने वाले objects में बासी स्थिति पर नज़र रखें।** एक client जो एक बार DNS resolve करता है और connections हमेशा रखता है एक failover पर ध्यान नहीं देगा। connection जीवनकाल या idle timeouts configure करें ताकि connections समय-समय पर recycle हों, प्रति-अनुरोध निर्माण पर लौटने के बजाय।
- **serverless functions में, handler के बाहर initialize करें।** module-स्तरीय कोड प्रति container एक बार चलता है और गर्म आह्वानों में पुन: उपयोग होता है।
- **एक साझा object को वैश्विक परिवर्तनशील स्थिति से भ्रमित न करें।** pool और client साझा करें; अनुरोध-विशिष्ट data (user पहचान, transaction स्थिति) को प्रति-अनुरोध objects में रखें।
- **metrics के साथ इसे साबित करें।** खुले connections, connection निर्माण दर, और `TIME_WAIT` में sockets track करें। सुधार के बाद, स्थिर अवस्था में निर्माण दर लगभग शून्य तक गिरनी चाहिए।

## कब उपयोग करें

प्रति अनुरोध एक object बनाना कभी-कभी सही, जानबूझकर चुनाव है:

- **ऑब्जेक्ट सस्ता है और कोई बाहरी संसाधन नहीं रखता।** वैल्यू ऑब्जेक्ट, छोटे डेटा ट्रांसफ़र ऑब्जेक्ट, और अनुरोध-स्कोप संदर्भ प्रति अनुरोध बनाए जाने के लिए हैं।
- **ऑब्जेक्ट समवर्ती उपयोग के लिए सुरक्षित नहीं है और पूल नहीं किया जा सकता।** कुछ पुराने ड्राइवर या पार्सर प्रति-कॉल स्थिति रखते हैं। इंस्टेंस का एक पूल पसंद करें, लेकिन अगर उपयोग दुर्लभ है, तो प्रति-कॉल निर्माण स्वीकार्य हो सकता है।
- **अलगाव प्रदर्शन से अधिक मायने रखता है।** एक बार की प्रशासनिक स्क्रिप्ट, एक परीक्षण जिसे साझा स्थिति से बचने के लिए एक नया क्लाइंट चाहिए, या एक सुरक्षा सीमा जहाँ प्रति-टेनेंट क्रेडेंशियल कभी नहीं मिलने चाहिए।
- **बहुत कम, विस्फोटक मात्रा।** एक रात्रि जॉब जो तीन कॉल करता है एक लंबे समय तक रहने वाले क्लाइंट से कुछ नहीं पाता, और एक अल्पकालिक पूरे दिन निष्क्रिय कनेक्शन खुले रखने से बचता है।

## कब उपयोग न करें

- **किसी भी गर्म अनुरोध पथ पर।** pools, HTTP clients, SDK clients, और compiled regular expressions या templates process scope पर होने चाहिए।
- **जब object network connections को लपेटता है।** sockets और TLS sessions ठीक वह महँगा संसाधन हैं जिसका पुन: उपयोग करने के लिए एक client मौजूद है।
- **जब आप क्षैतिज रूप से बाहर scale करते हैं।** प्रति-अनुरोध निर्माण connection गिनती को instance गिनती से गुणा करता है और database या port सीमाओं से टकराएगा।
- **गर्म पुन: उपयोग वाले serverless handlers में।** handler के अंदर clients बनाना एक गर्म container के मुख्य लाभ को फेंक देता है।
- **जब library एक singleton जीवनकाल प्रलेखित करती है।** इच्छित जीवनकाल से लड़ना प्रदर्शन समस्याओं और सूक्ष्म bugs दोनों को आमंत्रित करता है।

## संबंधित पैटर्न

- [कनेक्शन पूल](../कनेक्शन-पूल/): वह तंत्र जिसे improper instantiation प्रति अनुरोध एक नया pool बनाकर विफल करता है।
- [ऑब्जेक्ट पूल](../ऑब्जेक्ट-पूल/): महँगे objects के पुन: उपयोग के लिए सामान्य pattern जिन्हें समवर्ती रूप से साझा नहीं किया जा सकता।
- [सिंगलटन](../सिंगलटन/): एक अकेले instance की गारंटी देने का एक तरीका, हालाँकि instance को स्पष्ट रूप से पास करना आमतौर पर एक वैश्विक accessor से साफ़ है।
- [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/): जीवनकालों को स्पष्ट बनाता है; एक client को transient के रूप में पंजीकृत करना एक सामान्य छिपा कारण है।
- [लेज़ी इनिशियलाइज़ेशन](../लेज़ी-इनिशियलाइज़ेशन/): साझा object को startup के बजाय पहले उपयोग पर बनाता है, फिर भी केवल एक बार।
- [फ़्लाईवेट](../फ़्लाईवेट/): कई उपयोगों में अपरिवर्तनीय आंतरिक स्थिति साझा करता है, पुन: उपयोग का एक संबंधित रूप।
- [बिज़ी डेटाबेस](../बिज़ी-डेटाबेस/): एक लक्षण जो आप तब देख सकते हैं जब database अपना समय connections स्वीकार करने में बिताता है।
- [चैटी I/O](../चैटी-i-o/): बहुत अधिक नए clients के बजाय बहुत अधिक छोटी calls के बारे में एक भाई-बहन प्रदर्शन anti-pattern।

## संदर्भ और आगे पढ़ने के लिए

- Microsoft, “Improper Instantiation antipattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/improper-instantiation/>
- Microsoft, “Performance antipatterns for cloud applications”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/>
- Microsoft, “Guidelines for using HttpClient”, .NET दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/dotnet/fundamentals/networking/http/httpclient-guidelines>
- Node.js दस्तावेज़ीकरण, “HTTP” module, `http.Agent` और keep-alive व्यवहार सहित। <https://nodejs.org/api/http.html>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, दूसरा संस्करण, Pragmatic Bookshelf, 2018। connection pools, संसाधन समाप्ति, और क्षमता anti-patterns को कवर करता है। <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Wikipedia, “Connection pool”। <https://en.wikipedia.org/wiki/Connection_pool>
- Wikipedia, “HTTP persistent connection”। <https://en.wikipedia.org/wiki/HTTP_persistent_connection>
- Wikipedia, “Ephemeral port”। <https://en.wikipedia.org/wiki/Ephemeral_port>
