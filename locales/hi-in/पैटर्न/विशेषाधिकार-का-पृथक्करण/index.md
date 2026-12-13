---
title: विशेषाधिकार का पृथक्करण
slug: विशेषाधिकार-का-पृथक्करण
category: security
kind: pattern
summary: एक संवेदनशील क्रिया की अनुमति से पहले दो या अधिक स्वतंत्र शर्तें माँगें, जो अलग लोगों, programs, या credentials के पास हों, ताकि कोई अकेली विफलता या विश्वासघात पर्याप्त न हो।
aliases:
  - विशेषाधिकार का पृथक्करण
  - सेपरेशन ऑफ़ प्रिविलेज
  - दो-व्यक्ति नियम
  - दोहरा नियंत्रण
  - Separation of Privilege
  - Two-person rule
  - Dual control
  - Four-eyes principle
tags:
  - saltzer-schroeder
  - access-control
  - insider-threat
  - approvals
related:
  - न्यूनतम-विशेषाधिकार-का-सिद्धांत
  - प्रिविलेज-सेपरेशन
  - मल्टी-फ़ैक्टर-ऑथेंटिकेशन
  - डिफ़ेंस-इन-डेप्थ
  - पूर्ण-मध्यस्थता
  - ऑडिट-ट्रेल
  - रोल-आधारित-एक्सेस-कंट्रोल
  - पॉलिसी-एन्फ़ोर्समेंट-पॉइंट
---
# विशेषाधिकार का पृथक्करण

## सारांश

Separation of privilege एक संवेदनशील क्रिया को एक के बजाय दो या अधिक स्वतंत्र शर्तों पर निर्भर बनाता है। एक बड़े refund को एक दूसरे अनुमोदक की ज़रूरत है, एक production key को कई संरक्षकों से shares चाहिए, मुख्य branch में एक merge को एक समीक्षक चाहिए जो लेखक नहीं है। क्योंकि शर्तें अलग पक्षों के पास हैं, एक चुराया password, एक लापरवाह click, या एक बेईमान अंदरूनी व्यक्ति अब नुक़सान करने के लिए पर्याप्त नहीं।

## अन्य नाम

दो-व्यक्ति नियम (Two-person rule), दोहरा नियंत्रण (dual control), चार-आँखों का सिद्धांत (four-eyes principle)। auditors आमतौर पर “segregation of duties” या [separation of duties](https://en.wikipedia.org/wiki/Separation_of_duties) कहते हैं जब वे उसी विचार को व्यावसायिक प्रक्रियाओं पर लागू करते हैं, और सैन्य version परमाणु हथियारों के लिए उपयोग किया [two-man rule](https://en.wikipedia.org/wiki/Two-man_rule) है।

## उद्देश्य

सुनिश्चित करें कि कोई अकेली key, व्यक्ति, program, या credential ऐसी क्रिया करने के लिए पर्याप्त न हो जिसका दुरुपयोग महँगा होगा, ताकि सिस्टम से समझौता करने के लिए स्वतंत्र विफलताओं को एक ही समय पर एक पंक्ति में आना पड़े।

## समस्या

एक online खुदरा विक्रेता के support console की कल्पना करें। support agents refunds जारी कर सकते हैं, जो उचित है: अधिकांश refunds छोटे हैं, और ग्राहकों को प्रतीक्षा कराना उन्हें परेशान करता है। एक agent खोजता है कि कुछ भी उन्हें एक $4,000 ऑर्डर को अपने नियंत्रण वाले card पर refund करने, ticket को हल चिह्नित करने, और आगे बढ़ने से नहीं रोकता। तीन महीने तक कोई ध्यान नहीं देता। जब finance अंततः संख्याओं का मिलान करता है, तो audit log दिखाता है कि उसी खाते ने हर refund का अनुरोध, औचित्य, और निष्पादन किया।

आप इसे agents से refund अधिकार छीनकर [न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/) से ठीक कर सकते हैं, लेकिन तब हर वैध बड़ा refund एक manager की प्रतीक्षा करता है, और manager भरोसे का एक अकेला, अतिभारित बिंदु बन जाता है। एक phished manager खाता अब एक attacker के लिए पहले से कहीं अधिक मूल्यवान है।

Jerome Saltzer और Michael Schroeder ने 1975 में निकलने का रास्ता बताया: “एक सुरक्षा तंत्र जिसे अनलॉक करने के लिए दो keys चाहिए उस एक से अधिक मज़बूत और लचीला है जो केवल एक key प्रस्तुत करने वाले को पहुँच देता है।” उनका तर्क है कि एक बार दोनों keys अलग पक्षों के पास हों, तो “कोई अकेली दुर्घटना, धोखा, या भरोसे का उल्लंघन संरक्षित जानकारी से समझौता करने के लिए पर्याप्त नहीं।” agent अभी भी refund शुरू कर सकता है। एक दूसरे व्यक्ति को, जिसने इसे शुरू नहीं किया, पैसा चलने से पहले ठीक उसी refund पर सहमत होना है।

## संदर्भ और प्रभावी कारक

- **कुछ क्रियाएँ दुर्लभ और ग़लत होने पर महँगी हैं।** पैसा चलाना, ग्राहक डेटा हटाना, root keys rotate करना, और production में deploy करना सभी एक dashboard पढ़ने से अधिक औपचारिकता के पात्र हैं।
- **अंदरूनी लोग और चुराए credentials एक जैसे दिखते हैं।** एक बार attacker के पास एक वैध session हो, तो हर एक-key जाँच पास होती है। एक दूसरी, स्वतंत्र key मानदंड ऊँचा करती है।
- **घर्षण की वास्तविक लागत है।** हर अतिरिक्त अनुमोदन कार्य में देरी करता है। अगर हर क्रिया को दो लोग चाहिए, तो लोग बिना देखे अनुमोदन करते हैं।
- **keys वास्तव में स्वतंत्र होनी चाहिए।** एक व्यक्ति से दो अनुमोदन, या एक साझा खाते से समर्थित दो “लोग”, आपको बिना किसी लाभ के पैटर्न की लागत देते हैं।
- **अनुमोदन पुराने हो जाते हैं।** एक सहकर्मी जो $40 refund पर सहमत हुआ वह $4,000 refund पर सहमत नहीं हुआ, और एक manager जिसने सोमवार को अनुमोदन किया शुक्रवार तक कंपनी छोड़ चुका हो सकता है।
- **साज़िशकर्ता मौजूद हैं।** दो keys एक बुरे व्यक्ति को रोकती हैं, सहयोग करने वाले दो को नहीं। पैटर्न दुरुपयोग की लागत बढ़ाता है; यह दुरुपयोग को असंभव नहीं बनाता।

## समाधान

उन क्रियाओं की पहचान करें जहाँ एक अकेला समझौता किया पक्ष गंभीर नुक़सान कर सकता है। हर एक के लिए, एक policy परिभाषित करें जो आवश्यक स्वतंत्र शर्तों और उन्हें कौन दे सकता है को नामित करे। फिर उस policy को उस बिंदु पर लागू करें जहाँ क्रिया निष्पादित होती है, केवल उपयोगकर्ता interface में नहीं।

प्रतिभागी हैं:

- **अनुरोधकर्ता**: वह principal जो क्रिया प्रस्तावित करता है। अनुरोध पहली key है।
- **अनुमोदक**: principals जो अतिरिक्त keys देते हैं। उन्हें अनुरोधकर्ता से और एक-दूसरे से अलग होना चाहिए, और क्रिया चलने के क्षण सही role रखना चाहिए।
- **लंबित क्रिया**: ठीक उसका एक अपरिवर्तनीय रिकॉर्ड जो प्रस्तावित किया गया, एक digest के साथ जिससे अनुमोदन बँधे हैं, ताकि कोई अनुमोदन के बाद राशि न बदल सके।
- **दोहरा-नियंत्रण द्वार**: वह घटक जो अनुरोध और अनुमोदन दर्ज करता है, policy जाँचता है, और क्रिया को एक बार और केवल एक बार निष्पादित करता है।
- **Audit trail**: किसने अनुरोध किया, किसने अनुमोदन किया, और क्या चला इसका एक केवल-जोड़ रिकॉर्ड, ताकि पृथक्करण बाद में दृश्यमान हो।

“keys” को लोग होने की ज़रूरत नहीं। Saltzer और Schroeder नोट करते हैं कि सिद्धांत “किसी भी स्थिति पर लागू होता है जिसमें पहुँच की अनुमति से पहले दो या अधिक शर्तें पूरी होनी चाहिए।” एक deployment जिसे एक पास होते build signature और एक मानव अनुमोदन दोनों चाहिए, या एक secret जिसे पाँच में से तीन संरक्षकों से shares चाहिए, भी separation of privilege हैं।

इस पैटर्न को इसके पड़ोसियों से अलग रखें। [प्रिविलेज सेपरेशन](../प्रिविलेज-सेपरेशन/) एक program को अलग विशेषाधिकारों वाली प्रक्रियाओं में विभाजित करता है, ताकि parser में एक bug private key को न छू सके; यह कोड की संरचना के बारे में है, कई स्वतंत्र अनुमोदन माँगने के बारे में नहीं। [मल्टी-फ़ैक्टर ऑथेंटिकेशन](../मल्टी-फ़ैक्टर-ऑथेंटिकेशन/) एक व्यक्ति से पहचान के कई प्रमाण माँगता है; यह नक़ल को कठिन बनाता है लेकिन फिर भी उस एक व्यक्ति को अकेले कार्य करने देता है। Separation of privilege कई पक्ष माँगता है।

## संरचना

```mermaid
sequenceDiagram
    participant Agent as Requester (agent)
    participant Gate as Dual-control gate
    participant Lead as Approver (finance)
    participant Pay as Payments API
    participant Log as Audit trail
    Agent->>Gate: request(refund)
    Gate->>Log: requested, digest D
    Gate-->>Lead: notify pending action
    Lead->>Gate: approve(id, digest D)
    Gate->>Gate: check distinct, role, digest, MFA
    Gate->>Log: approved by Lead
    Agent->>Gate: execute(id)
    Gate->>Gate: re-check policy at execution time
    Gate->>Pay: refund(payload)
    Gate->>Log: executed
```

अनुरोधकर्ता एक क्रिया प्रस्तावित करता है और द्वार इसे जमा देता है, payload का एक digest गणना करते हुए। अनुमोदक वही payload देखता है और उस digest को अनुमोदित करता है, एक action ID को नहीं जो बाद में किसी और चीज़ की ओर इशारा कर सके। निष्पादन पर, द्वार policy फिर से जाँचता है, क्योंकि अनुमोदन और निष्पादन के बीच roles रद्द हो सकते हैं, और फिर क्रिया एक बार चलाता है।

## उदाहरण

यह द्वार एक support console में बड़े refunds की रक्षा करता है। $500 से कम के refunds सीधे जाते हैं; बड़े वालों को एक finance अनुमोदक चाहिए जो अनुरोधकर्ता नहीं है और जिसने हाल में बहु-कारक प्रमाणीकरण पास किया है।

```typescript
import { createHash, randomUUID } from "node:crypto";

type Role = "support-agent" | "finance-approver";

export interface Principal {
  id: string;
  roles: ReadonlySet<Role>;
  lastMfaAt?: Date;
}

export interface PrincipalDirectory {
  lookup(id: string): Promise<Principal | undefined>;
}

export interface AuditLog {
  record(event: { actionId: string; type: string; actor: string; detail?: string }): Promise<void>;
}

interface Approval {
  approverId: string;
  approvedAt: Date;
  payloadDigest: string;
}

type ActionStatus = "pending" | "executed" | "failed" | "expired";

export interface PendingAction<T> {
  readonly id: string;
  readonly payload: Readonly<T>;
  readonly payloadDigest: string;
  readonly requestedBy: string;
  readonly requestedAt: Date;
  approvals: Approval[];
  status: ActionStatus;
}

export interface DualControlPolicy {
  requiredApprovals: number; // approvals in addition to the requester
  approverRole: Role;
  maxAgeMs: number;          // pending actions expire
  mfaFreshnessMs: number;    // approvers must have passed MFA recently
}

export class DualControlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DualControlError";
  }
}

function digestOf(payload: object): string {
  // Sorted keys give a stable encoding for flat payloads.
  const canonical = JSON.stringify(payload, Object.keys(payload).sort());
  return createHash("sha256").update(canonical).digest("hex");
}

export class DualControlGate<T extends object> {
  private readonly actions = new Map<string, PendingAction<T>>();

  constructor(
    private readonly policy: DualControlPolicy,
    private readonly directory: PrincipalDirectory,
    private readonly audit: AuditLog,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async request(requester: Principal, payload: T): Promise<PendingAction<T>> {
    const frozen = Object.freeze(structuredClone(payload));
    const action: PendingAction<T> = {
      id: randomUUID(),
      payload: frozen,
      payloadDigest: digestOf(frozen),
      requestedBy: requester.id,
      requestedAt: this.now(),
      approvals: [],
      status: "pending",
    };
    this.actions.set(action.id, action);
    await this.audit.record({ actionId: action.id, type: "requested", actor: requester.id, detail: action.payloadDigest });
    return action;
  }

  async approve(actionId: string, approver: Principal, digestShownToApprover: string): Promise<void> {
    const action = this.pending(actionId);
    if (approver.id === action.requestedBy) throw new DualControlError("You cannot approve your own request.");
    if (!approver.roles.has(this.policy.approverRole)) throw new DualControlError("Approver lacks the required role.");
    if (action.approvals.some((a) => a.approverId === approver.id)) throw new DualControlError("Already approved by this person.");
    if (digestShownToApprover !== action.payloadDigest) throw new DualControlError("The request changed since you reviewed it.");
    if (!approver.lastMfaAt || this.now().getTime() - approver.lastMfaAt.getTime() > this.policy.mfaFreshnessMs) {
      throw new DualControlError("Re-authenticate with MFA before approving.");
    }
    action.approvals.push({ approverId: approver.id, approvedAt: this.now(), payloadDigest: action.payloadDigest });
    await this.audit.record({ actionId, type: "approved", actor: approver.id });
  }

  async execute(actionId: string, executor: Principal, run: (payload: Readonly<T>) => Promise<void>): Promise<void> {
    const action = this.pending(actionId);
    const valid = new Set<string>();
    for (const approval of action.approvals) {
      // Re-check at execution time: roles can be revoked after approval.
      const current = await this.directory.lookup(approval.approverId);
      if (
        current?.roles.has(this.policy.approverRole) &&
        current.id !== action.requestedBy &&
        approval.payloadDigest === action.payloadDigest
      ) {
        valid.add(current.id);
      }
    }
    if (valid.size < this.policy.requiredApprovals) {
      throw new DualControlError(`Needs ${this.policy.requiredApprovals} approvals, has ${valid.size}.`);
    }
    action.status = "executed"; // claim before running so a double click cannot run it twice
    try {
      await run(action.payload);
      await this.audit.record({ actionId, type: "executed", actor: executor.id });
    } catch (error) {
      action.status = "failed";
      await this.audit.record({ actionId, type: "failed", actor: executor.id, detail: String(error) });
      throw error;
    }
  }

  private pending(actionId: string): PendingAction<T> {
    const action = this.actions.get(actionId);
    if (!action) throw new DualControlError("Unknown action.");
    if (action.status !== "pending") throw new DualControlError(`Action is ${action.status}.`);
    if (this.now().getTime() - action.requestedAt.getTime() > this.policy.maxAgeMs) {
      action.status = "expired";
      throw new DualControlError("Action expired; submit it again.");
    }
    return action;
  }
}
```

यहाँ refund प्रवाह में जुड़ा द्वार है। threshold रोज़मर्रा के refunds को तेज़ रखता है और दूसरी key को उन मामलों के लिए आरक्षित रखता है जो मायने रखते हैं।

```typescript
interface RefundRequest {
  orderId: string;
  amountCents: number;
  currency: string;
  reason: string;
}

declare const directory: PrincipalDirectory;
declare const auditLog: AuditLog;
declare const payments: { refund(request: Readonly<RefundRequest>): Promise<void> };
declare function notifyFinance(actionId: string, digest: string): Promise<void>;

const LARGE_REFUND_CENTS = 50_000;

const largeRefunds = new DualControlGate<RefundRequest>(
  { requiredApprovals: 1, approverRole: "finance-approver", maxAgeMs: 24 * 60 * 60 * 1000, mfaFreshnessMs: 15 * 60 * 1000 },
  directory,
  auditLog,
);

export async function requestRefund(agent: Principal, refund: RefundRequest): Promise<string> {
  if (refund.amountCents < LARGE_REFUND_CENTS) {
    await payments.refund(refund);
    return "refunded";
  }
  const action = await largeRefunds.request(agent, refund);
  await notifyFinance(action.id, action.payloadDigest);
  return `awaiting approval (${action.id})`;
}

// Called from the finance reviewer's session after they have read the refund details.
export async function approveAndRun(reviewer: Principal, actionId: string, digestOnScreen: string): Promise<void> {
  await largeRefunds.approve(actionId, reviewer, digestOnScreen);
  await largeRefunds.execute(actionId, reviewer, (refund) => payments.refund(refund));
}
```

तीन विवरण सुरक्षा ले जाते हैं। अनुमोदन payload के एक digest से बँधा है, इसलिए अनुरोधकर्ता अनुमोदन के बाद राशि नहीं बदल सकता। अनुरोधकर्ता कभी अनुमोदक के रूप में नहीं गिना जा सकता। और द्वार निष्पादन समय पर अनुमोदक के roles फिर से पढ़ता है, जो स्वयं अनुमोदन पर लागू [पूर्ण मध्यस्थता](../पूर्ण-मध्यस्थता/) है। production में लंबित क्रियाएँ एक डेटाबेस में status column पर एक unique constraint या सशर्त update के साथ रहती हैं, ताकि दो servers एक ही क्रिया निष्पादित न कर सकें।

## कब उपयोग करें

- क्रियाएँ जो एक अर्थपूर्ण threshold से ऊपर पैसा चलाती हैं, पहुँच देती हैं, या डेटा नष्ट करती हैं।
- production सिस्टमों में बदलाव: deployments, infrastructure बदलाव, डेटाबेस migrations, billing को छूने वाले feature flags।
- root secrets, signing keys, और break-glass खातों का प्रबंधन।
- विनियमित प्रक्रियाएँ जहाँ auditors कर्तव्यों के पृथक्करण की अपेक्षा करते हैं, जैसे भुगतान, payroll, और वित्तीय रिपोर्टिंग।
- कोई भी operation जहाँ एक अंदरूनी व्यक्ति या एक अकेला चुराया session ऐसा नुक़सान कर सकता है जिसे आप पलट नहीं सकते।

## कब उपयोग न करें

- नियमित, पलटने योग्य, कम-मूल्य क्रियाएँ। एक $5 refund के लिए एक दूसरा अनुमोदक लोगों को आँख मूँदकर “approve” click करना सिखाता है।
- हर shift के लिए दो स्वतंत्र लोग रखने के लिए बहुत छोटी टीमें। एक नियम जो रात 3 बजे एकमात्र on-call engineer को रोकता है दरकिनार किया जाएगा, और दरकिनार कोई नियम न होने से बदतर होगा।
- प्रमाणीकरण या प्राधिकरण के विकल्प के रूप में। असत्यापित sessions से दो अनुमोदन दो अनुमान हैं।
- समय-महत्वपूर्ण सुरक्षा क्रियाएँ, जैसे एक बेकाबू job को रोकना, जहाँ एक अकेले व्यक्ति को तुरंत कार्य करने में सक्षम होना चाहिए। इसके बजाय ज़ोरदार alerts और बाद की समीक्षा के साथ एक break-glass पथ उपयोग करें।
- जब दोनों keys व्यवहार में एक ही पक्ष द्वारा नियंत्रित हो जाएँ, जैसे एक टीम जिसके सदस्य नियमित रूप से एक-दूसरे का काम बिना पढ़े अनुमोदित करते हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कोई अकेला समझौता किया खाता या अंदरूनी व्यक्ति क्रिया पूरी नहीं कर सकता | हर संरक्षित क्रिया में latency जोड़ता है |
| साज़िश को आवश्यक बनाता है, जो कठिन और अधिक पता लगाने योग्य है | रबर-स्टैम्प अनुमोदन सुरक्षा का एक झूठा भाव देते हैं |
| किसने किस पर सहमति दी इसका एक स्वाभाविक audit trail बनाता है | सही roles वाले पर्याप्त स्वतंत्र लोग चाहिए |
| ईमानदार ग़लतियाँ पकड़ता है, केवल दुर्भावना नहीं | अनुमोदन workflows परखने के लिए state, समाप्ति, और किनारे के मामले जोड़ते हैं |
| नियामक कर्तव्य-पृथक्करण आवश्यकताएँ पूरी करता है | दो साज़िश करने वाले पक्ष अभी भी इसे हरा देते हैं |

केंद्रीय तनाव आश्वासन और throughput के बीच है। हर अतिरिक्त key इस संभावना को घटाती है कि एक विफलता नुक़सान करे, और हर अतिरिक्त key वैध कार्य करने वाले लोगों को धीमा करती है। अगर दूसरी key देना सस्ता है, तो लोग इसे बिना सोचे देते हैं, और पैटर्न नाटक में क्षय होता है। दूसरी key केवल वहाँ ख़र्च करें जहाँ नुक़सान बड़ा हो, अनुमोदक को ठीक वह दिखाएँ जो वे अनुमोदित करते हैं, और मात्रा इतनी कम रखें कि हर अनुमोदन को वास्तविक ध्यान मिले।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **अनुमोदनों को सामग्री से बाँधें।** सटीक payload के एक digest को अनुमोदित करें, एक ticket संख्या को नहीं। अनुमोदक को decoded payload दिखाएँ, अनुरोधकर्ता द्वारा लिखा सारांश नहीं।
- **server पर लागू करें।** “execute” button छिपाना प्रवर्तन नहीं। जाँच वहाँ होती है जहाँ side effect होता है, आमतौर पर एक [पॉलिसी एन्फ़ोर्समेंट पॉइंट](../पॉलिसी-एन्फ़ोर्समेंट-पॉइंट/) के पीछे।
- **स्वतंत्रता ठीक से जाँचें।** स्व-अनुमोदन, दोहरे अनुमोदन, और कई लोगों द्वारा साझा सर्विस खातों को अस्वीकार करें। अगर आपकी directory reporting lines जानती है, तो अनुरोधकर्ता के प्रत्यक्ष अधीनस्थों से अनुमोदन अस्वीकार करने पर विचार करें।
- **अनुमोदनों को समाप्त करें।** एक लंबित क्रिया जो अनुमोदन के लिए हफ़्तों प्रतीक्षा करती है उसे फिर से जमा किया जाना चाहिए।
- **thresholds और roles उपयोग करें।** [रोल-आधारित एक्सेस कंट्रोल](../रोल-आधारित-एक्सेस-कंट्रोल/) परिभाषित करता है कि हर key कौन दे सकता है; एक threshold तय करता है कि दूसरी key की ज़रूरत कब है।
- **जब लोग keys हों तो secrets को cryptographically विभाजित करें।** [Shamir's secret sharing](https://en.wikipedia.org/wiki/Shamir%27s_secret_sharing) n में से किसी भी k संरक्षकों को एक key फिर से बनाने देता है जबकि कम लोग कुछ नहीं सीखते।
- **साज़िश संकेतों पर नज़र रखें।** जोड़े जो हमेशा एक-दूसरे को अनुमोदित करते हैं, अनुरोधों के सेकंडों बाद अनुमोदन, और व्यावसायिक घंटों के बाहर अनुमोदन [ऑडिट ट्रेल](../ऑडिट-ट्रेल/) में समीक्षा योग्य हैं।
- **नकारात्मक पथ परखें।** स्व-अनुमोदन, एक बदला payload, एक रद्द अनुमोदक, एक समाप्त अनुरोध, और समवर्ती निष्पादन हर एक का एक test होना चाहिए।

## ज्ञात उपयोग

- गिटहब जैसे code hosting platforms संरक्षित branches देते हैं जिन्हें merge से पहले अनुमोदन समीक्षाएँ चाहिए, और एक pull request का लेखक उसे अनुमोदित नहीं कर सकता।
- हैशीकॉर्प Vault का डिफ़ॉल्ट seal Shamir's secret sharing उपयोग करता है, इसलिए एक sealed Vault को unseal करने से पहले कई key धारकों को unseal key shares देने होंगे।
- आईएएनए द्वारा चलाए DNSSEC root key signing समारोहों में root key के उपयोग से पहले कई भरोसेमंद समुदाय प्रतिनिधियों और कर्मचारियों की उपस्थिति आवश्यक है।
- बैंकिंग सिस्टम दशकों से wire transfers और vault पहुँच के लिए दोहरा नियंत्रण उपयोग करते आए हैं, और बैंक safe-deposit boxes जिन्हें ग्राहक की key और बैंक की key दोनों चाहिए वह उदाहरण हैं जो Saltzer और Schroeder ने उपयोग किया।
- परमाणु कमांड सिस्टम two-man rule उपयोग करते हैं, जिसे 1975 का paper भी उद्धृत करता है।

## संबंधित पैटर्न

- [न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/): हर पक्ष को जितना कम संभव हो देता है; separation of privilege फिर सबसे ख़तरनाक क्रियाओं के लिए कई पक्ष माँगता है।
- [प्रिविलेज सेपरेशन](../प्रिविलेज-सेपरेशन/): समान नाम वाला एक अलग विचार, एक program को अलग विशेषाधिकारों वाली प्रक्रियाओं में विभाजित करना।
- [मल्टी-फ़ैक्टर ऑथेंटिकेशन](../मल्टी-फ़ैक्टर-ऑथेंटिकेशन/): एक व्यक्ति से कई प्रमाण; अक्सर अनुमोदकों से आवश्यक, लेकिन एक दूसरे व्यक्ति का विकल्प नहीं।
- [डिफ़ेंस इन डेप्थ](../डिफ़ेंस-इन-डेप्थ/): स्वतंत्र नियंत्रणों की परतें; separation of privilege उच्च-मूल्य क्रियाओं के लिए एक परत है।
- [पूर्ण मध्यस्थता](../पूर्ण-मध्यस्थता/): निष्पादन समय पर प्राधिकार फिर से जाँचना अनुमोदनों को ईमानदार रखता है।
- [ऑडिट ट्रेल](../ऑडिट-ट्रेल/): दर्ज करता है कि हर key किसके पास थी, जो साज़िश को पता लगाने योग्य बनाता है।
- [रोल-आधारित एक्सेस कंट्रोल](../रोल-आधारित-एक्सेस-कंट्रोल/): परिभाषित करता है कि कौन अनुरोध कर सकता है और कौन अनुमोदन कर सकता है।
- [पॉलिसी एन्फ़ोर्समेंट पॉइंट](../पॉलिसी-एन्फ़ोर्समेंट-पॉइंट/): जहाँ बहु-key जाँच लागू होती है।

## संदर्भ और आगे पढ़ने के लिए

- Jerome H. Saltzer और Michael D. Schroeder, “The Protection of Information in Computer Systems”, *Proceedings of the IEEE*, खंड 63, अंक 9, 1975। खंड I.A.3 आठ डिज़ाइन सिद्धांतों में separation of privilege सूचीबद्ध करता है। <https://www.cs.virginia.edu/~evans/cs551/saltzer/>
- Wikipedia, “Saltzer and Schroeder's design principles”। <https://en.wikipedia.org/wiki/Saltzer_and_Schroeder%27s_design_principles>
- Ross Anderson, *Security Engineering: A Guide to Building Dependable Distributed Systems*, तीसरा संस्करण, Wiley, 2020। बैंकिंग में दोहरे नियंत्रण और two-person rule को कवर करती है। <https://www.cl.cam.ac.uk/~rja14/book.html>
- Matt Bishop, *Computer Security: Art and Science*, दूसरा संस्करण, Addison-Wesley, 2018।
- Richard E. Smith, “A Contemporary Look at Saltzer and Schroeder's 1975 Design Principles”, *IEEE Security & Privacy*, खंड 10, अंक 6, 2012।
- NIST, *Security and Privacy Controls for Information Systems and Organizations*, Special Publication 800-53 Revision 5, 2020, नियंत्रण AC-5, “Separation of Duties”।
- Niels Provos, Markus Friedl, और Peter Honeyman, “Preventing Privilege Escalation”, 12th USENIX Security Symposium, 2003। privilege separation का मूल, तुलना के लिए उपयोगी। <https://www.usenix.org/conference/12th-usenix-security-symposium/preventing-privilege-escalation>
- GitHub Docs, “About protected branches”। <https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches>
- HashiCorp, “Seal/Unseal”, Vault दस्तावेज़ीकरण। <https://developer.hashicorp.com/vault/docs/concepts/seal>
- Wikipedia, “Two-man rule”। <https://en.wikipedia.org/wiki/Two-man_rule>
