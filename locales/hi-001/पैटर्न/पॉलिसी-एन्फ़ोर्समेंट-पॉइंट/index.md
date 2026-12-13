---
title: पॉलिसी एन्फ़ोर्समेंट पॉइंट
slug: पॉलिसी-एन्फ़ोर्समेंट-पॉइंट
category: security
kind: pattern
summary: संरक्षित संसाधनों के सामने एक अकेला, अपरिहार्य checkpoint रखें जो एक अलग decision point से पूछता है कि क्या हर अनुरोध की अनुमति है और उत्तर लागू करता है।
aliases:
  - नीति प्रवर्तन बिंदु
  - पॉलिसी एन्फ़ोर्समेंट पॉइंट
  - पीईपी
  - बाहरीकृत प्राधिकरण
  - Policy Enforcement Point
  - PEP
  - PEP/PDP split
  - Externalized authorization
tags:
  - authorization
  - access-control
  - policy
  - architecture
related:
  - पूर्ण-मध्यस्थता
  - एट्रिब्यूट-आधारित-एक्सेस-कंट्रोल
  - रोल-आधारित-एक्सेस-कंट्रोल
  - पॉलिसी-ऐज़-कोड
  - गेटकीपर
  - api-गेटवे
  - साइडकार
  - इंटरसेप्टर
---
# पॉलिसी एन्फ़ोर्समेंट पॉइंट

## सारांश

एक policy enforcement point (PEP) वह घटक है जो एक संरक्षित संसाधन तक हर अनुरोध को बीच में रोकता है, एक policy decision point (PDP) से पूछता है कि क्या अनुरोध की अनुमति है, और फिर उत्तर लागू करता है: यह अनुरोध आगे भेजता है, अस्वीकार करता है, या निर्णय से जुड़ी शर्तें पूरी करता है। प्रवर्तन को निर्णय से अलग करना आपको हर सर्विस बदले बिना प्राधिकरण नियम बदलने देता है, और एक policy को कई प्रवर्तन स्थलों को नियंत्रित करने देता है। शब्द IETF policy-based networking (RFC 2753) और OASIS XACML मानक से आते हैं।

## अन्य नाम

पीईपी (PEP), PEP/PDP विभाजन (PEP/PDP split), बाहरीकृत प्राधिकरण (externalized authorization)। zero trust साहित्य में PEP हर संसाधन के सामने का द्वार है; service meshes में यह अक्सर एक [साइडकार](../साइडकार/) proxy होता है।

## उद्देश्य

गारंटी दें कि एक संसाधन तक हर पहुँच जाँची जाए, उसे एक ऐसे प्रवर्तन बिंदु से भेजकर जिसे दरकिनार नहीं किया जा सकता, जबकि कौन क्या कर सकता है का तर्क एक अलग, केंद्रीय रूप से प्रबंधित decision point में रखें।

## समस्या

एक बीमा कंपनी की तीस सर्विसें हैं: claims, policies, भुगतान, दस्तावेज़, ग्राहक profiles। हर एक ने अपना प्राधिकरण कोड उगाया। claims सर्विस अपने controllers में `if (user.roles.includes("adjuster"))` जाँचती है। दस्तावेज़ सर्विस एक SQL `WHERE` clause में स्वामित्व जाँचती है। भुगतान सर्विस में एक घटना के दौरान जोड़ा एक admin bypass है जो कभी हटाया नहीं गया। reporting सर्विस अपने export endpoint पर कुछ भी जाँचना भूल गई, जिससे एक intern ने राज्य का हर claim download किया।

अब एक विनियमन आता है: adjusters केवल उन राज्यों में claims देख सकते हैं जहाँ उनके पास license है, और चिकित्सा attachments तक किसी भी पहुँच को समीक्षा के लिए log किया जाना चाहिए। सुरक्षा टीम “हम claim पहुँच कहाँ जाँचते हैं?” का उत्तर नहीं दे सकती क्योंकि उत्तर है “चालीस जगहों पर, अलग-अलग”। नियम बदलने का मतलब तीस pull requests, तीस deployments, और कोई भरोसा नहीं कि इकतीसवाँ पथ कवर है।

समस्याएँ आपस में मिली हैं। निर्णय लेना कोड में बिखरा है, और प्रवर्तन इस पर निर्भर है कि हर developer हर पथ पर सही जाँच बुलाना याद रखे। Broken access control 2021 से OWASP Top 10 वेब application जोखिमों में शीर्ष पर रहा है ठीक इसी कारण से।

## संदर्भ और प्रभावी कारक

- **पूर्ण मध्यस्थता।** हर पहुँच हर बार जाँची जानी चाहिए ([पूर्ण मध्यस्थता](../पूर्ण-मध्यस्थता/) देखें)। एक अकेला भूला पथ एक breach है।
- **policy कोड से तेज़ बदलती है।** विनियम, अनुबंध, और संगठन चार्ट बदलते हैं; सर्विसों को उनका अनुसरण करने के लिए फिर से deploy करने की ज़रूरत नहीं होनी चाहिए।
- **संगति।** एक ही अनुरोध को हर सर्विस से एक ही उत्तर मिलना चाहिए।
- **स्थानीय ज्ञान।** केवल सर्विस जानती है कि एक अनुरोध किस संसाधन को छूता है और उसके क्या attributes हैं।
- **Latency और उपलब्धता।** हर अनुरोध पर एक दूरस्थ निर्णय कॉल मिलीसेकंड और एक नई निर्भरता जोड़ती है जो विफल हो सकती है।
- **Audit-योग्यता।** सुरक्षा टीमों को एक जगह चाहिए जो दर्ज करे कि क्या पूछा गया और क्या तय हुआ।
- **विफल-सुरक्षित व्यवहार।** जब decision point पहुँच से बाहर हो, तो सुरक्षित डिफ़ॉल्ट अस्वीकार करना है, जो एक policy सर्विस outage को एक उत्पाद outage में बदल सकता है।

## समाधान

प्राधिकरण को संकीर्ण ज़िम्मेदारियों वाली भूमिकाओं में विभाजित करें, XACML और NIST SP 800-162 द्वारा वर्णित architecture:

- **Policy enforcement point (PEP)**: अनुरोध पथ में बैठता है। यह एक निर्णय अनुरोध (विषय, क्रिया, संसाधन, संदर्भ) बनाता है, इसे PDP को भेजता है, और परिणाम लागू करता है। इसमें कोई policy तर्क नहीं।
- **Policy decision point (PDP)**: निर्णय अनुरोध के विरुद्ध policies का मूल्यांकन करता है और permit, deny, या “not applicable” लौटाता है, वैकल्पिक रूप से **obligations** (चीज़ें जो PEP को करनी हैं, जैसे log या redact) और **advice** (चीज़ें जो यह कर सकता है) के साथ।
- **Policy information point (PIP)**: वे attributes देता है जो अनुरोध में नहीं हैं, जैसे एक उपयोगकर्ता के licensed राज्य या एक claim का अधिकार क्षेत्र।
- **Policy administration point (PAP)**: जहाँ policies लिखी, समीक्षित, versioned, और PDPs को वितरित की जाती हैं।

PEP का अनुबंध सख़्त है। इसे संसाधन तक हर पथ पर होना चाहिए। इसे एक स्पष्ट permit के अलावा कुछ भी (deny, not applicable, timeout, विकृत प्रतिक्रिया, अज्ञात obligation) deny मानना चाहिए। और इसे प्रतिक्रिया जारी करने से पहले obligations पूरे करने चाहिए, या अगर नहीं कर सकता तो अनुरोध अस्वीकार करना चाहिए।

PEPs कई परतों पर रह सकते हैं, अक्सर एक समय में एक से अधिक: किनारे पर एक [API गेटवे](../api-गेटवे/) या [गेटकीपर](../गेटकीपर/) में, हर सर्विस के बगल में एक sidecar proxy के रूप में, हर सर्विस के अंदर middleware या एक [इंटरसेप्टर](../इंटरसेप्टर/) के रूप में, या डेटा परत पर row-level security के रूप में। मोटी जाँचें (“क्या यह claims API के लिए एक वैध कर्मचारी token है?”) किनारे पर होती हैं; सूक्ष्म जाँचें (“क्या यह adjuster claim 7781 पढ़ सकता है?”) वहाँ होती हैं जहाँ संसाधन ज्ञात है।

## संरचना

```mermaid
sequenceDiagram
    participant C as Client
    participant PEP as Policy enforcement point
    participant PDP as Policy decision point
    participant PIP as Policy information point
    participant S as Protected service
    C->>PEP: GET /claims/7781/attachments/3
    PEP->>PEP: Authenticate, build decision request
    PEP->>PDP: subject, action, resource, context
    PDP->>PIP: Fetch licensed states, claim jurisdiction
    PIP-->>PDP: Attributes
    PDP-->>PEP: Permit, obligation: log-medical-access
    PEP->>PEP: Fulfill obligation (write audit record)
    PEP->>S: Forward request
    S-->>PEP: Attachment
    PEP-->>C: 200 OK
```

client कभी PEP के ज़रिए के अलावा सर्विस तक नहीं पहुँचता। PEP जानता है कि अनुरोध का वर्णन कैसे करना है और एक निर्णय कैसे लागू करना है, लेकिन इस बारे में कुछ नहीं कि एक निर्णय क्यों लिया गया। PDP policies जानता है लेकिन कभी संसाधन को नहीं छूता। अगर PDP ने deny उत्तर दिया होता, या timeout के भीतर उत्तर नहीं दिया होता, तो PEP सर्विस से संपर्क किए बिना `403` (या `503`) लौटाता।

## उदाहरण

यह TypeScript middleware एक HTTP सर्विस के लिए एक PEP है। यह हर अनुरोध का वर्णन करता है, एक timeout के साथ एक PDP बुलाता है, permits को थोड़ी देर cache करता है, बंद विफल होता है, और handler बुलाने से पहले obligations पूरे करता है। PDP कॉल Open Policy Agent की data API के आकार का अनुसरण करती है: अनुरोध `input` में लपेटा जाता है और निर्णय `result` में वापस आता है।

```typescript
interface DecisionRequest {
  subject: { id: string; roles: readonly string[]; tenantId: string };
  action: string;
  resource: { type: string; id: string; attributes?: Record<string, unknown> };
  context: { ip: string; time: string };
}

interface DecisionResponse {
  decision: "permit" | "deny" | "not-applicable";
  obligations?: readonly string[];
  reason?: string;
}

interface HttpRequest {
  method: string;
  path: string;
  ip: string;
  principal?: { id: string; roles: readonly string[]; tenantId: string };
}

interface HttpResponse { status: number; body: unknown }
type Handler = (req: HttpRequest) => Promise<HttpResponse>;

type ObligationHandler = (req: DecisionRequest) => Promise<void>;

interface PepOptions {
  pdpUrl: string;
  timeoutMs: number;
  permitCacheTtlMs: number;
  describe: (req: HttpRequest) => { action: string; resource: DecisionRequest["resource"] };
  obligations: Record<string, ObligationHandler>;
  audit: (entry: { request: DecisionRequest; response: DecisionResponse | null; enforced: "allow" | "deny" }) => void;
}

export function policyEnforcementPoint(options: PepOptions, handler: Handler): Handler {
  const cache = new Map<string, { response: DecisionResponse; expires: number }>();

  async function decide(request: DecisionRequest): Promise<DecisionResponse | null> {
    const key = JSON.stringify([request.subject, request.action, request.resource]);
    const hit = cache.get(key);
    if (hit && hit.expires > Date.now()) return hit.response;

    try {
      const res = await fetch(options.pdpUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ input: request }),
        signal: AbortSignal.timeout(options.timeoutMs),
      });
      if (!res.ok) return null;
      const body = (await res.json()) as { result?: DecisionResponse };
      const response = body.result;
      if (!response) return null; // undefined policy path or malformed answer
      // Cache only plain permits; denials and obligations are always re-evaluated.
      if (response.decision === "permit" && !response.obligations?.length) {
        cache.set(key, { response, expires: Date.now() + options.permitCacheTtlMs });
      }
      return response;
    } catch {
      return null; // timeout, network error, bad JSON
    }
  }

  return async (req) => {
    if (!req.principal) return { status: 401, body: { error: "unauthenticated" } };

    const { action, resource } = options.describe(req);
    const decisionRequest: DecisionRequest = {
      subject: req.principal,
      action,
      resource,
      context: { ip: req.ip, time: new Date().toISOString() },
    };

    const response = await decide(decisionRequest);
    if (response?.decision !== "permit") {
      options.audit({ request: decisionRequest, response, enforced: "deny" });
      return response === null
        ? { status: 503, body: { error: "authorization unavailable" } }
        : { status: 403, body: { error: "forbidden" } };
    }

    for (const name of response.obligations ?? []) {
      const fulfill = options.obligations[name];
      if (!fulfill) {
        options.audit({ request: decisionRequest, response, enforced: "deny" });
        return { status: 403, body: { error: `unsupported obligation ${name}` } };
      }
      await fulfill(decisionRequest); // if this throws, the request fails
    }

    options.audit({ request: decisionRequest, response, enforced: "allow" });
    return handler(req);
  };
}
```

इसे claims सर्विस में जोड़ना। `describe` फ़ंक्शन routes को क्रियाओं और संसाधनों पर map करता है; यह एकमात्र सर्विस-विशिष्ट हिस्सा है।

```typescript
declare function writeMedicalAccessLog(req: DecisionRequest): Promise<void>;
declare function getClaimAttachment(claimId: string, attachmentId: string): Promise<Uint8Array>;

const describeClaimsRequest = (req: HttpRequest) => {
  const match = /^\/claims\/([\w-]+)\/attachments\/([\w-]+)$/.exec(req.path);
  if (match) {
    return {
      action: req.method === "GET" ? "claim-attachment:read" : "claim-attachment:write",
      resource: { type: "claim-attachment", id: `${match[1]}/${match[2]}` },
    };
  }
  return { action: "unknown", resource: { type: "unknown", id: req.path } }; // PDP will not permit
};

const getAttachment: Handler = async (req) => {
  const [, , claimId, , attachmentId] = req.path.split("/");
  return { status: 200, body: await getClaimAttachment(claimId ?? "", attachmentId ?? "") };
};

export const protectedGetAttachment = policyEnforcementPoint(
  {
    pdpUrl: "http://localhost:8181/v1/data/claims/authz",
    timeoutMs: 150,
    permitCacheTtlMs: 5_000,
    describe: describeClaimsRequest,
    obligations: { "log-medical-access": writeMedicalAccessLog },
    audit: (entry) => console.info(JSON.stringify({ type: "authz", ...entry })),
  },
  getAttachment,
);

const result = await protectedGetAttachment({
  method: "GET",
  path: "/claims/7781/attachments/3",
  ip: "10.2.4.19",
  principal: { id: "adjuster-55", roles: ["adjuster"], tenantId: "northwind-insurance" },
});
```

PDP URL एक स्थानीय sidecar की ओर इशारा करता है ताकि निर्णय कॉल उसी host पर रहे। licensing नियम और चिकित्सा logging obligation policy में रहते हैं, इस कोड में नहीं। जब विनियमन फिर बदलता है, तो सुरक्षा टीम policy bundle अपडेट करती है, और इस middleware के ज़रिए लागू करने वाली हर सर्विस इसे उठा लेती है।

## कब उपयोग करें

- कई सर्विसों या endpoints को एक ही प्राधिकरण नियम लागू करने हैं, और आप कई प्रवर्तन स्थलों के साथ एक policy स्रोत चाहते हैं।
- policies application कोड से अलग समय-सारणी पर बदलती हैं, या एक अलग सुरक्षा या अनुपालन टीम के स्वामित्व में हैं।
- आपको हर प्राधिकरण निर्णय का एक अकेला audit रिकॉर्ड चाहिए।
- आप [एट्रिब्यूट-आधारित एक्सेस कंट्रोल](../एट्रिब्यूट-आधारित-एक्सेस-कंट्रोल/) या एक केंद्रीय संबंध सर्विस अपनाते हैं और आपको सर्विसों के उससे परामर्श करने का एक अनुशासित तरीक़ा चाहिए।
- एक [ज़ीरो ट्रस्ट आर्किटेक्चर](../ज़ीरो-ट्रस्ट-आर्किटेक्चर/) एक भरोसेमंद आंतरिक network के बजाय हर संसाधन के सामने एक द्वार माँगता है।

## कब उपयोग न करें

- सरल role जाँचों वाला एक अकेला application। `authz.demand(user, "refund:approve")` जैसा एक स्थानीय फ़ंक्शन पहले से एक in-process PEP और PDP है; एक अलग निर्णय सर्विस बिना किसी लाभ के latency और विफलता मोड जोड़ती है।
- निर्णय जिन्हें लेनदेन के बीच domain state के गहरे ज्ञान की ज़रूरत है (उदाहरण के लिए, कई aggregates के पार एक अपरिवर्तनीय)। वे व्यावसायिक नियम हैं, पहुँच policy नहीं; उन्हें domain मॉडल में रखें।
- कठोर real-time पथ जहाँ एक स्थानीय sidecar कॉल भी बहुत धीमी है और policies को इसके बजाय सर्विस में compile किया जा सकता है।
- प्रमाणीकरण के प्रतिस्थापन के रूप में। PEP को वर्णन करने के लिए एक प्रमाणित principal चाहिए; पहचान सत्यापित करना एक अलग कदम है ([एक्सेस टोकन](../एक्सेस-टोकन/) देखें)।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| एक अवरोध बिंदु अनुपस्थित जाँचों को दृश्यमान और दुर्लभ बनाता है | हर अनुरोध में एक network hop या sidecar जोड़ता है |
| policies सर्विसों को फिर से deploy किए बिना बदलती हैं | decision point एक महत्वपूर्ण निर्भरता बन जाता है; बंद विफलता इसके outage को आपका बना देती है |
| सुसंगत निर्णय और एक केंद्रीय audit trail | अनुरोधों का अच्छी तरह वर्णन करने (संसाधन IDs, attributes) के लिए अभी भी प्रति-सर्विस कोड चाहिए |
| developers और policy लेखकों के बीच कर्तव्यों का स्पष्ट पृथक्करण | निर्णयों को cache करना गति के लिए ताज़गी का सौदा करता है और निरस्तीकरण में देरी कर सकता है |
| प्रवर्तन परतदार हो सकता है: किनारा, sidecar, in-process, डेटा | मोटे किनारे के PEPs झूठा भरोसा देते हैं अगर सूक्ष्म जाँचें अनुपस्थित हों |

केंद्रीय तनाव केंद्रीकरण और उपलब्धता के बीच है। एक केंद्रीय decision point संगति और शासन देता है, और हर अनुरोध के महत्वपूर्ण पथ पर एक दूरस्थ कॉल भी रखता है, इसलिए एक धीमा या अनुपलब्ध PDP का मतलब एक धीमा या अनुपलब्ध उत्पाद है। अधिकांश परिपक्व deployments इसे निर्णयों के बजाय policy वितरित करके हल करते हैं: PAP हस्ताक्षरित policy bundles प्रकाशित करता है, हर सर्विस एक स्थानीय PDP (एक sidecar या एक embedded library) चलाती है, और निर्णय नवीनतम bundle से उसी host पर लिए जाते हैं। PEP सरल रहता है; PDP क़रीब रहता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **दरकिनार करना असंभव बनाएँ।** PEP को वहाँ रखें जहाँ सारे traffic को बहना है: डिफ़ॉल्ट रूप से लागू एक framework-स्तरीय middleware, एक network policy जो केवल sidecar के ज़रिए traffic को प्रवेश देती है, या डेटाबेस row-level security। opt-out के लिए एक दृश्यमान, समीक्षित annotation चाहिए होना चाहिए।
- **बंद विफल हों, और status codes अलग करें।** deny के लिए `403` और “तय नहीं कर सका” के लिए `503` लौटाएँ ताकि निगरानी एक policy समस्या को एक outage से अलग बता सके ([फ़ेल-सेफ़ डिफ़ॉल्ट](../फ़ेल-सेफ़-डिफ़ॉल्ट/) देखें)।
- **अज्ञात obligations को deny मानें।** एक PEP जो चुपचाप “SSN को redact करें” को अनदेखा करता है कोई PEP न होने से बदतर है।
- **सावधानी से cache करें।** permits को अधिकतम सेकंडों के लिए cache करें, इनकारों को अगर करें तो थोड़ी देर, और obligations वाले निर्णयों को कभी cache न करें। निर्णय और क्रिया के बीच [time-of-check to time-of-use](https://en.wikipedia.org/wiki/Time-of-check_to_time-of-use) अंतरालों पर नज़र रखें।
- **संग्रहों को डेटा परत पर छानें।** सूची endpoints के लिए, PDP से एक filter (partial evaluation) माँगें और इसे query में लागू करें, हर पंक्ति को लोड करने के बाद जाँचने के बजाय।
- **निर्णय इनपुट और outputs log करें** एक correlation ID के साथ, और संवेदनशील attributes redact करें। ये logs प्राधिकरण के लिए आपका [ऑडिट ट्रेल](../ऑडिट-ट्रेल/) हैं।
- **policies को प्रवर्तन से अलग परखें।** policies को निर्णय अनुरोधों के साथ unit-test करें ([पॉलिसी ऐज़ कोड](../पॉलिसी-ऐज़-कोड/) देखें), और हर PEP का integration-test करें यह सिद्ध करने के लिए कि यह तब अस्वीकार करता है जब PDP बंद हो या कचरा लौटाए।

## ज्ञात उपयोग

- ओपन Policy Agent को आमतौर पर Envoy (उसके external authorization filter के ज़रिए), Kubernetes admission control (Gatekeeper), और application middleware में PEPs के साथ एक स्थानीय PDP के रूप में तैनात किया जाता है।
- एनवॉय का `ext_authz` filter और Istio की प्राधिकरण policies sidecar और gateway PEPs के रूप में कार्य करते हैं।
- एक्सएसीएमएल 3.0 उत्पाद जैसे AuthzForce और WSO2 Identity Server OASIS मानक से PEP, PDP, PIP, और PAP भूमिकाएँ लागू करते हैं।
- अमेज़न Verified Permissions एक प्रबंधित Cedar PDP देता है जिसे applications अपने PEPs से बुलाते हैं।
- पोस्टग्रेएसक्यूएल row-level security हर application पथ के नीचे, डेटा परत पर policies लागू करती है।

## संबंधित पैटर्न

- [पूर्ण मध्यस्थता](../पूर्ण-मध्यस्थता/): वह सिद्धांत जिसे लागू करने के लिए PEP मौजूद है।
- [एट्रिब्यूट-आधारित एक्सेस कंट्रोल](../एट्रिब्यूट-आधारित-एक्सेस-कंट्रोल/) और [रोल-आधारित एक्सेस कंट्रोल](../रोल-आधारित-एक्सेस-कंट्रोल/): मॉडल जिनका PDP मूल्यांकन करता है; PEP इसके प्रति उदासीन है कि कौन सा।
- [पॉलिसी ऐज़ कोड](../पॉलिसी-ऐज़-कोड/): PDP के पीछे की policies कैसे लिखी, परखी, और ship की जाती हैं।
- [गेटकीपर](../गेटकीपर/): एक कठोर host जो भरोसेमंद सर्विसों तक पहुँचने से पहले अनुरोधों को सत्यापित करता है; अक्सर एक मोटा PEP होस्ट करता है।
- [API गेटवे](../api-गेटवे/): tokens और scopes जाँचने वाले किनारे के PEPs का एक सामान्य घर।
- [साइडकार](../साइडकार/): हर सर्विस उदाहरण के बगल में एक PEP (और अक्सर एक स्थानीय PDP) चलाता है।
- [इंटरसेप्टर](../इंटरसेप्टर/): handlers के इर्द-गिर्द एक PEP रखने के लिए उपयोग किया in-process तंत्र।
- [डेलिगेटेड ऑथराइज़ेशन](../डेलिगेटेड-ऑथराइज़ेशन/): एक resource server पर PEP प्रत्यायोजन के तहत जारी tokens और scopes सत्यापित करता है।

## संदर्भ और आगे पढ़ने के लिए

- R. Yavatkar, D. Pendarakis, और R. Guerin, “A Framework for Policy-based Admission Control”, RFC 2753, IETF, 2000। <https://www.rfc-editor.org/rfc/rfc2753>
- OASIS, “eXtensible Access Control Markup Language (XACML) Version 3.0”, OASIS Standard, 2013। <https://docs.oasis-open.org/xacml/3.0/xacml-3.0-core-spec-os-en.html>
- Vincent C. Hu और अन्य, “Guide to Attribute Based Access Control (ABAC) Definition and Considerations”, NIST Special Publication 800-162, 2014, 2019 में अद्यतन। <https://csrc.nist.gov/pubs/sp/800/162/upd2/final>
- Scott Rose, Oliver Borchert, Stu Mitchell, और Sean Connelly, “Zero Trust Architecture”, NIST Special Publication 800-207, 2020। <https://doi.org/10.6028/NIST.SP.800-207>
- Jerome H. Saltzer और Michael D. Schroeder, “The Protection of Information in Computer Systems”, *Proceedings of the IEEE*, खंड 63, अंक 9, 1975। <https://www.cs.virginia.edu/~evans/cs551/saltzer/>
- Open Policy Agent दस्तावेज़ीकरण। <https://www.openpolicyagent.org/docs/latest/>
- Envoy दस्तावेज़ीकरण, “External Authorization” HTTP filter। <https://www.envoyproxy.io/docs/envoy/latest/configuration/http/http_filters/ext_authz_filter>
- OWASP, “A01:2021 Broken Access Control”, OWASP Top 10। <https://owasp.org/Top10/A01_2021-Broken_Access_Control/>
- Wikipedia, “XACML”। <https://en.wikipedia.org/wiki/XACML>
