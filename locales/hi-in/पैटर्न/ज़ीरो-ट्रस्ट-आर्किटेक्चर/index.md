---
title: ज़ीरो ट्रस्ट आर्किटेक्चर
slug: ज़ीरो-ट्रस्ट-आर्किटेक्चर
category: security
kind: pattern
summary: network स्थान के आधार पर कोई अंतर्निहित भरोसा न दें; हर अनुरोध को उसके उपयोगकर्ता, workload, और device से, ताज़ा संदर्भ और एक केंद्रीय policy का उपयोग करते हुए, प्रमाणित और प्राधिकृत करें।
aliases:
  - शून्य भरोसा आर्किटेक्चर
  - ज़ीरो ट्रस्ट आर्किटेक्चर
  - ज़ीरो ट्रस्ट
  - परिधिहीन सुरक्षा
  - Zero Trust Architecture
  - Zero trust
  - Zero trust security model
  - Perimeterless security
tags:
  - access-control
  - identity
  - network-security
  - distributed-systems
related:
  - पॉलिसी-एन्फ़ोर्समेंट-पॉइंट
  - म्यूचुअल-tls
  - एक्सेस-टोकन
  - एट्रिब्यूट-आधारित-एक्सेस-कंट्रोल
  - पूर्ण-मध्यस्थता
  - डिफ़ेंस-इन-डेप्थ
  - मल्टी-फ़ैक्टर-ऑथेंटिकेशन
  - न्यूनतम-विशेषाधिकार-का-सिद्धांत
---
# ज़ीरो ट्रस्ट आर्किटेक्चर

## सारांश

Zero trust architecture (ZTA) इस धारणा को छोड़ देता है कि कॉर्पोरेट network के अंदर कुछ भी भरोसेमंद है। हर अनुरोध, कार्यालय में एक laptop से या उसी cluster में एक सर्विस से, अपनी योग्यता पर प्रमाणित और प्राधिकृत होता है: उपयोगकर्ता कौन है, कौन सा workload बुला रहा है, device किस स्थिति में है, और यह कौन सा संसाधन चाहता है। निर्णय एक केंद्रीय policy से आते हैं और संसाधन के जितना संभव हो क़रीब लागू होते हैं।

## अन्य नाम

ज़ीरो ट्रस्ट (Zero trust), [zero trust security model](https://en.wikipedia.org/wiki/Zero_trust_security_model), परिधिहीन सुरक्षा (perimeterless security)। Google के आंतरिक कार्यान्वयन को BeyondCorp कहा जाता है। विचार को दूरस्थ पहुँच पर लागू करने वाले उत्पाद अक्सर zero trust network access (ZTNA) के रूप में बेचे जाते हैं।

## उद्देश्य

network स्थान को भरोसे के स्रोत के रूप में हटाएँ, ताकि एक attacker जो network के अंदर आता है कुछ ऐसा न पाए जो वह इसके बाहर से नहीं पा सकता था, और ताकि हर संसाधन तक पहुँच सत्यापित पहचान और वर्तमान संदर्भ पर निर्भर हो।

## समस्या

एक logistics कंपनी अपने आंतरिक उपकरण पारंपरिक तरीक़े से चलाती है। कर्मचारी एक [virtual private network](https://en.wikipedia.org/wiki/Virtual_private_network) (VPN) के ज़रिए जुड़ते हैं, और जुड़ने के बाद वे warehouse dashboard, HR सिस्टम, और payroll सर्विस तक पहुँच सकते हैं, जो सभी आंतरिक पता सीमा से किसी भी अनुरोध को स्वीकार करते हैं। सर्विसें एक-दूसरे को सादे HTTP पर बुलाती हैं क्योंकि “यह सब आंतरिक है”।

एक attacker एक warehouse supervisor का VPN password phish करता है। उस पैर जमाने से वे आंतरिक network scan करते हैं, payroll सर्विस खोजते हैं, और पता लगाते हैं कि यह आंतरिक subnet पर किसी भी कॉलर पर भरोसा करती है। वे एक दर्जन कर्मचारी records पर बैंक खाता बदल देते हैं। logs में कुछ भी असामान्य नहीं दिखता: अनुरोध अंदर से आए, इसलिए निर्माण से उन पर भरोसा किया गया।

यह [lateral movement](https://en.wikipedia.org/wiki/Lateral_movement_(cybersecurity)) है, और परिधि मॉडल इसे आसान बनाता है। firewall एक नरम भीतरी भाग के इर्द-गिर्द एक कठोर खोल था। John Kindervag की 2010 की Forrester रिपोर्ट जिसने zero trust मॉडल को नाम दिया ठीक यही तर्क देती थी: firewall के अंदर के network को शत्रुतापूर्ण माना जाना चाहिए, एक सुरक्षित क्षेत्र के रूप में नहीं। समस्या बदतर हुई जब काम cloud सर्विसों, व्यक्तिगत devices, और घरेलू networks पर चला गया, जहाँ “अंदर” का अब कोई अर्थ नहीं।

## संदर्भ और प्रभावी कारक

- **परिधि घुल गई है।** उपयोगकर्ता घर से काम करते हैं, सर्विसें कई clouds में चलती हैं, और भागीदार APIs के ज़रिए जुड़ते हैं। बचाव के लिए कोई एक अंदर नहीं।
- **credentials चुराए जाते हैं।** phishing, malware, और लीक tokens नियमित हैं। एक मॉडल जो एक बार अंदर आने वाले किसी पर भी भरोसा करता है एक credential लीक होने पर बुरी तरह विफल होता है।
- **संदर्भ बदलता है।** एक device जो कल patch हुआ आज समझौता हो सकता है। एक session जो सुबह 9 बजे वैध था दोपहर को hijack हो सकता है।
- **हर जाँच latency और engineering की लागत लेती है।** हर अनुरोध को प्रमाणित और प्राधिकृत करना, और device और workload संकेत एकत्र करना, हर कॉल पथ में काम जोड़ता है।
- **legacy सिस्टम हमेशा भाग नहीं ले सकते।** पुराने applications आधुनिक प्रमाणीकरण protocols नहीं बोल सकते और उन्हें अपने सामने एक proxy चाहिए।
- **policy सुसंगत होनी चाहिए।** सैकड़ों सर्विसें हर एक अपना पहुँच तर्क लिखते हुए भटकेंगी। स्थानीय प्रवर्तन के साथ केंद्रीय policy नियमों को सुसंगत रखती है।

## समाधान

NIST Special Publication 800-207 zero trust का वर्णन सिद्धांतों के एक समूह और एक तार्किक architecture के रूप में करता है। सरल शब्दों में, सिद्धांत हैं: हर डेटा स्रोत और सर्विस को एक संसाधन मानें; network स्थान की परवाह किए बिना सारे संचार को सुरक्षित करें; प्रति session पहुँच दें; पहुँच को गतिशील policy से तय करें जिसमें client, application की पहचान, और अवलोकन योग्य state शामिल हो; सभी संपत्तियों की अखंडता और सुरक्षा स्थिति की निगरानी करें; पहुँच से पहले प्रमाणीकरण और प्राधिकरण को सख़्ती और गतिशीलता से लागू करें; और समय के साथ सुरक्षा स्थिति सुधारने के लिए जितनी संभव हो जानकारी एकत्र करें।

SP 800-207 से तार्किक घटक हैं:

- **Policy engine (PE)**: तय करता है कि एक संसाधन तक पहुँच देनी है या नहीं, policy और पहचान, device स्थिति, ख़तरा खुफ़िया, और गतिविधि logs जैसे इनपुटों का उपयोग करते हुए।
- **Policy administrator (PA)**: session स्थापित या समाप्त करके engine के निर्णय को पूरा करता है, उदाहरण के लिए एक अल्पकालिक credential जारी करके। साथ में PE और PA policy decision point बनाते हैं।
- **[पॉलिसी एन्फ़ोर्समेंट पॉइंट](../पॉलिसी-एन्फ़ोर्समेंट-पॉइंट/) (PEP)**: अनुरोध पथ में, संसाधन के सामने बैठता है, और निर्णय के आधार पर traffic को अनुमति देता या रोकता है।
- **विषय, workload, और device**: उपयोगकर्ता, बुलाने वाला software, और वह मशीन जिस पर यह चलता है। हर एक की एक सत्यापित पहचान है।
- **संकेत स्रोत**: identity provider, device प्रबंधन, certificate authority, ख़तरा feeds, और logs।

व्यावहारिक निर्माण खंड हैं मज़बूत उपयोगकर्ता प्रमाणीकरण (आमतौर पर [मल्टी-फ़ैक्टर ऑथेंटिकेशन](../मल्टी-फ़ैक्टर-ऑथेंटिकेशन/) के साथ), अल्पकालिक certificates के साथ [म्यूचुअल TLS](../म्यूचुअल-tls/) के ज़रिए workload पहचान, सर्विसों के बीच उपयोगकर्ता दावे ले जाने वाले हस्ताक्षरित [एक्सेस टोकन](../एक्सेस-टोकन/), device स्थिति जाँचें, और हर अनुरोध पर मूल्यांकित attribute-आधारित policies। Zero trust network पैमाने पर [पूर्ण मध्यस्थता](../पूर्ण-मध्यस्थता/) लागू करता है।

Zero trust [डिफ़ेंस इन डेप्थ](../डिफ़ेंस-इन-डेप्थ/) के समान नहीं। Defense in depth नियंत्रणों की परतें ढेर करता है; एक परिधि firewall और आंतरिक भरोसा एक defense-in-depth डिज़ाइन है जो zero trust नहीं। Zero trust विशेष रूप से network स्थान में अंतर्निहित भरोसा हटाता है, और यह एक परतदार रक्षा के अंदर अच्छी तरह फिट होता है। network segmentation और microsegmentation अभी भी एक zero trust डिज़ाइन में मदद करते हैं, विस्फोट त्रिज्या सीमित करने के एक तरीक़े के रूप में, लेकिन वे अब पहुँच देने का आधार नहीं।

## संरचना

```mermaid
flowchart LR
    U[User on device] -->|request + token| PEP[Policy enforcement point]
    S[Calling workload] -->|mTLS identity| PEP
    PEP -->|access request| PE[Policy engine]
    IdP[Identity provider] --> PE
    MDM[Device management] --> PE
    TI[Threat signals] --> PE
    PE -->|decision| PA[Policy administrator]
    PA -->|allow or deny| PEP
    PEP -->|allowed requests only| R[(Resource)]
    PEP --> L[Decision log]
```

हर अनुरोध केवल एक प्रवर्तन बिंदु के ज़रिए संसाधन तक पहुँचता है। प्रवर्तन बिंदु वह एकत्र करता है जो यह जानता है (उपयोगकर्ता token, workload certificate, device attestation, अनुरोधित क्रिया) और policy engine से पूछता है। engine इसे identity provider, device प्रबंधन, और ख़तरा feeds के संकेतों के साथ जोड़ता है, और एक निर्णय लौटाता है। प्रवर्तन बिंदु इसे लागू करता है और log करता है। अनुरोध के स्रोत पते के बारे में कुछ भी निर्णय में कहीं नहीं दिखता।

## उदाहरण

यह प्रवर्तन बिंदु payroll सर्विस की रक्षा करता है। workload पहचान mutual TLS handshake द्वारा पहले से सत्यापित client certificate से आती है, उपयोगकर्ता पहचान एक हस्ताक्षरित token से, और device स्थिति device प्रबंधन सर्विस से। एक छोटा policy engine नियमों का मूल्यांकन करता है और डिफ़ॉल्ट रूप से अस्वीकार करता है।

```typescript
import { X509Certificate } from "node:crypto";

export interface Subject {
  userId: string;
  groups: readonly string[];
  authTime: Date;
  authMethods: readonly string[]; // the "amr" claim, for example ["pwd", "mfa"]
}

export interface DevicePosture {
  deviceId: string;
  managed: boolean;
  diskEncrypted: boolean;
  daysSincePatch: number;
}

export type Action = "read" | "write";

export interface AccessRequest {
  subject: Subject;
  workloadId: string; // SPIFFE ID of the calling service
  device: DevicePosture | null;
  resource: string;
  action: Action;
  at: Date;
}

export type Decision =
  | { allow: true; rule: string; obligations: readonly string[] }
  | { allow: false; rule: string; reason: string };

export interface PolicyRule {
  name: string;
  appliesTo(request: AccessRequest): boolean;
  evaluate(request: AccessRequest): Decision;
}

export class PolicyEngine {
  constructor(private readonly rules: readonly PolicyRule[]) {}

  decide(request: AccessRequest): Decision {
    const rule = this.rules.find((r) => r.appliesTo(request));
    return rule ? rule.evaluate(request) : { allow: false, rule: "default", reason: "no rule grants this access" };
  }
}

const isHealthy = (d: DevicePosture | null): d is DevicePosture =>
  d !== null && d.managed && d.diskEncrypted && d.daysSincePatch <= 14;

const recentMfa = (s: Subject, at: Date, maxMinutes: number): boolean =>
  s.authMethods.includes("mfa") && at.getTime() - s.authTime.getTime() <= maxMinutes * 60_000;

const PAYROLL_WEB = "spiffe://corp.example/ns/hr/sa/payroll-web";

export const payrollPolicy = new PolicyEngine([
  {
    name: "payroll-write",
    appliesTo: (r) => r.resource.startsWith("payroll/") && r.action === "write",
    evaluate: (r) => {
      if (r.workloadId !== PAYROLL_WEB) return { allow: false, rule: "payroll-write", reason: "untrusted calling workload" };
      if (!r.subject.groups.includes("payroll-admins")) return { allow: false, rule: "payroll-write", reason: "not a payroll admin" };
      if (!isHealthy(r.device)) return { allow: false, rule: "payroll-write", reason: "device not compliant" };
      if (!recentMfa(r.subject, r.at, 15)) return { allow: false, rule: "payroll-write", reason: "step-up MFA required" };
      return { allow: true, rule: "payroll-write", obligations: ["notify-employee"] };
    },
  },
  {
    name: "payroll-read",
    appliesTo: (r) => r.resource.startsWith("payroll/") && r.action === "read",
    evaluate: (r) => {
      const staff = r.subject.groups.some((g) => g === "hr-staff" || g === "payroll-admins");
      if (!staff || r.workloadId !== PAYROLL_WEB) return { allow: false, rule: "payroll-read", reason: "not HR staff via payroll-web" };
      // Unmanaged devices may read, but the response is watermarked and downloads are disabled.
      return { allow: true, rule: "payroll-read", obligations: isHealthy(r.device) ? [] : ["watermark", "no-download"] };
    },
  },
]);

export function workloadIdFrom(peerCertificatePem: string): string {
  // The TLS layer has already verified the chain; here we only read the identity.
  const san = new X509Certificate(peerCertificatePem).subjectAltName ?? "";
  const uri = san.split(", ").find((entry) => entry.startsWith("URI:spiffe://"));
  if (!uri) throw new Error("peer certificate has no SPIFFE ID");
  return uri.slice("URI:".length);
}
```

यहाँ वह प्रवर्तन बिंदु है जो हर handler को लपेटता है। यह कभी स्रोत IP पता नहीं देखता।

```typescript
export interface IncomingRequest {
  method: string;
  path: string;
  peerCertificatePem: string | undefined;
  headers: Readonly<Record<string, string | undefined>>;
}

export interface Reply {
  status: number;
  body: string;
}

interface TokenVerifier {
  verify(bearerToken: string): Promise<Subject>; // checks signature, issuer, audience, expiry
}

interface DeviceRegistry {
  postureFor(attestation: string): Promise<DevicePosture | null>;
}

interface DecisionLog {
  write(entry: { request: AccessRequest; decision: Decision }): void;
}

type Handler = (request: IncomingRequest, subject: Subject, obligations: readonly string[]) => Promise<Reply>;

export function enforce(
  deps: { tokens: TokenVerifier; devices: DeviceRegistry; policy: PolicyEngine; log: DecisionLog },
  handler: Handler,
): (request: IncomingRequest) => Promise<Reply> {
  return async (request) => {
    const bearer = request.headers["authorization"]?.replace(/^Bearer /, "");
    if (!bearer || !request.peerCertificatePem) return { status: 401, body: "authentication required" };

    let access: AccessRequest;
    try {
      const attestation = request.headers["x-device-attestation"];
      access = {
        subject: await deps.tokens.verify(bearer),
        workloadId: workloadIdFrom(request.peerCertificatePem),
        device: attestation ? await deps.devices.postureFor(attestation) : null,
        resource: request.path.replace(/^\/+/, ""),
        action: request.method === "GET" ? "read" : "write",
        at: new Date(),
      };
    } catch {
      return { status: 401, body: "invalid credentials" };
    }

    const decision = deps.policy.decide(access);
    deps.log.write({ request: access, decision });
    if (!decision.allow) return { status: 403, body: decision.reason };
    return handler(request, access.subject, decision.obligations);
  };
}

declare const tokens: TokenVerifier;
declare const devices: DeviceRegistry;
declare const decisionLog: DecisionLog;
declare function updateBankAccount(path: string, actor: string): Promise<void>;

export const updatePayroll = enforce({ tokens, devices, policy: payrollPolicy, log: decisionLog }, async (request, subject) => {
  await updateBankAccount(request.path, subject.userId);
  return { status: 204, body: "" };
});
```

phishing कहानी में, चुराया VPN password अब attacker को बहुत कम देता है। उनके पास `payroll-admins` समूह वाला कोई token नहीं, कोई प्रबंधित device नहीं, कोई ताज़ा दूसरा कारक नहीं, और `payroll-web` workload के लिए कोई certificate नहीं। एक पूरी तरह समझौता किया supervisor खाता भी केवल वही कर सकता है जो वह supervisor कर सकता था, एक स्वस्थ device से, और हर प्रयास निर्णय log में आता है।

production में policy engine अक्सर एक अलग सर्विस या Open Policy Agent जैसी एक policy library होता है, एक sidecar में मूल्यांकित; ऊपर का in-process engine उदाहरण को पठनीय रखता है। certificates SPIFFE जैसे एक workload पहचान सिस्टम से आते हैं और हर कुछ घंटों में rotate होते हैं।

## कब उपयोग करें

- कार्यबल जो दूरस्थ या hybrid हैं और cloud-hosted applications उपयोग करते हैं।
- microservice platforms जहाँ कई सर्विसें एक-दूसरे को बुलाती हैं और एक समझौता की सर्विस को सब कुछ तक नहीं पहुँचना चाहिए।
- संवेदनशील डेटा (payroll, स्वास्थ्य रिकॉर्ड, भुगतान) वाले वातावरण जहाँ lateral movement विनाशकारी होगा।
- नियामक या अनुबंधीय zero trust आवश्यकताओं वाले संगठन, जैसे OMB memorandum M-22-09 के तहत संयुक्त राज्य संघीय एजेंसियाँ।
- व्यापक network पहुँच देने वाले एक VPN को प्रति-application पहुँच से बदलना।

## कब उपयोग न करें

- एक उत्पाद के रूप में जिसे आप एक ख़रीद में ख़रीद सकते हैं। Zero trust एक architecture और एक कार्यक्रम है; एक अपरिवर्तित सपाट network के सामने एक vendor gateway एक नए नाम वाली परिधि है।
- एक छोटे, एकल-application सिस्टम के लिए जहाँ एक प्रमाणित, प्राधिकृत प्रवेश बिंदु पहले से हर पहुँच की मध्यस्थता करता है। आपके पास पहले से अधिकांश लाभ हो सकता है।
- बाहर तक बिना network पथ वाले अलग-थलग नियंत्रण सिस्टमों के लिए, जहाँ भौतिक अलगाव मज़बूत नियंत्रण है और प्रति-अनुरोध पहचान infrastructure जोखिम जोड़ता है।
- जब आपके पास एक विश्वसनीय identity provider और संपत्ति सूची न हो। पहले उन्हें ठीक करें; अविश्वसनीय पहचान पर बनी zero trust policy अनुमान है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| चुराई network पहुँच अब संसाधनों तक पहुँच का अर्थ नहीं रखती | उपयोगकर्ताओं, workloads, और devices के लिए परिपक्व पहचान चाहिए |
| lateral movement और विस्फोट त्रिज्या सीमित करता है | हर अनुरोध पथ में latency और निर्भरताएँ जोड़ता है |
| कार्यालय, घर, और cloud के लिए एक जैसा काम करता है | policy engine और identity provider महत्वपूर्ण निर्भरताएँ बन जाते हैं |
| हर निर्णय के log के साथ केंद्रीय, audit योग्य policy | legacy applications को proxies या rewrites चाहिए |
| संदर्भ-जागरूक निर्णय (device स्वास्थ्य, MFA ताज़गी) | संगठनात्मक बदलाव के साथ बड़ा, बहु-वर्षीय migration |

केंद्रीय तनाव आश्वासन और निर्भरता के बीच है। हर अनुरोध पर सब कुछ जाँचना अंतर्निहित भरोसा हटाता है, और यह आपके identity provider, certificate authority, और policy engine को हर अनुरोध के महत्वपूर्ण पथ का हिस्सा भी बनाता है। अगर वे विफल होते हैं, तो सब कुछ बंद विफल होता है। इसे उन घटकों को अपनी अतिरिक्तता के साथ tier-zero infrastructure मानकर, अल्पकालिक निर्णयों और credentials को प्रवर्तन बिंदुओं के क़रीब cache करके, और सबसे मूल्यवान संसाधनों से शुरू करते हुए क्रमिक रूप से migrate करके हल करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **पहचान और सूची से शुरू करें।** आप उन उपयोगकर्ताओं, devices, और सर्विसों के बारे में policy नहीं लिख सकते जिन्हें आप पहचान नहीं सकते।
- **अल्पकालिक credentials उपयोग करें।** मिनटों या घंटों में समाप्त होने वाले certificates और tokens चोरी के मूल्य को सीमित करते हैं और निरस्तीकरण को कम महत्वपूर्ण बनाते हैं।
- **बंद विफल हों, लेकिन इसकी योजना बनाएँ।** जब policy engine पहुँच से बाहर हो, अस्वीकार करें। फिर सुनिश्चित करें कि यह शायद ही कभी पहुँच से बाहर हो।
- **policy को application कोड से बाहर रखें।** इसे [एट्रिब्यूट-आधारित एक्सेस कंट्रोल](../एट्रिब्यूट-आधारित-एक्सेस-कंट्रोल/) नियमों या policy as code के साथ व्यक्त करें, software की तरह versioned और परखा हुआ।
- **हर निर्णय log करें।** अनुमत और अस्वीकृत अनुरोध, इनपुटों के साथ, घटना प्रतिक्रिया और policy tuning दोनों के लिए आपका सर्वश्रेष्ठ संकेत हैं।
- **प्रति अनुरोध least privilege लागू करें।** Zero trust आपको ठीक वही देने का संदर्भ देता है जो हर अनुरोध को चाहिए, जो लगातार लागू [न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/) है।
- **एक परिपक्वता मॉडल उपयोग करें।** CISA का Zero Trust Maturity Model यात्रा को स्तंभों (पहचान, devices, networks, applications और workloads, डेटा) और चरणों में तोड़ता है, जो काम का अनुक्रम बनाने में मदद करता है।

## ज्ञात उपयोग

- गूगल के BeyondCorp ने कर्मचारी पहुँच को एक विशेषाधिकार प्राप्त network से उपयोगकर्ता और device की प्रति-अनुरोध जाँचों पर स्थानांतरित किया, जैसा 2014 से शुरू होने वाले papers की एक श्रृंखला में वर्णित है।
- संयुक्त राज्य संघीय एजेंसियों को OMB memorandum M-22-09 (2022) द्वारा zero trust architectures की ओर बढ़ने का निर्देश है, CISA के परिपक्वता मॉडल को मार्गदर्शन के रूप में।
- माइक्रोसॉफ़्ट Entra Conditional Access Microsoft और जुड़े applications में हर sign-in के लिए उपयोगकर्ता, device, स्थान, और जोखिम संकेतों का मूल्यांकन करता है।
- स्पिफ़ी और इसका संदर्भ कार्यान्वयन SPIRE सर्विसों के बीच mutual TLS के लिए उपयोग की जाने वाली अल्पकालिक workload पहचानें जारी करते हैं।
- इस्टियो जैसे service meshes सर्विसों के बीच mutual TLS और प्रति-अनुरोध प्राधिकरण policies लागू करते हैं।

## संबंधित पैटर्न

- [पॉलिसी एन्फ़ोर्समेंट पॉइंट](../पॉलिसी-एन्फ़ोर्समेंट-पॉइंट/): अनुरोध पथ में वह घटक जो zero trust निर्णय लागू करता है।
- [म्यूचुअल TLS](../म्यूचुअल-tls/): हर कनेक्शन के दोनों छोरों को प्रमाणित करता है, workload पहचान का सामान्य आधार।
- [एक्सेस टोकन](../एक्सेस-टोकन/): सर्विसों के बीच सत्यापित उपयोगकर्ता पहचान और दावे ले जाता है।
- [एट्रिब्यूट-आधारित एक्सेस कंट्रोल](../एट्रिब्यूट-आधारित-एक्सेस-कंट्रोल/): policy मॉडल जो device स्थिति और समय जैसे संदर्भ का उपयोग करता है।
- [पूर्ण मध्यस्थता](../पूर्ण-मध्यस्थता/): 1975 का सिद्धांत कि हर पहुँच जाँची जाए, जिसे zero trust network में लागू करता है।
- [डिफ़ेंस इन डेप्थ](../डिफ़ेंस-इन-डेप्थ/): परतदार नियंत्रण; zero trust उस भरोसेमंद भीतरी भाग को हटाता है जिसे वे परतें अक्सर मानती थीं।
- [मल्टी-फ़ैक्टर ऑथेंटिकेशन](../मल्टी-फ़ैक्टर-ऑथेंटिकेशन/): मज़बूत उपयोगकर्ता प्रमाणीकरण एक पूर्वापेक्षा है।
- [न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/): प्रति-अनुरोध निर्णय संकीर्ण अनुदानों को व्यावहारिक बनाते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Scott Rose, Oliver Borchert, Stu Mitchell, और Sean Connelly, *Zero Trust Architecture*, NIST Special Publication 800-207, 2020। <https://csrc.nist.gov/pubs/sp/800/207/final>
- John Kindervag, “No More Chewy Centers: Introducing the Zero Trust Model of Information Security”, Forrester Research, 2010।
- Rory Ward और Betsy Beyer, “BeyondCorp: A New Approach to Enterprise Security”, *;login:*, खंड 39, अंक 6, 2014। <https://research.google/pubs/beyondcorp-a-new-approach-to-enterprise-security/>
- Evan Gilman और Doug Barth, *Zero Trust Networks: Building Secure Systems in Untrusted Networks*, O'Reilly, 2017।
- CISA, *Zero Trust Maturity Model*, version 2.0, 2023। <https://www.cisa.gov/zero-trust-maturity-model>
- Office of Management and Budget, “Moving the U.S. Government Toward Zero Trust Cybersecurity Principles”, memorandum M-22-09, 2022। <https://www.whitehouse.gov/wp-content/uploads/2022/01/M-22-09.pdf>
- UK National Cyber Security Centre, “Zero trust architecture design principles”। <https://www.ncsc.gov.uk/collection/zero-trust-architecture>
- Microsoft, “Zero Trust as a security foundation”, Microsoft Learn। <https://learn.microsoft.com/en-us/security/zero-trust/zero-trust-overview>
- SPIFFE project दस्तावेज़ीकरण। <https://spiffe.io/>
- Wikipedia, “Zero trust security model”। <https://en.wikipedia.org/wiki/Zero_trust_security_model>
