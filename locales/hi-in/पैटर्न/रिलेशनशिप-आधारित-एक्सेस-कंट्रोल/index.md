---
title: रिलेशनशिप-आधारित एक्सेस कंट्रोल
slug: रिलेशनशिप-आधारित-एक्सेस-कंट्रोल
category: security
kind: pattern
summary: एक graph में उपयोगकर्ताओं और objects के बीच संबंधों का अनुसरण करके पहुँच तय करें, जैसे स्वामी, सदस्य, या parent folder।
aliases:
  - संबंध-आधारित पहुँच नियंत्रण
  - रिलेशनशिप-बेस्ड एक्सेस कंट्रोल
  - रीबैक
  - Relationship-Based Access Control
  - ReBAC
  - Zanzibar-style authorization
tags:
  - authorization
  - access-control
  - graph
  - collaboration
related:
  - रोल-आधारित-एक्सेस-कंट्रोल
  - एट्रिब्यूट-आधारित-एक्सेस-कंट्रोल
  - पॉलिसी-एन्फ़ोर्समेंट-पॉइंट
  - कैपेबिलिटी-आधारित-सुरक्षा
  - मल्टीटेनेंसी
  - मटीरियलाइज़्ड-व्यू
  - न्यूनतम-विशेषाधिकार-का-सिद्धांत
---
# रिलेशनशिप-आधारित एक्सेस कंट्रोल

## सारांश

Relationship-based access control (ReBAC) “विषय का object से संबंध है” के रूप के तथ्य संग्रहीत करता है (Alice Q3 plan की एक editor है, Q3 plan Finance folder में है, Bob Finance टीम का एक सदस्य है) और एक अनुरोध को यह पूछकर तय करता है कि क्या संबंधों का एक पथ उपयोगकर्ता को संसाधन से जोड़ता है। संबंध एक-दूसरे को कैसे निहित करते हैं इसके नियम (“editors viewers भी हैं”, “एक folder के viewers उसके दस्तावेज़ों के viewers हैं”) एक schema में एक बार घोषित किए जाते हैं। Google के Zanzibar सिस्टम ने मॉडल को बड़े सहयोगी उत्पादों के लिए मुख्यधारा बनाया।

## अन्य नाम

रीबैक (ReBAC), ज़ांज़ीबार-शैली प्राधिकरण (Zanzibar-style authorization), सूक्ष्म प्राधिकरण (fine-grained authorization, एक व्यापक marketing शब्द जो ABAC को भी कवर करता है)। Carrie Gates ने 2007 में social networks के लिए शब्द “relationship-based access control” प्रस्तावित किया, जहाँ पहुँच मित्रता और समान बंधनों का अनुसरण करती है।

## उद्देश्य

अनुमतियों को उस तरह प्रस्तुत करें जैसे सहयोगी software वास्तव में उन्हें देता है, स्वामित्व, साझाकरण, समूह सदस्यता, और समावेशन के ज़रिए, ताकि एक अकेली, सुसंगत सर्विस अरबों objects के लिए “क्या यह उपयोगकर्ता इस object पर यह कर सकता है?” का उत्तर दे सके।

## समस्या

आप एक दस्तावेज़ सहयोग उत्पाद बना रहे हैं। उपयोगकर्ता जिन नियमों की अपेक्षा करते हैं:

- एक दस्तावेज़ का निर्माता उसका स्वामी है। स्वामी संपादित और साझा कर सकते हैं।
- कोई भी जिसके साथ एक दस्तावेज़ editor के रूप में साझा है संपादित कर सकता है; viewer के रूप में देख सकता है।
- दस्तावेज़ folders में रहते हैं। कोई भी जो एक folder देख सकता है उसके अंदर सब कुछ देख सकता है, किसी भी गहराई पर।
- दस्तावेज़ एक टीम के साथ साझा किए जा सकते हैं। टीमों में उपयोगकर्ता और दूसरी टीमें होती हैं।
- संगठन admins अपने संगठन में सब कुछ देख सकते हैं।

आप [रोल-आधारित एक्सेस कंट्रोल](../रोल-आधारित-एक्सेस-कंट्रोल/) आज़माते हैं: roles global हैं (“editor”) लेकिन ये अनुमतियाँ प्रति object हैं। प्रति-object roles का जल्दी मतलब हर दस्तावेज़ के लिए एक role है। आप हर दस्तावेज़ पर access control lists आज़माते हैं: तब एक folder को स्थानांतरित करने का मतलब दस हज़ार वंशजों की ACLs फिर से लिखना है, और Bob को Finance टीम में जोड़ने का मतलब Finance के साथ साझा हर दस्तावेज़ को अपडेट करना है। आप [एट्रिब्यूट-आधारित एक्सेस कंट्रोल](../एट्रिब्यूट-आधारित-एक्सेस-कंट्रोल/) आज़माते हैं: “उपयोगकर्ता किसी भी उस टीम में है जो किसी भी पूर्वज folder की share सूची में है” जैसी एक policy application कोड में दबी पुनरावर्ती queries में बदल जाती है, वेब app, search indexer, और mobile API में दोहराई, हर एक थोड़े अलग bugs के साथ।

अनुमतियाँ एक graph हैं। आपको एक मॉडल चाहिए जो graph संग्रहीत करे और उसके बारे में पहुँच-योग्यता प्रश्नों का उत्तर दे।

## संदर्भ और प्रभावी कारक

- **अनुमतियाँ अलग-अलग objects से जुड़ती हैं,** और उनमें से अरबों हो सकते हैं।
- **समावेशन के ज़रिए विरासत।** folders, projects, और संगठन अनुमतियाँ उस तक नीचे पास करते हैं जो उनमें है।
- **समूह नेस्ट होते हैं।** टीमों में टीमें होती हैं, और एक टीम के साथ साझा करने को सदस्यता बदलावों का तुरंत अनुसरण करना चाहिए।
- **कई सर्विसों को एक ही उत्तर चाहिए।** editor, search index, सूचनाएँ, exports, और सार्वजनिक API सभी को सुसंगत निर्णय चाहिए।
- **Latency।** एक पृष्ठ को दर्जनों जाँचें चाहिए हो सकती हैं; हर एक को मिलीसेकंड लेने चाहिए।
- **संगति।** अगर Alice Bob को एक दस्तावेज़ से हटाती है और फिर एक गोपनीय अनुच्छेद जोड़ती है, तो Bob को अनुच्छेद नहीं देखना चाहिए। Zanzibar paper इसे “new enemy” समस्या कहता है।
- **सूचीकरण।** उपयोगकर्ता “मेरे साथ साझा सभी दस्तावेज़” चाहते हैं, जो एक जाँच की उल्टी दिशा है।

## समाधान

प्राधिकरण डेटा को **relationship tuples** के रूप में मॉडल करें, `object#relation@subject`, जहाँ विषय या तो एक उपयोगकर्ता है या एक **userset** जैसे `team:finance#member` (Finance टीम के सभी सदस्य)। एक **schema** (namespace configuration) घोषित करें जो हर object प्रकार के लिए कहे कि कौन से संबंध मौजूद हैं और उनसे अनुमतियाँ कैसे गणना की जाती हैं:

- **प्रत्यक्ष संबंध**: `doc:q3-plan#editor@user:alice`।
- **गणना किए संबंध**: `viewer` में हर वह शामिल है जो एक `editor` है।
- **Tuple-to-userset (विरासत)**: एक दस्तावेज़ के `viewer` में उसके `parent` folder के `viewer` शामिल हैं।
- **समूह operations**: संघ, और कुछ सिस्टमों में प्रतिच्छेदन और बहिष्करण (“अवरुद्ध उपयोगकर्ताओं को छोड़कर viewers”)।

एक **check** एक [graph traversal](https://en.wikipedia.org/wiki/Graph_traversal) है: क्या कोई पथ संसाधन और अनुमति से उपयोगकर्ता तक जाता है? एक **list** या **expand** query graph को दूसरी दिशा में चलती है।

प्रतिभागी हैं:

- **Tuple store**: संगति के लिए versioning या timestamps के साथ relationship tuples संग्रहीत करता है।
- **Schema**: वे नियम जो संबंधों को अनुमतियों में बदलते हैं।
- **Check engine**: caching और गहराई सीमाओं के साथ tuples पर schema का मूल्यांकन करता है।
- **Writers**: application कोड जो संबंध दर्ज करता है जब उपयोगकर्ता साझा करते, स्थानांतरित करते, जुड़ते, या छोड़ते हैं।
- **[पॉलिसी एन्फ़ोर्समेंट पॉइंट](../पॉलिसी-एन्फ़ोर्समेंट-पॉइंट/)**: हर operation से पहले check बुलाता है।

## संरचना

```mermaid
flowchart LR
    alice((user:alice)) -- member --> fin[team:finance]
    bob((user:bob)) -- editor --> doc[doc:q3-plan]
    fin -- "viewer (via team:finance#member)" --> folder[folder:finance]
    folder -- parent --> doc
    carol((user:carol)) -- owner --> doc
    doc -. "viewer = owner ∪ editor ∪ direct viewer ∪ parent#viewer" .-> rule[schema]
```

यह जाँचने के लिए कि क्या Alice Q3 plan देख सकती है, engine `doc#viewer` के लिए schema लागू करता है: यह Alice को दस्तावेज़ के एक स्वामी, एक editor, या एक प्रत्यक्ष viewer के रूप में खोजता है, फिर `parent` का अनुसरण Finance folder तक करता है और `folder#viewer` जाँचता है। उस संबंध में userset `team:finance#member` शामिल है, और Alice एक सदस्य है। एक पथ मौजूद है, इसलिए उत्तर हाँ है। Alice को टीम से हटाना पथ तोड़ देता है, और उसके ज़रिए पहुँचा हर दस्तावेज़ उसके लिए एक साथ अदृश्य हो जाता है।

## उदाहरण

यह TypeScript ख़ाका एक छोटा Zanzibar-शैली engine लागू करता है: tuples, गणना किए और विरासत में मिले संबंधों के साथ एक schema, और cycle सुरक्षा और एक गहराई सीमा के साथ एक check। एक production सिस्टम persistence, indexes, caching, और संगति tokens जोड़ता है।

```typescript
type ObjectRef = `${string}:${string}`;      // "doc:q3-plan"
type SubjectRef = ObjectRef | `${ObjectRef}#${string}`; // "user:alice" or "team:finance#member"

interface Tuple {
  object: ObjectRef;
  relation: string;
  subject: SubjectRef;
}

type Rewrite =
  | { kind: "this" }                                  // direct tuples on this relation
  | { kind: "computed"; relation: string }            // another relation on the same object
  | { kind: "tupleToUserset"; via: string; relation: string }; // follow "via", check relation there

type Schema = Record<string, Record<string, readonly Rewrite[]>>; // type -> relation -> union of rewrites

export class RelationshipStore {
  private readonly byObjectRelation = new Map<string, Set<SubjectRef>>();

  write(tuple: Tuple): void {
    const key = `${tuple.object}#${tuple.relation}`;
    const set = this.byObjectRelation.get(key) ?? new Set<SubjectRef>();
    set.add(tuple.subject);
    this.byObjectRelation.set(key, set);
  }

  delete(tuple: Tuple): void {
    this.byObjectRelation.get(`${tuple.object}#${tuple.relation}`)?.delete(tuple.subject);
  }

  subjects(object: ObjectRef, relation: string): ReadonlySet<SubjectRef> {
    return this.byObjectRelation.get(`${object}#${relation}`) ?? new Set();
  }
}

export class PermissionChecker {
  constructor(
    private readonly schema: Schema,
    private readonly store: RelationshipStore,
    private readonly maxDepth = 25,
  ) {}

  check(object: ObjectRef, relation: string, user: ObjectRef): boolean {
    return this.visit(object, relation, user, 0, new Set());
  }

  private visit(object: ObjectRef, relation: string, user: ObjectRef, depth: number, seen: Set<string>): boolean {
    if (depth > this.maxDepth) throw new Error(`Relationship graph too deep at ${object}#${relation}`);
    const key = `${object}#${relation}`;
    if (seen.has(key)) return false; // cycle: this branch adds nothing new
    seen.add(key);

    const type = object.slice(0, object.indexOf(":"));
    const rewrites = this.schema[type]?.[relation];
    if (!rewrites) throw new Error(`Unknown relation ${type}#${relation}`);

    for (const rewrite of rewrites) {
      switch (rewrite.kind) {
        case "this":
          for (const subject of this.store.subjects(object, relation)) {
            if (subject === user) return true;
            if (subject.includes("#")) {
              const [setObject, setRelation] = subject.split("#") as [ObjectRef, string];
              if (this.visit(setObject, setRelation, user, depth + 1, seen)) return true;
            }
          }
          break;
        case "computed":
          if (this.visit(object, rewrite.relation, user, depth + 1, seen)) return true;
          break;
        case "tupleToUserset":
          for (const linked of this.store.subjects(object, rewrite.via)) {
            if (this.visit(linked as ObjectRef, rewrite.relation, user, depth + 1, seen)) return true;
          }
          break;
      }
    }
    return false;
  }
}
```

दस्तावेज़ उत्पाद के लिए schema और उपयोग:

```typescript
const schema: Schema = {
  user: {},
  team: { member: [{ kind: "this" }] },
  org: { admin: [{ kind: "this" }] },
  folder: {
    org: [{ kind: "this" }],
    parent: [{ kind: "this" }],
    editor: [{ kind: "this" }, { kind: "tupleToUserset", via: "parent", relation: "editor" }],
    viewer: [
      { kind: "this" },
      { kind: "computed", relation: "editor" },
      { kind: "tupleToUserset", via: "parent", relation: "viewer" },
      { kind: "tupleToUserset", via: "org", relation: "admin" },
    ],
  },
  doc: {
    parent: [{ kind: "this" }],
    owner: [{ kind: "this" }],
    editor: [
      { kind: "this" },
      { kind: "computed", relation: "owner" },
      { kind: "tupleToUserset", via: "parent", relation: "editor" },
    ],
    viewer: [
      { kind: "this" },
      { kind: "computed", relation: "editor" },
      { kind: "tupleToUserset", via: "parent", relation: "viewer" },
    ],
  },
};

const store = new RelationshipStore();
const authz = new PermissionChecker(schema, store);

// Written by application code when users create, share, move, and join.
store.write({ object: "team:finance", relation: "member", subject: "user:alice" });
store.write({ object: "folder:finance", relation: "viewer", subject: "team:finance#member" });
store.write({ object: "folder:finance", relation: "org", subject: "org:acme" });
store.write({ object: "doc:q3-plan", relation: "parent", subject: "folder:finance" });
store.write({ object: "doc:q3-plan", relation: "owner", subject: "user:carol" });
store.write({ object: "doc:q3-plan", relation: "editor", subject: "user:bob" });
store.write({ object: "org:acme", relation: "admin", subject: "user:dana" });

console.log(authz.check("doc:q3-plan", "viewer", "user:alice")); // true, via team and folder
console.log(authz.check("doc:q3-plan", "editor", "user:alice")); // false
console.log(authz.check("doc:q3-plan", "viewer", "user:dana"));  // true, org admin via folder
console.log(authz.check("doc:q3-plan", "editor", "user:carol")); // true, owner implies editor

store.delete({ object: "team:finance", relation: "member", subject: "user:alice" });
console.log(authz.check("doc:q3-plan", "viewer", "user:alice")); // false
```

application में कभी “एक folder के viewers उसके दस्तावेज़ देख सकते हैं” जैसा नियम नहीं होता। यह तथ्य लिखता है जैसे वे होते हैं और प्रश्न पूछता है। एक दस्तावेज़ को स्थानांतरित करना एक tuple बदलाव (उसका `parent`) है, चाहे वह स्थानांतरण कितने भी लोगों को प्रभावित करे।

## कब उपयोग करें

- उपयोगकर्ता अलग-अलग objects को दूसरे उपयोगकर्ताओं, टीमों, या links के साथ साझा करते हैं, जैसे दस्तावेज़ editors, file storage, code hosting, और project उपकरणों में।
- अनुमतियाँ संगठन, project, folder, और file जैसे समावेशन पदानुक्रमों के ज़रिए विरासत में मिलती हैं।
- समूह नेस्ट होते हैं और अक्सर बदलते हैं, और पहुँच को सदस्यता बदलावों का तुरंत अनुसरण करना चाहिए।
- कई सर्विसों को एक ही उत्तर देना है, इसलिए आप एक schema के साथ एक प्राधिकरण सर्विस चाहते हैं।
- आपको उसी डेटा से “क्या उपयोगकर्ता U object O तक पहुँच सकता है?” और “U किन objects तक पहुँच सकता है?” दोनों चाहिए।

## कब उपयोग न करें

- पहुँच बिना प्रति-object साझाकरण के कुछ कार्य भूमिकाओं का अनुसरण करती है। [रोल-आधारित एक्सेस कंट्रोल](../रोल-आधारित-एक्सेस-कंट्रोल/) सरल है।
- निर्णय मुख्य रूप से संसाधन गुणों और संदर्भ (राशि, वर्गीकरण, समय, device) पर निर्भर हैं। [एट्रिब्यूट-आधारित एक्सेस कंट्रोल](../एट्रिब्यूट-आधारित-एक्सेस-कंट्रोल/) इसे सीधे व्यक्त करता है; कई ReBAC सिस्टम शेष के लिए attribute शर्तें जोड़ते हैं।
- आप tuple store को सत्य के स्रोत के साथ तालमेल में नहीं रख सकते। एक पुराना संबंध graph वह पहुँच देता है जिसे उत्पाद रद्द मानता है।
- एक छोटा app जहाँ “स्वामी या साझा-किया” एक indexed SQL join है। उसके लिए एक पूर्ण प्राधिकरण सर्विस बहुत अधिक infrastructure है।
- संसाधन को अपना प्राधिकार ले जाना चाहिए, जैसे एक link जिसे कोई भी खोल सकता है। वह [कैपेबिलिटी-आधारित सुरक्षा](../कैपेबिलिटी-आधारित-सुरक्षा/) या एक [वैले की](../वैले-की/) के क़रीब है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| साझाकरण, समूह, और समावेशन को स्वाभाविक रूप से मॉडल करता है | एक समर्पित, अत्यधिक उपलब्ध सर्विस और डेटा store चाहिए |
| सभी सर्विसों में एक सुसंगत उत्तर | tuples application डेटाबेस से तथ्यों की नक़ल करते हैं; दोहरे writes भटक सकते हैं |
| सदस्यता और पदानुक्रम बदलाव तुरंत प्रभावी होते हैं | सावधान caching के बिना गहरे या चौड़े graphs जाँचों को महँगा बनाते हैं |
| जाँच और उल्टी सूचीकरण दोनों का समर्थन करता है | संगति (“new enemy” समस्या) को snapshot tokens या समान मशीनरी चाहिए |
| schema छोटा और समीक्षा योग्य है | संदर्भगत शर्तें (समय, राशि) विस्तारों के बिना ख़राब फिट होती हैं |

केंद्रीय तनाव केंद्रीकरण और स्थानीयता के बीच है। एक केंद्रीय संबंध सर्विस हर उत्पाद सतह को एक ही उत्तर देती है और निरस्तीकरण को तत्काल बनाती है, लेकिन यह हर अनुरोध के महत्वपूर्ण पथ पर एक निर्भरता बन जाती है, और इसके डेटा को application के अपने records के साथ तालमेल में रहना चाहिए। Zanzibar इसे global प्रतिकृति, आक्रामक caching, और संगति tokens (zookies कहे जाते) से हल करता है जो एक client को एक दिए write जितना कम से कम ताज़ा उत्तर माँगने देते हैं। छोटे सिस्टम आमतौर पर reads के लिए सीमित पुरानापन स्वीकार करते हैं और केवल अनुमति-बदलने वाले writes के बाद ताज़ा जाँचें माँगते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **schema को छोटा रखें।** प्रति object प्रकार कुछ संबंध प्रकार, उनसे गणना की अनुमतियों के साथ, दर्जनों प्रत्यक्ष संबंधों से तर्क करने में आसान हैं।
- **tuples को domain बदलाव के उसी लेनदेन में लिखें** जब store आपके डेटाबेस में रहता है, या एक outbox उपयोग करें जब यह एक अलग सर्विस है, ताकि साझाकरण और अनुमतियाँ न भटकें।
- **new enemy समस्या की योजना बनाएँ।** पहुँच रद्द करने के बाद, अनुसरण करने वाले किसी भी read को कम से कम निरस्तीकरण जितना नया एक snapshot उपयोग करना चाहिए।
- **खोज को सीमित करें।** एक अधिकतम गहराई लागू करें और cycles का पता लगाएँ, जैसा उदाहरण करता है, और गहरे पथ पैदा करने वाले schemas पर alert करें।
- **जहाँ फ़ायदेमंद हो पहले से गणना करें।** Zanzibar का Leopard index गहराई से नेस्टेड समूह सदस्यता को सपाट करता है; “उपयोगकर्ता को दृश्यमान दस्तावेज़” का एक [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/) सूचीकरण पृष्ठों की सेवा करता है।
- **search परिणामों को पुनर्प्राप्ति के बाद या पहले से गणना किए ACL fields से छानें।** 10,000 search hits में से हर एक के लिए प्राधिकरण सर्विस से पूछना बहुत धीमा है; एक बार में एक पृष्ठ post-filter करें या दृश्यता को index करें।
- **tenant द्वारा सीमित करें।** object पहचानकर्ताओं में tenant का prefix लगाएँ, या अलग stores चलाएँ, ताकि एक schema bug दो ग्राहकों को न जोड़ सके ([मल्टीटेनेंसी](../मल्टीटेनेंसी/) देखें)।

## ज्ञात उपयोग

- गूगल Zanzibar Google Drive, YouTube, Calendar, Cloud, और Maps के लिए प्राधिकरण देता है, जैसा इसके 2019 के USENIX ATC paper में वर्णित है।
- ओपनएफ़जीए, Auth0 पर शुरू हुआ एक Cloud Native Computing Foundation project, एक Zanzibar-प्रेरित मॉडल लागू करता है।
- ऑथज़ेड का SpiceDB एक schema भाषा और संगति tokens के साथ एक open-source Zanzibar-प्रेरित डेटाबेस है।
- ओरी Keto Zanzibar-शैली relation tuples लागू करता है।
- सोशल networks “मित्रों के मित्र यह post देख सकते हैं” जैसे संबंध नियम लागू करते हैं, वह परिवेश जिसमें शब्द पहली बार प्रस्तावित किया गया था।

## संबंधित पैटर्न

- [रोल-आधारित एक्सेस कंट्रोल](../रोल-आधारित-एक्सेस-कंट्रोल/): ReBAC RBAC को व्यक्त कर सकता है (एक role एक संगठन object से एक संबंध है) लेकिन प्रति-object संबंध और विरासत जोड़ता है।
- [एट्रिब्यूट-आधारित एक्सेस कंट्रोल](../एट्रिब्यूट-आधारित-एक्सेस-कंट्रोल/): graph पथों के बजाय attribute predicates पर निर्णय लेता है; संकर संबंधों में attribute शर्तें जोड़ते हैं।
- [पॉलिसी एन्फ़ोर्समेंट पॉइंट](../पॉलिसी-एन्फ़ोर्समेंट-पॉइंट/): जहाँ applications check API बुलाते हैं।
- [कैपेबिलिटी-आधारित सुरक्षा](../कैपेबिलिटी-आधारित-सुरक्षा/): प्राधिकार एक केंद्रीय graph में देखे जाने के बजाय एक reference के साथ यात्रा करता है।
- [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/): एक उपयोगकर्ता क्या देख सकता है सूचीबद्ध करने के लिए पहले से गणना किए उल्टे indexes।
- [मल्टीटेनेंसी](../मल्टीटेनेंसी/): tenant अलगाव को object पहचानकर्ताओं और schemas में डिज़ाइन किया जाना चाहिए।
- [न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/): प्रति-object साझाकरण उपयोगकर्ताओं को ठीक वह पहुँच देने देता है जो एक सहयोगी को चाहिए।

## संदर्भ और आगे पढ़ने के लिए

- Ruoming Pang, Ramón Cáceres, Mike Burrows, और अन्य, “Zanzibar: Google's Consistent, Global Authorization System”, 2019 USENIX Annual Technical Conference। <https://www.usenix.org/conference/atc19/presentation/pang>
- Carrie E. Gates, “Access Control Requirements for Web 2.0 Security and Privacy”, IEEE Web 2.0 Privacy and Security Workshop, 2007।
- Philip W. L. Fong, “Relationship-Based Access Control: Protection Model and Policy Language”, Proceedings of the First ACM Conference on Data and Application Security and Privacy (CODASPY), 2011।
- OpenFGA दस्तावेज़ीकरण। <https://openfga.dev/>
- AuthZed, SpiceDB दस्तावेज़ीकरण। <https://authzed.com/docs>
- OWASP, “Authorization Cheat Sheet”, OWASP Cheat Sheet Series। <https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html>
- Wikipedia, “Relationship-based access control”। <https://en.wikipedia.org/wiki/Relationship-based_access_control>
