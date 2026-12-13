---
title: फ़ेल-सेफ़ डिफ़ॉल्ट
slug: फ़ेल-सेफ़-डिफ़ॉल्ट
category: security
kind: pattern
summary: पहुँच निर्णयों को बहिष्करण के बजाय स्पष्ट अनुमति पर आधारित करें, ताकि जो कुछ भी प्रदान नहीं किया गया, और कोई भी त्रुटि, इनकार में परिणत हो।
aliases:
  - विफल-सुरक्षित डिफ़ॉल्ट
  - फ़ेल-सेफ़ डिफ़ॉल्ट्स
  - डिफ़ॉल्ट इनकार
  - Fail-Safe Defaults
  - Default Deny
  - Fail Closed
  - Fail Secure
tags:
  - security
  - access-control
  - authorization
  - saltzer-schroeder
related:
  - डिफ़ॉल्ट-रूप-से-सुरक्षित
  - न्यूनतम-विशेषाधिकार-का-सिद्धांत
  - पूर्ण-मध्यस्थता
  - फ़ेल-फ़ास्ट
  - ग्रेसफ़ुल-डिग्रेडेशन
  - फ़ॉलबैक
  - पॉलिसी-एन्फ़ोर्समेंट-पॉइंट
  - इनपुट-वैलिडेशन
---
# फ़ेल-सेफ़ डिफ़ॉल्ट

## सारांश

Fail-safe defaults का मतलब है कि “क्या यह हो सकता है?” का डिफ़ॉल्ट उत्तर नहीं है। पहुँच केवल तब दी जाती है जब एक स्पष्ट नियम इसकी अनुमति देता है; कुछ भी असूचीबद्ध, अज्ञात, या अनिर्णीत अस्वीकार किया जाता है। जब पहुँच जाँच स्वयं टूटती है, तो यह इनकार की ओर टूटती है, इसलिए एक crash, timeout, या अनुपस्थित configuration दरवाज़ा खोलने के बजाय बंद कर देता है।

## अन्य नाम

डिफ़ॉल्ट इनकार (Default Deny), बंद विफलता (Fail Closed), सुरक्षित विफलता (Fail Secure)। शब्द “allowlist” (पहले “whitelist”) अनुमत मानों की सूचियों पर लागू उसी रुख़ का वर्णन करता है।

## उद्देश्य

एक पहुँच policy में ग़लतियों को वैध अनुरोधों के दृश्यमान, ठीक करने योग्य इनकारों के रूप में दिखाएँ, अवैध अनुरोधों को चुपचाप दी गई अनुमतियों के रूप में नहीं।

## समस्या

एक clinic के मरीज़ portal में एक प्राधिकरण फ़ंक्शन है। यह तब लिखा गया था जब portal में तीन प्रकार के उपयोगकर्ता थे, और यह ऐसा दिखता है: अगर उपयोगकर्ता निलंबित है, तो अस्वीकार करें; अगर उपयोगकर्ता एक receptionist है जो clinical notes देखने की कोशिश कर रहा है, तो अस्वीकार करें; अन्यथा अनुमति दें। यह काम करता है, हर test पास होता है, और कोई इसके बारे में फिर नहीं सोचता।

फिर उत्पाद बढ़ता है। एक बाहरी फ़र्म के लिए एक नया “billing contractor” role जोड़ा जाता है। एक नया `/lab-results` route जोड़ा जाता है। एक भागीदार एकीकरण API clients लाता है जिनका कोई role ही नहीं। जब बहिष्करण सूची लिखी गई थी तब इनमें से एक भी किसी के मन में नहीं था, और इसलिए इनमें से हर एक डिफ़ॉल्ट रूप से अनुमत है। contractor lab परिणाम पढ़ सकता है। बिना role वाले API clients सब कुछ पढ़ सकते हैं।

उसी कोड में एक दूसरा bug छिपा है। portal सहमति flags जाँचने के लिए एक बाहरी policy सर्विस बुलाता है। जब वह सर्विस time out होती है, तो कोड त्रुटि पकड़ता है, उसे log करता है, और जारी रखता है, जिसका मतलब है कि यह “अनुमति” देना जारी रखता है। एक attacker जो policy सर्विस को धीमा कर सकता है, या जो बस एक outage की प्रतीक्षा करता है, अप्रतिबंधित पहुँच पाता है।

दोनों bugs एक ही डिज़ाइन विकल्प से आते हैं: सिस्टम की शुरुआती स्थिति “हाँ” थी, और इसके नियमों ने अपवाद तराशे। Saltzer और Schroeder ने 1975 में इसकी पहचान की और तर्क दिया कि पहुँच निर्णय बहिष्करण के बजाय अनुमति पर आधारित होने चाहिए। उनका तर्क व्यावहारिक था: एक अनुमति-आधारित सिस्टम में एक डिज़ाइन ग़लती वैध पहुँच से इनकार करने की प्रवृत्ति रखती है, जिसकी कोई जल्दी रिपोर्ट करता है; एक बहिष्करण-आधारित सिस्टम में एक ग़लती अवैध पहुँच की अनुमति देने की प्रवृत्ति रखती है, जिसकी कोई रिपोर्ट नहीं करता।

## संदर्भ और प्रभावी कारक

- **सिस्टम policies से तेज़ बदलते हैं।** नए roles, routes, fields, और client प्रकार लगातार दिखते हैं। एक बहिष्करण सूची उनका पूर्वानुमान नहीं कर सकती।
- **त्रुटियाँ सामान्य हैं।** policy सर्विसें time out होती हैं, configuration files लोड होने में विफल होती हैं, और tokens विकृत आते हैं। हर त्रुटि पथ एक निर्णय लेता है, चाहे आप एक लिखें या नहीं।
- **इनकार दृश्यमान हैं; अनुदान नहीं।** एक ग़लत तरीक़े से अस्वीकार उपयोगकर्ता मिनटों में शिकायत करता है। एक ग़लत तरीक़े से अनुमत attacker चुप रहता है।
- **उपलब्धता भी मायने रखती है।** एक outage के दौरान सब कुछ अस्वीकार करना अपने आप में एक आपदा हो सकती है, उदाहरण के लिए एक अस्पताल जो allergy रिकॉर्ड नहीं पढ़ सकता।
- **developers happy path के लिए अनुकूलन करते हैं।** `catch (e) { log(e) }` हानिरहित लगता है और चुपचाप एक जाँच को एक no-op में बदल देता है।

## समाधान

हर पहुँच निर्णय को ऐसे संरचित करें कि “allow” केवल एक स्पष्ट, सकारात्मक मिलान के ज़रिए पहुँचा जा सके, और हर दूसरा पथ, त्रुटियों सहित, “deny” में समाप्त हो।

ठोस रूप से:

- **जो अनुमत है उसे गिनाएँ।** route tables, role अनुदान, स्वीकृत file प्रकार, अनुमत algorithms, और अनुमत origins उसकी सूचियाँ हैं जो अनुमत है। कुछ भी असूचीबद्ध अस्वीकार है।
- **डेटा की अनुपस्थिति का मतलब “नहीं” बनाएँ।** एक अनुपस्थित role, एक खाली अनुमति समूह, एक अनिर्धारित configuration flag, या एक अपरिचित enum मान सभी अस्वीकार करते हैं।
- **त्रुटियों पर बंद विफल हों।** अगर निर्णय नहीं लिया जा सकता (timeout, exception, अपठनीय token), तो उत्तर deny है।
- **fail-open स्पष्ट रूप से तय करें, कभी दुर्घटनावश नहीं।** जहाँ उपलब्धता को जीतना ही है, उस विकल्प को एक नामित, समीक्षित अपवाद के रूप में प्रतिपूरक नियंत्रणों के साथ लिखें, जैसे एक [ऑडिट ट्रेल](../ऑडिट-ट्रेल/) और एक alert।

प्रतिभागी हैं:

- **Policy**: स्पष्ट अनुदानों का समूह। इसकी खाली स्थिति सब कुछ अस्वीकार करती है।
- **निर्णय फ़ंक्शन**: policy के विरुद्ध एक अनुरोध का मूल्यांकन करता है और केवल एक सकारात्मक मिलान पर allow लौटाता है।
- **प्रवर्तन बिंदु**: निर्णय फ़ंक्शन बुलाता है और एक स्पष्ट allow के अलावा हर परिणाम को deny मानता है ([पॉलिसी एन्फ़ोर्समेंट पॉइंट](../पॉलिसी-एन्फ़ोर्समेंट-पॉइंट/) देखें)।
- **त्रुटि handler**: निर्णय पथ में विफलताओं को logging के साथ इनकारों में बदलता है।

## संरचना

```mermaid
flowchart TD
    Request --> Known{"Route and action known?"}
    Known -- no --> Deny
    Known -- yes --> Decide["Evaluate explicit grants"]
    Decide -- error or timeout --> Deny
    Decide -- no matching grant --> Deny
    Decide -- explicit grant --> Allow
    Deny --> Log["Log decision"]
    Allow --> Log
```

Allow में ठीक एक तीर है, और इसे एक सकारात्मक मिलान चाहिए। हर दूसरा किनारा, उन सहित जिनकी आपने योजना नहीं बनाई, Deny की ओर ले जाता है। वह आकार ही पूरा पैटर्न है: पहुँच देने वाला कोड छोटा और स्पष्ट है, और बाक़ी सब कुछ निर्माण से इनकार है।

## उदाहरण

नीचे का TypeScript fail-safe defaults के साथ फिर से लिखा clinic का प्राधिकरण दिखाता है। यह एक स्पष्ट अनुदान table उपयोग करता है, अज्ञात routes और roles को अस्वीकार मानता है, और जब बाहरी सहमति सर्विस ग़लत व्यवहार करती है तो बंद विफल होता है।

```typescript
type Role = "patient" | "nurse" | "physician" | "receptionist" | "billing-contractor";
type Action = "read" | "write";
type ResourceKind = "appointments" | "clinical-notes" | "lab-results" | "invoices";

interface Subject { id: string; roles: readonly string[] } // raw strings: tokens may carry roles we do not know
interface Request { subject: Subject; action: Action; resource: ResourceKind; patientId: string }

type Decision = { allow: true } | { allow: false; reason: string };

const DENY = (reason: string): Decision => ({ allow: false, reason });

// Explicit grants. A role or resource that is not listed has no access.
const GRANTS: Readonly<Record<Role, Partial<Record<ResourceKind, readonly Action[]>>>> = {
  patient: { appointments: ["read", "write"], "lab-results": ["read"], invoices: ["read"] },
  nurse: { appointments: ["read", "write"], "clinical-notes": ["read"], "lab-results": ["read"] },
  physician: { appointments: ["read"], "clinical-notes": ["read", "write"], "lab-results": ["read", "write"] },
  receptionist: { appointments: ["read", "write"] },
  "billing-contractor": { invoices: ["read"] },
};

const KNOWN_ROLES = new Set<string>(Object.keys(GRANTS));

function roleGrants(subject: Subject, resource: ResourceKind, action: Action): boolean {
  return subject.roles
    .filter((r): r is Role => KNOWN_ROLES.has(r)) // unknown roles grant nothing
    .some((r) => GRANTS[r][resource]?.includes(action) ?? false);
}

interface ConsentService {
  hasConsent(patientId: string, subjectId: string, signal: AbortSignal): Promise<boolean>;
}

export class ClinicAuthorizer {
  constructor(private readonly consent: ConsentService, private readonly timeoutMs = 300) {}

  async decide(req: Request): Promise<Decision> {
    if (!roleGrants(req.subject, req.resource, req.action)) return DENY("no matching grant");

    // Patients may only see their own records.
    if (req.subject.roles.includes("patient") && req.subject.roles.length === 1) {
      return req.subject.id === req.patientId ? { allow: true } : DENY("not the patient's own record");
    }

    // Staff need recorded consent. Any failure to confirm consent is a denial.
    try {
      const ok = await this.consent.hasConsent(req.patientId, req.subject.id, AbortSignal.timeout(this.timeoutMs));
      return ok === true ? { allow: true } : DENY("no consent on record");
    } catch (error) {
      console.error("consent check failed; denying", { patientId: req.patientId, error });
      return DENY("consent service unavailable");
    }
  }
}
```

HTTP परत पर प्रवर्तन बिंदु वही नियम लागू करता है: केवल table में सूचीबद्ध एक route पहुँच योग्य है, और केवल एक स्पष्ट `allow: true` अनुरोध को आगे जाने देता है।

```typescript
interface HttpRequest { method: string; path: string; subject?: Subject }
interface HttpResponse { status: number; body: unknown }

const ROUTES: ReadonlyArray<{ method: string; pattern: RegExp; resource: ResourceKind; action: Action }> = [
  { method: "GET", pattern: /^\/patients\/([\w-]+)\/appointments$/, resource: "appointments", action: "read" },
  { method: "GET", pattern: /^\/patients\/([\w-]+)\/lab-results$/, resource: "lab-results", action: "read" },
  { method: "POST", pattern: /^\/patients\/([\w-]+)\/notes$/, resource: "clinical-notes", action: "write" },
  { method: "GET", pattern: /^\/patients\/([\w-]+)\/invoices$/, resource: "invoices", action: "read" },
];

export async function guard(
  req: HttpRequest,
  authorizer: ClinicAuthorizer,
  handler: (req: HttpRequest) => Promise<HttpResponse>,
): Promise<HttpResponse> {
  const route = ROUTES.find((r) => r.method === req.method && r.pattern.test(req.path));
  if (!route) return { status: 404, body: { error: "not found" } }; // unlisted routes do not exist
  if (!req.subject) return { status: 401, body: { error: "authentication required" } };

  const patientId = route.pattern.exec(req.path)![1];
  const decision = await authorizer.decide({ subject: req.subject, action: route.action, resource: route.resource, patientId });

  if (decision.allow !== true) return { status: 403, body: { error: "forbidden" } };
  return handler(req);
}
```

कुछ छोटे विकल्प पैटर्न को ले जाते हैं। roles सादे strings के रूप में आते हैं और `KNOWN_ROLES` के विरुद्ध छाने जाते हैं, इसलिए अगले वर्ष गढ़े एक role वाला token कुछ नहीं देता। तुलना truthiness के बजाय `ok === true` है, इसलिए सहमति सर्विस से `"false"` या `{}` जैसी एक अजीब प्रतिक्रिया सहमति नहीं गिनी जाती। `catch` block आगे गिरने के बजाय एक इनकार लौटाता है। और router असूचीबद्ध routes को अस्तित्वहीन मानता है, इसलिए एक भूला debug endpoint तब तक पहुँच से बाहर है जब तक कोई इसे जान-बूझकर table में न जोड़े।

## कब उपयोग करें

- हर प्राधिकरण निर्णय: routes, records, fields, admin क्रियाएँ, आंतरिक APIs।
- भरोसा सीमाओं पर इनपुट स्वीकृति: अनुमत फ़ाइल प्रकार, सामग्री प्रकार, वर्ण समूह, redirect लक्ष्य, और क्रॉस-ओरिजिन संसाधन साझाकरण (CORS) के origins।
- cryptographic बातचीत: केवल सूचीबद्ध algorithms और protocol versions स्वीकार करें। RFC 8725 सलाह देता है कि JSON Web Token (JWT) libraries algorithm को एक allowlist के विरुद्ध जाँचें, आंशिक रूप से `none` algorithm का उपयोग करने वाले हमलों के कारण।
- network policy: firewalls और Kubernetes network policies जो traffic को अस्वीकार करती हैं जब तक एक नियम अनुमति न दे।
- सुरक्षा सुविधाओं का configuration: एक अनुपस्थित setting को सुरक्षात्मक व्यवहार चालू छोड़ना चाहिए।

## कब उपयोग न करें

- जब एक fail-closed निर्णय एक fail-open से अधिक सुरक्षा को ख़तरे में डालता है। एक fire door जो बिजली जाने पर बंद हो जाता है लोगों को मार सकता है; आपातकालीन चिकित्सा पहुँच को एक “break glass” पथ की ज़रूरत हो सकती है। पूरे सिस्टम को fail open बनाने के बजाय उस पथ को स्पष्ट, audited, और संकीर्ण बनाएँ।
- गैर-सुरक्षा सुविधाओं के लिए जहाँ एक समझदार fallback उपयोगकर्ताओं की बेहतर सेवा करता है, जैसे सिफ़ारिशें या वैयक्तिकरण। वहाँ, [ग्रेसफ़ुल डिग्रेडेशन](../ग्रेसफ़ुल-डिग्रेडेशन/) और [फ़ॉलबैक](../फ़ॉलबैक/) सही उपकरण हैं।
- डिज़ाइन के दौरान सब कुछ रोकने और बाद में “इसे काम करवाने के लिए” व्यापक रूप से देने के कारण के रूप में। एक wildcard अनुदान वाला एक default-deny सिस्टम भेष में एक बहिष्करण सिस्टम है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| नए roles, routes, और clients को तब तक कोई पहुँच नहीं मिलती जब तक कोई इसे न दे | हर वैध नए उपयोग को एक स्पष्ट अनुदान चाहिए |
| policy ग़लतियाँ breaches के बजाय शिकायतों के रूप में दिखती हैं | निर्णय पथ में outages पहुँच outages बन जाते हैं |
| attackers त्रुटियाँ या timeouts पैदा करके पहुँच नहीं पा सकते | fail-closed जाँचें एक निर्भरता विफलता को बढ़ा सकती हैं |
| allow पथ छोटा और समीक्षा में आसान है | वैध उपयोग विकसित होने पर allowlists को रखरखाव चाहिए |
| audits का समर्थन करता है: हर अनुदान लिखा होता है | दबाव में टीमें व्यापक wildcard अनुदान जोड़ सकती हैं |

केंद्रीय तनाव सुरक्षा और उपलब्धता के बीच है। बंद विफल होना डेटा की रक्षा करता है और जब निर्णय पथ बीमार हो तो uptime की लागत लेता है। निर्णय पथ को महत्वपूर्ण infrastructure के रूप में मानें: policy engine को कॉलर के क़रीब चलाएँ, हाल के सकारात्मक निर्णयों को एक छोटे, सीमित समय के लिए cache करें, और इसे timeouts और एक [सर्किट ब्रेकर](../सर्किट-ब्रेकर/) से सुरक्षित करें जो भी बंद विफल होता है। जहाँ उपलब्धता को वास्तव में जीतना ही है, fail-open अपवाद लिखें, इसे क्रियाओं के सबसे संकीर्ण समूह तक सीमित करें, और जब भी इसका उपयोग हो alert करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **इसे Secure by Default से अलग करें।** Fail-safe defaults निर्णय तर्क का एक गुण है: कोई मिलान नहीं और त्रुटियों का मतलब deny है। [डिफ़ॉल्ट रूप से सुरक्षित](../डिफ़ॉल्ट-रूप-से-सुरक्षित/) एक ship किए उत्पाद का एक गुण है: इसका out-of-the-box configuration सुरक्षित वाला है। वे एक-दूसरे को सुदृढ़ करते हैं, और एक उत्पाद में एक हो सकता है दूसरे के बिना।
- **इसे Fail Fast से अलग करें।** [फ़ेल फ़ास्ट](../फ़ेल-फ़ास्ट/) एक ख़राब स्थिति में जारी रहने के बजाय त्रुटियों को जल्दी सामने लाने के बारे में है। Fail-safe defaults इस बारे में है कि जब कुछ अज्ञात या टूटा हो तो एक सुरक्षा निर्णय किस तरफ़ जाता है। policy file अनुपस्थित होने पर startup पर तेज़ी से विफल होना बंद विफल होने को प्राप्त करने का एक अच्छा तरीक़ा है।
- **truthiness से सावधान रहें।** TypeScript और JavaScript में, `if (result.denied)` तब अनुमति देता है जब `denied` अनुपस्थित हो। इसके बजाय स्पष्ट allow मान के लिए परखें।
- **catch blocks पर नज़र रखें।** प्राधिकरण कॉलों के इर्द-गिर्द त्रुटि handlers के लिए अपना codebase खोजें और जाँचें कि हर एक क्या लौटाता है।
- **मदद के लिए types उपयोग करें।** एक स्पष्ट `allow: true` शाखा वाला एक `Decision` union दुर्घटनावश “allow” लौटाना अटपटा बनाता है।
- **अज्ञात को परखें।** अज्ञात roles, अज्ञात routes, विकृत tokens, और throw करने या लटकने वाली एक निर्णय सर्विस के लिए tests शामिल करें।
- **इसे least privilege के साथ जोड़ें।** Default deny आपको एक खाली शुरुआती बिंदु देता है; [न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/) उसके ऊपर जोड़े अनुदानों को छोटा रखता है।

## ज्ञात उपयोग

- फ़ायरवॉल पारंपरिक रूप से अपनी नियम सूचियों को एक “deny all” नियम से समाप्त करते हैं, और cloud security groups inbound traffic अस्वीकार करते हैं जब तक एक नियम अनुमति न दे।
- कुबेरनेटीज़ network policies एक pod को traffic की एक दिशा के लिए default deny पर स्विच करती हैं जैसे ही कोई policy उसे चुनती है।
- ब्राउज़र same-origin policy और CORS cross-origin reads अस्वीकार करते हैं जब तक server स्पष्ट रूप से origin की अनुमति न दे।
- एडब्ल्यूएस IAM अनुरोधों का मूल्यांकन अंतर्निहित रूप से अस्वीकृत के रूप में करता है जब तक एक policy स्पष्ट रूप से उन्हें अनुमति न दे, और एक स्पष्ट deny किसी भी allow को रद्द करता है।
- कंटेंट Security Policy sites को उन script स्रोतों की घोषणा करने देती है जिनकी वे अनुमति देती हैं, बाक़ी सब कुछ रोकते हुए।

## संबंधित पैटर्न

- [डिफ़ॉल्ट रूप से सुरक्षित](../डिफ़ॉल्ट-रूप-से-सुरक्षित/): उत्पाद-configuration समकक्ष; सुरक्षात्मक settings चालू के साथ ship करें।
- [न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/): default deny के ऊपर स्पष्ट अनुदानों को जितना संभव हो छोटा रखता है।
- [पूर्ण मध्यस्थता](../पूर्ण-मध्यस्थता/): सुनिश्चित करता है कि default-deny जाँच हर पहुँच पर चले, केवल पहली पर नहीं।
- [पॉलिसी एन्फ़ोर्समेंट पॉइंट](../पॉलिसी-एन्फ़ोर्समेंट-पॉइंट/): वह घटक जिसे एक स्पष्ट allow के अलावा कुछ भी deny मानना चाहिए।
- [इनपुट वैलिडेशन](../इनपुट-वैलिडेशन/): डेटा पर वही allowlist रुख़ लागू करता है।
- [फ़ेल फ़ास्ट](../फ़ेल-फ़ास्ट/): त्रुटियों को जल्दी सामने लाने के बारे में एक संबंधित लेकिन भिन्न सिद्धांत।
- [ग्रेसफ़ुल डिग्रेडेशन](../ग्रेसफ़ुल-डिग्रेडेशन/) और [फ़ॉलबैक](../फ़ॉलबैक/): गैर-सुरक्षा सुविधाओं के लिए सही विकल्प, और प्राधिकरण के लिए ग़लत।

## संदर्भ और आगे पढ़ने के लिए

- Jerome H. Saltzer और Michael D. Schroeder, “The Protection of Information in Computer Systems”, *Proceedings of the IEEE*, 63(9), 1975। <https://doi.org/10.1109/PROC.1975.9939>
- Michael Howard और David LeBlanc, *Writing Secure Code*, दूसरा संस्करण, Microsoft Press, 2002।
- John Viega और Gary McGraw, *Building Secure Software: How to Avoid Security Problems the Right Way*, Addison-Wesley, 2001।
- Yaron Sheffer, Dick Hardt, और Michael B. Jones, “JSON Web Token Best Current Practices”, RFC 8725, 2020। <https://www.rfc-editor.org/rfc/rfc8725>
- OWASP, “Authorization Cheat Sheet”, OWASP Cheat Sheet Series। <https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html>
- MITRE, “CWE-636: Not Failing Securely”। <https://cwe.mitre.org/data/definitions/636.html>
- MITRE, “CWE-1188: Initialization of a Resource with an Insecure Default”। <https://cwe.mitre.org/data/definitions/1188.html>
- Matt Bishop, *Computer Security: Art and Science*, दूसरा संस्करण, Addison-Wesley, 2018।
- Wikipedia, “Saltzer and Schroeder's design principles”। <https://en.wikipedia.org/wiki/Saltzer_and_Schroeder%27s_design_principles>
