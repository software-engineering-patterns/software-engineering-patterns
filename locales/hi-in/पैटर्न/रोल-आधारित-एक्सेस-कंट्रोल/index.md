---
title: रोल-आधारित एक्सेस कंट्रोल
slug: रोल-आधारित-एक्सेस-कंट्रोल
category: security
kind: pattern
summary: कार्य भूमिकाओं को दर्शाने वाले नामित roles को अनुमतियाँ दें, फिर उपयोगकर्ताओं को roles दें, ताकि पहुँच इस बात का अनुसरण करे कि लोग क्या करते हैं, न कि वे कौन हैं।
aliases:
  - भूमिका-आधारित पहुँच नियंत्रण
  - रोल-बेस्ड एक्सेस कंट्रोल
  - आरबीएसी
  - Role-Based Access Control
  - RBAC
  - Role-based security
tags:
  - authorization
  - access-control
  - identity
  - enterprise
related:
  - एट्रिब्यूट-आधारित-एक्सेस-कंट्रोल
  - रिलेशनशिप-आधारित-एक्सेस-कंट्रोल
  - पॉलिसी-एन्फ़ोर्समेंट-पॉइंट
  - न्यूनतम-विशेषाधिकार-का-सिद्धांत
  - विशेषाधिकार-का-पृथक्करण
  - मल्टीटेनेंसी
  - ऑडिट-ट्रेल
---
# रोल-आधारित एक्सेस कंट्रोल

## सारांश

Role-based access control (RBAC) उपयोगकर्ताओं और अनुमतियों के बीच नामित roles की एक परत रखता है। administrators कार्य भूमिकाओं (“support agent”, “warehouse manager”) से मेल खाने वाले roles परिभाषित करते हैं, roles से अनुमतियाँ जोड़ते हैं, और उपयोगकर्ताओं को roles सौंपते हैं; एक उपयोगकर्ता एक operation कर सकता है अगर उनका कोई भी role इसे देता है। यह व्यावसायिक software में सबसे व्यापक रूप से तैनात [authorization](https://en.wikipedia.org/wiki/Authorization) मॉडल है क्योंकि यह उससे मेल खाता है जैसे संगठन पहले से ज़िम्मेदारी के बारे में सोचते हैं।

## अन्य नाम

आरबीएसी (RBAC), भूमिका-आधारित सुरक्षा (role-based security)। मॉडल को David Ferraiolo और Richard Kuhn ने 1992 में NIST पर औपचारिक बनाया और 2004 में ANSI INCITS 359 के रूप में मानकीकृत किया गया।

## उद्देश्य

पहुँच निर्णयों को संगठनात्मक पैमाने पर प्रबंधनीय बनाएँ, उन्हें स्थिर कार्य भूमिकाओं के रूप में व्यक्त करके, ताकि भर्ती, स्थानांतरण, और प्रस्थान सैकड़ों अलग-अलग अनुमतियों के बजाय मुट्ठी भर role assignments बदलें।

## समस्या

एक थोक वितरक का ऑर्डर प्रबंधन सिस्टम प्रति-उपयोगकर्ता अनुमतियों के साथ शुरू हुआ। हर कर्मचारी के पास checkboxes की एक पंक्ति थी: `orders.view`, `orders.refund`, `inventory.adjust`, `pricing.edit`, और चालीस और। जब Maria returns टीम में शामिल हुई, तो एक administrator ने एक सहकर्मी से checkboxes कॉपी किए। जब वह एक वर्ष बाद purchasing में गई, तो किसी ने purchasing अनुमतियाँ जोड़ीं और किसी ने returns वाली नहीं हटाईं।

तीन वर्षों में, auditors दो प्रश्न पूछते हैं। “कौन $10,000 से अधिक के refunds जारी कर सकता है?” के लिए हर उपयोगकर्ता के checkboxes scan करने होंगे। “यह purchasing clerk refunds को अनुमोदित क्यों कर सकता है?” का कोई उत्तर नहीं जो किसी को याद हो। अनुमति फैलाव (कभी-कभी privilege creep कहा जाता है) ने दर्जनों लोगों को ऐसे अधिकारों के साथ छोड़ दिया है जिनकी उन्हें अब ज़रूरत नहीं, और अगले नए कर्मचारी को वही मिलेगा जो उनके template सहकर्मी ने संयोग से जमा किया। checklist मॉडल उपयोगकर्ताओं गुणा अनुमतियों के साथ बढ़ता है, और कोई उस आकार की matrix के बारे में तर्क नहीं कर सकता।

## संदर्भ और प्रभावी कारक

- **संगठन कार्य भूमिकाओं में सोचते हैं।** managers “returns टीम को ऑर्डर refund करने हैं” प्रति व्यक्ति 40 checkboxes की समीक्षा से कहीं आसानी से कह सकते हैं।
- **लोग नौकरियाँ बदलने से अधिक बार नौकरियाँ बदलते हैं।** “returns agent” कहे जाने वाले कर्तव्यों का समूह वर्षों तक स्थिर है; उसमें लोग नहीं।
- **auditors को उत्तर योग्य प्रश्न चाहिए।** “refund अनुमति किसके पास है, और किस role के ज़रिए?” का एक तेज़, सिद्ध करने योग्य उत्तर होना चाहिए।
- **न्यूनतम विशेषाधिकार।** हर उपयोगकर्ता को केवल वे अधिकार रखने चाहिए जो उनके वर्तमान कर्तव्यों को चाहिए ([न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/) देखें)।
- **कर्तव्यों का पृथक्करण।** कुछ संयोजन, जैसे एक vendor बनाना और उस vendor को भुगतान अनुमोदित करना, एक व्यक्ति पर नहीं आने चाहिए।
- **संदर्भ कभी-कभी मायने रखता है।** “managers refunds अनुमोदित कर सकते हैं, लेकिन केवल अपने क्षेत्र के लिए” एक शुद्ध role जाँच में फिट नहीं होता।
- **सरलता।** developers को एक जाँच चाहिए जिसे वे बिना दूरस्थ round trip या policy भाषा के हर जगह बुला सकें।

## समाधान

**roles** को assignment की इकाई के रूप में प्रस्तुत करें। अनुमतियाँ केवल roles को दी जाती हैं; उपयोगकर्ता केवल roles के ज़रिए अनुमतियाँ पाते हैं। प्राधिकरण प्रश्न बन जाता है: क्या इस उपयोगकर्ता को सौंपा कोई role यह अनुमति रखता है?

NIST मॉडल चार स्तर परिभाषित करता है, और अधिकांश सिस्टम पहले दो या तीन उपयोग करते हैं:

- **Core RBAC**: उपयोगकर्ता, roles, अनुमतियाँ (operation और object प्रकार), user-to-role assignments, role-to-permission assignments, और sessions जिनमें एक उपयोगकर्ता अपने कुछ roles सक्रिय करता है।
- **Hierarchical RBAC**: roles दूसरे roles से विरासत पाते हैं, इसलिए “returns lead” में वह सब शामिल है जो “returns agent” के पास है, और अधिक।
- **Static separation of duty**: बाधाएँ जो एक ही उपयोगकर्ता को परस्पर विरोधी roles सौंपना वर्जित करती हैं।
- **Dynamic separation of duty**: बाधाएँ जो एक ही session में परस्पर विरोधी roles सक्रिय करना वर्जित करती हैं, भले ही उपयोगकर्ता के पास दोनों हों।

प्रतिभागी हैं:

- **उपयोगकर्ता**: एक व्यक्ति या सर्विस पहचान।
- **Role**: संगठन द्वारा परिभाषित एक नामित कार्य भूमिका।
- **अनुमति**: एक प्रकार के संसाधन पर एक अनुमोदित operation, जैसे `refund:approve`।
- **Assignments**: दो many-to-many संबंध, user to role और role to permission।
- **प्राधिकरण जाँच**: एक फ़ंक्शन, आमतौर पर एक [पॉलिसी एन्फ़ोर्समेंट पॉइंट](../पॉलिसी-एन्फ़ोर्समेंट-पॉइंट/) पर बुलाया, जो “क्या यह उपयोगकर्ता यह कर सकता है?” का उत्तर देता है।

RBAC संसाधन प्रकारों पर operations के बारे में प्रश्नों का उत्तर देता है। यह, अपने आप, नहीं कहता कि एक उपयोगकर्ता कौन से अलग-अलग ऑर्डर छू सकता है। tenant, क्षेत्र, या स्वामित्व द्वारा सीमित करना आमतौर पर एक संसाधन तक सीमित role assignments (जैसे “क्षेत्र EU का manager”) से या RBAC को attributes या संबंधों के साथ जोड़कर जोड़ा जाता है।

## संरचना

```mermaid
classDiagram
    class User {
      id
    }
    class Role {
      name
      inherits: Role[]
    }
    class Permission {
      action
      resourceType
    }
    class RoleAssignment {
      scope
    }
    User "1" --> "*" RoleAssignment
    RoleAssignment "*" --> "1" Role
    Role "*" --> "*" Permission : grants
    Role "*" --> "*" Role : inherits
```

एक उपयोगकर्ता role assignments रखता है, वैकल्पिक रूप से एक tenant या क्षेत्र जैसे एक scope तक सीमित। हर role अनुमतियों का एक समूह देता है और कनिष्ठ roles की अनुमतियाँ विरासत में पा सकता है। जाँच समय पर सिस्टम उपयोगकर्ता के roles को पदानुक्रम के ज़रिए विस्तारित करता है, उनकी अनुमतियों का संघ बनाता है, और अनुरोधित वाली खोजता है। हर उत्तर को एक पथ के रूप में समझाया जा सकता है: उपयोगकर्ता, assignment, role, शायद विरासत में मिला role, अनुमति।

## उदाहरण

यह TypeScript मॉडल role पदानुक्रम, tenant-सीमित assignments, static separation of duty, और audits के लिए व्याख्याओं का समर्थन करता है। अनुमतियाँ typed string literals हैं इसलिए एक typo compile समय पर विफल होता है।

```typescript
type Permission =
  | "order:view"
  | "order:edit"
  | "refund:request"
  | "refund:approve"
  | "vendor:create"
  | "payment:approve"
  | "inventory:adjust";

interface RoleDefinition {
  name: string;
  permissions: readonly Permission[];
  inherits?: readonly string[];
}

interface RoleAssignment {
  userId: string;
  role: string;
  tenantId: string; // assignments are scoped to one tenant
}

export class AccessDeniedError extends Error {
  constructor(userId: string, permission: Permission, tenantId: string) {
    super(`User ${userId} lacks ${permission} in tenant ${tenantId}`);
    this.name = "AccessDeniedError";
  }
}

export class RoleCatalog {
  private readonly roles = new Map<string, RoleDefinition>();
  private readonly expanded = new Map<string, ReadonlySet<Permission>>();

  constructor(
    definitions: readonly RoleDefinition[],
    private readonly conflicts: readonly [string, string][] = [],
  ) {
    for (const def of definitions) this.roles.set(def.name, def);
    for (const def of definitions) this.expanded.set(def.name, this.expand(def.name, new Set()));
  }

  permissionsOf(role: string): ReadonlySet<Permission> {
    const perms = this.expanded.get(role);
    if (!perms) throw new Error(`Unknown role ${role}`);
    return perms;
  }

  checkSeparationOfDuty(roles: readonly string[]): void {
    for (const [a, b] of this.conflicts) {
      if (roles.includes(a) && roles.includes(b)) {
        throw new Error(`Roles ${a} and ${b} may not be held by the same user`);
      }
    }
  }

  private expand(role: string, visiting: Set<string>): Set<Permission> {
    if (visiting.has(role)) throw new Error(`Role hierarchy cycle at ${role}`);
    const def = this.roles.get(role);
    if (!def) throw new Error(`Unknown role ${role}`);
    visiting.add(role);
    const result = new Set<Permission>(def.permissions);
    for (const parent of def.inherits ?? []) {
      for (const p of this.expand(parent, visiting)) result.add(p);
    }
    visiting.delete(role);
    return result;
  }
}

export class RoleBasedAuthorizer {
  private readonly assignments: RoleAssignment[] = [];

  constructor(private readonly catalog: RoleCatalog) {}

  assign(assignment: RoleAssignment): void {
    const current = this.rolesOf(assignment.userId, assignment.tenantId);
    this.catalog.checkSeparationOfDuty([...current, assignment.role]);
    this.catalog.permissionsOf(assignment.role); // throws on unknown role
    this.assignments.push(assignment);
  }

  revoke(userId: string, role: string, tenantId: string): void {
    const i = this.assignments.findIndex(
      (a) => a.userId === userId && a.role === role && a.tenantId === tenantId,
    );
    if (i >= 0) this.assignments.splice(i, 1);
  }

  can(userId: string, permission: Permission, tenantId: string): boolean {
    return this.explain(userId, permission, tenantId) !== undefined;
  }

  demand(userId: string, permission: Permission, tenantId: string): void {
    if (!this.can(userId, permission, tenantId)) {
      throw new AccessDeniedError(userId, permission, tenantId);
    }
  }

  /** Returns the role that grants the permission, for audit logs. */
  explain(userId: string, permission: Permission, tenantId: string): string | undefined {
    return this.rolesOf(userId, tenantId).find((r) => this.catalog.permissionsOf(r).has(permission));
  }

  holdersOf(permission: Permission, tenantId: string): string[] {
    return [
      ...new Set(
        this.assignments
          .filter((a) => a.tenantId === tenantId && this.catalog.permissionsOf(a.role).has(permission))
          .map((a) => a.userId),
      ),
    ];
  }

  private rolesOf(userId: string, tenantId: string): string[] {
    return this.assignments.filter((a) => a.userId === userId && a.tenantId === tenantId).map((a) => a.role);
  }
}
```

ऑर्डर सर्विस में उपयोग। role परिभाषाएँ कोड की तरह समीक्षित configuration में रहती हैं, और सर्विस अनुमतियाँ जाँचती है, कभी role नाम नहीं।

```typescript
const catalog = new RoleCatalog(
  [
    { name: "returns-agent", permissions: ["order:view", "refund:request"] },
    { name: "returns-lead", permissions: ["refund:approve"], inherits: ["returns-agent"] },
    { name: "purchasing-clerk", permissions: ["order:view", "vendor:create"] },
    { name: "accounts-payable", permissions: ["payment:approve"] },
  ],
  [["purchasing-clerk", "accounts-payable"]], // create vendor and pay vendor must be split
);

const authz = new RoleBasedAuthorizer(catalog);
authz.assign({ userId: "maria", role: "returns-lead", tenantId: "acme-wholesale" });
authz.assign({ userId: "dev", role: "purchasing-clerk", tenantId: "acme-wholesale" });

async function approveRefund(userId: string, tenantId: string, refundId: string): Promise<void> {
  authz.demand(userId, "refund:approve", tenantId);
  console.info(`refund ${refundId} approved by ${userId} via ${authz.explain(userId, "refund:approve", tenantId)}`);
  // ...mark the refund approved and publish an event
}

await approveRefund("maria", "acme-wholesale", "rf-1009"); // allowed via returns-lead
console.log(authz.holdersOf("refund:approve", "acme-wholesale")); // ["maria"]

try {
  authz.assign({ userId: "dev", role: "accounts-payable", tenantId: "acme-wholesale" });
} catch (e) {
  console.warn((e as Error).message); // separation of duty violation
}
```

ध्यान दें कि `approveRefund` `returns-lead` के लिए नहीं, `refund:approve` के लिए पूछता है। कोड में role नाम जाँचना (`if (user.role === "admin")`) संगठन चार्ट को source में जोड़ देता है, और हर पुनर्गठन एक deployment बन जाता है।

## कब उपयोग करें

- पहुँच कार्य भूमिका का अनुसरण करती है, और कार्य भूमिकाएँ उचित रूप से स्थिर और कम (दसियों, हज़ारों नहीं) हैं।
- administrators जो developers नहीं हैं उन्हें एक उपयोगकर्ता interface के ज़रिए पहुँच देनी और रद्द करनी है।
- आपको “कौन भुगतान अनुमोदित कर सकता है, और क्यों?” जैसे audit प्रश्नों का जल्दी उत्तर देना है।
- आपको SOX या PCI DSS जैसी अनुपालन व्यवस्थाओं के लिए कर्तव्य-पृथक्करण बाधाएँ चाहिए।
- आपका platform ग्राहकों को पहुँच नियंत्रण उजागर करता है, जो परिचित role नामों (Viewer, Editor, Admin) की अपेक्षा करते हैं।

## कब उपयोग न करें

- निर्णय विशिष्ट संसाधन या अनुरोध के गुणों पर निर्भर हैं: record का वर्गीकरण, राशि, दिन का समय, उपयोगकर्ता का स्थान। [एट्रिब्यूट-आधारित एक्सेस कंट्रोल](../एट्रिब्यूट-आधारित-एक्सेस-कंट्रोल/) उपयोग करें, संभवतः roles के साथ।
- पहुँच उपयोगकर्ताओं के बीच स्वामित्व और साझाकरण का अनुसरण करती है, जैसे एक सहकर्मी के साथ साझा दस्तावेज़ या उनकी सामग्री द्वारा विरासत में मिले folders। [रिलेशनशिप-आधारित एक्सेस कंट्रोल](../रिलेशनशिप-आधारित-एक्सेस-कंट्रोल/) उपयोग करें।
- आप `refund-approver-eu-under-5000` जैसे roles बनाते पाते हैं। वह role विस्फोट है, और इसका मतलब है कि attributes निर्णय में होने चाहिए।
- एक third-party app को एक उपयोगकर्ता के अधिकारों का एक उपसमूह चाहिए। वह [डेलिगेटेड ऑथराइज़ेशन](../डेलिगेटेड-ऑथराइज़ेशन/) है, जो नीचे उपयोग किए किसी भी मॉडल को संकीर्ण करता है।
- एक administrator और बाक़ी सब बराबर वाला एक छोटा app। एक अकेला boolean ईमानदार है; एक role framework औपचारिकता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| उससे मेल खाता है जैसे संगठन ज़िम्मेदारी का वर्णन करते हैं | विस्तारों के बिना संसाधन या संदर्भ पर शर्तें व्यक्त नहीं कर सकता |
| सस्ती, स्थानीय, तेज़ जाँचें | role विस्फोट जब roles का उपयोग attributes encode करने के लिए होता है |
| आसान auditing: अनुमतियाँ प्रति role समीक्षित होती हैं, प्रति उपयोगकर्ता नहीं | समय-समय पर समीक्षा न हो तो roles वास्तविकता से भटकते हैं |
| जुड़ने, बदलने, और छोड़ने वाले कुछ assignments बदलते हैं | मोटा: “editor” अक्सर किसी एक कार्य की ज़रूरत से अधिक देता है |
| कर्तव्य-पृथक्करण बाधाओं का समर्थन करता है | कोड में लीक role नाम पुनर्गठनों को deployments में बदलते हैं |
| administrators और auditors द्वारा व्यापक रूप से समझा जाता है | scoping (प्रति tenant, प्रति project) शुरुआत से डिज़ाइन में होनी चाहिए |

केंद्रीय तनाव सरलता और सटीकता के बीच है। मुट्ठी भर व्यापक roles प्रशासित और audit करने में आसान हैं, लेकिन हर उपयोगकर्ता की ज़रूरत से अधिक देते हैं। roles को least privilege के लिए पर्याप्त सटीक बनाना उन्हें तब तक गुणा करता है जब तक administrators `orders-editor-limited` को `orders-editor-restricted` से अलग नहीं बता पाते, और audit लाभ ग़ायब हो जाता है। roles को वास्तविक कार्य भूमिकाओं से संरेखित रखें, assignments को tenant या project द्वारा सीमित करें, और वास्तव में संदर्भगत शर्तों को अधिक roles के बजाय attributes में ले जाएँ।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **application कोड में अनुमतियाँ जाँचें, roles नहीं।** roles डेटा हैं; अनुमतियाँ कोड और policy के बीच अनुबंध हैं।
- **assignments को सीमित करें** पहले दिन से एक tenant, project, या संगठन इकाई तक। एक global role table में बाद में scope जोड़ना दर्दनाक है ([मल्टीटेनेंसी](../मल्टीटेनेंसी/) देखें)।
- **समय-समय पर समीक्षा करें।** पहुँच पुनर्प्रमाणन (managers हर तिमाही हर अधीनस्थ के roles की पुष्टि करते हुए) privilege creep के विरुद्ध मानक बचाव है।
- **हर निर्णय का पथ log करें** (उपयोगकर्ता, role, अनुमति) एक [ऑडिट ट्रेल](../ऑडिट-ट्रेल/) में ताकि “इसकी अनुमति क्यों दी गई?” का एक उत्तर हो।
- **बंद विफल हों।** अज्ञात roles, अनुपस्थित assignments, और catalog लोड करने में त्रुटियों को अस्वीकार करना चाहिए ([फ़ेल-सेफ़ डिफ़ॉल्ट](../फ़ेल-सेफ़-डिफ़ॉल्ट/) देखें)।
- **पदानुक्रम पर नज़र रखें।** गहरी विरासत श्रृंखलाएँ यह देखना कठिन बनाती हैं कि एक role क्या देता है। इसे उथला रखें और विस्तारित अनुमति समूहों को लोड समय पर गणना करें, जैसा उदाहरण करता है।
- **policy को डेटा के रूप में परखें:** हर role के लिए, उन अनुमतियों के सटीक समूह को assert करें जिनमें यह विस्तारित होता है, ताकि एक parent role में बदलाव समीक्षा में दिखे।

## ज्ञात उपयोग

- कुबेरनेटीज़ RBAC, `Role`, `ClusterRole`, `RoleBinding`, और `ClusterRoleBinding` objects के साथ जो namespaces या पूरे cluster तक सीमित हैं।
- एज़्योर RBAC, जो management group, subscription, resource group, या resource scope पर principals को अंतर्निहित या कस्टम role परिभाषाएँ सौंपता है।
- पोस्टग्रेएसक्यूएल roles, जो उपयोगकर्ताओं और समूहों दोनों के रूप में कार्य करते हैं और डेटाबेस objects पर विशेषाधिकार देते हैं।
- अधिकांश SaaS उत्पाद (GitHub संगठन, Atlassian उत्पाद, Salesforce profiles और permission sets) अपने administrators को role-आधारित मॉडल उजागर करते हैं।

## संबंधित पैटर्न

- [एट्रिब्यूट-आधारित एक्सेस कंट्रोल](../एट्रिब्यूट-आधारित-एक्सेस-कंट्रोल/): विषय, संसाधन, और वातावरण के attributes पर निर्णय लेता है; एक role कई में से सिर्फ़ एक attribute हो सकता है।
- [रिलेशनशिप-आधारित एक्सेस कंट्रोल](../रिलेशनशिप-आधारित-एक्सेस-कंट्रोल/): “स्वामी” या “संपादित कर सकने वाले समूह का सदस्य” जैसे graph संबंधों पर निर्णय लेता है।
- [पॉलिसी एन्फ़ोर्समेंट पॉइंट](../पॉलिसी-एन्फ़ोर्समेंट-पॉइंट/): जहाँ हर अनुरोध पर RBAC जाँच लागू होती है।
- [न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/): वह लक्ष्य जिसकी RBAC सेवा करता है, और यह मापने का पैमाना कि क्या roles बहुत व्यापक हैं।
- [विशेषाधिकार का पृथक्करण](../विशेषाधिकार-का-पृथक्करण/): कर्तव्य-पृथक्करण बाधाओं के पीछे का सिद्धांत।
- [मल्टीटेनेंसी](../मल्टीटेनेंसी/): tenant-सीमित role assignments वह सामान्य तरीक़ा है जिससे RBAC multitenant सिस्टमों से मिलता है।
- [ऑडिट ट्रेल](../ऑडिट-ट्रेल/): दर्ज करता है कि किसने क्या किया और किस role के ज़रिए।

## संदर्भ और आगे पढ़ने के लिए

- David F. Ferraiolo और D. Richard Kuhn, “Role-Based Access Controls”, Proceedings of the 15th National Computer Security Conference, 1992।
- Ravi S. Sandhu, Edward J. Coyne, Hal L. Feinstein, और Charles E. Youman, “Role-Based Access Control Models”, *IEEE Computer*, खंड 29, अंक 2, 1996। <https://doi.org/10.1109/2.485845>
- Ravi Sandhu, David Ferraiolo, और Richard Kuhn, “The NIST Model for Role-Based Access Control: Towards a Unified Standard”, Proceedings of the Fifth ACM Workshop on Role-Based Access Control, 2000।
- David F. Ferraiolo, D. Richard Kuhn, और Ramaswamy Chandramouli, *Role-Based Access Control*, दूसरा संस्करण, Artech House, 2007।
- NIST Computer Security Resource Center, “Role Based Access Control” project। <https://csrc.nist.gov/projects/role-based-access-control>
- Kubernetes दस्तावेज़ीकरण, “Using RBAC Authorization”। <https://kubernetes.io/docs/reference/access-authn-authz/rbac/>
- Microsoft, “What is Azure role-based access control (Azure RBAC)?”, Microsoft Learn। <https://learn.microsoft.com/en-us/azure/role-based-access-control/overview>
- OWASP, “Authorization Cheat Sheet”, OWASP Cheat Sheet Series। <https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html>
- Wikipedia, “Role-based access control”। <https://en.wikipedia.org/wiki/Role-based_access_control>
