---
title: सॉफ़्ट डिलीट
slug: सॉफ़्ट-डिलीट
category: data
kind: pattern
summary: एक record को हटाने के बजाय एक flag या timestamp से हटाया हुआ चिह्नित करें, ताकि वह सामान्य उपयोग से ग़ायब हो जाए लेकिन फिर भी बाद में पुनर्स्थापित, audit, या साफ़ किया जा सके।
aliases:
  - सॉफ़्ट डिलीट
  - तार्किक विलोपन
  - लॉजिकल डिलीट
  - टूम्बस्टोनिंग
  - Soft Delete
  - Logical Delete
  - Logical Deletion
  - Tombstoning
tags:
  - persistence
  - databases
  - data-retention
  - auditing
related:
  - टेम्पोरल-टेबल
  - ऑडिट-ट्रेल
  - रिपॉज़िटरी
  - इवेंट-सोर्सिंग
  - चेंज-डेटा-कैप्चर
  - बाइटेम्पोरल-डेटा
  - मटीरियलाइज़्ड-व्यू
---
# सॉफ़्ट डिलीट

## सारांश

soft delete `DELETE` को एक update से बदलता है जो पंक्ति को हटाई हुई चिह्नित करता है, आमतौर पर एक `deleted_at` timestamp सेट करके। हर सामान्य query फिर चिह्नित पंक्तियों को बाहर छानती है, इसलिए उपयोगकर्ताओं के लिए record चला गया है, जबकि डेटा undo, support जाँचों, और referential संगति के लिए उपलब्ध रहता है। एक अलग, जान-बूझकर प्रक्रिया डेटा को वास्तव में हटाती है जब retention नियम कहते हैं कि उसे जाना होगा।

## अन्य नाम

तार्किक विलोपन (logical delete, logical deletion), टूम्बस्टोनिंग (tombstoning)। “tombstone” उस संबंधित चिह्नक का भी नाम है जो Cassandra जैसे वितरित भंडार लिखते हैं ताकि deletes replicas के बीच प्रसारित हों; [tombstones](https://en.wikipedia.org/wiki/Tombstone_(data_store)) देखें। वह चिह्नक replication के लिए मौजूद है, undo के लिए नहीं।

## उद्देश्य

उपयोगकर्ताओं और सिस्टमों को डेटा को तुरंत और अपरिवर्तनीय रूप से नष्ट किए बिना records “हटाने” दें, जबकि हटाए records को रोज़मर्रा के reads से बाहर रखें।

## समस्या

एक project management उपकरण ग्राहकों को projects हटाने देता है। एक project में tasks, टिप्पणियाँ, attachments, और समय प्रविष्टियाँ हैं, और invoices उन समय प्रविष्टियों को संदर्भित करते हैं। एक सोमवार एक ग्राहक का administrator ग़लत project हटा देता है, वह जिसमें छह महीने का काम है, और एक तत्काल ticket दर्ज करता है। एक कठोर `DELETE ... CASCADE` के साथ, पंक्तियाँ चली गईं। वापसी का एकमात्र रास्ता कल रात के डेटाबेस backup को एक scratch वातावरण में पुनर्स्थापित करना, एक tenant की पंक्तियाँ निकालना, और उन्हें production में फिर से चलाना है, यह आशा करते हुए कि कुछ भी उन पहचानकर्ताओं को संदर्भित नहीं करता जो तब से पुनः उपयोग हुए। एक इंजीनियर को इसमें दिन का अधिकांश हिस्सा लगता है, और backup और विलोपन के बीच post की गई टिप्पणियाँ वैसे भी खो जाती हैं।

दूसरे दबाव जमा होते हैं। finance को invoices को उन समय प्रविष्टियों की ओर इंगित करते रहना चाहिए जिनका उन्होंने bill किया, एक project बंद होने के बाद भी। support “इसे किसने, और कब हटाया?” का उत्तर देना चाहता है। analytics उन projects को गिनना चाहता है जो बनाए गए और फिर छोड़ दिए गए। एक कठोर delete इनमें से किसी प्रश्न का उत्तर नहीं देता, क्योंकि प्रमाण ही वह चीज़ है जो हटाई गई।

## संदर्भ और प्रभावी कारक

- **ग़लतियाँ होती हैं।** उपयोगकर्ता ग़लत चीज़ हटाते हैं, और एक “undo” या एक कूड़ेदान एक सुविधा है जिसकी लोग अपेक्षा करते हैं।
- **दूसरे records इसे संदर्भित करते हैं।** [Referential integrity](https://en.wikipedia.org/wiki/Referential_integrity) और व्यावसायिक इतिहास (invoices, audit logs, भेजे ऑर्डर) संदर्भित पंक्ति के मौजूद रहने पर निर्भर करते हैं।
- **हटाया हुआ हटाया हुआ दिखना चाहिए।** हर सूची, खोज, गिनती, विशिष्टता नियम, और API प्रतिक्रिया को सहमत होना होगा कि record चला गया है, वरना उपयोगकर्ता भूत देखते हैं।
- **गोपनीयता क़ानून कभी-कभी वास्तविक मिटाने की आवश्यकता करता है।** EU General Data Protection Regulation (GDPR) जैसे नियम लोगों को एक [right to erasure](https://en.wikipedia.org/wiki/Right_to_be_forgotten) देते हैं। “हटाए” व्यक्तिगत डेटा को हमेशा के लिए रखना एक अनुपालन विफलता हो सकता है।
- **tables और indexes बढ़ते हैं।** कभी न हटाई पंक्तियाँ queries धीमी करती हैं और भंडारण लागत लेती हैं।
- **डेवलपर filters भूल जाते हैं।** हर हाथ से लिखी query हटाई पंक्तियाँ लीक करने का एक मौक़ा है।

## समाधान

table में एक nullable `deleted_at` timestamp (और अक्सर `deleted_by`) जोड़ें। एक record हटाना उन columns को सेट करता है; पुनर्स्थापित करना उन्हें साफ़ करता है। सभी application reads एक ऐसी परत से गुज़रते हैं जो स्वचालित रूप से `deleted_at IS NULL` जोड़ती है, इसलिए filter भूलना कठिन है। विशिष्टता बाधाओं को आंशिक indexes के रूप में फिर से लिखा जाता है जो केवल जीवित पंक्तियों को कवर करते हैं। एक निर्धारित purge job उन पंक्तियों को कठोर-हटाता है, या गुमनाम करता है, जो retention अवधि से अधिक समय से soft-हटाई गई हैं।

प्रतिभागी हैं:

- **Soft-हटाने योग्य entity**: विलोपन चिह्नक columns वाली एक table।
- **डेटा access परत**: एक [रिपॉज़िटरी](../रिपॉज़िटरी/), ORM scope, वैश्विक query filter, या डेटाबेस view जो डिफ़ॉल्ट रूप से हटाई पंक्तियाँ छिपाता है और उन्हें शामिल करने के लिए स्पष्ट methods देता है।
- **Delete और restore ऑपरेशन**: updates जो चिह्नक सेट या साफ़ करते हैं, जहाँ domain की आवश्यकता हो बच्चों तक cascade करते हुए।
- **Purge प्रक्रिया**: समाप्त पंक्तियों को हटाती या गुमनाम करती है, ताकि “हटाया” का अंततः मतलब हटाया हो।

एक timestamp एक Boolean flag से बेहतर है। यह दर्ज करता है कि विलोपन कब हुआ, जिसकी purge job को ज़रूरत है, और इसकी कोई अतिरिक्त लागत नहीं।

soft delete एक संकीर्ण प्रश्न का उत्तर देता है: “क्या यह record वर्तमान में हटाया हुआ है?” यह दर्ज नहीं करता कि record अपने अंतिम संपादन से पहले कैसा दिखता था। अगर आपको हर बदलाव का पूरा इतिहास चाहिए, तो एक [टेम्पोरल टेबल](../टेम्पोरल-टेबल/) या एक [ऑडिट ट्रेल](../ऑडिट-ट्रेल/) उपयोग करें; अगर आपको जानना है कि एक पिछली तारीख़ पर क्या सत्य था साथ ही तब आप क्या जानते थे, तो [बाइटेम्पोरल डेटा](../बाइटेम्पोरल-डेटा/) देखें। soft delete अक्सर उनके साथ संयोजित होता है, लेकिन यह उनका विकल्प नहीं है।

## संरचना

```mermaid
stateDiagram-v2
    [*] --> Active: create
    Active --> Active: update
    Active --> SoftDeleted: delete (set deleted_at)
    SoftDeleted --> Active: restore (clear deleted_at)
    SoftDeleted --> Purged: retention period elapsed
    Purged --> [*]
```

एक record Active के रूप में शुरू होता है। एक उपयोगकर्ता delete इसे SoftDeleted में ले जाता है, जहाँ यह सामान्य reads के लिए अदृश्य है लेकिन अभी भी मौजूद है। retention खिड़की के भीतर इसे पुनर्स्थापित किया जा सकता है। एक बार खिड़की बीत जाने पर, purge प्रक्रिया इसे हटाती है (या इसका व्यक्तिगत डेटा हटाती है), और केवल तब यह हमेशा के लिए चला जाता है।

## उदाहरण

schema एक आंशिक unique index उपयोग करता है ताकि एक हटाया project उसी नाम के एक नए project को अवरुद्ध न करे। यह PostgreSQL syntax है; अधिकांश डेटाबेस एक समतुल्य filtered index देते हैं।

```sql
ALTER TABLE projects
  ADD COLUMN deleted_at timestamptz,
  ADD COLUMN deleted_by uuid;

CREATE UNIQUE INDEX projects_tenant_name_live
  ON projects (tenant_id, lower(name))
  WHERE deleted_at IS NULL;
```

repository filter को डिफ़ॉल्ट और unfiltered read को एक स्पष्ट, अलग नामित method बनाता है।

```typescript
interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

export interface Project {
  id: string;
  tenantId: string;
  name: string;
  deletedAt: Date | null;
  deletedBy: string | null;
}

const COLUMNS = `id, tenant_id AS "tenantId", name, deleted_at AS "deletedAt", deleted_by AS "deletedBy"`;

export class ProjectRepository {
  constructor(private readonly db: Db) {}

  async findById(tenantId: string, id: string): Promise<Project | undefined> {
    const rows = await this.db.query<Project>(
      `SELECT ${COLUMNS} FROM projects WHERE tenant_id = $1 AND id = $2 AND deleted_at IS NULL`,
      [tenantId, id],
    );
    return rows[0];
  }

  async list(tenantId: string): Promise<Project[]> {
    return this.db.query<Project>(
      `SELECT ${COLUMNS} FROM projects WHERE tenant_id = $1 AND deleted_at IS NULL ORDER BY name`,
      [tenantId],
    );
  }

  /** For the trash view and support tools only. */
  async listDeleted(tenantId: string): Promise<Project[]> {
    return this.db.query<Project>(
      `SELECT ${COLUMNS} FROM projects WHERE tenant_id = $1 AND deleted_at IS NOT NULL ORDER BY deleted_at DESC`,
      [tenantId],
    );
  }

  async softDelete(tenantId: string, id: string, actorId: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      const now = new Date();
      const updated = await tx.query<{ id: string }>(
        `UPDATE projects SET deleted_at = $3, deleted_by = $4
         WHERE tenant_id = $1 AND id = $2 AND deleted_at IS NULL RETURNING id`,
        [tenantId, id, now, actorId],
      );
      if (updated.length === 0) throw new Error(`Project ${id} not found`);
      // Children share the parent's timestamp so a restore brings back exactly this cascade.
      await tx.query(
        `UPDATE tasks SET deleted_at = $2, deleted_by = $3 WHERE project_id = $1 AND deleted_at IS NULL`,
        [id, now, actorId],
      );
    });
  }

  async restore(tenantId: string, id: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      const rows = await tx.query<{ deletedAt: Date }>(
        `UPDATE projects p SET deleted_at = NULL, deleted_by = NULL
         FROM (SELECT deleted_at FROM projects WHERE tenant_id = $1 AND id = $2) old
         WHERE p.tenant_id = $1 AND p.id = $2 AND p.deleted_at IS NOT NULL
         RETURNING old.deleted_at AS "deletedAt"`,
        [tenantId, id],
      );
      const deletedAt = rows[0]?.deletedAt;
      if (!deletedAt) throw new Error(`Project ${id} is not in the trash`);
      await tx.query(
        `UPDATE tasks SET deleted_at = NULL, deleted_by = NULL WHERE project_id = $1 AND deleted_at = $2`,
        [id, deletedAt],
      );
    });
  }
}
```

restore केवल उन tasks को पुनर्जीवित करता है जो उसी cascade द्वारा हटाए गए थे, साझा timestamp द्वारा पहचाने गए। एक task जिसे उपयोगकर्ता ने एक सप्ताह पहले अपने आप हटाया था कूड़ेदान में रहता है।

purge job retention नीति को वास्तविक बनाता है। यहाँ यह रात में, batches में चलता है, ताकि यह कभी लंबे locks न रखे।

```typescript
const RETENTION_DAYS = 30;

export async function purgeExpiredProjects(db: Db, batchSize = 500): Promise<number> {
  const cutoff = new Date(Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000);
  let total = 0;
  for (;;) {
    const purged = await db.query<{ id: string }>(
      `DELETE FROM projects WHERE id IN (
         SELECT id FROM projects WHERE deleted_at < $1 ORDER BY deleted_at LIMIT $2
       ) RETURNING id`,
      [cutoff, batchSize],
    );
    total += purged.length;
    if (purged.length < batchSize) return total;
  }
}
```

यहाँ कठोर `DELETE` tasks और टिप्पणियों के लिए `ON DELETE CASCADE` पर निर्भर करता है। invoices को cascade नहीं करना चाहिए: अगर एक समय प्रविष्टि अभी भी billed है, तो `invoice_lines` से foreign key को purge अवरुद्ध करना चाहिए, या purge को project हटाने के बजाय उसे गुमनाम करना चाहिए।

## कब उपयोग करें

- उपयोगकर्ताओं को डेटा ग़ायब होने से पहले एक undo, एक कूड़ेदान, या एक grace अवधि चाहिए।
- दूसरे records, विशेष रूप से वित्तीय या क़ानूनी, को हटाए record की ओर इंगित करते रहना चाहिए।
- support और operations कर्मचारियों को नियमित रूप से “इस record का क्या हुआ?” का उत्तर देना होता है।
- reads की तुलना में विलोपन अपेक्षाकृत दुर्लभ है, इसलिए अतिरिक्त filter की लागत कम है।
- आप filter को एक ORM वैश्विक filter, एक repository, या एक view के ज़रिए केंद्रीय रूप से लागू कर सकते हैं।

## कब उपयोग न करें

- डेटा व्यक्तिगत है और अनुरोध पर मिटाना होगा। अकेला soft delete उसे रखता है; आपको एक परिभाषित समय सीमा के साथ एक purge या गुमनामी चरण चाहिए।
- आपको बदलावों का पूरा इतिहास चाहिए, केवल विलोपन नहीं। एक [टेम्पोरल टेबल](../टेम्पोरल-टेबल/) या [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/) हर version पकड़ता है; soft delete एक bit पकड़ता है।
- उच्च-मंथन tables, जैसे sessions, queue items, या carts, जहाँ हटाई पंक्तियाँ जीवित वालों से बहुत अधिक होंगी।
- कई हाथ से लिखी queries और रिपोर्टिंग उपकरण table को सीधे पढ़ते हैं और उन्हें संगत रूप से छानने के लिए नहीं बनाया जा सकता।
- [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/) के downstream उपभोक्ता विलोपन को एक साधारण update मानेंगे और record दिखाते रहेंगे। पहले उन्हें ठीक करें, या एक स्पष्ट विलोपन इवेंट उत्सर्जित करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| दुर्घटनावश deletes उलटना सस्ता है | हर query को छानना होगा, और एक भूला filter हटाया डेटा लीक करता है |
| foreign keys और ऐतिहासिक दस्तावेज़ वैध रहते हैं | unique बाधाओं को आंशिक indexes या समग्र keys चाहिए |
| एक विलोपन का कौन और कब दर्ज होता है | एक purge चलने तक tables और indexes बढ़ते रहते हैं |
| एक मौजूदा schema में जोड़ना सरल | “हटाया” डेटा अभी भी गोपनीयता दायित्वों का उल्लंघन कर सकता है |
| कूड़ेदान और grace अवधियों को उत्पाद सुविधाओं के रूप में समर्थित करता है | cascading delete और restore application तर्क बनते हैं |

केंद्रीय तनाव पुनर्प्राप्ति योग्यता और “हटाया” के अर्थ के बीच है। आप जितना अधिक रखते हैं, ग़लतियाँ उतनी सुरक्षित होती हैं, और हर query, बाधा, और नियम को मौजूद और गया के बीच एक तीसरी स्थिति समझनी होती है। तीन आदतों से पैटर्न को ईमानदार रखें: एक केंद्रीय जगह में डिफ़ॉल्ट रूप से हटाई पंक्तियाँ छिपाएँ, soft-हटाई पंक्तियों को एक purge job द्वारा लागू एक सीमित जीवनकाल दें, और soft delete को एक ग़रीब आदमी की इतिहास table के रूप में उपयोग न करें जब आपको वास्तव में versioning चाहिए।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **filter को केंद्रित करें।** Entity Framework Core वैश्विक query filters, Laravel का `SoftDeletes` trait, Hibernate का `@SoftDelete`, और आधार table पर डेटाबेस views सभी filter को एक जगह रखते हैं। उन्हें हाथ से लिखे `WHERE` clauses पर प्राथमिकता दें।
- **गहराई में रक्षा के लिए row-level security उपयोग करें।** PostgreSQL में, एक नीति जो application role से हटाई पंक्तियाँ छिपाती है उन queries को पकड़ती है जो ORM को बायपास करती हैं।
- **जीवित समूह के लिए index करें।** `WHERE deleted_at IS NULL` के साथ आंशिक indexes हटाई पंक्तियाँ जमा होने पर छोटे और तेज़ रहते हैं।
- **cascade नियम स्पष्ट रूप से तय करें।** लिखें कि कौन से बच्चे parent के साथ हटाए जाते हैं, कौन से उसके साथ पुनर्स्थापित होते हैं, और कौन से विलोपन अवरुद्ध करते हैं।
- **इसके बजाय एक archive table पर विचार करें।** हटाई पंक्तियों को एक अलग `projects_deleted` table में ले जाना जीवित table को साफ़ रखता है और दुर्घटनावश reads को असंभव बनाता है, एक अधिक जटिल restore की क़ीमत पर।
- **downstream सिस्टमों को बताएँ।** search indexes, caches, और analytics pipelines को एक स्पष्ट “हटाया” संकेत चाहिए, वरना वे record परोसते रहेंगे।
- **लीक टेस्ट करें।** एक integration टेस्ट जो एक record को soft-हटाता है और फिर हर सूची और खोज endpoint चलाता है सस्ता बीमा है।

## ज्ञात उपयोग

- लारावेल का Eloquent ORM एक `SoftDeletes` trait देता है जो `deleted_at` सेट करता है और queries स्वचालित रूप से छानता है।
- एंटिटी Framework Core soft delete को वैश्विक query filters के एक प्राथमिक उपयोग के रूप में दस्तावेज़ित करता है।
- हाइबरनेट ORM 6.4 ने एक `@SoftDelete` annotation जोड़ा।
- रूबी on Rails applications आमतौर पर `discard` या `paranoia` gems उपयोग करते हैं।
- कई सॉफ़्टवेयर-एज़-ए-सर्विस उत्पाद, email clients और file भंडारण सेवाओं सहित, soft delete को उपयोगकर्ताओं को एक कूड़ेदान folder के रूप में उजागर करते हैं जो एक निश्चित संख्या में दिनों के बाद ख़ाली होता है।

## संबंधित पैटर्न

- [टेम्पोरल टेबल](../टेम्पोरल-टेबल/): हर पंक्ति का हर पिछला version रखता है, जो विलोपन को बदलाव के एक मामले के रूप में कवर करता है।
- [ऑडिट ट्रेल](../ऑडिट-ट्रेल/): दर्ज करता है कि किसने क्या और कब किया, विलोपनों सहित, हटाई पंक्तियों को query योग्य रखे बिना।
- [बाइटेम्पोरल डेटा](../बाइटेम्पोरल-डेटा/): भेद करता है कि एक तथ्य कब सत्य था और कब दर्ज हुआ, एक विलोपन चिह्नक से कहीं समृद्ध मॉडल।
- [रिपॉज़िटरी](../रिपॉज़िटरी/): डिफ़ॉल्ट filter लागू करने की स्वाभाविक जगह।
- [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/): विलोपन को बस एक और इवेंट के रूप में मॉडल करता है, इसलिए log से कभी कुछ हटाया नहीं जाता।
- [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/): सिखाना होगा कि `deleted_at` का एक update एक तार्किक delete है।
- [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/): केवल जीवित पंक्तियों पर एक view पाठकों के लिए filter लागू करने का एक तरीक़ा है।

## संदर्भ और आगे पढ़ने के लिए

- Brandur Leach, “Soft Deletion Probably Isn't Worth It”, brandur.org, 2022। ठोस विकल्पों के साथ एक आलोचनात्मक दृष्टि। <https://brandur.org/soft-deletion>
- Microsoft, “Global Query Filters”, Entity Framework Core दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/ef/core/querying/filters>
- Laravel दस्तावेज़ीकरण, “Eloquent: Getting Started”, खंड “Soft Deleting”। <https://laravel.com/docs/eloquent#soft-deleting>
- Hibernate ORM 6.4 User Guide, “Soft Delete”। <https://docs.jboss.org/hibernate/orm/6.4/userguide/html_single/Hibernate_User_Guide.html>
- Ruby on Rails के लिए discard gem, README। <https://github.com/jhawthorn/discard>
- Wikipedia, “Tombstone (data store)”। <https://en.wikipedia.org/wiki/Tombstone_(data_store)>
- Wikipedia, “Right to be forgotten”। <https://en.wikipedia.org/wiki/Right_to_be_forgotten>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। Repository और data mapping परतों पर पृष्ठभूमि जहाँ filter आमतौर पर रहता है।
