---
title: पूर्ण मध्यस्थता
slug: पूर्ण-मध्यस्थता
category: security
kind: pattern
summary: हर object तक हर पहुँच पर प्राधिकार जाँचें, एक पहले की जाँच, एक cached निर्णय, या अनुरोध द्वारा लिए पथ पर भरोसा करने के बजाय।
aliases:
  - पूर्ण मध्यस्थता
  - कम्प्लीट मीडिएशन
  - संदर्भ मॉनिटर
  - Complete Mediation
  - Reference Monitor
  - Always-Invoked Access Check
tags:
  - security
  - access-control
  - authorization
  - saltzer-schroeder
related:
  - पॉलिसी-एन्फ़ोर्समेंट-पॉइंट
  - फ़ेल-सेफ़-डिफ़ॉल्ट
  - न्यूनतम-विशेषाधिकार-का-सिद्धांत
  - डिफ़ेंस-इन-डेप्थ
  - ज़ीरो-ट्रस्ट-आर्किटेक्चर
  - गेटकीपर
  - इंटरसेप्टर
  - तंत्र-की-मितव्ययिता
---
# पूर्ण मध्यस्थता

## सारांश

Complete mediation माँगता है कि हर संरक्षित object तक हर पहुँच का प्राधिकार उसी क्षण जाँचा जाए जब वह होती है। login पर, network के किनारे पर, या एक दीर्घकालिक session की शुरुआत पर एक जाँच पर्याप्त नहीं, क्योंकि अनुमतियाँ बदलती हैं, objects बदलते हैं, और अनुरोध पिछले दरवाज़े खोज लेते हैं। सिद्धांत कहने में सरल और बनाए रखने में आश्चर्यजनक रूप से कठिन है, क्योंकि हर cache, shortcut, और “upstream पहले ही जाँचा गया” धारणा चुपचाप इसे तोड़ती है।

## अन्य नाम

संदर्भ मॉनिटर (Reference Monitor), उस घटक का नाम जो इसे लागू करता है, अमेरिकी वायु सेना के लिए James P. Anderson की 1972 की रिपोर्ट से। [reference monitor](https://en.wikipedia.org/wiki/Reference_monitor) अवधारणा माँगती है कि जाँच हमेशा invoke हो, छेड़छाड़-रोधी हो, और सत्यापित करने के लिए पर्याप्त छोटी हो। कुछ ग्रंथ इसे सदा-आमंत्रित पहुँच जाँच (always-invoked access check) कहते हैं।

## उद्देश्य

सुनिश्चित करें कि एक संरक्षित object तक कोई पथ पहुँच जाँच को दरकिनार न करे, और कि हर निर्णय अनुरोधकर्ता के वर्तमान प्राधिकार और object की वर्तमान स्थिति को दर्शाए।

## समस्या

एक टीम अनुबंध drafts के लिए एक सहयोगी editor बनाती है। उपयोगकर्ता एक दस्तावेज़ खोलते हैं, और browser घंटों तक एक WebSocket कनेक्शन खुला रखता है, edits और comments stream करते हुए। server एक बार अनुमति जाँचता है, जब socket जुड़ता है: “क्या Dana draft 4812 की editor है?” अगर हाँ, तो कनेक्शन को भरोसेमंद चिह्नित किया जाता है और उस पर हर संदेश लागू होता है।

समय के साथ, तीन अंतराल दिखते हैं। पहला, account manager Dana को deal से हटा देता है जब वह एक प्रतिस्पर्धी फ़र्म में चली जाती है। उसका खुला browser tab संपादन जारी रखता है, क्योंकि कुछ फिर से नहीं जाँचता। दूसरा, socket protocol एक client को `{ "documentId": 4977, "op": ... }` भेजने देता है, और server edit को उस document ID पर भेजता है जो संदेश नामित करता है, केवल कनेक्शन URL के दस्तावेज़ को जाँचने के बाद। वह एक [insecure direct object reference](https://en.wikipedia.org/wiki/Insecure_direct_object_reference) है। तीसरा, बाद में जोड़ा एक export endpoint drafts को सीधे डेटाबेस से पढ़ता है, क्योंकि “editor सर्विस पहले से अनुमतियाँ जाँचती है”।

इनमें से हर एक उसी सिद्धांत की विफलता है। Saltzer और Schroeder ने 1975 में लिखा कि हर object तक हर पहुँच का प्राधिकार जाँचा जाना चाहिए, और उन्होंने एक पिछली जाँच को याद रखने के ख़तरे को अलग से रेखांकित किया: जब प्राधिकार बदलता है, तो याद किया परिणाम पुराना हो जाता है। broken access control वर्षों से OWASP Top 10 के शीर्ष पर या उसके निकट रहा है, और उनमें से अधिकांश bugs ग़लत जाँचें नहीं बल्कि अनुपस्थित जाँचें हैं।

## संदर्भ और प्रभावी कारक

- **जाँचों में समय लगता है।** हर संदेश या पंक्ति पर अनुमतियों का फिर से मूल्यांकन latency और policy store पर भार जोड़ता है।
- **प्राधिकार बदलता है।** लोग छोड़ते हैं, shares रद्द होते हैं, दस्तावेज़ों का फिर से वर्गीकरण होता है, और tokens चुराए जाते हैं। पहले लिए निर्णय पुराने हो जाते हैं।
- **सिस्टमों के कई पथ हैं।** वेब routes, पृष्ठभूमि jobs, admin उपकरण, exports, search indexes, और caches सभी एक ही object तक पहुँच सकते हैं।
- **दीर्घकालिक sessions सुविधाजनक हैं।** WebSockets, streaming APIs, और दीर्घकालिक tokens बार-बार handshakes से बचते हैं, और इसलिए जाँचों के बीच का समय बढ़ाते हैं।
- **पहचानकर्ता client से आते हैं।** एक अनुरोध में कोई भी object ID एक ऐसा object नामित कर सकता है जिसे कॉलर को नहीं देखना चाहिए।
- **upstream जाँचों पर भरोसा करना लुभावना है।** “gateway ने इसे पहले ही प्रमाणित किया” सच है, और “कॉलर इस object को छू सकता है” के समान नहीं।

## समाधान

हर संरक्षित object के सामने एक अकेली, सदा-आमंत्रित जाँच रखें, और इसे हर पहुँच पर विशिष्ट object और operation के लिए वर्तमान प्राधिकार का मूल्यांकन करवाएँ।

व्यवहार में:

- **object पर मध्यस्थता करें, प्रवेश बिंदु पर नहीं।** object को छूने वाले कोड में “क्या यह विषय अभी इस object पर यह क्रिया कर सकता है?” प्राधिकृत करें, अनुरोध से object ID का उपयोग करते हुए, किसी पहले के कदम वाला नहीं।
- **दरकिनार करना कठिन बनाएँ।** सारी पहुँच को एक data-access परत या [पॉलिसी एन्फ़ोर्समेंट पॉइंट](../पॉलिसी-एन्फ़ोर्समेंट-पॉइंट/) से भेजें जिसे छोड़ा न जा सके, उदाहरण के लिए केवल उस परत को डेटाबेस credentials देकर।
- **दीर्घकालिक चैनलों पर फिर से जाँचें।** हर संदेश को प्राधिकृत करें, या एक निर्णय के जीवन को एक छोटी समाप्ति और एक स्पष्ट निरस्तीकरण संकेत से सीमित करें।
- **सावधानी से cache करें, या बिल्कुल नहीं।** अगर आप प्रदर्शन के लिए निर्णय cache करते हैं, तो उन्हें समय से सीमित करें और अनुमति बदलावों पर अमान्य करें। एक cache complete mediation का एक जान-बूझकर, मापा अपवाद है, कभी एक दुर्घटना नहीं।
- **जाँच-से-उपयोग अंतराल बंद करें।** प्राधिकार को उपयोग के जितना संभव हो क़रीब जाँचें, और ऐसे operations पसंद करें जो परमाणु रूप से जाँचते और कार्य करते हैं, [time-of-check to time-of-use](https://en.wikipedia.org/wiki/Time-of-check_to_time-of-use) races से बचते हुए।

प्रतिभागी हैं:

- **विषय**: अनुरोध करने वाला उपयोगकर्ता या workload।
- **Object**: संरक्षित संसाधन, जैसे एक दस्तावेज़, record, file, या कतार।
- **Reference monitor**: सदा-आमंत्रित जाँच जो हर पहुँच की मध्यस्थता करती है।
- **Policy store**: अनुदानों के लिए सत्य का वर्तमान स्रोत, निरस्तीकरणों का संकेत देने के एक तरीक़े के साथ।
- **निर्णय cache** (वैकल्पिक): हाल के निर्णयों का एक सीमित, अमान्य करने योग्य cache।

## संरचना

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Edit service
    participant M as Reference monitor
    participant P as Policy store
    participant D as Documents
    C->>S: edit(doc 4812, op)
    S->>M: may user edit doc 4812?
    M->>P: current grants (or fresh cache entry)
    P-->>M: editor
    M-->>S: allow
    S->>D: apply op to doc 4812
    Note over P,M: owner revokes access
    P-->>M: revocation event: user, doc 4812
    C->>S: edit(doc 4812, op)
    S->>M: may user edit doc 4812?
    M-->>S: deny
    S-->>C: 403, close channel
```

हर edit reference monitor से गुज़रता है, जो वर्तमान अनुदानों से परामर्श करता है, या तो सीधे या एक अल्पकालिक cache के ज़रिए जिसे policy store निरस्तीकरण पर अमान्य करता है। निरस्तीकरण के बाद दूसरा edit अस्वीकार किया जाता है भले ही यह उसी खुले कनेक्शन पर आता है।

## उदाहरण

नीचे का TypeScript एक सीमित निर्णय cache, version संख्या द्वारा निरस्तीकरण, और एक दीर्घकालिक संपादन session के लिए प्रति-संदेश जाँचों के साथ एक reference monitor लागू करता है। object ID हर संदेश से आता है, कभी कनेक्शन से नहीं।

```typescript
type Action = "view" | "comment" | "edit";

interface PolicyStore {
  roleFor(userId: string, documentId: string): Promise<"viewer" | "commenter" | "editor" | null>;
  // Incremented whenever any grant on the document changes.
  aclVersion(documentId: string): Promise<number>;
}

const ALLOWED: Record<"viewer" | "commenter" | "editor", readonly Action[]> = {
  viewer: ["view"],
  commenter: ["view", "comment"],
  editor: ["view", "comment", "edit"],
};

interface CachedDecision { allowed: boolean; aclVersion: number; expiresAt: number }

export class ReferenceMonitor {
  private readonly cache = new Map<string, CachedDecision>();

  constructor(
    private readonly policy: PolicyStore,
    private readonly maxAgeMs = 5_000,
    private readonly now: () => number = Date.now,
  ) {}

  async check(userId: string, documentId: string, action: Action): Promise<boolean> {
    const key = `${userId}|${documentId}|${action}`;
    try {
      const version = await this.policy.aclVersion(documentId); // cheap lookup, always fresh
      const cached = this.cache.get(key);
      if (cached && cached.aclVersion === version && cached.expiresAt > this.now()) return cached.allowed;

      const role = await this.policy.roleFor(userId, documentId);
      const allowed = role !== null && ALLOWED[role].includes(action);
      this.cache.set(key, { allowed, aclVersion: version, expiresAt: this.now() + this.maxAgeMs });
      return allowed;
    } catch {
      return false; // undecidable means deny
    }
  }

  revokeAllFor(userId: string): void {
    for (const key of this.cache.keys()) if (key.startsWith(`${userId}|`)) this.cache.delete(key);
  }
}
```

संपादन session हर संदेश को उस दस्तावेज़ के विरुद्ध जाँचता है जिसे संदेश नामित करता है, और जब प्राधिकार ग़ायब होता है तो चैनल बंद करता है।

```typescript
interface EditMessage { type: "edit" | "comment"; documentId: string; payload: unknown }
interface Channel { send(msg: unknown): void; close(code: number, reason: string): void }
interface Documents {
  applyEdit(documentId: string, userId: string, payload: unknown): Promise<void>;
  addComment(documentId: string, userId: string, payload: unknown): Promise<void>;
}

export class EditingSession {
  constructor(
    private readonly userId: string,
    private readonly channel: Channel,
    private readonly monitor: ReferenceMonitor,
    private readonly documents: Documents,
  ) {}

  async onMessage(raw: string): Promise<void> {
    let msg: EditMessage;
    try {
      msg = JSON.parse(raw) as EditMessage;
    } catch {
      this.channel.send({ error: "malformed message" });
      return;
    }
    if ((msg.type !== "edit" && msg.type !== "comment") || typeof msg.documentId !== "string") {
      this.channel.send({ error: "unsupported message" });
      return;
    }

    const action = msg.type === "edit" ? "edit" : "comment";
    // Mediate this access: this user, this document, this action, now.
    if (!(await this.monitor.check(this.userId, msg.documentId, action))) {
      this.channel.send({ error: "forbidden", documentId: msg.documentId });
      this.channel.close(4403, "access revoked or not granted");
      return;
    }

    if (action === "edit") await this.documents.applyEdit(msg.documentId, this.userId, msg.payload);
    else await this.documents.addComment(msg.documentId, this.userId, msg.payload);
  }
}
```

export endpoint डेटाबेस को सीधे पढ़ने के बजाय उसी monitor से गुज़रता है:

```typescript
declare const monitor: ReferenceMonitor;
declare function renderPdf(documentId: string): Promise<Uint8Array>;

export async function exportDraft(userId: string, documentId: string): Promise<Uint8Array> {
  if (!(await monitor.check(userId, documentId, "view"))) throw new Error("forbidden");
  return renderPdf(documentId);
}
```

तीन विकल्प मायने रखते हैं। cache key में ACL version शामिल है, जो हर कॉल पर ताज़ा पढ़ा जाता है, इसलिए एक दस्तावेज़ के अनुदानों में कोई भी बदलाव उसके लिए हर cached निर्णय को तुरंत अमान्य कर देता है; समय सीमा फिर उस किसी भी चीज़ से पुरानेपन को सीमित करती है जिसे version नहीं पकड़ता। object ID हर संदेश से आता है, जो insecure direct object reference को बंद करता है। और exports उसी monitor को साझा करते हैं, इसलिए drafts तक एक नया पथ जोड़ना एक नई जगह नहीं बनाता जहाँ जाँचें भूली जा सकें। उस अंतिम बिंदु को लागू करने योग्य बनाने के लिए, केवल document module को वे डेटाबेस credentials दें जो drafts पढ़ सकते हैं।

## कब उपयोग करें

- कोई भी सिस्टम जहाँ अनुमतियाँ बदल सकती हैं जबकि एक session, token, या कनेक्शन अभी भी जीवित है।
- APIs जो clients से object पहचानकर्ता स्वीकार करती हैं, जो लगभग सभी हैं।
- दीर्घकालिक चैनल: WebSockets, gRPC streams, server-sent events, संदेश कतार उपभोक्ता।
- multi-tenant सिस्टम, जहाँ एक अकेली छूटी जाँच दूसरे ग्राहक का डेटा उजागर करती है।
- एक ही डेटा तक कई प्रवेश बिंदुओं वाले सिस्टम: वेब, mobile, batch, admin, exports, search।

## कब उपयोग न करें

- जान-बूझकर सार्वजनिक डेटा पर प्रति-पहुँच जाँचें लागू न करें, जैसे प्रकाशित उत्पाद पृष्ठ; इसके बजाय प्रकाशन कदम की मध्यस्थता करें।
- उन objects पर एक तंग loop के अंदर फिर से न जाँचें जिन्हें एक अकेली, परमाणु query ने पहले ही प्राधिकार से छान लिया है, उदाहरण के लिए row-level security policy वाली एक डेटाबेस query। यहाँ डेटाबेस मध्यस्थ है।
- एक edge gateway को complete mediation न मानें। एक [API गेटवे](../api-गेटवे/) या [गेटकीपर](../गेटकीपर/) जो केवल कॉलरों को प्रमाणित करता है उपयोगी है, लेकिन यह अपने पीछे की सर्विसों के लिए object-स्तरीय पहुँच तय नहीं कर सकता।
- जब एक ताज़ा जाँच की लागत अस्वीकार्य हो, तो इसे चुपचाप न छोड़ें। एक सीमित, अमान्य करने योग्य cache उपयोग करें और अधिकतम पुरानापन प्रलेखित करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| निरस्तीकरण तुरंत प्रभावी होते हैं | अधिक policy lookups, अधिक latency, policy store पर अधिक भार |
| insecure direct object references और पिछले-दरवाज़े पथ बंद करता है | डेटा तक हर पथ पर अनुशासन चाहिए |
| एक मध्यस्थ बिखरी जाँचों से audit में आसान है | मध्यस्थ उपलब्धता के लिए महत्वपूर्ण infrastructure बन जाता है |
| upstream धारणाओं पर निर्भरता घटाता है | caches पुरानापन फिर से लाते हैं और सावधान अमान्यकरण चाहते हैं |
| पहुँच निर्णयों को एक जगह log करने योग्य बनाता है | दीर्घकालिक चैनलों को निरस्तीकरण पर प्रतिक्रिया के लिए अतिरिक्त मशीनरी चाहिए |

केंद्रीय तनाव ताज़गी और लागत के बीच है। एक जाँच जो हर पहुँच पर policy store से परामर्श करती है हमेशा सही और कभी-कभी बहुत धीमी है; एक cached या याद किया निर्णय तेज़ और कभी-कभी ग़लत है। इसे सस्ते हिस्से को ताज़ा और महँगे हिस्से को cache योग्य बनाकर हल करें, जैसा उदाहरण एक version संख्या के साथ करता है, एक छोटे time-to-live से पुरानेपन को सीमित करके, और निरस्तीकरणों को उन मध्यस्थों तक धकेलकर जो मायने रखते हैं। स्पष्ट रूप से और प्रति संसाधन तय करें कि आप कितने सेकंड के पुराने प्राधिकार के साथ जी सकते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **object जाँचें, केवल route नहीं।** “क्या एक editor इस endpoint को बुला सकता है?” आधा निर्णय है। “क्या यह उपयोगकर्ता इस दस्तावेज़ को संपादित कर सकता है?” पूरा है।
- **केंद्रीकृत करें, फिर दरकिनार करना कठिन बनाएँ।** पहुँच को एक repository या सर्विस में रखें जो credentials की स्वामी हो। code review सौ कॉल स्थलों को ईमानदार रखने का एक विश्वसनीय तरीक़ा नहीं।
- **जब कर सकें डेटाबेस को मध्यस्थ के रूप में उपयोग करें।** row-level security policies डेटाबेस से हर query को वर्तमान tenant के विरुद्ध जँचवाती हैं, जो उस पथ के लिए complete mediation है।
- **file-system और संसाधन races का ध्यान रखें।** एक path जाँचने और फिर उसे खोलने के बजाय, file खोलें और फिर खुले handle को जाँचें।
- **छोटे tokens और निरस्तीकरण।** मिनटों के जीवनकाल वाले access tokens पुरानेपन को सीमित करते हैं, और token introspection या निरस्तीकरण सूचियाँ अंतराल को कवर करती हैं।
- **सिद्धांत को उसके तंत्रों से अलग करें।** एक [पॉलिसी एन्फ़ोर्समेंट पॉइंट](../पॉलिसी-एन्फ़ोर्समेंट-पॉइंट/), एक [इंटरसेप्टर](../इंटरसेप्टर/), या एक [गेटकीपर](../गेटकीपर/) वह जगह है जहाँ आप मध्यस्थता लागू करते हैं। Complete mediation वह आवश्यकता है कि ऐसी एक जाँच हर पहुँच को कवर करे।
- **निर्णय log करें।** एक अकेला मध्यस्थ यह दर्ज करने की आदर्श जगह है कि किसने क्या पहुँचा, जो एक [ऑडिट ट्रेल](../ऑडिट-ट्रेल/) को खिलाता है।

## ज्ञात उपयोग

- ऑपरेटिंग सिस्टम kernels open पर अनुमति जाँचों के ज़रिए file पहुँच की मध्यस्थता करते हैं, और कई सुरक्षा modules (SELinux और AppArmor जैसे Linux Security Modules) हर सुरक्षा-प्रासंगिक operation में hook करते हैं।
- पोस्टग्रेएसक्यूएल row-level security एक table पर हर query पर policies लागू करती है, उनमें भी जो उस कोड से हैं जो एक `WHERE` clause भूल गया।
- गूगल का BeyondCorp और NIST SP 800-207 में वर्णित zero trust मॉडल एक network स्थान पर भरोसा करने के बजाय प्रति अनुरोध पहुँच का मूल्यांकन करते हैं।
- ओऑथ 2.0 deployments अल्पकालिक access tokens को token introspection के साथ जोड़ते हैं यह सीमित करने के लिए कि एक रद्द अनुदान कितनी देर उपयोग योग्य रहता है।

## संबंधित पैटर्न

- [पॉलिसी एन्फ़ोर्समेंट पॉइंट](../पॉलिसी-एन्फ़ोर्समेंट-पॉइंट/): वह घटक जो जाँच करता है; complete mediation कहता है कि यह हर पथ पर होना चाहिए।
- [फ़ेल-सेफ़ डिफ़ॉल्ट](../फ़ेल-सेफ़-डिफ़ॉल्ट/): मध्यस्थ क्या करता है जब वह तय नहीं कर सकता।
- [न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/): मध्यस्थ द्वारा मूल्यांकित अनुदानों को छोटा रखता है।
- [ज़ीरो ट्रस्ट आर्किटेक्चर](../ज़ीरो-ट्रस्ट-आर्किटेक्चर/): बिना भरोसेमंद आंतरिक भाग के, network पहुँच पर complete mediation लागू करता है।
- [डिफ़ेंस इन डेप्थ](../डिफ़ेंस-इन-डेप्थ/): कई परतों पर स्वतंत्र मध्यस्थ जोड़ता है।
- [गेटकीपर](../गेटकीपर/) और [इंटरसेप्टर](../इंटरसेप्टर/): एक सर्विस के सामने जाँच रखने के सामान्य तंत्र।
- [तंत्र की मितव्ययिता](../तंत्र-की-मितव्ययिता/): मध्यस्थ को सत्यापित करने के लिए पर्याप्त छोटा रखता है, जैसा reference monitor अवधारणा माँगती है।

## संदर्भ और आगे पढ़ने के लिए

- Jerome H. Saltzer और Michael D. Schroeder, “The Protection of Information in Computer Systems”, *Proceedings of the IEEE*, 63(9), 1975। <https://doi.org/10.1109/PROC.1975.9939>
- James P. Anderson, *Computer Security Technology Planning Study*, ESD-TR-73-51, U.S. Air Force Electronic Systems Division, 1972।
- Scott Rose, Oliver Borchert, Stu Mitchell, और Sean Connelly, *Zero Trust Architecture*, NIST Special Publication 800-207, National Institute of Standards and Technology, 2020। <https://doi.org/10.6028/NIST.SP.800-207>
- OWASP, “A01:2021 Broken Access Control”, OWASP Top 10। <https://owasp.org/Top10/A01_2021-Broken_Access_Control/>
- OWASP, “Authorization Cheat Sheet”, OWASP Cheat Sheet Series। <https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html>
- MITRE, “CWE-638: Not Using Complete Mediation”। <https://cwe.mitre.org/data/definitions/638.html>
- MITRE, “CWE-367: Time-of-check Time-of-use (TOCTOU) Race Condition”। <https://cwe.mitre.org/data/definitions/367.html>
- Ross Anderson, *Security Engineering: A Guide to Building Dependable Distributed Systems*, तीसरा संस्करण, Wiley, 2020। <https://www.cl.cam.ac.uk/~rja14/book.html>
- Wikipedia, “Reference monitor”। <https://en.wikipedia.org/wiki/Reference_monitor>
