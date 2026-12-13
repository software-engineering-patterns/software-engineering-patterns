---
title: पॉलिसी ऐज़ कोड
slug: पॉलिसी-ऐज़-कोड
category: devops
kind: pattern
summary: सुरक्षा, अनुपालन, और operations के लिए संगठनात्मक नियमों को versioned, परखे कोड के रूप में लिखें जिसे उपकरण बदलावों और चलते सिस्टमों के विरुद्ध स्वचालित रूप से मूल्यांकित करते हैं।
aliases:
  - पॉलिसी ऐज़ कोड
  - कोड के रूप में नीति
  - कोड के रूप में अनुपालन
  - कोड के रूप में रेलिंग
  - Policy as Code
  - Compliance as Code
  - Guardrails as Code
tags:
  - devops
  - security
  - compliance
  - governance
related:
  - इन्फ्रास्ट्रक्चर-ऐज़-कोड
  - gitops
  - पॉलिसी-एन्फ़ोर्समेंट-पॉइंट
  - एट्रिब्यूट-आधारित-एक्सेस-कंट्रोल
  - डिप्लॉयमेंट-पाइपलाइन
  - फ़ेल-सेफ़-डिफ़ॉल्ट
  - डिफ़ेंस-इन-डेप्थ
  - ऑडिट-ट्रेल
---
# पॉलिसी ऐज़ कोड

## सारांश

Policy as code “storage buckets सार्वजनिक नहीं होने चाहिए”, “production डेटाबेस को deletion सुरक्षा चाहिए”, या “containers root के रूप में नहीं चलने चाहिए” जैसे नियमों को machine-पठनीय कोड के रूप में व्यक्त करता है। वह कोड version control में रहता है, इसके tests हैं, और इसे स्वचालित रूप से मूल्यांकित किया जाता है: pull requests में, deployment pipelines में, एक cluster में admission पर, और चलते संसाधनों के विरुद्ध। एक उल्लंघन एक मानव समीक्षक के इसे नोटिस करने की प्रतीक्षा करने के बजाय एक सटीक व्याख्या के साथ बदलाव को रोकता या चिह्नित करता है।

## अन्य नाम

कोड के रूप में अनुपालन (Compliance as Code), कोड के रूप में रेलिंग (Guardrails as Code)। कुछ vendors लागू करने वाले घटक को एक “policy engine” और नियमों को “policies” या “constraints” कहते हैं।

## उद्देश्य

लिखित नियमों को निष्पादन योग्य जाँचों में बदलें जो हर बदलाव पर सुसंगत रूप से चलती हैं, ताकि शासन बदलाव की दर के साथ बढ़े और उल्लंघन production तक पहुँचने से पहले पकड़े जाएँ।

## समस्या

एक retailer cloud पर जाता है और [इन्फ्रास्ट्रक्चर ऐज़ कोड](../इन्फ्रास्ट्रक्चर-ऐज़-कोड/) अपनाता है। तीस product टीमें अब प्रतिदिन infrastructure बदलाव ship करती हैं। सुरक्षा टीम नियमों का एक चालीस-पृष्ठ wiki रखती है: डेटा को विश्राम पर encrypt करें, कभी internet के लिए SSH न खोलें, हर संसाधन को एक cost center से tag करें, केवल स्वीकृत क्षेत्र उपयोग करें, audit logs एक साल रखें।

लागू करना एक साप्ताहिक architecture समीक्षा और एक तिमाही audit में होता है। समीक्षा एक queue है; टीमें एक सुरक्षा engineer के अपनी योजनाएँ पढ़ने के लिए दिनों प्रतीक्षा करती हैं। समीक्षक थके और असंगत हैं: एक एक सार्वजनिक bucket को स्वीकृत करता है क्योंकि विवरण “static assets” कहता है, दूसरा वही चीज़ अस्वीकार करता है। तिमाही audit चालीस उल्लंघन पाता है जो हफ़्तों से live हैं, एक सार्वजनिक रूप से साझा डेटाबेस snapshot सहित। हर खोज एक ticket बन जाती है जो सुविधा काम से प्रतिस्पर्धा करता है।

नियम उचित हैं। समस्या यह है कि वे गद्य हैं, लोगों द्वारा लागू, तथ्य के बाद। गद्य अस्पष्ट है, लोग तीस टीमों तक नहीं बढ़ते, और “तथ्य के बाद” का मतलब है कि उजागर होना पहले ही हो चुका।

## संदर्भ और प्रभावी कारक

- **बदलाव की मात्रा manual समीक्षा से आगे निकल जाती है।** स्वचालित delivery किसी भी समीक्षा बोर्ड के ध्यान से पढ़ सकने से अधिक बदलाव उत्पन्न करती है।
- **नियमों को सुसंगत रूप से लागू होना चाहिए।** एक ही नियम पढ़ने वाले दो समीक्षकों को अलग निर्णयों तक नहीं पहुँचना चाहिए।
- **feedback जल्दी आना चाहिए।** एक pull request में पाया एक उल्लंघन मिनट लेता है; एक audit में पाया दिन लेता है और जोखिम रखता है।
- **नियम बदलते हैं।** नए नियम, नई सर्विसें, और incidents से सबक सभी नियम जोड़ते या समायोजित करते हैं, और उन बदलावों को भी समीक्षा चाहिए।
- **अपवाद वास्तविक हैं।** कुछ workloads को वैध रूप से वह चाहिए जो एक नियम मना करता है, और अपवाद स्पष्ट, स्वामित्व वाला, और समाप्त होने वाला होना चाहिए।
- **अति-अवरोध workarounds पैदा करता है।** अगर नीतियाँ शोरगुल वाली या अपारदर्शी हैं, तो टीमें उनके आसपास रास्ता बनाती हैं।
- **कई लागू करने के बिंदु मौजूद हैं।** code review, pipeline, deploy-समय admission, और runtime scanning हर एक अलग चीज़ें पकड़ता है।

## समाधान

हर नियम को संरचित input पर एक छोटे, शुद्ध निर्णय function के रूप में लिखें: एक नियोजित infrastructure बदलाव, एक Kubernetes manifest, एक API अनुरोध, या चलते संसाधनों की एक सूची। function एक मानव-पठनीय कारण के साथ allow या deny लौटाता है। नीतियों को version control में संग्रहीत करें, उन्हें उदाहरण inputs के साथ परखें, और हर उस बिंदु पर स्वचालित रूप से मूल्यांकित करें जहाँ एक बदलाव फिसल सकता है।

मुख्य क़दम निर्णय को लागू करने से अलग करना है। एक policy engine निर्णय लेता है; लागू करने के बिंदु (एक CI job, एक Kubernetes admission webhook, एक cloud प्रदाता की policy सर्विस) engine से पूछते हैं और उत्तर पर कार्य करते हैं। वही नियम फिर एक pull request में जल्दी सलाह के रूप में और बाद में admission पर एक कठोर gate के रूप में चल सकता है।

प्रतिभागी हैं:

- **Policy**: एक policy भाषा (Open Policy Agent के लिए Rego, Sentinel, Cedar, Kyverno का YAML) या एक सामान्य-उद्देश्य भाषा में एक नियम, गंभीरता और स्वामी जैसे metadata के साथ।
- **Input document**: मूल्यांकन के तहत संरचित डेटा, उदाहरण के लिए JSON के रूप में निर्यात एक Terraform plan।
- **Policy engine**: input के विरुद्ध नीतियों का मूल्यांकन करता है और निर्णय लौटाता है।
- **Enforcement point**: वह जगह जो एक निर्णय माँगती है और रोकती, चेतावनी देती, या दर्ज करती है। access-control शब्दों में यह एक [पॉलिसी एन्फ़ोर्समेंट पॉइंट](../पॉलिसी-एन्फ़ोर्समेंट-पॉइंट/) है।
- **Exceptions register**: स्वीकृत छूटों की एक versioned सूची, हर एक एक कारण, एक स्वामी, और एक समाप्ति तिथि के साथ।
- **Policy tests**: अपेक्षित निर्णयों के साथ उदाहरण inputs, policy repository की अपनी pipeline में चलाए।

## संरचना

```mermaid
flowchart LR
    PolicyRepo[(Policy repo: rules, tests, exceptions)] --> Engine[Policy engine]
    Change[IaC change or manifest] --> CI[Pull request check]
    CI -->|plan as JSON| Engine
    Engine -->|deny with reasons| CI
    Deploy[Cluster or cloud API] --> Admission[Admission control]
    Admission -->|object| Engine
    Engine -->|allow or deny| Admission
    Scanner[Runtime scanner] -->|inventory| Engine
    Engine -->|findings| Report[Compliance report]
```

वही policy repository हर लागू करने के बिंदु को खिलाता है। एक pull request में, pipeline प्रस्तावित बदलाव को संरचित input में बदलती है और engine से पूछती है; अस्वीकृतियाँ कारणों के साथ समीक्षा टिप्पणियों के रूप में दिखती हैं। deploy समय पर, admission नियंत्रण फिर से पूछता है, जो pipeline को bypass करने वाली किसी भी चीज़ को पकड़ता है। एक आवधिक scanner भटकाव और नियम के मौजूद होने से पहले बने संसाधनों को पकड़ने के लिए चलते संसाधनों का मूल्यांकन करता है। हर बिंदु अपने आप में वैकल्पिक है, और एक साथ वे [डिफ़ेंस इन डेप्थ](../डिफ़ेंस-इन-डेप्थ/) देते हैं।

## उदाहरण

टीमें अक्सर Rego में नीतियाँ लिखती हैं और उन्हें Open Policy Agent या Conftest से मूल्यांकित करती हैं। तंत्र को दृश्य रखने के लिए, यह उदाहरण TypeScript में एक छोटा policy engine लागू करता है जो एक Terraform plan के JSON रूप (`terraform show -json plan.out` द्वारा उत्पन्न) का मूल्यांकन करता है। हर नीति एक संसाधन बदलाव से शून्य या अधिक उल्लंघनों तक एक शुद्ध function है।

```typescript
type Action = "create" | "update" | "delete" | "read" | "no-op";

export interface ResourceChange {
  address: string;  // for example "aws_s3_bucket.invoices"
  type: string;
  change: { actions: Action[]; after: Record<string, unknown> | null };
}

export interface Plan {
  resource_changes?: ResourceChange[];
}

export interface Violation {
  policyId: string;
  address: string;
  severity: "deny" | "warn";
  message: string;
}

export interface Policy {
  id: string;
  severity: "deny" | "warn";
  appliesTo: (rc: ResourceChange) => boolean;
  check: (rc: ResourceChange) => string | undefined; // reason if violated
}

export interface Exception {
  policyId: string;
  address: string;
  reason: string;
  expires: string; // ISO date
}

const creatingOrUpdating = (rc: ResourceChange) =>
  rc.change.actions.includes("create") || rc.change.actions.includes("update");

export const policies: Policy[] = [
  {
    id: "storage-no-public-acl",
    severity: "deny",
    appliesTo: (rc) => rc.type === "aws_s3_bucket_acl" && creatingOrUpdating(rc),
    check: (rc) => {
      const acl = rc.change.after?.["acl"];
      return acl === "public-read" || acl === "public-read-write" ? `ACL "${acl}" makes the bucket public` : undefined;
    },
  },
  {
    id: "db-deletion-protection",
    severity: "deny",
    appliesTo: (rc) => rc.type === "aws_db_instance" && creatingOrUpdating(rc),
    check: (rc) => (rc.change.after?.["deletion_protection"] === true ? undefined : "deletion_protection must be true"),
  },
  {
    id: "no-stateful-replacement",
    severity: "deny",
    appliesTo: (rc) => ["aws_db_instance", "aws_s3_bucket", "aws_dynamodb_table"].includes(rc.type),
    check: (rc) =>
      rc.change.actions.includes("delete") && rc.change.actions.includes("create")
        ? "this change replaces a stateful resource and would destroy its data"
        : undefined,
  },
  {
    id: "cost-center-tag",
    severity: "warn",
    appliesTo: (rc) => creatingOrUpdating(rc) && rc.change.after !== null && "tags" in rc.change.after,
    check: (rc) => {
      const tags = (rc.change.after?.["tags"] ?? {}) as Record<string, string>;
      return tags["cost-center"] ? undefined : 'missing "cost-center" tag';
    },
  },
];

export function evaluate(plan: Plan, rules: Policy[], exceptions: Exception[], today = new Date()): Violation[] {
  const waived = (policyId: string, address: string) =>
    exceptions.some((e) => e.policyId === policyId && e.address === address && new Date(e.expires) > today);

  return (plan.resource_changes ?? []).flatMap((rc) =>
    rules
      .filter((p) => p.appliesTo(rc))
      .flatMap((p) => {
        const reason = p.check(rc);
        if (!reason || waived(p.id, rc.address)) return [];
        return [{ policyId: p.id, address: rc.address, severity: p.severity, message: reason }];
      }),
  );
}
```

pipeline चरण plan पढ़ता है, इसका मूल्यांकन करता है, हर खोज print करता है, और केवल `deny` पर विफल होता है:

```typescript
import { readFile } from "node:fs/promises";

const plan = JSON.parse(await readFile("plan.json", "utf8")) as Plan;
const exceptions = JSON.parse(await readFile("policy/exceptions.json", "utf8")) as Exception[];

const violations = evaluate(plan, policies, exceptions);
for (const v of violations) {
  console.log(`[${v.severity.toUpperCase()}] ${v.policyId} ${v.address}: ${v.message}`);
}

if (violations.some((v) => v.severity === "deny")) {
  console.error("Policy check failed. Fix the change or request a time-limited exception.");
  process.exitCode = 1;
}
```

नीतियाँ कोड हैं, इसलिए उन्हें किसी भी दूसरे कोड की तरह tests मिलते हैं:

```typescript
import { describe, expect, it } from "vitest";

describe("db-deletion-protection", () => {
  const change = (after: Record<string, unknown>): Plan => ({
    resource_changes: [{ address: "aws_db_instance.orders", type: "aws_db_instance", change: { actions: ["create"], after } }],
  });

  it("denies a database without deletion protection", () => {
    expect(evaluate(change({ deletion_protection: false }), policies, [])).toContainEqual(
      expect.objectContaining({ policyId: "db-deletion-protection", severity: "deny" }),
    );
  });

  it("honors an unexpired exception", () => {
    const waiver = { policyId: "db-deletion-protection", address: "aws_db_instance.orders", reason: "ephemeral load test", expires: "2099-01-01" };
    expect(evaluate(change({ deletion_protection: false }), policies, [waiver])).toEqual([]);
  });
});
```

## कब उपयोग करें

- कई टीमें infrastructure बदलती हैं या workloads deploy करती हैं, और केंद्रीय समीक्षा एक अड़चन या एक रबर स्टैम्प बन गई है।
- आपके पास ऐसे नियम हैं जो संरचित डेटा से तय किए जा सकते हैं: विन्यास मान, tags, क्षेत्र, network उजागर होना, image स्रोत।
- नियामक या ग्राहक आपसे यह प्रदर्शित करने को कहते हैं कि नियंत्रण लागू हैं, केवल दस्तावेज़ित नहीं।
- वही नियम कई platforms या लागू करने के बिंदुओं में लागू होना चाहिए।
- आपके यहाँ ऐसे बदलावों से incidents हुए हैं जिन्हें एक सरल नियम पकड़ लेता।

## कब उपयोग न करें

- उन निर्णयों के लिए जिन्हें ऐसे context की ज़रूरत है जिसे एक machine नहीं देख सकती, जैसे कि एक architecture एक व्यावसायिक ज़रूरत के लिए उपयुक्त है या नहीं। उनके लिए मनुष्यों को रखें।
- जब आपके नियम अभी अस्थिर हैं। साप्ताहिक बदलने वाली एक नीति को संहिताबद्ध करना उथल-पुथल बनाता है; इसके स्थिर होने तक इसे केवल-चेतावनी mode में चलाएँ।
- मुट्ठी भर संसाधनों वाली एक छोटी टीम के लिए, जहाँ pull request template में एक checklist सस्ती है।
- सुरक्षित defaults के विकल्प के रूप में। अगर एक platform module default रूप से encrypted, निजी संसाधन बनाता है, तो वह असुरक्षित को अस्वीकार करने वाली एक नीति से बेहतर है; [फ़ेल-सेफ़ डिफ़ॉल्ट](../फ़ेल-सेफ़-डिफ़ॉल्ट/) देखें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| हर बदलाव पर सुसंगत, तत्काल निर्णय | नीतियाँ कोड हैं और उन्हें स्वामित्व, testing, और रखरखाव चाहिए |
| feedback pull request में आता है, audit में नहीं | Rego जैसी policy भाषाओं की एक सीखने की वक्र है |
| नियम versioned, समीक्षित, और auditable हैं | शोरगुल वाली या अपारदर्शी नीतियाँ टीमों को उनके आसपास काम करने को प्रेरित करती हैं |
| वही नियम कई लागू करने के बिंदुओं पर चलता है | नियम केवल वह डेटा देखते हैं जो उन्हें दिया जाता है; अंतराल अदृश्य हैं |
| मौन के बजाय स्पष्ट, समाप्त होने वाले अपवाद | केंद्रीय policy टीमें एक नई अड़चन बन सकती हैं |

केंद्रीय तनाव सख़्ती और प्रवाह के बीच है। हर नीति जो रोकती है ग़लतियों की एक श्रेणी को रोकती है और कुछ वैध बदलाव को भी रोकती है जिसका लेखक ने अनुमान नहीं लगाया। नीतियाँ भरोसा कमाती हैं जब उनके संदेश सटीक हों, जब वे चेतावनी mode में शुरू होकर deny तक बढ़ें, और जब अपवाद माँगना आसान हो और स्वचालित रूप से समाप्त हों। झूठे सकारात्मकों को नीति में bugs मानें, उपयोगकर्ता की समस्या नहीं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **बाईं ओर खिसकाएँ, फिर दाईं ओर लागू करें।** तेज़ feedback के लिए pull requests में नीतियाँ चलाएँ, और फिर से admission या deploy समय पर, क्योंकि pipelines bypass की जा सकती हैं।
- **संदेश उस व्यक्ति के लिए लिखें जो उन्हें पढ़ेगा।** बताएँ कि क्या ग़लत है, नियम क्यों मौजूद है, और इसे कैसे ठीक करें। policy source से link करें।
- **नीतियों को version करें और pin करें।** pipelines को एक ज्ञात policy संस्करण का मूल्यांकन करना चाहिए, ताकि एक policy बदलाव चेतावनी के बिना असंबंधित builds न तोड़े।
- **गंभीरता स्तर उपयोग करें।** नए नियमों को चेतावनियों के रूप में प्रस्तुत करें, मापें कि वे कितनी बार चलते हैं, फिर उन्हें अस्वीकृतियों तक बढ़ाएँ।
- **अपवादों को डेटा बनाएँ।** उन्हें एक स्वामी और समाप्ति के साथ version control में रखें, और उन पर रिपोर्ट करें; एक अपवाद सूची जो केवल बढ़ती है एक संकेत है।
- **दोनों दिशाएँ परखें।** हर नीति को कम से कम एक input चाहिए जो पास हो और एक जो विफल हो, जैसा उदाहरण में।
- **access control से अलग करें।** policy as code किसी भी नियम के लिए एक delivery प्रथा है। [एट्रिब्यूट-आधारित एक्सेस कंट्रोल](../एट्रिब्यूट-आधारित-एक्सेस-कंट्रोल/) और [रोल-आधारित एक्सेस कंट्रोल](../रोल-आधारित-एक्सेस-कंट्रोल/) authorization निर्णयों के मॉडल हैं, जिन्हें Open Policy Agent और Cedar जैसे policy engines भी लागू कर सकते हैं। अंतर उद्देश्य है: बदलावों का शासन बनाम अनुरोध समय पर कौन क्या कर सकता है।
- **runtime न भूलें।** consoles, पुरानी pipelines, या दूसरे खातों द्वारा बने संसाधन कभी आपकी pull request जाँचों से नहीं गुज़रते। उन्हीं नियमों से चलती state scan करें।

## ज्ञात उपयोग

- ओपन पॉलिसी एजेंट, एक CNCF graduated project, Rego में लिखी नीतियों का मूल्यांकन करता है और pipelines, API gateways, और Kubernetes में उपयोग होता है।
- कॉनटेस्ट Terraform plans और Kubernetes manifests जैसी संरचित विन्यास files के विरुद्ध Open Policy Agent नीतियाँ चलाता है।
- ओपीए गेटकीपर और काइवर्नो Kubernetes admission controllers के रूप में नीतियाँ लागू करते हैं।
- हैशीकॉर्प Sentinel Terraform Cloud और दूसरे HashiCorp products में नीतियाँ लागू करता है।
- एज़्योर पॉलिसी और AWS Config rules घोषित नियमों के विरुद्ध cloud संसाधनों का निरंतर मूल्यांकन करते हैं।
- सीडार authorization निर्णयों के लिए AWS की एक open source policy भाषा है।

## संबंधित पैटर्न

- [इन्फ्रास्ट्रक्चर ऐज़ कोड](../इन्फ्रास्ट्रक्चर-ऐज़-कोड/): machine-पठनीय बदलाव उत्पन्न करता है जिनका नीतियाँ मूल्यांकन करती हैं।
- [GitOps](../gitops/): नीतियाँ विन्यास repository के pull requests पर और cluster में admission पर चलती हैं।
- [पॉलिसी एन्फ़ोर्समेंट पॉइंट](../पॉलिसी-एन्फ़ोर्समेंट-पॉइंट/): वह घटक जो एक निर्णय माँगता और लागू करता है; policy as code निर्णय तर्क देता है।
- [एट्रिब्यूट-आधारित एक्सेस कंट्रोल](../एट्रिब्यूट-आधारित-एक्सेस-कंट्रोल/): एक authorization मॉडल जो अक्सर उन्हीं engines से लागू होता है।
- [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/): policy जाँचें चलाने की सबसे सामान्य जगह।
- [फ़ेल-सेफ़ डिफ़ॉल्ट](../फ़ेल-सेफ़-डिफ़ॉल्ट/): default द्वारा रोकथाम, नीति द्वारा पता लगाने का पूरक।
- [डिफ़ेंस इन डेप्थ](../डिफ़ेंस-इन-डेप्थ/): कई लागू करने के बिंदु एक परतदार रक्षा हैं।
- [ऑडिट ट्रेल](../ऑडिट-ट्रेल/): policy निर्णय और अपवाद audit सबूत हैं।

## संदर्भ और आगे पढ़ने के लिए

- Open Policy Agent दस्तावेज़ीकरण। <https://www.openpolicyagent.org/docs>
- Open Policy Agent, “Terraform” (Terraform plans परखने के लिए OPA का उपयोग)। <https://www.openpolicyagent.org/docs/terraform>
- Jimmy Ray, *Policy as Code: Improving Cloud Native Security*, O'Reilly Media, 2024।
- HashiCorp, “JSON output format”, Terraform दस्तावेज़ीकरण। <https://developer.hashicorp.com/terraform/internals/json-format>
- HashiCorp, Sentinel दस्तावेज़ीकरण। <https://developer.hashicorp.com/sentinel>
- Kubernetes दस्तावेज़ीकरण, “Admission Control in Kubernetes”। <https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/>
- Microsoft, “Overview of Azure Policy”, Microsoft Learn। <https://learn.microsoft.com/en-us/azure/governance/policy/overview>
- Conftest दस्तावेज़ीकरण। <https://www.conftest.dev/>
- Kief Morris, *Infrastructure as Code: Dynamic Systems for the Cloud Age*, दूसरा संस्करण, O'Reilly Media, 2020।
