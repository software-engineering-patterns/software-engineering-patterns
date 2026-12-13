---
title: गेटकीपर
slug: गेटकीपर
category: cloud
kind: pattern
summary: अपनी विश्वसनीय सर्विसों के सामने एक समर्पित, न्यूनतम विशेषाधिकार वाला host रखें जो हर request को आगे भेजने से पहले मान्य और साफ़ करे, ताकि एक समझौता किया गया किनारा सीधे आपकी keys या डेटा तक न पहुँच सके।
aliases:
  - द्वारपाल
  - गेटकीपर
  - द्वारपाल होस्ट
  - Gatekeeper
  - Gatekeeper host
  - Validating broker
tags:
  - security
  - cloud
  - defense-in-depth
  - distributed-systems
related:
  - वैले-की
  - api-गेटवे
  - गेटवे-ऑफ़लोडिंग
  - डिफ़ेंस-इन-डेप्थ
  - न्यूनतम-विशेषाधिकार-का-सिद्धांत
  - ज़ीरो-ट्रस्ट-आर्किटेक्चर
  - इनपुट-वैलिडेशन
  - फ़ेडरेटेड-आइडेंटिटी
---
# गेटकीपर

## सारांश

एक द्वारपाल एक छोटा, अलग से तैनात host है जो clients और उन सर्विसों के बीच बैठता है जो आपका संवेदनशील डेटा या credentials रखती हैं। यह हर request स्वीकार करता है, उसे जाँचता और साफ़ करता है, और केवल सुगठित, अधिकृत requests को एक निजी चैनल पर विश्वसनीय host को अग्रेषित करता है। द्वारपाल स्वयं कोई storage keys और कोई बिज़नेस लॉजिक नहीं रखता, इसलिए उसमें सेंध लगाने वाला हमलावर बहुत कम पाता है।

## अन्य नाम

द्वारपाल होस्ट (gatekeeper host), सत्यापन करने वाला ब्रोकर (validating broker)। माइक्रोसॉफ़्ट के मूल *Cloud Design Patterns* मार्गदर्शन ने विश्वसनीय पक्ष को “trusted host” और द्वारपाल को clients और उस host के बीच एक “broker” के रूप में वर्णित किया।

## उद्देश्य

सबसे महत्वपूर्ण सर्विसों की [attack surface](https://en.wikipedia.org/wiki/Attack_surface) को सिकोड़ें, सारे सार्वजनिक ट्रैफ़िक को एक कठोर, न्यूनतम विशेषाधिकार वाले मध्यस्थ से गुज़रने पर मजबूर करके जो secrets या डेटा के पास पहुँचने से पहले कुछ भी विकृत या अनधिकृत अस्वीकार करता है।

## समस्या

एक खुदरा विक्रेता के लिए एक ऑर्डर-प्रबंधन API की कल्पना करें। यह internet पर उजागर एक web application के रूप में चलता है, और वही प्रक्रिया ऑर्डर डेटाबेस की connection string, refund tokens की हस्ताक्षर key, और invoice PDFs के लिए एक storage खाता key रखती है। हर request सीधे उस प्रक्रिया पर उतरता है।

अब एक कमज़ोरी सामने आती है: JSON library में एक deserialization bug, फ़ाइल download endpoint में एक path traversal, या एक logging सहायक में एक header-injection दोष। क्योंकि सार्वजनिक-सामने कोड और विशेषाधिकार प्राप्त कोड एक ही प्रक्रिया हैं, एक अकेला exploit हमलावर को एक क़दम में डेटाबेस credentials और storage key सौंप देता है। पार करने को कोई दूसरी रेखा नहीं। कम नाटकीय समस्याओं के साथ भी यही होता है: एक client एक 200 MB body या गहराई से nested JSON भेजता है, और जिस प्रक्रिया को ऑर्डर सेवा करने चाहिए वह अपनी memory कचरा parse करने में खर्च करती है।

आप हर endpoint को patch करते रह सकते हैं, लेकिन संरचनात्मक समस्या बनी रहती है। अजनबियों से बात करने वाला component वही component है जो keys रखता है।

## संदर्भ और प्रभावी कारक

- **सार्वजनिक endpoints पर लगातार हमला होता है।** कोई भी internet-सामने प्रक्रिया हर दिन विकृत input, scanning, और exploit प्रयास देखेगी।
- **secrets किनारे से दूर रहना चाहते हैं।** डेटाबेस credentials, हस्ताक्षर keys, और storage keys एक ऐसी प्रक्रिया में होनी चाहिए जहाँ अविश्वसनीय input कभी बिना छने न पहुँचे।
- **सत्यापन दोहराव भरा और भूलने में आसान है।** आकार सीमाएँ, content-type जाँचें, schema जाँचें, और header स्वच्छता कई endpoints के लिए एक जैसी हैं और जब हर टीम उन्हें हाथ से लिखती है तो छूट जाती हैं।
- **हर hop latency और पैसा लेता है।** एक अलग host एक नेटवर्क round trip, एक और तैनाती, और scale करने को एक और चीज़ जोड़ता है।
- **द्वारपाल अब एक अवरोध बिंदु है।** अगर यह विफल होता है या साथ नहीं दे पाता, तो पूरा application अनुपलब्ध है।
- **दो स्थानों में सत्यापन भटकता है।** द्वारपाल और विश्वसनीय host को इस पर सहमत होना चाहिए कि एक मान्य request कैसा दिखता है, वरना एक वह अस्वीकार करेगा जो दूसरा स्वीकार करता है।

## समाधान

application को दो भूमिकाओं में बाँटें जो अलग विशेषाधिकारों के साथ अलग hosts पर चलती हैं।

- **द्वारपाल**: सार्वजनिक endpoint वाला एकमात्र component। यह client connection समाप्त करता है, कॉलर को प्रमाणित करता है (या एक पहचान प्रदाता द्वारा जारी token सत्यापित करता है), request आकार मान्य करता है, आकार और दर सीमाएँ लागू करता है, उन headers को हटाता या फिर से लिखता है जिन्हें client को नियंत्रित नहीं करना चाहिए, और साफ़ किया request अग्रेषित करता है। इसकी storage तक कोई पहुँच नहीं, विश्वसनीय host के प्रति स्वयं को प्रमाणित करने की ज़रूरत से अधिक कोई secrets नहीं, और कोई बिज़नेस लॉजिक नहीं।
- **विश्वसनीय host**: वह सर्विस जो डेटा पहुँच और secrets रखती है। यह केवल द्वारपाल से connections स्वीकार करती है, एक आंतरिक नेटवर्क पर या [mutual TLS](https://en.wikipedia.org/wiki/Mutual_authentication) के साथ, और कभी सीधे clients से नहीं।
- **निजी चैनल**: दोनों के बीच का नेटवर्क पथ, नेटवर्क नियमों से बंद ताकि कुछ और विश्वसनीय host तक न पहुँच सके।
- **Client**: बाहर की कोई भी चीज़, विश्वसनीय हो या नहीं।

बात अलगाव की है। अगर द्वारपाल समझौता हो जाता है, तो हमलावर एक ऐसा box रखता है जो विश्वसनीय host को केवल वही संकीर्ण requests का समूह भेज सकता है जिसकी द्वारपाल को पहले से अनुमति थी। विश्वसनीय host फिर भी अपने inputs मान्य करता है (यह [डिफ़ेंस इन डेप्थ](../डिफ़ेंस-इन-डेप्थ/) है, उसका प्रतिस्थापन नहीं), लेकिन अब वह खुले internet का सामना नहीं करता।

## संरचना

```mermaid
flowchart LR
    C[Client] -->|HTTPS, untrusted| G[Gatekeeper<br/>validate, sanitize,<br/>authenticate]
    G -->|rejected| C
    G -->|private network, mTLS| T[Trusted host<br/>business logic]
    T --> DB[(Orders database)]
    T --> S[(Invoice storage)]
    KV[Secrets] -.-> T
```

client केवल द्वारपाल को देखता है। द्वारपाल या तो एक सामान्य त्रुटि के साथ request अस्वीकार करता है या उसका सामान्यीकृत वर्ज़न निजी चैनल के पार अग्रेषित करता है। केवल विश्वसनीय host secrets पढ़ सकता है और डेटा भंडारों तक पहुँच सकता है। केवल कोड नहीं, नेटवर्क नियम लागू करते हैं कि विश्वसनीय host द्वारपाल के अलावा कहीं से ट्रैफ़िक स्वीकार न करे।

## उदाहरण

नीचे का द्वारपाल web-मानक `Request` और `Response` प्रकार उपयोग करता है (Node.js 18 और बाद, Deno, और Bun में उपलब्ध)। यह एक refund endpoint संभालता है: यह method और path को एक allowlist के विरुद्ध जाँचता है, body आकार सीमित करता है, JSON आकार मान्य करता है, एक डाले गए verifier के ज़रिए कॉलर का token सत्यापित करता है, और अपने सर्विस credential के साथ एक फिर से बनाया request अग्रेषित करता है। यह कभी client headers आँख मूँदकर अग्रेषित नहीं करता।

```typescript
type Route = {
  method: "GET" | "POST";
  pattern: RegExp;
  maxBodyBytes: number;
  validate?: (body: unknown) => string | null; // returns an error message or null
  requiredScope: string;
};

interface Caller { subject: string; scopes: readonly string[] }

interface GatekeeperConfig {
  trustedBaseUrl: string;                 // internal address, unreachable from the internet
  serviceToken: () => Promise<string>;    // short-lived credential for gatekeeper -> trusted host
  verifyCaller: (bearer: string) => Promise<Caller | null>;
  routes: readonly Route[];
  log: (event: Record<string, unknown>) => void;
}

const validateRefund = (body: unknown): string | null => {
  if (typeof body !== "object" || body === null) return "body must be an object";
  const { orderId, amountCents, reason } = body as Record<string, unknown>;
  if (typeof orderId !== "string" || !/^ord_[a-z0-9]{12}$/.test(orderId)) return "invalid orderId";
  if (!Number.isInteger(amountCents) || (amountCents as number) <= 0 || (amountCents as number) > 500_000) {
    return "amountCents out of range";
  }
  if (typeof reason !== "string" || reason.length > 500) return "invalid reason";
  return null;
};

export function createGatekeeper(config: GatekeeperConfig) {
  const reject = (status: number, requestId: string) =>
    new Response(JSON.stringify({ error: status === 401 ? "unauthorized" : "bad request", requestId }), {
      status,
      headers: { "content-type": "application/json" },
    });

  return async function handle(request: Request): Promise<Response> {
    const requestId = crypto.randomUUID();
    const url = new URL(request.url);
    const route = config.routes.find((r) => r.method === request.method && r.pattern.test(url.pathname));
    if (!route) return reject(404, requestId);

    const auth = request.headers.get("authorization") ?? "";
    const caller = auth.startsWith("Bearer ") ? await config.verifyCaller(auth.slice(7)) : null;
    if (!caller) return reject(401, requestId);
    if (!caller.scopes.includes(route.requiredScope)) return reject(403, requestId);

    let body: string | undefined;
    if (request.method === "POST") {
      if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return reject(415, requestId);
      const raw = await request.arrayBuffer();
      if (raw.byteLength > route.maxBodyBytes) return reject(413, requestId);
      let parsed: unknown;
      try {
        parsed = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(raw));
      } catch {
        return reject(400, requestId);
      }
      const problem = route.validate?.(parsed);
      if (problem) {
        config.log({ requestId, subject: caller.subject, rejected: problem });
        return reject(400, requestId);
      }
      body = JSON.stringify(parsed); // re-serialize: forward only what we parsed
    }

    // Build a fresh request. Client headers such as X-Forwarded-For or X-Internal-User are not copied.
    const upstream = await fetch(new URL(url.pathname + url.search, config.trustedBaseUrl), {
      method: request.method,
      body,
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${await config.serviceToken()}`,
        "x-request-id": requestId,
        "x-caller-subject": caller.subject,
      },
      signal: AbortSignal.timeout(5_000),
    });

    // Do not leak internal error details to the outside.
    if (upstream.status >= 500) return reject(502, requestId);
    return new Response(upstream.body, {
      status: upstream.status,
      headers: { "content-type": upstream.headers.get("content-type") ?? "application/json", "x-request-id": requestId },
    });
  };
}
```

refund सर्विस के लिए इसे जोड़ना ऐसा दिखता है:

```typescript
declare function verifyJwt(token: string): Promise<Caller | null>;
declare function fetchManagedIdentityToken(audience: string): Promise<string>;

const gatekeeper = createGatekeeper({
  trustedBaseUrl: "https://orders.internal.example:8443",
  serviceToken: () => fetchManagedIdentityToken("api://orders-internal"),
  verifyCaller: verifyJwt,
  log: (event) => console.info(JSON.stringify(event)),
  routes: [
    { method: "GET", pattern: /^\/orders\/ord_[a-z0-9]{12}$/, maxBodyBytes: 0, requiredScope: "orders.read" },
    { method: "POST", pattern: /^\/refunds$/, maxBodyBytes: 4_096, validate: validateRefund, requiredScope: "refunds.write" },
  ],
});

// In Deno or Bun: Deno.serve(gatekeeper) or Bun.serve({ fetch: gatekeeper }).
```

कुछ चुनाव जानबूझकर हैं। route table एक allowlist है, इसलिए एक endpoint जिसे किसी ने पंजीकृत नहीं किया पहुँच से बाहर है। body parse और फिर से serialize किया जाता है, इसलिए दोहरी keys या अजीब encodings पर निर्भर चालें यात्रा में नहीं बचतीं। द्वारपाल अपने अल्पकालिक token से विश्वसनीय host के प्रति प्रमाणित होता है, और विश्वसनीय host फिर भी `x-caller-subject` के लिए क्रिया को अधिकृत करता है, जिस पर वह केवल इसलिए विश्वास कर सकता है क्योंकि नेटवर्क किसी और को वह header सेट नहीं करने देता।

## कब उपयोग करें

- आपका application संवेदनशील डेटा संभालता है या उच्च-मूल्य secrets (भुगतान, स्वास्थ्य, पहचान) रखता है और सार्वजनिक internet पर उजागर है।
- आपको एक अनुपालन या audit आवश्यकता पूरी करनी है जो internet-सामने components को डेटा भंडारों से अलग करने की माँग करती है।
- कई endpoints को एक ही सत्यापन और स्वच्छता नियम चाहिए, और आप उन्हें एक स्थान पर सुसंगत रूप से लागू करना चाहते हैं।
- आप एक वितरित सिस्टम चलाते हैं जहाँ एक अकेला समझौता किया गया किनारा node सीधे storage या key vaults तक नहीं पहुँच सकना चाहिए।
- आप उन साझेदारों या devices से ट्रैफ़िक स्वीकार करते हैं जिन्हें आप नियंत्रित नहीं करते और उनके और अपनी मुख्य सर्विसों के बीच एक कठोर बफ़र चाहते हैं।

## कब उपयोग न करें

- एक छोटे, विश्वसनीय उपयोगकर्ता आधार वाले निजी नेटवर्क पर आंतरिक tools, जहाँ अतिरिक्त hop कम ख़रीदता है।
- latency-महत्वपूर्ण पथ जहाँ एक अतिरिक्त नेटवर्क round trip अस्वीकार्य है और विश्वसनीय host पहले से अच्छी तरह मान्य करता है।
- जब एक मौजूदा [API गेटवे](../api-गेटवे/) या web application firewall पहले से वही नियम लागू करता है और आपके secrets से अलग चलता है। उसके पीछे एक दूसरा द्वारपाल जोड़ना केवल काम दोहराता है।
- जब clients को बड़े binary objects तक सीधी पहुँच चाहिए। gigabytes को एक validator से stream करने के बजाय उन्हें [वैले की](../वैले-की/) के साथ एक दायरे वाला, समय-सीमित token दें।
- विश्वसनीय host के अंदर सत्यापन के विकल्प के रूप में। अगर आप विश्वसनीय host से जाँचें हटाने के लालच में हैं क्योंकि “द्वारपाल यह करता है”, तो आपने वह गहराई में रक्षा खो दी है जो पैटर्न को उचित ठहराती थी।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| secrets और storage सार्वजनिक किनारे से पहुँच से बाहर हैं | अतिरिक्त नेटवर्क hop हर request में latency जोड़ता है |
| द्वारपाल से समझौता करने से कम मिलता है | तैनात, patch, निगरानी, और scale करने को एक और सर्विस |
| केंद्रीय, सुसंगत request सत्यापन और स्वच्छता | अतिरिक्त रूप से न चलाने पर विफलता का एकल बिंदु |
| विकृत और बहुत बड़े requests कभी विश्वसनीय-host संसाधन नहीं खाते | सत्यापन नियम विश्वसनीय host की अपेक्षाओं से भटक सकते हैं |
| हर बाहरी request के लिए स्पष्ट audit बिंदु | टीमें ग़लती से द्वारपाल को रक्षा की एकमात्र रेखा मान सकती हैं |

केंद्रीय तनाव अलगाव बनाम लागत है। आपका जोड़ा हर अलगाव (अलग प्रक्रिया, अलग host, अलग नेटवर्क, अलग पहचान) एक सेंध को बढ़ाना कठिन बनाता है, और हर एक latency, परिचालन भार, और एक ऐसा component भी जोड़ता है जो विफल हो सकता है। इस आधार पर तय करें कि किनारे का एक समझौता क्या उजागर करेगा। अगर उत्तर “भुगतान डेटाबेस” है, तो अलगाव के लिए भुगतान करें। अगर यह “एक केवल-पढ़ने वाली उत्पाद सूची” है, तो एक अच्छी तरह कॉन्फ़िगर gateway शायद पर्याप्त है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **अलगाव को केवल कोड में नहीं, नेटवर्क में लागू करें।** विश्वसनीय host को एक निजी subnet पर या एक निजी endpoint के पीछे रखें, और केवल द्वारपाल की पहचान या पता सीमा से inbound ट्रैफ़िक की अनुमति दें। वरना एक हमलावर बस उसके चारों ओर जा सकता है।
- **द्वारपाल को [न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/) के साथ चलाएँ।** कोई storage keys नहीं, कोई डेटाबेस credentials नहीं, कॉन्फ़िगरेशन तक कोई लेखन पहुँच नहीं। विश्वसनीय host को कॉल करने के लिए एक प्रबंधित पहचान या अल्पकालिक token उपयोग करें।
- **allowlists को प्राथमिकता दें।** जो routes, methods, content types, और fields आप स्वीकार करते हैं उन्हें पंजीकृत करें। “ख़राब” input की denylists अगली encoding चाल से हार जाती हैं।
- **requests अग्रेषित करने के बजाय फिर से बनाएँ।** केवल वे headers कॉपी करें जिन्हें आप भेजना चाहते हैं। कुछ भी हटाएँ जिसे downstream सर्विसें विश्वसनीय मान सकती हैं, जैसे पहचान या अग्रेषण headers।
- **उबाऊ त्रुटियाँ लौटाएँ।** आंतरिक विफलताओं को एक correlation ID वाले सामान्य responses पर map करें; विवरण अंदर log करें।
- **इसे scale और प्रतिकृत करें।** एक load balancer के पीछे कई द्वारपाल instances चलाएँ, और इसकी latency पर विश्वसनीय host जितनी ही बारीकी से नज़र रखें।
- **इसे पतला रखें।** जिस क्षण बिज़नेस लॉजिक द्वारपाल में घुसता है, उसे डेटा पहुँच चाहिए, और अलगाव चला जाता है।
- **शत्रुतापूर्ण input से टेस्ट करें।** द्वारपाल को बहुत बड़े bodies, अमान्य UTF-8, गहराई से nested JSON, और अप्रत्याशित methods से fuzz करें, और assert करें कि कुछ भी विश्वसनीय host तक नहीं पहुँचता।

## ज्ञात उपयोग

- माइक्रोसॉफ़्ट Azure Architecture Center में Gatekeeper पैटर्न दस्तावेज़ित करता है और नेटवर्क पक्ष को निजी endpoints, virtual network नियमों, और प्रबंधित पहचानों से लागू करता है।
- वेब एप्लिकेशन फ़ायरवॉल, जैसे ओवास्प मॉडसिक्योरिटी कोर रूल सेट, एडब्ल्यूएस वैफ़, और एज़्योर वेब एप्लिकेशन फ़ायरवॉल, एप्लिकेशनों के सामने द्वारपाल भूमिका का अनुरोध-निरीक्षण वाला आधा हिस्सा करते हैं।
- कई भुगतान सिस्टम card डेटा परिवेश को एक अलग tokenizing परत के पीछे रखते हैं, ताकि केवल एक छोटा, audited component कभी कच्चे card नंबर देखे, जो PCI DSS (Payment Card Industry Data Security Standard) आकलनों का दायरा संकीर्ण करता है।

## संबंधित पैटर्न

- [वैले की](../वैले-की/): clients को सीधी storage पहुँच के लिए एक संकीर्ण, समय-सीमित token देता है; द्वारपाल उन्हें storage से पूरी तरह दूर रखता है। वे अक्सर एक साथ दिखते हैं।
- [API गेटवे](../api-गेटवे/): routing, संयोजन, और cross-cutting चिंताओं के लिए एक सामान्य एकल प्रवेश बिंदु; एक द्वारपाल संकीर्ण है और secrets से अपने अलगाव से परिभाषित है।
- [गेटवे ऑफ़लोडिंग](../गेटवे-ऑफ़लोडिंग/): TLS और प्रमाणीकरण जैसी साझा चिंताओं को सुविधा के लिए एक gateway पर ले जाता है; द्वारपाल सुरक्षा के लिए सत्यापन को एक अलग host पर ले जाता है।
- [डिफ़ेंस इन डेप्थ](../डिफ़ेंस-इन-डेप्थ/): वह सिद्धांत जिसकी द्वारपाल सेवा करता है; यह एक परत जोड़ता है और दूसरों को नहीं बदलना चाहिए।
- [न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/): द्वारपाल केवल requests अग्रेषित करने के लिए ज़रूरी अनुमतियाँ रखता है।
- [ज़ीरो ट्रस्ट आर्किटेक्चर](../ज़ीरो-ट्रस्ट-आर्किटेक्चर/): हर hop को अविश्वसनीय मानता है, जो आपको द्वारपाल-से-host चैनल को भी प्रमाणित करने की ओर धकेलता है।
- [इनपुट वैलिडेशन](../इनपुट-वैलिडेशन/): मुख्य गतिविधि जो द्वारपाल विश्वसनीय host की ओर से करता है।
- [फ़ेडरेटेड आइडेंटिटी](../फ़ेडरेटेड-आइडेंटिटी/): द्वारपाल को credentials संग्रहित करने के बजाय एक बाहरी पहचान प्रदाता द्वारा जारी tokens सत्यापित करने देता है।

## संदर्भ और आगे पढ़ने के लिए

- Microsoft, “Gatekeeper pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/gatekeeper>
- Alex Homer, John Sharp, Larry Brader, Masashi Narumoto, और Trent Swanson, *Cloud Design Patterns: Prescriptive Architecture Guidance for Cloud Applications*, Microsoft patterns & practices, 2014। मूल सूची जिसने पैटर्न प्रस्तुत किया।
- Microsoft, “Valet Key pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/valet-key>
- Jerome H. Saltzer और Michael D. Schroeder, “The Protection of Information in Computer Systems”, *Proceedings of the IEEE*, 1975। न्यूनतम विशेषाधिकार और संबंधित डिज़ाइन सिद्धांतों का स्रोत।
- Scott Rose, Oliver Borchert, Stu Mitchell, और Sean Connelly, *Zero Trust Architecture*, NIST Special Publication 800-207, 2020। <https://csrc.nist.gov/pubs/sp/800/207/final>
- OWASP Foundation, “OWASP Top Ten”। <https://owasp.org/www-project-top-ten/>
- OWASP Foundation, “Input Validation Cheat Sheet”। <https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html>
- Wikipedia, “Defense in depth (computing)”। <https://en.wikipedia.org/wiki/Defense_in_depth_(computing)>
