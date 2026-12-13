---
title: API की
slug: api-की
category: security
kind: pattern
summary: हर कॉल करने वाले program को एक लंबा यादृच्छिक secret दें जो उसे हर अनुरोध पर पहचानता है, उसका केवल एक hash संग्रहीत करें, और उस पहचान से scopes, समाप्ति, और निरस्तीकरण जोड़ें।
aliases:
  - एपीआई कुंजी
  - एपीआई की
  - एप्लिकेशन कुंजी
  - सदस्यता कुंजी
  - डेवलपर कुंजी
  - API Key
  - Application Key
  - Subscription Key
  - Developer Key
tags:
  - authentication
  - api-security
  - credentials
related:
  - एक्सेस-टोकन
  - डेलिगेटेड-ऑथराइज़ेशन
  - म्यूचुअल-tls
  - सीक्रेट-मैनेजमेंट
  - रेट-लिमिटिंग
  - api-गेटवे
  - सॉल्टेड-पासवर्ड-हैशिंग
  - न्यूनतम-विशेषाधिकार-का-सिद्धांत
---
# API की

## सारांश

एक API key एक लंबी, यादृच्छिक, अपारदर्शी string है जिसे एक program हर अनुरोध के साथ भेजता है ताकि server बता सके कि कौन सा client कॉल कर रहा है। server key का केवल एक hash संग्रहीत करता है, उस client को खोजता है जिसकी यह है, और उस client के scopes, quotas, और समाप्ति लागू करता है। अच्छी तरह किया जाए, तो यह सबसे सरल credential है जो server-to-server कॉलों के लिए अभी भी सुरक्षित है; लापरवाही से किया जाए, तो यह एक password है जो कभी समाप्त नहीं होता और हर repository में चिपका दिया जाता है।

## अन्य नाम

एप्लिकेशन कुंजी (application key), सदस्यता कुंजी (subscription key, Azure API Management), डेवलपर कुंजी (developer key), गुप्त कुंजी (secret key)। vendors अक्सर उन्हें “publishable” keys में विभाजित करते हैं, जो केवल पहचानती हैं, और “secret” keys में, जो प्रमाणित करती हैं।

## उद्देश्य

एक कॉल करने वाले application (एक व्यक्ति नहीं) को एक ऐसे credential से पहचानें और प्रमाणित करें जो किसी भी HTTP client से उपयोग में आसान, सत्यापित करने में सस्ता हो, और जिसे आप हर client के लिए स्वतंत्र रूप से सीमित, मापित, घुमा, और रद्द कर सकें।

## समस्या

मान लीजिए आप एक order-प्रबंधन platform चलाते हैं और आपके व्यापारी एक रात्रिकालीन script के साथ ऑर्डरों को अपने warehouse सिस्टमों में खींचना चाहते हैं। script एक server पर बिना निगरानी के चलती है, इसलिए वहाँ कोई password टाइप करने या एक login prompt अनुमोदित करने के लिए नहीं है। व्यापारी का developer कुछ ऐसा चाहता है जिसे वे एक environment variable में डाल सकें और `curl` के साथ एक header में भेज सकें।

पहला संस्करण आमतौर पर ऐसा दिखता है: एक config file में एक साझा token, `===` से तुलना किया, जो सब कुछ तक पहुँच देता है। जल्द ही आपके पास चालीस व्यापारी हैं, उनमें से एक ने token को एक सार्वजनिक repository में commit कर दिया है, आप नहीं बता सकते कि किस व्यापारी ने वे 2 million अनुरोध किए जिन्होंने पिछले मंगलवार डेटाबेस को धीमा किया, और लीक token को रद्द करना हर दूसरे integration को तोड़ देगा। आप एक व्यापारी को उनके analytics vendor को पूरी write पहुँच सौंपे बिना केवल-पढ़ने पहुँच देने भी नहीं दे सकते।

आपको प्रति client और प्रति उद्देश्य एक अलग credential चाहिए, जिसे server जल्दी पहचान सके, logs में आरोपित कर सके, कुछ operations तक सीमित कर सके, मात्रा में सीमित कर सके, और किसी और को छुए बिना अपने आप समाप्त कर सके।

## संदर्भ और प्रभावी कारक

- **कॉलर programs हैं।** कोई browser नहीं, कोई उपयोगकर्ता उपस्थित नहीं, और एक interactive login या एक दूसरे कारक का कोई मौक़ा नहीं।
- **सरलता अपनाने को चलाती है।** एक string वाला header हर भाषा, shell, और no-code उपकरण से काम करता है। कुछ भी भारी आपके साथ integrate करने की लागत बढ़ाता है।
- **keys लीक होती हैं।** वे source control, CI logs, screenshots, support tickets, और mobile app bundles में पहुँचती हैं। आपको मानना होगा कि कुछ उजागर होंगी और तेज़, लक्षित निरस्तीकरण की योजना बनानी होगी।
- **सत्यापन hot path पर है।** हर अनुरोध key जाँचता है, इसलिए जाँच सस्ती होनी चाहिए और एक timing oracle नहीं बननी चाहिए।
- **डेटाबेस सामग्री भी लीक होती है।** अगर आपकी key table निकाल ली जाती है, तो उसे हमलावर को काम करने वाले credentials नहीं देने चाहिए।
- **आरोपण मायने रखता है।** quotas, billing, दुरुपयोग प्रबंधन, और audit सभी को जानना है कि कौन से client ने एक कॉल की।
- **एक key एक bearer credential है।** जो भी इसे रखता है इसका उपयोग कर सकता है। key में कुछ भी सिद्ध नहीं करता कि भेजने वाला इसका सही स्वामी है।

## समाधान

हर client को एक [cryptographically secure random number generator](https://en.wikipedia.org/wiki/Cryptographically_secure_pseudorandom_number_generator) से उत्पन्न एक या अधिक keys जारी करें, कम से कम 128 bits (बेहतर 256) की entropy के साथ। client को पूरी key ठीक एक बार दिखाएँ, निर्माण पर, और उसके secret भाग का केवल एक hash संग्रहीत करें। हर key को एक सार्वजनिक पहचानकर्ता दें, स्वयं key में अंतर्निहित, ताकि आप एक indexed lookup से सही record खोज सकें और फिर स्थिर समय में hashes की तुलना कर सकें।

जिस चीज़ की आपको परवाह है वह सब key record से जोड़ें: स्वामी tenant, एक मानव-पठनीय नाम (“warehouse sync, production”), scopes की एक सूची, एक समाप्ति तिथि, एक निरस्तीकरण timestamp, और एक अंतिम-उपयोग timestamp। clients key को TLS पर एक header में भेजते हैं, कभी एक URL में नहीं, क्योंकि URLs proxy logs, browser इतिहास, और referrer headers में पहुँचते हैं।

प्रतिभागी हैं:

- **Client application**: key को अपने secret store में रखता है और इसे हर अनुरोध पर भेजता है।
- **Key जारीकर्ता**: एक self-service console या admin API जो keys बनाता, सूचीबद्ध करता, घुमाता, और रद्द करता है।
- **Key store**: key records की table, hashes रखती, कभी plaintext नहीं।
- **सत्यापक**: middleware (या एक [API गेटवे](../api-गेटवे/)) जो key को parse करता है, record खोजता है, hash, समाप्ति, और निरस्तीकरण जाँचता है, और client पहचान को अनुरोध से जोड़ता है।
- **Policy जाँचें**: प्राधिकरण के लिए scope जाँचें और client द्वारा keyed एक [रेट लिमिटिंग](../रेट-लिमिटिंग/) परत।

क्योंकि API keys मानव-चुने passwords के बजाय उच्च-entropy यादृच्छिक मान हैं, SHA-256 जैसा एक अकेला तेज़ hash उन्हें विश्राम में सुरक्षित करने के लिए पर्याप्त है। [सॉल्टेड पासवर्ड हैशिंग](../सॉल्टेड-पासवर्ड-हैशिंग/) में वर्णित धीमे, salted फ़ंक्शन कम-entropy secrets के अनुमान का विरोध करने के लिए मौजूद हैं; एक 256-bit यादृच्छिक secret का अनुमान नहीं लगाया जा सकता, इसलिए अतिरिक्त लागत केवल हर अनुरोध को धीमा करेगी।

## संरचना

```mermaid
sequenceDiagram
    participant Admin as Merchant developer
    participant Issuer as Key issuer
    participant Store as Key store
    participant Client as Client application
    participant API as API verifier
    Admin->>Issuer: create key (name, scopes, expiry)
    Issuer->>Store: insert id, SHA-256(secret), scopes
    Issuer-->>Admin: full key, shown once
    Admin->>Client: put key in secret store
    Client->>API: GET /orders, Authorization: Bearer prefix_id_secret
    API->>Store: find record by id
    API->>API: constant-time compare hashes, check expiry, revocation, scope
    API-->>Client: 200 orders, or 401 / 403
```

developer जारीकर्ता के ज़रिए एक key बनाता है, जो केवल hash संग्रहीत करता है और plaintext एक बार लौटाता है। client key को अपने secret store में रखता है और इसे हर कॉल के साथ प्रस्तुत करता है। सत्यापक अंतर्निहित पहचानकर्ता का उपयोग एक record लाने के लिए करता है, प्रस्तुत secret के hash की संग्रहीत hash से तुलना करता है, फिर अनुरोध के व्यावसायिक तर्क तक पहुँचने से पहले जीवनचक्र और scope जाँचता है।

## उदाहरण

नीचे की सर्विस `shop_live_<id>_<secret>` रूप में keys जारी करती है। prefix लीक keys को secret scanners के लिए पहचानना आसान बनाता है, पहचानकर्ता एक indexed lookup की अनुमति देता है, और secret 32 यादृच्छिक bytes है।

```typescript
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export type Scope = "orders:read" | "orders:write" | "inventory:read";

export interface ApiKeyRecord {
  id: string;
  tenantId: string;
  name: string;
  secretHash: Buffer;
  scopes: readonly Scope[];
  createdAt: Date;
  expiresAt: Date | null;
  revokedAt: Date | null;
  lastUsedAt: Date | null;
}

export interface ApiKeyRepository {
  insert(record: ApiKeyRecord): Promise<void>;
  findById(id: string): Promise<ApiKeyRecord | undefined>;
  touch(id: string, at: Date): Promise<void>;
  revoke(id: string, at: Date): Promise<void>;
}

const KEY_PATTERN = /^shop_live_(?<id>[0-9a-f]{16})_(?<secret>[A-Za-z0-9_-]{43})$/;
const DAY_MS = 86_400_000;

const sha256 = (value: string): Buffer => createHash("sha256").update(value, "utf8").digest();

export class ApiKeyService {
  constructor(
    private readonly repo: ApiKeyRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async issue(tenantId: string, name: string, scopes: readonly Scope[], ttlDays = 365) {
    const id = randomBytes(8).toString("hex");
    const secret = randomBytes(32).toString("base64url"); // 43 characters
    const createdAt = this.now();
    await this.repo.insert({
      id,
      tenantId,
      name,
      secretHash: sha256(secret),
      scopes,
      createdAt,
      expiresAt: new Date(createdAt.getTime() + ttlDays * DAY_MS),
      revokedAt: null,
      lastUsedAt: null,
    });
    // The only time the plaintext exists on the server side.
    return { id, key: `shop_live_${id}_${secret}` };
  }

  async authenticate(presented: string): Promise<ApiKeyRecord | null> {
    const groups = KEY_PATTERN.exec(presented)?.groups;
    if (!groups?.id || !groups.secret) return null;

    const record = await this.repo.findById(groups.id);
    if (!record) return null;
    if (!timingSafeEqual(record.secretHash, sha256(groups.secret))) return null;

    const now = this.now();
    if (record.revokedAt) return null;
    if (record.expiresAt && record.expiresAt <= now) return null;

    this.repo.touch(record.id, now).catch(() => {}); // best effort, off the hot path
    return record;
  }

  async rotate(old: ApiKeyRecord): Promise<{ id: string; key: string }> {
    // Issue a replacement with the same scopes; the old key stays valid until revoked.
    return this.issue(old.tenantId, `${old.name} (rotated)`, old.scopes);
  }

  revoke(id: string): Promise<void> {
    return this.repo.revoke(id, this.now());
  }
}
```

यहाँ एक सादे Node.js HTTP handler में सत्यापक है। यह key को `Authorization` header में स्वीकार करता है, “आप कौन हैं?” (401) को “आप यह नहीं कर सकते” (403) से अलग करता है, और tenant पहचान को rate limiter और व्यावसायिक तर्क को सौंपता है।

```typescript
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

declare const apiKeys: ApiKeyService;
declare const rateLimiter: { tryAcquire(clientId: string): boolean };
declare function listOrders(tenantId: string): Promise<unknown[]>;

function presentedKey(req: IncomingMessage): string | null {
  const header = req.headers.authorization;
  return header?.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : null;
}

async function requireKey(req: IncomingMessage, res: ServerResponse, scope: Scope) {
  const key = presentedKey(req);
  const record = key ? await apiKeys.authenticate(key) : null;
  if (!record) {
    res.writeHead(401, { "www-authenticate": 'Bearer realm="orders-api"' }).end();
    return null;
  }
  if (!record.scopes.includes(scope)) {
    res.writeHead(403, { "content-type": "application/json" })
      .end(JSON.stringify({ error: "insufficient_scope", required: scope }));
    return null;
  }
  if (!rateLimiter.tryAcquire(record.id)) {
    res.writeHead(429, { "retry-after": "1" }).end();
    return null;
  }
  return record;
}

createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/v1/orders") {
    const client = await requireKey(req, res, "orders:read");
    if (!client) return;
    const orders = await listOrders(client.tenantId);
    res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(orders));
    return;
  }
  res.writeHead(404).end();
}).listen(8080);
```

कुछ विवरण सुरक्षा वहन करते हैं। hash तुलना `timingSafeEqual` उपयोग करती है ताकि प्रतिक्रिया समय यह प्रकट न करे कि कितने bytes मेल खाए (एक [timing attack](https://en.wikipedia.org/wiki/Timing_attack))। दोनों buffers SHA-256 digests हैं, इसलिए उनकी लंबाई हमेशा बराबर होती है, जो `timingSafeEqual` को चाहिए। rate limiter key के पहचानकर्ता द्वारा keyed है, जो quotas को प्रति IP पते के बजाय प्रति client बनाता है। और rotation दो कदम है: नई key जारी करें, client को इसे deploy करने दें, फिर पुरानी को रद्द करें जब उसका अंतिम-उपयोग timestamp हिलना बंद कर दे।

## कब उपयोग करें

- server-to-server integrations जहाँ एक साझेदार या ग्राहक आपकी API के विरुद्ध बिना निगरानी का कोड चलाता है।
- सार्वजनिक APIs जहाँ आपको quotas, billing, analytics, और दुरुपयोग प्रबंधन के लिए उपयोग आरोपित करना है।
- आंतरिक उपकरण और scripts जिन्हें संकीर्ण scopes के साथ एक सरल, रद्द करने योग्य credential चाहिए।
- गुमनाम, कम-जोखिम endpoints के लिए एक client पहचानकर्ता के रूप में (एक maps widget के लिए एक publishable key), जहाँ यह उपयोग मापता है और referrer या app द्वारा प्रतिबंधित है, गोपनीयता के किसी दावे के बिना।
- जब आपके उपभोक्ता परिष्कार में व्यापक रूप से भिन्न हैं और एक header-आधारित credential एकमात्र विकल्प है जिसे वे सभी अपना सकते हैं।

## कब उपयोग न करें

- एक अंतिम उपयोगकर्ता की ओर से कार्य करने के लिए। [डेलिगेटेड ऑथराइज़ेशन](../डेलिगेटेड-ऑथराइज़ेशन/) (उदाहरण के लिए OAuth 2.0) उपयोग करें ताकि उपयोगकर्ता सहमति दे और परिणामी [एक्सेस टोकन](../एक्सेस-टोकन/) उनकी पहचान ले जाए और जल्दी समाप्त हो।
- किसी भी संवेदनशील चीज़ के लिए browser JavaScript या mobile apps के अंदर। एक device पर भेजी गई कोई भी चीज़ निकाली जा सकती है, इसलिए वहाँ एक “secret” key सार्वजनिक है।
- आपके अपने platform के अंदर उच्च-आश्वासन सर्विस-से-सर्विस traffic के लिए, जहाँ [म्यूचुअल TLS](../म्यूचुअल-tls/) या अल्पकालिक workload tokens आपको कब्ज़े का प्रमाण और स्वचालित rotation देते हैं।
- जब विनियमन या आपका ख़तरा मॉडल प्रमाण माँगता है कि भेजने वाले के पास एक private key है। एक bearer key केवल सिद्ध करती है कि भेजने वाले के पास string की एक प्रति है।
- एक उच्च-मूल्य write API पर एकमात्र नियंत्रण के रूप में। keys को scopes, IP allowlists, अनुरोध हस्ताक्षर के साथ जोड़ें, या मज़बूत credentials पर जाएँ।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| clients के लिए किसी भी भाषा या उपकरण से उपयोग में तुच्छ | bearer credential: एक लीक key रद्द होने तक किसी के लिए भी काम करती है |
| सत्यापित करने में सस्ती: एक indexed lookup और एक hash | डिफ़ॉल्ट रूप से दीर्घकालिक, इसलिए जोखिम खिड़कियाँ लंबी हैं |
| quotas, billing, और audit के लिए प्रति-client आरोपण | एक application को पहचानती है, एक उपयोगकर्ता को नहीं, इसलिए कोई प्रति-उपयोगकर्ता सहमति नहीं |
| प्रति key स्वतंत्र निरस्तीकरण और scoping | rotation clients के फिर से deploy करने पर निर्भर है, जो कई कभी नहीं करते |
| विश्राम में hash का मतलब है कि एक चुराई table कोई उपयोगी keys नहीं देती | दुरुपयोग में आसान (URLs में, front-end कोड में, logs में keys) |

केंद्रीय तनाव सुविधा बनाम जोखिम है। वह गुण जो API keys को लोकप्रिय बनाता है (एक स्थिर string जो कहीं भी काम करती है) वही गुण है जो उन्हें ख़तरनाक बनाता है, क्योंकि एक स्थिर string कहीं भी कॉपी की जा सकती है। आप लीक को झेलने योग्य बनाकर तनाव प्रबंधित करते हैं: संकीर्ण scopes, समाप्ति तिथियाँ, scanning के लिए पहचानने योग्य prefixes, अंतिम-उपयोग ट्रैकिंग ताकि आप मृत keys देख सकें, और एक-click निरस्तीकरण। जब दाँव उससे आगे बढ़ते हैं जो झेलने योग्य लीक कवर कर सकते हैं, तो अल्पकालिक tokens या [म्यूचुअल TLS](../म्यूचुअल-tls/) पर कदम बढ़ाएँ।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **अपनी keys पर prefix लगाएँ।** `shop_live_` जैसा एक विशिष्ट prefix आपको, आपके ग्राहकों को, और source-hosting secret scanners को लीक keys पहचानने देता है। test और live वातावरणों के लिए अलग prefixes test keys को production में काम करने से रोकते हैं।
- **पूरी key कभी log न करें।** केवल पहचानकर्ता log करें। एक बचाव के रूप में key पैटर्न के लिए अपनी logging pipeline में redaction जोड़ें।
- **पहचान को गोपनीयता से अलग करें।** अगर एक key को एक client app में अंतर्निहित होना ही है, तो इसे सार्वजनिक मानें, इसे referrer, bundle ID, या API द्वारा प्रतिबंधित करें, और quotas लागू करें। secret keys को servers पर रखें।
- **401 और 403 सही लौटाएँ।** अनुपस्थित या अमान्य keys को 401 मिलता है; एक scope से वंचित वैध keys को 403 मिलता है। यह प्रकट न करें कि एक दिया पहचानकर्ता मौजूद है या नहीं।
- **rotation को ओवरलैप के रूप में योजना बनाएँ।** प्रति client कम से कम दो सक्रिय keys की अनुमति दें ताकि वे बिना downtime के बदल सकें।
- **अनुरोध हस्ताक्षर पर विचार करें।** उच्च आश्वासन के लिए, secret को पूरी तरह तार से दूर रखें और clients से हर अनुरोध को method, path, timestamp, और body hash पर एक [HMAC](https://en.wikipedia.org/wiki/HMAC) से हस्ताक्षरित करवाएँ। AWS Signature Version 4 एक प्रसिद्ध उदाहरण है।
- **सत्यापन परिणामों को थोड़ी देर cache करें।** हाल के lookups का एक छोटा in-memory cache डेटाबेस को hot path से बाहर रखता है, लेकिन TTL छोटा रखें ताकि निरस्तीकरण जल्दी प्रभावी हो।
- **client की ओर keys को किसी भी दूसरे secret की तरह संग्रहीत करें।** अपने उपभोक्ताओं को [सीक्रेट मैनेजमेंट](../सीक्रेट-मैनेजमेंट/) की सिफ़ारिश करें, Git में commit की `.env` files की नहीं।

## ज्ञात उपयोग

- स्ट्राइप `sk_live_` और `pk_live_` शैली prefixes के साथ secret और publishable keys जारी करता है, साथ ही सीमित अनुमतियों वाली प्रतिबंधित keys।
- गूगल Cloud application और API प्रतिबंधों के साथ API keys का समर्थन करता है, और उपयोगकर्ता पहचान की ज़रूरत वाली किसी भी चीज़ के लिए दूसरे credentials की सिफ़ारिश करता है।
- एज़्योर API Management उपभोक्ताओं को पहचानने और products और quotas लागू करने के लिए एक header में भेजी subscription keys उपयोग करता है।
- अमेज़न API Gateway throttling और quotas के लिए usage plans के साथ API keys उपयोग करता है, और इसका दस्तावेज़ीकरण प्राधिकरण के लिए केवल उन पर निर्भर रहने के विरुद्ध सलाह देता है।
- गिटहब ने prefixed token स्वरूप (जैसे `ghp_`) अपनाए ताकि लीक tokens secret scanning द्वारा पता लगाए जा सकें।

## संबंधित पैटर्न

- [एक्सेस टोकन](../एक्सेस-टोकन/): एक authorization server द्वारा जारी अल्पकालिक, अक्सर उपयोगकर्ता-बद्ध credential; जब एक उपयोगकर्ता शामिल हो तो इसे पसंद करें।
- [डेलिगेटेड ऑथराइज़ेशन](../डेलिगेटेड-ऑथराइज़ेशन/): एक उपयोगकर्ता की ओर से कार्य करने के लिए OAuth-शैली प्रवाह, जिसे API keys व्यक्त नहीं कर सकतीं।
- [म्यूचुअल TLS](../म्यूचुअल-tls/): कॉलर को एक certificate और private key से प्रमाणित करता है, कब्ज़े का प्रमाण देते हुए जो एक bearer key में नहीं।
- [सॉल्टेड पासवर्ड हैशिंग](../सॉल्टेड-पासवर्ड-हैशिंग/): मानव-चुने secrets के लिए सही भंडारण; यादृच्छिक API keys को केवल एक तेज़ hash चाहिए।
- [सीक्रेट मैनेजमेंट](../सीक्रेट-मैनेजमेंट/): जहाँ clients को अपनी keys रखनी चाहिए, और उन्हें कैसे घुमाना है।
- [रेट लिमिटिंग](../रेट-लिमिटिंग/): प्रति-client quotas लागू करने के लिए API key पहचान द्वारा keyed।
- [API गेटवे](../api-गेटवे/): कई backend सर्विसों के लिए keys को एक बार सत्यापित करने की एक सामान्य जगह।
- [न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/): वह कारण कि हर key को काम करने वाले सबसे संकीर्ण scopes रखने चाहिए।

## संदर्भ और आगे पढ़ने के लिए

- OWASP, “OWASP Top 10 API Security Risks, 2023”। <https://owasp.org/API-Security/editions/2023/en/0x11-t10/>
- OWASP, “API2:2023 Broken Authentication”। <https://owasp.org/API-Security/editions/2023/en/0xa2-broken-authentication/>
- OWASP Cheat Sheet Series, “REST Security Cheat Sheet”। <https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html>
- Google Cloud, “Best practices for managing API keys”। <https://cloud.google.com/docs/authentication/api-keys-best-practices>
- Microsoft, “Subscriptions in Azure API Management”, Microsoft Learn। <https://learn.microsoft.com/en-us/azure/api-management/api-management-subscriptions>
- Amazon Web Services, “Usage plans and API keys for REST APIs in API Gateway”। <https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-api-usage-plans.html>
- Stripe, “API keys” दस्तावेज़ीकरण। <https://docs.stripe.com/keys>
- GitHub Engineering, “Behind GitHub's new authentication token formats”, 2021। <https://github.blog/engineering/platform-security/behind-githubs-new-authentication-token-formats/>
- M. Jones और D. Hardt, “The OAuth 2.0 Authorization Framework: Bearer Token Usage”, RFC 6750, IETF, 2012। <https://www.rfc-editor.org/rfc/rfc6750>
- Wikipedia, “API key”। <https://en.wikipedia.org/wiki/API_key>
