---
title: डिफ़ेंस इन डेप्थ
slug: डिफ़ेंस-इन-डेप्थ
category: security
kind: pattern
summary: एक संपत्ति को नियंत्रणों की कई स्वतंत्र परतों से सुरक्षित करें ताकि किसी एक परत की विफलता उसे उजागर न करे।
aliases:
  - गहराई में रक्षा
  - डिफ़ेंस इन डेप्थ
  - परतदार सुरक्षा
  - Defense in Depth
  - Layered Security
  - Layered Defense
tags:
  - security
  - architecture
  - risk-management
  - access-control
related:
  - न्यूनतम-विशेषाधिकार-का-सिद्धांत
  - ज़ीरो-ट्रस्ट-आर्किटेक्चर
  - पूर्ण-मध्यस्थता
  - इनपुट-वैलिडेशन
  - सैंडबॉक्स
  - ऑडिट-ट्रेल
  - बल्कहेड
  - तंत्र-की-मितव्ययिता
---
# डिफ़ेंस इन डेप्थ

## सारांश

Defense in depth एक attacker और एक संपत्ति के बीच कई स्वतंत्र सुरक्षा नियंत्रण रखता है, ताकि एक अकेला bug, misconfiguration, या चुराया credential सीधे एक breach की ओर न ले जाए। हर परत मानती है कि उसके सामने वाली परतें पहले ही विफल हो चुकी हो सकती हैं। लक्ष्य “एक ग़लती और हम breached हैं” को “कई असंबंधित ग़लतियाँ, एक ही समय पर, किसी के ध्यान देने से पहले” में बदलना है।

## अन्य नाम

परतदार सुरक्षा (Layered Security), परतदार रक्षा (Layered Defense)। सुरक्षा engineering उसी विचार का वर्णन [Swiss cheese model](https://en.wikipedia.org/wiki/Swiss_cheese_model) से करती है: हर टुकड़े में छेद हैं, और एक दुर्घटना केवल तब होती है जब छेद एक पंक्ति में आ जाते हैं।

## उद्देश्य

एक संपत्ति की सुरक्षा को किसी एक नियंत्रण की सटीकता से स्वतंत्र बनाएँ, और जब एक नियंत्रण विफल हो तो पता लगाने और प्रतिक्रिया देने के लिए समय ख़रीदें।

## समस्या

एक law firm के लिए एक दस्तावेज़ सर्विस की कल्पना करें। clients एक वेब front end के ज़रिए log in करते हैं, जो एक आंतरिक API बुलाता है, जो object storage से files और एक डेटाबेस से metadata पढ़ती है। टीम ने अपना सारा सुरक्षा प्रयास एक जगह लगाया: API gateway एक session token जाँचता है, और gateway के पीछे सब कुछ हर प्राप्त अनुरोध पर भरोसा करता है।

फिर एक वर्ष में तीन साधारण चीज़ें होती हैं। एक developer एक debug route जोड़ता है जिसे एक ग़लत कॉन्फ़िगर ingress नियम सीधे उजागर करता है, gateway को छोड़ते हुए। एक thumbnail renderer में एक [server-side request forgery](https://en.wikipedia.org/wiki/Server-side_request_forgery) bug एक attacker को आंतरिक API को स्वयं को बुलवाने देता है। और API का डेटाबेस उपयोगकर्ता, वर्षों पहले “अस्थायी रूप से” बनाया, हर client की पंक्तियाँ पढ़ सकता है।

इनमें से कोई भी विचित्र नहीं। जो उन्हें विनाशकारी बनाता है वह यह है कि gateway एकमात्र नियंत्रण था। एक बार कुछ इसके पार निकल गया, तो किसी और ने नहीं पूछा कि क्या कॉलर को इस client के दस्तावेज़ देखने चाहिए। डिज़ाइन में एक [single point of failure](https://en.wikipedia.org/wiki/Single_point_of_failure) था, और सुरक्षा के single points of failure चुपचाप विफल होते हैं: कोई alarm नहीं बजता जब एक attacker आपकी बनाई एक दीवार के इर्द-गिर्द चल देता है।

## संदर्भ और प्रभावी कारक

- **हर नियंत्रण में bugs हैं।** प्रमाणीकरण libraries में कमज़ोरियाँ हैं, firewall नियम भटकते हैं, और code reviews चीज़ें चूकते हैं। आप किसी एक परत को पूर्ण नहीं बना सकते।
- **attackers कमज़ोरियों को chain करते हैं।** वास्तविक breaches शायद ही कभी एक दोष का शोषण करते हैं। वे एक छोटे bug को एक अनुमतिपूर्ण role और एक अनुपस्थित alert के साथ जोड़ते हैं।
- **परतें पैसा और latency लेती हैं।** हर जाँच बनाए रखने के लिए कोड, थोड़ी latency, और एक और चीज़ जोड़ती है जो एक वैध उपयोगकर्ता को अस्वीकार कर सकती है।
- **सहसंबद्ध परतें नक़ली गहराई हैं।** तीन जाँचें जो सभी एक ही buggy फ़ंक्शन को बुलाती हैं, या सभी एक ही header पर भरोसा करती हैं, साथ विफल होती हैं।
- **पता लगाना रोकथाम जितना ही मायने रखता है।** एक घंटे में मिला एक breach एक वर्ष में मिले से कहीं सस्ता है।
- **लोग सिस्टम चलाते हैं।** उपयोग में दर्दनाक परतें निष्क्रिय, दरकिनार, या व्यापक अपवाद दी जाती हैं।

## समाधान

सुरक्षा योग्य संपत्ति की पहचान करें, फिर उस तक हर पथ पर अलग बिंदुओं पर अलग प्रकार के नियंत्रण व्यवस्थित करें, ताकि एक attacker को उनमें से कई को हराना पड़े, और ताकि एक को हराने पर ध्यान दिए जाने की संभावना हो।

परतें तीन व्यापक परिवारों में आती हैं:

- **निवारक नियंत्रण** एक क्रिया रोकते हैं: network segmentation, प्रमाणीकरण, प्राधिकरण जाँचें, [इनपुट वैलिडेशन](../इनपुट-वैलिडेशन/), डेटाबेस अनुमतियाँ, विश्राम में encryption।
- **पता लगाने वाले नियंत्रण** एक क्रिया पर ध्यान देते हैं: एक [ऑडिट ट्रेल](../ऑडिट-ट्रेल/), विसंगति alerts, अखंडता निगरानी।
- **प्रतिक्रियात्मक नियंत्रण** कुछ पता चलने पर नुक़सान सीमित करते हैं: credential निरस्तीकरण, स्वचालित अलगाव, backups, दर सीमाएँ जो थोक exfiltration को धीमा करती हैं।

प्रतिभागी हैं:

- **संपत्ति**: सुरक्षित किया जा रहा डेटा या क्षमता, जैसे client दस्तावेज़।
- **परतें**: संपत्ति तक पथ पर स्वतंत्र नियंत्रण, हर एक एक अलग तंत्र द्वारा लागू और आदर्श रूप से एक अलग घटक के स्वामित्व में।
- **भरोसा सीमाएँ**: बिंदु जहाँ डेटा या अनुरोध कम भरोसेमंद से अधिक भरोसेमंद कोड में पार करते हैं। हर सीमा एक परत के लिए एक स्वाभाविक जगह है।
- **निगरानी**: पता लगाने वाली परत जो एक विफल नियंत्रण को एक घटना में बदलती है जिस पर कोई कार्य कर सके।

सबसे महत्वपूर्ण अकेला नियम स्वतंत्रता है। दो परतें वास्तविक गहराई तभी जोड़ती हैं जब एक को तोड़ने वाली विफलता दूसरी को तोड़ने की संभावना न रखे। एक gateway token जाँच और एक डेटाबेस row-level policy स्वतंत्र हैं: एक HTTP middleware है, दूसरी डेटाबेस engine द्वारा लागू। दो middleware फ़ंक्शन जो दोनों `req.user` पढ़ते हैं नहीं हैं।

## संरचना

```mermaid
flowchart LR
    Client --> Edge["Edge: TLS, WAF, rate limit"]
    Edge --> Gateway["Gateway: authenticate token"]
    Gateway --> Service["Service: validate input, authorize per object"]
    Service --> DB[("Database: row-level security, least-privilege role")]
    Service --> Store[("Object store: scoped, short-lived URLs")]
    Service -.-> Audit["Audit log and alerts"]
    DB -.-> Audit
```

एक अनुरोध डेटा तक अपने रास्ते में कई भरोसा सीमाएँ पार करता है। edge विकृत और अपमानजनक traffic को छानता है। gateway स्थापित करता है कि कॉलर कौन है। सर्विस जाँचती है कि यह कॉलर इस विशिष्ट object पर कार्य कर सकता है, सत्यापित इनपुट का उपयोग करते हुए। डेटाबेस tenant से जुड़ी अपनी policy लागू करता है, ताकि एक सर्विस bug भी जो एक `WHERE` clause भूल जाता है कुछ ऐसा न लौटाए जो उसे नहीं लौटाना चाहिए। हर परत audit log में लिखती है, ताकि एक अनुरोध जो एक परत से फिसलता है और अगली द्वारा रोका जाता है एक निशान छोड़े।

## उदाहरण

यह TypeScript सर्विस एक client उपयोगकर्ता को एक दस्तावेज़ लौटाती है। यह हर परत को अलग और जान-बूझकर अतिरिक्त रखती है: सर्विस अनुरोध को प्राधिकृत करती है, और डेटाबेस स्वतंत्र रूप से PostgreSQL row-level security के ज़रिए tenant अलगाव लागू करता है।

```typescript
import { createHash, timingSafeEqual } from "node:crypto";

interface Principal { userId: string; tenantId: string; roles: readonly string[] }
interface DocumentRow { id: string; tenantId: string; ownerId: string; title: string; storageKey: string }

class AccessDenied extends Error {
  constructor(public readonly layer: string, reason: string) {
    super(`${layer}: ${reason}`);
    this.name = "AccessDenied";
  }
}

interface Db {
  // Runs fn in a transaction with a session variable that RLS policies read.
  withTenant<T>(tenantId: string, fn: (q: Query) => Promise<T>): Promise<T>;
}
type Query = <R>(sql: string, params: unknown[]) => Promise<R[]>;

interface Audit { record(event: Record<string, unknown>): void }
interface SignedUrls { forObject(key: string, ttlSeconds: number): Promise<string> }
interface TokenVerifier { verify(token: string): Promise<Principal | null> }

const DOCUMENT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export class DocumentService {
  constructor(
    private readonly tokens: TokenVerifier,
    private readonly db: Db,
    private readonly urls: SignedUrls,
    private readonly audit: Audit,
  ) {}

  async download(bearer: string | undefined, documentId: string): Promise<string> {
    // Layer 1: authentication. Never trust identity headers set upstream.
    const principal = bearer ? await this.tokens.verify(bearer) : null;
    if (!principal) throw this.deny("authn", "missing or invalid token", { documentId });

    // Layer 2: input validation before the value reaches SQL or storage.
    if (!DOCUMENT_ID.test(documentId)) {
      throw this.deny("validation", "malformed document id", { documentId, userId: principal.userId });
    }

    // Layer 3: database-enforced tenant isolation (RLS) plus a parameterized query.
    const doc = await this.db.withTenant(principal.tenantId, async (query) => {
      const rows = await query<DocumentRow>(
        "SELECT id, tenant_id AS \"tenantId\", owner_id AS \"ownerId\", title, storage_key AS \"storageKey\" FROM documents WHERE id = $1",
        [documentId],
      );
      return rows[0];
    });
    if (!doc) throw this.deny("lookup", "not found or not visible", { documentId, userId: principal.userId });

    // Layer 4: application authorization, checked even though RLS already filtered.
    const sameTenant = constantTimeEqual(doc.tenantId, principal.tenantId);
    const allowed = sameTenant && (doc.ownerId === principal.userId || principal.roles.includes("case-admin"));
    if (!allowed) {
      // Reaching here means a lower layer let something through: alert, not just log.
      throw this.deny("authz", "object-level check failed", { documentId, userId: principal.userId, alert: true });
    }

    // Layer 5: hand out a short-lived, single-object URL instead of broad storage credentials.
    const url = await this.urls.forObject(doc.storageKey, 60);
    this.audit.record({ event: "document.download", documentId, userId: principal.userId, tenantId: principal.tenantId });
    return url;
  }

  private deny(layer: string, reason: string, context: Record<string, unknown>): AccessDenied {
    this.audit.record({ event: "access.denied", layer, reason, ...context });
    return new AccessDenied(layer, reason);
  }
}

function constantTimeEqual(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}
```

डेटाबेस परत SQL में रहती है, सर्विस कोड के बजाय एक migration के स्वामित्व में:

```typescript
export const enableDocumentRls = `
  ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
  ALTER TABLE documents FORCE ROW LEVEL SECURITY;
  CREATE POLICY tenant_isolation ON documents
    USING (tenant_id = current_setting('app.tenant_id')::uuid);
  -- The service role can read documents but cannot change policies or see other tables.
  GRANT SELECT ON documents TO document_reader;
`;
```

एक test फिर सिद्ध करता है कि परतें स्वतंत्र हैं, जान-बूझकर एक को तोड़कर और जाँचकर कि दूसरी अभी भी टिकी है:

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

test("a cross-tenant document is refused even if RLS is misconfigured", async () => {
  const leakyDb: Db = {
    // Simulates a broken RLS policy that returns another tenant's row.
    withTenant: async (_tenant, fn) =>
      fn(async () => [{ id: "6f1c2a8e-0000-4000-8000-000000000001", tenantId: "other-firm", ownerId: "u-9", title: "Merger memo", storageKey: "k" }] as never[]),
  };
  const events: Record<string, unknown>[] = [];
  const service = new DocumentService(
    { verify: async () => ({ userId: "u-1", tenantId: "smith-legal", roles: [] }) },
    leakyDb,
    { forObject: async () => "https://storage.example.com/signed" },
    { record: (e) => events.push(e) },
  );

  await assert.rejects(service.download("token", "6f1c2a8e-0000-4000-8000-000000000001"), /authz/);
  assert.ok(events.some((e) => e.layer === "authz" && e.alert === true));
});
```

ध्यान दें कि परत 4 में application जाँच एक स्वस्थ सिस्टम में कभी नहीं चलनी चाहिए, क्योंकि row-level security पहले ही पंक्तियों को छान चुकी है। वह अतिरिक्तता ही मुद्दा है। जब यह चलती है, तो यह आपको बताती है कि एक निचली परत टूटी है, इसलिए इनकार एक alert के रूप में उठाया जाता है।

## कब उपयोग करें

- संपत्ति इतनी मूल्यवान है कि एक bug इसे उजागर करने के लिए पर्याप्त नहीं होना चाहिए: व्यक्तिगत डेटा, धन संचलन, credentials, स्वास्थ्य रिकॉर्ड।
- सिस्टम बड़ा या दीर्घजीवी है, इसलिए configuration भटकाव और आपके मुख्य नियंत्रण के इर्द-गिर्द नए कोड पथ संभावित हैं।
- कई टीमें डेटा तक पथ के अलग हिस्सों की स्वामी हैं, और आप उनमें से हर एक के हर बदलाव को सत्यापित नहीं कर सकते।
- आपको एक अनुपालन ढाँचा (NIST SP 800-53, ISO/IEC 27001, PCI DSS) पूरा करना है जो परतदार और पता लगाने वाले नियंत्रणों की अपेक्षा करता है।
- आप अविश्वसनीय कोड या सामग्री चलाते हैं, जैसे plugins, अपलोड की files, या उपयोगकर्ता-प्रदत्त templates।

## कब उपयोग न करें

- एक ज्ञात कमज़ोर परत को ठीक करना छोड़ने के बहाने के रूप में। एक अच्छे ताले के पीछे एक टूटा ताला अभी भी एक टूटा ताला है, और attackers वह पथ खोजते हैं जिस पर आपने माना कि कोई नहीं जाएगा।
- जब अतिरिक्त परतें उन्हीं अंधे स्थानों वाली उसी जाँच की प्रतियाँ हों। वह गहराई जोड़े बिना लागत जोड़ता है।
- कम-मूल्य, आंतरिक tooling के लिए जहाँ एक breach की लागत कई नियंत्रणों के घर्षण से कम है। एक समझदार आधार रेखा रखें और रुकें।
- जब परतें सिस्टम को इतना जटिल बना दें कि कोई समग्र policy न समझे। [तंत्र की मितव्ययिता](../तंत्र-की-मितव्ययिता/) का अनुसरण करते हुए, कम, स्वतंत्र, अच्छी तरह समझे नियंत्रण पसंद करें।
- अपने ख़तरों को जानने के विकल्प के रूप में। एक threat model के बिना परतें प्रयास बिखेरती हैं; [थ्रेट मॉडलिंग](../थ्रेट-मॉडलिंग/) देखें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कोई अकेला bug या misconfiguration संपत्ति को उजागर नहीं करता | बनाने, कॉन्फ़िगर करने, और सुसंगत रखने के लिए अधिक नियंत्रण |
| attackers को धीमा करता है और उनका पता लगाने के अवसर बनाता है | हर परत latency और वैध उपयोगकर्ताओं को अस्वीकार करने का एक और तरीक़ा जोड़ती है |
| अतिरिक्त जाँचें प्रकट करती हैं जब एक निचली परत टूटी हो | साथ विफल होने वाली सहसंबद्ध “परतें” बनाना आसान |
| नियामक और auditors जोखिम का मूल्यांकन कैसे करते हैं उसमें फिट होता है | आत्मसंतोष पैदा कर सकता है (“एक और परत इसे पकड़ लेगी”) |
| एक घटक के समझौता होने पर विस्फोट त्रिज्या सीमित करता है | एक इनकार को debug करने का मतलब कई जगह जाँचना है |

केंद्रीय तनाव स्वतंत्रता और सरलता के बीच है। परतें केवल तब मदद करती हैं जब वे अलग कारणों से विफल हों, जो आपको अलग घटकों के स्वामित्व वाले अलग तंत्रों की ओर धकेलता है। लेकिन हर नया तंत्र आपके समझने के लिए और है, और एक gateway, एक सर्विस, एक डेटाबेस, और एक storage bucket में बँटी एक पहुँच policy एक जगह की एक से तर्क करने में कठिन है। इसे वास्तविक भरोसा सीमाओं पर कम संख्या में परतें चुनकर, हर एक को सरल बनाकर, और उन्हें स्वतंत्र रूप से परखकर हल करें, जैसा उदाहरण का “रिसता डेटाबेस” test करता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **पथ बनाएँ, केवल सामने का दरवाज़ा नहीं।** संपत्ति तक हर मार्ग सूचीबद्ध करें: admin consoles, batch jobs, backups, analytics exports, support उपकरण। Defense in depth सबसे अधिक उस पथ पर विफल होता है जिसे किसी ने नहीं बनाया।
- **तंत्र में विविधता लाएँ।** application जाँचों को डेटाबेस policies के साथ, network segmentation को परस्पर प्रमाणीकरण के साथ, और code review को runtime निगरानी के साथ जोड़ें।
- **एक निचली-परत पकड़ को एक घटना मानें।** अगर application जाँच कुछ ऐसा अस्वीकार करती है जिसे row-level security को पहले ही छिपा देना चाहिए था, तो कुछ टूटा है। उस पर alert करें।
- **हर परत पर बंद विफल हों।** एक परत जो त्रुटि देती है उसे अस्वीकार करना चाहिए, जैसा [फ़ेल-सेफ़ डिफ़ॉल्ट](../फ़ेल-सेफ़-डिफ़ॉल्ट/) में वर्णित है, अन्यथा एक attacker इसे throw करवाकर निष्क्रिय कर सकता है।
- **least privilege के साथ जोड़ें।** हर घटक को केवल वे credentials रखने चाहिए जो उसकी परत को चाहिए, जैसा [न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/) में, ताकि एक समझौता किया घटक अपने पीछे की परतें न हटा सके।
- **इसे zero trust से भ्रमित न करें।** [ज़ीरो ट्रस्ट आर्किटेक्चर](../ज़ीरो-ट्रस्ट-आर्किटेक्चर/) networks पर परतदार सोच का एक विशिष्ट अनुप्रयोग है: यह एक भरोसेमंद आंतरिक network का विचार हटाता है और हर अनुरोध को प्रमाणित करता है। Defense in depth व्यापक सिद्धांत है और पता लगाने वाले और प्रतिक्रियात्मक नियंत्रणों को भी कवर करता है।
- **परतें हटाकर परखें।** tests या game days में, एक नियंत्रण निष्क्रिय करें और जाँचें कि दूसरा हमले को पकड़ता है।

## ज्ञात उपयोग

- पोस्टग्रेएसक्यूएल row-level security को आमतौर पर application-स्तरीय प्राधिकरण के साथ जोड़ा जाता है ताकि tenant अलगाव application कोड में एक अनुपस्थित filter से बच जाए।
- वेब browsers site isolation, process sandboxes, [Content Security Policy](https://en.wikipedia.org/wiki/Content_Security_Policy), और same-origin जाँचों को जोड़ते हैं, ताकि एक अकेला renderer bug उपयोगकर्ता की दूसरी sites से समझौता न करे।
- क्लाउड providers पहचान policies, network नियंत्रणों, अलग से प्रबंधित keys के साथ encryption, और logging को जोड़ने की सलाह देते हैं, उदाहरण के लिए AWS Identity and Access Management (IAM) सुरक्षा सर्वोत्तम प्रथाओं में।
- एनआईएसटी SP 800-160, systems सुरक्षा engineering पर अमेरिकी मार्गदर्शन, defense in depth को भरोसेमंद सिस्टमों के लिए एक डिज़ाइन सिद्धांत के रूप में नामित करता है।

## संबंधित पैटर्न

- [न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/): सीमित करता है कि हर परत और घटक क्या कर सकता है, ताकि एक समझौता बाक़ी को अनलॉक न करे।
- [ज़ीरो ट्रस्ट आर्किटेक्चर](../ज़ीरो-ट्रस्ट-आर्किटेक्चर/): network भरोसे पर लागू defense in depth, हर hop पर प्रमाणीकरण के साथ।
- [पूर्ण मध्यस्थता](../पूर्ण-मध्यस्थता/): हर परत से हर पहुँच की जाँच करवाता है, केवल पहली के बजाय।
- [इनपुट वैलिडेशन](../इनपुट-वैलिडेशन/): हर भरोसा सीमा पर एक विशिष्ट निवारक परत।
- [सैंडबॉक्स](../सैंडबॉक्स/): एक नियंत्रण परत जो कोड के समझौता होने पर नुक़सान सीमित करती है।
- [ऑडिट ट्रेल](../ऑडिट-ट्रेल/): पता लगाने वाली परत जो आपको बताती है कि एक नियंत्रण विफल हुआ है।
- [बल्कहेड](../बल्कहेड/): लचीलापन समरूप, हमलों के बजाय विफलताओं को अलग करता है।
- [तंत्र की मितव्ययिता](../तंत्र-की-मितव्ययिता/): प्रतिभार जो हर परत को सही करने के लिए पर्याप्त छोटा रखता है।

## संदर्भ और आगे पढ़ने के लिए

- Joint Task Force, *Security and Privacy Controls for Information Systems and Organizations*, NIST Special Publication 800-53, Revision 5, National Institute of Standards and Technology, 2020। <https://doi.org/10.6028/NIST.SP.800-53r5>
- Ron Ross, Mark Winstead, और Michael McEvilley, *Engineering Trustworthy Secure Systems*, NIST Special Publication 800-160 Volume 1, Revision 1, National Institute of Standards and Technology, 2022। <https://doi.org/10.6028/NIST.SP.800-160v1r1>
- Jerome H. Saltzer और Michael D. Schroeder, “The Protection of Information in Computer Systems”, *Proceedings of the IEEE*, 63(9), 1975। <https://doi.org/10.1109/PROC.1975.9939>
- Ross Anderson, *Security Engineering: A Guide to Building Dependable Distributed Systems*, तीसरा संस्करण, Wiley, 2020। <https://www.cl.cam.ac.uk/~rja14/book.html>
- Heather Adkins, Betsy Beyer, Paul Blankinship, Piotr Lewandowski, Ana Oprea, और Adam Stubblefield, *Building Secure and Reliable Systems*, O'Reilly, 2020। <https://google.github.io/building-secure-and-reliable-systems/>
- OWASP, “A01:2021 Broken Access Control”, OWASP Top 10। <https://owasp.org/Top10/A01_2021-Broken_Access_Control/>
- PostgreSQL Global Development Group, “Row Security Policies”, PostgreSQL दस्तावेज़ीकरण। <https://www.postgresql.org/docs/current/ddl-rowsecurity.html>
- Amazon Web Services, “Security best practices in IAM”, AWS Identity and Access Management User Guide। <https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html>
- Wikipedia, “Defense in depth (computing)”। <https://en.wikipedia.org/wiki/Defense_in_depth_(computing)>
