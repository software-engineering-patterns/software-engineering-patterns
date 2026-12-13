---
title: सीक्रेट मैनेजमेंट
slug: सीक्रेट-मैनेजमेंट
category: security
kind: pattern
summary: credentials, keys, और tokens को कोड और configuration से बाहर रखें, उन्हें एक समर्पित, पहुँच-नियंत्रित, audited सर्विस में संग्रहीत करके जो उन्हें runtime पर अधिकृत workloads को देती है और घुमाती है।
aliases:
  - सीक्रेट्स प्रबंधन
  - सीक्रेट्स मैनेजमेंट
  - गुप्त-सूचना प्रबंधन
  - सीक्रेट स्टोर
  - सीक्रेट्स वॉल्ट
  - क्रेडेंशियल प्रबंधन
  - Secrets Management
  - Secret Store
  - Secrets Vault
  - Credential Management
tags:
  - credentials
  - configuration
  - key-management
  - operations
related:
  - एक्सटर्नलाइज़्ड-कॉन्फ़िगरेशन
  - एनवेलप-एन्क्रिप्शन
  - api-की
  - म्यूचुअल-tls
  - न्यूनतम-विशेषाधिकार-का-सिद्धांत
  - ऑडिट-ट्रेल
  - साइडकार
  - सॉल्टेड-पासवर्ड-हैशिंग
---
# सीक्रेट मैनेजमेंट

## सारांश

Secrets management credentials (डेटाबेस passwords, API keys, signing keys, certificates) को अपने जीवनचक्र वाले एक अलग प्रकार के डेटा के रूप में मानता है। एक केंद्रीय secret store उन्हें encrypted रखता है, हर workload को उसकी platform पहचान से प्रमाणित करता है, हर एक को केवल वे secrets देता है जो उसे चाहिए, हर पहुँच को log करता है, और secrets को घुमाता या उत्पन्न करता है ताकि कोई लंबे समय तक न जिए। application कोड एक secret को एक file में पाने के बजाय runtime पर माँगता है।

## अन्य नाम

सीक्रेट स्टोर (secret store), सीक्रेट्स वॉल्ट (secrets vault), क्रेडेंशियल प्रबंधन (credential management)। उत्पादों को अक्सर vaults या key vaults कहा जाता है; पैटर्न किसी भी उत्पाद से स्वतंत्र है।

## उद्देश्य

सुनिश्चित करें कि हर secret का एक अकेला आधिकारिक घर हो, केवल उन workloads तक पहुँचे जिन्हें इसकी ज़रूरत है, कभी source code, images, या logs में न लिखा जाए, एक release के बिना घुमाया जा सके, और हर बार पढ़े जाने पर एक audit रिकॉर्ड छोड़े।

## समस्या

आपकी inventory सर्विस PostgreSQL, एक भुगतान provider, और एक message broker से जुड़ती है। डेटाबेस password ने `config/production.json` में जीवन शुरू किया, जो Git में है। बाद में यह deployment manifest में सेट एक environment variable में चला गया, जो भी Git में है, base64-encoded। भुगतान provider key CI सिस्टम, तीन developers की `.env` files, और “prod creds” शीर्षक वाले एक wiki पृष्ठ में चिपकाई गई है।

एक contractor चला जाता है। कोई नहीं जानता कि उन्होंने कौन से secrets देखे। डेटाबेस password घुमाने का मतलब है चार जगहें संपादित करना, छह सर्विसों को सही क्रम में फिर से deploy करना, और आशा करना कि किसी के laptop की script न टूटे। इसलिए कोई इसे नहीं घुमाता, और password अब पाँच साल पुराना है। जब एक CI log एक विफल build के दौरान ग़लती से environment print करता है, तो key build logs तक पहुँच वाले सभी के लिए उजागर हो जाती है, और आप नहीं बता सकते कि क्या इसका उपयोग हुआ।

अंतर्निहित समस्या यह है कि secrets को configuration माना गया। configuration कॉपी, versioned, समीक्षित, और स्वतंत्र रूप से पढ़े जाने के लिए है। secrets को लगभग हर अक्ष पर इसका उल्टा चाहिए।

## संदर्भ और प्रभावी कारक

- **secrets फैलते हैं।** एक घर के बिना, credentials repositories, images, CI variables, chat, और दस्तावेज़ीकरण में जमा होते हैं। हर प्रति होने को तैयार एक लीक है।
- **स्थिर secrets बुरी तरह पुराने होते हैं।** एक credential जो कभी नहीं बदलता उस हर व्यक्ति और सिस्टम के लिए वैध रहता है जिसने इसे कभी देखा।
- **rotation जोखिम भरा है।** कई सर्विसों द्वारा साझा एक secret बदलने के लिए समन्वय चाहिए, इसलिए टीमें इससे बचती हैं।
- **bootstrapping अपरिहार्य है।** एक workload को secrets लाने के लिए कुछ प्रारंभिक credential चाहिए। चाल यह है कि उस पहले credential को कुछ ऐसा बनाएँ जो platform देता है, एक और स्थिर secret नहीं।
- **उपलब्धता मायने रखती है।** अगर startup पर secret store बंद है, तो कुछ शुरू नहीं होता। अगर secrets cached हैं, तो निरस्तीकरण धीमा है।
- **auditors पूछते हैं कि किसने क्या एक्सेस किया।** विनियम और घटना प्रतिक्रिया दोनों को हर read का एक रिकॉर्ड चाहिए।
- **developers को एक कम-घर्षण पथ चाहिए।** अगर सुरक्षित पथ एक file में एक password चिपकाने से कठिन है, तो लोग चिपकाएँगे।

## समाधान

एक समर्पित secret store प्रस्तुत करें और इसे secrets का एकमात्र आधिकारिक स्रोत बनाएँ। इसकी ज़िम्मेदारियाँ:

- **Encrypted भंडारण।** secrets विश्राम में encrypted होते हैं, आमतौर पर एक hardware security module या एक cloud key management सर्विस में रखी एक root key के तहत [एनवेलप एन्क्रिप्शन](../एनवेलप-एन्क्रिप्शन/) से।
- **पहचान-आधारित पहुँच।** workloads एक ऐसी पहचान से प्रमाणित होते हैं जिसकी platform पहले से गारंटी देता है (एक Kubernetes service account token, एक cloud instance पहचान, एक [mTLS](../म्यूचुअल-tls/) certificate), एक स्थिर password से नहीं।
- **सूक्ष्म policy।** हर पहचान केवल विशिष्ट paths पढ़ सकती है, [न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/) का अनुसरण करते हुए।
- **Audit।** हर read, write, और policy बदलाव कॉलर की पहचान के साथ एक [ऑडिट ट्रेल](../ऑडिट-ट्रेल/) में log होता है।
- **जीवनचक्र।** secrets के versions, समाप्ति, और rotation होते हैं। जहाँ लक्ष्य सिस्टम इसकी अनुमति देता है, store **dynamic secrets** उत्पन्न करता है: माँग पर बनाए अद्वितीय, अल्पकालिक credentials (उदाहरण के लिए एक डेटाबेस उपयोगकर्ता जो एक घंटे के लिए मौजूद है) और lease समाप्त होने पर रद्द।

प्रतिभागी हैं **secret store**, **identity provider** जो workloads की पुष्टि करता है, **policy** जो पहचानों को secret paths पर map करती है, **उपभोक्ता** (application या एक [साइडकार](../साइडकार/) agent जो उसकी ओर से लाता है), और **लक्ष्य सिस्टम** जिनके credentials store जारी करता या घुमाता है।

यह [एक्सटर्नलाइज़्ड कॉन्फ़िगरेशन](../एक्सटर्नलाइज़्ड-कॉन्फ़िगरेशन/) से अलग है। बाहरीकृत configuration settings को build से बाहर ले जाता है ताकि एक artifact कई वातावरणों में चले; उन settings का operators को दिखना ठीक है। secrets management गोपनीयता, न्यूनतम-विशेषाधिकार पहुँच, audit, और rotation जोड़ता है। कई टीमें दोनों उपयोग करती हैं: configuration बताता है कि *कौन सा* secret path पढ़ना है, और secret store मान देता है।

## संरचना

```mermaid
sequenceDiagram
    participant App as inventory-service
    participant Platform as Platform identity
    participant Store as Secret store
    participant DB as PostgreSQL
    Platform-->>App: service account token (mounted)
    App->>Store: login with platform token
    Store->>Platform: verify token
    Store-->>App: store token (TTL 1 h)
    App->>Store: read database/creds/inventory-rw
    Store->>DB: CREATE ROLE v-inventory-x7k2 VALID UNTIL +1 h
    Store-->>App: username, password, lease 1 h
    App->>DB: connect with dynamic credentials
    Note over App,Store: before lease expiry: renew, or fetch new credentials and reconnect
    Store->>DB: DROP ROLE when lease ends
```

application केवल उस पहचान token के साथ शुरू होता है जिसे उसका platform उसके लिए mount करता है। यह उस token को एक अल्पकालिक store token से बदलता है, फिर डेटाबेस credentials माँगता है। store एक समाप्ति के साथ एक अद्वितीय डेटाबेस role बनाता है और इसे एक lease के साथ लौटाता है। lease समाप्त होने से पहले, application इसे नवीनीकृत करता है या ताज़ा credentials पर घूमता है; जब lease समाप्त होती है, तो store role हटा देता है। कोई दीर्घकालिक डेटाबेस password कहीं मौजूद नहीं है।

## उदाहरण

यह TypeScript client एक HashiCorp Vault-शैली HTTP API से बात करता है। यह एक Kubernetes service account token से login करता है, dynamic डेटाबेस credentials लाता है, और lease समाप्त होने से पहले उन्हें ताज़ा करता है। एक connection pool credentials बदलने पर स्वयं को फिर से बनाता है।

```typescript
import { readFile } from "node:fs/promises";

interface DatabaseCredentials { username: string; password: string }
interface Lease<T> { value: T; leaseId: string; expiresAt: number }

export class SecretStoreClient {
  private token: { value: string; expiresAt: number } | null = null;

  constructor(
    private readonly address: string,
    private readonly role: string,
    private readonly jwtPath = "/var/run/secrets/kubernetes.io/serviceaccount/token",
  ) {}

  private async login(): Promise<string> {
    if (this.token && this.token.expiresAt - Date.now() > 60_000) return this.token.value;
    const jwt = (await readFile(this.jwtPath, "utf8")).trim();
    const body = await this.call<{ auth: { client_token: string; lease_duration: number } }>(
      "POST", "/v1/auth/kubernetes/login", { role: this.role, jwt }, null,
    );
    this.token = {
      value: body.auth.client_token,
      expiresAt: Date.now() + body.auth.lease_duration * 1000,
    };
    return this.token.value;
  }

  async databaseCredentials(dbRole: string): Promise<Lease<DatabaseCredentials>> {
    const token = await this.login();
    const body = await this.call<{
      lease_id: string;
      lease_duration: number;
      data: DatabaseCredentials;
    }>("GET", `/v1/database/creds/${encodeURIComponent(dbRole)}`, undefined, token);
    return {
      value: { username: body.data.username, password: body.data.password },
      leaseId: body.lease_id,
      expiresAt: Date.now() + body.lease_duration * 1000,
    };
  }

  private async call<T>(method: string, path: string, json: unknown, token: string | null): Promise<T> {
    const response = await fetch(`${this.address}${path}`, {
      method,
      headers: {
        "content-type": "application/json",
        ...(token ? { "x-vault-token": token } : {}),
      },
      body: json === undefined ? undefined : JSON.stringify(json),
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) throw new Error(`secret store ${method} ${path} failed: ${response.status}`);
    return (await response.json()) as T;
  }
}
```

refresher एक वर्तमान lease रखता है, lease जीवनकाल के दो-तिहाई पर नए credentials लाता है, और pool को बदलने के लिए कहता है। पुराने credentials के अभी भी वैध रहते हुए विफलताओं को फिर से आज़माया जाता है, इसलिए एक संक्षिप्त store outage सर्विस को बंद नहीं करता।

```typescript
interface Pool { end(): Promise<void> }
declare function createPool(credentials: DatabaseCredentials): Pool;

export class RotatingDatabase {
  private pool: Pool | null = null;
  private timer: NodeJS.Timeout | undefined;

  constructor(private readonly secrets: SecretStoreClient, private readonly dbRole: string) {}

  async start(): Promise<void> {
    await this.refresh();
  }

  current(): Pool {
    if (!this.pool) throw new Error("database not started");
    return this.pool;
  }

  private async refresh(): Promise<void> {
    try {
      const lease = await this.secrets.databaseCredentials(this.dbRole);
      const previous = this.pool;
      this.pool = createPool(lease.value);
      previous?.end().catch(() => {}); // drain old connections; the old role expires on its own
      this.schedule(((lease.expiresAt - Date.now()) * 2) / 3);
    } catch (error) {
      console.error(JSON.stringify({ event: "secrets.refresh_failed", message: String(error) }));
      if (!this.pool) throw error; // cannot start without credentials
      this.schedule(15_000);       // keep using current credentials and retry soon
    }
  }

  private schedule(delayMs: number): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.refresh(), Math.max(1_000, delayMs));
    this.timer.unref();
  }
}

// Usage at startup: the only input is non-secret configuration.
const secrets = new SecretStoreClient(process.env.SECRET_STORE_ADDR!, "inventory-service");
const database = new RotatingDatabase(secrets, "inventory-rw");
await database.start();
```

ध्यान दें कि क्या अनुपस्थित है: एक environment variable में कोई password नहीं, एक file में कोई password नहीं, हाथ से घुमाने के लिए कुछ नहीं। configuration में केवल store का पता और role नाम हैं, जिन्हें commit करना सुरक्षित है।

## कब उपयोग करें

- कोई भी production सिस्टम जो डेटाबेस, third-party APIs, signing keys, या certificates के लिए credentials रखता है।
- जब कई सर्विसें, टीमें, या वातावरण infrastructure साझा करते हैं और आपको अलग करना है कि कौन कौन से secrets पढ़ सकता है।
- जब अनुपालन (PCI DSS, SOC 2, ISO 27001, HIPAA) credentials के पहुँच नियंत्रण, audit, और rotation की माँग करता है।
- जब आप अल्पकालिक या dynamic credentials चाहते हैं, ताकि एक लीक मान अपने आप समाप्त हो जाए।
- जब घटना प्रतिक्रिया को “किन workloads ने यह secret पढ़ा, और कब?” का उत्तर देने में सक्षम होना है।

## कब उपयोग न करें

- feature flags, timeouts, और सर्विस URLs जैसे गैर-संवेदनशील configuration के लिए। उन्हें [एक्सटर्नलाइज़्ड कॉन्फ़िगरेशन](../एक्सटर्नलाइज़्ड-कॉन्फ़िगरेशन/) में रखें जहाँ वे पढ़ने और समीक्षा करने में आसान हैं।
- उपयोगकर्ता passwords संग्रहीत करने के लिए जिन्हें आपको केवल सत्यापित करना है। उन्हें [सॉल्टेड पासवर्ड हैशिंग](../सॉल्टेड-पासवर्ड-हैशिंग/) से hash किया जाना चाहिए, कभी पुनर्प्राप्ति योग्य रूप से संग्रहीत नहीं।
- थोक डेटा encryption के लिए। keys संग्रहीत करें, terabytes नहीं; डेटा को [एनवेलप एन्क्रिप्शन](../एनवेलप-एन्क्रिप्शन/) से encrypt करें और प्रबंधित सर्विस में केवल key-encrypting key रखें।
- बिना वास्तविक डेटा वाले एक एकल-developer prototype के लिए, जहाँ एक untracked स्थानीय file आनुपातिक है। पहला वास्तविक credential आने से पहले स्थानांतरण की योजना बनाएँ।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| हर secret के लिए एक आधिकारिक, encrypted घर | store महत्वपूर्ण infrastructure बन जाता है; इसका outage deployments और startups रोक सकता है |
| प्रति workload पहचान-आधारित, न्यूनतम-विशेषाधिकार पहुँच | पहचान और policies को bootstrap करने में वास्तविक platform काम लगता है |
| reads और बदलावों का पूरा audit trail | applications को secrets लाने और ताज़ा करने के लिए कोड या एक sidecar चाहिए |
| rotation और dynamic secrets एक लीक का उपयोगी जीवन घटाते हैं | dynamic credentials लक्ष्य सिस्टमों पर मंथन जोड़ते हैं (कई अल्पकालिक डेटाबेस roles) |
| secrets को repositories, images, और CI logs से हटाता है | लचीलेपन के लिए caching निरस्तीकरण में देरी करती है; कोई caching नहीं आपको store uptime से कसकर जोड़ता है |

केंद्रीय तनाव नियंत्रण और उपलब्धता के बीच है। आप secrets को जितना कसकर केंद्रीकृत करते हैं, और उनके जीवन को जितना छोटा बनाते हैं, आपके सिस्टम उतना ही इस पर निर्भर होते हैं कि secret store उस क्षण पहुँच योग्य हो जब उन्हें इसकी ज़रूरत है। इसे store को उच्च उपलब्धता के साथ चलाकर, secrets को उनकी lease से अधिक समय तक memory में cache न करके, समाप्ति से काफ़ी पहले नवीनीकृत करके, और यह सुनिश्चित करके हल करें कि एक चलती सर्विस एक संक्षिप्त store outage के दौरान काम करती रहे, जैसा ऊपर का refresher करता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **खोज से शुरू करें।** मौजूदा secrets के लिए repositories और उनके इतिहास को scan करें (gitleaks या platform secret scanning जैसे उपकरण)। जो कुछ भी मिले उसे घुमाएँ, क्योंकि इसे नवीनतम commit से हटाना इसे इतिहास से नहीं हटाता।
- **जहाँ हो सके secrets के लिए environment variables से बचें।** वे crash dumps, child processes, और debug endpoints में लीक होते हैं। in-memory fetch, या कसी अनुमतियों वाले memory-समर्थित volume पर files को प्राथमिकता दें।
- **स्थिर पर dynamic, लंबे पर छोटे को प्राथमिकता दें।** जहाँ लक्ष्य सिस्टम इसका समर्थन करता है, leases के साथ प्रति-workload credentials उत्पन्न करें। जहाँ नहीं करता, दो ओवरलैपिंग वैध versions के साथ rotation स्वचालित करें।
- **जानें कि Kubernetes Secrets क्या हैं।** वे base64-encoded objects हैं, डिफ़ॉल्ट रूप से encrypted नहीं। etcd के लिए विश्राम में encryption सक्षम करें, RBAC प्रतिबंधित करें, या External Secrets Operator जैसे उपकरणों से एक बाहरी store से sync करें।
- **आपातकालीन पथ को बंद करें।** root tokens और unseal keys कई लोगों के बीच विभाजित होनी चाहिए और केवल audited आपात स्थितियों में उपयोग होनी चाहिए।
- **secrets को logs से बाहर रखें।** secret मानों को एक ऐसे type में लपेटें जिसका `toString` और `toJSON` एक placeholder लौटाता है, ताकि आकस्मिक logging कुछ भी उपयोगी print न करे।
- **store के बंद होने की योजना बनाएँ।** स्पष्ट रूप से तय करें कि एक सर्विस cached credentials पर कितनी देर चल सकती है, और उस पथ को परखें।

## ज्ञात उपयोग

- हैशीकॉर्प Vault (और इसका fork OpenBao) KV secrets, dynamic डेटाबेस और cloud credentials, PKI जारी करना, और एक transit encryption सर्विस देता है।
- एडब्ल्यूएस Secrets Manager Lambda फ़ंक्शनों के ज़रिए स्वचालित rotation के साथ secrets संग्रहीत करता है, सरल मामलों के लिए AWS Systems Manager Parameter Store के साथ।
- एज़्योर Key Vault और Google Cloud Secret Manager अपने platforms के पहचान सिस्टमों से जुड़ा प्रबंधित secret भंडारण देते हैं।
- कुबेरनेटीज़ Secrets, विश्राम में encryption और Secrets Store CSI Driver के साथ, बाहरी stores से secrets को pods में mount करते हैं।
- साइबरआर्क Conjur और Doppler applications और developer workflows पर केंद्रित secrets management देते हैं।

## संबंधित पैटर्न

- [एक्सटर्नलाइज़्ड कॉन्फ़िगरेशन](../एक्सटर्नलाइज़्ड-कॉन्फ़िगरेशन/): गैर-secret settings को build से बाहर ले जाता है; secrets management गोपनीयता, audit, और rotation जोड़ता है।
- [एनवेलप एन्क्रिप्शन](../एनवेलप-एन्क्रिप्शन/): secret stores अपनी सामग्री कैसे encrypt करते हैं, और applications store द्वारा संरक्षित keys से डेटा कैसे encrypt करते हैं।
- [API की](../api-की/): सबसे आम secrets में से एक जिसे clients को संग्रहीत करना और घुमाना है।
- [म्यूचुअल TLS](../म्यूचुअल-tls/): एक workload पहचान जो store पर प्रमाणित हो सकती है, और certificates जिन्हें store जारी कर सकता है।
- [न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/): secret paths पर प्रति-workload policies चलाता है।
- [ऑडिट ट्रेल](../ऑडिट-ट्रेल/): अनुपालन और घटना प्रतिक्रिया के लिए हर secret पहुँच दर्ज करता है।
- [साइडकार](../साइडकार/): application के बगल में एक agent जो secrets लाता और नवीनीकृत करता है ताकि कोड केवल एक file पढ़े।
- [सॉल्टेड पासवर्ड हैशिंग](../सॉल्टेड-पासवर्ड-हैशिंग/): उपयोगकर्ता passwords के लिए, जिन्हें सत्यापित किया जाना चाहिए, पुनर्प्राप्ति योग्य secrets के रूप में संग्रहीत नहीं।

## संदर्भ और आगे पढ़ने के लिए

- OWASP Cheat Sheet Series, “Secrets Management Cheat Sheet”। <https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html>
- OWASP Cheat Sheet Series, “Key Management Cheat Sheet”। <https://cheatsheetseries.owasp.org/cheatsheets/Key_Management_Cheat_Sheet.html>
- Elaine Barker, *Recommendation for Key Management: Part 1, General*, NIST SP 800-57 Part 1 Revision 5, 2020। <https://doi.org/10.6028/NIST.SP.800-57pt1r5>
- MITRE, “CWE-798: Use of Hard-coded Credentials”। <https://cwe.mitre.org/data/definitions/798.html>
- Adam Wiggins, “The Twelve-Factor App: III. Config”। <https://12factor.net/config>
- HashiCorp, “Database secrets engine”, Vault दस्तावेज़ीकरण। <https://developer.hashicorp.com/vault/docs/secrets/databases>
- Amazon Web Services, “What is AWS Secrets Manager?”। <https://docs.aws.amazon.com/secretsmanager/latest/userguide/intro.html>
- Microsoft, “About Azure Key Vault”, Microsoft Learn। <https://learn.microsoft.com/en-us/azure/key-vault/general/overview>
- Kubernetes दस्तावेज़ीकरण, “Secrets”। <https://kubernetes.io/docs/concepts/configuration/secret/>
- External Secrets Operator दस्तावेज़ीकरण। <https://external-secrets.io/latest/>
