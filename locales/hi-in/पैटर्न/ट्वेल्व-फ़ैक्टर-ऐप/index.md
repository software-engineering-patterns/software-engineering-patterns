---
title: ट्वेल्व-फ़ैक्टर ऐप
slug: ट्वेल्व-फ़ैक्टर-ऐप
category: cloud
kind: pattern
summary: cloud प्लेटफ़ॉर्मों पर साफ़-सुथरी तैनाती वाली सर्विसें बनाने की बारह प्रथाएँ, कॉन्फ़िगरेशन को परिवेश में, प्रक्रियाओं को stateless और फेंकने योग्य, backing सर्विसों को बदलने योग्य, और builds को releases से अलग रखते हुए।
aliases:
  - ट्वेल्व-फ़ैक्टर ऐप
  - बारह-कारक ऐप
  - बारह कारक
  - Twelve-Factor App
  - 12-Factor App
  - The Twelve Factors
tags:
  - cloud-native
  - deployment
  - configuration
  - operations
  - portability
related:
  - एक्सटर्नलाइज़्ड-कॉन्फ़िगरेशन
  - एक-बार-बिल्ड-कई-बार-डिप्लॉय
  - अपरिवर्तनीय-इन्फ्रास्ट्रक्चर
  - ऑटोस्केलिंग
  - लॉग-एग्रीगेशन
  - स्ट्रक्चर्ड-लॉगिंग
  - माइक्रोसर्विस-चेसिस
  - सीक्रेट-मैनेजमेंट
---
# ट्वेल्व-फ़ैक्टर ऐप

## सारांश

[Twelve-Factor App](https://en.wikipedia.org/wiki/Twelve-Factor_App_methodology) बारह प्रथाओं का एक समूह है, जिसे एडम विगिन्स और Heroku के सहयोगियों ने 2011 में लिखा, ऐसी नेटवर्क सर्विसें बनाने के लिए जिन्हें एक प्लेटफ़ॉर्म विशेष संचालन के बिना build, कॉन्फ़िगर, चला, scale, और बदल सके। इसकी मुख्य चालें हैं: प्रति app एक codebase, स्पष्ट निर्भरताएँ, परिवेश में कॉन्फ़िगरेशन, जुड़े संसाधनों के रूप में backing सर्विसें, build, release, और run का सख़्त अलगाव, stateless और फेंकने योग्य प्रक्रियाएँ, और इवेंट धाराओं के रूप में logs। व्यवहार में “cloud-native” का अधिकांश अर्थ इसी से निकलता है।

## अन्य नाम

12-फ़ैक्टर ऐप (12-Factor App), बारह कारक (the twelve factors)। केविन हॉफ़मैन की *Beyond the Twelve-Factor App* सूची को पंद्रह तक बढ़ाती है, API पहले, telemetry, और प्रमाणीकरण और प्राधिकरण जोड़ते हुए।

## उद्देश्य

एक application को परिवेशों और प्रदाताओं के बीच portable, लगातार तैनात करने के लिए सुरक्षित, और अधिक कॉपियाँ चलाकर scale करने योग्य बनाएँ, एक विशेष मशीन, एक विशेष कॉन्फ़िगरेशन फ़ाइल, या एक विशेष instance की memory पर हर छिपी निर्भरता हटाकर।

## समस्या

एक subscription billing सर्विस ने जीवन दो हाथ से बनी virtual machines पर शुरू किया। यह काम करती है, लेकिन हर बदलाव एक घटना है। कॉन्फ़िगरेशन `config/production.json` में रहता है, डेटाबेस password के साथ repository में committed। staging एक अलग फ़ाइल उपयोग करता है जिसे कोई सर्वर पर हाथ से संपादित करता है। सर्विस invoices को स्थानीय disk पर `/var/app/invoices` में लिखती है और `/var/log/billing.log` में log करती है, एक cron job से rotate। उपयोगकर्ता sessions प्रक्रिया memory में रखे जाते हैं, इसलिए load balancer को sticky sessions चाहिए। एक रात की सफ़ाई केवल सर्वर 1 पर एक cron job के रूप में चलती है, एक script से जो repository में नहीं।

टीम containers पर जाना और एक load balancer के पीछे पाँच instances चलाना चाहती है। उनमें से हर आदत टूटती है: image में production secrets नहीं हो सकते, एक instance पर लिखे invoices दूसरों को अदृश्य हैं, एक container बदलने पर logs ग़ायब होते हैं, एक instance के scale in होने पर sessions खो जाते हैं, और कोई नहीं बता सकता कि सफ़ाई job कौन सा कोड चलाता है। application बुरा नहीं है; यह बस मानता है कि यह एक विशिष्ट, लंबे समय तक चलने वाली मशीन का मालिक है।

## संदर्भ और प्रभावी कारक

- **प्लेटफ़ॉर्म प्रक्रियाओं को स्वतंत्र रूप से बदलते हैं।** orchestrators और [ऑटोस्केलिंग](../ऑटोस्केलिंग/) किसी भी समय instances शुरू, बंद, और स्थानांतरित करते हैं।
- **एक ही build हर जगह चलना चाहिए।** development, staging, और production केवल कॉन्फ़िगरेशन में भिन्न होने चाहिए।
- **secrets कोड में नहीं रहने चाहिए।** repositories कॉपी, fork, और लीक होती हैं।
- **टीमें अक्सर तैनात करती हैं।** हर तैनाती नियमित, पलटने योग्य, और यांत्रिकी में समान होनी चाहिए।
- **developers स्थानीय समानता चाहते हैं।** ऐसे bugs जो केवल production में दिखते हैं क्योंकि वह एक अलग डेटाबेस या कतार उपयोग करता है महँगे हैं।
- **वास्तविक सिस्टमों में स्थिति है।** कुछ न कुछ sessions, फ़ाइलें, और डेटा रखना होगा; प्रश्न यह है कि कहाँ।
- **कारक एक प्लेटफ़ॉर्म की राय हैं।** कुछ, जैसे हर चीज़ के लिए environment variables, scale पर तनाव में आते हैं।

## समाधान

बारह कारकों को डिज़ाइन बाधाओं के रूप में लागू करें:

1. **Codebase**: प्रति app एक codebase, version control में ट्रैक, कई बार तैनात। साझा कोड एक library बनता है।
2. **निर्भरताएँ**: सभी निर्भरताओं को स्पष्ट रूप से घोषित करें (एक lockfile) और उन्हें अलग करें; कभी system-wide packages पर निर्भर न रहें।
3. **कॉन्फ़िगरेशन**: तैनातियों के बीच भिन्न होने वाली हर चीज़ को परिवेश में संग्रहित करें, कोड में नहीं।
4. **Backing सर्विसें**: डेटाबेस, कतारें, caches, और mail सर्विसों को URL से पहचाने गए जुड़े संसाधनों के रूप में मानें, कोड बदलाव के बिना बदलने योग्य।
5. **Build, release, run**: एक बार एक artifact बनाएँ, उसे कॉन्फ़िगरेशन के साथ जोड़कर एक अपरिवर्तनीय, क्रमांकित release बनाएँ, और releases चलाएँ; कभी runtime पर कोड patch न करें।
6. **प्रक्रियाएँ**: app को stateless प्रक्रियाओं के रूप में चलाएँ जो कुछ साझा नहीं करतीं; स्थायी स्थिति backing सर्विसों में जाती है।
7. **Port binding**: app आत्मनिर्भर है और एक port से बँधकर अपनी सर्विस निर्यात करता है।
8. **समवर्तिता**: अधिक प्रक्रियाएँ चलाकर scale out करें, अलग कार्यभारों (web, worker) के लिए अलग प्रक्रिया प्रकारों के साथ।
9. **फेंकने-योग्यता**: तेज़ी से शुरू करें, `SIGTERM` पर सुरुचिपूर्ण ढंग से बंद हों, और अचानक मृत्यु सहें।
10. **Dev/prod समानता**: development, staging, और production को समय, लोगों, और उपकरणों में जितना संभव हो समान रखें।
11. **Logs**: logs को standard output पर एक unbuffered इवेंट धारा के रूप में लिखें; परिवेश उन्हें route और संग्रहित करता है।
12. **Admin प्रक्रियाएँ**: एक-बार के tasks (migrations, सफ़ाई) को app के समान release और कॉन्फ़िगरेशन से प्रक्रियाओं के रूप में चलाएँ।

प्रतिभागी हैं application, उसे चलाने वाला प्लेटफ़ॉर्म (जो कॉन्फ़िगरेशन देता है और logs route करता है), वे backing सर्विसें जिनसे वह जुड़ता है, और तैनाती pipeline जो commits को releases में बदलती है।

## संरचना

```mermaid
flowchart LR
    Repo[(Codebase)] --> Build[Build: artifact v42]
    Build --> Release[Release 118 = artifact v42 + config]
    Config[Environment config] --> Release
    Release --> Web1[web process]
    Release --> Web2[web process]
    Release --> Worker[worker process]
    Release --> Admin[one-off admin process]
    Web1 & Web2 & Worker & Admin -->|URLs from config| BS[(Backing services: database, queue, object storage)]
    Web1 & Web2 & Worker & Admin -->|stdout| Logs[Log router]
```

एक commit एक build artifact बनाता है। उसे एक परिवेश के कॉन्फ़िगरेशन के साथ जोड़ने से एक release मिलता है, जो अपरिवर्तनीय है और जिसका एक पहचानकर्ता है जिस पर आप वापस जा सकते हैं। प्लेटफ़ॉर्म उस release से हर प्रकार की जितनी ज़रूरत हो उतनी प्रक्रियाएँ चलाता है। हर प्रक्रिया अपनी backing सर्विसें कॉन्फ़िगरेशन से पाती है, स्थानीय रूप से कुछ महत्वपूर्ण नहीं रखती, और प्लेटफ़ॉर्म द्वारा एकत्र करने के लिए standard output पर logs लिखती है। admin tasks उसी release की अल्पकालिक प्रक्रियाओं के रूप में चलते हैं, इसलिए वे app जैसा ही कोड और कॉन्फ़िगरेशन देखते हैं।

## उदाहरण

यहाँ billing सर्विस को उन कारकों के इर्द-गिर्द फिर से बनाया गया है जो कोड को सबसे अधिक प्रभावित करते हैं: कॉन्फ़िगरेशन (III), backing सर्विसें (IV), प्रक्रियाएँ और port binding (VI, VII), फेंकने-योग्यता (IX), logs (XI), और admin प्रक्रियाएँ (XII)। पहले, कॉन्फ़िगरेशन परिवेश से एक बार पढ़ा जाता है, startup पर मान्य किया जाता है, और विफलता तत्काल और ज़ोरदार है।

```typescript
export interface Config {
  port: number;
  databaseUrl: URL;
  queueUrl: URL;
  invoiceBucketUrl: URL;
  logLevel: "debug" | "info" | "warn" | "error";
  shutdownGraceMs: number;
}

function required(env: NodeJS.ProcessEnv, name: string): string {
  const value = env[name];
  if (!value) throw new Error(`Missing required environment variable ${name}`);
  return value;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const logLevel = env.LOG_LEVEL ?? "info";
  if (!["debug", "info", "warn", "error"].includes(logLevel)) throw new Error(`Invalid LOG_LEVEL ${logLevel}`);
  return {
    port: Number.parseInt(env.PORT ?? "8080", 10),
    databaseUrl: new URL(required(env, "DATABASE_URL")),
    queueUrl: new URL(required(env, "QUEUE_URL")),
    invoiceBucketUrl: new URL(required(env, "INVOICE_BUCKET_URL")),
    logLevel: logLevel as Config["logLevel"],
    shutdownGraceMs: Number.parseInt(env.SHUTDOWN_GRACE_MS ?? "10000", 10),
  };
}

// Factor XI: one JSON event per line on stdout. Routing and retention are the platform's job.
export function log(level: Config["logLevel"], message: string, fields: Record<string, unknown> = {}): void {
  process.stdout.write(JSON.stringify({ time: new Date().toISOString(), level, message, release: process.env.RELEASE_ID, ...fields }) + "\n");
}
```

web प्रक्रिया अपना port बाँधती है, स्थानीय रूप से कोई session या फ़ाइल स्थिति नहीं रखती, और `SIGTERM` पर ख़ाली होती है। invoices object storage में और sessions डेटाबेस में जाते हैं, दोनों कॉन्फ़िगरेशन से URLs के ज़रिए पहुँचे, इसलिए कोई भी instance कोई भी request सेवा दे सकता है।

```typescript
import { createServer } from "node:http";

export interface InvoiceStore { put(invoiceId: string, pdf: Uint8Array): Promise<void> }
export interface BillingDb {
  createInvoice(customerId: string, amountCents: number): Promise<{ id: string; pdf: Uint8Array }>;
  close(): Promise<void>;
}

export async function startWeb(config: Config, db: BillingDb, invoices: InvoiceStore): Promise<void> {
  const server = createServer(async (req, res) => {
    if (req.method === "GET" && req.url === "/healthz") return void res.writeHead(200).end("ok");
    if (req.method === "POST" && req.url?.startsWith("/customers/") && req.url.endsWith("/invoices")) {
      const customerId = req.url.split("/")[2] ?? "";
      try {
        const invoice = await db.createInvoice(customerId, 4_900);
        await invoices.put(invoice.id, invoice.pdf); // never the local disk
        log("info", "invoice created", { customerId, invoiceId: invoice.id });
        return void res.writeHead(201, { "Content-Type": "application/json" }).end(JSON.stringify({ id: invoice.id }));
      } catch (error) {
        log("error", "invoice failed", { customerId, error: String(error) });
        return void res.writeHead(500).end();
      }
    }
    res.writeHead(404).end();
  });

  server.listen(config.port, () => log("info", "listening", { port: config.port }));

  // Factor IX: stop accepting work, finish in-flight requests, release resources, exit.
  process.once("SIGTERM", () => {
    log("info", "shutting down");
    const forceExit = setTimeout(() => process.exit(1), config.shutdownGraceMs);
    server.close(async () => {
      await db.close();
      clearTimeout(forceExit);
      process.exit(0);
    });
  });
}
```

जो सफ़ाई एक सर्वर पर एक cron script हुआ करती थी वह उसी codebase में एक admin प्रक्रिया बनती है। प्लेटफ़ॉर्म इसे वर्तमान release से चलाता है, उदाहरण के लिए एक निर्धारित job के रूप में जो एक अलग command के साथ वही image शुरू करता है।

```typescript
// bin/purge-drafts.ts, run as: node dist/bin/purge-drafts.js --older-than-days=30
import { parseArgs } from "node:util";

export async function purgeDrafts(db: { deleteDraftsBefore(cutoff: Date): Promise<number> }): Promise<void> {
  const { values } = parseArgs({ options: { "older-than-days": { type: "string", default: "30" } } });
  const days = Number.parseInt(values["older-than-days"] ?? "30", 10);
  const cutoff = new Date(Date.now() - days * 86_400_000);
  const deleted = await db.deleteDraftsBefore(cutoff);
  log("info", "purged draft invoices", { deleted, cutoff: cutoff.toISOString() });
}
```

कोड के बाहर, pipeline प्रति commit एक container image बनाती है (कारक I, II, V), प्लेटफ़ॉर्म प्रति परिवेश `DATABASE_URL` और साथी डालता है, और developers स्थानीय रूप से containers में वही डेटाबेस और कतार engines चलाते हैं (कारक X)।

## कब उपयोग करें

- आप web सर्विसें, APIs, या workers बनाते हैं जो एक platform as a service, एक container orchestrator, या serverless फ़ंक्शनों पर चलेंगे।
- आप क्षैतिज रूप से scale करना और प्लेटफ़ॉर्म को instances स्वतंत्र रूप से बदलने देना चाहते हैं।
- आप अक्सर तैनात करते हैं और हर परिवेश को अलग कॉन्फ़िगरेशन के साथ समान artifacts चलाने की ज़रूरत है।
- आप एक लंबे समय से चल रहे, हाथ से कॉन्फ़िगर application को containers पर ले जा रहे हैं और आपको एक जाँच-सूची चाहिए कि क्या टूटेगा।
- कई टीमें ऐसी सर्विसें बनाती हैं जिन्हें एक अकेली प्लेटफ़ॉर्म टीम संचालित करती है, और आप चाहते हैं कि वे अनुमानित व्यवहार करें।

## कब उपयोग न करें

- software एक नेटवर्क सर्विस नहीं है: desktop applications, mobile apps, embedded firmware, और libraries के अलग तैनाती मॉडल हैं।
- सिस्टम प्रक्रिया स्तर पर स्वाभाविक रूप से stateful है, जैसे एक डेटाबेस engine, एक live match रखने वाला game सर्वर, या स्थानीय state stores वाला एक stream processor; कारकों को चुनिंदा रूप से लागू करें।
- कॉन्फ़िगरेशन बड़ा, संरचित है, या runtime पर बदलता है; सपाट environment variables असंभालनीय हो जाते हैं, और [एक्सटर्नलाइज़्ड कॉन्फ़िगरेशन](../एक्सटर्नलाइज़्ड-कॉन्फ़िगरेशन/) वाली एक कॉन्फ़िगरेशन सर्विस बेहतर फ़िट होती है।
- secrets नीति environment variables मना करती है (वे crash dumps, child प्रक्रियाओं, और diagnostics से लीक हो सकते हैं); इसके बजाय secrets को फ़ाइलों के रूप में mount करें या उन्हें एक [सीक्रेट मैनेजमेंट](../सीक्रेट-मैनेजमेंट/) सर्विस से लाएँ।
- आप सूची को स्वयं के लिए एक अनुपालन जाँच-सूची मानते हैं; एक कारक जो आपकी कोई समस्या हल नहीं करता केवल औपचारिकता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| एक ही artifact हर परिवेश में चलता है, इसलिए तैनातियाँ अनुमानित हैं | सपाट environment variables जटिल कॉन्फ़िगरेशन के लिए एक कमज़ोर प्रारूप हैं |
| stateless, फेंकने योग्य प्रक्रियाएँ scaling और पुनर्प्राप्ति को नियमित बनाती हैं | सारी स्थिति backing सर्विसों में धकेलता है, जो महत्वपूर्ण निर्भरताएँ बनती हैं |
| प्रदाताओं और प्लेटफ़ॉर्मों के बीच portable | logs, कॉन्फ़िगरेशन injection, और प्रक्रिया प्रबंधन के लिए एक सक्षम प्लेटफ़ॉर्म मानता है |
| developers और operators के बीच स्पष्ट अनुबंध | 2011 में लिखा; अवलोकनीयता, सुरक्षा, या APIs के बारे में कम कहता है |
| आसान onboarding: एक नए developer को repo और कुछ variables चाहिए | शाब्दिक पालन (उदाहरण के लिए “प्रति app एक codebase”) monorepos से टकराता है |

केंद्रीय तनाव portability और समृद्धि के बीच है। कारक बाहरी दुनिया के साथ application के अनुबंध को बहुत छोटा रखकर उसे किसी भी प्लेटफ़ॉर्म के लिए चलाना आसान बनाते हैं: अंदर environment variables, बाहर एक port और standard output, backing सर्विसों के URLs। वह छोटा अनुबंध ही दृष्टिकोण को टिकाऊ बनाता है, और वही सिस्टमों के बढ़ने पर पतला लगता है: environment variables संरचित या गतिशील कॉन्फ़िगरेशन व्यक्त नहीं कर सकते, standard output logs ढोता है लेकिन metrics या traces नहीं, और statelessness केवल स्थिति को कहीं और ले जाती है। कारकों को ऐसे डिफ़ॉल्ट मानें जिनसे आप सचेत रूप से हटते हैं, भावना (कोई छिपी मशीन निर्भरता नहीं, अपरिवर्तनीय releases, फेंकने योग्य प्रक्रियाएँ) रखते हुए तब भी जब शब्द बदलें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **startup पर कॉन्फ़िगरेशन मान्य करें।** प्रक्रिया के तैयार रिपोर्ट करने से पहले, लापता या विकृत variables पर तेज़ी से विफल हों। पूरे कोड में `process.env` पढ़ने के बजाय, कॉन्फ़िगरेशन एक बार एक typed object में पढ़ें।
- **जब संभव हो secrets को सादे environment variables से बाहर रखें।** कई प्लेटफ़ॉर्म आपको secrets को फ़ाइलों के रूप में mount करने या एक vault से डालने देते हैं; कारक का सिद्धांत (कोड के बाहर कॉन्फ़िगरेशन) अभी भी लागू है।
- **एक बार build करें।** artifacts को commit से tag करें और उसी artifact को परिवेशों में आगे बढ़ाएँ, जैसा [एक बार बिल्ड, कई बार डिप्लॉय](../एक-बार-बिल्ड-कई-बार-डिप्लॉय/) में वर्णित है।
- **संरचित इवेंट log करें।** standard output पर प्रति पंक्ति एक JSON object, [लॉग एग्रीगेशन](../लॉग-एग्रीगेशन/) द्वारा एकत्रित। [स्ट्रक्चर्ड लॉगिंग](../स्ट्रक्चर्ड-लॉगिंग/) देखें।
- **`SIGTERM` ठीक से संभालें।** नया काम स्वीकार करना बंद करें, प्रगतिरत काम पूरा करें या वापस सौंपें, connections बंद करें, और प्लेटफ़ॉर्म की grace अवधि के भीतर बाहर निकलें। काम को idempotent बनाएँ ताकि अचानक मृत्यु झेली जा सके।
- **कोई sticky sessions नहीं।** sessions को एक साझा भंडार या हस्ताक्षरित tokens में रखें।
- **migrations को admin प्रक्रियाओं के रूप में चलाएँ।** release जैसी ही image और कॉन्फ़िगरेशन उपयोग करें, और migrations को पीछे-संगत बनाएँ ताकि एक rolling तैनाती के दौरान पुरानी और नई प्रक्रियाएँ साथ-साथ चल सकें।
- **समानता के लिए containers उपयोग करें।** हल्के विकल्पों के बजाय स्थानीय रूप से वास्तविक डेटाबेस और कतार engines चलाएँ।
- **अनुबंध को संहिताबद्ध करें।** एक [माइक्रोसर्विस चेसिस](../माइक्रोसर्विस-चेसिस/) या सर्विस template कॉन्फ़िगरेशन loading, logging, स्वास्थ्य जाँचें, और shutdown संचालन को हर नई सर्विस में डाल सकता है।

## ज्ञात उपयोग

- हेरोकू, जहाँ पद्धति लिखी गई और जिसका प्लेटफ़ॉर्म कई कारकों को लागू करता है।
- क्लाउड फ़ाउंड्री, Google App Engine, Azure App Service, और Google Cloud Run, जो परिवेश से कॉन्फ़िगरेशन, port binding, और फेंकने योग्य instances के उसी मॉडल का पालन करते हैं।
- क्यूबरनेटीज़ तैनातियाँ, जिनके ConfigMaps, Secrets, rolling updates, और `SIGTERM`-फिर-kill shutdown अनुक्रम कारकों से निकटता से मेल खाते हैं।
- स्प्रिंग Boot और कई Node.js सर्विस templates जैसे frameworks, जो डिफ़ॉल्ट रूप से environment variables से कॉन्फ़िगरेशन पढ़ते हैं और standard output पर log करते हैं।

## संबंधित पैटर्न

- [एक्सटर्नलाइज़्ड कॉन्फ़िगरेशन](../एक्सटर्नलाइज़्ड-कॉन्फ़िगरेशन/): कारक III के पीछे का सामान्य पैटर्न, environment variables से आगे जाने वाले कॉन्फ़िगरेशन सर्वरों सहित।
- [एक बार बिल्ड, कई बार डिप्लॉय](../एक-बार-बिल्ड-कई-बार-डिप्लॉय/): वह वितरण प्रथा जिसे कारक V संभव बनाता है।
- [अपरिवर्तनीय इन्फ्रास्ट्रक्चर](../अपरिवर्तनीय-इन्फ्रास्ट्रक्चर/): अपरिवर्तनीय-release विचार को कोड के साथ-साथ सर्वरों पर भी लागू करता है।
- [ऑटोस्केलिंग](../ऑटोस्केलिंग/): प्रक्रियाओं को सुरक्षित रूप से जोड़ने और हटाने के लिए कारक VI, VIII, और IX पर निर्भर है।
- [लॉग एग्रीगेशन](../लॉग-एग्रीगेशन/): कारक XI का प्लेटफ़ॉर्म पक्ष।
- [स्ट्रक्चर्ड लॉगिंग](../स्ट्रक्चर्ड-लॉगिंग/): कारक XI की log धारा को खोज योग्य बनाता है।
- [माइक्रोसर्विस चेसिस](../माइक्रोसर्विस-चेसिस/): बारह-कारक व्यवहार को नई सर्विसों के लिए एक पुनः उपयोग योग्य नींव में पैकेज करता है।
- [सीक्रेट मैनेजमेंट](../सीक्रेट-मैनेजमेंट/): कॉन्फ़िगरेशन के सबसे संवेदनशील हिस्से का सुरक्षित घर।

## संदर्भ और आगे पढ़ने के लिए

- Adam Wiggins, “The Twelve-Factor App”, 2011। <https://12factor.net/>
- Adam Wiggins, “III. Config”, The Twelve-Factor App। <https://12factor.net/config>
- Kevin Hoffman, *Beyond the Twelve-Factor App*, O'Reilly, 2016।
- Martin Fowler और James Lewis, “Microservices”, martinfowler.com, 2014। <https://martinfowler.com/articles/microservices.html>
- Chris Richardson, “Pattern: Microservice chassis”, microservices.io। <https://microservices.io/patterns/microservice-chassis.html>
- Jez Humble और David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010। एक बार build करने और उन्हीं binaries को आगे बढ़ाने को कवर करता है, जिस पर कारक V निर्भर है।
- Wikipedia, “Twelve-Factor App methodology”। <https://en.wikipedia.org/wiki/Twelve-Factor_App_methodology>
