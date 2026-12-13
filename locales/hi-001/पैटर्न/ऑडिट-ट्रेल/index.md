---
title: ऑडिट ट्रेल
slug: ऑडिट-ट्रेल
category: security
kind: pattern
summary: दर्ज करें कि किसने क्या किया, किस संसाधन पर, कब, कहाँ से, और क्यों, एक केवल-जोड़ने वाले, छेड़छाड़-प्रकट log में जो उस डेटा से अलग रखा जाता है जिसका वह वर्णन करता है।
aliases:
  - ऑडिट ट्रेल
  - लेखा-परीक्षा अनुवर्तन
  - ऑडिट लॉग
  - ऑडिट लॉगिंग
  - Audit Trail
  - Audit Log
  - Audit Logging
tags:
  - accountability
  - non-repudiation
  - compliance
  - logging
  - forensics
related:
  - थ्रेट-मॉडलिंग
  - स्ट्रक्चर्ड-लॉगिंग
  - लॉग-एग्रीगेशन
  - इवेंट-सोर्सिंग
  - कोरिलेशन-आइडेंटिफ़ायर
  - विशेषाधिकार-का-पृथक्करण
  - न्यूनतम-विशेषाधिकार-का-सिद्धांत
  - ट्रांज़ैक्शनल-आउटबॉक्स
---
# ऑडिट ट्रेल

## सारांश

एक audit trail सुरक्षा-प्रासंगिक क्रियाओं का एक कालानुक्रमिक, केवल-जोड़ने वाला रिकॉर्ड है: किसने क्या किया, किस संसाधन पर, कब, कहाँ से, किस परिणाम के साथ, और आदर्श रूप से क्यों। यह इसलिए मौजूद है ताकि कोई बाद में फिर से बना सके और सिद्ध कर सके कि क्या हुआ, चाहे वह कोई एक घटना प्रतिक्रियाकर्ता हो, एक auditor हो, या एक शुल्क पर विवाद करने वाला ग्राहक हो। एक अच्छा audit trail उन क्रियाओं के लिए पूर्ण है जिन्हें यह कवर करता है, बिना पता चले बदलना कठिन है, और उन लोगों और सिस्टमों से अलग रखा जाता है जिन पर यह नज़र रखता है।

## अन्य नाम

ऑडिट लॉग (audit log), ऑडिट लॉगिंग (audit logging), गतिविधि लॉग (activity log)। cloud providers अपने संस्करणों के लिए “audit logs” और “activity logs” जैसे नाम उपयोग करते हैं।

## उद्देश्य

क्रियाओं को बाद में आरोपण योग्य और सिद्ध करने योग्य बनाएँ, ताकि आप शामिल लोगों की स्मृति या ईमानदारी पर भरोसा किए बिना दुरुपयोग का पता लगा सकें, घटनाओं की जाँच कर सकें, नियामक दायित्व पूरे कर सकें, और विवाद निपटा सकें।

## समस्या

एक finance टीम देखती है कि एक सप्ताह के refunds सामान्य से 40% अधिक हैं। अधिकांश support console से गए। ledger table हर refund की राशि, ऑर्डर, और एक `updated_at` timestamp दिखाती है, और application logs status codes के साथ `POST /refunds` के HTTP अनुरोध दिखाते हैं। बस इतना ही।

अब finance टीम के प्रश्नों का उत्तर देने की कोशिश करें। किस support agent ने refund 88231 जारी किया? ledger पंक्ति दो बार अपडेट हुई; पिछले मान क्या थे? क्या agent के manager ने बड़े वालों को अनुमोदित किया, या agent ने admin उपकरण में अनुमोदन flag सीधे बदल दिया? क्या application logs 14 दिनों के बाद घुमाकर हटा दिए गए? क्या डेटाबेस पहुँच वाला एक engineer पंक्तियों और logs को संपादित कर सकता था? कोई नहीं कह सकता। application logs debugging के लिए लिखे गए थे, इसलिए वे sampled, असंरचित, शोर से भरे, थोड़े समय के लिए रखे गए, और उन्हीं service accounts द्वारा लिखने योग्य हैं जो ledger लिखते हैं। ledger स्वयं केवल वर्तमान state रखता है।

यह STRIDE में repudiation ख़तरा वास्तविक बना है: किसी ने एक क्रिया की और सिस्टम सिद्ध नहीं कर सकता कि किसने, या सिद्ध नहीं कर सकता कि रिकॉर्ड अपरिवर्तित है। वही अंतराल एक breach जाँच के दौरान (हमलावर ने किन accounts को छुआ?), उन विनियमित उद्योगों में जो पहुँच के records माँगते हैं, और उन ग्राहकों के साथ चोट पहुँचाता है जो कहते हैं “मैंने वह setting कभी नहीं बदली।”

## संदर्भ और प्रभावी कारक

- **जवाबदेही को आरोपण चाहिए।** एक क्रिया केवल तब audit योग्य है जब यह एक प्रमाणित पहचान से बँधी हो, एक सर्विस या एक प्रतिरूपण session के पीछे के मनुष्य सहित।
- **अंदरूनी लोग ख़तरा मॉडल का हिस्सा हैं।** administrators, engineers, और support कर्मचारियों के पास वैध पहुँच है और वे इसका दुरुपयोग कर सकते हैं। रिकॉर्ड को उनके निशान मिटाने के प्रयासों से बचना होगा।
- **पूर्णता और परमाणुता मायने रखती है।** अगर व्यावसायिक बदलाव commit होता है लेकिन उसका audit रिकॉर्ड खो जाता है, तो trail चूक द्वारा झूठ बोलता है।
- **मात्रा और लागत कवरेज से प्रतिस्पर्धा करती हैं।** हर पंक्ति का हर read दर्ज करना महँगा है और संकेत को दफ़न करता है; बहुत कम दर्ज करना वह क्रिया छोड़ देता है जिसकी आपको ज़रूरत थी।
- **audit डेटा स्वयं संवेदनशील है।** इसमें अक्सर व्यक्तिगत डेटा होता है और इसे गोपनीयता क़ानून और प्रतिधारण सीमाओं का सम्मान करना चाहिए, जबकि विलोपन का विरोध भी करना चाहिए।
- **विनियमन आवश्यकताएँ तय करता है।** PCI DSS, HIPAA, SOX, और FDA 21 CFR Part 11 जैसे ढाँचे विशिष्ट क्रियाओं के लिए audit records माँगते हैं और प्रतिधारण अपेक्षाएँ तय करते हैं।
- **debug logs audit logs नहीं हैं।** परिचालन logs engineers के लिए अनुकूलित हैं और अक्सर स्वरूप बदलते हैं; audit records को एक स्थिर schema और एक लंबा जीवन चाहिए।

## समाधान

audit records को अपने schema, write पथ, भंडारण, और पहुँच नियंत्रणों के साथ एक प्रथम-श्रेणी डेटा उत्पाद मानें।

हर **audit रिकॉर्ड** प्रश्नों के एक निश्चित समूह का उत्तर देता है, NIST SP 800-92 और OWASP Logging Cheat Sheet के मार्गदर्शन के अनुरूप:

- **कौन**: प्रमाणित कर्ता (उपयोगकर्ता, सर्विस, या API client), साथ ही किसी भी प्रतिरूपण या प्रत्यायोजित session के पीछे का वास्तविक उपयोगकर्ता।
- **क्या**: क्रिया, `refund.issued` या `role.granted` जैसी एक नियंत्रित शब्दावली से नामित, और उसका परिणाम (सफलता, अस्वीकृत, विफल)।
- **किस पर**: लक्ष्य संसाधन प्रकार और पहचानकर्ता, और बदलावों के लिए, मायने रखने वाले fields के पहले और बाद के मान।
- **कब**: UTC में एक भरोसेमंद, समकालिक timestamp।
- **कहाँ**: स्रोत IP पता, device या client, और वह सर्विस जिसने इसे दर्ज किया।
- **क्यों**: एक कारण, ticket, या अनुमोदन संदर्भ जब क्रिया को इसकी ज़रूरत हो।
- **सहसंबंध**: रिकॉर्ड को परिचालन logs से जोड़ने वाला एक अनुरोध या trace पहचानकर्ता।

**write पथ** audit प्रविष्टि को उस बदलाव के साथ परमाणु रूप से दर्ज करता है जिसका यह वर्णन करती है, या तो उसी डेटाबेस लेनदेन में या एक [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) के ज़रिए, ताकि कोई दूसरे के बिना मौजूद न हो सके। अस्वीकृत प्रयास भी दर्ज होते हैं; वे अक्सर सबसे दिलचस्प प्रविष्टियाँ होते हैं।

**store** केवल-जोड़ने वाला है: कोई अपडेट नहीं, एक स्पष्ट प्रतिधारण प्रक्रिया के अलावा कोई विलोपन नहीं। अखंडता भंडारण नियंत्रणों ([write once, read many](https://en.wikipedia.org/wiki/Write_once_read_many) buckets, object lock, एक अलग account) और cryptography के संयोजन से आती है, आमतौर पर एक [hash chain](https://en.wikipedia.org/wiki/Hash_chain) या [Merkle tree](https://en.wikipedia.org/wiki/Merkle_tree) ताकि कोई भी परिवर्तन या विलोपन सत्यापन तोड़ दे। यह log को छेड़छाड़-प्रकट बनाता है; यह उस किसी के विरुद्ध इसे छेड़छाड़-रोधी नहीं बना सकता जो सब कुछ नियंत्रित करता है, यही कारण है कि आवधिक checkpoints को कहीं और लंगर डालना मायने रखता है।

**पहुँच** [विशेषाधिकार का पृथक्करण](../विशेषाधिकार-का-पृथक्करण/) का अनुसरण करती है: audited क्रियाएँ करने वाले लोग trail को संशोधित या हटा नहीं सकते, और इसे पढ़ना स्वयं audited है।

प्रतिभागी हैं **audited सर्विस** (records उत्सर्जित करती है), **audit writer** (सत्यापित, समृद्ध, श्रृंखलाबद्ध, और संग्रहीत करता है), **audit store**, **सत्यापक** (एक समय-सारणी पर अखंडता जाँचता है), और **उपभोक्ता** (जाँचकर्ता, auditors, एक [security information and event management](https://en.wikipedia.org/wiki/Security_information_and_event_management) (SIEM) सिस्टम, और ग्राहक-सामने गतिविधि इतिहास जैसी उत्पाद सुविधाएँ)।

## संरचना

```mermaid
sequenceDiagram
    participant Agent as Support agent
    participant Svc as Refund service
    participant DB as Ledger DB
    participant AW as Audit writer
    participant Store as Audit store (append-only)
    participant Ver as Verifier
    Agent->>Svc: POST /refunds (reason, approval)
    Svc->>DB: begin transaction
    Svc->>DB: insert refund
    Svc->>AW: record(actor, action, target, before, after)
    AW->>Store: append entry with prevHash and hash
    Svc->>DB: commit
    Ver->>Store: periodically recompute chain
    Ver-->>Ver: alert on mismatch, publish checkpoint
```

refund और उसकी audit प्रविष्टि एक साथ commit होती हैं। writer हर प्रविष्टि को hash द्वारा पिछली से जोड़ता है। एक सत्यापक, अलग credentials के तहत चलते हुए, श्रृंखला की फिर से गणना करता है और नवीनतम head hash को एक अलग सिस्टम पर प्रकाशित करता है, ताकि इतिहास फिर से लिखने के लिए दोनों जगहों से समझौता करना पड़े।

## उदाहरण

यह TypeScript audit writer हर रिकॉर्ड के एक मानक serialization पर एक hash chain उपयोग करता है। यह कॉलर के डेटाबेस लेनदेन के अंदर चलता है ताकि रिकॉर्ड और व्यावसायिक बदलाव परमाणु हों।

```typescript
import { createHash, randomUUID } from "node:crypto";

export type AuditOutcome = "success" | "denied" | "failed";

export interface AuditActor {
  type: "user" | "service" | "api-client";
  id: string;
  onBehalfOf?: string; // the user being impersonated or represented; id stays the real actor
}

export interface AuditInput {
  actor: AuditActor;
  action: string;           // controlled vocabulary, for example "refund.issued"
  target: { type: string; id: string };
  outcome: AuditOutcome;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  reason?: string;
  sourceIp?: string;
  correlationId: string;
}

export interface AuditEntry extends AuditInput {
  id: string;
  sequence: number;
  occurredAt: string; // ISO 8601, UTC
  prevHash: string;
  hash: string;
}

// The store exposes append and read only; there is no update or delete.
export interface AuditStore {
  lastEntry(): Promise<AuditEntry | undefined>;
  append(entry: AuditEntry): Promise<void>;
  readRange(fromSequence: number, toSequence: number): Promise<AuditEntry[]>;
}

const GENESIS = "0".repeat(64);

// Stable key order so the same record always hashes the same way.
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

function hashEntry(entry: Omit<AuditEntry, "hash">): string {
  return createHash("sha256").update(canonical(entry)).digest("hex");
}

export class AuditWriter {
  constructor(private readonly store: AuditStore, private readonly now: () => Date = () => new Date()) {}

  // Call with a store bound to the caller's transaction; concurrent writers
  // must be serialized (for example with a row lock on the chain head).
  async record(input: AuditInput): Promise<AuditEntry> {
    const previous = await this.store.lastEntry();
    const unsigned: Omit<AuditEntry, "hash"> = {
      ...input,
      id: randomUUID(),
      sequence: (previous?.sequence ?? 0) + 1,
      occurredAt: this.now().toISOString(),
      prevHash: previous?.hash ?? GENESIS,
    };
    const entry: AuditEntry = { ...unsigned, hash: hashEntry(unsigned) };
    await this.store.append(entry);
    return entry;
  }
}

export interface VerificationResult {
  ok: boolean;
  checked: number;
  brokenAt?: number;
  headHash?: string;
}

export async function verifyChain(store: AuditStore, from: number, to: number, expectedPrevHash = GENESIS): Promise<VerificationResult> {
  const entries = await store.readRange(from, to);
  let prevHash = expectedPrevHash;
  let expectedSequence = from;
  for (const entry of entries) {
    const { hash, ...unsigned } = entry;
    const gap = entry.sequence !== expectedSequence;
    if (gap || entry.prevHash !== prevHash || hashEntry(unsigned) !== hash) {
      return { ok: false, checked: entry.sequence - from, brokenAt: entry.sequence };
    }
    prevHash = hash;
    expectedSequence++;
  }
  return { ok: true, checked: entries.length, headHash: prevHash };
}
```

यहाँ यह refund प्रवाह में है। refund और उसकी audit प्रविष्टि एक लेनदेन साझा करते हैं, एक अस्वीकृत प्रयास भी दर्ज होता है, और एक रात्रिकालीन job श्रृंखला सत्यापित करता है और head hash कहीं और प्रकाशित करता है।

```typescript
interface Session { userId: string; impersonatedBy?: string; ip: string; requestId: string; roles: string[] }
interface Tx { refunds: RefundRepository; audit: AuditStore }
interface RefundRepository {
  findOrder(orderId: string): Promise<{ id: string; totalCents: number; refundedCents: number } | undefined>;
  insertRefund(refund: { orderId: string; amountCents: number; issuedBy: string; reason: string }): Promise<string>;
}
declare function withTransaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;

export async function issueRefund(session: Session, orderId: string, amountCents: number, reason: string): Promise<string> {
  return withTransaction(async (tx) => {
    const audit = new AuditWriter(tx.audit);
    const actor: AuditActor = session.impersonatedBy
      ? { type: "user", id: session.impersonatedBy, onBehalfOf: session.userId }
      : { type: "user", id: session.userId };
    const base = { actor, target: { type: "order", id: orderId }, sourceIp: session.ip, correlationId: session.requestId, reason };

    const order = await tx.refunds.findOrder(orderId);
    if (!order) throw new Error(`Order ${orderId} not found`);

    const limit = session.roles.includes("refund-approver") ? Infinity : 50_000;
    if (amountCents > limit || order.refundedCents + amountCents > order.totalCents) {
      await audit.record({ ...base, action: "refund.issued", outcome: "denied", after: { amountCents } });
      return "denied";
    }

    const refundId = await tx.refunds.insertRefund({ orderId, amountCents, issuedBy: session.userId, reason });
    await audit.record({
      ...base,
      action: "refund.issued",
      outcome: "success",
      before: { refundedCents: order.refundedCents },
      after: { refundedCents: order.refundedCents + amountCents, refundId },
    });
    return refundId;
  });
}

// Nightly job, run with read-only credentials to the audit store.
declare const readOnlyAuditStore: AuditStore;
declare function publishCheckpoint(sequence: number, headHash: string): Promise<void>;
declare function alertSecurityTeam(message: string): Promise<void>;

export async function nightlyVerification(lastVerified: { sequence: number; hash: string }, head: number): Promise<void> {
  const result = await verifyChain(readOnlyAuditStore, lastVerified.sequence + 1, head, lastVerified.hash);
  if (!result.ok) {
    await alertSecurityTeam(`Audit chain broken at sequence ${result.brokenAt}`);
    return;
  }
  if (result.headHash) await publishCheckpoint(head, result.headHash);
}
```

एक अस्वीकृत प्रयास throw करने के बजाय सामान्य रूप से लौटता है, ताकि उसकी audit प्रविष्टि commit हो। अगर कोड throw करता, तो लेनदेन rollback होता और प्रयास का साक्ष्य साथ ले जाता, एक सूक्ष्म और आम bug।

## कब उपयोग करें

- क्रियाएँ पैसा स्थानांतरित करती हैं, अनुमतियाँ बदलती हैं, या व्यक्तिगत, स्वास्थ्य, या वित्तीय डेटा उजागर करती हैं।
- विशेषाधिकार प्राप्त उपयोगकर्ता (administrators, support agents, on-call engineers) दूसरे लोगों के डेटा पर कार्य कर सकते हैं, प्रतिरूपण के ज़रिए सहित।
- आपका ख़तरा मॉडल repudiation ख़तरों को सूचीबद्ध करता है, या अंदरूनी दुरुपयोग एक विश्वसनीय जोखिम है।
- विनियमन या अनुबंध पहुँच और बदलाव के records माँगते हैं (उदाहरण के लिए PCI DSS, HIPAA, SOX, या SOC 2 audits)।
- ग्राहकों को एक भरोसेमंद इतिहास चाहिए, जैसे एक SaaS admin panel में एक संगठन गतिविधि log।
- आपको एक breach का दायरा तय करने के लिए फ़ोरेंसिक साक्ष्य चाहिए: एक हमलावर ने कौन से accounts और records छुए।

## कब उपयोग न करें

- परिचालन logging, metrics, या tracing के प्रतिस्थापन के रूप में। debugging [स्ट्रक्चर्ड लॉगिंग](../स्ट्रक्चर्ड-लॉगिंग/) और traces में होता है; audit trail में stack traces डालना इसके संकेत को बर्बाद करता है।
- हर कम-संवेदनशीलता record का हर read दर्ज करने के लिए। जो मायने रखता है उसका audit करें; व्यापक capture जवाबदेही जोड़े बिना लागत और गोपनीयता देनदारी बनाता है।
- जब आप चाहते हैं कि इतिहास state के लिए सत्य का स्रोत हो। वह [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/) है; एक audit trail state को बदलने के बजाय उसके साथ क्रियाएँ दर्ज करता है।
- पहले और बाद के मानों में secrets, passwords, पूरे card numbers, या tokens संग्रहीत करने के लिए। उन्हें mask करें या छोड़ दें।
- जब डेटा की समीक्षा, उस पर alert, या उसे रखने की कोई योजना नहीं है। एक audit trail जिसे कोई नहीं पढ़ता ज़्यादातर एक checkbox संतुष्ट करता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| क्रियाओं को आरोपण योग्य और विवादों को निपटाने योग्य बनाता है | हर audited क्रिया में एक write जोड़ता है, अक्सर लेनदेन के अंदर |
| अंदरूनी दुरुपयोग का पता लगाता है और घटना प्रतिक्रिया का समर्थन करता है | छेड़छाड़ साक्ष्य को सिस्टम के बाहर key या checkpoint प्रबंधन चाहिए |
| नियामक और संविदात्मक रिकॉर्ड-रखने के कर्तव्य पूरे करता है | संवेदनशील डेटा संग्रहीत करता है जिसे स्वयं सुरक्षित और अंततः हटाया जाना चाहिए |
| केवल मौजूद होकर दुरुपयोग को हतोत्साहित करता है | एक अकेली hash chain writes को क्रमबद्ध करती है और एक अड़चन बन सकती है |
| ग्राहक-सामने गतिविधि इतिहास सक्षम करता है | एक बार auditors स्वरूप पर निर्भर हो जाएँ तो schema बदलाव कठिन हैं |

केंद्रीय तनाव साक्ष्य शक्ति और व्यावहारिकता के बीच है। सबसे मज़बूत audit trail समकालिक, पूर्ण, cryptographically श्रृंखलाबद्ध, बाहरी रूप से लंगर डाला, और वर्षों तक रखा जाता है; यह चलाने में सबसे धीमा और सबसे महँगा भी है। एक व्यावहारिक डिज़ाइन एक स्पष्ट दायरा चुनता है (वे क्रियाएँ जिन्हें आपका ख़तरा मॉडल कहता है कि non-repudiation चाहिए), उन records को बदलाव के साथ परमाणु बनाता है, और प्रति-रिकॉर्ड हस्ताक्षरों के बजाय भंडारण नियंत्रणों और आवधिक सत्यापन के मिश्रण से अखंडता पाता है। इस बारे में ईमानदार रहें कि आप वास्तव में कौन सी गारंटी देते हैं: “छेड़छाड़-प्रकट, बशर्ते checkpoint store भी समझौता न हो” एक वास्तविक, उपयोगी गुण है; “छेड़छाड़-रोधी” आमतौर पर नहीं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **क्रियाओं को एक निश्चित शब्दावली से नाम दें।** `resource.verb` नाम (`user.login`, `role.granted`, `export.downloaded`) queries और alerts को विश्वसनीय बनाते हैं।
- **पहचान दर्ज करें, केवल एक username नहीं।** प्रतिरूपण के दौरान कार्य करने वाली पहचान और मूल उपयोगकर्ता दोनों को, और machine-to-machine कॉलों के लिए client ID को पकड़ें।
- **भरोसेमंद समय उपयोग करें।** घड़ियाँ समकालिक करें और UTC दर्ज करें। एक [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/) audit प्रविष्टियों को परिचालन logs और traces से जोड़ता है।
- **trail को audited लोगों की पहुँच से बाहर रखें।** एक अलग store या account पर लिखें, application को केवल-जोड़ने की अनुमतियाँ दें, और archives के लिए object lock या WORM भंडारण उपयोग करें, [न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/) का अनुसरण करते हुए।
- **श्रृंखला को बढ़ाएँ।** एक अकेली global श्रृंखला writes को क्रमबद्ध करती है। श्रृंखलाओं को tenant या समय खिड़की द्वारा विभाजित करें, या प्रविष्टियों को हस्ताक्षरित roots के साथ Merkle trees में batch करें, जैसा Certificate Transparency करता है।
- **प्रतिधारण और गोपनीयता की एक साथ योजना बनाएँ।** परिभाषित करें कि हर क्रिया प्रकार कितनी देर रखा जाता है। अगर व्यक्तिगत डेटा मिटाने योग्य होना चाहिए, तो प्रविष्टियाँ हटाकर श्रृंखला तोड़ने के बजाय इसे reference द्वारा या एक प्रति-विषय key से encrypted संग्रहीत करें जिसे आप नष्ट कर सकें।
- **निगरानी को भेजें।** audit records को [लॉग एग्रीगेशन](../लॉग-एग्रीगेशन/) के ज़रिए एक SIEM में आगे भेजें और अस्वीकृत क्रियाओं के उछाल या व्यावसायिक घंटों के बाहर विशेषाधिकार अनुदान जैसे पैटर्नों पर alert करें। OWASP अपर्याप्त logging और निगरानी को अपने शीर्ष वेब application जोखिमों में सूचीबद्ध करता है।
- **इसे परखें।** integration tests में assert करें कि हर संवेदनशील endpoint अपेक्षित fields के साथ ठीक एक audit रिकॉर्ड उत्पन्न करता है, अस्वीकृति पर भी।

## ज्ञात उपयोग

- एडब्ल्यूएस CloudTrail AWS accounts में API गतिविधि दर्ज करता है और SHA-256 hashed, हस्ताक्षरित digest files उपयोग करके log file अखंडता सत्यापन देता है।
- गूगल Cloud Audit Logs और Azure Activity Log अपने-अपने clouds में प्रशासनिक और डेटा पहुँच operations दर्ज करते हैं।
- लिनक्स Audit framework (`auditd`) configured नियमों के अनुसार system calls और file पहुँच दर्ज करता है।
- पीजीऑडिट PostgreSQL में विस्तृत session और object audit logging जोड़ता है।
- गिटहब प्रशासनिक क्रियाओं के संगठन और enterprise audit logs देता है।
- सर्टिफ़िकेट ट्रांसपेरेंसी (RFC 6962) जारी TLS certificates के सार्वजनिक, केवल-जोड़ने वाले Merkle tree logs चलाती है, एक बड़े पैमाने का छेड़छाड़-प्रकट audit trail।

## संबंधित पैटर्न

- [थ्रेट मॉडलिंग](../थ्रेट-मॉडलिंग/): repudiation ख़तरों और उन क्रियाओं की पहचान करता है जिन्हें auditing चाहिए।
- [स्ट्रक्चर्ड लॉगिंग](../स्ट्रक्चर्ड-लॉगिंग/): engineers के लिए परिचालन logs; स्वरूप विचार साझा करें, लेकिन audit records को schema, भंडारण, और प्रतिधारण में अलग रखें।
- [लॉग एग्रीगेशन](../लॉग-एग्रीगेशन/): logs को ले जाता और केंद्रीकृत करता है; audit records अक्सर इसके ज़रिए एक SIEM तक बहते हैं, लेकिन अखंडता को शुरू से अंत तक बनी रहनी चाहिए।
- [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/): state को घटनाओं के एक क्रम के रूप में संग्रहीत करता है; यह आपको मुफ़्त में इतिहास देता है, लेकिन घटनाएँ domain तथ्यों का वर्णन करती हैं, ज़रूरी नहीं कि किसने उन्हें किया या क्यों।
- [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/): audit रिकॉर्ड को बदलाव के साथ परमाणु रूप से commit करने का एक तरीक़ा जब audit store एक अलग सिस्टम हो।
- [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/): एक audit प्रविष्टि को उसके इर्द-गिर्द के अनुरोध, trace, और logs से वापस जोड़ता है।
- [विशेषाधिकार का पृथक्करण](../विशेषाधिकार-का-पृथक्करण/): कार्य करने वाले लोग वे लोग नहीं होने चाहिए जो रिकॉर्ड बदल सकते हैं।
- [न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/): applications को trail पर केवल-जोड़ने के अधिकार मिलते हैं, इससे अधिक कुछ नहीं।

## संदर्भ और आगे पढ़ने के लिए

- Karen Kent और Murugiah Souppaya, *Guide to Computer Security Log Management*, NIST Special Publication 800-92, National Institute of Standards and Technology, 2006। <https://csrc.nist.gov/pubs/sp/800/92/final>
- Joint Task Force, *Security and Privacy Controls for Information Systems and Organizations*, NIST Special Publication 800-53 Revision 5, 2020। Audit and Accountability (AU) control family देखें। <https://csrc.nist.gov/pubs/sp/800/53/r5/upd1/final>
- OWASP, “Logging Cheat Sheet”। <https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html>
- OWASP, “A09:2021 Security Logging and Monitoring Failures”, OWASP Top 10, 2021। <https://owasp.org/Top10/A09_2021-Security_Logging_and_Monitoring_Failures/>
- Martin Fowler, “Audit Log”, martinfowler.com। <https://martinfowler.com/eaaDev/AuditLog.html>
- Bruce Schneier और John Kelsey, “Secure Audit Logs to Support Computer Forensics”, *ACM Transactions on Information and System Security*, 1999।
- Scott A. Crosby और Dan S. Wallach, “Efficient Data Structures for Tamper-Evident Logging”, 18th USENIX Security Symposium, 2009। <https://www.usenix.org/legacy/event/sec09/tech/full_papers/crosby.pdf>
- Ben Laurie, Adam Langley, और Emilia Kasper, “Certificate Transparency”, RFC 6962, IETF, 2013। <https://www.rfc-editor.org/rfc/rfc6962>
- Amazon Web Services, “Validating CloudTrail log file integrity”, AWS CloudTrail User Guide। <https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-log-file-validation-intro.html>
- Wikipedia, “Audit trail”। <https://en.wikipedia.org/wiki/Audit_trail>
